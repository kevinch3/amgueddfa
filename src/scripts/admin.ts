import {
  ADMIN_MAX_FACTS,
  adminAddFacts,
  approve,
  approveAll,
  approveUpload,
  approveVideoText,
  creditOptions,
  enterSubmits,
  gapChoice,
  gapOverride,
  groupQueue,
  groupState,
  loadApprovedUploads,
  loadApprovedVideoText,
  loadQueue,
  loadReleased,
  makeAdmin,
  adminMe,
  demoteAdmin,
  setActive,
  MAX_REASON,
  userActions,
  type UserRow,
  orFallback,
  reanchor,
  recordApprovedUpload,
  reject,
  rejectAll,
  reportAction,
  releaseItem,
  restrictedPreview,
  reviewFlags,
  saidLine,
  searchUsers,
  signedUrl,
  textOnly,
  withdrawContribution,
  type ApprovedLike,
  type GapChoice,
  type GapCtx,
  type BulkResult,
  type Pending,
  type Result,
  type ReviewFlags,
} from '../lib/admin';
import { currentProfile, salirSiDesactivada } from '../lib/auth';
import { errorText, type Kind, type Vars } from '../lib/contrib';
import { changeHeadText, isCambio, keptCambios, unreadable, videoCardRows, type VideoCardRow } from '../lib/admin-video-card';
import { lineIdioma } from '../lib/transcript-draft';
import {
  avisoTexto, bloqueada, canAddNew, cardNotes, groupByVideo, reanchorOptions, reanchorPreview, retirarTodaLabel, sinAnclarList,
  type ApprovedVideoText, type CardNote, type Eleccion, type SinAnclarItem, type VideoGroup,
} from '../lib/admin-videos';
import { fecha, fechaHora, relativa } from '../lib/dates';
import type { FestivalSlug } from '../lib/types';
import { desdeDe } from '../lib/colecciones';
import { renderStats } from './admin-stats';
import { mountFactEditor } from './fact-editor';
import { t } from '../lib/i18n';
import { url } from '../lib/paths';
import { asTranscript, fmtTime, type Transcript } from '../lib/video-transcript';
import type { Cambio } from '../lib/video-corrections';
import type { DiffPart } from '../lib/word-diff';
import { listMensajes, marcarMensaje, paginaSegura, type Mensaje } from '../lib/mensajes';
import { getClient } from '../lib/supabase';
import { videoThumb, videoUrl } from '../lib/videos';
import { el, gate, loginHref } from './ui';

type Restricted = { id: string; title: string; coleccion: string; year: number | null; tipo: string; thumb: string | null; page_paths: string[] };
type Data = { catalog: string[]; approved: ApprovedLike[]; restricted: Restricted[]; titles: Record<string, string> };

const $ = (id: string) => document.getElementById(id) as HTMLElement;

function readData(): Data {
  try {
    return JSON.parse($('admin-data').textContent ?? '{}') as Data;
  } catch {
    return { catalog: [], approved: [], restricted: [], titles: {} };
  }
}

const data = readData();
const gap: GapCtx = { catalog: new Set(data.catalog), approved: [...data.approved] };
/** Gap choices of the upload cards on screen, kept in sync with their checkboxes. */
let choices: { g: GapChoice; box: HTMLInputElement }[] = [];

function syncBoxes(): void {
  for (const { g, box } of choices) box.checked = g.checked;
}

function show(msg: HTMLElement, text: string): void {
  msg.textContent = text;
  msg.hidden = !text;
}

async function run(btns: HTMLButtonElement[], msg: HTMLElement, fn: () => Promise<Result>): Promise<boolean> {
  btns.forEach((b) => (b.disabled = true));
  show(msg, t('admin.procesando'));
  let r: Result;
  try {
    r = await salirSiDesactivada(await fn()); // a deactivated admin is signed out on their next action
  } catch {
    r = { ok: false, key: 'estado.sin_conexion' };
  }
  btns.forEach((b) => (b.disabled = false));
  show(msg, r.ok ? '' : t(r.key));
  return r.ok;
}

/** "14 nov 2026, 10:32 (hace 2 horas)" in the admin's timezone; the relative part only within a week. */
function fmtDate(iso: string): string {
  const abs = fechaHora(iso);
  const rel = relativa(iso);
  return rel && rel !== fecha(iso) ? `${abs} (${rel})` : abs;
}

/** What the admin may edit in "Editar y aprobar": the payload without internal keys. */
function editable(c: Pending): Record<string, unknown> {
  const { storage_path: _s, media: _m, ...rest } = c.payload ?? {};
  return rest;
}

async function preview(c: Pending, box: HTMLElement): Promise<void> {
  const path = String(c.payload?.storage_path ?? '');
  const signed = await signedUrl(path);
  if (!signed) {
    box.append(el('p', { class: 'muted small' }, t('admin.sin_vista')));
    return;
  }
  if (/\.(jpe?g|png|webp)$/i.test(path)) {
    const a = el('a', { href: signed, 'data-lb': `admin-${c.id}`, 'aria-label': t('item.ampliar_imagen') });
    a.append(el('img', { src: signed, alt: t('admin.vista_previa'), loading: 'lazy' }));
    box.append(a);
  }
  const p = el('p');
  p.append(el('a', { href: signed, target: '_blank', rel: 'noopener noreferrer' }, t('admin.abrir_original')));
  box.append(p);
}

/** A report or note in words: the video, the problem, the private explanation and what approval does. */
function readable(c: Pending): HTMLElement {
  const box = el('div', { class: 'admin-informe' });
  const p = c.payload ?? {};
  if (c.type === 'note') {
    box.append(el('blockquote', {}, String(p.text ?? '')));
    return box;
  }
  const v = p.video as { id?: string; title?: string; channel?: string } | undefined;
  if (p.objetivo === 'video' && v?.id) {
    const a = el('a', { href: videoUrl(v.id), target: '_blank', rel: 'noopener noreferrer', class: 'admin-video' });
    a.append(el('img', { src: videoThumb(v.id), alt: '', loading: 'lazy', width: '160', height: '90' }), el('span', {}, `${v.title ?? v.id}${v.channel ? ` · ${v.channel}` : ''}`));
    box.append(a);
  }
  box.append(el('p', {}, t('admin.informe.problema', { problema: t(`informar.${p.problema}`) })));
  box.append(el('h3', { class: 'small' }, t('admin.informe.explicacion')), el('blockquote', {}, String(p.texto ?? '')));
  const what = el('p');
  what.append(el('strong', {}, t('admin.informe.que_pasa', { accion: reportAction(c).texto })));
  box.append(what);
  return box;
}

