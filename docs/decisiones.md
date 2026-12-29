# Decisions and permissions

What the maintainer has decided, and what may be done without asking. **Check here before
asking a question**: if the answer is below, act on it. Add a row when a new decision is
made (newest first); strike through a decision that was replaced and point to what
replaced it. Decisions that name a private source, a lender or held material are kept in
the private map outside this repository. Data rules with tests live in `docs/reglas.md`.

## Permissions

| Action | Rule | Since | Source |
|---|---|---|---|
| Merge a tested code or docs PR (a push to `main` deploys) | without asking | 2026-12-12 | maintainer, 2026-12-12 (confirms 2026-11-14) |
| Merge a whole-issue press transcription batch | without asking | 2026-12-09 | press plan, #286 |
| Run the export workflow (`gh workflow run export.yml`) | without asking | 2026-11-14 | static pages need it |
| File a photo of a child or teenager as admin-only | without asking | 2026-12-05 | `docs/reglas.md` rule 5 |
| `python3 -m scripts.limpiar_worktrees --borrar` (worktrees and local branches), after the first approved run | without asking | 2026-12-12 | design 2026-12-11 §5 |
| Create, reuse and delete Colab T4 runtimes | without asking | 2026-11-24 | PR #154 |
| Publish new archive material or release held material (the merge and the R2 upload of its media) | always ask, in one closed question | 2026-12-01 | PR #218 |
| Upload a collection launch to R2 | always ask | 2026-12-09 | #30 |
| Connect to the production database (even read-only); apply a migration; write a row | always ask; dry run first | 2026-11-23 | — |
| A model run over 50 windows (video reconstruction, re-asks) | always ask, with the dry-run count | 2026-11-23 | #139 |
| Upload private audio or files to Colab or Kaggle | always ask | 2026-11-24 | #152 |
| Send a message to a person or an organisation | always ask | 2026-11-30 | #214 |
| Load names mined from speech or programas into role fields | always ask (closed questions) | 2026-11-26 | see 2026-11-26 below |
| Stop a service on another machine, or the local Supabase stack | always ask | 2026-11-24 | — |
| Delete remote branches (`limpiar_worktrees --remotas`) | always ask | 2026-12-12 | design 2026-12-11 §5 |
| Delete anything else | always ask | 2026-12-12 | design 2026-12-11 |

## Decisions

