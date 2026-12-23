/**
 * The archive by year: every edition the archive knows something about, gathered into
 * the years of the album (/eisteddfod/) and of the year pages (/eisteddfod/<year>/).
 * Build time only: it reads the catalog, the videos and the last export.
 */
import approvedRaw from '../../data/approved/contributions.json';
import editionsRaw from '../../data/approved/editions.json';
import { editionCatalogState, editionCover, editionItems, editionState, festivals, thumbUrl, yearRange, type Cover } from './catalog';
import { FAMILIAS, PRINCIPALES, familiaDe } from './colecciones';
import { forEdition, type Contribution } from './contrib';
import { base, hay, hizo, type Hay, type Hizo } from './estado';
import { formatList, t } from './i18n';
import { url } from './paths';
import { editionFacts } from './seo';
import { CATEGORY_ORDER } from './site';
import type { EditionState, FestivalSlug } from './types';
import { mediaUrl, uploadMedia } from './uploads';
import { editionVideos } from './videos-data';
import { isPublic } from './visibilidad';

export interface EdicionAno {
  slug: FestivalSlug;
  year: number;
  /** What the filter calls it: the festival, or the group page of a small one («otros»). */
  grupo: string;
  hizo: Hizo;
  hay: Hay;
  /** Coverage without approved uploads, which the live overlay adds again. */
  catState: EditionState;
  /** What is there besides documents and videos (the live overlay falls back to it). */
  base: Hay;
  /** Coverage of the documents alone, as the open data gives it. */
  state: EditionState;
  /** Public documents and approved uploads that are not the programa. */
  papeles: number;
  /** Some programa page is public, complete or not. */
  programa: boolean;
  videos: number;
  fecha?: string;
  lugar?: string;
  imagen: Cover | null;
}

export interface Ano { year: number; ediciones: EdicionAno[] }

const APPROVED = approvedRaw as Contribution[];
const STATUS = new Map((editionsRaw as { coleccion: string; year: number; status: string }[]).map((e) => [`${e.coleccion}:${e.year}`, e.status]));
/** The large festivals first, in list order; the small ones after them. */
const ORDEN = [...PRINCIPALES, ...festivals().map((f) => f.slug).filter((s) => !PRINCIPALES.includes(s))];

/** The cover, else a thumbnail of the edition's first public document or approved upload. */
function imagenDe(slug: FestivalSlug, year: number, uploads: Contribution[]): Cover | null {
  const cover = editionCover(slug, year);
  if (cover) return cover;
  const doc = editionItems(slug, year)
    .filter((i) => thumbUrl(i))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.tipo) - CATEGORY_ORDER.indexOf(b.tipo) || a.title.localeCompare(b.title, 'es', { numeric: true }))[0];
  const thumb = doc ? thumbUrl(doc) : uploads.map((u) => uploadMedia(u)?.thumb).filter((p): p is string => Boolean(p)).map((p) => mediaUrl(import.meta.env.PUBLIC_SUPABASE_URL, p))[0] ?? null;
  return thumb ? { page: thumb, thumb } : null;
}

/** Everything the site says about one edition's state. `hoy` is an ISO day. */
export function fichaEdicion(slug: FestivalSlug, year: number, hoy = new Date().toISOString().slice(0, 10)): EdicionAno {
  const items = editionItems(slug, year);
  const docs = items.filter((i) => isPublic(i));
  const uploads = forEdition(APPROVED, slug, year, 'upload');
  const facts = editionFacts(APPROVED, slug, year, (STATUS.get(`${slug}:${year}`) ?? null) as 'held' | 'not_held' | 'unknown' | null);
  const datos = [...forEdition(APPROVED, slug, year, 'fact').filter((c) => c.payload?.field !== 'edicion_realizada'), ...forEdition(APPROVED, slug, year, 'memory')].length;
  const videos = editionVideos(slug, year).length;
  const state = editionState(slug, year);
  const esPrograma = (tipo: unknown) => tipo === 'programa';
  const reservados = items.length - docs.length;
  return {
    slug, year, grupo: familiaDe(slug) ?? slug, state, videos,
    catState: editionCatalogState(slug, year) === 'full' ? 'full' : docs.length + videos > 0 ? 'some' : 'none',
    hizo: hizo(facts.held === true ? 'held' : facts.held === false ? 'not_held' : 'unknown', facts.startDate, year, hoy),
    hay: hay({ state, publicos: docs.length + uploads.length, videos, reservados, datos }),
    base: base({ reservados, datos }),
    programa: docs.some((i) => esPrograma(i.tipo)) || uploads.some((u) => esPrograma(u.payload?.tipo)),
    papeles: docs.filter((i) => !esPrograma(i.tipo)).length + uploads.filter((u) => !esPrograma(u.payload?.tipo)).length,
    ...(facts.startDate ? { fecha: facts.startDate } : {}),
    ...(facts.venue ? { lugar: facts.venue } : {}),
    imagen: imagenDe(slug, year, uploads),
  };
}

