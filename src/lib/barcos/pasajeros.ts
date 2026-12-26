/**
 * Who came on the Mimosa: src/data/barcos-pasajeros.json, its checks and its search
 * (docs/superpowers/specs/2026-12-25-mimosa-pasajeros-design.md).
 */
import datos from '../../data/barcos-pasajeros.json';
import type { Fuente } from './index';

/** The three lists compared, by the year each was published. */
export const LISTAS = ['1894', '1914', '1999'] as const;
/** `listas`: the lists that name the person. `foto`: their number in the 1890 photograph. `vivo`: where they lived in 1916. */
export interface Persona { nombre: string; edad?: number | string; rol?: string; listas: string[]; alias?: string; foto?: number; vivo?: string; vida?: string; fuentes?: Fuente[] }
export interface Familia { apellido: string; lugar: string; personas: Persona[]; nota?: string }
export interface Pasajeros { listas: Fuente[]; foto: { nombres: string[]; fuente: Fuente; nota?: { texto: string; fuentes: Fuente[] } }; vivos: Fuente; familias: Familia[]; esperaban: Persona[] }

export const PASAJEROS = datos as unknown as Pasajeros;

/** The problems in the data; empty when it is valid. */
export function validarPasajeros(d: Pasajeros): string[] {
  const e: string[] = [], fotos = new Set<number>();
  const buenas = (fs: Fuente[]) => fs.every((f) => f.texto?.trim() && /^(https:\/\/|\/prensa\/)/.test(f.url ?? ''));
  if (d.listas.length !== LISTAS.length || !buenas([...d.listas, d.vivos, d.foto.fuente])) e.push('listas: fuente inválida');
  const nota = d.foto.nota;
  if (nota && (!nota.texto?.trim() || !nota.fuentes?.length || !buenas(nota.fuentes))) e.push('foto: la nota va con su fuente');
  for (const p of [...d.familias.flatMap((f) => f.personas), ...d.esperaban]) {
    if (!p.nombre?.trim()) e.push('persona sin nombre');
    if (p.listas.some((l) => !(LISTAS as readonly string[]).includes(l))) e.push(`${p.nombre}: lista desconocida`);
    if (!p.listas.length && !p.vida) e.push(`${p.nombre}: ninguna lista lo nombra`);
    if (p.vida ? !p.fuentes?.length || !buenas(p.fuentes) : p.fuentes) e.push(`${p.nombre}: lo que se cuenta va con su fuente`);
    if (p.foto !== undefined) {
      if (fotos.has(p.foto) || !d.foto.nombres[p.foto - 1]) e.push(`${p.nombre}: número de foto inválido`);
      fotos.add(p.foto);
    }
  }
  for (const f of d.familias) if (!f.apellido || !f.lugar || !f.personas.length) e.push(`${f.apellido}: familia incompleta`);
  return e;
}

/** What to say of a person that some list leaves out; '' when the three agree. */
export function diferencia(p: Persona): string {
  const faltan = LISTAS.filter((l) => !p.listas.includes(l));
  if (!faltan.length || !p.listas.length) return '';
  return p.listas.length === 1 ? `Solo está en la lista de ${p.listas[0]}.` : `No está en la lista de ${faltan[0]}.`;
}
