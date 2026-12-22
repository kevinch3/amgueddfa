/**
 * The museum's collections and the site-wide list of record types, read from
 * src/data/colecciones.json (docs/reglas.md, rule 1). A collection exists only as
 * an entry there: pages, addresses, contribution forms and the catalog builder
 * all read the list. Nothing here imports the rest of the site.
 */
import raw from '../data/colecciones.json';

export type Visibilidad = 'publico' | 'solo_ficha' | 'privado';
/** How a collection is browsed: by edition (year pages) or by dated issue (the press). */
export type Forma = 'ediciones' | 'numeros';

export interface Coleccion {
  id: string;
  /** Address segment its pages live under (/eisteddfod/…). */
  grupo: string;
  forma: Forma;
  /** A small festival shown inside a group page (/eisteddfod/<familia>/<id>/), e.g. «Otros eisteddfodau». */
  familia?: string;
  /** Folder of the private archive its files are scanned from. */
  carpeta: string;
  /** Where it took place or was published: ISO 3166 country code and, when it has one, the region's name. */
  pais: string;
  region?: string;
  /** Languages its documents are written in, the main one first (the `lang` of its text). */
  idiomas: string[];
  /** Earliest year it can have material from (the contribution forms); YEAR_MIN when absent. */
  desde?: number;
  /** Record types it uses: a subset of TIPOS. */
  tipos: string[];
  /** Winners lists are published (#29: not the children's festivals). */
  ganadores_publicos: boolean;
  /** Video transcripts are published and can be corrected (#29). */
  texto_de_videos: boolean;
  /** Rights of its records that state none, and have no source statement (lib/derechos.ts). */
  derechos_por_defecto: { licencia: string; titular: string } | null;
  visibilidad_por_defecto: Visibilidad;
  /** When the maintainer opened it to the public (required when the default is publico). */
  abierta?: string;
  /** The licence its transcriptions go out under when its source asks for another than the site's (a share-alike scan). */
  licencia_transcripcion?: string;
  /** A press collection of clippings from many papers («Recortes»): each entry names its paper (numero.json `titulo`). */
  cabecera_por_numero?: boolean;
  /** Its text went through the correction pass (scripts/prensa/corregir.py): the issue page says so. */
  texto_corregido?: boolean;
  /** Its entries may lack a day or a month, written 00 ("2016-08-00", "2011-00-00"). */
  fecha_parcial?: boolean;
}

/**
 * A group page that gathers collections under one address (/eisteddfod/<id>/<member>/):
 * `grupo` for a kind of festival («Otros eisteddfodau»), `pais` for the festivals of one
 * country outside Patagonia, listed together on «Eisteddfodau en el mundo».
 */
export interface Familia {
  id: string;
  clase: 'grupo' | 'pais';
  /** ISO 3166 code, for a country. */
  pais?: string;
}

const data = raw as { tipos: string[]; grupos: string[]; formas: Forma[]; familias: Familia[]; colecciones: Coleccion[] };

/** Every record type the site knows, in display order (translations: categorias.<tipo>). */
export const TIPOS: readonly string[] = data.tipos;
export const GRUPOS: readonly string[] = data.grupos;
export const FORMAS: readonly Forma[] = data.formas;
export const VISIBILIDADES: readonly Visibilidad[] = ['publico', 'solo_ficha', 'privado'];
export const COLECCIONES: readonly Coleccion[] = data.colecciones;

const BY_ID = new Map(COLECCIONES.map((c) => [c.id, c]));

export function coleccion(id: string): Coleccion | undefined {
  return BY_ID.get(id);
}

export function isColeccion(id: unknown): id is string {
  return typeof id === 'string' && BY_ID.has(id);
}

/** Ids of the collections in one group, in list order. */
export function idsDe(grupo: string): string[] {
  return COLECCIONES.filter((c) => c.grupo === grupo).map((c) => c.id);
}

/** The Eisteddfod archive's festivals. */
export const FESTIVAL_IDS: readonly string[] = idsDe('eisteddfod');
/** Festivals whose winners lists are published. */
export const PUBLIC_WINNERS: readonly string[] = COLECCIONES.filter((c) => c.ganadores_publicos).map((c) => c.id);
/** Festivals whose video transcripts are published and can be corrected. */
export const VIDEO_TEXT_FESTIVALS: readonly string[] = COLECCIONES.filter((c) => c.texto_de_videos).map((c) => c.id);

/** Group pages that gather small festivals (each member keeps its own years, facts and database id). */
export const FAMILIA_LIST: readonly Familia[] = data.familias;
export const FAMILIAS: readonly string[] = FAMILIA_LIST.map((f) => f.id);

export function familia(id: string): Familia | undefined {
  return FAMILIA_LIST.find((f) => f.id === id);
}

/** Country pages that have at least one festival, in list order («Eisteddfodau en el mundo»). */
export function paises(familias: readonly Familia[] = FAMILIA_LIST, list: readonly Coleccion[] = COLECCIONES): Familia[] {
  return familias.filter((f) => f.clase === 'pais' && list.some((c) => c.familia === f.id));
}

/** The group page a collection is shown in, or null for a festival with its own page. */
export function familiaDe(id: string): string | null {
  return BY_ID.get(id)?.familia ?? null;
}

/** Members of a group page, in list order. */
export function miembros(familia: string): string[] {
  return COLECCIONES.filter((c) => c.familia === familia).map((c) => c.id);
}

/** The Eisteddfod festivals that have a page of their own, in list order (the home grid, the menu). */
export const PRINCIPALES: readonly string[] = FESTIVAL_IDS.filter((id) => !familiaDe(id));

/** The document types of the Eisteddfod archive (every festival uses them), in display order: what the forms offer. */
export const DOC_TIPOS: readonly string[] = TIPOS.filter(
  (tp) => tp !== 'video' && FESTIVAL_IDS.length > 0 && FESTIVAL_IDS.every((id) => BY_ID.get(id)!.tipos.includes(tp)),
);

/** Earliest year any record or contribution may carry (the database checks the same). */
export const YEAR_MIN = 1850;
/** Latest year a contribution may carry: next year's edition is announced before it happens. */
export function yearMax(now: Date = new Date()): number {
  return now.getFullYear() + 1;
}
/** Earliest year of one collection (the Patagonian festivals start with the colony, 1865). */
export function desdeDe(id: string): number {
  return BY_ID.get(id)?.desde ?? YEAR_MIN;
}
