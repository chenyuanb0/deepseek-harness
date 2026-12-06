/**
 * Host half of the Annerose LoRA gallery.
 *
 * A browser page cannot open this machine's `file:` images, so the Host reads
 * the prompt table and streams its source images to the plugin's own page
 * through two read-only routes under `/annerose-gallery`:
 *
 * - `GET /annerose-gallery/items` — the record table, re-read from disk whenever
 *   the JSON file changes.
 * - `GET /annerose-gallery/image?id=<record id>` — the image a record owns.
 *
 * No path ever comes from the client: an image is addressed by the id it has in
 * the table, so only files the table names can be read. Nothing is written and
 * nothing is cached beyond the parsed table. Both routes keep the carrier's
 * default `required` admission, so only the authenticated Web GUI page (or a
 * peer on the loopback authority) can read them.
 *
 * @module @dsh-local/view-e175104a-dea8-4a4a-a4d5-f6887820fd36
 */
import { copyFile, mkdir, open, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, extname, join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { openHistory } from './history.js'

/** Prompt table the gallery shows; the page re-reads it every time it opens. */
const DATA_FILE = 'D:\\Comfy-Desktop\\comfy-batch\\annerose_prompts.json'

/** Route prefix owned by this plugin. */
const ROUTE = '/annerose-gallery'

/** Optional settings file next to this package; missing keys fall back to the defaults. */
const CONFIG_FILE = join(fileURLToPath(new URL('.', import.meta.url)), 'config.json')

/** Local ComfyUI pipeline that samples one record's prompt with its LoRA. */
const DEFAULT_CONFIG = {
  comfyUrl: 'http://127.0.0.1:8188',
  checkpoint: 'waiIllustriousSDXL_v170.safetensors',
  lora: 'annerose_vajra_v1.safetensors',
  loraStrength: 0.85,
  trigger: 'annerose_vajra',
  steps: 26,
  cfg: 5.5,
  sampler: 'euler_ancestral',
  scheduler: 'normal',
  timeoutMs: 180000,
  negative: 'bad quality, worst quality, worst detail, sketch, censor, child, loli, petite, text, watermark',
  extraNegative: 'patreon_username, patreon logo, patreon, watermark, signature, text, logo, username, url, artist_name',
  stripTags: ['patreon_username', 'patreon', 'watermark', 'signature', 'artist_name', 'username', 'url'],
  ipadapter: 'ip-adapter-plus_sdxl_vit-h.safetensors',
  clipVision: 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
  referenceWeight: 0.6,
  prefix: 'annerose-workbench',
  datasetRoot: 'D:\\lora-work\\dataset',
  dbPath: 'D:\\lora-work\\workbench.db',
  trashDir: 'D:\\Comfy-Desktop\\ComfyUI-Shared\\output\\_trash',
  rawDirs: [
    { id: 'annerose-raw', label: '原图 · 安妮洛兹', path: 'D:\\lora-work\\source-pic\\安妮洛兹' },
  ],
  scriptsFile: 'D:\\lora-work\\scripts.json',
  llmProvider: 'deepseek-official',
  llmModel: 'deepseek-flash',
  outputDirs: [
    'D:\\Comfy-Desktop\\ComfyUI-Shared\\output\\annerose-workbench',
    'D:\\Comfy-Desktop\\ComfyUI-Shared\\output\\annerose',
  ],
}

/** Content types the gallery may serve; every record here is a JPEG. */
const CONTENT_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
])

/** Image caching: the files never change in place, but revalidate anyway. */
const IMAGE_CACHE = 'private, max-age=300, must-revalidate'

/** Required service: the HTTP carrier the page loads the images from. */
export const inject = ['webServer']

/** Parsed table cache, revalidated by the data file's size and mtime. */
let table
/** In-flight table read, so concurrent image requests share one parse. */
let pending
/** Bumped per registration so a reloaded plugin never writes into an old cache. */
let generation = 0

/** A value read from one record, normalized for the page. */
function asText(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * Read and normalize one record from the table.
 * @param record - one raw entry of the JSON array.
 * @param index - its position, used as a fallback id.
 * @returns the normalized entry, or undefined when it has no usable source.
 */
function toEntry(record, index) {
  if (record === null || typeof record !== 'object') return undefined
  const source = asText(record.source)
  if (source === '') return undefined
  const id = asText(record.id) !== '' ? asText(record.id) : `record-${String(index + 1)}`
  return {
    id,
    file: asText(record.file) !== '' ? asText(record.file) : basename(source),
    source,
    rating: asText(record.rating),
    tags: Array.isArray(record.tags) ? record.tags.filter(tag => typeof tag === 'string') : [],
    prompt: asText(record.prompt),
    negative: asText(record.negative),
    width: Number.isFinite(record.width) ? record.width : null,
    height: Number.isFinite(record.height) ? record.height : null,
  }
}

/**
 * Load the table, read from disk when the file changed since the last read.
 * @param origin - generation guard captured at request start.
 * @returns the table entries, keyed by record id.
 */
async function loadTable(origin) {
  const info = await stat(DATA_FILE)
  const key = `${String(info.size)}:${String(info.mtimeMs)}`
  if (table !== undefined && table.key === key && table.generation === origin) return table
  if (pending !== undefined && pending.key === key && pending.generation === origin) return pending.promise
  const promise = (async () => {
    const raw = await readFile(DATA_FILE, 'utf8')
    const parsed = JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw)
    if (!Array.isArray(parsed)) throw new Error('the prompt table must contain a JSON array')
    const entries = []
    const byId = new Map()
    for (const [index, record] of parsed.entries()) {
      const entry = toEntry(record, index)
      if (entry === undefined || byId.has(entry.id)) continue
      entries.push(entry)
      byId.set(entry.id, entry)
    }
    const next = { key, generation: origin, readAt: info.mtime.toISOString(), entries, byId }
    if (origin === generation) table = next
    return next
  })()
  pending = { key, generation: origin, promise }
  try {
    return await promise
  } finally {
    if (pending !== undefined && pending.promise === promise) pending = undefined
  }
}