/** Coverage as the timeline and the badge colour it: videos count, documents that cannot be shown do not. */
export function cobertura(e: Pick<EdicionAno, 'hay'>): EditionState {
  return e.hay === 'programa' ? 'full' : e.hay === 'material' ? 'some' : 'none';
}

/** The years with something known about some edition, oldest first. */
export function anos(): Ano[] {
  const byYear = new Map<number, EdicionAno[]>();
  for (const slug of ORDEN) {
    const [a, b] = yearRange(slug);
    for (let y = a; y <= b; y++) {
      const e = fichaEdicion(slug, y);
      if (e.hay === 'nada' && (e.hizo === 'sin_confirmar' || e.hizo === 'futura')) continue;
      byYear.set(y, [...(byYear.get(y) ?? []), e]);
    }
  }
  return [...byYear].map(([year, ediciones]) => ({ year, ediciones })).sort((x, y) => x.year - y.year);
}

/** A year has a page of its own when it gathers several editions; with one, the album opens that edition. */
export const paginaDeAno = (a: Ano): boolean => a.ediciones.length > 1;

/** The address of a year's page. It never had one outside /eisteddfod/, so the prefix is part of it. */
export const anoUrl = (year: number): string => url(`eisteddfod/${year}/`);

/** What the filter can choose, in order. */
export function grupos(list: Ano[]): string[] {
  const used = new Set(list.flatMap((a) => a.ediciones.map((e) => e.grupo)));
  return [...PRINCIPALES, ...FAMILIAS].filter((g) => used.has(g));
}

export interface Vista { href: string; texto: string; imagen: string | null; noSeHizo: boolean }

/** A year on the album, for all festivals ('') or one choice of the filter; null when it has nothing of it. */
export function vista(a: Ano, grupo = ''): Vista | null {
  const mine = a.ediciones.filter((e) => !grupo || e.grupo === grupo);
  if (!mine.length) return null;
  const held = mine.filter((e) => e.hizo !== 'no');
  return {
    href: mine.length > 1 ? anoUrl(a.year) : url(`${mine[0].slug}/${a.year}/`),
    texto: held.length ? formatList(held.map((e) => t(`festivales_corto.${e.slug}`))) : t('album.no_se_hizo'),
    imagen: mine.find((e) => e.imagen)?.imagen?.thumb ?? null,
    noSeHizo: held.length === 0,
  };
}

export type Fila = { tipo: 'ano'; ano: Ano } | { tipo: 'vacio'; from: number; to: number };
export interface Epoca { from: number; to: number; tarjetas: boolean; filas: Fila[] }

/** Decades, newest first, with the runs of years nobody knows about; cards when more than half of a decade's years have an image. */
export function epocas(list: Ano[]): Epoca[] {
  if (!list.length) return [];
  const byYear = new Map(list.map((a) => [a.year, a]));
  const years = list.map((a) => a.year);
  const [first, last] = [Math.min(...years), Math.max(...years)];
  const out: Epoca[] = [];
  let gap: { tipo: 'vacio'; from: number; to: number } | null = null;
  for (let y = last; y >= first; y--) {
    const a = byYear.get(y);
    if (!a) {
      // A run of empty years stays one line, in the decade where it starts (counting back).
      if (gap) gap.from = y;
      else out.at(-1)!.filas.push((gap = { tipo: 'vacio', from: y, to: y }));
      continue;
    }
    gap = null;
    const from = y - (y % 10);
    if (out.at(-1)?.from !== from) out.push({ from, to: from + 9, tarjetas: false, filas: [] });
    out.at(-1)!.filas.push({ tipo: 'ano', ano: a });
  }
  for (const e of out) {
    const own = e.filas.flatMap((f) => (f.tipo === 'ano' ? [f.ano] : []));
    e.tarjetas = own.filter((a) => vista(a)!.imagen).length * 2 > own.length;
  }
  return out;
}

/** «Tenemos el programa completo, 10 documentos y 102 videos.», or why there is nothing to see. */
export function queHay(e: EdicionAno): string {
  const parts = [
    ...(e.programa || e.hay === 'programa' ? [t(e.hay === 'programa' ? 'album.programa_completo' : 'album.parte_programa')] : []),
    ...(e.papeles ? [e.papeles === 1 ? t('comun.un_documento') : t('comun.n_documentos', { n: e.papeles })] : []),
    ...(e.videos ? [e.videos === 1 ? t('album.un_video') : t('album.n_videos', { n: e.videos })] : []),
  ];
  return parts.length ? t('album.tenemos', { lista: formatList(parts) }) : `${t(`estados.${e.hay}`)}.`;
}
