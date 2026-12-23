/**
 * Edition states on timelines and the edition badge, kept live:
 * coverage = max(catalog-only coverage, live approved uploads). The catalog
 * part is baked as data-cat-state and live corrections (live-catalog.ts) may
 * lower or raise it; uploads only ever raise. Whether it took place comes from
 * data-hizo, which the live editions table may answer (edicion.ts). The label is
 * always written from those marks, so both halves stay true together.
 */
import { liveQuery } from '../lib/live';
import { estadoTexto, type Hay, type Hizo } from '../lib/estado';
import { revealDecade } from '../lib/timeline';
import type { EditionState } from '../lib/types';
import { maxState, uploadStates, type UploadLike } from '../lib/uploads';

/** The label a node's marks stand for: data-hizo, data-state and data-base (what is there besides documents). */
export function etiqueta(d: { hizo?: string; state?: string; base?: string }): string {
  const hay: Hay = d.state === 'full' ? 'programa' : d.state === 'some' ? 'material' : ((d.base ?? 'nada') as Hay);
  return estadoTexto((d.hizo ?? 'sin_confirmar') as Hizo, hay);
}

/** Write a badge's or a timeline row's label again after one of its marks changed. */
export function relabel(node: HTMLElement): void {
  const label = etiqueta(node.dataset);
  if (node.classList.contains('badge-state')) node.textContent = label;
  else {
    const first = node.querySelector('.st')?.firstChild;
    if (first?.nodeType === 3) first.textContent = label;
  }
}

let uploads: Promise<{ states: Map<string, EditionState>; offline: boolean }> | null = null;

/** Approved uploads per edition, fetched once per page. */
export function liveUploadStates() {
  uploads ??= liveQuery<UploadLike[]>(
    (c) => c.from('public_contributions').select('id, type, coleccion, year, payload').eq('type', 'upload').limit(5000),
    [],
  ).then((r) => ({ states: uploadStates(r.data), offline: r.offline }));
  return uploads;
}

/** Show one coverage on a timeline row or badge (and the "falta el programa" slot). */
export function setNodeState(root: ParentNode, node: HTMLElement, next: EditionState): void {
  const { coleccion = '', year = '' } = node.dataset;
  const old = (node.dataset.state ?? 'none') as EditionState;
  if (next === old) return;
  node.dataset.state = next;
  revealDecade(node, next);
  const kind = node.classList.contains('badge-state') ? 'st' : 'tl';
  node.classList.replace(`${kind}-${old}`, `${kind}-${next}`);
  relabel(node);
  for (const slot of root.querySelectorAll<HTMLElement>(`[data-falta-programa][data-coleccion="${coleccion}"][data-year="${year}"]`)) {
    slot.hidden = next === 'full';
  }
}

/** Raise nodes to the given states (never lowers). */
export function raiseStates(root: ParentNode, states: Map<string, EditionState>): void {
  if (!states.size) return;
  for (const node of root.querySelectorAll<HTMLElement>('[data-coleccion][data-year][data-state]')) {
    const key = `${node.dataset.coleccion}:${node.dataset.year}`;
    setNodeState(root, node, maxState((node.dataset.state ?? 'none') as EditionState, states.get(key) ?? 'none'));
  }
}

/** Recompute every node from its catalog-only state and live uploads. Offline, it only raises. */
export async function refreshStates(root: ParentNode = document): Promise<void> {
  const nodes = root.querySelectorAll<HTMLElement>('[data-coleccion][data-year][data-state][data-cat-state]');
  if (!nodes.length) return;
  const { states, offline } = await liveUploadStates();
  for (const node of nodes) {
    const key = `${node.dataset.coleccion}:${node.dataset.year}`;
    let next = maxState(node.dataset.catState as EditionState, states.get(key) ?? 'none');
    if (offline) next = maxState(next, (node.dataset.state ?? 'none') as EditionState);
    setNodeState(root, node, next);
  }
}
