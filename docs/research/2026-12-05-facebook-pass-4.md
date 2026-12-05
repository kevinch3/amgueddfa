# Facebook pass 4 and the gaps that remain (2026-12-05)

A timed pass (about 40 minutes, Chrome, read-only) after the KPC photo filing (#239) and the
2008 clock sync (#240). Earlier passes are in the maintainer's notes and in
[2026-11-19-sources-and-gaps.md](2026-11-19-sources-and-gaps.md).

## Found and filed

| Item | Gap | Source |
|---|---|---|
| Trevelin 2027 programa, 55 pp. (`01fbd11ce6ce`), with a replica of the 1977 first-festival programa | Trevelin 2027; second witness of 1977 | Acrobat link, page facebook.com/eisteddfod.trevelin, 17/11/2026 |
| Trevelin 2026 programa del día, 5 pp. (`7f15567f7169`) | Trevelin programas del día 2022–26 | Acrobat link, same page |
| Chubut 1965, Eisteddfod del Centenario programa: cover, title page, jurados, premios (4 images, record only) | Chubut before 1975 (only scattered items) | Group «Recuerdos del valle inferior del Río Chubut», post of 10/05/2013 |
| Trevelin 2019 chair and crown (3 photos) | Trevelin 2019 (3 photos only) | Album «Presentación de Atributos de los Poetas - Eisteddfod 2019», same page |

Facts loaded from them: Chubut 1965 date, organiser, jurors (two rows), jury note, prize note;
Trevelin 2026 dates; Trevelin 2027 dates and the 50-year note.

## What works now, and what stopped working

- **Link cards carry the documents, and not only Drive.** The Trevelin page shares PDFs through
  Acrobat (`acrobat.adobe.com/id/urn:aaid:…`) and, in 2025, WPS (`us.docworkspace.com/d/…`).
  Harvesters that only read `l.facebook.com/l.php` links miss them: in search results the card has
  no `href` at all and must be clicked. In the Acrobat viewer the PDF is the blobstore request in
  `performance.getEntriesByType('resource')`; fetch it in the page, check `%PDF`, save it.
- **WPS shares expire**: the Trevelin 2025 programa del día (`sIO2H5puiAtHu0MAG`) and preliminaries
  (`sIGCH5puiAsDKscAG`) are gone.
- **FB search has no date filter any more**; posts search returns roughly the last 12 months, so
  older years can't be reached by search. Year words in the query don't help.
- **Page-internal search is gone** ("This Page Isn't Available").
- **Group-internal search still works** and ranks by relevance across all years
  (`/groups/<slug>/search/?q=`). The Recuerdos group's Eisteddfod posts are now all in the archive.
- **Page feeds** can be scrolled back: eisteddfod.trevelin reached April 2025 after 620 posts (about
  17 minutes). Reaching 2023 would take roughly 300 more.
- The Chubut page posts no results lists; winners appear only as congratulation posts.

## Leads not taken

- facebook.com/eisteddfod.trevelin is a second, active Trevelin page (the one harvested before was
  EisteddfodTrevelinInformacion). Albums: **Eisteddfod 2023** (170 photos by Iriel Jones, many with
  children), **Eisteddfod 2019** (244 phone photos, mostly children), 2011 (35). Event photos wait
  for the maintainer's decision (#29).
- Trevelin 2026 winners' poems were posted on the page (texts: not archived).

## Gaps after this pass (from the catalog)

Full programa = PDF or Word in `Programa/`.

| Festival | No full programa | No programa del día | No results |
|---|---|---|---|
| Chubut (2000→) | 2000–07, 2010, 2011, 2016, 2017 | 2000–06, 2008–10, 2016, 2020 | 2000–05, 2013, 2015–26 |
| Juventud (2000→) | 2000–07, 2009–13, 2016–21, 2023 | most years except 2019, 2021, 2022, 2024–26 | all except 2010, 2012, 2014 |
| Mimosa (2006→) | 2006–18, 2020–22 (web pages only for several) | 2006–10, 2012–14, 2017–22 | 2006–09, 2012, 2013, 2015, 2016, 2020–22, 2026 |
| Trevelin (2011→) | 2012, 2016–20, 2023 | all except 2013, 2021, 2026 | all except 2011, 2014, 2022 |
