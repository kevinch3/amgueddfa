# Self-hosted videos in the player — design

Status: approved for planning once the maintainer reads it, 2026-12-16. Approach A chosen by the maintainer (one player, two engines).

## Why

The site plays only YouTube videos: the list (`src/data/videos.json`), the player
(`src/scripts/reproductor.ts`), the transcripts (`public/transcripciones-video/<id>.json`), the
correction editor, chapters and markers all hang off a YouTube id. Some recordings are not on
YouTube and won't be: the first are 8 clips Raúl Horacio Comes filmed at the Chubut Eisteddfod
2006 (28 October) and lent with his photos. The maintainer wants the site to play videos it
hosts itself (and, later, videos hosted elsewhere) with everything a YouTube video has today,
transcript first. The private video backup may later be served this way too, as a fallback when
YouTube videos disappear.

## Goals

- A video entry can point at a file we host on R2 (`media.amgueddfa.org/video/<id>/…`) instead of
  YouTube. The data shape also allows an external URL, so a later source needs no redesign.
- In the player, such a video gets the same features as a YouTube one: transcript beside it with
  search and «seguir», jump-to-line, chapters, markers, «Copiar enlace» with a time, «Informar»,
  and the correction editor on Chubut and Trevelin pages.
- Raúl's 8 clips go online with the best transcript we can make: Spanish and Welsh Whisper on
  KPC's GPU, then the usual reconstruction (`video-reconstruction` skill).
- Credit and rights shown like his photos: «© Raúl Horacio Comes; reproducida con permiso del autor».

## Non-goals

- Serving the YouTube backup from R2 now (only the shape allows it later).
- Adaptive streaming (HLS). Clips are short and 640×480; a later engine can add it.
- Downloads, uploads of videos by contributors, a video editor.

## Anti-goals (a failure even if it works)

- Any YouTube video changes behaviour or its data churns: 2,469 entries stay byte-identical.
- A full `build_catalog` run deletes the videos (it mirrors `amgueddfa-media/media/`; videos live
  under `amgueddfa-media/video/`, outside it).
- Lyrics typed or recalled by Claude in any transcript (lyrics come only from the maintainer).
- A video showing children goes public. For Raúl's 8 clips the maintainer confirmed (2026-12-16) they
  show no children: no further check; publishing them is approved.

## Constraints

- Static site on GitHub Pages; R2 free tier (alert above 8 GB; ~1 GB used). The 8 clips: 26 min,
  617 MB as MPEG-1, roughly 150–250 MB as MP4.
- The database accepts any video id matching `^[A-Za-z0-9_-]{6,20}$` (`video_text_valid`): no
  migration needed.
- GPU jobs on KPC: one at a time per card; the second P4000 is free for this.
- Private material (originals, audio, raw Whisper) stays off the public repo.

## Approaches considered

- **A. One player, two engines (chosen).** The player talks to an engine interface (play from a
  time, current time, playing or not, errors). Engine 1 is today's YouTube iframe; engine 2 is
  the browser's `<video>` element playing an MP4 from R2. Everything above the interface is shared.
- **B. HLS streaming.** Adaptive quality, but a streaming library and hundreds of segment files
  per video; overkill for short clips. Can be added later as a third engine.
- **C. Item pages with a plain `<video>`.** Less player work, but the clips would sit apart from
  the edition's other videos and lose the editor and chapters.

## Design

### Data

- **Ids:** the first 12 hex digits of the SHA-256 of the original file (like catalog item ids).
  They can't collide with YouTube's 11-character ids, and they pass the database check.
- **Private registry:** `VIDEOS_PROPIOS.tsv` in the archive root, beside `VIDEOS.tsv` (which stays
  the YouTube harvest, untouched). Columns: `id, festival, year, kind, title, author, date,
  file, duration, rights, notes`. `file` is the original's archive path.
- **`videos.json`:** `scripts/export_videos.py` merges the registry's rows in. A self-hosted entry
  is a normal entry plus `src: { tipo: "propio", video: "<url of video.mp4>", poster: "<url of
  poster.webp>", duracion: <s> }` and `derechos: "<rights line>"`. An entry without `src` is
  YouTube, so existing entries don't change. `tipo: "externo"` (any URL) is reserved for later.