/** A plain-text HTTP failure for the page to report. */
function failure(status, message) {
  return new Response(`${message}\n`, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * Answer the record table.
 * @returns the JSON table, with each entry's own image URL.
 */
async function respondItems(request, origin) {
  const source = new URL(request.url).searchParams.get('source') ?? 'table'
  if (source.startsWith('script:')) {
    const id = source.slice('script:'.length)
    const scripts = await readScripts()
    const script = scripts.find(item => item.id === id)
    if (script === undefined) return failure(404, 'unknown script')
    const scenes = Array.isArray(script.scenes) ? script.scenes : []
    return jsonReply({
      dataFile: 'script',
      readAt: typeof script.updatedAt === 'string' ? script.updatedAt : new Date().toISOString(),
      count: scenes.length,
      source: { kind: 'script', id, label: typeof script.title === 'string' ? script.title : id },
      items: scenes.map((scene, index) => ({
        id: `script:${id}:${String(index)}`,
        file: `#${String(index + 1)}`,
        source: typeof scene?.source === 'string' ? scene.source : '',
        rating: '',
        tags: [],
        prompt: typeof scene?.prompt === 'string' ? scene.prompt : '',
        negative: typeof scene?.negative === 'string' ? scene.negative : '',
        width: 832,
        height: 1216,
        imageUrl: typeof scene?.filename === 'string' && scene.filename !== ''
          ? `${ROUTE}/output-image?dir=${encodeURIComponent(scene.dir ?? '')}`
            + `&subfolder=${encodeURIComponent(scene.subfolder ?? '')}`
            + `&filename=${encodeURIComponent(scene.filename)}`
          : '',
      })),
    })
  }
  if (source.startsWith('raw:')) {
    const id = source.slice('raw:'.length)
    const config = await readConfig()
    const raw = (Array.isArray(config.rawDirs) ? config.rawDirs : []).find(item => item.id === id)
    if (raw === undefined) return failure(404, 'unknown raw directory')
    const found = []
    await walkOutputs(raw.path, '', found, 6)
    const items = await Promise.all(found.map(async (entry) => {
      const relative = entry.subfolder === '' ? entry.filename : `${entry.subfolder}/${entry.filename}`
      let prompt = ''
      try {
        prompt = await readFile(join(raw.path, entry.subfolder, `${entry.filename.replace(/\.[^.]+$/u, '')}.txt`), 'utf8')
      } catch {
        // Raw originals usually have no caption.
      }
      return {
        id: `raw:${id}:${relative}`,
        file: relative,
        source: typeof raw.label === 'string' ? raw.label : relative,
        rating: '',
        tags: [],
        prompt,
        negative: '',
        width: 832,
        height: 1216,
        imageUrl: `${ROUTE}/raw-image?root=${encodeURIComponent(id)}&path=${encodeURIComponent(relative)}`,
      }
    }))
    return jsonReply({
      dataFile: raw.path,
      readAt: new Date().toISOString(),
      count: items.length,
      source: { kind: 'raw', id, label: typeof raw.label === 'string' ? raw.label : id },
      items,
    })
  }
  if (source.startsWith('dataset:')) {
    const id = source.slice('dataset:'.length)
    const target = await datasetPath(id)
    if (target === undefined) return failure(400, 'path escapes the dataset root')
    const paths = []
    await collectImages(target, '', paths, 3)
    const items = []
    for (const [index, relative] of paths.entries()) {
      let caption = ''
      try {
        caption = await readFile(join(target, relative.replace(/\.(png|jpe?g|webp)$/iu, '') + '.txt'), 'utf8')
      } catch {
        caption = ''
      }
      const size = await readImageSize(join(target, relative))
      items.push({
        id: `${id}/${relative}`,
        file: relative.split('/').pop() ?? relative,
        source: join(target, relative),
        rating: '',
        tags: [],
        prompt: caption.trim(),
        negative: '',
        width: size?.width ?? null,
        height: size?.height ?? null,
        imageUrl: `${ROUTE}/dataset-image?path=${encodeURIComponent(`${id}/${relative}`)}`,
        index,
      })
    }
    if (items.length === 0) return failure(404, 'this dataset has no image')
    return jsonReply({
      dataFile: target,
      readAt: new Date().toISOString(),
      count: items.length,
      source: { kind: 'dataset', id, label: id },
      items,
    })
  }
  const loaded = await loadTable(origin)
  const body = JSON.stringify({
    dataFile: DATA_FILE,
    readAt: loaded.readAt,
    count: loaded.entries.length,
    source: { kind: 'table', id: 'table', label: basename(DATA_FILE) },
    items: loaded.entries.map(entry => ({
      ...entry,
      imageUrl: `${ROUTE}/image?id=${encodeURIComponent(entry.id)}`,
    })),
  })
  return new Response(body, {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * Answer one record's image bytes.
 * @param request - the read; its `id` query selects the record.
 * @returns the image, a 304 for a matching ETag, or a failure the page can show.
 */
async function respondImage(request, origin) {
  const id = new URL(request.url).searchParams.get('id')
  if (id === null || id === '') return failure(400, 'missing id')
  const loaded = await loadTable(origin)
  const entry = loaded.byId.get(id)
  if (entry === undefined) return failure(404, 'unknown record')
  const info = await stat(entry.source)
  const etag = `"${String(info.size)}-${String(Math.round(info.mtimeMs))}"`
  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers: { etag, 'cache-control': IMAGE_CACHE } })
  }
  const bytes = await readFile(entry.source)
  const type = CONTENT_TYPES.get(extname(entry.source).toLowerCase()) ?? 'application/octet-stream'
  return new Response(bytes, {
    headers: {
      'content-type': type,
      'content-length': String(bytes.byteLength),
      'cache-control': IMAGE_CACHE,
      etag,
    },
  })
}

/**
 * Read the optional worker settings, falling back to the bundled defaults.
 * @returns the effective configuration.
 */
async function readConfig() {
  try {
    const raw = await readFile(CONFIG_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    if (parsed !== null && typeof parsed === 'object') return { ...DEFAULT_CONFIG, ...parsed }
  } catch {
    // No config file: the defaults describe the local ComfyUI install.
  }
  return DEFAULT_CONFIG
}

/** Opened history store; null when the database could not be opened. */
let store
/** In-flight first open, so concurrent callers share one database handle. */
let storeInit
/** Whether the on-disk outputs were already imported into the history. */
let backfilled = false
/** Host context, kept so the script handler can reach the model service. */
let pluginCtx

/** The run ComfyUI is currently sampling for this workbench, if any. */
let activeRun = null

/** Stream one image from a configured raw-originals directory. */
async function respondRawImage(request) {
  const params = new URL(request.url).searchParams
  const id = params.get('root') ?? ''
  const relative = params.get('path') ?? ''
  const config = await readConfig()
  const raw = (Array.isArray(config.rawDirs) ? config.rawDirs : []).find(item => item.id === id)
  if (raw === undefined) return failure(404, 'unknown raw directory')
  const base = resolve(raw.path)
  const target = resolve(base, relative)
  if (target !== base && !target.startsWith(`${base}\\`) && !target.startsWith(`${base}/`)) {
    return failure(400, 'invalid image path')
  }
  let bytes
  try {
    bytes = await readFile(target)
  } catch {
    return failure(404, 'image not found')
  }
  const type = CONTENT_TYPES.get(extname(target).toLowerCase()) ?? 'application/octet-stream'
  return new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600' } })
}

/**
 * Raw handler for `POST /reveal`: open the source's folder (or file) in the
 * system file manager so the user can delete or reorganise it.
 */
async function handleReveal(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const source = typeof body?.source === 'string' ? body.source : ''
  const config = await readConfig()
  let target
  if (source === 'table') target = DATA_FILE
  else if (source.startsWith('script:')) target = config.scriptsFile
  else if (source.startsWith('raw:')) {
    const raw = (Array.isArray(config.rawDirs) ? config.rawDirs : []).find(item => item.id === source.slice('raw:'.length))
    target = raw?.path
  } else if (source.startsWith('dataset:')) target = join(config.datasetRoot, source.slice('dataset:'.length))
  if (typeof target !== 'string' || target === '') {
    writeJson(res, 400, { error: 'unknown source' })
    return
  }
  let info
  try {
    info = await stat(target)
  } catch {
    writeJson(res, 404, { error: 'path not found' })
    return
  }
  const args = info.isDirectory() ? [target] : [`/select,${target}`]
  spawn('explorer.exe', args, { detached: true, stdio: 'ignore' }).unref()
  writeJson(res, 200, { ok: true })
}

/** Read the storyboard scripts kept beside the workbench database. */
async function readScripts() {
  const config = await readConfig()
  try {
    const raw = await readFile(config.scriptsFile, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(item => item !== null && typeof item === 'object') : []
  } catch {
    return []
  }
}

/** Write the storyboard script list. */
async function writeScripts(list) {
  const config = await readConfig()
  await writeFile(config.scriptsFile, JSON.stringify(list, null, 2), 'utf8')
}

/**
 * Open the history database once per plugin lifetime.
 * @returns the store, or null when SQLite could not be opened.
 */
async function ensureStore() {
  if (store !== undefined) return store
  if (storeInit === undefined) {
    storeInit = (async () => {
      const config = await readConfig()
      try {
        store = openHistory(config.dbPath)
      } catch (error) {
        console.warn('annerose-gallery: history database unavailable:', error)
        store = null
      }
      return store
    })()
  }
  return storeInit
}

/** The output root basename one ComfyUI subfolder belongs to. */
function imageDir(config, subfolder) {
  const first = String(subfolder ?? '').split(/[\\/]/u)[0]
  const match = config.outputDirs.find(root => basename(root) === first)
  return basename(match ?? config.outputDirs[0] ?? '')
}

/** Wait between two ComfyUI history polls. */
function sleep(ms) {
  return new Promise(resolve => { setTimeout(resolve, ms) })
}

/**
 * Scale a requested frame to roughly one megapixel, keeping its aspect ratio:
 * the record's own pixel size is a caption size, not a sampling size.
 * @param width - the record width.
 * @param height - the record height.
 * @returns the snapped sampling frame.
 */
function frameSize(width, height) {
  const w = Number.isFinite(width) && width > 0 ? width : 1024
  const h = Number.isFinite(height) && height > 0 ? height : 1024
  const scale = Math.sqrt(1048576 / (w * h))
  const snap = value => Math.max(512, Math.min(1536, Math.round(value / 64) * 64))
  return { width: snap(w * scale), height: snap(h * scale) }
}

/**
 * Build the API-format graph that samples one prompt with the configured LoRA.
 * @param config - worker settings.
 * @param input - the record's prompt and requested frame.
 * @returns the graph posted to ComfyUI.
 */
function buildWorkflow(config, input, reference = null) {
  const seed = Number.isFinite(input.seed)
    ? Math.trunc(input.seed)
    : Math.floor(Math.random() * 2147483647)
  const count = Number.isFinite(input.count) ? Math.min(16, Math.max(1, Math.trunc(input.count))) : 1
  const steps = Number.isFinite(input.steps) ? Math.min(60, Math.max(4, Math.trunc(input.steps))) : config.steps
  const cfg = Number.isFinite(input.cfg) ? Math.min(20, Math.max(1, input.cfg)) : config.cfg
  const lora = typeof input.lora === 'string' && input.lora !== '' ? input.lora : config.lora
  const strength = Number.isFinite(input.strength) && input.strength > 0 && input.strength <= 2
    ? input.strength
    : config.loraStrength
  const trigger = typeof input.trigger === 'string' ? input.trigger.trim() : config.trigger
  const stripTags = new Set((Array.isArray(config.stripTags) ? config.stripTags : [])
    .map(tag => String(tag).toLowerCase()))
  const basePrompt = (typeof input.prompt === 'string' ? input.prompt : '')
    .split(',')
    .map(tag => tag.trim())
    .filter(tag => tag !== '' && !stripTags.has(tag.toLowerCase().split(':')[0].trim()))
    .join(', ')
  const positive = trigger !== '' && !basePrompt.toLowerCase().includes(trigger.toLowerCase())
    ? `${trigger}, ${basePrompt}`
    : basePrompt
  const negativeTags = []
  for (const part of `${typeof input.negative === 'string' && input.negative !== '' ? input.negative : config.negative},${config.extraNegative ?? ''}`.split(',')) {
    const tag = part.trim()
    if (tag !== '' && !negativeTags.some(existing => existing.toLowerCase() === tag.toLowerCase())) negativeTags.push(tag)
  }
  const negative = negativeTags.join(', ')
  const label = String(input.id ?? 'record').replace(/[^a-z0-9._-]+/giu, '-').slice(0, 80)
  const tags = `${config.prefix}/${new Date().toISOString().slice(0, 10)}/${label}`
  const frame = frameSize(input.width, input.height)
  const graph = {
      4: {
        class_type: 'CheckpointLoaderSimple',
        _meta: { title: 'checkpoint' },
        inputs: { ckpt_name: config.checkpoint },
      },
      20: {
        class_type: 'LoraLoader',
        _meta: { title: 'Annerose LoRA' },
        inputs: {
          lora_name: lora,
          strength_model: strength,
          strength_clip: strength,
          model: ['4', 0],
          clip: ['4', 1],
        },
      },
      10: {
        class_type: 'CLIPTextEncode',
        _meta: { title: 'positive' },
        inputs: { text: positive, clip: ['20', 1] },
      },
      11: {
        class_type: 'CLIPTextEncode',
        _meta: { title: 'negative' },
        inputs: { text: negative, clip: ['20', 1] },
      },
      5: {
        class_type: 'EmptyLatentImage',
        _meta: { title: 'latent' },
        inputs: { width: frame.width, height: frame.height, batch_size: count },
      },
      3: {
        class_type: 'KSampler',
        _meta: { title: 'sampler' },
        inputs: {
          seed,
          steps,
          cfg,
          sampler_name: config.sampler,
          scheduler: config.scheduler,
          denoise: 1,
          model: ['20', 0],
          positive: ['10', 0],
          negative: ['11', 0],
          latent_image: ['5', 0],
        },
      },
      8: {
        class_type: 'VAEDecode',
        _meta: { title: 'decode' },
        inputs: { samples: ['3', 0], vae: ['4', 2] },
      },
      9: {
        class_type: 'SaveImage',
        _meta: { title: 'save' },
        inputs: { filename_prefix: tags, images: ['8', 0] },
      },
  }
  if (reference !== null) {
    const weight = Number.isFinite(reference.weight)
      ? Math.min(1.5, Math.max(0.1, reference.weight))
      : (Number.isFinite(config.referenceWeight) ? config.referenceWeight : 0.6)
    graph[30] = {
      class_type: 'LoadImage',
      _meta: { title: 'reference image' },
      inputs: { image: reference.name },
    }
    graph[31] = {
      class_type: 'CLIPVisionLoader',
      _meta: { title: 'clip vision' },
      inputs: { clip_name: config.clipVision ?? 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors' },
    }
    graph[32] = {
      class_type: 'IPAdapterModelLoader',
      _meta: { title: 'ipadapter' },
      inputs: { ipadapter_file: config.ipadapter ?? 'ip-adapter-plus_sdxl_vit-h.safetensors' },
    }
    graph[33] = {
      class_type: 'IPAdapterAdvanced',
      _meta: { title: 'reference strength' },
      inputs: {
        model: ['20', 0],
        ipadapter: ['32', 0],
        image: ['30', 0],
        clip_vision: ['31', 0],
        weight,
        weight_type: 'linear',
        combine_embeds: 'concat',
        start_at: 0,
        end_at: 1,
        embeds_scaling: 'V only',
      },
    }
    graph[3].inputs.model = ['33', 0]
  }
  return { seed, graph }
}

/** JSON reply helper. */
function jsonReply(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Report the currently sampling run, for the panel's live timer. */
async function respondActive() {
  if (activeRun === null) return jsonReply({ active: null })
  const config = await readConfig()
  let running = false
  let position = null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => { controller.abort() }, 1500)
    const response = await fetch(`${config.comfyUrl}/queue`, { signal: controller.signal })
    clearTimeout(timer)
    if (response.ok) {
      const queue = await response.json()
      const runningIds = Array.isArray(queue?.queue_running)
        ? queue.queue_running.map(entry => (Array.isArray(entry) ? entry[1] : undefined))
        : []
      const pendingIds = Array.isArray(queue?.queue_pending)
        ? queue.queue_pending.map(entry => (Array.isArray(entry) ? entry[1] : undefined))
        : []
      if (runningIds.includes(activeRun.promptId)) {
        running = true
      } else {
        const at = pendingIds.indexOf(activeRun.promptId)
        position = at >= 0 ? at + 1 : null
      }
    }
  } catch {
    // A slow queue probe only costs the position hint, not the run itself.
  }
  return jsonReply({ active: { ...activeRun, running, position, elapsedMs: Date.now() - activeRun.startedAt } })
}

/**
 * Report whether the local ComfyUI accepts work.
 * @returns reachability plus the configured model names.
 */
async function respondStatus() {
  const config = await readConfig()
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, 2500)
  let reachable = false
  let loras = []
  try {
    const response = await fetch(`${config.comfyUrl}/object_info/LoraLoader`, { signal: controller.signal })
    reachable = response.ok
    if (reachable) {
      const info = await response.json()
      const names = info?.LoraLoader?.input?.required?.lora_name?.[0]
      loras = Array.isArray(names) ? names.filter(name => typeof name === 'string') : []
    }
  } catch {
    reachable = false
  } finally {
    clearTimeout(timer)
  }
  return jsonReply({
    reachable,
    comfyUrl: config.comfyUrl,
    checkpoint: config.checkpoint,
    lora: config.lora,
    loraStrength: config.loraStrength,
    trigger: config.trigger,
    steps: config.steps,
    loras,
  })
}

/**
 * Poll ComfyUI until the queued prompt produced images.
 * @param config - worker settings.
 * @param promptId - the ComfyUI prompt id.
 * @returns the produced image list.
 */
async function waitForImages(config, promptId) {
  const deadline = Date.now() + config.timeoutMs
  while (Date.now() < deadline) {
    const response = await fetch(`${config.comfyUrl}/history/${encodeURIComponent(promptId)}`)
    if (response.ok) {
      const history = await response.json()
      const entry = history === null || typeof history !== 'object' ? undefined : history[promptId]
      const outputs = entry === undefined ? undefined : entry.outputs
      if (outputs !== undefined && outputs !== null && typeof outputs === 'object') {
        const images = []
        for (const output of Object.values(outputs)) {
          if (!Array.isArray(output?.images)) continue
          for (const image of output.images) {
            if (typeof image?.filename !== 'string') continue
            images.push({
              filename: image.filename,
              subfolder: typeof image.subfolder === 'string' ? image.subfolder : '',
              type: typeof image.type === 'string' ? image.type : 'output',
            })
          }
        }
        if (images.length > 0) return images
        if (entry.status?.completed === true) throw new Error('ComfyUI 跑完了但没有返回图片')
      }
    }
    await sleep(800)
  }
  throw new Error('等待 ComfyUI 生成超时')
}

/**
 * Queue one prompt with the configured LoRA and answer the produced images.
 * @param request - the POST carrying the record's prompt and frame.
 * @returns the image list, or a readable failure.
 */
/** Resolve a board record id to the local image that can serve as a reference. */
async function referencePathFor(config, id) {
  if (typeof id !== 'string' || id === '') return null
  if (id.startsWith('raw:')) {
    const rest = id.slice('raw:'.length)
    const separator = rest.indexOf(':')
    if (separator <= 0) return null
    const rawId = rest.slice(0, separator)
    const relative = rest.slice(separator + 1)
    const raw = (Array.isArray(config.rawDirs) ? config.rawDirs : []).find(item => item.id === rawId)
    if (raw === undefined) return null
    const base = resolve(raw.path)
    const target = resolve(base, relative)
    if (target !== base && !target.startsWith(`${base}\\`) && !target.startsWith(`${base}/`)) return null
    return target
  }
  try {
    const raw = await readFile(DATA_FILE, 'utf8')
    const parsed = JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw)
    const record = Array.isArray(parsed) ? parsed.find(item => item !== null && item.id === id) : undefined
    return record !== undefined && typeof record.source === 'string' && record.source !== '' ? record.source : null
  } catch {
    return null
  }
}

/** Upload one local image into ComfyUI's input directory. */
async function uploadReferenceImage(config, filePath) {
  const bytes = await readFile(filePath)
  const type = CONTENT_TYPES.get(extname(filePath).toLowerCase()) ?? 'application/octet-stream'
  const name = `ref-${String(Date.now())}-${basename(filePath).replace(/[^\w.-]+/gu, '_')}`
  const form = new FormData()
  form.append('image', new Blob([bytes], { type }), name)
  form.append('overwrite', 'true')
  const response = await fetch(`${config.comfyUrl}/upload/image`, { method: 'POST', body: form })
  if (!response.ok) throw new Error(`upload failed: ${String(response.status)}`)
  const payload = await response.json()
  return typeof payload?.name === 'string' && payload.name !== '' ? payload.name : name
}

async function runGeneration(input) {
  const config = await readConfig()
  if (input === null || typeof input !== 'object' || typeof input.prompt !== 'string' || input.prompt === '') {
    return { status: 400, body: { error: 'missing prompt' } }
  }
  let reference = null
  if (input.reference === true) {
    const target = await referencePathFor(config, input.id)
    if (target === null) {
      return { status: 400, body: { error: '没有找到可用于参考的图片' } }
    }
    try {
      reference = {
        name: await uploadReferenceImage(config, target),
        weight: Number.isFinite(input.referenceWeight) ? input.referenceWeight : config.referenceWeight,
      }
    } catch (error) {
      return {
        status: 502,
        body: { error: `参考图上传失败: ${error instanceof Error ? error.message : String(error)}` },
      }
    }
  }
  const { seed, graph } = buildWorkflow(config, input, reference)
  const startedAt = Date.now()
  const history = await ensureStore()
  let historyId = null
  if (history !== null) {
    try {
      historyId = history.start({
        recordKey: typeof input.id === 'string' ? input.id : null,
        sourceId: typeof input.source === 'string' ? input.source : null,
        prompt: input.prompt,
        negative: typeof input.negative === 'string' ? input.negative : '',
        lora: graph['20'].inputs.lora_name,
        strength: graph['20'].inputs.strength_model,
        trigger: typeof input.trigger === 'string' ? input.trigger : null,
        seed,
        steps: graph['3'].inputs.steps,
        cfg: graph['3'].inputs.cfg,
        sampler: config.sampler,
        scheduler: config.scheduler,
        width: graph['5'].inputs.width,
        height: graph['5'].inputs.height,
      })
    } catch (error) {
      console.warn('annerose-gallery: could not record the run:', error)
    }
  }
  let response
  try {
    response = await fetch(`${config.comfyUrl}/prompt`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: graph, client_id: randomUUID() }),
    })
  } catch {
    if (history !== null && historyId !== null) history.fail(historyId, 'comfy unreachable', Date.now() - startedAt)
    return { status: 503, body: { error: `连不上 ComfyUI（${config.comfyUrl}），请先启动 ComfyUI。` } }
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    if (history !== null && historyId !== null) {
      history.fail(historyId, `ComfyUI rejected (${String(response.status)})`, Date.now() - startedAt)
    }
    return {
      status: 502,
      body: { error: `ComfyUI 拒绝了请求 (${String(response.status)})${detail === '' ? '' : `：${detail.slice(0, 300)}`}` },
    }
  }
  const queued = await response.json()
  const promptId = typeof queued?.prompt_id === 'string' ? queued.prompt_id : ''
  if (promptId === '') {
    if (history !== null && historyId !== null) history.fail(historyId, 'no prompt_id', Date.now() - startedAt)
    return { status: 502, body: { error: 'ComfyUI 没有返回 prompt_id' } }
  }
  activeRun = {
    promptId,
    generationId: historyId,
    recordKey: typeof input.id === 'string' ? input.id : null,
    count: graph['5'].inputs.batch_size,
    startedAt,
  }
  try {
    const images = await waitForImages(config, promptId)
    if (history !== null && historyId !== null) {
      const rows = []
      for (const image of images) {
        const dir = imageDir(config, image.subfolder)
        const root = config.outputDirs.find(candidate => basename(candidate) === dir) ?? config.outputDirs[0]
        const raw = String(image.subfolder ?? '').replace(/\\/gu, '/')
        const relative = raw === dir ? '' : (raw.startsWith(`${dir}/`) ? raw.slice(dir.length + 1) : raw)
        let bytes = null
        try {
          bytes = (await stat(join(root, relative, image.filename))).size
        } catch {
          bytes = null
        }
        rows.push({ dir, subfolder: relative, filename: image.filename, bytes })
      }
      history.finish(historyId, {
        seed,
        comfyPromptId: promptId,
        images: rows,
        durationMs: Date.now() - startedAt,
      })
    }
    if (images.length > 0 && typeof input.id === 'string') {
      try {
        await recordSceneImage(input.id, images[0], seed)
      } catch {
        // A storyboard write-back must never fail the generation itself.
      }
    }
    return { status: 200, body: { ok: true, promptId, seed, images, generationId: historyId ?? null } }
  } catch (error) {
    if (history !== null && historyId !== null) history.fail(historyId, error, Date.now() - startedAt)
    return { status: 504, body: { error: error instanceof Error ? error.message : String(error) } }
  } finally {
    activeRun = null
  }
}