| Date | Decision | Scope | Source |
|---|---|---|---|
| 2026-12-28 | Caras y Caretas (the illustrated weekly of Buenos Aires, 1898–1939, digitised by the Biblioteca Nacional de España and on the Internet Archive) goes into «Recortes» as the Baner does: only its articles about the Welsh colony, each with the image of its article cut to its columns, its text the Archive's machine reading lightly corrected by a program and marked so (Spanish, so no translation), and always the magazine, the date, the page and a link to the Archive's page as source. The page images carry the Library's watermark; they are published anyway, with the source cited every time. If the Library asks for them to be taken down, they are | press, rights | maintainer |
| 2026-12-28 | The Cwrdd Cystadleuol de Trelew is its own collection in «Otros eisteddfodau» (not a Chubut edition), filed like the Trevelin and Gaiman mini eisteddfodau; its winners lists are public, children's classes included, because the 1959 competitors are adults now (as for Trevelin 1983) | collections, #29 | maintainer |
| 2026-12-29 | «Cartas de la colonia» takes in the letters of Baner ac Amserau Cymru and Yr Herald Cymraeg as well as Y Drych. A writer gets a name of their own on the page with 3 letters or more; whoever wrote one or two goes under «Escribieron de paso». A letter is counted once, at its first printing here; a summary of someone else's letter is not a letter | press | maintainer, `docs/reglas.md` |
| 2026-12-28 | Baner ac Amserau Cymru and Yr Herald Cymraeg (Welsh weeklies of Wales, from the National Library of Wales's site, read by hand from screenshots) go into «Recortes» as Y Drych does: only their articles about the colony, each with the image of its article cut to its columns, its text read and translated by a program and marked so, and always the paper, the date, the page and a link to the Library's page as source. The maintainer takes full right to publish these clippings while the source is cited every time; if the Library asks for them to be taken down, they are | press, rights | maintainer |
| 2026-12-27 | «La colonia en 1882, en números» (`/prensa/colonia-1882/`): the official report for 1882 as pictures and large numbers, in seven languages, linked from Prensa, the letters and the ships | press | maintainer, `docs/reglas.md` |
| 2026-12-27 | A fact taken from Facebook shows on its source page the sentence that supports it, with its author and day; never a picture of the post. This changes "Facebook is left out" of 2026-12-24 | sources, rights | maintainer, #458, `docs/reglas.md` |
| 2026-12-27 | The 3D views are alive: the Mimosa sails on moving water, every place has grass, shrubs and trees of its zone and now and then a native bird, and each scene sets its sun (no control for the visitor yet). All of it is illustrative setting; nothing grows on graves, roads or buildings, and only species recorded in the zone fly there | lugares, barcos | maintainer, #463 |
| 2026-12-26 | «Cartas de la colonia» (`/prensa/cartas/`) gathers the letters printed in the papers, by person or by year. It lives inside Prensa, with a card on its front page and a link from Recortes; the main menu does not change. Only a list of who wrote what is kept; the text of a letter stays in Recortes, once. A letter whose clipping is not here yet shows «En preparación». The page says which years of W. Hugh Williams are missing, that a program made the translations, and that some letters speak of indigenous peoples with the contempt of their time | press | maintainer, `docs/reglas.md` |
| 2026-12-26 | Y Drych (the Welsh paper of the United States): only its articles about the colony in Chubut are published, in «Recortes», as text corrected and translated by a program, marked as such, with a link to the National Library of Wales's page and no page image. A person reviews them after publication. The whole run is not harvested: the Library's robots.txt asks programs not to open its article pages | press, rights | maintainer, `docs/reglas.md` |
| 2026-12-27 | Every letter and clipping from Y Drych shows the image of its article beside the text, cut to its own columns, credited to the National Library of Wales with a link to the whole page. This changes the "no page image" of 2026-12-26. If the Library asks for them to be taken down, they are | press, rights | maintainer |
| 2026-12-25 | Barcos is not in the main menu for now: the front page gives it a band of its own with a large picture, and Punta Cuevas links to it. A fifth section made the menu taller on a phone, or its type smaller than 16 px, and one page does not weigh what Eisteddfod, Prensa and Lugares do. When the people of the colony and other ships are in, one entry may gather them; the menu does not grow by one item per topic | navigation, home | maintainer (UX review) |
| 2026-12-25 | Barcos is a section of the museum: how the Welsh crossed to Chubut. It starts with the Mimosa, in 3D and open to see inside; the Vesta is next. The inside is a reconstruction and the page says so; a ship nobody has sizes or a picture of gets no 3D portrait. Any picture on the web may be looked at to understand a ship; none is copied | site | maintainer |
| 2026-12-25 | «Para saber más»: each festival and each place says who to ask today, with the institution's own contacts and the month they were checked. No opening hours, prices, office holders' names or personal contacts; a contact not confirmed on an official page is left out, and the town's tourist office stands in | archive, Lugares | maintainer |
| 2026-12-24 | A cited web page keeps a capture on its source page, for the day its link dies: headline, date, author and the lines that support the fact, without photos and without the whole article; the full page stays private. The «fuente» link opens the source page, with a button to the original. Facebook is left out for now | sources, rights | maintainer, #197, `docs/reglas.md` |
| 2026-12-23 | The Eisteddfod section goes by year, not by festival: an album with one card per year (its programa cover), every festival by default, and two menus only (which festival, which decade). Decades with few images are a large list. Many visitors are very old: large type, whole cards as links, no signs, colour codes or legends to learn. A year with several eisteddfodau has a page, `/eisteddfod/<year>/`; with one, its card opens that edition. Two standard states, in the same words everywhere: did it take place (Se hizo, No se hizo, Falta confirmar si se hizo, Todavía no se hizo) and what there is (Programa completo, Hay material, Solo datos, Documentos que todavía no se pueden mostrar, Nada todavía); videos count as material. Replaces the 2026-12-07 «front coverage grid stays as it is» | site, states | maintainer, `docs/superpowers/specs/2026-12-23-album-por-anos-design.md` |
| 2026-12-23 | Golfo Nuevo (Puerto Madryn, 1914-1915) is a press title: ten issues, more than 110 years old, so their text is free; the scans keep the repository's CC BY-NC-ND (whole pages, credited, non-commercial). El Progreso (Trelew, 1939-1940) waits for its founder's family to agree | press, rights | maintainer |
| 2026-12-23 | The press shows which years it covers: one simple strip on the front page of the section and a small one on each title's card; the detailed line (a bar per year, or per month for a short-lived paper) on each title's page. The bars come from the catalog; when a paper came out and the marks are kept in `src/data/prensa-epocas.json` | press, UI | maintainer |
| 2026-12-22 | The rule on photos of minors does not hold back a historic document: a page of an old newspaper is published whole, its printed photos included | visibility, press | maintainer |
| 2026-12-22 | El Regional is published in a readable text: worn letters completed when only one reading fits, printing errors corrected; names, figures and the writer's words stay as printed | press, transcription | maintainer |
| 2026-12-22 | El Regional (Gaiman) is a press title, starting with the four issues of 1969; its scans and transcriptions go out under the source's CC BY-NC-SA, not the site's CC BY-SA | press, rights | maintainer |
| 2026-12-17 | Search is the whole museum's: `/buscar/` at the root (the archive's `/eisteddfod/buscar/` forwards), «Buscar» is a main-menu item on every page (a menu item, not a box in the header) and the front page has a search form. Pagefind results carry a «sección» filter (Eisteddfod, Prensa, Lugares), shown first, and each result names its section; a press clipping no longer counts under the «eisteddfod» (festival) filter. Showing the three engines' results together comes later | search, navigation | maintainer |
| 2026-12-21 | Before a Lugares place is redrawn in detail, its existing measures are criticised against the open sources (a smoke test), and the result is kept with the place's proportion table in its header comment. A source is not trusted alone: where Wikipedia and OpenStreetMap disagree, a photo decides. Six places are redrawn first: Capilla Moriah, Glan Alaw, Seion Bryn Gwyn, Molino Andes, the Gorsedd circle, Tumba Malacara | lugares | maintainer |
| 2026-12-21 | Every Lugares place has the same three views, in the same order: Frente, Conjunto, Planta. No place has more, none has a view named after itself, and the «Relieve» button is gone: where the landform is part of the place, Conjunto is framed wide enough to show it. A detail is reached by touching it | lugares | maintainer |
| 2026-12-21 | Lugares views may be richer than outlines on paper: ink and pale tints by default, shadows as an opt-in checkbox. Parts (trees, windows, doors, roofs, benches, poles, lettering) come from one shared catalogue in code; a model file is added only when a sculpture needs one. The engine and the catalogue come first, then four example scenes; every other scene is converted when it is next touched. Sources, credits and «a fact with no open source stays out» do not change | lugares | maintainer, `docs/superpowers/specs/2026-12-21-lugares-piezas-design.md` |
| 2026-12-17 | The museum, not the Eisteddfod archive, is the home: the logo and «Inicio» lead to `/`; the main menu is Inicio · Eisteddfod · Prensa · Lugares, and Tareas rápidas and Artículos (Buscar until the row above) show in a second row inside the Eisteddfod section. The front page shows «Documentos y papeles» (Eisteddfod, Prensa), a Lugares band with the map and featured 3D views, and «Sumá lo que sabés». Breadcrumbs start at Amgueddfa | home, navigation | maintainer (UX review, option B) |
| 2026-12-17 | Festival pages are the reference page for their festival's name in search: a written, sourced introduction (`src/content/festivales/`), «En números» and the chair and crown roll of honour, all from approved facts. The earliest edition on record is the archive's coverage, never stated as the festival's start. Target searches: «Eisteddfod del Chubut», «Eisteddfod Wladfa» | SEO | maintainer, `docs/superpowers/specs/2026-12-17-festival-reference-page-design.md` |
| 2026-12-17 | Lugares is listed: in the navigation (where the leaderboard was), the sitemap, llms.txt and site search, no longer a preview; its texts stay Spanish until #312. The leaderboard leaves the navigation but keeps its page (linked from profiles and recent activity). Supersedes the 2026-12-14 «stays unlisted» row | lugares, navigation | maintainer |
| 2026-12-14 | (Superseded 2026-12-17.) Lugares (3D views of chapels and cemeteries, `/lugares/`) stays unlisted, shared by link only: noindex, outside the sitemap, llms.txt, site search and the navigation, until congregations supply data. Each cemetery labels its squares its own way (no rule shared by every place) | lugares | maintainer, `docs/superpowers/specs/2026-12-14-lugares-design.md` |
| 2026-12-16 | Lugares panels carry no notes on how a view was drawn («ubicación aproximada», «a partir de fotos», «Cómo se lee», data requests): what is measured, estimated or placed by eye is recorded in each scene file's header comment. Cemeteries keep their «Cómo se lee» steps, which explain the squares and say the tombs are samples | lugares | maintainer, `docs/lugares-modelos.md` |
| 2026-12-12 | The site's file budget: the build fails only past GitHub Pages' 1 GB; 20,000 files (Cloudflare Pages, the fallback host) and 700 MB only warn | build, hosting | maintainer, #260 |
| 2026-12-12 | Items tagged «sin texto» (nothing to transcribe) don't show their embedded text excerpt; the Chubut 2007 and 2011 hosts' running scripts are admin-only (personal details further in) | visibility | maintainer, #179 |
| 2026-12-12 | Recitations and sung works in automatic video transcripts are not cut, ceremony recitations of winning poems included; an author's takedown request is handled case by case | videos, rights | maintainer, #180 |
| 2026-12-12 | Tested code and docs PRs merge without asking; publishing new or held material still asks first | workflow | maintainer |
| 2026-12-12 | Two-layer project map: `CLAUDE.md` and this file in the repo; a private map outside it | workflow | design 2026-12-11 |
| 2026-12-11 | Press clippings leave the Eisteddfod section for one press title, «Recortes» (not one title per paper), each keeping its visibility; the 14 Y Drafod pages filed under Chubut move to Y Drafod. Replaces 2026-12-09 "the 14 stay in Chubut" | press | PR #296 |
| 2026-12-11 | An edit to `src/data/transcripciones` also needs the same change in the production `transcriptions` row, or the export restores the old text | data | PR #296 |
| 2026-12-11 | The fresh reading of the held Y Drafod articles waits until Monday 2026-12-14 | press | #294 |
| 2026-12-10 | Section themes: the press gets trefoil eave boards in soft orange (`#d58a4c`, highlight `#a8521c`); everything else keeps sage. The design is paused before approval (branch `sitio-temas`, not pushed) | site | — |
| 2026-12-09 | Noisy machine text of a press article is checked against real words; an article that fails stays held for a fresh reading | press | PR #293 |
| 2026-12-09 | Y Drafod: full transcription run and public launch (after the 20-page pilot) | press | #30 |
| 2026-12-07 | Every page of a printed historical programa is public, set texts, poems, hymns and song sheets included | visibility | PR #252 |
| 2026-12-07 | A doubtful year never blocks publishing; the caption says «1997 o 1998» | visibility | PR #252 |
| 2026-12-07 | A duplicate is held back only if the better copy is public | visibility | PR #252 |
| 2026-12-07 | A public rights line never says «publicada con permiso de X»; it says «compartida por X en …»; permission records stay private | rights | PR #252 |
| 2026-12-07 | A media outlet's Facebook page counts as press with a known author: its photos need permission | rights | PR #252 |
| 2026-12-07 | Clippings, or modern photos of old objects, shared by someone who does not own them: held until decided | visibility | open |
| 2026-12-07 | Photo sets: only a curated best-of goes online, at most 3 takes of one moment | photos | PR #239 |
| 2026-12-07 | The children's-photo exception also covers the Medalla de Plata and the Juventud chairing attendants | visibility | `docs/reglas.md` rule 5 |
| 2026-12-07 | Visibility passes look for false positives: the archive over-blocks. Still waiting for a yes: an 18-year rule, results lists, Facebook photos over 25 years old, a weekly rebuild | visibility | `revisar-bloqueos` skill |
| 2026-12-07 | Articles: an Astro content collection in Markdown with build-checked shortcodes, published by PR, original language canonical; ~~the front coverage grid stays as it is (3 mockups rejected)~~ (replaced 2026-12-23) | site | PR #251 |
| 2026-12-05 | Photos of children or teenagers are admin-only; exception: the flower dance and the flower girls of the Sillón, Corona and Gorsedd ceremonies. Choirs, youth dance groups and soloists stay admin-only | visibility | `docs/reglas.md` rule 5 |
| 2026-12-04 | Facts and documents from someone's papers are credited to that person's profile (points, badges), not the admin's; no account → ask | contributions | `paper-photos` skill |
| 2026-12-04 | Site look from the Museo Pueblo de Luis (Trelew): sage valance, page title on a hanging sign (browse pages), warm off-white wall, terracotta `#a14f33` as the one highlight; no display web font; the dragon red is too prominent | site | — |
| 2026-12-04 | Small eisteddfodau (towns, schools, chapels) are their own collections with `familia: otros`, under `/eisteddfod/otros/` | data | `docs/reglas.md` rule 1 |
| 2026-12-04 | Documents that are not an Eisteddfod are filed privately, not published, until the site has a collection for them | collections | #30 |
| 2026-12-04 | Phone photos of paper are cropped, turned upright, straightened and brightened before filing; the raw shot is not kept | photos | `paper-photos` skill |
| 2026-12-04 | A programa printed before the event gives the date but does not mark the edition as held | data | — |
| 2026-12-04 | Pages printing recitation or translation texts in full (authors in copyright) are admin-only; addresses on committee pages are not loaded | rights | — |
| 2026-12-02 | Trilingual Whisper model: the test set starts with a 30-minute pilot the maintainer checks; disputed Welsh spellings go to a Welsh speaker | video text | #158 |
| 2026-12-01 | Search Console "not indexed" reasons are all intended (old stubs, `/xx/item/` 404s after #208); look again only for a new reason | SEO | — |
| 2026-11-30 | Contact without an account (box on `/contacto/` and edition pages); questions go one to one by WhatsApp; no public WhatsApp number; no anonymous fact entry; the home page stays simple | community | #214, PR #217 |
| 2026-11-27 | Data rules before any new collection: one collection list, one visibility level, one rights code, one vocabulary, deep pages built once | data | `docs/reglas.md`, #210 |
| 2026-11-27 | Unidentified photos before 1946 and documents before 1900 are public domain | rights | #206 |
| 2026-11-27 | Site name «Amgueddfa»; the archive home keeps «Amgueddfa Eisteddfod y Wladfa»; the logo goes to the archive home | site | PR #200 |
| 2026-11-27 | Real captures of source pages: on hold ("not now") | site | #197 |
| 2026-11-27 | Facebook images shared under permission are admin-only; the other images and the facts are public | visibility | — |
| 2026-11-26 | *Presidir* a session (honoured guest) ≠ *presentadores/conductores* (hosts) ≠ ceremony conductor; the `presentadores` field is for hosts only; ceremony conductors get no block yet | data | — |
| 2026-11-26 | The site is a museum of Welsh history abroad; the Eisteddfod archive is one collection under `/eisteddfod/` | collections | #30, #189 |
| 2026-11-23 | Some pieces will never get lyrics: document each gap (piece, videos, reason). Public-domain texts come only from a cited source, checked against the audio, never from memory | video text | `video-lyrics` skill |
| 2026-11-23 | ~~No Claude processing after 15:00 CET~~ — lifted 23:35 the same day; the 50-window rule above stays | usage | #139 |
| 2026-11-23 | Pieces without clear anchor words are spread evenly over their span (`repartir`); a partly matching text is a `texto_incompleto` gap | video text | #147, #148 |
| 2026-11-21 | No "sin habla" state: videos with no speech stay without text | video text | — |
| 2026-11-20 | Welsh video text comes from Bangor's techiaith Whisper model (blind A/B: 53 better vs 22) | video text | #55 |
| 2026-11-20 | Video search: per-edition files; every word, anywhere inside a word, Welsh initial mutations included | search | PR #51 |
| 2026-11-20 | Video markers: high-confidence only, published automatically and labelled «automático» | video | — |
| 2026-11-20 | Jury verdicts are not a privacy matter | privacy | — |
| 2026-11-20 | Welsh Whisper text of sung parts is held until checked; reviewed text shows «Revisada» and the reviewer's name | video text | #32 |
| 2026-11-19 | ~~Commit straight to `main`~~ (2026-11-14) — replaced by one worktree per job, PR and squash merge | workflow | `CLAUDE.md` |
| 2026-11-19 | Every document gets a transcription; several images of one resource get one transcription listing them all | transcription | `programa-transcription` skill |
| 2026-11-19 | People's Collection Wales wins where it disagrees with an older printed history | data | — |
| 2026-11-18 | Privacy periods for results lists and media of children: on hold until decided; research in `docs/research/2026-11-18-privacy-periods-and-minors.md` | privacy | #29 |
| 2026-11-16 | Welsh and Chinese translations shipped after self-review (no native review) | i18n | — |
| 2026-11-16 | The W3C accessibility logo stays off (`CLAIM = null` in `src/lib/accesibilidad.ts`) until the site is fully conformant and someone has tested it with a screen reader | site | — |
| 2026-11-16 | Welsh interface text uses the northern/Patagonian register ('dan ni, rŵan, efo, isio; "chi" forms); never "standardise" it to southern or literary Welsh | i18n | `src/lib/i18n.ts` |
| 2026-11-16 | Ley 26.653 / Disp. ONTI 6/2019 do not bind this private, unfunded site; the accessibility statement follows them voluntarily | site | — |
| 2026-11-16 | Sign-in email subjects are the archive name in every language; the body switches on the language | i18n | #44 |
| 2026-11-16 | "Ganador X" without a chair or crown is a free-text note, not `ganador_silla`; a contributor unsure of their data gets fuente "<Name> (sin confirmar)"; unverified accusations are left out | data | `app-data-update` skill |
| 2026-11-14 | Programa transcriptions are standardized: competitions by discipline plus jurors, in the original language(s); rules and schedules left out. Names stay as printed; corrections go in a closing «Notas · Nodiadau» block | transcription | `programa-transcription` skill |
| 2026-11-14 | Facts found in a news article are loaded with the article as their source | data | — |
