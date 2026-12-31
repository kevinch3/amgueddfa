# Rules for adding to the museum

amgueddfa.org grows by collections (the four Eisteddfod festivals today; the press,
the Gorsedd and others later) and by records (documents, videos, articles, photos).
These rules keep that growth to data changes. Each names the test that enforces it.
Design and reasons: `docs/superpowers/specs/2026-11-27-reglas-de-datos-design.md`.
Decisions without a test, and what may be done without asking: `docs/decisiones.md`.

1. **A collection exists only as an entry in `src/data/colecciones.json`.**
   Pages, addresses (`url()` in `src/lib/paths.ts`), contribution forms, the catalog
   builder (`scripts/colecciones.py`) and the video exports read it. Never write a
   list of collection ids in code.
   Test: `tests-js/colecciones.test.ts`, `tests/test_colecciones.py`.
   A small festival (a town, a school, a chapel) is still its own collection, with
   `"familia": "otros"`: it keeps its own years, facts and database id, and its pages
   live under the group page `/eisteddfod/otros/<id>/` («Otros eisteddfodau»). Adding
   one more is the same data change: the entry, its names in the 4 languages
   (`festivales`, `festivales_cy`, `insignias.archivista-<id>`) and a migration with its
   `colecciones` row and badge. Test: `tests-js/otros.test.ts`.

