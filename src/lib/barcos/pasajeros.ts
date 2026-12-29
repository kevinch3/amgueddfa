/**
 * Who came on the Mimosa: src/data/barcos-pasajeros.json, its checks and its search
 * (docs/superpowers/specs/2026-12-25-mimosa-pasajeros-design.md).
 */
import datos from '../../data/barcos-pasajeros.json';
import { fuenteValida, type Fuente, type Referencia } from './index';

/** The three lists compared, by the year each was published. */
export const LISTAS = ['1894', '1914', '1999'] as const;
/**
 * A birth or a death on the way or in the first months. `fecha`: `1865-06-09`, or `1865-08` or `1865` when no source
 * gives the day; `aprox` when the source counts from another day («eight days after they arrived»). `lugar`: a key of
 * `eventos`, left out when no source says where. `causa` and `entierro` (deaths) and `nota` are whole sentences.
 */
export interface Suceso { fecha: string; aprox?: boolean; lugar?: string; causa?: string; entierro?: string; nota?: string; fuentes: Referencia[] }
/**
 * `listas`: the lists that name the person. `foto`: their number in the 1890 photograph. `vivo`: where they lived in 1916.
 * `trabajaba_el_pasaje`: signed on the crew to pay for the crossing.
 */
export interface Persona { nombre: string; edad?: number | string; rol?: string; listas: string[]; alias?: string; foto?: number; vivo?: string; vida?: string; fuentes?: Referencia[]; nacio?: Suceso; murio?: Suceso; trabajaba_el_pasaje?: boolean }
export interface Familia { apellido: string; lugar: string; personas: Persona[]; nota?: string }
/** The words for each place of a birth or a death: for one person, and for several. `pasaje`: the sentence for one who worked the passage. */
export type Etiquetas = Record<string, [string, string]>;
export interface Pasajeros { listas: Fuente[]; foto: { nombres: string[]; fuente: Fuente; nota?: { texto: string; fuentes: Fuente[] } }; vivos: Fuente; pasaje: string; eventos: { nacio: Etiquetas; murio: Etiquetas }; familias: Familia[]; esperaban: Persona[] }

export const PASAJEROS = datos as unknown as Pasajeros;
/** A death in port before the ship sailed: that person is named in a list but did not cross. */
export const ANTES = 'antes';
/** The label of a birth or a death whose place no source gives. */
export const SIN_LUGAR = 'sin_lugar';
const SUCESOS = ['nacio', 'murio'] as const;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FECHA = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/;
/** A date the page can read, of a day that exists, within the crossing and the first years (1865 to 1867). */
export function fechaValida(fecha: string): boolean {
  const [, a, m, dia] = FECHA.exec(fecha ?? '') ?? [];
  if (!a || Number(a) < 1865 || Number(a) > 1867) return false;
  return !dia || new Date(Date.UTC(Number(a), Number(m) - 1, Number(dia))).getUTCDate() === Number(dia);
}