/** The stand-in for a card (or a row of one) that could not be drawn, e.g. from a crafted row: an error line naming it,
 * so the rest of the list still draws. */
function brokenItem(cls: string, id: string, e: unknown): HTMLLIElement {
  console.error(e);
  const li = el('li', { class: cls });
  li.append(el('p', { class: 'contrib-msg', role: 'alert' }, t('admin.error.tarjeta', { id })));
  return li;
}

/** "Cambios ilegibles…: n" under a contribution some of whose changes cannot be read (they are left out). */
function unreadableNote(cambios: unknown[]): HTMLElement | null {
  const n = unreadable(cambios);
  return n ? el('p', { class: 'muted small', role: 'note' }, t('admin.video.ilegibles', { n })) : null;
}

/** The published transcript of a video (checked against the server, so a fresh export shows), or null when the file
 * cannot be read. */
async function publishedTranscript(id: string): Promise<Transcript | null> {
  try {
    const r = await fetch(url(`transcripciones-video/${id}.json`), { cache: 'no-cache' });
    return r.ok ? asTranscript(await r.json()) : null;
  } catch {
    return null;
  }
}

/** The published transcript lines of a video, or null when the file cannot be read. */
/** "1:15 Corregir · Idioma: galés → castellano", the time linked to that moment on YouTube. */
function changeHead(r: VideoCardRow, into: HTMLElement): void {
  into.append(el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer' }, fmtTime(r.t)), ` ${changeHeadText(r)}`);
}

/** A change's words, struck and inserted (a language change: the line itself). All as text. */
function changeWords(r: VideoCardRow): HTMLElement {
  if (r.kind === 'idioma') return el('p', { class: 'small' }, r.antes);
  return diffWords(r.diff);
}

/** Words kept, struck and inserted, as text. */
function diffWords(diff: DiffPart[]): HTMLElement {
  const d = el('p', { class: 'small' });
  for (const part of diff) {
    d.append(part.op === 'same' ? document.createTextNode(`${part.text} `) : el(part.op === 'del' ? 'del' : 'ins', {}, part.text), ' ');
  }
  return d;
}

/** A video_text contribution: the video, then one ticked row per change (time, kind, before to after). Everything user
 * written goes in as text. `onChange` runs after every tick; `kept()` is what approval sends. */
function videoChanges(c: Pending, onChange: () => void): { box: HTMLElement; kept: () => Cambio[] } {
  const p = c.payload ?? {};
  const v = (p.video ?? {}) as { id?: string; title?: string };
  const id = String(v.id ?? '');
  // A crafted row may hold changes that are not changes (null, a number for texto): left out, counted, never approved.
  const cambios: unknown[] = Array.isArray(p.cambios) ? p.cambios : [];
  const box = el('div', { class: 'admin-informe' });
  const first = cambios.find(isCambio);
  const head = el('p');
  const title = String(v.title || id);
  head.append(id && first ? el('a', { href: videoUrl(id) + `&t=${Math.floor(first.t)}s`, target: '_blank', rel: 'noopener noreferrer' }, title) : title);
  box.append(head, el('p', { class: 'muted small' }, t('admin.video.cambios', { n: cambios.length - unreadable(cambios) })));
  const note = unreadableNote(cambios);
  if (note) box.append(note);
  const ticks = cambios.map(() => true);
  const list = el('ol', { class: 'admin-cambios' });
  box.append(list);
  const draw = (file: Transcript | null) => {
    list.replaceChildren();
    for (const r of videoCardRows(id, cambios, file?.seg ?? null, file ? (i) => lineIdioma(file, i) : undefined)) {
      const li = el('li');
      const cid = `cambio-${c.id}-${r.index}`;
      const cb = el('input', { type: 'checkbox', id: cid });
      cb.checked = ticks[r.index];
      cb.addEventListener('change', () => {
        ticks[r.index] = cb.checked;
        onChange();
      });
      const lab = el('label', { for: cid, class: 'opt' });
      lab.append(cb);
      changeHead(r, lab);
      li.append(lab, changeWords(r));
      if (r.stale) li.append(el('p', { class: 'muted small', role: 'note' }, t('admin.video.cambio_linea')));
      list.append(li);
    }
  };
  draw(null);
  if (id) void publishedTranscript(id).then((file) => file && draw(file));
  return { box, kept: () => keptCambios(cambios, ticks) };
}

function card(c: Pending, done: (key: string) => void): HTMLLIElement {
  const li = el('li', { class: 'admin-card' });
  const h = el('h2');
  h.append(el('span', { class: 'badge' }, t(`admin.tipos.${c.type}`)));
  if (c.type === 'upload' && c.payload?.tipo) h.append(el('span', { class: 'badge' }, t(`categorias.${c.payload.tipo}`)));
  h.append(c.coleccion && c.year ? t('admin.edicion', { festival: t(`festivales.${c.coleccion}`), year: c.year }) : t('admin.sin_edicion'));
  li.append(h);
  li.append(el('p', { class: 'muted small' }, `${t('admin.de', { nombre: c.display_name || t('admin.sin_nombre') })} · ${t('admin.enviado', { fecha: fmtDate(c.created_at) })}`));
  if (c.item_id) {
    const p = el('p', { class: 'small' }, `${t('admin.documento')}: `);
    p.append(el('a', { href: url(`item/${c.item_id}/`) }, data.titles[c.item_id] ?? c.item_id));
    li.append(p);
  }
  let vt: ReturnType<typeof videoChanges> | null = null;
  let syncOk = () => {};
  if (c.type === 'video_text') {
    vt = videoChanges(c, () => syncOk());
    li.append(vt.box);
  } else li.append(c.type === 'report' || c.type === 'note' ? readable(c) : el('pre', {}, JSON.stringify(editable(c), null, 2)));

  const msg = el('p', { class: 'contrib-msg', role: 'alert' });
  msg.hidden = true;
  const actions = el('div', { class: 'acciones' });
  const ok = el('button', { type: 'button', class: 'btn' }, c.type === 'report' ? reportAction(c).aprobar : c.type === 'video_text' ? t('admin.video.aprobar_sel') : t('admin.aprobar'));
  const no = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.rechazar'));
  const btns = [ok, no];
  let choice: GapChoice | null = null;
  let flags: ReviewFlags | null = null;

  if (c.type === 'upload') {
    const pv = el('div', { class: 'admin-preview' });
    pv.append(el('h3', { class: 'small' }, t('admin.vista_previa')));
    li.append(pv);
    void preview(c, pv);
    const id = `gap-${c.id}`;
    const gapBox = el('input', { type: 'checkbox', id });
    const g = gapChoice(c, gap);
    choice = g;
    gapBox.checked = g.checked;
    gapBox.addEventListener('change', () => {
      g.checked = gapBox.checked;
      g.touched = true;
    });
    choices.push({ g, box: gapBox });
    const lab = el('label', { for: id, class: 'opt' });
    lab.prepend(gapBox);
    lab.append(t('admin.llena_hueco'));
    li.append(lab);

    // Programa: the admin confirms what the contributor said (complete / cover).
    flags = reviewFlags(c);
    if (flags) {
      const said = saidLine(c);
      if (said) li.append(el('p', { class: 'muted small' }, said));
      const f = flags;
      for (const [key, label] of [['complete', 'admin.completo'], ['tapa', 'admin.es_tapa']] as const) {
        const fid = `${key}-${c.id}`;
        const box = el('input', { type: 'checkbox', id: fid });
        box.checked = f[key];
        box.addEventListener('change', () => { f[key] = box.checked; });
        const l = el('label', { for: fid, class: 'opt' });
        l.prepend(box);
        l.append(t(label));
        li.append(l);
      }
    }
  }
  actions.append(ok, no);
  if (vt) {
    const picked = vt;
    syncOk = () => {
      ok.disabled = picked.kept().length === 0;
    };
  }

  if (c.type !== 'upload') {
    const edit = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.editar_aprobar'));
    btns.push(edit);
    actions.append(edit);
    edit.addEventListener('click', () => {
      const form = el('form', { class: 'tarea-form', novalidate: '' });
      const id = `payload-${c.id}`;
      const ta = el('textarea', { id, rows: '8' });
      ta.value = JSON.stringify(editable(c), null, 2);
      const go = el('button', { type: 'submit', class: 'btn' }, t('admin.guardar_aprobar'));
      const cancel = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar'));
      const row = el('div', { class: 'acciones' });
      row.append(go, cancel);
      form.append(el('label', { for: id }, t('admin.payload_label')), ta, row);
      cancel.addEventListener('click', () => form.replaceWith(actions));
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        let parsed: unknown;
        try {
          parsed = JSON.parse(ta.value);
        } catch {
          parsed = null;
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          show(msg, t('admin.error.json'));
          return;
        }
        if (await run([go, cancel], msg, () => approve(c, parsed as Record<string, unknown>))) done('admin.aprobado');
      });
      actions.replaceWith(form);
      ta.focus();
    });
  }

  ok.addEventListener('click', async () => {
    const fn = c.type === 'upload'
      ? () => approveUpload(c, { gap, fillsGap: choice ? gapOverride(choice) : undefined, flags: flags ?? undefined })
      : vt ? () => approveVideoText(c, vt!.kept()) : () => approve(c, null);
    if (await run(btns, msg, fn)) {
      if (c.type === 'upload') {
        choices = choices.filter((x) => x.g !== choice);
        recordApprovedUpload(c, gap, choices.map((x) => x.g), flags ?? undefined);
        syncBoxes();
      }
      done('admin.aprobado');
    }
  });

  no.addEventListener('click', () => {
    const form = el('form', { class: 'tarea-form', novalidate: '' });
    const id = `motivo-${c.id}`;
    const inp = el('input', { id, type: 'text', maxlength: '500', required: '' });
    const go = el('button', { type: 'submit', class: 'btn' }, t('admin.confirmar_rechazo'));
    const cancel = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar'));
    const row = el('div', { class: 'acciones' });
    row.append(go, cancel);
    form.append(el('label', { for: id }, t('admin.motivo_label')), inp, row);
    cancel.addEventListener('click', () => form.replaceWith(actions));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (await run([go, cancel], msg, () => reject(c, inp.value))) done('admin.rechazado');
    });
    actions.replaceWith(form);
    inp.focus();
  });

  li.append(actions, msg);
  return li;
}

