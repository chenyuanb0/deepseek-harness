/**
 * Durable generation history for the LoRA workbench.
 *
 * The workbench keeps every sampling run — the prompt it used, the LoRA and
 * strength, the seed and frame, whether it succeeded — in one SQLite file, so a
 * page reload, a restart, or a deleted PNG never loses the record of what was
 * asked for. Images point at the files ComfyUI wrote; a missing file is a
 * broken link, not a missing history row.
 *
 * @module @dsh-local/view-e175104a-dea8-4a4a-a4d5-f6887820fd36/history
 */
import { DatabaseSync } from 'node:sqlite'

/** Schema of the workbench history file; every statement is idempotent. */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS generation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_key TEXT,
  source_id TEXT,
  prompt TEXT NOT NULL DEFAULT '',
  negative TEXT NOT NULL DEFAULT '',
  lora TEXT NOT NULL DEFAULT '',
  strength REAL,
  trigger TEXT,
  seed INTEGER,
  steps INTEGER,
  cfg REAL,
  sampler TEXT,
  scheduler TEXT,
  width INTEGER,
  height INTEGER,
  status TEXT NOT NULL DEFAULT 'running',
  error TEXT,
  comfy_prompt_id TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  duration_ms INTEGER
);
CREATE TABLE IF NOT EXISTS image (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  generation_id INTEGER NOT NULL REFERENCES generation(id) ON DELETE CASCADE,
  dir TEXT NOT NULL,
  subfolder TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL,
  bytes INTEGER,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL,
  UNIQUE (dir, subfolder, filename)
);
CREATE INDEX IF NOT EXISTS image_generation ON image(generation_id);
CREATE INDEX IF NOT EXISTS generation_record ON generation(record_key, created_at DESC);
CREATE INDEX IF NOT EXISTS generation_created ON generation(created_at DESC);
CREATE TABLE IF NOT EXISTS favorite (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image_dir TEXT NOT NULL DEFAULT '',
  subfolder TEXT NOT NULL DEFAULT '',
  filename TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  negative TEXT NOT NULL DEFAULT '',
  lora TEXT NOT NULL DEFAULT '',
  strength REAL,
  seed INTEGER,
  record_key TEXT,
  source TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (image_dir, subfolder, filename)
);
`

/**
 * Open the history file and prepare its statements.
 * @param file - absolute database path.
 * @returns the history store.
 */
export function openHistory(file) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(SCHEMA)

  const insertGeneration = db.prepare(`
    INSERT INTO generation (
      record_key, source_id, prompt, negative, lora, strength, trigger,
      seed, steps, cfg, sampler, scheduler, width, height, status, comfy_prompt_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const finishGeneration = db.prepare(`
    UPDATE generation
    SET status = 'done', finished_at = ?, duration_ms = ?, seed = COALESCE(?, seed),
        error = NULL, comfy_prompt_id = COALESCE(?, comfy_prompt_id)
    WHERE id = ?
  `)
  const failGeneration = db.prepare(`
    UPDATE generation
    SET status = 'failed', finished_at = ?, duration_ms = ?, error = ?
    WHERE id = ?
  `)
  const insertImage = db.prepare(`
    INSERT OR IGNORE INTO image (generation_id, dir, subfolder, filename, bytes, width, height, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const findImage = db.prepare('SELECT id FROM image WHERE dir = ? AND subfolder = ? AND filename = ?')
  const findGeneration = db.prepare('SELECT id FROM generation WHERE id = ?')
  const listByRecord = db.prepare(`
    SELECT * FROM generation WHERE record_key = ? ORDER BY created_at DESC, id DESC LIMIT ?
  `)
  const listRecent = db.prepare('SELECT * FROM generation ORDER BY created_at DESC, id DESC LIMIT ?')
  const listImages = db.prepare('SELECT * FROM image WHERE generation_id = ? ORDER BY id')
  const countGenerations = db.prepare('SELECT COUNT(*) AS n FROM generation')
  const deleteGeneration = db.prepare('DELETE FROM generation WHERE id = ?')
  const insertFavorite = db.prepare(`
    INSERT OR IGNORE INTO favorite (
      image_dir, subfolder, filename, prompt, negative, lora, strength, seed, record_key, source, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const deleteFavoriteById = db.prepare('DELETE FROM favorite WHERE id = ?')
  const deleteFavoriteByKey = db.prepare('DELETE FROM favorite WHERE image_dir = ? AND subfolder = ? AND filename = ?')
  const listFavoriteRows = db.prepare('SELECT * FROM favorite ORDER BY created_at DESC, id DESC LIMIT ?')

  const toGeneration = (row) => row === undefined ? undefined : {
    id: row.id,
    recordKey: row.record_key,
    sourceId: row.source_id,
    prompt: row.prompt,
    negative: row.negative,
    lora: row.lora,
    strength: row.strength,
    trigger: row.trigger,
    seed: row.seed,
    steps: row.steps,
    cfg: row.cfg,
    sampler: row.sampler,
    scheduler: row.scheduler,
    width: row.width,
    height: row.height,
    status: row.status,
    error: row.error,
    comfyPromptId: row.comfy_prompt_id,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
    durationMs: row.duration_ms,
    images: listImages.all(row.id).map((image) => ({
      dir: image.dir,
      subfolder: image.subfolder,
      filename: image.filename,
      bytes: image.bytes,
      width: image.width,
      height: image.height,
      createdAt: image.created_at,
    })),
  }

  return {
    /**
     * Record one sampling run before it is queued.
     * @param input - the prompt snapshot the run uses.
     * @returns the new generation id.
     */
    start(input) {
      const now = new Date().toISOString()
      const result = insertGeneration.run(
        input.recordKey ?? null,
        input.sourceId ?? null,
        input.prompt ?? '',
        input.negative ?? '',
        input.lora ?? '',
        Number.isFinite(input.strength) ? input.strength : null,
        input.trigger ?? null,
        Number.isFinite(input.seed) ? input.seed : null,
        Number.isFinite(input.steps) ? input.steps : null,
        Number.isFinite(input.cfg) ? input.cfg : null,
        input.sampler ?? null,
        input.scheduler ?? null,
        Number.isFinite(input.width) ? input.width : null,
        Number.isFinite(input.height) ? input.height : null,
        'running',
        null,
        now,
      )
      return Number(result.lastInsertRowid)
    },
    /**
     * Mark a run finished and attach its images.
     * @param id - the generation id.
     * @param result - seed, comfy prompt id, duration and produced images.
     */
    finish(id, result) {
      const now = new Date().toISOString()
      finishGeneration.run(
        now,
        Number.isFinite(result.durationMs) ? result.durationMs : null,
        Number.isFinite(result.seed) ? result.seed : null,
        result.comfyPromptId ?? null,
        id,
      )
      for (const image of result.images ?? []) {
        insertImage.run(
          id,
          image.dir,
          image.subfolder ?? '',
          image.filename,
          Number.isFinite(image.bytes) ? image.bytes : null,
          Number.isFinite(image.width) ? image.width : null,
          Number.isFinite(image.height) ? image.height : null,
          now,
        )
      }
    },
    /**
     * Mark a run failed.
     * @param id - the generation id.
     * @param error - the message the panel shows.
     * @param durationMs - time spent before the failure.
     */
    fail(id, error, durationMs) {
      failGeneration.run(
        new Date().toISOString(),
        Number.isFinite(durationMs) ? durationMs : null,
        error instanceof Error ? error.message : String(error),
        id,
      )
    },
    /** Whether one output file is already recorded. */
    hasImage(dir, subfolder, filename) {
      return findImage.get(dir, subfolder ?? '', filename) !== undefined
    },
    /**
     * Insert a generation that was found on disk rather than requested here.
     * @param input - the graph settings read from the PNG.
     * @param image - the file row.
     * @param createdAt - when the file was written.
     * @returns the new generation id.
     */
    importGeneration(input, image, createdAt) {
      const result = insertGeneration.run(
        input.recordKey ?? null,
        input.sourceId ?? null,
        input.prompt ?? '',
        input.negative ?? '',
        input.lora ?? '',
        Number.isFinite(input.strength) ? input.strength : null,
        input.trigger ?? null,
        Number.isFinite(input.seed) ? input.seed : null,
        Number.isFinite(input.steps) ? input.steps : null,
        Number.isFinite(input.cfg) ? input.cfg : null,
        input.sampler ?? null,
        input.scheduler ?? null,
        Number.isFinite(input.width) ? input.width : null,
        Number.isFinite(input.height) ? input.height : null,
        'done',
        null,
        createdAt,
      )
      const id = Number(result.lastInsertRowid)
      insertImage.run(
        id,
        image.dir,
        image.subfolder ?? '',
        image.filename,
        Number.isFinite(image.bytes) ? image.bytes : null,
        Number.isFinite(image.width) ? image.width : null,
        Number.isFinite(image.height) ? image.height : null,
        createdAt,
      )
      return id
    },
    /**
     * Read the runs of one record, or the newest runs overall.
     * @param recordKey - the record's id, or null for every record.
     * @param limit - how many runs to return.
     * @returns generation rows with their images.
     */
    list(recordKey, limit) {
      const rows = recordKey === null || recordKey === ''
        ? listRecent.all(limit)
        : listByRecord.all(recordKey, limit)
      return rows.map(toGeneration)
    },
    /** Total recorded runs. */
    count() {
      return countGenerations.get().n
    },
    /**
     * Copy one image and its sampling facts into the favorites library.
     * @param entry - where the image lives and what produced it.
     * @returns the favorite id.
     */
    addFavorite(entry) {
      const result = insertFavorite.run(
        entry.dir ?? '',
        entry.subfolder ?? '',
        entry.filename,
        entry.prompt ?? '',
        entry.negative ?? '',
        entry.lora ?? '',
        Number.isFinite(entry.strength) ? entry.strength : null,
        Number.isFinite(entry.seed) ? entry.seed : null,
        entry.recordKey ?? null,
        entry.source ?? null,
        new Date().toISOString(),
      )
      return Number(result.lastInsertRowid)
    },
    /** Remove one favorite by id, or by its image key when no id is known. */
    removeFavorite(id, key) {
      if (Number.isFinite(id) && id > 0) return Number(deleteFavoriteById.run(Math.trunc(id)).changes)
      if (key !== null && typeof key === 'object') {
        return Number(deleteFavoriteByKey.run(key.dir ?? '', key.subfolder ?? '', key.filename).changes)
      }
      return 0
    },
    /** List the favorites library, newest first. */
    listFavorites(limit) {
      return listFavoriteRows.all(limit).map(row => ({
        id: row.id,
        dir: row.image_dir,
        subfolder: row.subfolder,
        filename: row.filename,
        prompt: row.prompt,
        negative: row.negative,
        lora: row.lora,
        strength: row.strength,
        seed: row.seed,
        recordKey: row.record_key,
        source: row.source,
        createdAt: row.created_at,
      }))
    },
    /**
     * Remove one run from the history. Its image rows go with it; the PNG files
     * on disk are never touched.
     * @param id - the generation id.
     * @returns the number of removed runs.
     */
    remove(id) {
      const images = listImages.all(id).map(image => ({
        dir: image.dir,
        subfolder: image.subfolder,
        filename: image.filename,
      }))
      const removed = Number(deleteGeneration.run(id).changes)
      return { removed, images }
    },
    /** Whether one generation id exists. */
    has(id) {
      return findGeneration.get(id) !== undefined
    },
    /** Close the database. */
    close() {
      db.close()
    },
  }
}
