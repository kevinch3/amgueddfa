// The header's session slot (#sesion) for a signed-in visitor, drawn before the first paint.
// The build writes the signed-out link; session.ts swaps in the name, points, «Administrar» and «Salir»
// once Supabase answers, after the page is on screen. That row is several times wider than «Ingresar»,
// so the header menus wrapped to a second row and the whole page moved down (CLS 0.62, #173).
// session.ts now keeps what it drew; on the next page an inline script in <head> draws it again
// before the first paint, and session.ts redraws the same thing on load.

/** localStorage key: the header's session slot as session.ts last drew it (listed on /cookies/). */
export const CABECERA_KEY = 'amg:cabecera';

type Store = Pick<Storage, 'setItem' | 'removeItem'>;

function browserStore(): Store | null {
  return (globalThis as { localStorage?: Store }).localStorage ?? null;
}

/** Keep what session.ts drew into #sesion for a signed-in visitor, with the page's language (html lang). */
export function guardarCabecera(lang: string, html: string, store: Store | null = browserStore()): void {
  try {
    store?.setItem(CABECERA_KEY, JSON.stringify({ l: lang, h: html }));
  } catch {
    /* storage full or blocked: the next page draws the header late, as before */
  }
}

/** Forget it (signed out, or no session any more). */
export function olvidarCabecera(store: Store | null = browserStore()): void {
  try {
    store?.removeItem(CABECERA_KEY);
  } catch {
    /* storage blocked: nothing was kept */
  }
}

/**
 * The inline script the layout writes in <head>, before the stylesheet, so it never waits for it (a script in
 * <body> would hold the parser until the stylesheet loads, and a frame could slip in before it ran). It draws
 * the kept header only when a Supabase session is still stored (sb-<project>-auth-token) and the page is in the
 * same language; otherwise the signed-out link stays. #sesion does not exist yet when it runs: a
 * MutationObserver fills it as soon as the parser has closed it (something follows it), which happens before
 * any frame, since mutation callbacks run at the end of each parser task. The kept HTML is what session.ts
 * built with DOM calls (textContent), so names arrive escaped.
 */
export function dibujarCabecera(key: string = CABECERA_KEY): string {
  return `(function (key) {
  try {
    var s = localStorage, c = JSON.parse(s.getItem(key) || 'null'), on = false;
    for (var i = 0; i < s.length; i++) if (/^sb-.+-auth-token$/.test(s.key(i) || '')) on = true;
    if (!on || !c || c.l !== document.documentElement.lang || typeof c.h !== 'string') return;
    var done = false, mo = null;
    var draw = function (end) {
      var el = document.getElementById('sesion');
      if (done || !el || !(end || el.nextSibling)) return;
      el.innerHTML = c.h;
      done = true;
      if (mo) mo.disconnect();
    };
    mo = new MutationObserver(function () { draw(false); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', function () { draw(true); if (mo) mo.disconnect(); });
  } catch (e) { /* storage blocked: the signed-out link stays */ }
})(${JSON.stringify(key)});`;
}
