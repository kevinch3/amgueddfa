/**
 * Who runs each festival and who answers for each place today: the «Para saber más» block
 * (src/components/SaberMas.astro). Read from src/data/organizaciones.json; its rules are in
 * docs/reglas.md («Organisations»). Only institutions' own contacts, each with where it was read.
 */
import datos from '../data/organizaciones.json';

export interface Organizacion {
  id: string;
  nombre: string;
  direccion?: string;
  web?: string;
  facebook?: string;
  correo?: string;
  /** As it is dialled in Argentina ("0280 442-0139"), or with +54 9 for a mobile. */
  telefono?: string;
  /** Where the contact was read: the organisation's own page or programa, or its town's or province's. */
  fuente: string;
  /** Collections it organises, and places (src/data/lugares.json) it answers for. */
  colecciones?: string[];
  lugares?: string[];
}

/** The problems in a list of organisations; empty when it is valid. */
export function validar(orgs: Organizacion[], colecciones: readonly string[], lugares: readonly string[]): string[] {
  const errores: string[] = [];
  const ids = new Set<string>();
  for (const o of orgs) {
    if (!/^[a-z0-9-]+$/.test(o.id)) errores.push(`${o.id}: id inválido`);
    if (ids.has(o.id)) errores.push(`${o.id}: id repetido`);
    ids.add(o.id);
    if (!o.nombre?.trim()) errores.push(`${o.id}: falta nombre`);
    if (!o.fuente?.trim()) errores.push(`${o.id}: falta fuente`);
    if (!o.web && !o.facebook && !o.correo && !o.telefono) errores.push(`${o.id}: sin contacto`);
    if (o.web && !/^https?:\/\/\S+$/.test(o.web)) errores.push(`${o.id}: web inválida`);
    if (o.facebook && !/^https:\/\/www\.facebook\.com\/\S+$/.test(o.facebook)) errores.push(`${o.id}: facebook inválido`);
    if (o.correo && !/^[\w.-]+@[\w-]+(\.[\w-]+)+$/.test(o.correo)) errores.push(`${o.id}: correo inválido`);
    if (o.telefono && !/^\+54\d{10,11}$/.test(telHref(o.telefono).slice(4))) errores.push(`${o.id}: telefono inválido`);
    if (!o.colecciones?.length && !o.lugares?.length) errores.push(`${o.id}: no se usa`);
    for (const c of o.colecciones ?? []) if (!colecciones.includes(c)) errores.push(`${o.id}: colección desconocida (${c})`);
    for (const l of o.lugares ?? []) if (!lugares.includes(l)) errores.push(`${o.id}: lugar desconocido (${l})`);
  }
  return errores;
}

/** `tel:` address of a phone as written: "0280 442-0139" → tel:+542804420139. */
export function telHref(telefono: string): string {
  const n = telefono.replace(/\D/g, '');
  return `tel:+${telefono.trim().startsWith('+') ? n : `54${n.replace(/^0/, '')}`}`;
}

/** A page address as people read it: "https://www.gaiman.tur.ar/" → "gaiman.tur.ar". */
export function dominio(web: string): string {
  return new URL(web).hostname.replace(/^www\./, '');
}

/** The text of its page's link: the domain, with the name first when the page is one inside a bigger site. */
export function textoWeb(o: Pick<Organizacion, 'nombre' | 'web'>): string {
  const d = dominio(o.web!);
  return new URL(o.web!).pathname === '/' ? d : `${o.nombre} (${d})`;
}

/** The month the contacts were last checked ("2026-12"). */
export const REVISADO: string = datos.revisado;
export const ORGANIZACIONES = datos.organizaciones as Organizacion[];
export const deColeccion = (id: string): Organizacion[] => ORGANIZACIONES.filter((o) => o.colecciones?.includes(id));
export const deLugar = (slug: string): Organizacion[] => ORGANIZACIONES.filter((o) => o.lugares?.includes(slug));