async function renderQueue(): Promise<void> {
  const list = $('a-cola');
  const msg = $('a-cola-msg');
  show(msg, t('admin.cargando'));
  const type = ($('a-tipo') as HTMLSelectElement).value as Kind | '';
  const r = await loadQueue(type);
  list.replaceChildren();
  choices = [];
  if (r.offline) return show(msg, t('estado.sin_conexion'));
  show(msg, r.data.length ? '' : t('admin.vacia'));
  for (const g of groupQueue(r.data)) {
    const cards = new Map<string, HTMLLIElement>();
    const state = groupState(g.items);
    let onSettle = () => {};
    for (const c of g.items) {
      // A card a crafted row breaks shows an error line; the rest of the queue still draws.
      const li: HTMLLIElement = orFallback(() => card(c, (key) => {
        li.replaceChildren(el('p', { class: 'contrib-ok', role: 'status' }, t(key)));
        state.settle(c.id); // handled on its own: the group buttons skip it from now on
        onSettle();
      }), (e) => brokenItem('admin-card', c.id, e));
      cards.set(c.id, li);
    }
    if (!g.lote) {
      list.append(...cards.values());
      continue;
    }
    const { box, refresh } = groupCard(state, cards);
    onSettle = refresh;
    list.append(box);
  }
}

