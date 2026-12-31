/** The known pictures of each ship, where the originals are, and what to read about it (src/data/barcos-archivo.json). */
import datos from '../../data/barcos-archivo.json';

/** `derechos`: «libre» (public domain or an open licence: it may show a `miniatura`) or «consultar» (its details and the link only). */
export interface Imagen { id: string; que: string; quien: string; fecha: string; donde: string; numero?: string; url: string; derechos: 'libre' | 'consultar'; credito?: string; miniatura?: string; ancho?: number; alto?: number; nota?: string }
export const TIPOS = { libro: 'Libros', diario: 'Diarios y cartas', articulo: 'Artículos', web: 'En internet', video: 'Videos' } as const;
export type Tipo = keyof typeof TIPOS;
export interface Lectura { tipo: Tipo; texto: string; sobre: string; url?: string; nota?: string }
export interface Archivo { imagenes: Imagen[]; ojo?: string; leer: Lectura[] }
export type Archivos = Record<string, Archivo>;
export const ARCHIVOS = datos as unknown as Archivos;
/** Its place in the page of a ship: beside the chapters, because most ships have no page and show it on their card. */
export const CAPITULO_ARCHIVO = { id: 'imagenes', titulo: 'Imágenes y lecturas', corto: 'Imágenes' } as const;
export const VACIO: Archivo = { imagenes: [], leer: [] };

/** The readings by kind, in the order of `TIPOS`, without the kinds that have none. */
export const porTipo = (leer: Lectura[]): [string, Lectura[]][] =>
  (Object.keys(TIPOS) as Tipo[]).map((t): [string, Lectura[]] => [TIPOS[t], leer.filter((l) => l.tipo === t)]).filter(([, ls]) => ls.length > 0);

const WEB = /^(https?:\/\/|\/prensa\/)/, lleno = (x: unknown) => typeof x === 'string' && !!x.trim();
/** What is wrong in the data. A picture shows a thumbnail only when it is free, and then it says whose it is. */
export function validarArchivos(d: Archivos, barcos: string[]): string[] {
  const mal: string[] = [], ids = new Set<string>();
  for (const id of barcos) if (!d[id]) mal.push(`${id}: falta en el archivo de imágenes y lecturas`);
  for (const [barco, a] of Object.entries(d)) {
    if (!barcos.includes(barco)) mal.push(`${barco}: no es un barco`);
    for (const i of a.imagenes) {
      const en = `${barco}, imagen «${i.id}»`;
      if (!/^[a-z0-9-]+$/.test(i.id ?? '') || ids.has(i.id)) mal.push(`${en}: el id falta o está repetido`);
      ids.add(i.id);
      for (const k of ['que', 'quien', 'fecha', 'donde'] as const) if (!lleno(i[k])) mal.push(`${en}: falta «${k}»`);
      if (!WEB.test(i.url ?? '')) mal.push(`${en}: falta el enlace al original`);
      if (!['libre', 'consultar'].includes(i.derechos)) mal.push(`${en}: derechos «${i.derechos}»`);
      if (i.miniatura && i.derechos !== 'libre') mal.push(`${en}: muestra una miniatura y no es libre`);
      if (i.miniatura && !(lleno(i.credito) && i.ancho && i.alto)) mal.push(`${en}: a la miniatura le falta el crédito o la medida`);
    }
    for (const l of a.leer) {
      if (!lleno(l.texto) || !lleno(l.sobre)) mal.push(`${barco}: una lectura sin texto o sin «sobre»`);
      if (!(l.tipo in TIPOS)) mal.push(`${barco}, «${l.texto}»: tipo «${l.tipo}»`);
      if (l.url !== undefined && !WEB.test(l.url)) mal.push(`${barco}, «${l.texto}»: enlace «${l.url}»`);
    }
  }
  return mal;
}
