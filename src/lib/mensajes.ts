/**
 * Messages to the archive from people without an account: the box on /contacto/
 * and on each edition page. Private (admins only); an admin loads what a message
 * says as facts credited to its sender. Limits mirror the `mensajes` table.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { TEXT_MAX, TEXT_MIN, YEAR_MAX, YEAR_MIN, type Result } from './contrib';
import { liveQuery } from './live';
import { getClient } from './supabase';

export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 80;
export const CONTACTO_MAX = 200;
export const PAGINA_MAX = 300;

export interface MensajeInput {
  nombre?: unknown;
  contacto?: unknown;
  texto?: unknown;
  /** The edition the box sits on, when it is on an edition page. */
  coleccion?: unknown;
  year?: unknown;
  /** Path of the page it was sent from. */
  pagina?: unknown;
  lang?: unknown;
  /** The field people never see: a robot fills it. */
  web?: unknown;
}

export interface MensajeArgs {
  nombre: string;
  texto: string;
  contacto: string;
  pagina: string;
  lang: string;
  coleccion: string | null;
  year: number | null;
  web: string;
}

export type MensajeValidation = { ok: true; args: MensajeArgs } | { ok: false; key: string };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Check a message before sending it; `key` names the text that says what is wrong. */
export function validateMensaje(input: MensajeInput): MensajeValidation {
  const nombre = str(input.nombre);
  const texto = str(input.texto);
  const contacto = str(input.contacto);
  if (nombre.length < NOMBRE_MIN || nombre.length > NOMBRE_MAX) return { ok: false, key: 'mensaje.error.nombre' };
  if (texto.length < TEXT_MIN || texto.length > TEXT_MAX) return { ok: false, key: 'mensaje.error.texto' };
  if (contacto.length > CONTACTO_MAX) return { ok: false, key: 'mensaje.error.contacto' };
  const lang = str(input.lang);
  const y = typeof input.year === 'number' ? input.year : Number(str(input.year) || NaN);
  const coleccion = str(input.coleccion);
  const edition = coleccion !== '' && Number.isInteger(y) && y >= YEAR_MIN && y <= YEAR_MAX;
  return {
    ok: true,
    args: {
      nombre,
      texto,
      contacto,
      pagina: str(input.pagina).slice(0, PAGINA_MAX),
      lang: /^[a-z]{2}$/.test(lang) ? lang : 'es',
      coleccion: edition ? coleccion : null,
      year: edition ? y : null,
      web: str(input.web),
    },
  };
}

/** Send a message. No account needed. Never throws. */
export async function enviarMensaje(input: MensajeInput, client: SupabaseClient | null = getClient()): Promise<Result> {
  const v = validateMensaje(input);
  if (!v.ok) return v;
  const offline: Result = { ok: false, key: 'estado.sin_conexion' };
  if (!client) return offline;
  try {
    const { error } = await client.rpc('enviar_mensaje', v.args);
    if (!error) return { ok: true };
    const msg = String((error as { message?: string }).message ?? '');
    if (msg.includes('daily_limit')) return { ok: false, key: 'mensaje.error.limite' };
    if (msg === 'invalid') return { ok: false, key: 'mensaje.error.texto' };
    return offline;
  } catch {
    return offline;
  }
}

export interface Mensaje {
  id: string;
  created_at: string;
  nombre: string;
  contacto: string;
  texto: string;
  coleccion: string | null;
  year: number | null;
  pagina: string;
  lang: string;
  estado: 'nuevo' | 'hecho';
}

/** Admin: the latest messages, new ones first. */
export function listMensajes(client: SupabaseClient | null = getClient()) {
  return liveQuery<Mensaje[]>(
    (c) =>
      c
        .from('mensajes')
        .select('id, created_at, nombre, contacto, texto, coleccion, year, pagina, lang, estado')
        .order('estado', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200),
    [],
    8000,
    client,
  );
}

/** Admin: mark a message as dealt with (or new again). */
export async function marcarMensaje(id: string, hecho: boolean, client: SupabaseClient | null = getClient()): Promise<Result> {
  const offline: Result = { ok: false, key: 'estado.sin_conexion' };
  if (!client) return offline;
  try {
    const { data, error } = await client.from('mensajes').update({ estado: hecho ? 'hecho' : 'nuevo' }).eq('id', id).select('id');
    if (error || !data?.length) return offline;
    return { ok: true };
  } catch {
    return offline;
  }
}

/**
 * The page a message is about: the one it is written on, or, on /contacto/ reached from an
 * "Avisar de un error" link (an article of a press issue), the page that link names (?pagina=/…#a7).
 */
export function paginaDelMensaje(pathname: string, search: string): string {
  const from = new URLSearchParams(search).get('pagina') ?? '';
  return (paginaSegura(from) ?? pathname).slice(0, PAGINA_MAX);
}

/** A page path is only ever shown as a link when it is a path on this site. */
export function paginaSegura(pagina: string): string | null {
  return /^\/(?!\/)[^\s<>"'\\]*$/.test(pagina) ? pagina : null;
}