/** Facts sent together: one header with "Aprobar todos" / "Rechazar todos" above their cards. */
function groupCard(state: ReturnType<typeof groupState>, cards: Map<string, HTMLLIElement>): { box: HTMLLIElement; refresh: () => void } {
  const items = state.pending();
  const box = el('li', { class: 'admin-grupo' });
  const head = el('div', { class: 'admin-grupo-head' });
  head.append(el('h2', { class: 'small' }, t('admin.grupo', { n: items.length })));
  const fuente = String(items[0].payload?.fuente ?? '');
  if (fuente) head.append(el('p', { class: 'muted small' }, t('edicion.fuente', { fuente })));
  const okAll = el('button', { type: 'button', class: 'btn' }, t('admin.aprobar_todos', { n: items.length }));
  const noAll = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.rechazar_todos'));
  const msg = el('p', { class: 'contrib-msg', role: 'alert' });
  msg.hidden = true;
  const row = el('div', { class: 'acciones' });
  row.append(okAll, noAll);
  head.append(row, msg);
  const inner = el('ol', { class: 'admin-list' });
  inner.append(...cards.values());
  box.append(head, inner);

  // The buttons count and act on the rows still waiting; once none are, they go.
  const refresh = () => {
    if (state.finished()) {
      row.remove();
      return;
    }
    okAll.textContent = t('admin.aprobar_todos', { n: state.pending().length });
  };

  // Mark each card approved/rejected; failed cards keep their own error.
  const settle = (res: BulkResult, okKey: string) => {
    for (const id of res.done) {
      state.settle(id);
      cards.get(id)?.replaceChildren(el('p', { class: 'contrib-ok', role: 'status' }, t(okKey)));
    }
    for (const f of res.failed) {
      const m = cards.get(f.id)?.querySelector<HTMLElement>('.contrib-msg');
      if (m) show(m, t(f.key));
    }
    show(msg, res.failed.length ? t('admin.error.algunos', { n: res.failed.length }) : '');
    refresh();
  };

  okAll.addEventListener('click', async () => {
    okAll.disabled = noAll.disabled = true;
    show(msg, t('admin.procesando'));
    settle(await approveAll(state.pending()), 'admin.aprobado');
    okAll.disabled = noAll.disabled = false;
  });

  noAll.addEventListener('click', () => {
    const form = el('form', { class: 'tarea-form', novalidate: '' });
    const id = `motivo-grupo-${items[0].id}`;
    const inp = el('input', { id, type: 'text', maxlength: '500', required: '' });
    const go = el('button', { type: 'submit', class: 'btn' }, t('admin.confirmar_rechazo'));
    const cancel = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar'));
    const r2 = el('div', { class: 'acciones' });
    r2.append(go, cancel);
    form.append(el('label', { for: id }, t('admin.motivo_label')), inp, r2);
    cancel.addEventListener('click', () => form.replaceWith(row));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!inp.value.trim()) return show(msg, t('admin.error.motivo'));
      go.disabled = cancel.disabled = true;
      show(msg, t('admin.procesando'));
      const res = await rejectAll(state.pending(), inp.value);
      form.replaceWith(row);
      settle(res, 'admin.rechazado');
    });
    row.replaceWith(form);
    inp.focus();
  });
  return { box, refresh };
}

/* ---------- Videos: approved transcript corrections ---------- */

let formSeq = 0; // ids of the in-page forms (labels need unique ids)

/** What one video's card needs from its parts: its rows, its published file once read, and how to redraw and report. */
type VideoCtx = { g: VideoGroup; file: Transcript | null | undefined; redraw: () => void; say: (text: string) => void };

async function renderVideos(): Promise<void> {
  const list = $('a-videos');
  const msg = $('a-videos-msg');
  show(msg, t('admin.cargando'));
  const r = await loadApprovedVideoText();
  list.replaceChildren();
  if (r.offline) return show(msg, t('estado.sin_conexion'));
  const groups = groupByVideo(r.data);
  show(msg, groups.length ? '' : t('admin.videos.vacia'));
  // The files are read one after another, in the order shown, so a long list does not fetch them all at once.
  let queue = Promise.resolve();
  for (const g of groups) {
    const { li, load } = orFallback(() => videoCard(g), (e) => ({ li: brokenItem('admin-card', g.id, e), load: async () => {} }));
    list.append(li);
    queue = queue.then(() => load().catch((e) => console.error(e))); // one video failing does not stop the others
  }
}

/** One video: the changes the player does not show ("Sin anclar", once its file is read), then its approved
 * corrections, newest first, each with Retirar. */
function videoCard(g: VideoGroup): { li: HTMLLIElement; load: () => Promise<void> } {
  const li = el('li', { class: 'admin-card' });
  const h = el('h2');
  h.append(el('a', { href: videoUrl(g.id), target: '_blank', rel: 'noopener noreferrer' }, g.title));
  li.append(h);
  if (g.coleccion && g.year) li.append(el('p', { class: 'muted small' }, t('admin.edicion', { festival: t(`festivales.${g.coleccion}`), year: g.year })));
  const status = el('p', { class: 'contrib-ok', role: 'status', tabindex: '-1' });
  status.hidden = true;
  const sin = el('div', { class: 'admin-sin-anclar' });
  const rows = el('ol', { class: 'admin-list' });
  li.append(status, sin, rows);
  const ctx: VideoCtx = {
    g,
    file: undefined,
    redraw: () => {
      drawSinAnclar(ctx, sin);
      rows.replaceChildren(...g.rows.map((row) => orFallback(() => correctionRow(ctx, row), (e) => brokenItem('admin-fila', row.id, e))));
    },
    say: (text) => {
      status.textContent = text;
      status.hidden = false;
      status.focus();
    },
  };
  ctx.redraw();
  const load = async () => {
    ctx.file = await publishedTranscript(g.id);
    drawSinAnclar(ctx, sin);
  };
  return { li, load };
}

