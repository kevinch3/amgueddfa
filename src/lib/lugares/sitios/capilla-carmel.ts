/**
 * Capilla Carmel, Dolavon: a former warehouse of the Bryn Gwyn flour mill, bought in 1925, on the bank of
 * the town's irrigation canal.
 * Local frame: x = along the canal (28.3° from East), z = 90° to its right; the origin at the approximate
 * position in our data (Mapa Interactivo Cultural, checked on aerial imagery). The building is the
 * article's 10 × 12 m, 6 m high, gable-roofed volume; which bank, the facing and the openings are not
 * known from an open source, so no door or window is drawn. Canal, streets and old railway from OpenStreetMap.
 */
import * as THREE from 'three';
import { marco, type Punto, desdeArriba, sur } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';
import terreno from '../terrenos/capilla-carmel.json';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, softLine, polyline, senda, rotulo, mallas, objeto, FUENTES } = c;
  const L = marco(28.3);
  const FUENTE = FUENTES([
    `relieve: ${A('https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles')} (AWS Open Data; SRTM y otras fuentes públicas), unos 30 m de detalle`,
    `Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}», apartados de capillas y de norias (CC BY-SA 4.0), resumido`,
    `ubicación aproximada: Mapa Interactivo Cultural, cotejado con imagen aérea`,
    `canal, calles y vía: ${A('https://www.openstreetmap.org/way/836260825', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: 10 m wide, 12 m deep, 6 m high, gable roof (the article) ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  capilla.position.z = -11; capilla.rotation.y = Math.PI / 2; // its 12 m depth across the canal, the 10 m front along it
  world.add(capilla);
  nave(c, capilla, linea, { largo: 12, ancho: 10, alero: 4.2, cumbrera: 6 });

  /* ---------- around: the canal, streets and the old railway (OpenStreetMap) ---------- */
  { // the canal, 3 m wide (OpenStreetMap)
    const pts = ([[-43.2, -27.1], [-33.6, -19.3], [139.7, 73.5], [175, 92]] as Punto[]).map(L);
    senda(pts, 3, softLine);
    for (const s of [-1.5, 1.5]) world.add(polyline(pts.map(([x, z]) => V(x, 0.03, z + s)), linea));
  }
  { const [x, z] = L([60, 30]); const r = rotulo('canal de riego', x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.75; }
  const calles: [string, Punto[], Punto | null][] = [
    ['Crucero General Belgrano', [[117.9, 95.0], [37.5, 61.8], [8.0, 41.1], [-84.2, -29.8]], [-30, 18]],
    ['Soberanía Argentina', [[-70.5, 119.8], [-6.1, 55.9], [19.6, 28.9], [35.8, 13.2], [43.3, 9.8]], null],
    ['Velero Mimosa', [[-59.1, -56.1], [-32.4, -30.1], [43.3, 9.8], [153.1, 59.6]], [90, 35]],
    ['Avenida San Martín', [[-151.1, 43.8], [-84.2, -29.8], [-59.1, -56.1]], [-120, 10]],
  ];
  for (const [nombre, en, et] of calles) {
    senda(en.map(L), 8, inkLine);
    if (et) { const [x, z] = L(et); const r = rotulo(nombre, x, z, 2.4, true); r.position.y = 0.4; r.material.opacity = 0.7; }
  }
  world.add(polyline(([[22.2, 47.4], [121.0, 90.8]] as Punto[]).map(L).map(([x, z]) => V(x, 0.03, z)), softLine));
  { const [x, z] = L([80, 75]); const r = rotulo('antigua vía del Ferrocarril Central del Chubut', x, z, 2, true); r.position.y = 0.4; r.material.opacity = 0.6; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Carmel', linea, hits: mallas(capilla), vuelo: { target: V(0, 3, -11), pos: V(-18, 8, 14) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Carmel</h1>
  <dl class="datos"><dt>Nombre</dt><dd>el monte Carmelo, en Israel; lo propuso Iorwerth Williams</dd><dt>Congregación</dt><dd>Unión de Iglesias Libres</dd>
  <dt>Edificio</dt><dd>comprado en septiembre de 1925 por 4.000 pesos; había sido depósito del molino harinero de Bryn Gwyn</dd>
  <dt>Medidas</dt><dd>10 m de ancho, 12 de fondo y 6 de alto, techo a dos aguas</dd></dl>
  <h2>Historia</h2>
  <p>El artículo fecha la capilla el 14 de noviembre de 1920. Como no tenían local propio, alquilaron una casa en el pueblo hasta que, en septiembre de 1925, compraron el edificio actual, a orillas del canal de riego de Dolavon. El anexo de capillas la registra en 1925.</p>
  <p>Una noria instalada a lo ancho del canal por John J. Williams, con el consejo del ingeniero Edward Owen, daba luz eléctrica a algunas casas y a la capilla Carmel.</p>
  <p class="ph">Sin foto abierta del edificio: se dibuja solo su volumen, con las medidas del artículo, sin puertas ni ventanas. La ubicación, la orilla y la orientación son aproximadas.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      canal: { nombre: 'Desde el canal', target: V(0, 3, -11), pos: V(-22, 9, 22) },
      pueblo: { nombre: 'En el pueblo', target: V(0, 0, 0), pos: V(-70, 60, 90) },
      planta: { nombre: 'Planta', ...desdeArriba([0, 0], 200, sur(28.3)) },
    },
    relieve: { datos: terreno, eje: 28.3, lado: 900 },
    vistaInicial: 'canal',
    intro: { target: V(0, 3, -8), pos: V(-35, 25, 40) },
    limites: { x: [-150, 150], z: [-150, 150] }, distancia: [5, 320], enfoque: { d: 22, h: 7 },
    inicio: () => `<div class="kicker">Lugar · Dolavon, Chubut</div><h1>Capilla Carmel</h1>
  <p>La capilla de Dolavon a orillas del canal de riego: un antiguo depósito del molino de Bryn Gwyn, comprado por la congregación en 1925.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. No hay foto abierta del edificio, así que se muestra solo su volumen, con las medidas de Wikipedia (10 × 12 m, 6 m de alto). Ubicación aproximada; el canal, las calles y la antigua vía vienen de OpenStreetMap.</p>
  ${FUENTE}`,
  };
}
