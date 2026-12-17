# Festival pages as the reference page for their festival

## Intent
The maintainer wants the site on Google's first page for «Eisteddfod del Chubut» and
«Eisteddfod Wladfa». The crawl groundwork exists (2026-11-14 spec). What was missing is a
page that answers those searches: the festival pages had the right title but only a list
of years. Page one today is news, a tourism agenda and Wikipedia; none is a reference page.

## Goals / non-goals / anti-goals
- Goal: `/eisteddfod/<festival>/` says what the festival is and what the archive knows
  about it, in every language, from approved facts.
- Non-goals: no change to the front coverage grid, no new addresses, no outreach here.
- Anti-goals: no historical claim without a source; nothing from restricted items; no
  winners where `ganadores_publicos` is false (#29); the earliest edition on record is
  never stated as the year the festival began.

## Approaches
- **A. Reference page (chosen).** Written introduction, computed facts, roll of honour.
  The biggest gain, and it gives other sites something worth linking to.
- **B. Links from outside first.** Usually decisive for a young domain, but it is the
  maintainer's outreach and works better once A exists. Follow-up issue.
- **C. Titles and descriptions only.** Cheap, but leaves the page with nothing to say.

## Design (as decided)
- **Introduction**: `src/content/festivales/<slug>.md`, translations `<slug>.<lang>.md`
  (`src/lib/festival-intro.ts`). Same Markdown and shortcodes as Artículos, so each claim
  links an edition, a public document or an outside source and a broken id fails the build.
  A language with no translation shows the Spanish text, marked and with a notice.
  Drafted by Claude in es, cy and en; the maintainer reviews the text in the PR.
- **En números** and **roll of honour** (`src/lib/festival.ts`, pure): first confirmed
  edition, confirmed editions, years not held, latest edition, public documents; chair and
  crown winners by year, newest first. Only approved facts and the editions table.
- **Structured data** (`festivalJsonLd`): a `CollectionPage` about the festival, with
  `temporalCoverage` from the first edition on record and `hasPart` pointing at the year
  pages that are Events. Builder's call: not an `EventSeries`, because its `startDate`
  would assert when the festival began, which the archive does not know (and #16).
- **Title**: the Spanish page carries both names («Eisteddfod del Chubut · Eisteddfod y
  Wladfa»). **Description**: `festivalDescription()`; its final wording is the maintainer's.
- **Home**: `<title>` says what the museum is (`hub.titulo_seo`); the H1 stays «Amgueddfa».
- `llms.txt` lists each festival's confirmed editions.

## Left open
- zh, it, fr and sv translations of the introduction, after the Spanish is approved.
- Introductions for the other festivals.
- The first gathering of 1865 (Punta Cuevas) is on record with no source: it is left out of
  the written text until one is loaded.
