# Self-hosted videos in the player Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player plays videos hosted on our R2 with every feature YouTube videos have, starting with Raúl Horacio Comes's 8 clips of the Chubut Eisteddfod 2006, transcribed.

**Architecture:** A self-hosted video is recognised by its id (12 lowercase hex digits; YouTube ids are always 11 characters), so every URL helper answers from the id alone. The player drives either the YouTube iframe or a `<video>` element through one engine interface. Data: a private registry merged into `videos.json`; files on R2 under `video/<id>/`; transcription inputs on the backup disk under `propios/<id>/`, read by the existing export and reconstruction.

**Tech Stack:** Astro + TypeScript (vitest, jsdom where the tests already use it), Python 3 scripts (pytest), ffmpeg, rclone (`r2:` remote), trawsgrifio on KPC.

**Spec:** `docs/superpowers/specs/2026-12-16-videos-propios-design.md`

## Global Constraints

- Self-hosted id: `^[0-9a-f]{12}$`, the first 12 hex digits of the SHA-256 of the original file. YouTube entries keep their ids and stay byte-identical in `videos.json` (2,469 entries).
- R2 paths: `amgueddfa-media/video/<id>/video.mp4` and `…/poster.webp`; public URLs `${MEDIA_BASE}/video/<id>/video.mp4` and `…/poster.webp` (`MEDIA_BASE` in `src/lib/paths.ts`). Never under `amgueddfa-media/media/` (the catalog's mirror deletes there). Upload with `Cache-Control: public, max-age=86400`; never delete on R2.
- MP4: H.264 main profile, CRF 23, native size (640×480), AAC 96 kb/s, `-movflags +faststart`. Poster: one frame at 10 % of the duration, WebP.
- Rights line for Raúl's clips: «© Raúl Horacio Comes; reproducida con permiso del autor»; channel «Raúl Horacio Comes».
- Lyrics are never typed or recalled by Claude; only the maintainer's (`video-lyrics`).
- Every new i18n key goes in all 7 files under `src/i18n/`.
- The transcript export deletes transcripts it can't find on the backup: run `export_video_transcripts` and `reconstruct_videos` only with the backup disk mounted (`AMG_BACKUP_ROOT` in `~/.config/amgueddfa-backup.env`).
- Private material (originals, audio, raw Whisper, the registry) never enters the repo.

## Plan decisions that refine the spec

- The URL helpers answer from the id alone (12 hex = own video), instead of taking the whole entry: most call sites only hold the id, and the two id forms can't be confused. `src` stays in `videos.json` for the duration and for later sources (`externo`).
- A time link to an own video outside the player (admin cards, «▶ 1:24» on programa lines without JS) opens the MP4 at that second (`video.mp4#t=95`, which browsers honour); on edition pages the player's own `#v=…&t=…` links are unchanged.

## Review Focus

1. A transcript line clicked before the MP4's metadata has loaded: the video starts at that line, not at 0 → test in Task 2 (seek before ready is remembered and applied on `loadedmetadata`).
2. A shared link `#v=<own id>&t=95` opens the player on that video at 1:35 → test in Task 1 (`parseVideoHash` accepts own ids) and Task 2 (engine honours start).
3. The MP4 fails (404, network): the error box shows without a «Ver en YouTube» link, and the editor gets no time → test in Task 2.
4. «Siguiente» from a YouTube video to an own one and back: the right engine each time, the other one stopped and hidden → test in Task 2 (`engineFor` + switch stops the previous engine).
5. The monthly backup run with own entries in the site's `videos.json`: no YouTube calls, nothing marked gone, rows left alone → test in Task 4.

---

### Task 1: Id-based helpers for both kinds of video

**Files:**
- Modify: `src/lib/videos.ts` (type, `videoUrl`, `videoThumb`, new `isOwnVideo`, `videoTimeLink`), `src/lib/admin-video-card.ts:25` (`timeLink` uses `videoTimeLink`), `src/lib/articulos.ts:64` (id pattern), `src/scripts/admin.ts:222` (time link via `videoTimeLink`), `src/components/Transcripcion.astro:19` (same)
- Test: `tests-js/videos.test.ts` (create or extend), `tests-js/articulos.test.ts`, `tests-js/video-hash.test.ts` if present

**Interfaces:**
- Produces:
  - `Video` gains optional `src?: { tipo: 'propio'; duracion: number }` and `derechos?: string`.
  - `isOwnVideo(id: string): boolean` — `/^[0-9a-f]{12}$/`.
  - `videoUrl(id)` → own: `${MEDIA_BASE}/video/${id}/video.mp4`; else today's YouTube URL.
  - `videoThumb(id)` → own: `${MEDIA_BASE}/video/${id}/poster.webp`; else today's.
  - `videoTimeLink(id: string, t: number): string` → own: `${videoUrl(id)}#t=${Math.floor(t)}`; YouTube: `…watch?v=${id}&t=${Math.floor(t)}s`.

- [ ] **Step 1: Failing tests:**
  - `isOwnVideo('0123456789ab')` true; `isOwnVideo('vlwe6KnhK7g')`, `isOwnVideo('0123456789AB')`, `isOwnVideo('0123456789abc')` false.
  - `videoUrl('0123456789ab')` === `'https://media.amgueddfa.org/video/0123456789ab/video.mp4'`; `videoThumb` → `…/poster.webp`; YouTube ids unchanged (`https://www.youtube.com/watch?v=vlwe6KnhK7g`, `https://i.ytimg.com/vi/vlwe6KnhK7g/mqdefault.jpg`).
  - `videoTimeLink('0123456789ab', 95.7)` ends `video.mp4#t=95`; `videoTimeLink('vlwe6KnhK7g', 95.7)` ends `&t=95s`; `timeLink` gives the same.
  - An article shortcode with an own id (`0123456789ab@1:35`) parses to `{ id: '0123456789ab', start: 95 }` (check the existing shortcode test for its exact call).
  - `parseVideoHash('#v=0123456789ab&t=95')` → `{ id: '0123456789ab', t: 95 }` (expected to pass already: 6–20 chars).
- [ ] **Step 2: Run** `npx vitest run tests-js/videos.test.ts tests-js/articulos.test.ts` → FAIL (no `isOwnVideo`, own URLs are YouTube's).
- [ ] **Step 3: Implement** the signatures; widen the article pattern to `([A-Za-z0-9_-]{11}|[0-9a-f]{12})`; replace the hand-built time links in `admin.ts:222` and `Transcripcion.astro:19` with `videoTimeLink`.
- [ ] **Step 4: Run** `npx vitest run tests-js` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "videos: URL helpers for self-hosted videos"`.

### Task 2: Two engines in the player

**Files:**
- Create: `src/scripts/reproductor-motor.ts`
- Modify: `src/scripts/reproductor.ts` (use engines), `src/components/VideoPlayer.astro` (open-video label), `src/components/VideoList.astro` (`data-derechos`), `src/i18n/*.json`
- Test: `tests-js/reproductor-motor.test.ts`

**Interfaces:**
- Consumes: `isOwnVideo`, `videoUrl` (Task 1).
- Produces (in `reproductor-motor.ts`):
  - `type Engine = { load(id: string, start: number): void; seek(s: number): void; play(): void; stop(): void; time(): number; duration(): number; destroy(): void }`
  - `type EngineEvents = { onPlaying(): void; onReady(): void; onError(): void }`
  - `engineFor(id: string): 'video' | 'youtube'` — `isOwnVideo(id) ? 'video' : 'youtube'`.
  - `videoEngine(host: HTMLElement, ev: EngineEvents, make = () => document.createElement('video')): Engine` — creates `<video controls playsinline preload="metadata">` in `host`; `load` sets `src` (`videoUrl(id)`), `poster` (`videoThumb(id)`), remembers `start` and applies it on `loadedmetadata`, then calls `play()` (autoplay may be refused: swallow the rejected promise); `seek` before metadata stores the time and applies it on `loadedmetadata`; `error` → `onError`; `playing` → `onPlaying`; `time()`/`duration()` read the element (NaN → 0); `stop` pauses; `destroy` pauses, removes `src`, removes the element.
  - `youtubeEngine(host, ev): Engine` — today's `YT.Player` code (load API, nocookie host, `playerVars`, `loadVideoById({videoId, startSeconds})`), moved unchanged behind the interface; `destroy` calls the player's `destroy()` and empties `host`.

- [ ] **Step 1: Failing tests** with a fake element object passed as `make` (an `EventTarget` with `currentTime`, `duration`, `paused`, `src`, `poster`, `play()` returning a promise, `pause()`, `remove()`):
  - `engineFor('0123456789ab')` 'video'; `engineFor('vlwe6KnhK7g')` 'youtube'.
  - `load(id, 95)` sets `src` to the MP4 URL and `poster`; after a `loadedmetadata` event `currentTime` is 95 and `play` was called.
  - `seek(40)` before `loadedmetadata` → after the event `currentTime` is 40 (Review Focus 1).
  - An `error` event calls `onError`; a `playing` event calls `onPlaying`.
  - `play()` rejecting (autoplay refused) throws nothing.
  - `time()` with `currentTime` NaN → 0; `destroy()` pauses, clears `src`, removes the element.
- [ ] **Step 2: Run** `npx vitest run tests-js/reproductor-motor.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `reproductor-motor.ts`; then in `reproductor.ts` replace `player: YTPlayer` by `engine: Engine | null` plus `engineKind`. In `show()`: if `engineFor(id)` differs from the current kind, `destroy()` the current engine and create the other in `[data-rep-player]` (Review Focus 4); then `engine.load(id, start)`. `honourStart`, `tick`, line and chapter clicks, «Copiar enlace», `fromPlayer` and the `close` handler call the engine (`time`, `seek`, `play`, `stop`, `duration`). The error box hides `[data-rep-yt-error]` for own videos (Review Focus 3). The `[data-rep-yt]` link reads `t('reproductor.abrir_video')` for own videos and `t('reproductor.ver_youtube')` for YouTube. The meta line appends the card's `data-derechos` when present. `VideoList.astro` adds `data-derechos={v.derechos}` (undefined → no attribute) and, for own videos, keeps `target="_blank"` on the MP4 link. New key `reproductor.abrir_video`: es «Abrir el video», en «Open the video», cy «Agor y fideo», fr «Ouvrir la vidéo», it «Apri il video», sv «Öppna videon», zh-Hans «打开视频».
- [ ] **Step 4: Run** `npx vitest run tests-js` and `npm run build` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "videos: the player plays self-hosted videos"`.

### Task 3: The registry reaches `videos.json`

**Files:**
- Modify: `scripts/export_videos.py`
- Test: `tests/test_export_videos.py`

**Interfaces:**
- Produces: `export(tsv: Path, out: Path, propios: Path | None = None) -> int`; `propios` defaults to `../VIDEOS_PROPIOS.tsv` beside `VIDEOS.tsv` and is skipped when the file doesn't exist. Registry columns: `id, festival, year, kind, title, author, date, file, duration, rights, notes`. An own row becomes `{id, coleccion, fecha: {year, inferred: false, undated: false}, kind, title, channel: author, date, tipo: 'video', formato: 'video', src: {tipo: 'propio', duracion: int(duration)}, derechos: rights}`, appended after the YouTube entries in the existing order rule.

- [ ] **Step 1: Failing tests:** with a temp `VIDEOS.tsv` of two YouTube rows and a registry of one row, the output has three entries, the two YouTube entries equal to what `export` produced without a registry, and the own entry equal to the dict above; a registry row with a bad id (`'0123456789AB'`), an unknown festival, or no year is refused with `SystemExit` naming the id; a missing registry file changes nothing.
- [ ] **Step 2: Run** `python3 -m pytest -q tests/test_export_videos.py` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `python3 -m pytest -q` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "videos: self-hosted videos in videos.json from a private registry"`.

### Task 4: Backup and transcript tools know self-hosted videos

**Files:**
- Modify: `scripts/backup/videos.py` (`from_site`), `scripts/export_video_transcripts.py` (`export`), `scripts/reconstruct_videos.py` (`_backup_files` and the three `backup / "videos" / files[…]` stems), `scripts/reconstruct/casos.py:74`
- Create: `scripts/backup/propios.py`
- Test: `tests/test_backup_videos.py`, `tests/test_backup_propios.py`, `tests/test_export_video_transcripts.py`, `tests/test_reconstruct_cli.py`

**Interfaces:**
- Produces (`scripts/backup/propios.py`):
  - `INDEX_COLS = ['id', 'file', 'festival', 'year']`; `propios/INDEX.tsv`, `file` relative to `propios/`.
  - `backup_stems(backup: Path) -> dict[str, Path]` — id → stem path (no suffix), from `INDEX.tsv` (`backup/videos/<file>`) and `propios/INDEX.tsv` (`backup/propios/<file>`); a missing `propios/INDEX.tsv` adds nothing.
  - `add(backup: Path, vid: str, festival: str, year: int, files: dict[str, Path]) -> Path` — copies each file to `propios/<vid>/<vid><suffix>` (suffixes like `.mp4`, `.orig.mpg`, `.whisper.json`), writes or replaces the row (file `<vid>/<vid>.mp4`), returns the stem; never touches `INDEX.tsv`.
- `export_video_transcripts.export` and `reconstruct_videos` use `backup_stems` instead of building `backup / "videos" / files[id]`.
- `from_site` drops entries that have `src` (Review Focus 5).

- [ ] **Step 1: Failing tests:**
  - `from_site({'videos': [yt, own]})` returns only the YouTube video (`own` has `src`).
  - `backup_stems` on a temp backup with one `INDEX.tsv` row and one `propios/INDEX.tsv` row returns both stems at the right paths; without `propios/INDEX.tsv` only the first.
  - `add` twice for the same id keeps one row and the newest files; `INDEX.tsv` is byte-identical before and after.
  - `export()` on a temp backup whose own video has `<stem>.whisper.json` (`{"language": "es", "segments": [[0, 2.5, "Buenas noches"]]}`) writes `<out>/<id>.json` and does not delete it.
  - `reconstruct_videos --dry-run --ids <own id>` (existing CLI test pattern) finds the stem under `propios/`.
- [ ] **Step 2: Run** `python3 -m pytest -q tests/test_backup_videos.py tests/test_backup_propios.py tests/test_export_video_transcripts.py tests/test_reconstruct_cli.py` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `python3 -m pytest -q` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "videos: backup, export and reconstruction read self-hosted videos"`.

### Task 5: `videos_propios` — transcode, transcripts, upload, backup

**Files:**
- Create: `scripts/videos_propios.py`
- Test: `tests/test_videos_propios.py`

**Interfaces:**
- Consumes: `scripts.backup.propios.add` (Task 4).
- Produces:
  - `video_id(path: Path) -> str` — first 12 hex of SHA-256 of the file.
  - `transcode_cmd(src: Path, dst: Path) -> list[str]` and `poster_cmd(src: Path, dst: Path, at: float) -> list[str]` — ffmpeg argument lists with the Global Constraints' settings.
  - `whisper_files(es: dict, cy: dict) -> dict[str, dict]` — from trawsgrifio's JSON (`{language, segments: [{s, e, text, lp, …}]}`) to the names the tools read: `'.whisper.json'` → `{"language": "es", "segments": [[s, e, text], …]}`; `'.whisper-es.json'` → `{"segments": [{"s", "e", "text"}, …]}`; `'.cy-techiaith.json'` → the Welsh JSON as written (check `scripts/reconstruct/sources.py` for the confidence field it reads and map `lp` to it if the names differ).
  - CLI: `python3 -m scripts.videos_propios run --registry ../VIDEOS_PROPIOS.tsv --whisper DIR [--ids ID …] [--no-upload]` — per row: transcode and poster into a temp dir; `rclone copyto` each to `r2:amgueddfa-media/video/<id>/` with the cache header (skipped with `--no-upload`); `curl` each public URL (with `?x=<random>`) and stop on anything but 200; `propios.add(…)` with the original, the MP4 and the three transcript files from `DIR/out-es/<stem>.json` and `DIR/out-cy/<stem>.json` (`<stem>` = the original's file name without suffix). Reads `AMG_BACKUP_ROOT` from `~/.config/amgueddfa-backup.env`; exits with a message if the disk isn't mounted.

- [ ] **Step 1: Failing tests:** `video_id` of a temp file equals `hashlib.sha256(bytes).hexdigest()[:12]`; `transcode_cmd` contains `libx264`, `-crf`, `23`, `-profile:v`, `main`, `aac`, `96k`, `+faststart`; `poster_cmd` seeks to the given second and writes `.webp`; `whisper_files` on one Spanish and one Welsh segment gives the three shapes above; `run --no-upload` on a 1-second test video made by ffmpeg (`testsrc` + `sine`) in a temp backup root writes `propios/<id>/<id>.mp4` and its row, and makes no rclone call (skip the test when ffmpeg is missing).
- [ ] **Step 2: Run** `python3 -m pytest -q tests/test_videos_propios.py` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `python3 -m pytest -q` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "videos: tool to publish a self-hosted video"`.

### Task 6: Raúl's 8 clips (data; needs the backup disk)

**Files:** private: `../VIDEOS_PROPIOS.tsv`, `../SOURCES.tsv`, archive `../Eisteddfod_del_Chubut/2006/Videos/raul_comes/`; repo: `src/data/videos.json`, `public/transcripciones-video/<id>.json`, `data/reconstruccion/<id>.json`.

- [ ] **Step 1:** Ask the maintainer to connect the backup disk if `AMG_BACKUP_ROOT` isn't mounted (stop until it is).
- [ ] **Step 2:** Copy the 8 originals (MOV01266, MOV01281–01287 `.MPG`) into the archive folder; one `SOURCES.tsv` row each (backup `.respaldos/` first) with the rights line; fetch KPC's `raul2006/out-es` and `out-cy` into the private intake folder.
- [ ] **Step 3:** Registry rows: ids from `video_id`; festival `Eisteddfod_del_Chubut`, year 2006, date 2006-10-28, author «Raúl Horacio Comes», rights line. Kinds: MOV01266 and 01281–01286 `actuacion`, MOV01287 `ceremonia`. Titles from what the transcripts say (MOV01266: the guaino «La que se queda» by Chacho Echenique, as announced; choirs by the names the presenter gives, else «Coro mixto, competencia coral (noche), N de 6» in file order; MOV01287 «Cierre: entrega de premios» unless the transcript says better).
- [ ] **Step 4:** `python3 -m scripts.videos_propios run --registry ../VIDEOS_PROPIOS.tsv --whisper <intake>` → 16 URLs answer 200.
- [ ] **Step 5:** `python3 -m scripts.export_videos` → `git diff --stat src/data/videos.json` shows only 8 added entries (compare: the YouTube entries unchanged).
- [ ] **Step 6:** `python3 -m scripts.reconstruct_videos --dry-run --ids <8 ids>` → ≤ 50 windows; then without `--dry-run`; then `python3 -m scripts.export_video_transcripts` → the 8 files written, `removed` 0.
- [ ] **Step 7:** `npm run build`, `npx astro preview --port <free>`: on `/eisteddfod/chubut/2006/` open each clip; it plays, the transcript follows, a line click seeks, «Copiar enlace» gives `#v=<id>&t=…`, the meta shows the rights line.
- [ ] **Step 8: Commit** — `git commit -m "videos: Raúl Comes's 8 clips of Chubut 2006, self-hosted and transcribed"`.

### Task 7: Ship

- [ ] **Step 1:** `python3 -m pytest -q`, `npx vitest run`, `npm run build` → all pass.
- [ ] **Step 2:** Push, open the PR (what, the R2 files, the reconstruction summary line, tests), merge with `gh pr merge N --squash --subject "videos: self-hosted videos in the player (#N)"` (the maintainer approved publishing the 8 clips, 2026-12-16).
- [ ] **Step 3:** After the deploy: open `https://amgueddfa.org/eisteddfod/chubut/2006/#v=<first id>&t=10` and check the clip plays from 0:10 with its transcript.
- [ ] **Step 4:** Update the asset intake notes (private) and the `video-reconstruction` skill's Steps with one line on self-hosted videos (`propios/` on the backup); `python3 -m scripts.limpiar_worktrees --borrar`.