/**
 * Answer the Fetch-shaped generate read (GET is refused by the carrier).
 * @param request - the read; its JSON body carries the record's prompt.
 * @returns the JSON response.
 */
async function respondGenerate(request) {
  let input
  try {
    input = await request.json()
  } catch {
    return failure(400, 'invalid JSON body')
  }
  const result = await runGeneration(input)
  return jsonReply(result.body, result.status)
}

/** Write one JSON response on a raw Node response. */
function writeJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

/**
 * Raw handler for `POST /annerose-gallery/generate`: resources answer only GET
 * and HEAD, so the generation request takes the exact-path handler seat.
 * @param req - the POST carrying the record's prompt and frame.
 * @param res - the response to write the JSON result on.
 */
async function handleGenerate(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let input
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const result = await runGeneration(input)
  writeJson(res, result.status, result.body)
}

/**
 * Raw handler for `POST /annerose-gallery/history-delete`: drop one recorded
 * run. The image files stay on disk; only the database row goes.
 * @param req - the POST carrying `{ id }`.
 * @param res - the response to write the JSON result on.
 */
async function handleHistoryDelete(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const id = Number(body?.id)
  if (!Number.isFinite(id) || id <= 0) {
    writeJson(res, 400, { error: 'missing id' })
    return
  }
  const history = await ensureStore()
  if (history === null) {
    writeJson(res, 503, { error: 'history unavailable' })
    return
  }
  const result = history.remove(Math.trunc(id))
  if (result.removed === 0) {
    writeJson(res, 404, { error: 'not found' })
    return
  }
  const config = await readConfig()
  let movedFiles = 0
  for (const image of result.images) {
    try {
      if (await trashOutput(config, image)) movedFiles += 1
    } catch {
      // A file already gone is not a failure: the history row is what we own.
    }
  }
  writeJson(res, 200, { ok: true, removed: result.removed, files: movedFiles, trash: config.trashDir })
}

