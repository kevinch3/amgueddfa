/**
 * The fact editor (src/scripts/fact-editor.ts) on a small fake DOM: the elements
 * FactEditor.astro renders, with only what the script touches (there is no DOM
 * library in this project).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorText } from '../src/lib/contrib';
import { mountFactEditor } from '../src/scripts/fact-editor';

type Listener = (ev: { type: string; target: El; preventDefault(): void }) => void;

class El {
  readonly tagName: string;
  readonly attrs: Record<string, string>;
  readonly dataset: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  value = '';
  checked = false;
  hidden = false;
  disabled = false;
  textContent = '';
  className = '';
  private listeners: Record<string, Listener[]> = {};

  constructor(tag: string, attrs: Record<string, string> = {}, children: El[] = []) {
    this.tagName = tag.toUpperCase();
    this.attrs = { ...attrs };
    this.value = attrs.value ?? '';
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[k.slice(5)] = v;
    this.append(...children);
  }
  get id(): string {
    return this.attrs.id ?? '';
  }
  get type(): string {
    return this.attrs.type ?? '';
  }
  set type(v: string) {
    this.attrs.type = v;
  }
  append(...xs: (El | string)[]): void {
    for (const x of xs) {
      if (typeof x === 'string') this.textContent += x;
      else {
        x.parent = this;
        this.children.push(x);
      }
    }
  }
  replaceChildren(...xs: (El | string)[]): void {
    this.children = [];
    this.textContent = '';
    this.append(...xs);
  }
  addEventListener(type: string, f: Listener): void {
    (this.listeners[type] ??= []).push(f);
  }
  fire(type: string): void {
    for (const f of this.listeners[type] ?? []) f({ type, target: this, preventDefault() {} });
  }
  /** As in a browser, a disabled control takes no click. */
  click(): void {
    if (!this.disabled) this.fire('click');
  }
  focus(): void {}
  scrollIntoView(): void {}
  querySelectorAll(sel: string): El[] {
    const out: El[] = [];
    const walk = (e: El) => {
      for (const c of e.children) {
        if (sel.split(',').some((s) => matches(c, s))) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel: string): El | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

/** The selectors fact-editor.ts uses: tag, #id, [attr], [attr="v"], :checked, :not([type=x]), and descendants. */
function matchesOne(e: El, compound: string): boolean {
  for (const m of compound.matchAll(/(^[a-z]+)|#([\w-]+)|:not\(\[type=(\w+)\]\)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:(checked)/g)) {
    if (m[1] && e.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && e.id !== m[2]) return false;
    if (m[3] && e.type === m[3]) return false;
    if (m[4] && (m[5] === undefined ? !(m[4] in e.attrs) : e.attrs[m[4]] !== m[5])) return false;
    if (m[6] && !e.checked) return false;
  }
  return true;
}
function matches(e: El, sel: string): boolean {
  const parts = sel.trim().split(/\s+/);
  if (!matchesOne(e, parts.pop()!)) return false;
  for (let a = e.parent; a && parts.length; a = a.parent) if (matchesOne(a, parts[parts.length - 1])) parts.pop();
  return parts.length === 0;
}

const h = (tag: string, attrs: Record<string, string> = {}, ...children: El[]) => new El(tag, attrs, children);

/** What FactEditor.astro renders for prefix "a" (the admin's "Cargar datos", with the Fuente's clear control). */
function editorTree(): El {
  return h('div', {},
    h('select', { id: 'a-field', name: 'field' }),
    h('div', { 'data-for': 'text' }, h('input', { id: 'a-value', name: 'value', type: 'text' })),
    h('fieldset', { 'data-for': 'date' },
      h('input', { id: 'a-date-day', name: 'date_day', type: 'text' }),
      h('select', { id: 'a-date-month', name: 'date_month' }),
      h('input', { id: 'a-date-year', name: 'date_year', type: 'text' }),
      h('p', { id: 'a-date-leida' })),
    h('fieldset', { 'data-for': 'yesno' },
      h('input', { type: 'radio', name: 'held', value: 'si' }),
      h('input', { type: 'radio', name: 'held', value: 'no' })),
    h('div', { 'data-for': 'competencia' },
      h('input', { id: 'a-numero', name: 'numero', type: 'text' }),
      h('input', { id: 'a-desc-comp', name: 'descripcion', type: 'text' }),
      h('input', { id: 'a-cat-comp', name: 'categoria', type: 'text' }),
      h('input', { id: 'a-idioma', name: 'idioma', type: 'text' })),
    h('button', { id: 'a-agregar', type: 'button' }),
    h('p', { id: 'a-agregar-error' }),
    h('div', { id: 'a-lista-box' }, h('h3', { id: 'a-lista-titulo' }), h('ol', { id: 'a-lista' })),
    h('input', { id: 'a-fuente', name: 'fuente', type: 'text' }),
    h('button', { id: 'a-fuente-limpiar', type: 'button' }),
  );
}

function mount(max: number) {
  const root = editorTree();
  const editor = mountFactEditor(root as unknown as HTMLElement, { prefix: 'a', say: () => {}, max });
  const $ = (id: string) => root.querySelector(`#a-${id}`)!;
  /** A venue typed into the editor, not added to the list yet. */
  const fill = (value: string) => {
    $('field').value = 'venue';
    $('field').fire('change');
    $('value').value = value;
  };
  /** A venue typed in, then "+ Agregar otro dato". */
  const add = (value: string) => {
    fill(value);
    $('agregar').click();
  };
  return { editor, $, fill, add };
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: (tag: string) => new El(tag) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fact editor: the list limit', () => {
  it('refuses a fact past the limit, naming the limit it was mounted with (#7)', () => {
    const { $, add } = mount(3);
    add('Trelew');
    add('Gaiman');
    add('Dolavon');
    add('Rawson');
    expect($('lista').children).toHaveLength(3);
    expect($('agregar-error').hidden).toBe(false);
    expect($('agregar-error').textContent).toBe('Podés mandar hasta 3 datos por vez.');
  });

  it('a full list blocks the editor and says why, until a fact is removed (#8)', () => {
    const { $, add } = mount(2);
    add('Trelew');
    add('Gaiman');
    expect([$('field').disabled, $('value').disabled, $('agregar').disabled]).toEqual([true, true, true]);
    expect($('agregar-error').hidden).toBe(false);
    expect($('agregar-error').textContent).toBe('Podés mandar hasta 2 datos por vez.');

    $('lista').children[0].children[0].click(); // «Quitar» on the first fact
    expect($('lista').children).toHaveLength(1);
    expect([$('field').disabled, $('value').disabled, $('agregar').disabled]).toEqual([false, false, false]);
    expect($('agregar-error').hidden).toBe(true);
  });

  it('a fact in the editor beyond a full list is refused with its position, not sent (#8)', () => {
    const { editor, fill, add } = mount(2);
    add('Trelew');
    add('Gaiman');
    fill('Dolavon');
    const c = editor.collect();
    expect(c).toEqual({ error: 'contrib.error.demasiados', vars: { max: 2 }, index: 2 });
    if (!('error' in c)) throw new Error('collected');
    expect(errorText(c.error, c)).toBe('Dato 3: Podés mandar hasta 2 datos por vez.');
  });

  it('collects the list plus the fact in the editor while there is room', () => {
    const { editor, $, fill, add } = mount(2);
    add('Trelew');
    fill('Gaiman');
    $('fuente').value = 'Libro';
    const venue = (value: string) => ({ field: 'venue', value, numero: '', descripcion: '', categoria: '', idioma: '' });
    expect(editor.collect()).toEqual({ facts: [venue('Trelew'), venue('Gaiman')], fuente: 'Libro' });
  });
});

describe('fact editor: the Fuente (#13)', () => {
  it('stays after a reset, which empties the list and the editor: one book often fills several batches', () => {
    const { editor, $, fill, add } = mount(5);
    add('Trelew');
    fill('Gaiman');
    $('fuente').value = 'Libro del centenario';
    editor.reset();
    expect($('lista').children).toHaveLength(0);
    expect([$('field').value, $('value').value]).toEqual(['', '']);
    expect($('fuente').value).toBe('Libro del centenario');
  });

  it('has a control that empties it', () => {
    const { $ } = mount(5);
    $('fuente').value = 'Libro del centenario';
    $('fuente-limpiar').click();
    expect($('fuente').value).toBe('');
  });
});