2. **A record has the core fields**: collection, date, type, format, source,
   visibility, and a rights statement it can resolve (its own, its source's or its
   collection's).
   Rights: `derechosDe()` in `src/lib/derechos.ts` resolves the record's credit line,
   else its source's statement in `src/data/fuentes.json`, else the collection's
   `derechos_por_defecto`, to one licence code (`LICENCIAS`). A new credit-line
   wording needs a rule there; the build prints the count per code.
   Core fields: `coleccion`, `fecha {year, inferred, undated}`, `tipo`, `formato`
   (`src/lib/types.ts`, `scripts/catalog/model.py` `as_record`); the database names
   the collection `coleccion` too, checked against the `colecciones` table.
   Test: `tests-js/derechos.test.ts`, `tests-js/colecciones.test.ts`,
   `supabase/tests/colecciones.test.ts`.

3. **A type is added to the site-wide list (`tipos` in `colecciones.json`) with its
   name in all 4 languages (`categorias.<tipo>`) before any record uses it**, and a
   collection lists the types it uses.
   Test: `tests-js/colecciones.test.ts`.

4. **A deep page (one document, one source, one press issue) is built once, at its
   Spanish address; browse pages (hub, collection, year, search, tasks) are built in
   every language.** A visitor in another language gets the deep page with its labels
   swapped in the browser (`?l=xx`, else the language of the last page they read),
   from a dictionary `scripts/paginas_unicas.mjs` learns at each build; the build fails
   unless the swap reproduces every translated render exactly, then deletes them.
   Mark archive and community text with `lang={contentLang()}` so it is never
   swapped. A new deep page type is added to `DEEP_PREFIXES` in
   `src/lib/pagina-unica.ts`.
   An address in a language the site no longer has (`/fr/…`; `RETIRED_LANGS` there) leads to
   the same page in Spanish: a forwarding page for each browse page (`scripts/redirect_stubs.mjs`), the
   404 page for the rest. An old `?l=fr`, or one of them kept in the browser, counts as no language chosen. Never use one of those codes for a collection or a page.
   Test: the build itself (`scripts/paginas_unicas.mjs`), `tests-js/pagina-unica.test.ts`,
   `tests-js/no-encontrada.test.ts`, `tests-js/redirect-stubs.test.ts`,
   `tests-js/build.test.ts`.

5. **Nothing is public unless its record says so.** Every record has one level:
   `publico`, `solo_ficha` (page and notice, no files or text) or `privado` (left out of
   `catalog.json`). The strictest of the collection's default, the old `restricted`
   flag and `data/visibilidad.json` wins; `publico_desde` there opens a record on the
   first catalog build on or after that date. The site asks `visibleAs()` /
   `isPublic()` in `src/lib/visibilidad.ts`, never a flag directly. A new collection
   starts with `"visibilidad_por_defecto": "privado"`; one that defaults to public
   names the day it was opened (`abierta`). **A photo that shows a child or a teenager is
   always admin-only** (`solo_ficha`, its id in `data/restricted_extra.txt`; maintainer's rule,
   2026-12-05). Exception: the flower dance and the flower girls, children and attendants of the
   Sillón, Corona, Medalla de Plata and Gorsedd ceremonies and of the Juventud chairing may be
   public, as the core ritual of the festival; so may
   historic photos (more than about 50 years old), and so may the pages of a historic newspaper or
   document, printed photos of children included (maintainer, 2026-12-22). Publish
   only the best photos of a set (at most 3 takes of one moment), but never hold back every copy
   of a scene. Every page of a
   printed programa is public, set texts included (maintainer, 2026-12-07); a doubtful year is
   never a reason to hold an item (caption it «1997 o 1998»); unclear rights mean publish.
   A pass over held items follows `.claude/skills/revisar-bloqueos/`, with `scripts/bloqueos.py`.
   Children's names and results follow #29.
   Test: `tests-js/visibilidad.test.ts`, `tests/test_visibilidad.py`.

6. **The built site stays under the budget** in `scripts/presupuesto.mjs`: 1 GB, the host's
   real limit (GitHub Pages; it counts no files). `npm run build` prints the size per folder, and
   fails over budget, naming the folders with the most files. Past 700 MB or 20,000 files it only
   warns: 20,000 is Cloudflare Pages' limit, so staying under it keeps that host open as a
   fallback, and the old addresses (about 5,800 files: 4,093 forwarding pages and 1,745 copies of
   `.md` and `.json` files, only 13 MB in all) go after 2027-06. The languages the site no longer has
   (`RETIRED_LANGS`, #537) add 3 forwarding pages for each page the other languages have (2,244 files,
   1 MB, on 2026-12-30), with no end date.
   What repeats on thousands of pages is stored once: the list of contributed sources is one file
   (`/fuente/aportes.json`, asked for only when a live contribution needs it: `loadSources` in
   `src/lib/fuentes.ts`), and a press issue draws the icon of its buttons once (`src/lib/iconos.ts`)
   and has no scoped `<style>`, which would mark every paragraph.
   Test: the build itself (`scripts/presupuesto.mjs`), `tests-js/presupuesto.test.ts`, `tests-js/fuentes.test.ts`,
   `tests-js/build.test.ts` ("size budget").

## Captures of the cited web pages

A fact's small «fuente» link opens its source page (`/fuente/<slug>/`), never the cited page directly, so a dead link is
not the end. For a web page that page shows a capture (#197): headline, date, author and the lines that support the
fact, as the page printed them; `[…]` marks what was left out.

- **No photos, and not the whole article.** The text belongs to its publisher, and most photos show children.
- **No child is named**, in the lines or the headline: such a page gets no capture. Nor does a winner of unknown age.
- The whole page is kept only in a private folder (`pagina.mhtml`), and the crops are cut from it offline.
- Steps, for new facts: `node scripts/fuentes/guardar.mjs <private folder>` (each site once every 11 s; pages already
  saved are skipped) → read the page and add its lines to `<private folder>/recortes.json` →
  `node scripts/fuentes/recortar.mjs <private folder> <output>` → look at every image → copy them to `capturas/` in the
  media bucket (never under `media/`, which a full catalog run mirrors). Publishing them needs the maintainer's OK.
- `python3 -m scripts.fuentes.revisar` marks the pages that no longer open (`rota`); their button becomes a notice.
- Sites that refuse programs, social networks and existing archives are left out (`SKIP` in `scripts/fuentes/paginas.mjs`).

## The plebiscite of 1902

`/plebiscito-1902/` is a page of its own, not an «artículo» of the Eisteddfod archive. Its text is
`src/content/historia/plebiscito-1902.md`, rendered as the articles are, with a line such as `[[mapa]]` where something
drawn goes; its lists (steps, people, press by country, what is missing) are `src/data/plebiscito-1902.json`; its lines are
`src/data/plebiscito-1902-mapa.json`. Spanish only, like Lugares (#312). The build runs `validar`
(`src/lib/plebiscito/index.ts`) on the three and stops at the first thing wrong (`tests-js/plebiscito.test.ts`).

- **Every heading (and what is said before its first subheading), step and list has its sources**, and every link to our press opens a public issue. The opening has none:
  what it says is told again, with sources, below («every heading names a source»). A country of the press list has something
  read, or says what is missing. To add foreign press, add an entry to `prensa`: the page does not change.
- **Words quoted from our press are in `citas`**, and must be in their issue letter by letter («holds a quotation to the words
  of its issue»). A quotation from a book or a modern author is checked by hand; a modern author's stays under 15 words.
- **Every point of a line is in a stretch that says `documentado` or `interpolado`, and why**; the second is drawn lighter.
  Lines are joined with straight segments, never smoothed («draws a line point by point»).
- **The map file has a licence of its own, the ODbL**, because some points are OpenStreetMap's: the credit and both links
  stay under the map and on `/creditos/`. Nothing derived from HydroBASINS goes in: its agreement (WWF) does not allow the
  coordinates to be redistributed under an open licence. The watershed and Chile's line are read by eye from the general map
  Argentina's government printed in London in 1902: one party's map, not the award's.
- **The tone is the museum's: it shares what it found and what it lacks.** That no account of a vote was found is said in the
  opening and not argued again. Whoever tells something is named, with whom they worked for. Readers are invited in general
  («Si alguien guarda…»), never through their family. Checked by hand.
- Its share image, `public/plebiscito-1902/compartir.jpg`, is the «antes / después» pair of the page: if the lines change, it is
  taken again.
- It is reached from the front page, the stories of Prensa and Capilla Bethel de Trevelin (`ver_tambien`), not from the main menu.

## Barcos

`/barcos/` tells how the Welsh crossed to Chubut: a list of ships, and a page for each one whose voyage we know
(`/barcos/<id>/`, `naves`), always with the same six chapters (`CAPITULOS`). Every text is in `src/data/barcos.json`, and every person of the Mimosa
in `src/data/barcos-pasajeros.json` (Spanish, like Lugares, #312);
the ships in 3D are `src/lib/barcos/mimosa.ts` and `vesta.ts`, whose headers say what is measured, what follows a picture or
an account, and what is by eye; the view they share (camera, light, touch, rest) is `escena.ts`. A new one goes in `MODELOS` of
`cruces.ts` (its parts) and of `src/scripts/barcos.ts` (its loading).

- **A chapter never disappears.** What nobody knows is said in it, with what would answer it (`falta`); `validar` refuses a
  chapter without either («wants every chapter, with a text or with what is not known»). A 3D view a ship does not have is never mentioned
  («does not speak of 3D on a ship without a model»); a missing photograph or plan is said once, in «Qué falta saber».
- **A fact is told once on a page.** `validar` refuses a repeated sentence (`repetidas`). The same fact in other words
  passes the test: that is read by hand.
- **Long details are folded in `<details>`, the names of the dead never** (`tests-js/build.test.ts`: «the dead always in sight»). An anchor
  goes inside its fold, so a link opens it. A card that opens says more than its `resumen` («checks the cards»).
- **Whoever tells it is introduced.** The writers of `EN_PLENO` go with their full name the first time in each chapter
  (`sinPresentar`), in the texts in sight and again with the folds open, and `presentacion` says at the top who they are: `validar` wants it on a ship when
  they come back in several chapters, `validarPasajeros` on the list of names. Each page has its own, true of what it takes from them.
- **Every part, ship and voyage has its sources**, in the chapter that uses them: a ship with a page has none of its own (`validar`). A quotation from our press carries the original (`cy`), copied word for
  word from the transcription, and its issue; the page shows both.
- **A source is a link or a printed book.** A book is cited by its page and has no link (`autor`, `titulo`, `editorial`,
  `anio`, `pagina`; `fuenteValida`, tested in `tests-js/barcos.test.ts`: «takes a book cited by its page as a source»). Its
  facts are told in our own words, never its sentences. A fact that rests on the book alone says so in the text («según
  Wilkinson»), or the `intro` of the chapter says once which facts are theirs, and where a published source says the same, that one is cited too: nothing tests this, it is checked by hand.
- **Every ship has its pictures and its readings** in `src/data/barcos-archivo.json` (`validarArchivos`; `tests-js/barcos-archivo.test.ts`):
  each picture says who made it, its date, who keeps the original, its number and the link, and shows a thumbnail with its credit. One that is
  not free (`derechos: "consultar"`) has a small one (`LADO_CITA`, 400 pixels at most); without a thumbnail, `sin_miniatura` says why.
- **A birth or a death is typed once, on the person** (`nacio`, `murio` in `src/data/barcos-pasajeros.json`), with its
  sources, a date the code can read (`1865-06-09`, `1865-08`, `aprox` when it is counted from another day; a day that
  exists, 1865 to 1867: `fechaValida`) and a place that has its words in `eventos`. Both pages of the Mimosa write them from there
  (`sucesos`, `contar`). Where the sources disagree, the `nota` says so. What else is known (`dato`) and
  the cause stay in sight; only the `nota` is folded. A step of the voyage leaves births and deaths to their chapters. `validarPasajeros` refuses
  one without a source (`tests-js/pasajeros.test.ts`: «wants a source for every birth and death»).
- **What can be counted is counted.** How many names, how many boarded, the children and where they gathered come from
  the passenger list (`cuentas`, `origenes`, tested with their own lists in `tests-js/pasajeros.test.ts`). A sentence of
  `barcos.json` that needs one of those figures leaves a `{blank}` for it (`llenar`, `blancosDe`); `validar` refuses a blank
  the page cannot fill (`tests-js/barcos.test.ts`: «refuses a blank the page cannot fill»; `tests-js/pasajeros.test.ts`
  holds the names of `blancosDe` to the figures of `cuentas`). Nothing can test that a sentence does not type a figure that
  should be a blank: that is checked by hand. A count taken from a source
  (153, 152, 162) stays typed, with that source.
- **The steps go from north to south, or in the order of the list.** Without `orden`, the points between steps (`por` of the
  voyage) find their place by latitude. A ship that turned back or went up the Plate says `orden: 'ruta'`, and each step
  carries its own `por`; `validar` refuses one that does not need it (`tests-js/barcos.test.ts`: «lets a step go north only
  on a voyage that says so»).
- **A drawing never passes for a portrait.** A ship without known sizes is a dashed outline (`goleta` or `vapor`: any
  schooner, any steamer), and gets no 3D model that looks like one. What is a reconstruction or a guess is said beside it (`nota`): unlike a place in Lugares, nobody can go
  and look.
- After changing the ship: `node scripts/barcos_captura.mjs [--barco vesta] <dir> barco abierto …` to look at it, and
  `--barco <id>` alone (or no arguments, for all) to renew the pictures (`public/barcos/`). A new ship page needs its share image: `--siluetas` makes the ones without 3D.
- A script of the page never imports `src/lib/barcos/index.ts`, which carries all the data: what it needs is in `navegar.ts`
  and `pasajeros-buscar.ts`.
- It is reached from the front page's band and from Punta Cuevas (`ver_tambien` in `lugares.json`), not from the main
  menu (docs/decisiones.md).
- Tests: `tests-js/barcos.test.ts`, `tests-js/barcos-escena.test.ts`, `tests-js/dibujo-3d.test.ts`, `tests-js/pasajeros.test.ts` and the Barcos cases of `tests-js/build.test.ts`
  (the built page lists every group of births and deaths, leaves no blank unfilled and cites a book as plain text).

## The press front page

`/prensa/` has, in this order: a search in every paper, a card per paper, a few stories and the years held.

- **A new paper needs its short description**, one sentence, in the 4 files of `src/i18n/` (`prensa.corta.<id>`). Who lent or
  digitised it goes in `prensa.descripcion.<id>`, on the paper's own page. The count and the years come from the catalog.
- **A card is one link**, and the page has one filled button, «Buscar».
- **A new story is an entry in `src/data/historias.json`** and its sentence in the 4 languages. The page shows the first three,
  in the order of the file. From the fourth on, «Ver todas las historias» opens `/prensa/historias/`, which does not exist before.
  A story whose page is only in Spanish has `solo_castellano`, and the other languages say so.
- The strip of years has no marks, notes or sources: those go on a paper's own page or on a page about the subject.
- Code: `src/lib/historias.ts`, `src/lib/prensa-linea.ts`. Tests: `tests-js/historias.test.ts`, `tests-js/prensa-linea.test.ts`,
  `tests-js/prensa.test.ts` and «the press front page» in `tests-js/build.test.ts`.

## Cartas de la colonia

`/prensa/cartas/` (`src/pages/prensa/cartas.astro`) gathers the letters the papers printed. `src/data/cartas.json` lists
who wrote each, when, and the clippings that print it; the sentence about each letter and each person is in the 4 files of
`src/i18n/` (`cartas.resumen.<id>`, `cartas.personas.<id>`).

- **The text of a letter lives once, in its clipping.** Even the passage quoted on the page is cut from it.
- **Never write by hand whether a letter can be read.** `src/lib/cartas.ts` looks for its clipping on every build, by its
  day and its page at the source (`fuente`): a paper may print two pieces about the colony on one day. A letter not here
  yet shows «En preparación»; adding the clipping, as an issue of its own (`-2` too) or as an article of one, opens it.
- `escrita` is the day the letter was written (`00` for an unknown day or month), or `null` when the paper does not say:
  the page then gives the day it was published.
- A new letter is one entry and its sentence in the 4 languages. A clipping signed by someone of the series that no entry
  names fails the test.
- A writer has a name of their own with 3 letters or more; one or two go under «Otras personas, con una o dos cartas» (`de-paso`, with
  `autor`). A letter is listed once, at its first printing; a reprint, or a summary of someone else's letter, is not one.
- **The order («Por persona», «Por año») and the names come before the letters**, with nothing drawn between; by year, the
  decades take the place of the names. The order and the letter opened go in the address (`?orden=ano#<id>`), so that
  Back finds them (`src/scripts/cartas.ts`); the order also goes in the links to a letter, and the letter's link to the list
  and to the letters before and after it keep it (`src/scripts/cartas-serie.ts`). Test: `tests-js/cartas-pagina.test.ts`.
- How many can be read is said only while some cannot (`cuentaCartas()`). Whoever signed with an asterisk is `* (1876)`
  in the data and «Firmó con un asterisco (1876)» on every page (`nombreDe()`).
- One printed piece may hold letters by several writers: each letter points to it. The same writer never twice.
- Tests: `tests-js/cartas.test.ts` and the «Cartas de la colonia» case of `tests-js/build.test.ts`.

## La colonia en 1882, en números

`/prensa/colonia-1882/` draws the government's report for 1882, as Y Drych printed it. The numbers are in
`src/data/colonia-1882.json`, the words in the 4 files of `src/i18n/` (`colonia1882`).

- **Only what the report says**, and each number is in the clipping the page links to. Sums and ratios are worked out in
  `src/lib/colonia-1882.ts`; a figure in a picture always has its number written beside it.
- It says who wrote the report and who it leaves out.
- Tests: `tests-js/colonia-1882.test.ts` and its case of `tests-js/build.test.ts`.

## Sharing a page

- **No page goes out without a picture and a description of its own section.** A page gives its own `image` to `Base.astro`
  (a cover, a clipping, a place); one that has none takes its section's, from `public/compartir/`
  (`src/lib/compartir.ts`, `tests-js/compartir.test.ts`). A new section adds its card to `scripts/compartir.mjs`: public
  papers or drawings of the museum, no words to translate. The site's general description is only a last resort: every
  indexed page passes its own. The build test checks both on every page («every page can be shared»).

## Read-aloud

A page meant to be read from start to end has one `<ListenButton pagina … />` by its title and one `<ListenBar />`; an
index or a list has none. In a press issue, a piece is read when it has its own button (`seOyen` in the page: not a
classified advert, in Spanish or Welsh). One in two languages is one piece: the page reads it once, in the visitor's
language, and its own button reads each language whole, the visitor's first. What should not be read inside a text (maps, sources, notes on method) carries `data-tts-ignore`. How it
works: `docs/tts-navegador.md`; tests: `tests-js/tts*.test.ts`.

## Sentences quoted from social networks

A source page of a Facebook post quotes, in `src/data/fuentes-frases.json`, the sentence that supports the fact, word for
word (its spelling too), with its author and day.

- **Never a picture of the post**: it would show photos held back and other people's comments.
- Only sentences read in the post itself. No names of children, and no more than the fact needs. If the author asks for it, it goes.
- Tests: `tests-js/frases.test.ts` and the build test.

## Organisations: «Para saber más»

`src/data/organizaciones.json` says who runs each festival and who answers for each place today; its block
(`src/components/SaberMas.astro`) shows on the festival's page, the place's page and, in one line, its card in Lugares.

- **Only an institution's own contacts**, read on its own page or programa, or on its town's or province's; `fuente`
  says where. A directory or an undated page is not enough: point to the town's tourist office instead.
- **Left out**: opening hours and prices (they change with the season), names of office holders, personal phones and
  addresses.
- Every place has at least one organisation. A festival no longer held has none, and no block.
- `python3 -m scripts.organizaciones_revisar` finds pages that no longer open or now lead to another site, and emails
  whose domain receives no mail. After checking the contacts, set `revisado`: the block shows that month.
- Tests: `tests-js/organizaciones.test.ts`, `tests/test_organizaciones_revisar.py` and the «Para saber más» case of
  `tests-js/build.test.ts`.

## Adding a collection

1. Add its entry to `src/data/colecciones.json` (id, group, form, archive folder,
   types, flags, `privado`), with where and in what languages it is: `pais` (ISO code),
   `region` when it has one, `idiomas` (main language first: the `lang` of its text and
   of its structured data) and `desde`, the earliest year it can have material from
   (the forms use it; 1850 when absent). Its pages go under its group's address
   (`url()` reads the group), and it gets no forwarding pages at old addresses.
2. Add its name to `festivales` and `festivales_cy` in all 4 files of `src/i18n/` (an Eisteddfod festival also needs `festivales_corto`, its one-word name on the album of years).
3. Run `npm test` and `python3 -m pytest tests`.

### A press collection

A newspaper or magazine is a collection with `"grupo": "prensa"` and `"forma": "numeros"`:
one record per dated issue (`tipo: prensa`, `fecha` with month and day, `numero` = its
address, the date, with `-2` for a second issue of the same day; its id comes from its
collection and address, so a page also filed as a document under an edition keeps its own). Each issue is a folder
under the collection's `carpeta` with its page images and a `numero.json`
(`scripts/prensa/numero.py`); the catalog builder reads those, not `SOURCES.tsv`, and
makes one readable image per page (2000 px). The text of an issue is one file,
`src/data/prensa/<coleccion>/<YYYY>/<numero>.md`: a section per article, each with its
page, kind, language and state (`ocr`, `transcrito`, `revisado`). A paper copy lent by
someone names them in `prestador`. `scripts/prensa/importar.py` builds both from a run
preserved from the National Library of Wales. Test: `tests/test_prensa.py`.

A paper copy lent by someone is filed with `scripts/prensa/recibir.py`: a day the collection
does not hold becomes an issue with its `prestador`; a day it already holds from another
source becomes a second copy (`copias/<lender>/` inside the issue's folder, named in its
`numero.json` under `copias`), which the catalog does not read: the site shows one copy of
an issue. Test: `tests/test_prensa_recibir.py`.

Its pages live under `/prensa/` and exist only while some issue is listed (a title still
`privado` builds nothing: no page, no menu item, no search tab):
`/prensa/` (the search, the titles, the stories, the years held), `/prensa/<coleccion>/` (its search, then years × months, then
the chart; of clippings, decades and years: «Recortes», below), `/prensa/<coleccion>/<year>/` (a section per month, a card per issue) and `/prensa/<coleccion>/<numero>/`, the issue: its
page images beside the text of every article (`#a<n>`), each labelled with its state (in two
languages: «A press article in two languages», below). The scan shows the page of the article being
read (`src/scripts/prensa-numero.ts`); where it does not fit beside the text (a phone) a link at the
top opens it. A page number or a page image opens large. The
issue is a deep page (rule 4), recognised by its shape (`DEEP_PATTERNS` in
`src/lib/pagina-unica.ts`), and has a `.md` twin. An issue is not a document: `items()`
and `allItems()` leave it out (no `/item/` page, no row in `documentos.json`, no OCR, no
Pagefind entry) and `numeros()` lists it. Its text is searched from the «Prensa» tab of
`/buscar/` and the box on the title's page, with the videos' matching rule, over one file
per year (`/prensa/datos/texto/<coleccion>-<year>.json`). The word searched is in the address
(«From a search to the article», below). An article and a document filed
from it under an edition are linked both ways by their address at the source. Code:
`src/lib/prensa.ts`, `src/pages/prensa/`. Tests: `tests-js/prensa.test.ts` and the press
case of `tests-js/build.test.ts`, which holds in both states.

An article that tells about an edition names it (`ediciones=chubut/1946`; `python3 -m scripts.prensa.enlazar`),
and the edition's page lists it under «En la prensa» with its paper, date and first words
(`src/components/EnPrensa.astro`, `enPrensa()` in `src/lib/prensa.ts`), unless a card there already opens
that article. Link what tells about the edition, not a passing mention. Test: `tests-js/prensa.test.ts`.

A page filed under an edition that a press collection also holds is kept once, in the press
(maintainer, 2026-12-11). Its document leaves the archive (the file goes to `../.retirados/` with
its `SOURCES.tsv` row) and `src/data/movidos.json` maps its old id to the press page (`prensa`,
`pagina`, `articulo`) and, when it still belongs to an edition, to that edition and section
(`edicion`, `tipo`). There it stands as a reference (`referencias()` in `src/lib/catalog.ts`,
`src/lib/referencias.ts`): listed and counted with the edition's documents, its card opens the
press page, and the programa or winners list kept under its old id (the `transcriptions` table keys
them so) still shows. The article names the edition back with `ediciones=`. The old `/item/<id>/`
addresses forward to the press page (`scripts/redirect_stubs.mjs`). Tests:
`tests-js/referencias.test.ts` and the moved-document case of `tests-js/build.test.ts`.

Two clippings of the same issue that print the same text are merged into the fullest one, losing no
text. The other's folder goes to `../.retirados/`, and `movidos.json` maps its old address
(`recortes/1875-10-06`) to the one that stays: its page forwards there and its `.md` twin is a copy.
The same text in another issue or paper is not a duplicate: both stay, and each note names the other.
Tests: `tests-js/referencias.test.ts`, `tests-js/redirect-stubs.test.ts`.

Clippings from many papers make one collection, «Recortes» (`recortes`, maintainer
2026-12-11): every newspaper article that was filed as a document of an edition now lives
there, one entry per clipping, and stands in its edition as a reference. Its collection sets
`"cabecera_por_numero": true`: each entry's `numero.json` names its paper in `titulo`, shown
as the heading of its card, page, `.md` twin and search hit (`cabecera` in the catalog), and
`recibir.py` asks for it (`--titulo`; another paper of the same day is another entry, `-2`).
The same flag changes its pages (2026-12-31): an entry is a «recorte», never a «número», in every label
(`claveDe()` in `src/lib/prensa-rotulos.ts`: a label of `prensa` that names the entry has its pair in
`prensa.recortes`); it has many years with little in each, so its page lists decades and, in each, only the
years that have something, with their count, and the months stay on the year's page; a year's page leads to the
one before, the one after and «Todos los años», not to every year. It is the only paper that links to the letters.
With `"fecha_parcial": true` a day or month the clipping does not print is `00`
(`2016-08-00`, `2011-00-00`), read «agosto de 2016» or «2011», filed under «Sin mes» after the
months; `fecha_estimada: true` marks a year read from the content («hacia 2010»). An entry
saved from a web page or a document has no page images (`"formato": "web"` or `"doc"`,
`"paginas": []`, its address in `fuente_url`, the saved file beside it as `original.*`, never
served). `nota` is shown under the heading (a date read from the content, which pages were
kept); `fuente` gives a lender's entry the source label the rest of their papers carry, so
they share one `/fuente/` page. A paragraph of a clipping may keep its line breaks (a poem,
a list): its text file is written by hand, since `numero.to_markdown` runs lines together.
A held entry shows its card and a notice; its text never goes in the repository, which is
public: the reading stays as `transcripcion.md` in its private folder. Tests:
`tests/test_prensa.py`, `tests/test_prensa_recibir.py`, `tests-js/prensa.test.ts` and the
«Recortes» case of `tests-js/build.test.ts`.

The text starts as the library's machine reading (`estado=ocr`) and is replaced, article by
article, by a transcription made from the page image (`scripts/prensa/transcribir.py`,
skill `prensa-transcription`): the model reads the page, `scripts/prensa/checker.py`
decides what is written (`transcrito`); only a person marks an article `revisado`. Test:
`tests/test_prensa_transcripcion.py`.

A title with `texto_corregido` in `colecciones.json` (El Regional) gets a second pass on the text
(`scripts/prensa/corregir.py`; maintainer, 2026-12-22): lost letters the sentence gives back, printing
errors, accents and spacing. Code refuses an edit that changes a figure, a name or more than the slip;
what has two possible readings stays `[ilegible]`. The issue page says the text is corrected and the
image shows what was printed; the letter-by-letter reading and every edit are kept in the store.
Test: `tests/test_prensa_corregir.py`.

A paper whose page images the museum does not hold (Y Drych, from the National Library of Wales's
site; maintainer, 2026-12-26) goes into «Recortes» as text alone, only its articles about the
colony. `python3 -m scripts.prensa.corregir_ocr` repairs the machine reading kept as `original.txt`
and translates it into Spanish. Code refuses a repair that changes a figure, brings in a name
printed nowhere else or adds or drops words, and holds an article that stays too damaged. The page
says of each text that a program made it and nobody has checked it (`corregido`, `traducido`), and
links the original page; a person who checks one marks it `revisado`, and it is not touched again. A
translation a person made carries `traductor=Name_Surname` on its `@` line and the page names them
instead. Test: `tests-js/prensa.test.ts`.
Test: `tests/test_prensa_corregir_ocr.py`.

Baner ac Amserau Cymru and Yr Herald Cymraeg (maintainer, 2026-12-28) come the same way, but their text
is read from the article image by a vision model, since the Library's own reading of them is poor:
that reading is the `original.txt`, and the image is the entry's `p01.png`.

Other papers of the Library's site come the same way (maintainer, 2026-12-29: the 1902 boundary round, from
the Evening Express, the Weekly Mail and the Carnarvon and Denbigh Herald in English, and Gwalia, Y Cymro
and Y Negesydd in Welsh). There the model reads the article again against its own image, with the vision
model's reading only as a help, since that reading can skip a column or take in a neighbouring one; an
article printed in two columns is cut into one. English text is `lang=en` and translated into Spanish like
the Welsh. A copy of an article another paper printed first is left out, and the first one kept.

Caras y Caretas (maintainer, 2026-12-28), a Spanish weekly, comes the same way, cut from the Internet Archive's
copy: the Archive's own reading of the words inside the cut is the `original.txt`, and the text shown is that reading
with its obvious slips corrected by a program (`corregido`, `lang=es`, no translation). Its rights line says
«derechos desconocidos» and names the Biblioteca Nacional de España, whose digitisation it is.

Machine text as it came is never printed (maintainer, 2026-12-09: it read as garbage). It stays in the file
for search and for the checker, but the issue page, its `.md` twin and the year cards show only
`transcrito`/`revisado` articles (`legibles()` in `src/lib/prensa.ts`); a page still waiting is
listed as «Página N: transcripción pendiente» and read in its image, and a search hit in machine
text opens the page image with no words shown. Batches go out as whole issues
(`--guardadas --completos`), without asking.

### From a search to the article

- **The word is in the address, as `?q=`** (`src/lib/palabra.ts`), on `/buscar/` and on a title's page: Back, a reload
  and a shared link bring it with its results. It is written in place (`replaceState`): typing adds nothing to the
  history. On `/buscar/` only the open tab writes it, «Documentos» too.
- **Back or a reload returns to the place in the press results**: the link that was opened (or the first in view) is kept
  in the history step and held at the same height while the years arrive, until the reader moves.
- **A result carries it to the issue**, before the anchor (`/prensa/y-drafod/1913-11-28/?l=cy&q=pugh#a2`). The page marks,
  in both languages, the headlines and paragraphs that answer by the search's own rule. That rule tries the Welsh
  mutations on every text («gente» finds «presidente»), so when the article has the word as typed, a form is marked only
  in Welsh and at the start of a word (`src/lib/marcas.ts`).
- **The page goes to the first occurrence of the word as typed**, first where a word starts with it, then inside a longer
  one («vigente» for «gente»); to a Welsh form only when there is none, and to
  another word that the rule finds only when there is no form either: then the notice says that the word is not there as typed.
- **A notice says it** (`src/scripts/marcas.ts`): what is marked, other Welsh forms found («gadair» for «cadair», never a
  Spanish word), whether it is only in the half the reader does not see first, and «Quitar las marcas», which also takes
  the word out of the address. A word that is not in the text, or only in a page image, is said too. The notice stays in
  view while the article is read if it takes a quarter of the window at most; if not (large text), only its button does.
- **Another article of the same issue** (its index, Back): the marks go there if it has the word; if not, the word leaves
  the address.
- **The word is the reader's text**: it reaches the page with `textContent`, never as HTML. «Copiar enlace», the canonical
  address and the share data never carry it, and nothing else sends it anywhere.
- **«Documentos» offers the same word in the papers**, in a row over its results. It does not say that the papers have
  it: their text is not downloaded for that. Once the press tab has read every year, the row shows the count, or goes
  when there is none.
- Tests: `tests-js/marcas.test.ts` (the rules), `tests-js/marcas-pagina.test.ts` (the page, in Chrome; skipped where there
  is none), and «every text the press search finds…» and «every issue with articles…» of `tests-js/build.test.ts`.

### A press article in two languages

An article and its translation are one article, always shown in both languages, with no control to choose one
(maintainer, 2026-12-30). In the text file they are two sections, the translation right before its original
(`parDe`); `piezas()` in `src/lib/prensa.ts` joins them, and the page, its index, every count, the titles of a card,
an edition's «En la prensa» and the search go through it. It has the original's number; the translation's number stays
as an anchor inside it, so both addresses lead to it. The `.md` twin keeps both texts, each with its state.

- **Paragraph facing paragraph** (`src/lib/prensa-html.ts`): two columns where they fit beside the scan, else each
  paragraph followed by the other language, quieter and with a rule at its left. The two sections must have the same
  number of paragraphs. When they do not, the page shows the two whole texts, never paragraphs that do not answer
  each other: split or join the translation's paragraphs, never the original's.
- **The site's language first**, by CSS on `html[lang]`: the page is built once, with the translation first in the HTML.
- **What both print the same is printed once**, whatever its case, punctuation and spaces (names with votes, a title):
  as printed, in the full width and marked with the translation's language.
- **An article printed in Spanish and Welsh at once** (a page of notices) is filed as Welsh. Its translation repeats
  the Spanish paragraphs as printed and translates the rest, so the Spanish ones show once, marked `es`, and each Welsh
  one faces its translation. Without a translation it is filed under the language it has most of.
- **The line under the title** says who made the translation, or that a program did and nobody has checked it. Always
  in sight.

The translations of a whole issue go in with `python3 -m scripts.prensa.traducciones <issue.md> <translations.json>`
(it checks; `--escribir` writes): one paragraph per paragraph, the same figures, `[ilegible]` where the original has it,
new numbers after the highest one, and the originals untouched. With the collection's folder and several files it does
many issues at once, all or nothing, and makes the corrections those files bring to a transcription: only a letter
misread, checked on the page image, found exactly once in its paragraph. Tests: `tests/test_prensa_traducciones.py`,
`tests-js/prensa.test.ts` and the two-languages case of `tests-js/build.test.ts`, which goes over every pair.

### A festival from another country

Eisteddfodau outside Patagonia are gathered by country on «Eisteddfodau en el mundo»
(`/eisteddfod/mundo/`, one block on the archive home; both appear once a country has a
festival). A country is a group page: an entry in `familias` of `colecciones.json`
(`{ "id": "australia", "clase": "pais", "pais": "AU" }`) with its name in the 4 languages
(`festivales.<id>`, `festivales_cy.<id>`). Each festival is its own collection with
`"familia": "<country id>"`, its own `pais`, `region`, `idiomas` and `desde`, default
`privado`, and a migration with its `colecciones` row and badge. Its pages live at
`/eisteddfod/<country>/<id>/<year>/`. Test: `tests-js/otros.test.ts`.

A new browsing form (other than `ediciones` and `numeros`) or a new group is the only
part that needs new pages.
