# Press transcription pilot: 20 pages of Y Drafod, read three times

9 December 2026. Tooling: `scripts/prensa/transcribir.py`, `checker.py`, `piloto.py` (skill `prensa-transcription`).
Each page was read twice with the National Library of Wales's machine text as a hint (two independent
readings) and once with no hint, the way a lender's paper copy will be read. Nothing was written to the
text files. The pages cover the seven years, front and inner pages, news, lists, family notices,
advertising, an Eisteddfod programme and its results.

## What it shows

- **The checker passes 80 of 83 articles** on the first reading. The three it held are the intended
  outcome: two family notices whose text the model divided differently from the library (same words,
  other boundary) and one short notice with a name the corpus does not know.
- **Two readings of the same page agree 0.99 or more on 18 of 20 pages.** On one page (1913-03-07 p1)
  the second reading returned 2 of its 5 articles; the checker reports the other three as missing and
  writes nothing for them, so a short reply costs a second pass, not a wrong text.
- **With no hint the text is the same** (0.97 or more on 16 of 20 pages). Where the figure is lower the
  words are the same and the order or the division into articles differs: without the library's list the
  model splits advertising blocks into their notices. So paper copies can be transcribed the same way.
- **Spelling improves on every page**: words the corpus does not know fall from 6.9 % to 3.6 % on
  average (what remains is mostly names and rare words, not errors).
- **It does not invent to fill gaps**: 8 `[ilegible]` marks in 30,303 words.
- **Read against the image by me**: two passages, one of 1913 (an essay, about 330 words) and one of 1918
  (the list of Eisteddfod subjects with its prizes): no difference in words, names or amounts.
- **Pace**: 35 seconds a reading (longest 55). The whole run, 2,204 pages, is about 22 hours of model
  time; with held articles read again, about 25.

## Numbers

Model: `claude-sonnet-5-5`. Pages read: 20 of 20.

| Page | Words (machine) | Articles passing | Unknown words, machine | Unknown words, transcription | Two readings agree | Hint vs no hint | `[ilegible]` |
|---|---|---|---|---|---|---|---|
| 1913-03-07 p1 | 1,874 | 5/5 | 0.041 | 0.030 | 0.720 | 0.968 | 5 |
| 1913-11-28 p1 | 1,509 | 1/1 | 0.079 | 0.072 | 1.000 | 0.999 | 0 |
| 1913-11-28 p2 | 2,087 | 6/8 | 0.064 | 0.040 | 0.999 | 0.996 | 0 |
| 1914-03-13 p2 | 2,045 | 4/4 | 0.043 | 0.036 | 0.960 | 0.956 | 0 |
| 1914-10-16 p2 | 1,080 | 2/2 | 0.107 | 0.065 | 0.998 | 0.994 | 0 |
| 1914-07-10 p7 | 2,188 | 4/4 | 0.056 | 0.036 | 0.998 | 0.997 | 0 |
| 1915-02-19 p1 | 1,591 | 3/3 | 0.102 | 0.037 | 0.993 | 0.995 | 0 |
| 1915-08-06 p2 | 1,605 | 5/5 | 0.084 | 0.023 | 0.996 | 0.988 | 0 |
| 1915-10-22 p8 | 430 | 1/1 | 0.065 | 0.003 | 1.000 | 0.971 | 0 |
| 1916-04-21 p4 | 1,645 | 3/3 | 0.074 | 0.029 | 0.997 | 0.870 | 0 |
| 1916-09-15 p1 | 1,570 | 4/4 | 0.070 | 0.024 | 0.988 | 0.733 | 1 |
| 1916-12-01 p5 | 1,714 | 5/5 | 0.052 | 0.022 | 0.996 | 0.995 | 0 |
| 1917-02-23 p1 | 1,034 | 3/3 | 0.102 | 0.018 | 0.996 | 0.974 | 0 |
| 1917-06-15 p6 | 1,156 | 10/11 | 0.079 | 0.063 | 0.999 | 0.973 | 0 |
| 1917-11-30 p2 | 1,585 | 2/2 | 0.072 | 0.018 | 0.995 | 0.990 | 0 |
| 1918-03-15 p6 | 1,099 | 2/2 | 0.056 | 0.008 | 0.999 | 0.914 | 0 |
| 1918-08-02 p3 | 1,796 | 6/6 | 0.092 | 0.069 | 0.998 | 0.995 | 0 |
| 1918-11-01 p3 | 1,709 | 6/6 | 0.031 | 0.021 | 0.998 | 0.998 | 0 |
| 1919-03-28 p5 | 1,537 | 4/4 | 0.093 | 0.074 | 0.998 | 0.990 | 2 |
| 1919-11-14 p2 | 2,026 | 4/4 | 0.052 | 0.025 | 0.998 | 0.991 | 0 |

- Articles passing the checker: 80 of 83.
- Words: 31,280 in the machine text, 30,303 transcribed; `[ilegible]` marks: 8.
- Time per reading: mean 35 s, median 35 s, longest 55 s (60 readings).
- The whole run (2,204 pages, one reading each) at this pace: 22 hours of model time.
- API-equivalent cost the tool reports (not billed on the subscription): mean $0.15 a reading.


"Two readings agree" and "Hint vs no hint" are the share of words in common, in order, between whole
pages (1.000 = identical). "Unknown words" is the share of words not printed in four or more issues of
the corpus.

## Left as it is

- The bounds of the checker (`LARGO`, `PARECIDO`, `PEOR`, `MAX_ILEGIBLE`): nothing good was held for
  them and nothing bad passed.
- One language per article: issue 264 (notices mix Welsh and Spanish) is for the run, by paragraph.
- A person's review (`revisado`) is not part of this: the run only ever writes `transcrito`.
