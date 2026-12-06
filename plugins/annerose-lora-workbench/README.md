# Annerose LoRA workbench

A DeepSeek Harness UI plugin that browses this machine's Annerose prompt table
as a workbench, laid out like the image workbench: a tab row, a record list, a
large canvas, and a prompt panel.

## Source and backup

The live source lives at `D:\Comfy-Desktop\lora-work\workbench`, a git
repository. The DSH profile's plugin directory
(`%USERPROFILE%\.dsh\profiles\web\created-plugins\e175104a-…`) is a junction
onto it, so DSH loads the D: drive copy directly and the code is never only on
C:. Checkpoints, LoRAs, datasets and generated images stay outside the
repository — only code, config and docs are committed.

## Layout

The page has six tabs:

- **Workbench (工作台)** — the record list on the left, the selected image on
  the canvas in the middle, and the prompt panel on the right.
- **Gallery (图库)** — every record as a full-width grid.
- **Ideas (灵感)** — the tags in the table with their counts; a tag filters the
  records.
- **Outputs (输出)** — every image generated under the configured ComfyUI
  output roots, newest first; picking one shows its embedded sampling metadata
  (LoRA, strength, seed, steps, sampler, frame) and its prompt from the PNG.
- **Data (数据)** — the training sets under `D:\lora-work\dataset`, grouped by
  model folder and version, with each image's `.txt` caption beside it.
- **Favorites (收藏)** — the starred records only.

In the workbench view the left list has *All records* and *Favorites* segments.
The canvas toolbar steps to the previous/next record and enlarges the image
(`←` / `→` also step while the canvas has focus and no field is being typed
in). The prompt panel shows the rating, dimensions, the full prompt, the
negative prompt, the tags and the source path; the prompt and the negative
prompt each have a copy button, the primary button copies the prompt, and the
star toggles the favorite.

Search matches the prompt text and the tags together. The rating chips filter
by `sensitive` / `questionable` / `explicit`.

The toolbar's **Source (数据源)** selector switches what the workbench reads:
the 229-record prompt table, or any dataset version under
`D:\lora-work\dataset` (its images with their `.txt` captions as prompts). The
choice is remembered, and every view — records, board, outputs filter — follows
it.

## Regenerating with the LoRA

The prompt panel's **Regenerate (重新生成)** button samples the selected
record's prompt with the local ComfyUI and the configured LoRA, then offers the
result beside the reference image on the canvas (**Reference / Generated**
toggle). The button reports the ComfyUI state: with the server down it says so
instead of failing silently.

Sampling uses the record's aspect ratio scaled to roughly one megapixel (the
record's own pixel size is a caption size, and sampling at it loses detail), and
prepends the LoRA trigger word when the prompt does not already contain it. The
panel's **Trigger (触发词)** field is editable; clear it to send the prompt
verbatim.

Every generation is kept: the panel's **Generations (生成记录)** strip shows the
newest result plus the earlier outputs of the same record (read from the output
directories, so they survive a page reload), and clicking a thumbnail swaps the
canvas back to it. The output index is refreshed as soon as a generation
finishes.

The strip keeps a stable newest-first order: selecting a thumbnail only changes
what the canvas shows. Each recorded run carries a small delete button that
removes the run from the history (the PNG file itself is left alone). The
canvas toolbar's enlarge button opens a full-screen viewer over the strip, with
left/right arrows and `←` / `→` to step through the recorded generations.

## Training vs generated

The **Data (数据)** tab shows each training image with its `.txt` caption. Its
**Sample and compare (生成并对比)** button sends that caption through the same
pipeline as the workbench (current LoRA, strength and trigger) and opens a
two-pane overlay: the training image on the left, the fresh generation on the
right, with the prompt, seed and frame under each side. **Sample again** reruns
it with a new seed; every comparison run is written to the history database, so
it also shows up in the outputs list and in that record's generation strip.

## Reading aid and storyboard

Under the prompt, **Chinese gloss (中文对照)** renders the English tags in
Chinese with a local tag dictionary. It is a reading aid only — the prompt sent
to ComfyUI is never changed.

The **Storyboard (剧本)** tab runs the whole chain: a one-shot-per-line script
becomes a prompt list, and the prompt list becomes images.

1. **Script** — one shot per line. A Chinese line is turned into tags by a
   local scene dictionary (`海边，微笑` → `beach, ocean, smile`); a line that is
   already English tags is kept; `中文描述 | english tags` uses the part after
   `|` verbatim.
2. **Shared prefix** — one string (character trigger, quality words) prefixed
   to every shot's prompt.
3. **Build prompts (解析提示词)** — preview the derived prompt list; each card's
   prompt is an editable text box.
4. **Generate all (生成全部)** — samples the scenes in order with the current
   LoRA, strength and trigger; a scene can be regenerated on its own.

The storyboard keeps its own LoRA, strength and trigger controls, defaulted from
the workbench settings. The trigger is prefixed to every derived prompt (unless
the line already carries it), so the prompt cards show exactly what the model
receives.

Each shot can be starred, and the storyboard header filters to the starred
shots. The workbench's left panel also carries a script picker, mirroring the
storyboard's own library list: choosing a script switches the workbench source
to that script's shots.

