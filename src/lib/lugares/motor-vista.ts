/**
 * Lugares engine, part two: the cemetery's squares, the side panel, and the
 * navigation (a limited orbit, view buttons, a glide to what is chosen, a short opening glide).
 * It only reads the place's Sitio. The page supplies the stage (with [data-tip], [data-vistas],
 * [data-volver] and [data-toca] inside it) and the panel.
 */
import * as THREE from 'three';
import { aves } from './aves';
import { ballenas } from './ballenas';
import { entorno } from './entorno';
import { asentar } from './relieve';
import { fundir } from './fundir';
import { crearNoche } from './noche';
import { sombras } from './sombras';
import { azimutDe, haciaElSol, solDeFrente } from './sol';
import { esOscuro } from '../lectura';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { conjuntoDe, cuadros, type Punto } from './geo';
import { COLOR, crearContexto, type Contexto, type ObjetoEscena } from './motor-escena';
import { VISTAS as NOMBRES, type NombreVista, type Sitio, type Toma } from './tipos';

export type Construir = (c: Contexto) => Sitio;

interface Sq { id: string; fila: string; col: number; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }
type Hit = { sq: Sq; obj?: undefined } | { obj: ObjetoEscena; sq?: undefined } | null;

export function montar(stage: HTMLElement, panel: HTMLElement, construir: Construir) {
  const { GOLD, GOLD_DK, HI, INK } = COLOR;
  const ctx = crearContexto(stage);
  const { renderer, scene, camera, world, V, ruleLine, polyline, rotulo, objetos } = ctx;
  const sitio = construir(ctx);
  { const eje = sitio.eje ?? sitio.relieve?.eje ?? 0, { target: q, pos: p } = sitio.vistas.frente;
    ctx.sol.position.set(...haciaElSol(sitio.sol ?? solDeFrente(azimutDe(p.x - q.x, p.z - q.z, eje)), eje)).multiplyScalar(60); }
  // trees now, so that the ground is laid under them; grass and birds once it is
  const amb = sitio.ambiente ? entorno(ctx, sitio.ambiente, [sitio.vistas.frente, sitio.vistas.conjunto ?? conjuntoDe(sitio.vistas.frente, sitio.vistas.planta)], sitio.cementerio?.poligono) : null, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (sitio.relieve) { // a place with real ground gets room to zoom out to the whole block
    const L = sitio.relieve.lado;
    sitio.distancia = [sitio.distancia[0], Math.max(sitio.distancia[1], L * 1.1)];
    const lim = sitio.limites, m = L / 2;
    sitio.limites = { ...lim, x: [Math.min(lim.x[0], -m), Math.max(lim.x[1], m)], z: [Math.min(lim.z[0], -m), Math.max(lim.z[1], m)] };
  }
  const $ = <T extends HTMLElement>(sel: string) => stage.querySelector(sel) as T;
  const tip = $<HTMLElement>('[data-tip]'), volverBtn = $<HTMLButtonElement>('[data-volver]');
  $<HTMLElement>('[data-toca]').textContent = sitio.toca;
  // the same three views everywhere, in the same order; a place opens on the first
  const VISTAS: Record<NombreVista, Toma> = { frente: sitio.vistas.frente, conjunto: sitio.vistas.conjunto ?? conjuntoDe(sitio.vistas.frente, sitio.vistas.planta), planta: sitio.vistas.planta };
  const INICIAL: NombreVista = 'frente';
  $<HTMLElement>('[data-vistas]').innerHTML = (Object.keys(NOMBRES) as NombreVista[])
    .map((k) => `<button type="button" data-vista="${k}" aria-pressed="${k === INICIAL}">${NOMBRES[k]}</button>`).join('');

  /* ---------- squares ---------- */
  // A place without a cemetery (two chapels, say) has no squares or row labels. No tombs are drawn
  // until a cemetery's records arrive (the sample tombs were taken out on 2026-12-17).
  const CM = sitio.cementerio, CELL = CM?.celda ?? 1;
  const squares: Sq[] = [];
  const sqGeo = new THREE.PlaneGeometry(CELL - 0.4, CELL - 0.4);
  sqGeo.rotateX(-Math.PI / 2);
  for (const q of CM ? cuadros(CM) : []) {
    const mat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(sqGeo, mat);
    m.position.set(q.cx, 0.04, q.cz);
    world.add(m);
    const sq: Sq = { id: q.id, fila: q.fila, col: q.col, mesh: m };
    m.userData.sq = sq;
    squares.push(sq);
  }
  for (const sq of squares) {
    const p = sq.mesh.position, h = CELL / 2;
    world.add(polyline([[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => V(p.x + x, 0.025, p.z + z)), ruleLine, true));
  }
  // row letters and column numbers, faded out: only the hovered or chosen square's show, faintly
  const rotFila: Record<string, THREE.Sprite> = {}, rotCol: Record<number, THREE.Sprite> = {};
  if (CM) for (let r = 0; r < CM.nrow; r++) {
    const L = CM.filas[r], fila = squares.filter((s) => s.fila === L);
    if (fila.length) rotFila[L] = rotulo(L, Math.max(...fila.map((s) => s.mesh.position.x)) + CELL / 2 + CM.rotulo * 0.5, CM.z0 + r * CELL + CELL / 2, CM.rotulo);
  }
  if (CM) for (let col = 1; col <= CM.ncol; col++) {
    const cs = squares.filter((s) => s.col === col);
    if (cs.length) rotCol[col] = rotulo(String(col), CM.x1 - (col - 1) * CELL - CELL / 2, Math.max(...cs.map((s) => s.mesh.position.z)) + CELL / 2 + CM.rotulo * 0.55, CM.rotulo);
  }
  for (const sp of [...Object.values(rotFila), ...Object.values(rotCol)]) sp.material.opacity = 0;
  // real ground, when the place names a height grid: laid last, under everything built so far
  const terreno = sitio.relieve ? asentar(ctx, sitio.relieve, CM ? [CM.poligono.map(([x, z]) => [x, z] as Punto)] : []) : undefined, suelo = terreno?.suelo;
  // everything still is joined by material: the same picture in a few dozen draws (fundir.ts)
  const vivos = (sitio.vivos ?? []) as THREE.Object3D[];
  fundir(world, { objetos, vivos, fuera: [ctx.papel, ...(suelo ? [suelo] : [])] });
  amb?.sembrar(terreno?.h);
  const pajaros = amb && !quieto ? aves({ zona: sitio.ambiente!.zona, radio: 130, centro: [sitio.ambiente!.centro?.[0] ?? 0, sitio.vistas.frente.target.y, sitio.ambiente!.centro?.[1] ?? 0] }) : null, abre = performance.now(); if (pajaros) scene.add(pajaros.grupo);
  const cetaceo = sitio.mar && !quieto ? ballenas({ agua: sitio.mar }) : null; if (cetaceo) scene.add(cetaceo.grupo);
  // day/night mode (#605): follows site theme and can also be switched locally inside the viewer
  const noche = crearNoche(ctx, sitio);
  const modoBtns = [...stage.querySelectorAll<HTMLButtonElement>('[data-modo]')];
  const notaNoche = stage.querySelector<HTMLElement>('[data-nota-noche]');
  let overrideModo: boolean | null = null;
  // shadows, off unless the visitor ticks the box; the choice is kept for the next place
  const verSombras = sombras(ctx, { suelo, vivos, luz: () => noche.luzSombra() }), caja = stage.querySelector<HTMLInputElement>('[data-sombras]'), CLAVE = 'lugares:sombras';
  const aplicarModo = (osc: boolean) => {
    noche.aplicar(osc);
    for (const b of modoBtns) b.setAttribute('aria-pressed', String((b.dataset.modo === 'noche') === osc));
    if (notaNoche) notaNoche.hidden = !osc;
    stage.classList.toggle('es-noche', osc);
    if (caja?.checked) verSombras(true);
  };
  aplicarModo(esOscuro());
  for (const b of modoBtns) b.addEventListener('click', () => { overrideModo = b.dataset.modo === 'noche'; aplicarModo(overrideModo); });
  const alCambiarTema = () => { if (overrideModo === null) aplicarModo(esOscuro()); };
  document.addEventListener('amg:tema', alCambiarTema);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', alCambiarTema);
  const guardadas = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };
  if (caja) {
    caja.checked = guardadas();
    caja.addEventListener('change', () => { verSombras(caja.checked); try { localStorage.setItem(CLAVE, caja.checked ? '1' : '0'); } catch { /* private mode: not kept */ } });
    if (caja.checked) verSombras(true);
  }

  /* ---------- overlays and the panel ---------- */
  let hoverSq: Sq | null = null, hoverObj: ObjetoEscena | null = null, selSq: Sq | null = null, selObj: ObjetoEscena | null = null;
  function paint() {
    for (const sq of squares) {
      const m = sq.mesh.material;
      if (sq === selSq) { m.color.setHex(HI); m.opacity = 0.42; }
      else if (sq === hoverSq) { m.color.setHex(GOLD); m.opacity = 0.45; }
      else m.opacity = 0;
    }
    for (const o of objetos) o.linea.color.setHex(o === selObj ? HI : o === hoverObj ? GOLD_DK : INK);
  }
  const CERRAR = '<button type="button" class="cerrar" data-x aria-label="Cerrar">×</button>';
  function fichaCuadro(sq: Sq) {
    panel.innerHTML = `${CERRAR}<div class="kicker">Cementerio · cuadro</div><h1>${sq.id}</h1>
  <p>Todavía no hay tumbas registradas en este cuadro.</p>`;
  }
  panel.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-x]')) volver();
  });
  function elegir(hit: Hit) {
    selSq = hit?.sq ?? null; selObj = hit?.obj ?? null;
    if (selSq) fichaCuadro(selSq);
    else if (selObj) panel.innerHTML = CERRAR + selObj.ficha();
    else panel.innerHTML = sitio.inicio();
    paint();
  }

  /* ---------- navigation ---------- */
  const LIM = sitio.limites;
  if (sitio.distancia[1] * 1.5 > camera.far) { camera.far = sitio.distancia[1] * 1.5; camera.near = Math.max(camera.near, camera.far / 4000); camera.updateProjectionMatrix(); } // landscapes kilometres wide
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.08, minDistance: sitio.distancia[0], maxDistance: sitio.distancia[1],
    minPolarAngle: 0, maxPolarAngle: 1.545, screenSpacePanning: false, zoomToCursor: true,
  });
  controls.addEventListener('change', () => {
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, ...LIM.x); t.z = THREE.MathUtils.clamp(t.z, ...LIM.z); t.y = THREE.MathUtils.clamp(t.y, ...(LIM.y ?? [0, 4]));
  });
  type Vuelo = { curva?: (t: number) => number; t0: number; dur: number; fromT: THREE.Vector3; fromP: THREE.Vector3; toT: THREE.Vector3; toP: THREE.Vector3 };
  let vuelo: Vuelo | null = null, vistaActual: NombreVista = INICIAL;
  const v3 = (p: { x: number; y: number; z: number }) => V(p.x, p.y, p.z);
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function volarA(target: THREE.Vector3, pos: THREE.Vector3, dur = 0.9, curva?: (t: number) => number) {
    vuelo = { curva, t0: performance.now(), dur: dur * 1000, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target.clone(), toP: pos.clone() };
  }
  controls.addEventListener('start', () => { vuelo = null; }); // when the visitor takes over, the glide stops
  function irVista(nombre: NombreVista, dur?: number, curva?: (t: number) => number) {
    vistaActual = nombre;
    const v = VISTAS[nombre];
    volarA(v3(v.target), v3(v.pos), dur, curva);
    stage.querySelectorAll<HTMLElement>('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === nombre)));
  }
  function enfocar(sq: Sq) { // come closer to the square without changing the side it is seen from
    const t = sq.mesh.position.clone(), d = camera.position.clone().sub(controls.target);
    d.y = 0;
    if (d.lengthSq() < 1) d.set(1, 0, 0);
    d.normalize().multiplyScalar(sitio.enfoque.d);
    volarA(t, t.clone().add(d).setY(sitio.enfoque.h));
  }
  function volver() { elegir(null); irVista(vistaActual); }
  stage.querySelectorAll<HTMLElement>('[data-vista]').forEach((b) => { b.onclick = () => irVista(b.dataset.vista as NombreVista); });
  volverBtn.onclick = volver;

  /* ---------- choosing with a click (not a drag) ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), duenio = new Map<THREE.Object3D, ObjetoEscena>();
  for (const o of objetos) for (const m of o.hits) duenio.set(m, o);
  const targets: THREE.Object3D[] = [...duenio.keys(), ...squares.map((s) => s.mesh)];
  function pick(ev: { clientX: number; clientY: number }): Hit {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(targets, false)[0];
    if (!h) return null;
    return h.object.userData.sq ? { sq: h.object.userData.sq } : duenio.has(h.object) ? { obj: duenio.get(h.object)! } : null;
  }
  // the tooltip sits above right of the pointer; when it doesn't fit, below or to the left, always inside the stage
  function ponerTip(e: PointerEvent) {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = tip.offsetWidth, h = tip.offsetHeight, m = 6;
    let left = x + 12, top = y - h - 10;
    if (top < m) top = y + 18;
    if (left + w > r.width - m) left = x - 12 - w;
    tip.style.left = `${Math.max(m, Math.min(left, r.width - w - m))}px`;
    tip.style.top = `${Math.max(m, Math.min(top, r.height - h - m))}px`;
  }
  let down: { x: number; y: number; b: number; moved: boolean } | null = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, b: e.button, moved: false }; });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down.moved = true; stage.classList.add('arrastrando'); tip.hidden = true; }
      return;
    }
    const h = pick(e);
    hoverSq = h?.sq ?? null; hoverObj = h?.obj ?? null;
    paint();
    stage.classList.toggle('sobre', !!h);
    if (h) {
      tip.textContent = h.obj ? h.obj.nombre : `Cuadro ${h.sq.id}`;
      tip.hidden = false;
      ponerTip(e);
    } else tip.hidden = true;
  });
  const alSoltar = (e: PointerEvent) => {
    if (!down) return;
    const d = down;
    down = null;
    stage.classList.remove('arrastrando');
    if (d.moved || d.b !== 0 || e.target !== renderer.domElement) return;
    const h = pick(e);
    elegir(h);
    if (h?.sq) enfocar(h.sq);
    else if (h?.obj?.vuelo) volarA(v3(h.obj.vuelo.target), v3(h.obj.vuelo.pos));
  };
  addEventListener('pointerup', alSoltar);
  renderer.domElement.addEventListener('pointerleave', () => { hoverSq = null; hoverObj = null; tip.hidden = true; paint(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && (selSq || selObj)) volver(); });

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  // opening: a short glide that slows down gently (none if the visitor asked for less motion)
  const V0 = VISTAS[INICIAL];
  camera.position.copy(v3(quieto ? V0.pos : sitio.intro.pos));
  controls.target.copy(v3(quieto ? V0.target : sitio.intro.target));
  controls.update();
  if (!quieto) irVista(INICIAL, 1.8, easeOut);
  let cerca = true; new IntersectionObserver(([x]) => { cerca = x.isIntersecting; }).observe(stage); // off screen it rests
  renderer.setAnimationLoop(() => {
    if (!cerca) return;
    if (vuelo) {
      const u = Math.min(1, (performance.now() - vuelo.t0) / vuelo.dur), k = (vuelo.curva ?? ease)(u);
      controls.target.lerpVectors(vuelo.fromT, vuelo.toT, k);
      camera.position.lerpVectors(vuelo.fromP, vuelo.toP, k);
      if (u >= 1) vuelo = null;
    }
    controls.update();
    sitio.animar?.();
    if (!quieto) { const s = (performance.now() - abre) / 1000; amb?.mover(s); pajaros?.mover(s); cetaceo?.mover(s, camera); }
    volverBtn.hidden = !(selSq || selObj);
    const act = hoverSq ?? selSq, f = act?.fila, c = act?.col; // letters and numbers fade
    for (const [k, sp] of Object.entries(rotFila)) { const m = sp.material; m.opacity += ((k === f ? 0.5 : 0) - m.opacity) * 0.15; }
    for (const [k, sp] of Object.entries(rotCol)) { const m = sp.material; m.opacity += ((+k === c ? 0.5 : 0) - m.opacity) * 0.15; }
    renderer.render(scene, camera);
  });
  elegir(null);
  return { squares, objetos, elegir, enfocar, irVista, verSombras };
}
