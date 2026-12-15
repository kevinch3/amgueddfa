/**
 * Monumento a los Colonos Galeses («Monumento a la Galesa»), costanera of Puerto Madryn.
 * Local frame: x = East, z = South, the origin at OpenStreetMap's memorial point (node 4110055084). The
 * monument's sizes (the 3 m bronze woman, the 4.50 m relief, 10 m in all) come from Wikipedia; its form (a
 * white wedge rising to the figure, the relief on its side) and which way it faces come from Commons photos
 * (approximate). The fenced plot, the paved area, the two flagpoles, the streets and the coast come from
 * OpenStreetMap. No cemetery.
 */
import * as THREE from 'three';
import type { Punto } from '../geo';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import { desdeArriba, sur } from '../geo';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const L = ([e, n]: Punto): Punto => [e, -n];

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, outlined, polyline, senda, rotulo, flagTex, mallas, objeto, FUENTES, FOTOS } = c;
  const FUENTE = FUENTES([
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Puerto_Madryn', 'Puerto Madryn')}» y «${A('https://es.wikipedia.org/wiki/Luis_Perlotti', 'Luis Perlotti')}» (CC BY-SA 4.0), resumidos`,
    `ubicación, cerco, banderas, calles y costa: ${A('https://www.openstreetmap.org/node/4110055084', 'OpenStreetMap')} (ODbL)`,
    `forma: fotos de ${A('https://commons.wikimedia.org/wiki/File:2024_Monumento_a_los_Colonos_Galeses_-_Puerto_Madryn_-_by_2eight_-_7DS7720.jpg', 'Stefan Brending (2eight)')} (CC BY-SA 3.0 DE) y ${A('https://commons.wikimedia.org/wiki/File:Monumento_a_los_Colonos_Galeses.jpg', 'BiblioSur')} (CC BY-SA 4.0) en Wikimedia Commons`,
  ]);

  /* ---------- the monument: a white wedge, the bronze relief on its side, the woman on top ---------- */
  const monumento = new THREE.Group(), linea = c.linea();
  world.add(monumento);
  const blanco = new THREE.MeshLambertMaterial({ color: 0xf3f0e8 }), bronce = new THREE.MeshLambertMaterial({ color: 0x5f6b5e });
  const LARGO = 15, ALTO = 7, ANCHO = 3, X0 = -5; // the wedge (photos, approximate); 7 m plus the 3 m figure make Wikipedia's 10 m
  {
    const perfil = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(LARGO, 0), new THREE.Vector2(1.6, ALTO), new THREE.Vector2(0, ALTO)]);
    monumento.add(outlined(new THREE.ExtrudeGeometry(perfil, { depth: ANCHO, bevelEnabled: false }).translate(X0, 0, -ANCHO / 2), blanco, linea));
    // the relief, 4.50 m long and 2.50 to 1.60 m high (Wikipedia), on the south face
    const relieve = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(4.5, 0), new THREE.Vector2(4.5, 1.6), new THREE.Vector2(0, 2.5)]);
    monumento.add(outlined(new THREE.ExtrudeGeometry(relieve, { depth: 0.15, bevelEnabled: false }).translate(X0 + 2.2, 1.0, ANCHO / 2), bronce, linea));
    for (let k = 0; k < 9; k++) { // the figures, as plain strokes
      const x = X0 + 2.6 + k * 0.47, h = 1.25 + (k % 3) * 0.18 - k * 0.04;
      monumento.add(polyline([V(x, 1.15, ANCHO / 2 + 0.16), V(x, 1.15 + h, ANCHO / 2 + 0.16)], linea));
    }
    // the woman, 3 m, her cloth moved by the wind (simplified)
    const f = (geo: THREE.BufferGeometry) => monumento.add(outlined(geo, bronce, linea));
    const cx = X0 + 0.8;
    f(new THREE.CylinderGeometry(0.32, 0.55, 2.3, 8).translate(cx, ALTO + 1.15, 0));
    f(new THREE.ConeGeometry(0.4, 1.4, 6).rotateZ(Math.PI / 2.4).translate(cx + 0.55, ALTO + 1.2, 0)); // the cloth in the wind
    f(new THREE.SphereGeometry(0.26, 8, 6).translate(cx, ALTO + 2.6, 0));
  }

  /* ---------- the fenced plot, the paved area, the flags ---------- */
  const cerco: Punto[] = [[-6.4, -2.4], [-6.3, -11.5], [0.4, -8.3], [4.3, -5.4], [7.5, -2.1], [12.4, 0.1], [14.6, 5.6], [9.1, 11.8], [4.7, 8.4], [-5.3, 6.7], [-10.4, 1.7]];
  {
    const pts = cerco.map(L).map(([x, z]) => V(x, 1.4, z));
    world.add(polyline(pts, softLine, true), polyline(pts.map((p) => V(p.x, 0.1, p.z)), softLine, true));
    for (const p of pts) world.add(polyline([V(p.x, 0, p.z), p], softLine));
  }
  const paseo: Punto[] = [[-19.3, 11.3], [-23.0, 18.1], [-27.0, 16.3], [-31.7, 26.0], [-28.1, 29.9], [-35.8, 29.0], [-43.5, 25.6], [-29.7, -3.7], [-18.3, -27.8], [-9.2, -47.1], [-3.8, -44.9], [-0.8, -39.6], [-1.4, -34.0], [1.5, -28.1], [6.8, -24.5], [15.0, -24.0], [21.5, -27.2], [27.1, -24.2], [31.7, -21.5], [29.5, -10.7], [20.3, 13.0], [9.2, 32.6], [2.7, 40.4], [-0.9, 37.5], [-7.8, 34.0], [-3.8, 25.7], [0.9, 23.2], [-16.2, 12.8]];
  {
    const sh = new THREE.Shape(paseo.map(([e, n]) => new THREE.Vector2(e, n)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe3ddd0 }));
    m.position.y = 0.01; world.add(m);
    world.add(polyline(paseo.map(L).map(([x, z]) => V(x, 0.03, z)), softLine, true));
  }
  const argentina = flagTex((k, w, h) => { k.fillStyle = '#74acdf'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.fillRect(0, h / 3, w, h / 3); k.fillStyle = '#f6b40e'; k.beginPath(); k.arc(w / 2, h / 2, 17, 0, Math.PI * 2); k.fill(); });
  const gales = flagTex((k, w, h) => { k.fillStyle = '#fff'; k.fillRect(0, 0, w, h / 2); k.fillStyle = '#00a651'; k.fillRect(0, h / 2, w, h / 2); k.fillStyle = '#d30731'; k.beginPath(); k.ellipse(w / 2, h / 2, 70, 34, 0, 0, Math.PI * 2); k.fill(); });
  for (const [e, n, tex, alto] of [[-11.1, -0.3, argentina, 9], [-5.9, -9.5, gales, 11]] as [number, number, THREE.Texture, number][]) {
    const [x, z] = L([e, n]);
    world.add(polyline([V(x, 0, z), V(x, alto, z)], inkLine));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    f.position.set(x + 0.95, alto - 0.7, z); world.add(f);
  }

  /* ---------- the streets and the gulf ---------- */
  senda(([[16.9, -125.1], [12.7, -115.9], [-26.0, -31.3], [-33.1, -16.2], [-37.3, -7.2], [-80.0, 82.8], [-88.3, 100.6], [-129.0, 190.9]] as Punto[]).map(L), 12, inkLine);
  senda(([[-144.0, -66.7], [-45.4, -21.7], [-33.1, -16.2]] as Punto[]).map(L), 9, inkLine);
  for (const [txt, e, n] of [['avenida Roca', -70, 40], ['calle Belgrano', -95, -48]] as [string, number, number][]) {
    const [x, z] = L([e, n]); const r = rotulo(txt, x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7;
  }
  {
    const costa: Punto[] = [[168.3, -221.5], [132.0, -158.3], [92.3, -82.3], [59.4, -15.0], [22.0, 68.8], [-58.2, 269.4]];
    const sh = new THREE.Shape([...costa, [400, 269.4], [400, -221.5]].map(([e, n]) => new THREE.Vector2(e, n)));
    const mar = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc9d9dc }));
    mar.position.y = 0.005; world.add(mar);
    world.add(polyline(costa.map(L).map(([x, z]) => V(x, 0.02, z)), inkLine));
    const [x, z] = L([140, 20]); const r = rotulo('golfo Nuevo', x, z, 6, true); r.position.y = 0.5; r.material.opacity = 0.6;
  }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'monumento', tipo: 'monumento', nombre: 'Monumento a los Colonos Galeses', linea, hits: mallas(monumento), vuelo: { target: V(0, 4, 0), pos: V(-4, 5, 26) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monumento a los Colonos Galeses</h1>
  <dl class="datos"><dt>También</dt><dd>«Monumento a la Galesa» o «a la Mujer Galesa»</dd><dt>Escultor</dt><dd>Luis Perlotti</dd>
  <dt>Inaugurado</dt><dd>28 de julio de 1965, centenario del desembarco galés</dd><dt>Altura</dt><dd>10 m en total</dd></dl>
  <h2>Historia</h2>
  <p>Se inauguró en los festejos del centenario de la colonización galesa, el 28 de julio de 1965, con la visita del presidente Arturo Illia. Está sobre la costanera de Puerto Madryn, en la avenida Roca y la calle Belgrano.</p>
  <p>Lo creó el escultor argentino Luis Perlotti. Tiene un alto relieve de 4,50 m de largo y de 2,50 a 1,60 m de alto, y arriba una figura de mujer de 3 m, con los paños movidos por el viento, que representa el espíritu de los colonos.</p>
  <p>Es monumento municipal (ordenanza 2822/98) y, desde 2019, bien de interés artístico e histórico nacional (decreto 769/2019).</p>
  <p class="ph">Las medidas vienen de Wikipedia; la forma de la base y hacia dónde mira se tomaron de fotos (aproximadas). El relieve y la figura están simplificados.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el monumento.',
    vistas: {
      frente: { nombre: 'Frente', target: V(1, 5, 0), pos: V(-20, 6, 40) },
      relieve: { nombre: 'El relieve', target: V(-0.5, 2.5, 1.5), pos: V(-2, 3.5, 18) },
      costanera: { nombre: 'La costanera', target: V(10, 2, 0), pos: V(-80, 45, 90) },
      planta: { nombre: 'Planta', ...desdeArriba([10, 0], 260, sur()) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 4, 0), pos: V(-60, 40, 90) },
    limites: { x: [-150, 200], z: [-150, 150], y: [0, 9] }, distancia: [4, 400], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Puerto Madryn, Chubut</div><h1>Monumento a los Colonos Galeses</h1>
  <p>La «Galesa» de la costanera de Puerto Madryn: obra de Luis Perlotti inaugurada el 28 de julio de 1965, en el centenario del desembarco de los colonos galeses, con una mujer de bronce en lo alto y un relieve de los colonos.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el monumento. La ubicación, el cerco, las banderas, las calles y la costa vienen de OpenStreetMap; las medidas, de Wikipedia; la forma, de fotos de Wikimedia Commons (aproximada).</p>
  ${FUENTE}`,
  };
}
