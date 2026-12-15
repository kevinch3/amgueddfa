/**
 * Lugares engine, part two: the cemetery's squares and sample tombs, the side panel, and the
 * navigation (a limited orbit, view buttons, a glide to what is chosen, a short opening glide).
 * It only reads the place's Sitio. The page supplies the stage (with [data-tip], [data-vistas],
 * [data-volver] and [data-toca] inside it) and the panel.
 */
import * as THREE from 'three';
import { asentar } from './relieve';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cuadros, inside, rng, type Punto } from './geo';
import { COLOR, crearContexto, type Contexto, type ObjetoEscena } from './motor-escena';
import type { Sitio } from './tipos';

export type Construir = (c: Contexto) => Sitio;

interface Tumba { sq: Sq; tipo: Tipo; line: THREE.LineBasicMaterial; obj: THREE.Group; n: number }
interface Sq { id: string; fila: string; col: number; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; tumbas: Tumba[] }
type Tipo = 'lápida' | 'pilar' | 'obelisco';
type Hit = { sq: Sq; obj?: undefined } | { obj: ObjetoEscena; sq?: undefined } | null;

export function montar(stage: HTMLElement, panel: HTMLElement, construir: Construir) {
  const { GOLD, GOLD_DK, HI, INK } = COLOR;
  const ctx = crearContexto(stage);
  const { renderer, scene, camera, world, V, wallMat, ruleLine, outlined, polyline, roundArch, rotulo, objetos } = ctx;
  const sitio = construir(ctx);
  if (sitio.relieve) { // a place with real ground gets a view of the whole block, and room to zoom out to it
    const L = sitio.relieve.lado;
    if (!sitio.relieve.sinVista) sitio.vistas.relieve = { nombre: 'Relieve', target: V(0, 0, 0), pos: V(L * 0.42, L * 0.36, L * 0.56) };
    sitio.distancia = [sitio.distancia[0], Math.max(sitio.distancia[1], L * 1.1)];
    const lim = sitio.limites, m = L / 2;
    sitio.limites = { ...lim, x: [Math.min(lim.x[0], -m), Math.max(lim.x[1], m)], z: [Math.min(lim.z[0], -m), Math.max(lim.z[1], m)] };
  }
  const $ = <T extends HTMLElement>(sel: string) => stage.querySelector(sel) as T;
  const tip = $<HTMLElement>('[data-tip]'), volverBtn = $<HTMLButtonElement>('[data-volver]');
  $<HTMLElement>('[data-toca]').textContent = sitio.toca;
  $<HTMLElement>('[data-vistas]').innerHTML = Object.entries(sitio.vistas)
    .map(([k, v]) => `<button type="button" data-vista="${k}" aria-pressed="${k === sitio.vistaInicial}">${v.nombre}</button>`).join('');

  /* ---------- squares and tombs (SAMPLES) ---------- */
  // A place without a cemetery (two chapels, say) has no squares, tombs or row labels.
  const CM = sitio.cementerio, CELL = CM?.celda ?? 1;
  const R = rng(CM?.semilla ?? 0), TIPOS: Tipo[] = ['lápida', 'lápida', 'lápida', 'pilar', 'obelisco'];
  const squares: Sq[] = [], tombs: Tumba[] = [];
  const sqGeo = new THREE.PlaneGeometry(CELL - 0.4, CELL - 0.4);
  sqGeo.rotateX(-Math.PI / 2);
  function stone(tipo: Tipo, line: THREE.LineBasicMaterial, verja: boolean) {
    const g = new THREE.Group();
    const a = (geo: THREE.BufferGeometry, y: number, r = 0) => { const o = outlined(geo, wallMat, line); o.position.set(0, y, 0); o.rotation.y = r; g.add(o); };
    if (tipo === 'lápida') { const geo = new THREE.ExtrudeGeometry(roundArch(0.75, 1.05), { depth: 0.14, bevelEnabled: false, curveSegments: 3 }); geo.translate(0, 0, -0.07); a(geo, 0); }
    if (tipo === 'pilar') { a(new THREE.BoxGeometry(0.75, 0.3, 0.75), 0.15); a(new THREE.BoxGeometry(0.52, 0.9, 0.52), 0.75); a(new THREE.BoxGeometry(0.66, 0.12, 0.66), 1.26); a(new THREE.ConeGeometry(0.4, 0.35, 4), 1.5, Math.PI / 4); }
    if (tipo === 'obelisco') { a(new THREE.BoxGeometry(0.6, 0.35, 0.6), 0.17); a(new THREE.BoxGeometry(0.42, 0.5, 0.42), 0.6); a(new THREE.CylinderGeometry(0.1, 0.18, 1.5, 4), 1.6, Math.PI / 4); }
    g.add(polyline([[-0.45, 0.15], [0.45, 0.15], [0.45, 2.05], [-0.45, 2.05]].map(([x, z]) => V(x, 0.03, z)), line, true));
    if (verja) {
      const q = [[-0.6, -0.35], [0.6, -0.35], [0.6, 2.2], [-0.6, 2.2]];
      g.add(polyline(q.map(([x, z]) => V(x, 0.7, z)), line, true));
      for (const [x, z] of q) g.add(polyline([V(x, 0, z), V(x, 0.7, z)], line));
    }
    return g;
  }
  const colsSlot = Math.max(2, Math.floor(CELL / 4));
  for (const q of CM ? cuadros(CM) : []) {
    const mat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(sqGeo, mat);
    m.position.set(q.cx, 0.04, q.cz);
    world.add(m);
    const sq: Sq = { id: q.id, fila: q.fila, col: q.col, mesh: m, tumbas: [] };
    m.userData.sq = sq;
    squares.push(sq);
    if (R() < CM!.densidad(q.cx, q.cz)) {
      const n = 1 + Math.floor(R() * CM!.maxTumbas);
      for (let i = 0; i < n; i++) {
        const tipo = TIPOS[Math.floor(R() * TIPOS.length)], line = new THREE.LineBasicMaterial({ color: INK });
        const verja = R() < 0.25, px = q.x0 + 1.0 + (Math.floor(i / 3) % colsSlot) * 4.0, pz = q.z0 + ((i % 3) + 0.5) * CELL / 3;
        if (!inside([px, pz + 1], CM!.poligono) || (CM!.libre && !CM!.libre(px, pz + 1))) continue; // never on paths, fenced areas or outside the boundary
        const s = stone(tipo, line, verja);
        s.rotation.y = Math.PI / 2; // they face +x (the front of the place)
        s.position.set(px, 0, pz);
        world.add(s);
        s.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.sq = sq; });
        const t: Tumba = { sq, tipo, line, obj: s, n: sq.tumbas.length + 1 };
        sq.tumbas.push(t);
        tombs.push(t);
      }
    }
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
  if (sitio.relieve) asentar(ctx, sitio.relieve, CM ? [CM.poligono.map(([x, z]) => [x, z] as Punto)] : []);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 4), new THREE.MeshBasicMaterial({ color: HI }));
  marker.rotation.x = Math.PI;
  marker.visible = false;
  world.add(marker);

  /* ---------- overlays and the panel ---------- */
  let hoverSq: Sq | null = null, hoverObj: ObjetoEscena | null = null, selSq: Sq | null = null, selObj: ObjetoEscena | null = null, selTomb: Tumba | null = null;
  function paint() {
    for (const sq of squares) {
      const m = sq.mesh.material;
      if (sq === selSq) { m.color.setHex(HI); m.opacity = 0.42; }
      else if (sq === hoverSq) { m.color.setHex(GOLD); m.opacity = 0.45; }
      else if (sq.tumbas.length) { m.color.setHex(GOLD); m.opacity = 0.16; }
      else m.opacity = 0;
    }
    for (const o of objetos) o.linea.color.setHex(o === selObj ? HI : o === hoverObj ? GOLD_DK : INK);
    for (const t of tombs) t.line.color.setHex(t === selTomb ? HI : INK);
    if (selTomb) { const p = selTomb.obj.position; marker.position.set(p.x, 3, p.z); marker.visible = true; } else marker.visible = false;
  }
  const ico: Record<Tipo, string> = {
    'lápida': '<path d="M4 24V10a7 7 0 0 1 14 0v14z"/>',
    'pilar': '<path d="M4 24h14v-3H4zM6 21V9h10v12M5 9h12M7 9l4-4 4 4"/>',
    'obelisco': '<path d="M8 24l1.5-18L11 2l1.5 4L14 24zM5 24h12"/>',
  };
  const svg = (t: Tipo) => `<svg class="ico" viewBox="0 0 22 26" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">${ico[t]}</svg>`;
  const CERRAR = '<button type="button" class="cerrar" data-x aria-label="Cerrar">×</button>';
  function fichaCuadro(sq: Sq) {
    const lista = sq.tumbas.length
      ? `<ul class="tumbas">${sq.tumbas.map((t, i) => `<li><button type="button" data-t="${i}" class="${t === selTomb ? 'activa' : ''}">${svg(t.tipo)}
    <span><span class="n">Tumba ${sq.id}-${t.n} <span class="ph">(ejemplo)</span></span><span class="d">[nombre] · [años]</span></span></button></li>`).join('')}</ul>`
      : '<p class="ph">Sin tumbas registradas en este cuadro todavía.</p>';
    panel.innerHTML = `${CERRAR}<div class="kicker">Cementerio · cuadro</div><h1>${sq.id}</h1>
  <p>${sq.tumbas.length} ${sq.tumbas.length === 1 ? 'tumba registrada' : 'tumbas registradas'} <span class="ph">(datos de ejemplo)</span></p>
  <h2>Tumbas</h2>${lista}
  <h2>Fotos del cuadro</h2><div class="fotos">${'<div class="foto">foto</div>'.repeat(sq.tumbas.length ? 3 : 1)}</div>
  <h2>Historia</h2><p class="ph">[Lo que se sepa de quienes están acá: familia, llegada, relación con el Eisteddfod.]</p>`;
  }
  panel.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-x]')) { volver(); return; }
    const li = el.closest<HTMLElement>('[data-t]');
    if (li && selSq) { const t = selSq.tumbas[+li.dataset.t!]; selTomb = selTomb === t ? null : t; paint(); fichaCuadro(selSq); }
  });
  function elegir(hit: Hit) {
    selTomb = null; selSq = hit?.sq ?? null; selObj = hit?.obj ?? null;
    if (selSq) fichaCuadro(selSq);
    else if (selObj) panel.innerHTML = CERRAR + selObj.ficha();
    else panel.innerHTML = sitio.inicio();
    paint();
  }

  /* ---------- navigation ---------- */
  const VISTAS = sitio.vistas, LIM = sitio.limites;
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
  let vuelo: Vuelo | null = null, vistaActual = sitio.vistaInicial;
  const v3 = (p: { x: number; y: number; z: number }) => V(p.x, p.y, p.z);
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function volarA(target: THREE.Vector3, pos: THREE.Vector3, dur = 0.9, curva?: (t: number) => number) {
    vuelo = { curva, t0: performance.now(), dur: dur * 1000, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target.clone(), toP: pos.clone() };
  }
  controls.addEventListener('start', () => { vuelo = null; }); // when the visitor takes over, the glide stops
  function irVista(nombre: string, dur?: number, curva?: (t: number) => number) {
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
  stage.querySelectorAll<HTMLElement>('[data-vista]').forEach((b) => { b.onclick = () => irVista(b.dataset.vista!); });
  volverBtn.onclick = volver;

  /* ---------- choosing with a click (not a drag) ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), duenio = new Map<THREE.Object3D, ObjetoEscena>();
  for (const o of objetos) for (const m of o.hits) duenio.set(m, o);
  const targets: THREE.Object3D[] = [...duenio.keys(), ...squares.map((s) => s.mesh), ...tombs.flatMap((t) => { const a: THREE.Object3D[] = []; t.obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) a.push(o); }); return a; })];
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
      tip.textContent = h.obj ? h.obj.nombre : `Cuadro ${h.sq.id} · ${h.sq.tumbas.length} ${h.sq.tumbas.length === 1 ? 'tumba' : 'tumbas'}`;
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
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, V0 = VISTAS[sitio.vistaInicial];
  camera.position.copy(v3(quieto ? V0.pos : sitio.intro.pos));
  controls.target.copy(v3(quieto ? V0.target : sitio.intro.target));
  controls.update();
  if (!quieto) irVista(sitio.vistaInicial, 1.8, easeOut);
  renderer.setAnimationLoop(() => {
    if (vuelo) {
      const u = Math.min(1, (performance.now() - vuelo.t0) / vuelo.dur), k = (vuelo.curva ?? ease)(u);
      controls.target.lerpVectors(vuelo.fromT, vuelo.toT, k);
      camera.position.lerpVectors(vuelo.fromP, vuelo.toP, k);
      if (u >= 1) vuelo = null;
    }
    controls.update();
    sitio.animar?.();
    volverBtn.hidden = !(selSq || selObj);
    const act = hoverSq ?? selSq, f = act?.fila, c = act?.col; // letters and numbers fade
    for (const [k, sp] of Object.entries(rotFila)) { const m = sp.material; m.opacity += ((k === f ? 0.5 : 0) - m.opacity) * 0.15; }
    for (const [k, sp] of Object.entries(rotCol)) { const m = sp.material; m.opacity += ((+k === c ? 0.5 : 0) - m.opacity) * 0.15; }
    if (marker.visible) marker.position.y = 3 + Math.sin(performance.now() / 300) * 0.2;
    renderer.render(scene, camera);
  });
  elegir(null);
  return { squares, objetos, elegir, enfocar, irVista };
}
