/**
 * Monumento a los Colonos Galeses («Monumento a la Galesa»), costanera of Puerto Madryn.
 * Local frame: x = East, z = South, the origin at OpenStreetMap's memorial point (node 4110055084). The
 * monument's sizes (the 3 m bronze woman, the 4.50 m relief, 10 m in all) come from Wikipedia; its form (a
 * hollow white wedge, open at its tall end and falling to the ground behind; the relief on one leaning side; the
 * draped woman on top; a pool in front, flagstones, an iron railing) and which way it faces come from Commons
 * photos (approximate). The fenced plot, the paved area, the two flagpoles, the streets and the coast come from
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

  /* ---------- the monument: a hollow white wedge, open at its tall end, falling to the ground behind ---------- */
  const monumento = new THREE.Group(), linea = c.linea();
  world.add(monumento);
  const blanco = new THREE.MeshLambertMaterial({ color: 0xfbf9f4, emissive: 0x45423c }), borde = new THREE.MeshBasicMaterial({ color: 0xfbf9f4, side: THREE.DoubleSide }), sombra = new THREE.MeshBasicMaterial({ color: 0xd9d0c0, side: THREE.DoubleSide }), adentro = new THREE.MeshBasicMaterial({ color: 0xe4dccd, side: THREE.BackSide });
  const bronce = new THREE.MeshLambertMaterial({ color: 0x5f6b5e }), bronceClaro = new THREE.MeshLambertMaterial({ color: 0x86917f }), piedra = new THREE.MeshLambertMaterial({ color: 0xb7a79b });
  const LARGO = 15, ALTO = 7, X0 = -3, XF = X0 - 1.5, B = 3.1, T = 0.95, TE = 0.6; // photos, approximate; 7 m plus the 3 m figure make Wikipedia's 10 m
  const caras = (m: THREE.Material, l: THREE.LineBasicMaterial, ...q: THREE.Vector3[][]) => { // flat faces, each a fan of triangles
    const p: number[] = [];
    for (const f of q) for (let i = 1; i + 1 < f.length; i++) for (const v of [f[0], f[i], f[i + 1]]) p.push(v.x, v.y, v.z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    const o = outlined(g, m, l); monumento.add(o); return o;
  };
  {
    const A = (s: number) => V(XF, 0.5, s * B), Tp = (s: number) => V(X0, ALTO, s * T), Tb = (s: number) => V(X0 + 1.5, ALTO, s * T), E = (s: number) => V(X0 + LARGO, 0.5, s * TE);
    const piel = [[E(1), Tb(1), Tp(1), A(1)], [Tp(-1), Tb(-1), E(-1), A(-1)], [Tp(1), Tb(1), Tb(-1), Tp(-1)], [Tb(1), E(1), E(-1), Tb(-1)]]; // wound to face outwards
    caras(blanco, linea, ...piel); caras(adentro, softLine, ...piel); // the same skin seen from inside the hollow, in shade
    // the thick rim round the opening, and the inside wall that leans back from the top
    const m = V(XF + 0.6, 3.4, 0), dentro = (v: THREE.Vector3) => v.clone().lerp(m, 0.2);
    const o = [A(-1), A(1), Tp(1), Tp(-1)], i = o.map(dentro);
    caras(borde, linea, [o[1], o[2], i[2], i[1]], [o[2], o[3], i[3], i[2]], [o[3], o[0], i[0], i[3]]);
    caras(sombra, softLine, [A(-1).lerp(E(-1), 0.22), A(1).lerp(E(1), 0.22), Tb(1), Tb(-1)]);
    monumento.add(outlined(new THREE.BoxGeometry(LARGO + 2.4, 0.5, 2 * B + 1).translate(X0 + LARGO / 2 - 0.9, 0.25, 0), new THREE.MeshLambertMaterial({ color: 0xece4d2 }), softLine)); // the platform it stands on

    /* the bronze relief on the south side, 4.50 m long and 2.50 to 1.60 m high (Wikipedia), lying on the leaning face */
    const u = E(1).sub(A(1)).normalize(), n = new THREE.Vector3().crossVectors(u, Tp(1).sub(A(1))).normalize(); if (n.z < 0) n.negate();
    const v = new THREE.Vector3().crossVectors(n, u); if (v.y < 0) v.negate();
    const rel = new THREE.Group(); rel.matrixAutoUpdate = false;
    rel.matrix.makeBasis(u, v, n).setPosition(A(1).addScaledVector(u, 3.2).addScaledVector(v, 0.7).addScaledVector(n, 0.03)); monumento.add(rel);
    const forma = (pts: [number, number][], hondo: number, z: number, mat: THREE.Material) => rel.add(outlined(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: hondo, bevelEnabled: false }).translate(0, 0, z), mat, softLine));
    forma([[0, 0], [4.5, 0], [4.5, 1.6], [0, 2.5]], 0.1, 0, bronce);
    const figura = (x: number, h: number, w = 0.36) => { // a body and a head, in low relief
      forma([[x - w / 2, 0.12], [x + w / 2, 0.12], [x + w * 0.42, h - 0.34], [x + 0.07, h - 0.26], [x - 0.07, h - 0.26], [x - w * 0.42, h - 0.34]], 0.07, 0.1, bronceClaro);
      rel.add(outlined(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10).rotateX(Math.PI / 2).translate(x, h - 0.13, 0.14), bronceClaro, softLine));
    };
    forma([[0.2, 0.85], [0.95, 0.85], [0.95, 1.45], [0.2, 1.45]], 0.05, 0.1, bronceClaro); // the cart…
    rel.add(outlined(new THREE.TorusGeometry(0.4, 0.05, 4, 14).translate(0.85, 0.55, 0.14), bronceClaro, softLine)); // …and its wheel
    figura(1.3, 1.0, 0.26); figura(1.6, 1.35, 0.52); figura(1.85, 1.85, 0.34); // an old man seated with a child, someone behind them
    figura(2.3, 1.85, 0.44); figura(2.75, 1.8, 0.36); figura(2.72, 1.05, 0.24); // a man with a spade, a woman with a baby, a child
    figura(3.45, 1.6, 0.42); figura(4.05, 1.0, 0.44); // a robed figure with a staff, pointing; a seated figure
    rel.add(polyline([V(2.05, 0.12, 0.2), V(2.05, 1.4, 0.2)], linea), polyline([V(3.68, 0.12, 0.2), V(3.68, 1.62, 0.2)], linea), polyline([V(3.3, 1.2, 0.2), V(2.95, 1.25, 0.2)], linea));

    /* the woman, 3 m of bronze: a long draped robe, one arm folded over the chest, the other down, her hair
       gathered. Smooth, without drawn edges, so that she reads as a cast figure. */
    const galesa = new THREE.Group(); galesa.position.set(X0 + 0.75, ALTO, 0); galesa.rotation.y = Math.PI; monumento.add(galesa); // she looks out over the opening
    const cuerpo = new THREE.MeshLambertMaterial({ color: 0x66735f, emissive: 0x141a14 }), pliegue = new THREE.MeshLambertMaterial({ color: 0x7d8a74, emissive: 0x141a14 }), pelo = new THREE.MeshLambertMaterial({ color: 0x4c574a, emissive: 0x101410 });
    const f = (geo: THREE.BufferGeometry, m: THREE.Material = cuerpo) => { const o = new THREE.Mesh(geo, m); galesa.add(o); return o; };
    galesa.add(outlined(new THREE.BoxGeometry(0.62, 0.14, 0.95).translate(0, 0.07, 0), bronce, softLine)); // the plinth under her feet
    const perfil = ([[0.02, 0.14], [0.4, 0.14], [0.41, 0.25], [0.38, 0.6], [0.35, 1.0], [0.355, 1.3], [0.385, 1.58], [0.36, 1.78], [0.3, 1.98], [0.31, 2.12], [0.335, 2.26], [0.33, 2.36], [0.27, 2.45], [0.15, 2.52], [0.085, 2.57], [0.08, 2.7]] as [number, number][]).map(([r, y]) => new THREE.Vector2(r, y));
    f(new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(60), 28).scale(0.7, 1, 1));
    // head: the face a little forward, the hair a fuller mass behind and above, gathered at the nape
    f(new THREE.SphereGeometry(0.165, 20, 16).scale(0.95, 1.18, 0.88).translate(0.03, 2.84, 0));
    f(new THREE.SphereGeometry(0.1, 14, 10).scale(1, 0.9, 0.95).translate(0.07, 2.74, 0)); // the jaw
    f(new THREE.ConeGeometry(0.028, 0.08, 8).rotateZ(-Math.PI / 2.6).translate(0.19, 2.84, 0)); // the nose
    f(new THREE.SphereGeometry(0.185, 20, 16).scale(0.95, 1.05, 0.98).translate(-0.045, 2.89, 0), pelo);
    f(new THREE.SphereGeometry(0.105, 14, 10).scale(1, 0.85, 1.1).translate(-0.2, 2.78, 0), pelo);
    for (const z of [-0.28, 0.28]) f(new THREE.SphereGeometry(0.1, 14, 10).scale(0.9, 0.75, 1).translate(0, 2.33, z)); // the shoulders
    const tubo = (pts: [number, number, number][], r: number, m: THREE.Material = cuerpo) => f(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), 24, r, 10, false), m);
    const mano = (x: number, y: number, z: number) => f(new THREE.SphereGeometry(0.07, 12, 8).scale(1, 1.25, 0.8).translate(x, y, z));
    tubo([[0, 2.33, 0.3], [0.02, 2.12, 0.38], [0.07, 1.9, 0.4], [0.2, 1.98, 0.22], [0.27, 2.1, 0.06]], 0.085); mano(0.29, 2.14, 0.0); // the arm folded over the chest
    tubo([[0, 2.33, -0.3], [-0.01, 2.1, -0.39], [0.02, 1.8, -0.42], [0.08, 1.5, -0.4], [0.1, 1.36, -0.39]], 0.08); mano(0.11, 1.28, -0.38); // the arm that hangs
    // the mantle: across the body from her shoulder to the opposite hip, gathered in swags there, and a fall at her side
    tubo([[0.14, 2.44, -0.26], [0.26, 2.2, -0.08], [0.27, 1.9, 0.16], [0.16, 1.66, 0.34]], 0.05, pliegue);
    tubo([[0.1, 2.38, -0.33], [0.24, 2.08, -0.16], [0.28, 1.78, 0.08], [0.2, 1.52, 0.3]], 0.045, pliegue);
    tubo([[-0.02, 1.62, -0.38], [0.2, 1.42, -0.2], [0.29, 1.32, 0.05], [0.14, 1.5, 0.36]], 0.05, pliegue);
    tubo([[-0.02, 1.45, -0.37], [0.2, 1.2, -0.18], [0.28, 1.1, 0.06], [0.12, 1.3, 0.35]], 0.045, pliegue);
    tubo([[-0.04, 1.55, -0.36], [-0.08, 1.2, -0.39], [-0.06, 0.9, -0.4], [-0.02, 0.7, -0.38]], 0.06, pliegue);
    // the long folds of the robe, front and back
    for (const [z, x] of [[-0.27, 0.19], [-0.13, 0.25], [0.02, 0.27], [0.16, 0.24], [0.29, 0.17]]) tubo([[x, 1.12, z], [x + 0.01, 0.7, z * 1.04], [x + 0.03, 0.2, z * 1.12]], 0.028, pliegue);
    for (const z of [-0.2, 0, 0.2]) tubo([[-0.25, 2.2, z * 0.8], [-0.26, 1.2, z], [-0.28, 0.2, z * 1.15]], 0.028, pliegue);
  }

  /* ---------- the plot: flagstones, the pool in front, plaques, the iron railing, the flags ---------- */
  const cerco: Punto[] = [[-6.4, -2.4], [-6.3, -11.5], [0.4, -8.3], [4.3, -5.4], [7.5, -2.1], [12.4, 0.1], [14.6, 5.6], [9.1, 11.8], [4.7, 8.4], [-5.3, 6.7], [-10.4, 1.7]];
  {
    const losas = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(cerco.map(([e, n]) => new THREE.Vector2(e, n)))).rotateX(-Math.PI / 2), piedra);
    losas.position.y = 0.03; world.add(losas);
    world.add(outlined(new THREE.BoxGeometry(4.4, 0.3, 6.6).translate(XF - 2.6, 0.15, 0), new THREE.MeshLambertMaterial({ color: 0xece4d2 }), softLine)); // the pool's kerb…
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb4cdd4 })); agua.position.set(XF - 2.6, 0.32, 0); world.add(agua); // …and its water
    for (const z of [-1.5, 0, 1.5]) world.add(outlined(new THREE.BoxGeometry(0.7, 0.06, 1.0).translate(XF - 5.4, 0.06, z), new THREE.MeshLambertMaterial({ color: 0x4e5450 }), softLine)); // plaques on the ground
    const gris = new THREE.MeshLambertMaterial({ color: 0xa9adaf }), reja = new THREE.LineBasicMaterial({ color: 0x8d9296 });
    const pts = cerco.map(L).map(([x, z]) => V(x, 0, z));
    pts.forEach((a, k) => { // posts, two rails and upright bars with a small arch between each pair
      const b = pts[(k + 1) % pts.length], d = a.distanceTo(b), n = Math.max(1, Math.round(d / 2.4));
      world.add(polyline([V(a.x, 1.25, a.z), V(b.x, 1.25, b.z)], reja), polyline([V(a.x, 0.15, a.z), V(b.x, 0.15, b.z)], reja));
      for (let j = 0; j < n; j++) { const q = a.clone().lerp(b, j / n); world.add(outlined(new THREE.BoxGeometry(0.08, 1.4, 0.08).translate(q.x, 0.7, q.z), gris, softLine)); }
      const m = Math.round(d / 0.3);
      for (let j = 1; j < m; j += 2) { const q = a.clone().lerp(b, j / m), r = a.clone().lerp(b, (j + 1) / m), h = q.clone().lerp(r, 0.5); world.add(polyline([V(q.x, 0.15, q.z), V(q.x, 1.0, q.z), V(h.x, 1.15, h.z), V(r.x, 1.0, r.z), V(r.x, 0.15, r.z)], reja)); }
    });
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
    world.add(outlined(new THREE.CylinderGeometry(0.05, 0.08, alto, 6).translate(x, alto / 2, z), new THREE.MeshLambertMaterial({ color: 0xdadcdc }), softLine));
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
    id: 'monumento', tipo: 'monumento', nombre: 'Monumento a los Colonos Galeses', linea, hits: mallas(monumento), vuelo: { target: V(1.5, 4.5, 0), pos: V(-23, 5, 17) },
    ficha: () => `<div class="kicker">Monumento</div><h1>Monumento a los Colonos Galeses</h1>
  <dl class="datos"><dt>También</dt><dd>«Monumento a la Galesa» o «a la Mujer Galesa»</dd><dt>Escultor</dt><dd>Luis Perlotti</dd>
  <dt>Inaugurado</dt><dd>28 de julio de 1965, centenario del desembarco galés</dd><dt>Altura</dt><dd>10 m en total</dd></dl>
  <h2>Historia</h2>
  <p>Se inauguró en los festejos del centenario de la colonización galesa, el 28 de julio de 1965, con la visita del presidente Arturo Illia. Está sobre la costanera de Puerto Madryn, en la avenida Roca y la calle Belgrano.</p>
  <p>Lo creó el escultor argentino Luis Perlotti. Tiene un alto relieve de 4,50 m de largo y de 2,50 a 1,60 m de alto, y arriba una figura de mujer de 3 m, con los paños movidos por el viento, que representa el espíritu de los colonos.</p>
  <p>Es monumento municipal (ordenanza 2822/98) y, desde 2019, bien de interés artístico e histórico nacional (decreto 769/2019).</p>
  <h2>Cómo es</h2>
  <p>Una cuña blanca y hueca, abierta en su extremo alto y que baja hasta el suelo por detrás. Arriba, la mujer de bronce: de pie, con una túnica larga de pliegues, un brazo recogido sobre el pecho y el otro caído, el pelo recogido. En el costado inclinado, el relieve: un carro, un anciano sentado con un niño, un hombre con una pala, una mujer con un bebé y un niño, y frente a ellos una figura de manto con una lanza y otra sentada. Delante de la abertura hay un espejo de agua; el piso es de lajas y lo rodea una reja de hierro.</p>
  <p class="ph">Las medidas vienen de Wikipedia; la forma, hacia dónde mira y lo que la rodea dentro de la reja se tomaron de fotos (aproximados). El relieve y la figura están simplificados.</p>
  ${FOTOS(3)}${FUENTE}`,
  });

  return {
    toca: 'Tocá el monumento.',
    vistas: {
      frente: { nombre: 'Frente', target: V(1.5, 4.5, 0), pos: V(-23, 5, 17) },
      figura: { nombre: 'La galesa', target: V(X0 + 0.75, ALTO + 1.6, 0), pos: V(X0 - 5.2, ALTO + 2.2, 3.4) },
      relieve: { nombre: 'El relieve', target: V(1, 2.4, 2.2), pos: V(0.2, 3.2, 13.5) },
      costanera: { nombre: 'La costanera', target: V(10, 2, 0), pos: V(-80, 45, 90) },
      planta: { nombre: 'Planta', ...desdeArriba([10, 0], 260, sur()) },
    },
    vistaInicial: 'frente',
    intro: { target: V(0, 4, 0), pos: V(-60, 40, 90) },
    limites: { x: [-150, 200], z: [-150, 150], y: [0, 11] }, distancia: [4, 400], enfoque: { d: 22, h: 8 },
    inicio: () => `<div class="kicker">Lugar · Puerto Madryn, Chubut</div><h1>Monumento a los Colonos Galeses</h1>
  <p>La «Galesa» de la costanera de Puerto Madryn: obra de Luis Perlotti inaugurada el 28 de julio de 1965, en el centenario del desembarco de los colonos galeses, con una mujer de bronce en lo alto y un relieve de los colonos.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá el monumento. La ubicación, el cerco, las banderas, las calles y la costa vienen de OpenStreetMap; las medidas, de Wikipedia; la forma, de fotos de Wikimedia Commons (aproximada).</p>
  ${FUENTE}`,
  };
}