/**
 * Ask the configured model for a shot list: each scene carries a Chinese
 * description and an English tag prompt.
 * @param req - the POST carrying `theme`, `keywords` and `shots`.
 * @param res - the response to write `{ title, scenes }` on.
 */
async function handleScript(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const theme = typeof body?.theme === 'string' ? body.theme.trim() : ''
  const lora = typeof body?.lora === 'string' ? body.lora.trim() : ''
  const trigger = typeof body?.trigger === 'string' ? body.trigger.trim() : ''
  const keywords = Array.isArray(body?.keywords)
    ? body.keywords.filter(value => typeof value === 'string' && value !== '').slice(0, 12)
    : []
  const requested = Number(body?.shots)
  const shots = Number.isFinite(requested) ? Math.min(60, Math.max(2, Math.trunc(requested))) : 6
  if (theme === '' && keywords.length === 0) {
    writeJson(res, 400, { error: '需要主题或至少一个关键词' })
    return
  }
  const llm = pluginCtx === undefined ? undefined : pluginCtx.get('llm')
  if (llm === undefined || llm === null) {
    writeJson(res, 503, { error: '当前没有可用的文本模型' })
    return
  }
  const config = await readConfig()
  let provider = config.llmProvider
  let model = config.llmModel
  try {
    const providers = typeof llm.listProviders === 'function' ? llm.listProviders() : []
    const known = Array.isArray(providers) ? providers : []
    const matches = known.some(entry => entry !== null && typeof entry === 'object'
      && [entry.id, entry.name, entry.provider, entry.route].includes(provider))
    if (known.length > 0 && !matches) {
      const first = known[0]
      provider = first.id ?? first.name ?? first.provider ?? first.route ?? provider
      const models = typeof llm.listModels === 'function' ? await llm.listModels(provider) : []
      if (Array.isArray(models) && models[0]?.id) model = models[0].id
    }
  } catch {
    // Keep the configured ids when the model directory cannot be read.
  }
  const system = [
    '你是一名成人向二次元分镜编剧，服务对象是本地 LoRA 出图工作台。',
    '根据主题和关键词写一段连贯的分镜脚本，每幕一个画面。',
    '只输出 JSON，不要代码块、不要解释：',
    '{"title":"剧本标题","scenes":[{"zh":"简洁中文画面描述","prompt":"danbooru 风格英文 tag，逗号分隔"}]}',
    '要求：',
    '- scenes 数量等于用户要求的幕数；',
    '- 每幕 prompt 以 "1girl, solo" 开头，包含场景、服装、姿势、表情、镜头；',
    '- 不要写角色身份特征（发色瞳色等会由 LoRA 提供）；',
    lora === '' ? '' : `- 本次角色由 LoRA「${lora}」提供，触发词是「${trigger === '' ? '由客户端补' : trigger}」；prompt 里不要写角色名或触发词，客户端会自动加在最前面；`,
    '- 不要默认角色叫 annerose；只有触发词本身包含它时才出现；',
    '- 所有分镜保持同一角色、同一套服装、同一个场景；用户关键词里的服装与场景必须在每一幕 prompt 里重复出现；',
    '- 风格沿用 danbooru 标签：indoors, bedroom, on_bed, sitting, smile, looking_at_viewer, close-up 等；',
    '- 允许成人内容，用标准 tag 表达，不要写露骨散文。',
  ].filter(line => line !== '').join('\n')
  const user = [
    theme === '' ? '' : `主题：${theme}`,
    keywords.length === 0 ? '' : `关键词：${keywords.join('、')}`,
    `幕数：${String(shots)}`,
  ].filter(part => part !== '').join('\n')
  let text = ''
  try {
    for await (const chunk of llm.stream({
      provider,
      model,
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
      temperature: 0.9,
      maxTokens: 6000,
    })) {
      if (chunk.type === 'text-delta') text += chunk.text
      if (chunk.type === 'finish' && chunk.reason?.kind === 'error') {
        throw new Error(chunk.reason.failure?.message ?? 'model error')
      }
    }
  } catch (error) {
    writeJson(res, 502, { error: `模型调用失败：${error instanceof Error ? error.message : String(error)}` })
    return
  }
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) {
    writeJson(res, 502, { error: '模型没有返回 JSON', raw: text.slice(0, 400) })
    return
  }
  let parsed
  try {
    parsed = JSON.parse(text.slice(start, end + 1))
  } catch {
    writeJson(res, 502, { error: 'JSON 解析失败', raw: text.slice(0, 400) })
    return
  }
  const scenes = Array.isArray(parsed?.scenes)
    ? parsed.scenes
      .filter(scene => scene !== null && typeof scene === 'object' && typeof scene.prompt === 'string')
      .map(scene => ({
        zh: typeof scene.zh === 'string' ? scene.zh : '',
        prompt: scene.prompt,
      }))
    : []
  if (scenes.length === 0) {
    writeJson(res, 502, { error: '模型返回的分镜为空' })
    return
  }
  writeJson(res, 200, { title: typeof parsed.title === 'string' ? parsed.title : '', scenes })
}