const cardNoteText = (n: CardNote): string =>
  n === 'sin_filas' ? t('admin.videos.sin_filas') : n === 'sin_archivo' ? t('admin.videos.sin_archivo') : t('admin.videos.pausa_exportar');

/** The card's notes (no correction left; the file cannot be read; a withdrawn one still in the file), then the unplaced
 * changes of a video, in time order, once its file is read. */
function drawSinAnclar(ctx: VideoCtx, box: HTMLElement): void {
  box.replaceChildren();
  const file = ctx.file;
  for (const n of cardNotes(file, ctx.g.rows)) box.append(el('p', { class: 'muted small', role: 'note' }, cardNoteText(n)));
  if (!file || !ctx.g.rows.length) return;
  const { items, live } = sinAnclarList(file, ctx.g.rows);
  if (!items.length) return;
  const ol = el('ol', { class: 'admin-cambios' });
  // A row the file holds is re-anchored against the file (what the export will have when it applies the row); any
  // other against what the player shows, where its other changes and earlier rows already apply.
  for (const item of items) {
    ol.append(orFallback(() => sinAnclarRow(ctx, item, item.baked ? file : live), (e) => brokenItem('', item.row, e)));
  }
  box.append(el('h3', {}, t('admin.videos.sin_anclar', { n: items.length })), ol);
}

function sinAnclarRow(ctx: VideoCtx, item: SinAnclarItem, view: Transcript): HTMLLIElement {
  const row = ctx.g.rows.find((r) => r.id === item.row)!;
  const li = el('li');
  const [r] = videoCardRows(ctx.g.id, [item.cambio], null);
  const head = el('p', { class: 'small' });
  changeHead(r, head);
  head.append(` · ${t('admin.de', { nombre: row.display_name || t('admin.sin_nombre') })}`);
  li.append(head, changeWords(r), el('p', { class: 'muted small' },
    item.motivo === 'idioma_en_linea_unida' ? t('admin.videos.motivo_idioma') : t('admin.videos.motivo_sin_linea')));
  const actions = el('div', { class: 'acciones' });
  const again = el('button', { type: 'button', class: 'btn' }, t('admin.videos.reanclar'));
  // Withdrawing takes the whole contribution, not this change alone: the button says so and how many changes go.
  const out = el('button', { type: 'button', class: 'btn btn-quiet' }, retirarTodaLabel(row));
  actions.append(again);
  // The player treats a row the file holds as applied: a change of it re-anchored now shows after the next export.
  if (item.baked) actions.append(el('span', { class: 'muted small' }, t('admin.videos.tras_exportar')));
  actions.append(out);
  const msg = el('p', { class: 'contrib-msg', role: 'alert' });
  msg.hidden = true;
  again.addEventListener('click', () => reanchorForm(ctx, row, item, view, actions, msg));
  out.addEventListener('click', () => withdrawForm(ctx, row, actions, msg));
  li.append(actions, msg);
  return li;
}

/** An approved correction: who and when, its changes (folded), and Retirar. */
function correctionRow(ctx: VideoCtx, row: ApprovedVideoText): HTMLLIElement {
  const li = el('li', { class: 'admin-fila' });
  li.append(el('p', { class: 'muted small' },
    `${t('admin.de', { nombre: row.display_name || t('admin.sin_nombre') })} · ${t('admin.videos.aprobada', { fecha: fmtDate(row.reviewed_at) })}`));
  const cambios: unknown[] = Array.isArray(row.payload?.cambios) ? row.payload.cambios : [];
  const det = el('details');
  det.append(el('summary', {}, t('admin.video.cambios', { n: cambios.length - unreadable(cambios) })));
  const note = unreadableNote(cambios);
  if (note) det.append(note);
  const ol = el('ol', { class: 'admin-cambios' });
  // Not checked against the file: an applied change no longer reads its antes there, and that is no warning.
  for (const r of videoCardRows(ctx.g.id, cambios, null)) {
    const item = el('li');
    const head = el('p', { class: 'small' });
    changeHead(r, head);
    item.append(head, changeWords(r));
    ol.append(item);
  }
  det.append(ol);
  const actions = el('div', { class: 'acciones' });
  const out = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.videos.retirar'));
  actions.append(out);
  const msg = el('p', { class: 'contrib-msg', role: 'alert' });
  msg.hidden = true;
  out.addEventListener('click', () => withdrawForm(ctx, row, actions, msg));
  li.append(det, actions, msg);
  return li;
}

/** Retirar: the reason is asked in the page (never a browser prompt); withdrawn, the row leaves the card. */
function withdrawForm(ctx: VideoCtx, row: ApprovedVideoText, slot: HTMLElement, msg: HTMLElement): void {
  const form = el('form', { class: 'tarea-form', novalidate: '' });
  const id = `retiro-${++formSeq}`;
  const inp = el('input', { id, type: 'text', maxlength: '500', required: '' });
  const go = el('button', { type: 'submit', class: 'btn' }, t('admin.videos.confirmar_retiro'));
  const cancel = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar'));
  const buttons = el('div', { class: 'acciones' });
  buttons.append(go, cancel);
  form.append(el('label', { for: id }, t('admin.videos.motivo')), inp, buttons);
  cancel.addEventListener('click', () => {
    show(msg, '');
    form.replaceWith(slot);
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!(await run([go, cancel], msg, () => withdrawContribution(row.id, inp.value)))) return;
    ctx.g.rows = ctx.g.rows.filter((x) => x !== row);
    ctx.redraw();
    ctx.say(t('admin.videos.retirada'));
  });
  slot.replaceWith(form);
  inp.focus();
}

/** Re-anclar: pick the line the change belongs to (within a minute of it, nearest first) or, when it has words of its
 * own, a new line at its time. The row's changes are replaced with that one moved, the rest as they were. Before
 * Confirmar, the picked line before and after, word by word, and a warning when the whole line is replaced, removed or
 * changes language (lib/admin-videos.ts, reanchorPreview). A choice the tab refuses (a line too long, or one that already
 * reads those words or is in that language, so nothing would change) keeps Confirmar disabled and says why. */
