/**
 * The Barcos page: the ship's parts one at a time, the 3D view (loaded only here), and the voyages step by step.
 * Without it the page shows every part and every step, one after the other.
 */
import type { Escena } from '../lib/barcos/mimosa';

const raiz = document.querySelector<HTMLElement>('[data-barcos]');
const todos = <T extends Element>(sel: string, en: ParentNode = document) => [...en.querySelectorAll<T>(sel)];

function partes(barco: HTMLElement) {
  const fichas = todos<HTMLElement>('[data-parte]', barco), botones = todos<HTMLButtonElement>('[data-ver]', barco), panel = barco.querySelector<HTMLElement>('[data-fichas]')!;
  let escena: Escena | null = null;
  const ver = (id: string) => {
    const ficha = id === 'abierto' ? 'entrepuente' : id, adentro = fichas.find((f) => f.dataset.parte === ficha)?.dataset.adentro !== undefined;
    for (const f of fichas) f.hidden = f.dataset.parte !== ficha;
    for (const b of botones) { const v = b.dataset.ver!; b.setAttribute('aria-pressed', String(v === 'barco' ? !adentro : v === 'abierto' ? adentro : v === ficha && id !== 'abierto')); }
    panel.scrollTop = 0; escena?.ir(id);
  };
  for (const b of botones) b.addEventListener('click', () => ver(b.dataset.ver!));
  ver('barco');
  const stage = barco.querySelector<HTMLElement>('[data-escena]')!, carga = barco.querySelector<HTMLElement>('[data-carga]')!;
  import('../lib/barcos/mimosa').then(({ montar }) => {
    escena = montar(stage, ver);
    barco.classList.add('en-3d');
    for (const b of todos<HTMLButtonElement>('[data-zoom]', barco)) b.addEventListener('click', () => escena!.acercar(Number(b.dataset.zoom)));
    const abierta = botones.find((b) => b.getAttribute('aria-pressed') === 'true' && b.dataset.ver !== 'barco'); // chosen while it loaded
    if (abierta) escena.ir(abierta.dataset.ver!, true);
  }).catch((e) => { console.error(e); carga.textContent = 'No se pudo dibujar el barco en 3D en este aparato. Esta es su imagen.'; });
}

function viajes(seccion: HTMLElement) {
  const elegir = todos<HTMLButtonElement>('[data-elegir]', seccion), paneles = todos<HTMLElement>('[data-viaje]', seccion);
  for (const panel of paneles) {
    const pasos = todos<HTMLElement>('[data-paso]', panel), puntos = todos<SVGCircleElement>('[data-punto]', panel), hecho = JSON.parse(panel.querySelector<SVGElement>('[data-mapa]')!.dataset.hecho!) as string[];
    const aqui = panel.querySelector<SVGCircleElement>('[data-aqui]')!, ruta = panel.querySelector<SVGPathElement>('[data-sailed]')!;
    const antes = panel.querySelector<HTMLButtonElement>('[data-antes]')!, sigue = panel.querySelector<HTMLButtonElement>('[data-sigue]')!, cuenta = panel.querySelector<HTMLElement>('[data-cuenta]')!;
    let n = 0;
    const mover = (k: number) => {
      n = Math.max(0, Math.min(pasos.length - 1, k));
      pasos.forEach((p, i) => { p.hidden = i !== n; }); puntos.forEach((c, i) => c.setAttribute('fill', i <= n ? '#fff' : '#3d6167'));
      ruta.setAttribute('d', hecho[n]); for (const a of ['cx', 'cy']) aqui.setAttribute(a, puntos[n].getAttribute(a)!);
      cuenta.textContent = `${n + 1} de ${pasos.length}`; antes.disabled = n === 0; sigue.disabled = n === pasos.length - 1;
    };
    antes.addEventListener('click', () => mover(n - 1)); sigue.addEventListener('click', () => mover(n + 1)); mover(0);
  }
  const abrir = (id: string) => { for (const p of paneles) p.hidden = p.dataset.viaje !== id; for (const b of elegir) b.setAttribute('aria-pressed', String(b.dataset.elegir === id)); };
  for (const b of elegir) b.addEventListener('click', () => abrir(b.dataset.elegir!));
  abrir(elegir[0].dataset.elegir!);
}

if (raiz) {
  raiz.classList.add('con-js');
  partes(raiz.querySelector<HTMLElement>('[data-barco]')!);
  viajes(raiz.querySelector<HTMLElement>('[data-viajes]')!);
}
