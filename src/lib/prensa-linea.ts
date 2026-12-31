/**
 * The press timelines: which years the issues held cover (components/LineaPrensa.astro).
 * What is held comes from the catalog, so a new issue redraws them; when a paper came
 * out and the marks above the line are kept by hand in src/data/prensa-epocas.json.
 */
import epocasRaw from '../data/prensa-epocas.json';

/** Why a period is in doubt, or what a mark stands for: its text (prensa.linea.notas.<id>) and the papers that say it.
 * A source's `url` is one of the museum's own pages ("recortes/1902-03-07/", given to url()), never another site. */
export type Nota = { id: string; fuentes: { titulo: string; fecha: string; url: string }[] };
export type Epoca = { desde: string; hasta: string | null; dudoso?: boolean; nota?: Nota };
/** `url`: the museum's page about it, linked from the mark. `nota`: only on a paper's own mark. */
export type Hito = { ano: number; id: string; url?: string; nota?: Nota };
type Titulo = { epocas: Epoca[]; hitos: Hito[] };
const DATOS = epocasRaw as unknown as { hitos: Hito[]; titulos: Record<string, Titulo> };

/** The marks of every paper's line. */
export const HITOS = DATOS.hitos;
export const epocasDe = (id: string): Titulo => DATOS.titulos[id] ?? { epocas: [], hitos: [] };
export const TITULOS_CON_EPOCAS = Object.keys(DATOS.titulos);

/** Consecutive years joined: [1946,1947,1969] → [[1946,1947],[1969,1969]]. */
export function tramos(anos: Iterable<number>): [number, number][] {
  const out: [number, number][] = [];
  for (const y of [...new Set(anos)].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && y === last[1] + 1) last[1] = y;
    else out.push([y, y]);
  }
  return out;
}

/** «1946–1948», or «1969» for a single year. */
export const tramoTexto = ([a, b]: [number, number]): string => (a === b ? String(a) : `${a}–${b}`);

export type Tira = { desde: number; hasta: number; columnas: number; tramos: { col: number; fin: number; anos: string }[]; decadas: { col: number; ano: number }[] };

/** Columns a year's label takes under the strip. */
const ROTULO = 10;

/** The strip of the press front page: a column per year, from the first year held to today, and a label every twenty. */
export function tira(anos: number[], hoy: number): Tira | null {
  if (anos.length === 0) return null;
  const desde = Math.min(...anos), columnas = hoy - desde + 1;
  return {
    desde, hasta: Math.max(...anos), columnas,
    tramos: tramos(anos).map(([a, b]) => ({ col: a - desde + 1, fin: b - desde + 2, anos: tramoTexto([a, b]) })),
    decadas: Array.from({ length: columnas }, (_, k) => ({ col: k + 1, ano: desde + k })).filter((d) => d.ano % 20 === 0 && d.col + ROTULO - 1 <= columnas),
  };
}

export type Barra = { col: number; n: number; ano: number; mes: number | null; alto: number; rotulo: boolean };
export type Banda = { col: number; fin: number; dudoso: boolean };
export type Linea = { unidad: 'ano' | 'mes'; desde: number; hasta: number; columnas: number; barras: Barra[]; bandas: Banda[]; marcas: { col: number; ano: number; mes: number | null }[]; hitos: (Hito & { col: number })[]; notas: Nota[] };

/** A paper that ran this many years or fewer is drawn by month: by year it would be two blocks. */
export const POCOS_ANOS = 8;
/** A full weekly year, or month: the height of the row, the same for every paper. */
const LLENO = { ano: 52, mes: 5 };

/**
 * One paper's timeline. `numeros` are the issue ids held ("1914-05-02"; a month "00" is
 * unknown and, by month, stands in January). Issues outside the known periods widen it.
 */
export function linea(numeros: string[], { epocas, hitos }: Titulo, hoy: number, generales: Hito[] = HITOS): Linea | null {
  if (numeros.length === 0) return null;
  const ano = (s: string) => Number(s.slice(0, 4));
  const anos = [...numeros.map(ano), ...epocas.flatMap((e) => [ano(e.desde), e.hasta ? ano(e.hasta) : hoy])];
  const desde = Math.min(...anos), hasta = Math.max(...anos);
  const unidad = hasta - desde + 1 <= POCOS_ANOS ? 'mes' : 'ano';
  const porAno = unidad === 'ano' ? 1 : 12;
  const col = (s: string, fin = false) => (ano(s) - desde) * porAno + (unidad === 'ano' ? 1 : Math.max(1, Number(s.slice(5, 7)) || (fin ? 12 : 1)));
  const cuenta = new Map<number, number>();
  for (const s of numeros) cuenta.set(col(s), (cuenta.get(col(s)) ?? 0) + 1);
  const grupos = tramos(cuenta.keys());
  const barras = [...cuenta].sort((a, b) => a[0] - b[0]).map(([c, n]) => {
    // Only the fullest bar of each run carries its number.
    const [a, b] = grupos.find(([x, y]) => c >= x && c <= y)!;
    const mejor = Math.max(...[...cuenta].filter(([k]) => k >= a && k <= b).map(([, v]) => v));
    const primero = [...cuenta].filter(([k, v]) => k >= a && k <= b && v === mejor).sort((x, y) => x[0] - y[0])[0][0];
    return { col: c, n, ano: desde + Math.floor((c - 1) / porAno), mes: unidad === 'mes' ? ((c - 1) % 12) + 1 : null, alto: Math.max(8, Math.round((100 * Math.min(n, LLENO[unidad])) / LLENO[unidad])), rotulo: c === primero };
  });
  // A mark every ten years (five on a short line), or every three months; none so near the end that its text runs out.
  const columnas = (hasta - desde + 1) * porAno;
  const paso = hasta - desde > 40 ? 10 : 5;
  const marcas = Array.from({ length: columnas }, (_, k) => ({ col: k + 1, ano: desde + Math.floor(k / porAno), mes: unidad === 'mes' ? (k % 12) + 1 : null }))
    .filter((m) => (m.mes ? m.mes % 3 === 1 : m.ano % paso === 0) && m.col <= columnas * 0.95);
  const dibujados = [...generales, ...hitos].filter((h) => h.ano >= desde && h.ano <= hasta).sort((a, b) => a.ano - b.ano);
  return {
    unidad, desde, hasta, columnas, barras,
    bandas: epocas.map((e) => ({ col: col(e.desde), fin: e.hasta ? col(e.hasta, true) : columnas, dudoso: e.dudoso === true })),
    marcas,
    // the marks of the paper itself: a mark of every line has none, it links to its page
    notas: [...epocas.flatMap((e) => (e.nota ? [e.nota] : [])), ...hitos.flatMap((h) => (h.nota ? [h.nota] : []))],
    hitos: dibujados.map((h) => ({ ...h, col: (h.ano - desde) * porAno + 1 })),
  };
}