function reanchorForm(ctx: VideoCtx, row: ApprovedVideoText, item: SinAnclarItem, view: Transcript, slot: HTMLElement, msg: HTMLElement): void {
  const form = el('form', { class: 'tarea-form admin-reanclar', novalidate: '' });
  const fs = el('fieldset');
  fs.append(el('legend', {}, t('admin.videos.elegir_linea')));
  const name = `reanclar-${++formSeq}`;
  const picks: { input: HTMLInputElement; pick: Eleccion }[] = [];
  const option = (text: string, pick: Eleccion) => {
    const id = `${name}-${picks.length}`;
    const input = el('input', { type: 'radio', name, id });
    const lab = el('label', { for: id, class: 'opt' });
    lab.append(input, el('span', {}, text));
    fs.append(lab);
    picks.push({ input, pick });
  };
  if (canAddNew(item.cambio, item.motivo)) option(t('admin.videos.nueva_linea', { tiempo: fmtTime(item.cambio.t) }), 'nueva');
  for (const o of reanchorOptions(view, item.cambio.t)) option(`${fmtTime(o.t)} · ${o.text}`, { t: o.t, text: o.text, idioma: o.idioma });
  if (!picks.length) fs.append(el('p', { class: 'muted small' }, t('admin.videos.sin_opciones')));
  const go = el('button', { type: 'submit', class: 'btn' }, t('admin.videos.reanclar'));
  go.disabled = !picks.length;
  const cancel = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar'));
  const buttons = el('div', { class: 'acciones' });
  buttons.append(go, cancel);
  // What the picked line becomes, said again at each pick (a polite live region: the admin hears it too).
  const vista = el('div', { class: 'admin-reanclar-vista', 'aria-live': 'polite' });
  const cambios = Array.isArray(row.payload?.cambios) ? row.payload.cambios : [];
  const preview = () => {
    const chosen = picks.find((p) => p.input.checked);
    const v = chosen ? reanchorPreview(cambios, item, chosen.pick) : null;
    vista.replaceChildren();
    go.disabled = !picks.length || bloqueada(v);
    if (!v) return;
    vista.append(el('p', { class: 'small' }, t('admin.videos.vista')), diffWords(v.diff));
    for (const a of v.avisos) vista.append(el('p', { class: 'small admin-aviso' }, avisoTexto(a, v.idioma)));
  };
  for (const p of picks) p.input.addEventListener('change', preview);
  form.append(fs, vista, buttons);
  cancel.addEventListener('click', () => {
    show(msg, '');
    form.replaceWith(slot);
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const chosen = picks.find((p) => p.input.checked);
    if (!chosen) return show(msg, t('admin.videos.elegir_linea'));
    const sent: { cambios?: Cambio[] } = {};
    const ok = await run([go, cancel], msg, async () => {
      const r = await reanchor(row, item, chosen.pick);
      if (r.ok) sent.cambios = r.cambios;
      return r;
    });
    if (!ok || !sent.cambios) return;
    row.payload = { ...row.payload, cambios: sent.cambios };
    ctx.redraw();
    ctx.say(item.baked ? `${t('admin.videos.reanclada')} ${t('admin.videos.tras_exportar')}` : t('admin.videos.reanclada'));
  });
  slot.replaceWith(form);
  (picks[0]?.input ?? cancel).focus();
}

async function renderRestricted(): Promise<void> {
  const list = $('a-restr');
  const msg = $('a-restr-msg');
  show(msg, t('admin.cargando'));
  const rel = await loadReleased();
  list.replaceChildren();
  if (rel.offline) return show(msg, t('estado.sin_conexion'));
  const released = new Set(rel.data);
  show(msg, data.restricted.length ? '' : t('admin.sin_restringidos'));
  for (const it of data.restricted) {
    const li = el('li', { class: 'admin-card' });
    const h = el('h2');
    h.append(el('span', { class: 'badge' }, t(`categorias.${it.tipo}`)));
    h.append(el('a', { href: url(`item/${it.id}/`) }, it.title));
    li.append(h, el('p', { class: 'muted small' }, it.year ? `${t(`festivales.${it.coleccion}`)} ${it.year}` : t(`festivales.${it.coleccion}`)));
    const m = el('p', { class: 'contrib-msg', role: 'alert' });
    m.hidden = true;
    if (released.has(it.id)) {
      const p = el('p');
      p.append(el('span', { class: 'badge' }, t('admin.ya_liberado')));
      li.append(p);
      if (textOnly(it)) {
        // Items released before text.txt was copied have no media/released/<id>/text.txt,
        // so their page keeps the locked placeholder. Copying again is safe: the upload
        // upserts and release_item ignores an item already released.
        const again = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.copiar_de_nuevo'));
        again.addEventListener('click', async () => {
          if (await run([again], m, () => releaseItem(it))) again.replaceWith(el('p', { class: 'contrib-ok', role: 'status' }, t('admin.copiado')));
        });
        const row = el('div', { class: 'acciones' });
        row.append(again);
        li.append(row);
      }
    } else {
      // Look before releasing: signed URLs of the restricted derivatives (admins only, 10 min).
      const pv = el('div', { class: 'admin-preview' });
      const look = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.ver_restringido'));
      look.addEventListener('click', async () => {
        look.disabled = true;
        const r = await restrictedPreview(it);
        if (!r) {
          look.disabled = false;
          m.hidden = false;
          m.textContent = t('admin.error.sin_archivos');
          return;
        }
        if (r.text !== null) {
          // Text-only item (Word doc, archived web page): plain text, never parsed as HTML.
          pv.replaceChildren(el('pre', { class: 'texto-restringido', tabindex: '0', 'aria-label': t('admin.restringido_texto', { titulo: it.title }) }, r.text));
          look.remove();
          return;
        }
        const ol = el('ol', { class: 'pages' });
        const urls = r.pages.length ? r.pages : [r.thumb as string];
        urls.forEach((u, i) => {
          const li2 = el('li');
          const a = el('a', { href: u, 'data-lb': `restringido-${it.id}`, 'aria-label': t('item.ampliar', { n: i + 1 }) });
          a.append(el('img', { src: u, alt: t('admin.restringido_alt', { titulo: it.title, n: i + 1 }), loading: 'lazy' }));
          li2.append(a);
          ol.append(li2);
        });
        pv.replaceChildren(ol);
        look.remove();
      });
      pv.append(look);
      li.append(pv);
      const btn = el('button', { type: 'button', class: 'btn' }, t('admin.liberar'));
      btn.addEventListener('click', async () => {
        if (await run([btn], m, () => releaseItem(it))) btn.replaceWith(el('p', { class: 'contrib-ok', role: 'status' }, t('admin.liberado')));
      });
      const row = el('div', { class: 'acciones' });
      row.append(btn);
      li.append(row);
    }
    li.append(m);
    list.append(li);
  }
}

