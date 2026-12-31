/**
 * «Cartas de la colonia» (/prensa/cartas/): who wrote which letter, and which clipping prints it.
 * src/data/cartas.json only points: the text of a letter lives once, in its clipping. Whether a letter can
 * be read is worked out here on every build, so one «en preparación» turns into a link when its clipping
 * is added. A clipping is recognised by its page at the source, not by its day alone: a paper may print
 * two pieces about the colony on one day.
 */
import datosRaw from '../data/cartas.json';
import { numeros } from './catalog';
import { fechaCarta } from './fechas-prensa';
import { formatList, intlLocales, t } from './i18n';
import { url } from './paths';
import { legibles, sinMarcas, textoDe, type Articulo, type NumeroTexto } from './prensa';
import type { Item } from './types';
import { isPublic } from './visibilidad';

/** Where a letter was printed: its collection, the day of the issue, and its page at the source. */
export interface Recorte { coleccion: string; numero: string; fuente: string }
export interface CartaDato {
  id: string;
  /** Who signs it, when the group is not one person. */
  autor?: string[];
  /** The day it was written ("1883-06-00": day unknown); null when the paper does not say. */
  escrita: string | null;
  /** Its clippings, in reading order: one, or a part per issue. */
  recortes: Recorte[];
}
export interface PersonaDato {
  id: string;
  /** Absent for those who wrote once or twice («Otras personas, con una o dos cartas»). */
  nombre?: string;
  /** Wrote nearly every year: the page says which years are missing. */
  anual?: boolean;
  cartas: CartaDato[];
}
export interface CartasDatos {
  personas: PersonaDato[];
  /** A passage of one letter: its first and last words in each text of the clipping. */
  cita?: { carta: string; es: [string, string]; cy: [string, string] };
}

/** A part of a letter that can be read: the issue that holds it and its article (the first, in Spanish when there is one). */
export interface Parte { coleccion: string; numero: string; articulo: number; primero: boolean; textos: Articulo[] }
export interface Carta extends CartaDato {
  persona: PersonaDato;
  /** Its place among the letters of whoever wrote it. */
  n: number;
  total: number;
  /** The year it is filed under: written, or else published. */
  ano: number;
  /** One per clipping; null while that clipping is not in the press. */
  partes: (Parte | null)[];
}
export interface Persona extends PersonaDato { lista: Carta[] }

type Buscar = (coleccion: string) => { item: Item; texto: NumeroTexto | null }[];

/** The page at the source: issue, page and, when given, article. */
function pagina(fuente: string | null): string[] | null {
  return fuente?.match(/\/view\/(\d+)\/(\d+)(?:\/(\d+))?/)?.slice(1).filter(Boolean) ?? null;
}

/** Whether two addresses name the same printed piece; one without an article number names the whole page. */
export function mismaFuente(a: string | null, b: string | null): boolean {
  const [x, y] = [pagina(a), pagina(b)];
  return Boolean(x && y) && x![0] === y![0] && x![1] === y![1] && (!x![2] || !y![2] || x![2] === y![2]);
}

function parte(r: Recorte, buscar: Buscar): Parte | null {
  for (const { item, texto } of buscar(r.coleccion)) {
    if (item.numero!.slice(0, 10) !== r.numero || !isPublic(item)) continue;
    const todos = legibles(texto);
    const textos = todos.filter((a) => mismaFuente(a.fuente, r.fuente));
    if (textos.length) return { coleccion: r.coleccion, numero: item.numero!, articulo: textos[0].n, primero: todos[0] === textos[0], textos };
  }
  return null;
}

/** The day a letter is ordered by: written, or else first published. */
export const diaCarta = (c: CartaDato): string => c.escrita ?? c.recortes[0].numero;

/** The series, with what can be read today. Pure: `personas` feeds it the catalog. */
export function armar(datos: CartasDatos, buscar: Buscar): Persona[] {
  return datos.personas.map((p) => {
    // A group of people who wrote once is not a series: each letter counts within its own author's.
    const autor = (c: CartaDato) => c.autor?.join('|') ?? '';
    return {
      ...p,
      lista: p.cartas.map((c) => {
        const suyas = p.cartas.filter((x) => autor(x) === autor(c));
        return { ...c, persona: p, n: suyas.indexOf(c) + 1, total: suyas.length, ano: Number(diaCarta(c).slice(0, 4)), partes: c.recortes.map((r) => parte(r, buscar)) };
      }),
    };
  });
}

let cache: Persona[] | null = null;
/** Every person of the series with their letters, from the catalog. */
export function personas(): Persona[] {
  if (!cache) {
    const leidos = new Map<string, ReturnType<Buscar>>();
    cache = armar(datosRaw as unknown as CartasDatos, (col) => {
      if (!leidos.has(col)) leidos.set(col, numeros(col).map((item) => ({ item, texto: textoDe(col, item.numero!) })));
      return leidos.get(col)!;
    });
  }
  return cache;
}

export const leible = (c: Carta): boolean => c.partes.some(Boolean);

/** Someone who signed only with an asterisk: `* (1876)` in the data, told apart by the year. */
const anoAsterisco = (nombre: string): string | undefined => /^\* \((\d{4})\)$/.exec(nombre)?.[1];
/** A name as the page says it: an asterisk is told in words. */
export function nombreDe(nombre: string): string {
  const ano = anoAsterisco(nombre);
  return ano ? t('cartas.asterisco', { ano }) : nombre;
}

/** Who signs a letter, in the page's language ("M. D. Jones y D. Rees"). */
export const firma = (c: Carta): string => (c.autor ? formatList(c.autor.map(nombreDe)) : nombreDe(c.persona.nombre!));

