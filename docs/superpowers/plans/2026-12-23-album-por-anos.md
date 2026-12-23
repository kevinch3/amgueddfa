# Album of years: implementation plan

> **For agentic workers:** use superpowers:executing-plans, task by task.

**Goal:** `/eisteddfod/` becomes an album of years, with one festival filter and standard states in words.

**Architecture:** a pure module (`src/lib/estado.ts`) turns what is known into two states; a build-time
module (`src/lib/anos.ts`) gathers every edition into years; two static pages render them. A small script
only filters and jumps. The live overlay keeps working on timelines and badges through one relabel function.

**Tech stack:** Astro 7 static, vitest, the 7 JSON language files.

**Spec:** `docs/superpowers/specs/2026-12-23-album-por-anos-design.md`

## Global constraints
- A key added to one language file goes in all 7. Welsh: northern/Patagonian register.
- Unit tests pass their data; build tests loop over whatever the data is.
- Never a restricted item's image. `estado` and `realizada` in `ediciones.json` do not change.
- Text at least 20 px, controls at least 56 px high, works at 360 px and without JavaScript.
- No Claude attribution in commits or PRs (`CLAUDE.md`).

## Review focus
- A year with only videos (Trevelin 2012) reads «Hay material», before and after live corrections (task 1, 2).
- A year whose only edition was not held says so and has no «¿Tenés una foto?» tile (task 3).
- «Otros» with two festivals in one year (1982) opens the year page, not one of them (task 3).
- An unknown `?e=` value shows everything (task 4).
- A future edition with a start date already past stops being «todavía no» without a fact (task 1).

### Task 1: the two states
**Files:** create `src/lib/estado.ts`, `tests-js/estado.test.ts`; modify `src/i18n/*.json` (`estados`).
**Produces:** `type Hizo = 'si'|'no'|'sin_confirmar'|'futura'`; `type Hay = 'programa'|'material'|'datos'|'reservado'|'nada'`;
`hizo(status, startDate, year, hoy: string): Hizo`;
`hay({ state, publicos, videos, reservados, datos }): Hay`; `estadoTexto(h: Hizo, m: Hay): string`.
- [x] Tests: held → si; not_held → no; unknown + programa → sin_confirmar; year after today, or start date
  after today → futura; start date past → sin_confirmar; held wins over any date. Videos only → material; state full →
  programa; only restricted documents → reservado; only facts → datos; nothing → nada.
- [x] Implement, run `npx vitest run tests-js/estado.test.ts`, commit.

### Task 2: the same words on timeline, badge, twins, open data and live overlay
**Files:** modify `src/lib/site.ts` (drop `stateLabel`), `TimelineRow.astro`, `[year].astro`, `[year].md.ts`,
`[...coleccion]/index.astro`, `seo.ts`, `ediciones.json.ts`, `src/scripts/{states,edicion,live-catalog}.ts`.
**Produces:** nodes carry `data-hizo`, `data-base` (what is there below documents), `data-videos`; `relabel(node)` in `states.ts`.
`ediciones.json` gains `material: Hay` and `videos: number`.
- [x] Test `relabel` and the raise/lower rules with explicit nodes; implement; commit.

### Task 3: years
**Files:** create `src/lib/anos.ts`, `tests-js/anos.test.ts`.
**Produces:** `interface EdicionAno`, `interface Ano { year; ediciones }`, `vista(a: Ano, grupo: string): Vista | null`,
`epocas(anos): { desde; hasta; tarjetas; filas: (Ano | { from; to })[] }[]`, `anos(): Ano[]`, `paginaDeAno(a): boolean`.
- [x] Tests for `vista` (single → edition page; several → year page; one festival chosen → its page; «otros» with two →
  year page), `epocas` (newest first, gaps joined and split at decades, cards only when more than half have an image).
- [x] Implement, commit.

### Task 4: the album and the year page
**Files:** rewrite `src/pages/eisteddfod/index.astro`; create `src/pages/eisteddfod/[ano]/index.astro`,
`src/scripts/album.ts`; delete `CoverageGrid.astro`, `GridCell.astro`; modify `global.css`, `sitemap.xml.ts`,
`scripts/redirect_stubs.mjs` (year pages never had a root address), `src/i18n/*.json`, `tests-js/build.test.ts`.
- [x] Build tests: one entry per year in every language; a page for exactly the years with two or more editions; no
  restricted image; no `data-cell`; no forwarding page for a year.
- [x] Implement; `npx vitest run`, `python3 -m pytest -q`, `npm run build`.
- [x] Look at it in a browser at 360 px and 1000 px, 200 % zoom, keyboard, no JavaScript.
- [x] `docs/decisiones.md`: a row that replaces the 2026-12-07 one about the grid. Commit, PR.