/** "Mensajes": what people without an account wrote (/contacto/ and the box on edition pages), new ones first. */
async function renderMensajes(): Promise<void> {
  const list = $('a-mensajes');
  const msg = $('a-mensajes-msg');
  show(msg, t('admin.cargando'));
  const r = await listMensajes();
  list.replaceChildren();
  if (r.offline) return show(msg, t('estado.sin_conexion'));
  show(msg, r.data.length ? '' : t('admin.mensajes.vacio'));
  for (const m of r.data) list.append(mensajeCard(m));
}

function mensajeCard(m: Mensaje): HTMLElement {
  const li = el('li', { class: 'admin-card' });
  const h = el('h2', {}, m.nombre);
  const badge = el('span', { class: 'badge' });
  h.append(badge);
  li.append(h);
  const edition = m.coleccion && m.year ? ` · ${t('admin.edicion', { festival: t(`festivales.${m.coleccion}`), year: m.year })}` : '';
  li.append(el('p', { class: 'muted small' }, `${t('admin.enviado', { fecha: fmtDate(m.created_at) })}${edition}`));
  // Written by a stranger in any language: plain text only, marked as not the page's language.
  li.append(el('blockquote', { class: 'mensaje-texto', lang: m.lang === 'es' ? 'es' : m.lang }, m.texto));
  li.append(el('p', {}, m.contacto ? t('admin.mensajes.contacto', { contacto: m.contacto }) : t('admin.mensajes.sin_contacto')));
  const page = paginaSegura(m.pagina);
  if (page) {
    const p = el('p', { class: 'muted small' }, `${t('admin.mensajes.desde')} `);
    p.append(el('a', { href: page }, page));
    li.append(p);
  }
  const note = el('p', { class: 'contrib-msg', role: 'alert' });
  note.hidden = true;
  const btn = el('button', { type: 'button', class: 'btn btn-quiet' });
  const paint = () => {
    const done = m.estado === 'hecho';
    badge.textContent = t(done ? 'admin.mensajes.listo' : 'admin.mensajes.nuevo');
    btn.textContent = t(done ? 'admin.mensajes.reabrir' : 'admin.mensajes.hecho');
    li.classList.toggle('mensaje-hecho', done);
  };
  paint();
  btn.addEventListener('click', async () => {
    const hecho = m.estado !== 'hecho';
    if (await run([btn], note, () => marcarMensaje(m.id, hecho))) {
      m.estado = hecho ? 'hecho' : 'nuevo';
      paint();
    }
  });
  const row = el('div', { class: 'acciones' });
  row.append(btn);
  li.append(row, note);
  return li;
}

async function renderUsers(q: string): Promise<void> {
  const list = $('a-users');
  const msg = $('a-users-msg');
  show(msg, t('admin.cargando'));
  const [r, me] = await Promise.all([searchUsers(q), adminMe()]);
  list.replaceChildren();
  if (r.offline || !me) return show(msg, t('estado.sin_conexion'));
  show(msg, r.data.length ? '' : t('admin.sin_resultados'));
  for (const u of r.data) list.append(userCard(u, me, () => renderUsers(q)));
}

/** One account in the Usuarios tab: badges, the last account action, and what `me` may do to it. */
function userCard(u: UserRow, me: { id: string; is_owner: boolean }, refresh: () => void): HTMLElement {
  const li = el('li', { class: 'admin-card' });
  const h = el('h2', {}, u.display_name || t('admin.sin_nombre'));
  if (u.role === 'admin') h.append(' ', el('span', { class: 'badge' }, t('admin.es_admin')));
  if (u.is_owner) h.append(' ', el('span', { class: 'badge' }, t('admin.propietario')));
  if (!u.active) h.append(' ', el('span', { class: 'badge badge-restricted' }, t('admin.desactivada')));
  li.append(h, el('p', { class: 'muted small' }, t('admin.puntos', { n: u.points })));
  if (u.last_action && u.last_at) {
    const line = t(`admin.ultima_accion.${u.last_action}`, { actor: u.last_actor || t('admin.sin_nombre'), fecha: fmtDate(u.last_at) });
    li.append(el('p', { class: 'muted small' }, u.last_reason ? `${line}: ${u.last_reason}` : line));
  }
  const m = el('p', { class: 'contrib-msg', role: 'alert' });
  m.hidden = true;
  const actions = el('div', { class: 'admin-actions' });
  const act = async (btns: HTMLButtonElement[], fn: () => Promise<Result>) => {
    if (await run(btns, m, fn)) refresh();
  };
  // A box that replaces the buttons until the admin confirms or cancels.
  const confirmBox = (body: HTMLElement[], label: string, fn: () => Promise<Result>) => {
    const box = el('div', { class: 'admin-confirm' });
    const yes = el('button', { type: 'button', class: 'btn' }, label) as HTMLButtonElement;
    const no = el('button', { type: 'button', class: 'btn btn-quiet' }, t('admin.cancelar')) as HTMLButtonElement;
    no.addEventListener('click', () => { box.replaceWith(actions); show(m, ''); });
    yes.addEventListener('click', () => act([yes, no], fn));
    box.append(...body, yes, no);
    actions.replaceWith(box);
  };
  for (const a of userActions(u, me)) {
    const btn = el('button', { type: 'button', class: 'btn btn-quiet' }, t(`admin.${a}`)) as HTMLButtonElement;
    if (a === 'hacer_admin') btn.addEventListener('click', () => act([btn], () => makeAdmin(u.id)));
    if (a === 'reactivar') btn.addEventListener('click', () => act([btn], () => setActive(u.id, true, null)));
    if (a === 'quitar_admin') btn.addEventListener('click', () =>
      confirmBox([el('p', {}, t('admin.confirmar_quitar'))], t('admin.quitar_admin'), () => demoteAdmin(u.id)));
    if (a === 'desactivar') btn.addEventListener('click', () => {
      const id = `a-motivo-${u.id}`;
      const reason = el('textarea', { id, maxlength: String(MAX_REASON), rows: '2' }) as HTMLTextAreaElement;
      confirmBox([el('label', { for: id }, t('admin.motivo_desactivar')), reason], t('admin.confirmar_desactivar'),
        () => setActive(u.id, false, reason.value));
    });
    actions.append(btn);
  }
  li.append(actions, m);
  return li;
}