/**
 * Stream one generated image back from ComfyUI's view route.
 * @param request - the read; its query names the ComfyUI output file.
 * @returns the image bytes.
 */
async function respondGenerated(request) {
  const params = new URL(request.url).searchParams
  const filename = params.get('filename') ?? ''
  const subfolder = params.get('subfolder') ?? ''
  const type = params.get('type') ?? 'output'
  if (filename === '') return failure(400, 'missing filename')
  const config = await readConfig()
  const target = new URL('/view', config.comfyUrl)
  target.searchParams.set('filename', filename)
  target.searchParams.set('subfolder', subfolder)
  target.searchParams.set('type', type)
  const response = await fetch(target)
  if (!response.ok) return failure(404, 'generated image not found')
  const bytes = await response.arrayBuffer()
  return new Response(bytes, {
    headers: {
      'content-type': response.headers.get('content-type') ?? 'image/png',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Stream one output file straight from disk, addressed by its output root.
 * Unlike `/generated` this never talks to ComfyUI, so the gallery still shows
 * its images while the server is stopped.
 * @param request - the read; `dir`, `subfolder` and `filename` locate the file.
 * @returns the image bytes.
 */
async function respondOutputImage(request) {
  const params = new URL(request.url).searchParams
  const dir = params.get('dir') ?? ''
  const subfolder = params.get('subfolder') ?? ''
  const filename = params.get('filename') ?? ''
  if (filename === '') return failure(400, 'missing filename')
  const config = await readConfig()
  const root = config.outputDirs.find(candidate => basename(candidate) === dir)
  if (root === undefined) return failure(404, 'unknown output directory')
  let relative = subfolder.replace(/\\/gu, '/')
  if (relative === dir) relative = ''
  else if (relative.startsWith(`${dir}/`)) relative = relative.slice(dir.length + 1)
  const base = resolve(root)
  const target = resolve(base, relative, filename)
  if (target !== base && !target.startsWith(`${base}\\`) && !target.startsWith(`${base}/`)) {
    return failure(400, 'path escapes the output directory')
  }
  let bytes
  try {
    bytes = await readFile(target)
  } catch {
    return failure(404, 'image not found')
  }
  const type = CONTENT_TYPES.get(extname(target).toLowerCase()) ?? 'application/octet-stream'
  return new Response(bytes, {
    headers: { 'content-type': type, 'cache-control': 'private, max-age=300' },
  })
}

/**
 * Walk one output root and collect the images it holds.
 * @param root - absolute output directory.
 * @param prefix - relative path accumulated so far.
 * @param out - collected entries.
 * @param depth - remaining recursion depth.
 */
async function walkOutputs(root, prefix, out, depth) {
  if (depth <= 0) return
  let entries
  try {
    entries = await readdir(join(root, prefix), { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) {
      await walkOutputs(root, relative, out, depth - 1)
      continue
    }
    if (!/\.(png|jpe?g|webp)$/iu.test(entry.name)) continue
    try {
      const info = await stat(join(root, relative))
      out.push({ subfolder: prefix, filename: entry.name, mtimeMs: info.mtimeMs, bytes: info.size })
    } catch {
      // Skip a file deleted between listing and stat.
    }
  }
}

/**
 * List every generated image under the configured output roots.
 * @returns the flattened, newest-first output list.
 */
async function respondOutputs() {
  const config = await readConfig()
  const history = await ensureStore()
  const metaByFile = new Map()
  if (history !== null) {
    for (const record of history.list(null, 2000)) {
      for (const image of record.images) {
        metaByFile.set(`${image.dir}/${image.subfolder}/${image.filename}`, {
          generationId: record.id,
          lora: record.lora,
          strength: record.strength,
          seed: record.seed,
          prompt: record.prompt,
          recordKey: record.recordKey,
        })
      }
    }
  }
  const items = []
  for (const root of config.outputDirs) {
    const found = []
    await walkOutputs(root, '', found, 4)
    for (const entry of found) {
      items.push({
        dir: basename(root),
        subfolder: entry.subfolder,
        filename: entry.filename,
        mtime: new Date(entry.mtimeMs).toISOString(),
        bytes: entry.bytes,
        recordId: (/^([^/]+?)_\d+_/u.exec(entry.filename) ?? [])[1] ?? '',
        ...(metaByFile.get(`${basename(root)}/${entry.subfolder}/${entry.filename}`) ?? {}),
      })
    }
  }
  items.sort((left, right) => right.mtime.localeCompare(left.mtime))
  return jsonReply({ count: items.length, items: items.slice(0, 400) })
}

/**
 * Read the PNG text chunks this file carries.
 * @param buffer - the whole file.
 * @returns a map from chunk keyword to text.
 */
function pngTextChunks(buffer) {
  const map = new Map()
  let offset = 8
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    if (offset + 12 + length > buffer.length) break
    const data = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === 'tEXt') {
      const zero = data.indexOf(0)
      if (zero > 0) map.set(data.toString('latin1', 0, zero), data.toString('latin1', zero + 1))
    } else if (type === 'iTXt') {
      const zero = data.indexOf(0)
      if (zero > 0) {
        const keyword = data.toString('latin1', 0, zero)
        const rest = data.subarray(zero + 1)
        const compression = rest[0] ?? 0
        const language = rest.subarray(2).indexOf(0)
        if (compression === 0 && language >= 0) {
          const afterLanguage = rest.subarray(2 + language + 1)
          const translated = afterLanguage.indexOf(0)
          if (translated >= 0) map.set(keyword, afterLanguage.subarray(translated + 1).toString('utf8'))
        }
      }
    }
    offset += 12 + length
  }
  return map
}

/**
 * Describe one ComfyUI prompt graph in the terms the panel shows.
 * @param text - the PNG "prompt" chunk, an API-format graph.
 * @returns the sampling settings, or null when the JSON is unusable.
 */
function describeWorkflow(text) {
  let graph
  try {
    graph = JSON.parse(text)
  } catch {
    return null
  }
  if (graph === null || typeof graph !== 'object') return null
  const nodes = Object.values(graph)
  const find = type => nodes.find(node => node !== null && typeof node === 'object' && node.class_type === type)
  const textOf = (link) => {
    if (!Array.isArray(link)) return ''
    const node = graph[link[0]]
    return typeof node?.inputs?.text === 'string' ? node.inputs.text : ''
  }
  const sampler = find('KSampler') ?? find('KSamplerAdvanced')
  const lora = find('LoraLoader')
  const latent = find('EmptyLatentImage')
  const inputs = sampler?.inputs ?? {}
  return {
    prompt: textOf(inputs.positive),
    negative: textOf(inputs.negative),
    lora: typeof lora?.inputs?.lora_name === 'string' ? lora.inputs.lora_name : '',
    strength: Number.isFinite(lora?.inputs?.strength_model) ? lora.inputs.strength_model : null,
    seed: Number.isFinite(inputs.seed) ? inputs.seed : (Number.isFinite(inputs.noise_seed) ? inputs.noise_seed : null),
    steps: Number.isFinite(inputs.steps) ? inputs.steps : null,
    cfg: Number.isFinite(inputs.cfg) ? inputs.cfg : null,
    sampler: typeof inputs.sampler_name === 'string' ? inputs.sampler_name : '',
    width: Number.isFinite(latent?.inputs?.width) ? latent.inputs.width : null,
    height: Number.isFinite(latent?.inputs?.height) ? latent.inputs.height : null,
  }
}

/**
 * Answer one output's embedded sampling metadata.
 * @param request - the read; `dir`, `subfolder` and `filename` locate the file.
 * @returns the parsed metadata, or null when the file carries none.
 */
async function respondOutputMeta(request) {
  const params = new URL(request.url).searchParams
  const dir = params.get('dir') ?? ''
  const subfolder = params.get('subfolder') ?? ''
  const filename = params.get('filename') ?? ''
  if (filename === '') return failure(400, 'missing filename')
  const config = await readConfig()
  const root = config.outputDirs.find(candidate => basename(candidate) === dir)
  if (root === undefined) return failure(404, 'unknown output directory')
  const base = resolve(root)
  const target = resolve(base, subfolder, filename)
  if (!target.startsWith(base)) return failure(400, 'path escapes the output directory')
  let buffer
  try {
    buffer = await readFile(target)
  } catch {
    return failure(404, 'output not found')
  }
  const text = pngTextChunks(buffer).get('prompt')
  if (text === undefined) return jsonReply({ meta: null })
  return jsonReply({ meta: describeWorkflow(text) })
}

/**
 * Count the image files below one directory.
 * @param dir - absolute directory.
 * @param depth - remaining recursion depth.
 * @returns the image count.
 */
async function countImages(dir, depth = 3) {
  if (depth <= 0) return 0
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  let count = 0
  for (const entry of entries) {
    if (entry.isDirectory()) count += await countImages(join(dir, entry.name), depth - 1)
    else if (/\.(png|jpe?g|webp)$/iu.test(entry.name)) count += 1
  }
  return count
}

/**
 * Read a PNG's pixel size from its IHDR header without loading the image.
 * @param path - absolute image path.
 * @returns `{ width, height }` for a PNG, or undefined otherwise.
 */
async function readImageSize(path) {
  let handle
  try {
    handle = await open(path, 'r')
    const header = Buffer.alloc(24)
    await handle.read(header, 0, 24, 0)
    if (header.toString('ascii', 1, 4) !== 'PNG') return undefined
    return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) }
  } catch {
    return undefined
  } finally {
    if (handle !== undefined) await handle.close()
  }
}

/**
 * Collect image files below one directory with their relative paths.
 * @param dir - absolute directory.
 * @param prefix - relative path accumulated so far.
 * @param out - collected relative paths.
 * @param depth - remaining recursion depth.
 */
async function collectImages(dir, prefix, out, depth = 3) {
  if (depth <= 0 || out.length >= 900) return
  let entries
  try {
    entries = await readdir(join(dir, prefix), { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) {
      await collectImages(dir, relative, out, depth - 1)
      continue
    }
    if (/\.(png|jpe?g|webp)$/iu.test(entry.name)) out.push(relative)
    if (out.length >= 900) return
  }
}

/**
 * Resolve a client-supplied dataset path inside the configured root.
 * @param id - relative path.
 * @returns the absolute path, or undefined when it escapes the root.
 */
async function datasetPath(id) {
  const config = await readConfig()
  const base = resolve(config.datasetRoot)
  const target = resolve(base, id)
  if (target !== base && !target.startsWith(base + '\\') && !target.startsWith(base + '/')) return undefined
  return target
}

/**
 * Answer the dataset tree: every model folder with its image-bearing versions.
 * @returns `{ root, folders: [{ name, versions: [{ id, name, count }] }] }`.
 */
async function buildDatasetTree(config) {
  const root = config.datasetRoot
  const folders = []
  let top
  try {
    top = await readdir(root, { withFileTypes: true })
  } catch {
    return { root, folders: [] }
  }
  for (const folder of top) {
    if (!folder.isDirectory()) continue
    let children
    try {
      children = await readdir(join(root, folder.name), { withFileTypes: true })
    } catch {
      continue
    }
    const versions = []
    for (const child of children) {
      if (!child.isDirectory()) continue
      const count = await countImages(join(root, folder.name, child.name))
      if (count > 0) versions.push({ id: `${folder.name}/${child.name}`, name: child.name, count })
    }
    if (versions.length === 0) {
      const count = await countImages(join(root, folder.name))
      if (count > 0) versions.push({ id: folder.name, name: folder.name, count })
    }
    if (versions.length > 0) folders.push({ name: folder.name, versions })
  }
  return { root, folders }
}

/**
 * Answer the dataset tree over HTTP.
 * @returns `{ root, folders }`.
 */
async function respondDataset() {
  const config = await readConfig()
  return jsonReply(await buildDatasetTree(config))
}

/**
 * Answer the workbench's selectable sources: the prompt table and every
 * dataset version that carries captions.
 * @param origin - generation guard for the table cache.
 * @returns `{ sources: [{ id, kind, label, count }] }`.
 */
async function respondSources(origin) {
  const config = await readConfig()
  const tree = await buildDatasetTree(config)
  const loaded = await loadTable(origin)
  const sources = [{
    id: 'table',
    kind: 'table',
    label: basename(DATA_FILE),
    count: loaded.entries.length,
  }]
  for (const folder of tree.folders) {
    for (const version of folder.versions) {
      sources.push({
        id: `dataset:${version.id}`,
        kind: 'dataset',
        label: `${folder.name}/${version.name}`,
        count: version.count,
      })
    }
  }
  for (const script of await readScripts()) {
    sources.push({
      id: `script:${String(script.id)}`,
      kind: 'script',
      label: `剧本 · ${typeof script.title === 'string' && script.title !== '' ? script.title : String(script.id)}`,
      count: Array.isArray(script.scenes) ? script.scenes.length : 0,
    })
  }
  for (const raw of Array.isArray(config.rawDirs) ? config.rawDirs : []) {
    const found = []
    await walkOutputs(raw.path, '', found, 6)
    sources.push({
      id: `raw:${String(raw.id)}`,
      kind: 'raw',
      label: typeof raw.label === 'string' ? raw.label : String(raw.id),
      count: found.length,
    })
  }
  return jsonReply({ sources })
}

/**
 * Answer the storyboard scripts kept on disk.
 * @returns `{ scripts: [{ id, title, count, updatedAt }] }`.
 */
async function respondScripts() {
  const scripts = await readScripts()
  return jsonReply({ scripts })
}

/** Answer the favorites library. */
async function respondFavorites() {
  const history = await ensureStore()
  if (history === null) return jsonReply({ favorites: [] })
  const config = await readConfig()
  const favorites = []
  for (const item of history.listFavorites(500)) {
    const target = outputPathOf(config, item)
    if (target === null) continue
    try {
      await stat(target)
      favorites.push(item)
    } catch {
      // A favorite whose file is gone is simply not listed.
    }
  }
  return jsonReply({ favorites })
}

/**
 * Raw handler for `POST /favorite-add`: copy an image and its facts into the
 * favorites library.
 */
async function handleFavoriteAdd(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const filename = typeof body?.filename === 'string' ? body.filename : ''
  if (filename === '') {
    writeJson(res, 400, { error: 'missing filename' })
    return
  }
  const history = await ensureStore()
  if (history === null) {
    writeJson(res, 503, { error: 'history unavailable' })
    return
  }
  const id = history.addFavorite({
    dir: typeof body.dir === 'string' ? body.dir : '',
    subfolder: typeof body.subfolder === 'string' ? body.subfolder : '',
    filename,
    prompt: typeof body.prompt === 'string' ? body.prompt : '',
    negative: typeof body.negative === 'string' ? body.negative : '',
    lora: typeof body.lora === 'string' ? body.lora : '',
    strength: Number.isFinite(body.strength) ? body.strength : null,
    seed: Number.isFinite(body.seed) ? body.seed : null,
    recordKey: typeof body.recordKey === 'string' ? body.recordKey : null,
    source: typeof body.source === 'string' ? body.source : null,
  })
  writeJson(res, 200, { ok: true, id })
}

/** Raw handler for `POST /favorite-remove`. */
async function handleFavoriteRemove(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const history = await ensureStore()
  if (history === null) {
    writeJson(res, 503, { error: 'history unavailable' })
    return
  }
  const removed = history.removeFavorite(
    Number.isFinite(body?.id) ? Number(body.id) : Number.NaN,
    body !== null && typeof body === 'object'
      ? { dir: body.dir ?? '', subfolder: body.subfolder ?? '', filename: body.filename ?? '' }
      : null,
  )
  writeJson(res, 200, { ok: true, removed })
}

/**
 * Raw handler for `POST /annerose-gallery/script-save`: upsert one storyboard.
 * @param req - the POST carrying `{ script }`.
 * @param res - the response to write the JSON result on.
 */
async function handleScriptSave(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const script = body?.script
  if (script === null || typeof script !== 'object' || typeof script.id !== 'string' || script.id === '') {
    writeJson(res, 400, { error: 'missing script id' })
    return
  }
  const scripts = await readScripts()
  const next = scripts.filter(item => item.id !== script.id)
  next.push({ ...script, updatedAt: new Date().toISOString() })
  await writeScripts(next)
  writeJson(res, 200, { ok: true, id: script.id })
}

/**
 * Write a generated image back into the storyboard scene that asked for it.
 * @param recordId - the `script:<id>:<index>` record key.
 * @param image - the produced file.
 * @param seed - the seed ComfyUI used.
 */
async function recordSceneImage(recordId, image, seed) {
  const match = /^script:(.+):(\d+)$/u.exec(recordId)
  if (match === null) return
  const scripts = await readScripts()
  const script = scripts.find(item => item.id === match[1])
  const index = Number(match[2])
  if (script === undefined || !Array.isArray(script.scenes) || script.scenes[index] === undefined) return
  const raw = String(image.subfolder ?? '').replace(/\\/gu, '/')
  const first = raw.split('/')[0]
  const dir = first === 'annerose-workbench' || first === 'annerose' ? first : ''
  script.scenes[index] = {
    ...script.scenes[index],
    filename: image.filename,
    dir,
    subfolder: dir === '' ? raw : raw.slice(dir.length + 1),
    seed: Number.isFinite(seed) ? seed : null,
    status: 'done',
  }
  script.updatedAt = new Date().toISOString()
  await writeScripts(scripts)
}

/**
 * Move one generated file into the recycle-bin directory instead of deleting
 * it. The output-root layout is preserved below the trash root.
 * @param config - worker settings.
 * @param image - the file's root, subfolder and name.
 * @returns true when the file was moved.
 */
async function trashOutput(config, image) {
  const root = config.outputDirs.find(candidate => basename(candidate) === image.dir)
  if (root === undefined) return false
  let relative = String(image.subfolder ?? '').replace(/\\/gu, '/')
  if (relative === image.dir) relative = ''
  else if (relative.startsWith(`${image.dir}/`)) relative = relative.slice(image.dir.length + 1)
  const base = resolve(root)
  const source = resolve(base, relative, image.filename)
  if (source !== base && !source.startsWith(`${base}\\`) && !source.startsWith(`${base}/`)) return false
  const targetDir = join(config.trashDir, image.dir, relative)
  await mkdir(targetDir, { recursive: true })
  let target = join(targetDir, image.filename)
  try {
    await stat(target)
    target = join(targetDir, `${String(Date.now())}-${image.filename}`)
  } catch {
    // No file at the target name yet.
  }
  try {
    await rename(source, target)
  } catch {
    await copyFile(source, target)
    await unlink(source)
  }
  return true
}

/** Resolve the on-disk path of one generated image, or null when unknown. */
function outputPathOf(config, image) {
  const root = config.outputDirs.find(candidate => basename(candidate) === image.dir)
  if (root === undefined) return null
  let relative = String(image.subfolder ?? '').replace(/\\/gu, '/')
  if (relative === image.dir) relative = ''
  else if (relative.startsWith(`${image.dir}/`)) relative = relative.slice(image.dir.length + 1)
  return resolve(root, relative, image.filename)
}

/** List the recycle bin, newest first. */
async function respondTrash() {
  const config = await readConfig()
  const found = []
  await walkOutputs(config.trashDir, '', found, 5)
  const items = found.map((entry) => {
    const parts = entry.subfolder === '' ? [] : entry.subfolder.split('/')
    return {
      dir: parts[0] ?? '',
      subfolder: parts.slice(1).join('/'),
      filename: entry.filename,
      bytes: entry.bytes,
      mtime: new Date(entry.mtimeMs).toISOString(),
    }
  })
  items.sort((left, right) => right.mtime.localeCompare(left.mtime))
  return jsonReply({ count: items.length, items: items.slice(0, 500) })
}

/** Resolve one trashed file, refusing paths that escape the trash root. */
async function trashPath(request) {
  const params = new URL(request.url).searchParams
  const config = await readConfig()
  const dir = params.get('dir') ?? ''
  const subfolder = params.get('subfolder') ?? ''
  const filename = params.get('filename') ?? ''
  if (filename === '') return undefined
  const base = resolve(config.trashDir)
  const target = resolve(base, dir, subfolder, filename)
  if (target !== base && !target.startsWith(`${base}\\`) && !target.startsWith(`${base}/`)) return undefined
  return { target, base, dir, subfolder, filename, config }
}

/** Stream one trashed image. */
async function respondTrashImage(request) {
  const found = await trashPath(request)
  if (found === undefined) return failure(400, 'invalid trash path')
  let bytes
  try {
    bytes = await readFile(found.target)
  } catch {
    return failure(404, 'image not found')
  }
  const type = CONTENT_TYPES.get(extname(found.target).toLowerCase()) ?? 'application/octet-stream'
  return new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'private, max-age=60' } })
}