/** The problems in the data; empty when it is valid. */
export function validarPasajeros(d: Pasajeros): string[] {
  const e: string[] = [], fotos = new Set<number>();
  const buenas = (fs: Referencia[]) => fs.every((f) => fuenteValida(f, /^(https:\/\/|\/prensa\/)/));
  if (d.listas.length !== LISTAS.length || !buenas([...d.listas, d.vivos, d.foto.fuente])) e.push('listas: fuente inválida');
  const nota = d.foto.nota;
  if (nota && (!nota.texto?.trim() || !nota.fuentes?.length || !buenas(nota.fuentes))) e.push('foto: la nota va con su fuente');
  for (const s of SUCESOS) for (const [k, par] of Object.entries(d.eventos?.[s] ?? {})) if (par?.length !== 2 || par.some((x) => !x?.trim())) e.push(`eventos, ${s}, ${k}: faltan las palabras para uno y para varios`);
  for (const p of [...d.familias.flatMap((f) => f.personas), ...d.esperaban]) {
    if (!p.nombre?.trim()) e.push('persona sin nombre');
    if (p.listas.some((l) => !(LISTAS as readonly string[]).includes(l))) e.push(`${p.nombre}: lista desconocida`);
    if (!p.listas.length && !p.vida && !p.nacio) e.push(`${p.nombre}: ninguna lista lo nombra`);
    if (p.vida ? !p.fuentes?.length || !buenas(p.fuentes) : p.fuentes) e.push(`${p.nombre}: lo que se cuenta va con su fuente`);
    if (p.trabajaba_el_pasaje && !p.fuentes?.length) e.push(`${p.nombre}: que trabajaba el pasaje va con su fuente`);
    if (p.trabajaba_el_pasaje && !d.pasaje?.trim()) e.push(`${p.nombre}: falta la frase de los que trabajaban el pasaje`);
    for (const s of SUCESOS) {
      const x = p[s];
      if (!x) continue;
      if (!fechaValida(x.fecha)) e.push(`${p.nombre}, ${s}: fecha inválida`);
      if (!d.eventos?.[s]?.[x.lugar ?? SIN_LUGAR]) e.push(`${p.nombre}, ${s}: lugar desconocido`);
      if (!x.fuentes?.length || !buenas(x.fuentes)) e.push(`${p.nombre}, ${s}: va con su fuente`);
    }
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

/** A date in words: «9 de junio de 1865», «agosto de 1865», «1865». `sinAnio` leaves that year out. */
export function fechaEs(fecha: string, sinAnio?: number): string {
  const [, a, m, dia] = FECHA.exec(fecha) ?? [];
  if (!a) return fecha;
  const anio = Number(a) === sinAnio && m ? '' : a;
  return [dia && String(Number(dia)), m && MESES[Number(m) - 1], anio].filter(Boolean).join(' de ');
}
/** The same with its preposition, to end a sentence: «el 9 de junio de 1865», «en agosto de 1865», «hacia el 4 de agosto de 1865». */
export function cuando(s: Pick<Suceso, 'fecha' | 'aprox'>): string {
  const dia = s.fecha.length > 7;
  return `${s.aprox ? 'hacia' : dia ? 'el' : 'en'}${s.aprox && dia ? ' el' : ''} ${fechaEs(s.fecha)}`;
}
/** What is known of a birth or a death, as sentences: where and when, then the cause, the burial and the note. */
export function contar(tipo: (typeof SUCESOS)[number], s: Suceso, eventos: Pasajeros['eventos']): string {
  // «Murió en Liverpool antes de la partida, en 1865»: a bare year after such a place reads as part of it without the comma
  return [`${eventos[tipo][s.lugar ?? SIN_LUGAR][0]}${s.lugar === ANTES && s.fecha.length === 4 ? ',' : ''} ${cuando(s)}.`, s.causa, s.entierro, s.nota].filter(Boolean).join(' ');
}

const todas = (d: Pasajeros) => d.familias.flatMap((f) => f.personas.map((p) => ({ p, f })));
/** The people of the list who boarded in Liverpool: not those born on the way, nor one who died before she sailed. */
export const embarcaron = (d: Pasajeros) => todas(d).filter(({ p }) => !p.nacio && p.murio?.lugar !== ANTES);
/**
 * The figures the Barcos page writes: names in our list, names in the 1894 list (with those who waited on the coast, also apart),
 * people born on the way or on arrival, those who boarded, and how many of them were under 13 or have no known age.
 */
export function cuentas(d: Pasajeros) {
  const a = embarcaron(d).map(({ p }) => p);
  return {
    nombres: todas(d).length,
    lista_1894: [...todas(d).map(({ p }) => p), ...d.esperaban].filter((p) => p.listas.includes('1894')).length,
    esperaban: d.esperaban.filter((p) => p.listas.includes('1894')).length,
    nacidos: todas(d).filter(({ p }) => p.nacio).length,
    embarcaron: a.length,
    menores: a.filter((p) => (typeof p.edad === 'number' ? p.edad < 13 : p.edad === 'bebé')).length,
    sin_edad: a.filter((p) => p.edad === undefined || p.edad === null).length,
  };
}
/** Where those who boarded had gathered, the places with most people first. «Aberaman, Aberdare» counts for Aberdare. */
export function origenes(d: Pasajeros, cuantos = 6): [string, number][] {
  const n = new Map<string, number>();
  for (const { f } of embarcaron(d)) { const k = f.lugar.split(',').pop()!.trim(); n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).slice(0, cuantos);
}
/**
 * The births and deaths of the crossing and the first months, by kind and place in the order of `eventos`, each group
 * by date: its label (for one or for several), who, and their sources.
 */
export function sucesos(d: Pasajeros, sinAnio?: number): { tipo: (typeof SUCESOS)[number]; lugar: string; etiqueta: string; quienes: string[]; fuentes: Referencia[] }[] {
  return SUCESOS.flatMap((tipo) => Object.entries(d.eventos[tipo]).map(([lugar, [uno, varios]]) => {
    // a date without its day comes after the days of that month
    const orden = (p: Persona) => p[tipo]!.fecha.padEnd(10, '~'), comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    const g = todas(d).filter(({ p }) => p[tipo] && (p[tipo]!.lugar ?? SIN_LUGAR) === lugar).sort((a, b) => comparar(orden(a.p), orden(b.p)));
    const fecha = (s: Suceso) => `${s.aprox ? (s.fecha.length > 7 ? 'hacia el ' : 'hacia ') : ''}${fechaEs(s.fecha, sinAnio)}`;
    return { tipo, lugar, etiqueta: g.length === 1 ? uno : varios, quienes: g.map(({ p, f }) => `${p.nombre}, de ${f.lugar} (${fecha(p[tipo]!)})`), fuentes: g.flatMap(({ p }) => p[tipo]!.fuentes) };
  })).filter((g) => g.quienes.length);
}