/** "Cargar datos": facts published straight away, credited to the chosen person. */
async function setupCargar(): Promise<void> {
  const msg = $('a-cargar-msg');
  const who = $('a-acreditar') as HTMLSelectElement;
  const fest = $('a-coleccion') as HTMLSelectElement;
  const year = $('a-year') as HTMLInputElement;
  const say = (key: string | null, o: { vars?: Vars; index?: number } = {}) => show(msg, key ? errorText(key, o) : '');
  const editor = mountFactEditor($('apanel-cargar'), { prefix: 'a', yearInput: year, say, max: ADMIN_MAX_FACTS });

  const [me, users] = await Promise.all([currentProfile().catch(() => null), searchUsers('')]);
  who.replaceChildren(...creditOptions(users.data, me?.id ?? null).map((o) => {
    const opt = el('option', { value: o.value }, o.label);
    opt.selected = o.selected;
    return opt;
  }));
  if (users.offline) say('estado.sin_conexion');

  // Enter in a field would publish without review: only «Publicar» does (#13).
  $('a-cargar').addEventListener('keydown', (ev) => {
    if (enterSubmits(ev)) ev.preventDefault();
  });
  $('a-cargar').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = $('a-publicar') as HTMLButtonElement;
    if (btn.disabled) return;
    const y = Number(year.value);
    if (!fest.value || !Number.isInteger(y) || y < desdeDe(fest.value) || y > new Date().getFullYear()) return say('contrib.error.edicion');
    const c = editor.collect();
    if ('error' in c) return say(c.error, c);
    btn.disabled = true;
    show(msg, t('admin.procesando'));
    const r = await adminAddFacts(who.value, fest.value as FestivalSlug, y, c.facts, c.fuente);
    btn.disabled = false;
    if (!r.ok) return show(msg, errorText(r.key, r));
    editor.reset();
    msg.hidden = false;
    msg.textContent = t('admin.publicados', { n: c.facts.length });
  });
}

const loaded = new Set<string>();
function selectTab(k: string): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('.admin [role="tab"]')) {
    const on = b.dataset.tab === k;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    $(`apanel-${b.dataset.tab}`).hidden = !on;
  }
  if (k === 'videos' && !loaded.has(k)) {
    loaded.add(k);
    void renderVideos();
  }
  if (k === 'mensajes' && !loaded.has(k)) {
    loaded.add(k);
    void renderMensajes();
  }
  if (k === 'restringidos' && !loaded.has(k)) {
    loaded.add(k);
    void renderRestricted();
  }
  // Usuarios: everyone listed straight away; the search narrows it down.
  if (k === 'usuarios' && !loaded.has(k)) {
    loaded.add(k);
    void renderUsers('');
  }
  if (k === 'cargar' && !loaded.has(k)) {
    loaded.add(k);
    void setupCargar();
  }
  if (k === 'estadisticas' && !loaded.has(k)) {
    loaded.add(k);
    void renderStats($('a-stats'));
  }
}

let wired = false;
function wire(): void {
  if (wired) return;
  wired = true;
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.admin [role="tab"]')];
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => selectTab(b.dataset.tab!));
    b.addEventListener('keydown', (ev) => {
      const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      selectTab(next.dataset.tab!);
      next.focus();
    });
  });
  $('a-tipo').addEventListener('change', () => void renderQueue());
  $('a-buscar').addEventListener('submit', (ev) => {
    ev.preventDefault();
    void renderUsers(($('a-q') as HTMLInputElement).value);
  });
}

async function start(): Promise<void> {
  const box = $('admin-gate');
  const body = $('admin-body');
  const client = getClient();
  if (!client) {
    body.hidden = true;
    box.replaceChildren(el('p', { class: 'contrib-msg' }, t('estado.sin_conexion')));
    return;
  }
  const profile = await currentProfile(client).catch(() => null);
  if (profile?.role !== 'admin') {
    body.hidden = true;
    // No profile: signed out, or a stored session we could not check (offline).
    const why = profile ? null : await gate();
    if (why && !why.profile && why.reason === 'offline') {
      box.replaceChildren(el('p', { class: 'contrib-msg' }, t('estado.sin_conexion')));
      return;
    }
    const p = el('p', { class: 'contrib-gate' }, t('admin.solo'));
    if (!profile) p.append(' ', el('a', { href: loginHref() }, t('sesion.ingresar')));
    box.replaceChildren(p);
    return;
  }
  box.replaceChildren();
  body.hidden = false;
  wire();
  const live = await loadApprovedUploads(client);
  gap.approved = [...data.approved, ...live.data];
  await renderQueue();
}

void start();
document.addEventListener('amg:sesion', () => void start());
