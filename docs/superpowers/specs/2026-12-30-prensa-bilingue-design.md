# The press page in two languages

2026-12-30. Approved by the maintainer on a mockup, after two rounds: the first had buttons to choose Spanish, Welsh or
both; the answer was «only both», without losing the scan and without extra buttons.

## What was wrong

A translated article was two articles, one after the other: the index, the counts and the search named it twice, and to
compare a sentence the reader had to go back and forth. Of the scan only the first page was near.

## Decisions

1. **One article, both languages, always.** No selector. The site's language comes first.
2. **Wide:** the scan, then two columns, paragraph facing paragraph. **Narrower:** the scan and one column. **Phone:** one
   column, and a link to the scan at the top. The second language is quieter and, under the first, has a rule at its left.
   The layout asks for the width of its own box (container queries), so large text also goes back to one column.
3. **Built once.** The translation is always first in the HTML and the CSS changes the order on `html[lang]`. A screen reader
   reads each paragraph and then its other language, each marked with its own; on the Welsh site it meets the Spanish first.
   The other way, two copies of every text, would double pages that already have hundreds of paragraphs.
4. **The same words are printed once.** This is also what makes the pages of notices, half Spanish and half Welsh, readable
   with one simple rule: filed as Welsh, translated whole, and what was already Spanish does not show twice.
5. **When the paragraphs do not go in step,** the two whole texts. 19 clippings were like that: one had its sections out of
   order and 18 were cut differently; the Spanish was split or joined to follow the original, with no word changed.
6. **One line under the title** instead of badges: page, who translated or «traducción automática, en revisión», editions,
   «Escuchar» and copy the link. The state of the original, the source and «Avisar de un error» are at the foot.
7. **The scan follows the reader,** also on arriving by a link; moving it by hand stops that until the next article. Page
   numbers and images open it large. A whole page opens wide enough to read a column; a **clipping** as wide as the screen,
   since many are strips many screens tall. Beside the text a clipping is the same column, and the reader moves it: one
   article has nothing to follow.
8. **Reading aloud:** the page reads each article once, in the visitor's language (as decided on 2026-12-29); an article's own
   button reads it whole in the visitor's language and then whole in the other. Never one paragraph in each.
9. **Search:** a pair is one entry with both texts; a paragraph is found once, in the site's language when it has the words.

## Left out

Following the scan inside an article (its columns have no positions in the data). Any choice kept between visits.
