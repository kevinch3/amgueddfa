# Escuchar: the device's voice for Spanish, a Welsh voice without silences, whole pages

2026-12-29. Issues #508 and #452. Asked for by the maintainer: the Spanish voice could not be understood, took
long to load and paused until it looked broken. A voice that works without internet is preferred.

## What was wrong (measured)

- The Spanish Piper voice needed about 1.9 s of work per second of speech on a laptop: it could never keep up.
- The engine asked for the second sentence before the first, prepared one ahead, and said «reading» in silence.
- The phonemizer's memory is never freed: it breaks after 62 sentences of 200 letters (119 of 10).

## Decisions

1. **Spanish: a voice of the device** (Web Speech API). Nothing is downloaded. `src/lib/tts-sistema.ts` chooses, pure:
   installed and not robotic (es-AR, the rest of Latin America, Spain); then one that uses the internet, only with
   permission; then an installed robotic one. Never a voice of another language.
2. **Permission.** An internet voice sends the text to its company. The bar says to whom and asks. The answer is the
   reading setting `internet` (`preguntar`, `si`, `no`), so it is undone where the others are. Assistants (WebMCP)
   cannot change it.
3. **Welsh: the Bangor voice stays**, unless a good Welsh voice is installed. Android's list is not trusted: it names
   languages whose voice is missing, and reads them in English.
4. **One queue, two voices.** `Lector` (`src/scripts/tts-motor.ts`) holds the sentences and the states; a `Voz` says one
   sentence and reports start and end. «Playing» needs a start event; a gap over 0.7 s shows «preparing». No start within
   the voice's limit: one retry, then an error with a way out. A pause stops and repeats the sentence.
5. **The Welsh engine** gets sentences ready one at a time, in the order they are read, up to 8 ahead or 4 MB, and
   starts a new phonemizer every 40 sentences.
6. **Whole page.** The page's button reads every piece that has its own button, so what a piece may be read
   (`puedeEscucharse`) is decided once. A translation stands right before its original (`parDe`): only the one in the
   visitor's language is read. On articles, `/plebiscito-1902/` and ship pages the text is one, and so is the button.
   `/prensa/cartas/` is an index: it has none; each letter's page does. «Previous» and «next» go by headings and pieces.
7. **Accessibility.** The «Aa» menu has «Listen to this page» where there is one, and the speed. The buttons have visible
   words. The live region explains waits and problems, and is quiet while the voice reads.

## Left out

Audio made beforehand; a choice among the installed voices; keeping the screen awake.