/** "171 cartas, de 1865 a 1917.", and how many can be read while some cannot. */
export function cuentaCartas(cartas: Carta[]): string {
  const anos = cartas.map((c) => c.ano);
  const n = cartas.filter(leible).length;
  const cuenta = t('cartas.cuenta', { total: cartas.length, desde: Math.min(...anos), hasta: Math.max(...anos) });
  return n < cartas.length ? `${cuenta} ${t('cartas.cuenta_leer', { n })}` : cuenta;
}

/** One person's: "20 cartas"; "3 cartas · 2 para leer" and "2 cartas · En preparación" while some, or all, wait. */
export function cuentaPersona(cartas: Carta[]): string {
  const n = cartas.filter(leible).length;
  const cuenta = cartas.length === 1 ? t('cartas.una_carta') : t('cartas.n_cartas', { n: cartas.length });
  return n === cartas.length ? cuenta : `${cuenta} · ${n ? t('cartas.para_leer', { n }) : t('cartas.en_preparacion')}`;
}

/** "12 de mayo de 1877", or "Publicada el 18 de febrero de 1875" when the day it was written is unknown. */
export function cuando(c: CartaDato): string {
  return c.escrita ? fechaCarta(c.escrita, intlLocales()) : t('cartas.publicada', { fecha: fechaCarta(c.recortes[0].numero, intlLocales()) });
}

/** The address of a part: its issue, and the article when the issue opens with another one. */
export const enlaceParte = (p: Parte): string => `${url(`${p.coleccion}/${p.numero}/`)}${p.primero ? '' : `#a${p.articulo}`}`;

/** The years, between the first and the last with a letter of theirs in the paper, that have none. */
export function anosSinCarta(p: PersonaDato): number[] {
  const con = new Set(p.cartas.flatMap((c) => c.recortes.map((r) => Number(r.numero.slice(0, 4)))));
  const [a, b] = [Math.min(...con), Math.max(...con)];
  return Array.from({ length: b - a + 1 }, (_, k) => a + k).filter((y) => !con.has(y));
}

export interface Paso { tipo: 'carta' | 'parte'; carta: Carta; parte: Parte }
export interface EnSerie { carta: Carta; k: number; antes: Paso | null; despues: Paso | null }

/** The letters an issue prints, each with the readable step before and after it in its author's series. */
export function serieDe(lista: Persona[], coleccion: string, numero: string): EnSerie[] {
  return lista.flatMap((p) =>
    p.lista.flatMap((carta) => {
      const k = carta.partes.findIndex((x) => x?.coleccion === coleccion && x.numero === numero);
      if (k < 0) return [];
      const suyas = p.lista.filter((c) => firmaIgual(c, carta) && (c === carta || leible(c)));
      const at = suyas.indexOf(carta);
      const hermana = (x: Parte | null | undefined): Paso | null => (x ? { tipo: 'parte', carta, parte: x } : null);
      const otra = (c: Carta | undefined): Paso | null => (c ? { tipo: 'carta', carta: c, parte: c.partes.find(Boolean)! } : null);
      return [{
        carta,
        k,
        antes: hermana(carta.partes.slice(0, k).filter(Boolean).at(-1)) ?? otra(suyas[at - 1]),
        despues: hermana(carta.partes.slice(k + 1).find(Boolean)) ?? otra(suyas[at + 1]),
      }];
    }),
  );
}
const firmaIgual = (a: CartaDato, b: CartaDato) => (a.autor?.join('|') ?? '') === (b.autor?.join('|') ?? '');

/** "Cartas de W. Hugh Williams, carta 3 de 20", with the part when the paper printed it in several. */
export function rotuloSerie({ carta: c, k }: EnSerie): string {
  const ano = anoAsterisco(c.autor?.join() ?? c.persona.nombre!);
  const persona = ano ? firma(c).charAt(0).toLocaleLowerCase() + firma(c).slice(1) : firma(c);
  const serie = c.total === 1 ? t('cartas.serie_una', { persona })
    : ano ? t('cartas.serie_asterisco', { ano, n: c.n, total: c.total }) : t('cartas.serie', { persona, n: c.n, total: c.total });
  return c.partes.length > 1 ? t('cartas.serie_parte', { serie, n: k + 1, total: c.partes.length }) : serie;
}

export interface Cita { texto: string; lang: 'es' | 'cy'; traducida: boolean; parte: Parte }

/** The quoted passage, cut from its clipping (in Welsh as printed, else in Spanish); null while that letter cannot be read. */
export function citaDe(datos: Pick<CartasDatos, 'cita'>, lista: Persona[], lang: 'es' | 'cy'): Cita | null {
  const c = datos.cita && lista.flatMap((p) => p.lista).find((x) => x.id === datos.cita!.carta);
  if (!c) return null;
  const [desde, hasta] = datos.cita![lang];
  for (const p of c.partes) {
    for (const a of p?.textos ?? []) {
      if (a.lang !== lang) continue;
      const s = a.texto.map(sinMarcas).join(' ').replace(/\s+/g, ' ');
      const i = s.indexOf(desde);
      const j = i < 0 ? -1 : s.indexOf(hasta, i);
      if (j >= 0) return { texto: s.slice(i, j + hasta.length), lang, traducida: a.estado === 'traducido', parte: p! };
    }
  }
  return null;
}
export const cita = (lang: 'es' | 'cy'): Cita | null => citaDe(datosRaw as unknown as CartasDatos, personas(), lang);