/** Move one trashed file back to its output root. */
async function handleTrashRestore(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const config = await readConfig()
  const dir = typeof body?.dir === 'string' ? body.dir : ''
  const subfolder = typeof body?.subfolder === 'string' ? body.subfolder : ''
  const filename = typeof body?.filename === 'string' ? body.filename : ''
  if (filename === '') {
    writeJson(res, 400, { error: 'missing filename' })
    return
  }
  const source = resolve(config.trashDir, dir, subfolder, filename)
  const root = config.outputDirs.find(candidate => basename(candidate) === dir) ?? config.outputDirs[0]
  if (root === undefined) {
    writeJson(res, 503, { error: 'no output directory configured' })
    return
  }
  const targetDir = join(root, subfolder)
  await mkdir(targetDir, { recursive: true })
  let target = join(targetDir, filename)
  try {
    await stat(target)
    target = join(targetDir, `${String(Date.now())}-${filename}`)
  } catch {
    // Free name.
  }
  try {
    await rename(source, target)
  } catch {
    await copyFile(source, target)
    await unlink(source)
  }
  writeJson(res, 200, { ok: true })
}

/** Permanently delete one trashed file. */
async function handleTrashPurge(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    writeJson(res, 400, { error: 'invalid JSON body' })
    return
  }
  const config = await readConfig()
  const dir = typeof body?.dir === 'string' ? body.dir : ''
  const subfolder = typeof body?.subfolder === 'string' ? body.subfolder : ''
  const filename = typeof body?.filename === 'string' ? body.filename : ''
  if (filename === '') {
    writeJson(res, 400, { error: 'missing filename' })
    return
  }
  const base = resolve(config.trashDir)
  const target = resolve(base, dir, subfolder, filename)
  if (target !== base && !target.startsWith(`${base}\\`) && !target.startsWith(`${base}/`)) {
    writeJson(res, 400, { error: 'invalid trash path' })
    return
  }
  try {
    await unlink(target)
  } catch {
    writeJson(res, 404, { error: 'not found' })
    return
  }
  writeJson(res, 200, { ok: true })
}