## Favorites library

Starring an image (an output, or a storyboard shot) copies it into the shared
favorites library stored in SQLite: the image's location plus the prompt,
negative, LoRA, strength and seed that produced it. The **Favorites (收藏)**
tab is that library — a grid of the copied images with a detail panel to read
and copy the prompt and to remove the entry. Removing a favorite never deletes
the image file.

Deleting a run no longer erases the PNG: the file is moved to
`D:\Comfy-Desktop\ComfyUI-Shared\output\_trash` under the same root/subfolder
layout, while the history row is removed. The outputs and favorites views have
a draggable divider before their detail panel, and the panel width is
remembered per browser.

The palette above the script box offers themes and keywords (setting, outfit,
act, mood, camera). Pick a few, set the shot count, and **AI writes script
(AI 写剧本)** asks the configured text model for a shot list: each scene comes
back as a Chinese description plus English tags, and lands directly in the
storyboard, ready to generate. The model route is `llmProvider` / `llmModel` in
`config.json` (defaults `deepseek-official` / `deepseek-flash`).

The shot count accepts 2–200 for a hand-written script; one AI request is capped
at 60 shots so the model's answer fits in one reply, and the batch count on the
workbench panel stays 1–8 because one ComfyUI batch of that size already fills a
16 GB card.

The script and its scenes are kept in this browser; every image is an ordinary
history row.

The storyboard is mirrored to the host at `D:\lora-work\scripts.json`, so each
script also appears in the workbench **Source (数据源)** selector as
`剧本 · <title>`. Picking it lists every shot as a record: browse the generated
frames, edit a shot's prompt and regenerate it there, and the new image is
written back into that scene's entry.

## Reference generation, live progress and paging

- **Reference (参考图)**: with a raw original or a table record selected, tick
  the reference box to run the sampler through IP-Adapter
  (`ip-adapter-plus_sdxl_vit-h`) with the record's image; the strength slider
  controls how strongly the reference pulls. The image is uploaded into
  ComfyUI's input folder for the run.
- While a run is sampling, the panel polls `/active` and shows the elapsed
  seconds (plus the queue position when ComfyUI reports one).
- The record list and gallery show 150 items first; **Show more** adds the next
  200, so a 676-image raw folder stays responsive.
- `npm run check` runs syntax checks and `npm test` also runs the history-store
  harness in `../tools/test_history2.mjs`.

## History database

Every run is recorded in SQLite at `D:\lora-work\workbench.db`
(`config.json: dbPath`) before it is queued, and closed out with `done` or
`failed` afterwards:

- `generation` — one row per run: the record key and source, the prompt and
  negative actually sent, the LoRA and strength, trigger, seed, steps, cfg,
  sampler, scheduler, frame, status, error, ComfyUI prompt id, timestamps and
  duration.
- `image` — one row per produced file: the output root, subfolder, filename,
  byte size and pixel size; unique per file so a rescan cannot duplicate it.

`GET /annerose-gallery/history?record=<id>&limit=30` returns the runs of one
record (newest first) with their images; without `record` it returns the newest
runs overall. On first use the existing output files are imported into the
database by reading the sampling graph embedded in each PNG, so images made
before the database existed still appear in the history.

The pipeline reads `config.json` next to this package (missing keys fall back to
the defaults):

```json
{
  "comfyUrl": "http://127.0.0.1:8188",
  "checkpoint": "waiIllustriousSDXL_v170.safetensors",
  "lora": "annerose_vajra_v1.safetensors",
  "loraStrength": 0.85,
  "trigger": "annerose_vajra",
  "steps": 26,
  "cfg": 5.5,
  "sampler": "euler_ancestral",
  "scheduler": "normal",
  "timeoutMs": 180000
}
```

The Host builds a checkpoint → LoRA → prompt → sampler → save graph, posts it to
ComfyUI's `/prompt`, waits for the history entry, and streams the produced
image back through its own route, so the page never talks to ComfyUI directly
and never receives a path from the browser.

## What it shows

The page reads `D:\Comfy-Desktop\comfy-batch\annerose_prompts.json` — 229
records with a source image path, `prompt`, `negative`, `tags`, `rating`,
`width` and `height`. The table is re-read from disk every time the page opens,
so it always shows the latest JSON; the reload button re-reads it without
leaving the page. Favorites, the search text, the rating filter and the open
tab are stored in this browser's `localStorage`
(`annerose-workbench.preferences.v3`).

The entry sits in the left sidebar as **Annerose workbench** (中文界面为
**Annerose 工作台**); its page replaces the conversation area, and **Back to
conversation** returns.

## How it reads the data

The Host half registers two read-only routes on the running Web server:

- `GET /annerose-gallery/items` — the record table.
- `GET /annerose-gallery/image?id=<record id>` — the image that record names.

The browser cannot open `file:` URLs, so the Host streams the bytes. No path
comes from the client: an image is addressed by its record id, so only the
files the table names can be read. Both routes use the Web carrier's default
admission, so only the authenticated GUI page on this machine can read them.
The plugin writes no file and reads nothing else.

## Removing it

Removing the bundle removes its sidebar entry and its page. The saved browser
preferences stay in this browser's storage and are reused if the bundle is
installed again.
