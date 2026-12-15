/**
 * Punta Cuevas · Puerto Madryn: where the Mimosa's settlers landed in 1865.
 * Local frame: x = East, z = South (no rotation), origin 80 m east and 25 m south of the park's
 * OSM point. Coastline, museum footprint, the boulevard, the promenade and every point feature from
 * OpenStreetMap; the low cliff's height, the caves and the dug hollows from photos; the monuments
 * drawn simplified (their real shape is not surveyed here). No cemetery.
 */
import * as THREE from 'three';
import { marco, desdeArriba, sur } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/punta-cuevas.json';

type EN = [number, number];
const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, wallMat, baseMat, outlined, polyline, roundArch, senda, rotulo, flagTex, mallas, objeto, FUENTES, FOTOS, camera } = c;
  const L = marco(0, [-80, -25]);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Punta_Cuevas_(Chubut)', 'Punta Cuevas (Chubut)')}» y «${A('https://es.wikipedia.org/wiki/Museo_del_Desembarco', 'Museo del Desembarco')}» (CC BY-SA 4.0), resumidos`,
    `costa, edificios, caminos y monumentos: ${A('https://www.openstreetmap.org/node/3202808367', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the coast and the low cliff (barranca) with its caves ---------- */
  // OSM coastline: land on the left of the line's direction
  const costa: EN[] = [[298.2, -8.6], [266.4, 12.8], [242.4, 15.3], [218.4, 17.0], [205.0, 29.5], [178.9, 32.0], [161.5, 44.9], [139.0, 46.5], [124.7, 54.6], [104.4, 53.8], [87.7, 49.5], [74.2, 49.9], [63.4, 49.9], [50.2, 53.3], [40.4, 49.7], [28.1, 49.2], [21.9, 41.5], [10.3, 45.6], [-2.8, 44.4], [-8.2, 57.5], [-14.2, 48.9], [-16.8, 48.9], [-11.7, 19.5], [-3.4, -11.0], [-3.0, -15.3], [-3.2, -30.6], [-6.5, -43.4], [-18.5, -71.5], [-20.5, -84.4], [-20.5, -97.6], [-18.3, -133.8]];
  const p = costa.map(L);
  world.add(polyline(p.map(([x, z]) => V(x, 0.02, z)), inkLine)); // the waterline
  { // the sea, tinted: the coastline closed far out in the gulf
    const mar = [...p, L([-400, -133.8]), L([-400, 420]), L([300, 420])];
    const geo = new THREE.ShapeGeometry(new THREE.Shape(mar.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xdde5e6, depthWrite: false })); m.position.y = 0.005; world.add(m);
  }
  const barranca = new THREE.Group(), barrancaLine = c.linea(), H = 3.2, ANCHO = 5;
  world.add(barranca);
  for (let i = 0; i < costa.length - 1; i++) {
    const [aE, aN] = costa[i], [bE, bN] = costa[i + 1], dE = bE - aE, dN = bN - aN, len = Math.hypot(dE, dN);
    if (aE > 65 || bE > 65) continue; // east of the point the shore is the city's promenade and its retaining wall, not the cliff
    const iE = -dN / len, iN = dE / len; // inland (left of the line)
    const [x0, z0] = L([aE + iE * 3, aN + iN * 3]), [x1, z1] = L([bE + iE * 3, bN + iN * 3]);
    const caja = outlined(new THREE.BoxGeometry(len + 0.6, H, ANCHO), baseMat, barrancaLine);
    caja.position.set((x0 + x1) / 2 + (L([iE * ANCHO / 2, iN * ANCHO / 2])[0] - L([0, 0])[0]), H / 2, (z0 + z1) / 2 + (L([iE * ANCHO / 2, iN * ANCHO / 2])[1] - L([0, 0])[1]));
    caja.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    barranca.add(caja);
  }
  // sea caves on the beach below the park (photos): dark arches on the cliff face, facing the sea
  for (const [E, N, w] of [[-12.6, 25, 3.2], [-9.2, 8, 2.4], [-5.5, -3, 3.6], [-4.2, -24, 2.6]] as [number, number, number][]) {
    const g = new THREE.Group(), s = roundArch(w, w * 0.75);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 6), new THREE.MeshBasicMaterial({ color: 0x4d5557, side: THREE.DoubleSide }));
    g.add(m); g.add(polyline(s.getPoints(6), barrancaLine, true));
    const [x, z] = L([E + 3, N]); // on the cliff face, 3 m inland of the waterline
    g.position.set(x - 0.05, 0, z);
    g.rotation.y = -Math.PI / 2; // the west shore faces west (−x)
    barranca.add(g);
  }

  /* ---------- the caves dug by the settlers: hollows on the clifftop, fenced (photos) ---------- */
  const cuevas = new THREE.Group(), cuevasLine = c.linea();
  world.add(cuevas);
  {
    const [cx, cz] = L([6, 0]);
    for (const [dx, dz, r] of [[0, 0, 2.2], [3.8, 3.2, 1.7], [-1.5, 5.0, 1.5]] as [number, number, number][]) {
      const h = outlined(new THREE.CylinderGeometry(r, r * 0.8, 1.2, 10, 1, true), baseMat, cuevasLine, 40);
      h.position.set(cx + dx, H - 0.55, cz + dz); cuevas.add(h);
    }
    const valla: THREE.Vector3[] = [];
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; valla.push(V(cx + 1.2 + 6.5 * Math.cos(a), H + 0.9, cz + 2.5 + 5.5 * Math.sin(a))); }
    cuevas.add(polyline(valla, cuevasLine, true));
    for (const v of valla) cuevas.add(polyline([v.clone().setY(H), v], cuevasLine));
  }

  /* ---------- the museum (opened 2001), from its OSM footprint ---------- */
  const museo = new THREE.Group(), museoLine = c.linea();
  world.add(museo);
  {
    const huella: EN[] = [[18.3, -95.0], [20.7, -75.6], [16.4, -75.1], [16.6, -71.9], [10.1, -71.1], [9.7, -75.0], [8.1, -75.4], [5.7, -76.6], [4.6, -78.7], [4.7, -81.1], [6.0, -83.2], [7.9, -84.3], [7.3, -89.0], [2.2, -88.9], [2.1, -94.5], [4.7, -96.8], [6.7, -101.9], [9.5, -102.0], [14.9, -97.6], [15.1, -94.5]];
    const s = new THREE.Shape(huella.map(L).map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 4.5, bevelEnabled: false }).rotateX(-Math.PI / 2);
    museo.add(outlined(geo, wallMat, museoLine));
  }

  /* ---------- monuments, flags, the boulevard ---------- */
  const monLine = c.linea(), monumentos = new THREE.Group();
  world.add(monumentos);
  { // Monumento a los Galeses: only its position is known here (OSM); a plain marker
    const [x, z] = L([45.3, -28.3]);
    const m = outlined(new THREE.CylinderGeometry(0.6, 0.8, 1.6, 6), baseMat, monLine); m.position.set(x, 0.8, z); monumentos.add(m);
  }
  const tehuelche = new THREE.Group(), tehLine = c.linea();
  world.add(tehuelche);
  { // Monumento al Indio Tehuelche (1965), on its round lawn: drawn as a plinth and a tall figure, simplified
    const [x, z] = L([186, -4]);
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; ring.push(V(x + 13 * Math.cos(a), 0.03, z + 8 * Math.sin(a))); }
    world.add(polyline(ring, softLine, true));
    const b = outlined(new THREE.BoxGeometry(3, 2.5, 3), baseMat, tehLine); b.position.set(x, 1.25, z); tehuelche.add(b);
    const f = outlined(new THREE.CylinderGeometry(0.5, 0.8, 5, 6), wallMat, tehLine); f.position.set(x, 5, z); tehuelche.add(f);
    const h = outlined(new THREE.SphereGeometry(0.5, 6, 4), wallMat, tehLine); h.position.set(x, 7.9, z); tehuelche.add(h);
  }
  // the three flags at the viewpoint (OSM): Argentina, Wales, Aonikenk-Mapuche (this one as a plain pole: its colours are not given here)
  const banderas: THREE.Mesh[] = [];
  {
    const argentina = flagTex((k, w, h) => { k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3); k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill(); });
    const gales = flagTex((k, w, h) => { k.fillStyle = '#fff'; k.fillRect(0, 0, w, h / 2); k.fillStyle = '#00a651'; k.fillRect(0, h / 2, w, h / 2); k.fillStyle = '#d30731'; k.beginPath(); k.ellipse(w / 2, h / 2, 70, 34, 0, 0, Math.PI * 2); k.fill(); });
    for (const [E, N, tex] of [[92.7, 17.5, argentina], [90.4, 15.2, gales], [95.9, 19.3, null]] as [number, number, THREE.Texture | null][]) {
      const [x, z] = L([E, N]);
      world.add(polyline([V(x, 0, z), V(x, 9, z)], inkLine));
      if (!tex) continue;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.15), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      f.position.set(x + 0.9, 8.3, z); world.add(f); banderas.push(f);
    }
  }
  senda(([[-51.0, -422.7], [-23.2, -379.8], [6.5, -312.0], [17.4, -256.2], [22.8, -193.4], [24.2, -113.6], [28.5, -89.4], [34.0, -74.2], [43.4, -59.1], [76.7, -22.0], [112.0, 9.8], [126.9, 18.3], [137.0, 19.4], [149.6, 16.4], [170.8, -5.7], [188.6, -13.4], [199.5, -10.9]] as EN[]).map(L), 8, inkLine); // Boulevard Brown
  { const [x, z] = L([28, -140]); const r = rotulo('Boulevard Almirante Brown', x + 9, z, 2.2, true); r.position.y = 0.3; r.material.opacity = 0.7; }
  senda(([[108.3, 19.3], [116.8, 25.5], [133.2, 27.5], [149.2, 27.8], [167.9, 20.0], [183.4, 11.4], [208.6, -5.8], [241.3, -22.8]] as EN[]).map(L), 3); // promenade above the retaining wall
  { const [x, z] = L([-60, 10]); const r = rotulo('golfo Nuevo', x, z, 4, true); r.position.y = 0.4; r.material.opacity = 0.6; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'barranca', tipo: 'sector', nombre: 'La barranca y las cuevas', linea: barrancaLine, hits: mallas(barranca), vuelo: { target: V(L([-8, 5])[0], 1.5, L([-8, 5])[1]), pos: V(L([-60, 15])[0], 8, L([-60, 15])[1]) },
    ficha: () => `<div class="kicker">Sector</div><h1>La barranca y las cuevas</h1>
  <p>La punta debe su nombre a las cuevas naturales que el mar abrió en la roca de la barranca baja. Como se inundan con la marea alta, se cuenta que los colonos cavaron otras en el lugar.</p>
  <p>Aquí estuvo el primer asentamiento galés de la Patagonia: tras desembarcar del velero <i>Mimosa</i> el 28 de julio de 1865, los colonos vivieron en las cuevas y en refugios improvisados antes de seguir hacia el valle del Chubut, donde fundaron Rawson el 15 de septiembre de ese año.</p>
  <p class="ph">La altura de la barranca y la ubicación de las cuevas en la vista son aproximadas (fotos).</p>
  ${FOTOS(3)}${FUENTE}`,
  });
  objeto({
    id: 'cuevas', tipo: 'sector', nombre: 'Cuevas cavadas (Parque Histórico)', linea: cuevasLine, hits: mallas(cuevas), vuelo: { target: V(L([7, 2])[0], 3, L([7, 2])[1]), pos: V(L([30, 30])[0], 14, L([30, 30])[1]) },
    ficha: () => `<div class="kicker">Sector</div><h1>Las cuevas del Parque Histórico</h1>
  <p>Algunas de las cuevas se conservan y están protegidas por el Parque Histórico Punta Cuevas, con un cerco alrededor.</p>
  <p class="ph">Su forma y su ubicación en la vista son aproximadas (fotos).</p>
  ${FOTOS(2)}${FUENTE}`,
  });
  objeto({
    id: 'museo', tipo: 'edificio', nombre: 'Museo del Desembarco', linea: museoLine, hits: mallas(museo), vuelo: { target: V(L([11, -86])[0], 2, L([11, -86])[1]), pos: V(L([60, -70])[0], 14, L([60, -70])[1]) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Museo del Desembarco</h1>
  <dl class="datos"><dt>Inauguración</dt><dd>25 de mayo de 2001</dd></dl>
  <p>Cuenta la historia del desembarco de los 153 colonos galeses del <i>Mimosa</i>, sus antecedentes y el desarrollo posterior de la colonia. La planta viene de OpenStreetMap; la altura es estimada.</p>
  ${FOTOS(2)}${FUENTE}`,
  });
  objeto({
    id: 'monumento-galeses', tipo: 'monumento', nombre: 'Monumento a los Galeses', linea: monLine, hits: mallas(monumentos), vuelo: { target: V(L([45, -28])[0], 1, L([45, -28])[1]), pos: V(L([75, -10])[0], 10, L([75, -10])[1]) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monumento a los Galeses</h1>
  <p>OpenStreetMap lo ubica dentro del parque. Todavía no tenemos una fuente abierta sobre su forma ni su historia: en la vista es solo una marca de su lugar.</p>
  ${FUENTE}`,
  });
  objeto({
    id: 'tehuelche', tipo: 'monumento', nombre: 'Monumento al Indio Tehuelche', linea: tehLine, hits: mallas(tehuelche), vuelo: { target: V(L([186, -4])[0], 4, L([186, -4])[1]), pos: V(L([215, 25])[0], 12, L([215, 25])[1]) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monumento al Indio Tehuelche</h1>
  <p>Se levantó en 1965, para el Centenario de la colonia galesa, cerca de la punta; por él el lugar también se llama Punta del Indio.</p>
  <p class="ph">Dibujado de forma simplificada: un pedestal y una figura.</p>
  ${FOTOS(2)}${FUENTE}`,
  });

  const [ox, oz] = L([60, -20]);
  return {
    toca: 'Tocá la barranca, las cuevas, el museo o un monumento.',
    vistas: {
      mar: { nombre: 'Desde el mar', target: V(L([10, -10])[0], 2, L([10, -10])[1]), pos: V(L([-110, 60])[0], 22, L([-110, 60])[1]) },
      punta: { nombre: 'La punta', target: V(L([70, 10])[0], 2, L([70, 10])[1]), pos: V(L([140, 120])[0], 45, L([140, 120])[1]) },
      planta: { nombre: 'Planta', ...desdeArriba([ox, oz], 470, sur()) },
    },
    relieve: { datos: terreno, eje: 0, d: [-80, -25], lado: 800 },
    vistaInicial: 'mar',
    intro: { target: V(L([10, -10])[0], 3, L([10, -10])[1]), pos: V(L([-220, 140])[0], 40, L([-220, 140])[1]) },
    limites: { x: [-140, 220], z: [-120, 160] }, distancia: [12, 500], enfoque: { d: 25, h: 20 },
    animar: () => { for (const f of banderas) f.lookAt(camera.position.x, f.position.y, camera.position.z); },
    inicio: () => `<div class="kicker">Lugar · Puerto Madryn, Chubut</div><h1>Punta Cuevas</h1>
  <p>Cabo del golfo Nuevo al sur de Puerto Madryn (en galés, Penrhyn yr Ogofâu). Aquí desembarcaron del velero <i>Mimosa</i> los colonos galeses el 28 de julio de 1865, y aquí estuvo su primer asentamiento. Hoy es el Parque Histórico Punta Cuevas, con el Museo del Desembarco.</p>
  <p>Donde los galeses izaron su bandera hoy flamea una argentina.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la barranca, las cuevas, el museo o los monumentos. La costa, el museo, los caminos y los monumentos vienen de OpenStreetMap. La altura de la barranca y las cuevas salen de fotos: su ubicación es aproximada. Los monumentos están dibujados de forma simplificada.</p>
  ${FUENTE}`,
  };
}