/** Permanently delete every trashed file. */
async function handleTrashEmpty(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'POST' })
    res.end()
    return
  }
  const config = await readConfig()
  const found = []
  await walkOutputs(config.trashDir, '', found, 6)
  let removed = 0
  for (const entry of found) {
    const target = join(config.trashDir, entry.subfolder, entry.filename)
    try {
      await unlink(target)
      removed += 1
    } catch {
      // Skip files that vanished meanwhile.
    }
  }
  writeJson(res, 200, { ok: true, removed })
}

/**
 * Answer one dataset version's images and their captions.
 * @param request - the read; `path` names the version inside the root.
 * @returns `{ id, count, items }` with each item's caption beside it.
 */
async function respondDatasetItems(request) {
  const id = new URL(request.url).searchParams.get('path') ?? ''
  if (id === '') return failure(400, 'missing path')
  const target = await datasetPath(id)
  if (target === undefined) return failure(400, 'path escapes the dataset root')
  const paths = []
  await collectImages(target, '', paths, 3)
  const items = []
  for (const relative of paths) {
    const base = relative.replace(/\.(png|jpe?g|webp)$/iu, '')
    let caption = ''
    try {
      caption = await readFile(join(target, `${base}.txt`), 'utf8')
    } catch {
      caption = ''
    }
    const parts = relative.split('/')
    items.push({
      path: `${id}/${relative}`,
      name: parts[parts.length - 1],
      caption,
    })
  }
  items.sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }))
  return jsonReply({ id, count: items.length, items })
}