- **Originals in the archive:** `Eisteddfod_del_Chubut/2006/Videos/raul_comes/MOV0xxxx.MPG`, one
  `SOURCES.tsv` row each (origin, date, «© Raúl Horacio Comes; reproducida con permiso del autor»).

### Files on R2

- `amgueddfa-media/video/<id>/video.mp4`: H.264 (main profile, CRF ~23, native 640×480), AAC
  ~96 kb/s, `+faststart` so playback starts before the whole file arrives and seeking works by
  range requests. `poster.webp`: one frame, also the card thumbnail.
- `Cache-Control: public, max-age=86400`, like the catalog's media.
- A script does transcode, poster, upload and a 200 check per file, one video at a time
  (`scripts/videos_propios.py`). It never deletes anything on R2.

### Player

- `src/scripts/reproductor.ts`: extract the engine interface from what the code already uses
  (`seekTo`, `getCurrentTime`, play state, error). `engineYouTube` wraps today's code unchanged;
  `engineVideo` drives a `<video controls playsinline preload="metadata" poster=…>` in the same
  frame. The engine is picked per video from `src`.
- An engine error shows «no disponible» without the «Ver en YouTube» link for self-hosted videos.
  The «Ver en YouTube» action becomes «Abrir el video» (the MP4) for them.
- Helpers that build YouTube URLs (`videoUrl`, `videoThumb` in `src/lib/videos.ts`, `timeLink` in
  `src/lib/admin-video-card.ts`, and their callers: video cards, search, live videos, articles,
  `Transcripcion.astro`, the admin Videos tab) take the video entry and answer for both kinds. A
  time link to a self-hosted video is the site's own link that opens the player at that time
  (the player already reads such links), not the MP4.
- Articles embed videos by id with an 11-character pattern (`src/lib/articulos.ts`): widen it to
  accept self-hosted ids.
- No-JS: the card links to the MP4.

### Transcripts

- KPC (second GPU, `trawsgrifio` container): Spanish (`large-v3-turbo`) and Welsh (Bangor's
  model) for each clip. Started 2026-12-16 on the 8 clips.
- **Backup (designer's call):** the monthly backup (`scripts/backup/videos.py`) builds its list from
  the site's `videos.json` and asks YouTube about each id. It must skip every entry that has `src`
  (no oEmbed, no captions, never marked gone, its rows left alone). Self-hosted videos get their own
  folder on the backup disk, `propios/<id>/`: the original (MPEG-1), the MP4, and the transcription
  outputs, listed in `propios/INDEX.tsv` (`id, file, festival, year`). `export_video_transcripts`
  and `reconstruct_videos` read that index as well as `INDEX.tsv`; the outputs carry the names they
  already read (`.whisper-es.json`, `.cy-techiaith.json`, and Spanish as `.whisper.json` for
  `pick()`). If trawsgrifio's JSON differs from those formats, a small converter writes them.
- Reconstruction: the 8 clips are about 26 windows, under the 50 that need an OK. Singing stays
  marked as singing; lyrics only through `video-lyrics` from the maintainer.
- Corrections from collaborators work as for YouTube videos (payload `video.id` is the new id).

### Raúl's 8 clips

| File | What | Kind |
|---|---|---|
| MOV01266 | a woman singing with a guitarist (folk duo) | actuacion |
| MOV01281–01286 | six mixed choirs in the choir competition, night session | actuacion |
| MOV01287 | the closing, prize bags handed out | ceremonia |

Titles come from what the transcript and programa say (choir names, the piece), never from faces.
A choir nobody can name yet gets «Coro mixto, competencia coral (noche), N de 6» (designer's call),
replaced when the transcript, programa or a contributor names it; all 8 ship together.
All 8 public (maintainer's OK, 2026-12-16); channel/author «Raúl Horacio Comes».

## Left to the builder

- The exact engine interface and how `reproductor.ts` is split; the transcode settings within the
  bounds above.
- Whether the search index, `datos/videos-texto` and the edition `.md` pages need changes, and the
  tests for each (a self-hosted entry in every list that renders videos).
- Checking chapters (`video_markers.py`) and other scripts that read `videos.json` with a
  self-hosted entry present.
- The i18n keys for «Abrir el video» and any new message, in all 7 languages.
