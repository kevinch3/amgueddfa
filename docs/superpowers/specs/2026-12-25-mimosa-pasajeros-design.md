# Mimosa passengers: design

**Why.** The maintainer's idea for Barcos was how the Welsh crossed and who they were; the second half was missing.
Descendants look for a surname. Approved in chat on 2026-12-25; shown before it is published.

**What.** `/barcos/pasajeros/`, one page in Spanish like Barcos (#312): every name by family, with a large search box, the
1890 photograph with its numbered key, and where the names come from. Barcos links to it. Not in the main menu.

**Sources.** Three lists, compared name by name: Abraham Matthews (1894, a passenger; public domain), Y Drafod (21 August
1914; our own transcription) and Jeremy Howat (1999; only its facts: ages, and which names it has). A person that a list
leaves out says so. Lives come from our press, from Matthews's and Lewis Jones's books (1894 and 1898) and from the
Dictionary of Welsh Biography, each with its link. Survivors in 1916: Y Drafod, 11 August 1916.

**Approaches.** (a) One page for each person: 160 thin pages. (b) A table: hard to read on a phone and with large type.
(c) Families one under the other, with a search: chosen.

**Honesty.** An identification that no source states says «casi seguro» or «puede ser». The total differs from the 153 that
the passengers counted, and the page says why. Family ties are the 1999 list's.

**Data.** `src/data/barcos-pasajeros.json`; its checks are in `src/lib/barcos/pasajeros.ts`. Without JavaScript the whole
list shows; the search only hides.