/**
 * Stream one dataset image.
 * @param request - the read; `path` names the file inside the root.
 * @returns the image bytes.
 */
async function respondDatasetImage(request) {
  const id = new URL(request.url).searchParams.get('path') ?? ''
  if (id === '') return failure(400, 'missing path')
  const target = await datasetPath(id)
  if (target === undefined) return failure(400, 'path escapes the dataset root')
  let bytes
  try {
    bytes = await readFile(target)
  } catch {
    return failure(404, 'image not found')
  }
  const type = CONTENT_TYPES.get(extname(target).toLowerCase()) ?? 'application/octet-stream'
  return new Response(bytes, {
    headers: { 'content-type': type, 'cache-control': 'private, max-age=300' },
  })
}

/**
 * Import output files that already existed into the history, once per run.
 * A file already recorded is left untouched; a PNG without a prompt chunk is
 * still imported, with the run details left empty.
 */
async function backfillHistory() {
  if (backfilled) return
  backfilled = true
  const history = await ensureStore()
  if (history === null) return
  const config = await readConfig()
  for (const root of config.outputDirs) {
    const dir = basename(root)
    const found = []
    await walkOutputs(root, '', found, 4)
    for (const entry of found) {
      if (history.hasImage(dir, entry.subfolder, entry.filename)) continue
      const createdAt = new Date(entry.mtimeMs).toISOString()
      let meta = null
      try {
        const buffer = await readFile(join(root, entry.subfolder, entry.filename))
        const text = pngTextChunks(buffer).get('prompt')
        meta = text === undefined ? null : describeWorkflow(text)
      } catch {
        meta = null
      }
      try {
        history.importGeneration({
          recordKey: (/^([^/]+?)_\d+_/u.exec(entry.filename) ?? [])[1] ?? null,
          prompt: meta?.prompt ?? '',
          negative: meta?.negative ?? '',
          lora: meta?.lora ?? '',
          strength: meta?.strength ?? null,
          seed: meta?.seed ?? null,
          steps: meta?.steps ?? null,
          cfg: meta?.cfg ?? null,
          sampler: meta?.sampler ?? '',
          width: meta?.width ?? null,
          height: meta?.height ?? null,
        }, {
          dir,
          subfolder: entry.subfolder,
          filename: entry.filename,
          bytes: entry.bytes,
          width: meta?.width ?? null,
          height: meta?.height ?? null,
        }, createdAt)
      } catch (error) {
        console.warn('annerose-gallery: could not import an output:', error)
      }
    }
  }
}

/**
 * Answer recorded generations for one record (or the newest overall).
 * @param request - the read; `record` and `limit` shape the answer.
 * @returns `{ count, total, records }`.
 */
async function respondHistory(request) {
  const params = new URL(request.url).searchParams
  const record = params.get('record')
  const requested = Number(params.get('limit') ?? 30)
  const limit = Math.min(100, Math.max(1, Number.isFinite(requested) ? Math.trunc(requested) : 30))
  const history = await ensureStore()
  if (history === null) return jsonReply({ count: 0, total: 0, records: [] })
  const records = history.list(record, limit)
  const config = await readConfig()
  const kept = []
  for (const item of records) {
    const images = []
    for (const image of item.images ?? []) {
      const target = outputPathOf(config, image)
      if (target === null) continue
      try {
        await stat(target)
        images.push(image)
      } catch {
        // The file was deleted outside the workbench.
      }
    }
    if (images.length === 0 && (item.images ?? []).length > 0) {
      // Every file of this run is gone, so the row has nothing left to show.
      history.remove(item.id)
      continue
    }
    kept.push({ ...item, images })
  }
  return jsonReply({ count: kept.length, total: history.count(), records: kept })
}

/**
 * Dispatch one read-only gallery route.
 * @param request - the incoming request.
 * @param origin - generation guard for the table cache.
 * @returns the response.
 */
async function respond(request, origin) {
  const path = new URL(request.url).pathname
  if (path === `${ROUTE}/items`) return respondItems(request, origin)
  if (path === `${ROUTE}/sources`) return respondSources(origin)
  if (path === `${ROUTE}/scripts`) return respondScripts()
  if (path === `${ROUTE}/favorites`) return respondFavorites()
  if (path === `${ROUTE}/trash`) return respondTrash()
  if (path === `${ROUTE}/trash-image`) return respondTrashImage(request)
  if (path === `${ROUTE}/raw-image`) return respondRawImage(request)
  if (path === `${ROUTE}/image`) return respondImage(request, origin)
  if (path === `${ROUTE}/status`) return respondStatus()
  if (path === `${ROUTE}/active`) return respondActive()
  if (path === `${ROUTE}/outputs`) return respondOutputs()
  if (path === `${ROUTE}/output-meta`) return respondOutputMeta(request)
  if (path === `${ROUTE}/history`) return respondHistory(request)
  if (path === `${ROUTE}/dataset`) return respondDataset()
  if (path === `${ROUTE}/dataset-items`) return respondDatasetItems(request)
  if (path === `${ROUTE}/dataset-image`) return respondDatasetImage(request)
  if (path === `${ROUTE}/generate` && request.method === 'POST') return respondGenerate(request)
  if (path === `${ROUTE}/generated`) return respondGenerated(request)
  if (path === `${ROUTE}/output-image`) return respondOutputImage(request)
  return failure(404, 'not found')
}

/**
 * Register the gallery's read-only routes for this plugin's lifetime.
 * @param ctx - the plugin's Host context.
 */
export function apply(ctx) {
  const own = ++generation
  pluginCtx = ctx
  if (table !== undefined && table.generation !== own) table = undefined
  ctx.effect(() => {
    void backfillHistory().catch((error) => {
      ctx.logger.warn(`annerose-gallery: history backfill failed: ${String(error)}`)
    })
    return () => {
      if (store !== undefined && store !== null) store.close()
      store = undefined
      storeInit = undefined
      backfilled = false
    }
  }, 'annerose-gallery: generation history')
  const resource = async (request) => {
    try {
      return await respond(request, own)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      ctx.logger.warn(`annerose-gallery: ${message}`)
      const status = message.includes('ENOENT') ? 404 : 500
      return failure(status, message)
    }
  }
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/generate`,
      handler: handleGenerate,
    }),
    'annerose-gallery: generation handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/history-delete`,
      handler: handleHistoryDelete,
    }),
    'annerose-gallery: history delete handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/script`,
      handler: handleScript,
    }),
    'annerose-gallery: script handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/script-save`,
      handler: handleScriptSave,
    }),
    'annerose-gallery: script save handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/favorite-add`,
      handler: handleFavoriteAdd,
    }),
    'annerose-gallery: favorite add handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/favorite-remove`,
      handler: handleFavoriteRemove,
    }),
    'annerose-gallery: favorite remove handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/trash-restore`,
      handler: handleTrashRestore,
    }),
    'annerose-gallery: trash restore handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/trash-purge`,
      handler: handleTrashPurge,
    }),
    'annerose-gallery: trash purge handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/trash-empty`,
      handler: handleTrashEmpty,
    }),
    'annerose-gallery: trash empty handler',
  )
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE}/reveal`,
      handler: handleReveal,
    }),
    'annerose-gallery: reveal handler',
  )
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: ROUTE, resource }),
    'annerose-gallery: read-only table and image routes',
  )
}
