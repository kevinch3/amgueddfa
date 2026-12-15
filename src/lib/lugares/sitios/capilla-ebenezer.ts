/**
 * Capilla Ebenezer (1894; renewed building 2014), rural Ebenezer, about 5 km from Dolavon.
 * Local frame: x = towards the nearest mapped road (SE, -45.3° from East), z = 90° to its right (SW); the
 * origin at our approximate position (Mapa Interactivo Cultural, checked against aerial imagery). No outline
 * and no open photo of the 2014 building: the chapel is drawn as a plain volume only, size approximate.
 */
import * as THREE from 'three';
import { desdeArriba, marco, sur, type Punto } from '../geo';
import { nave } from '../capilla';
import type { Contexto } from '../motor-escena';
import type { Sitio } from '../tipos';

const A = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export default function construir(c: Contexto): Sitio {
  const { V, world, inkLine, senda, rotulo, mallas, objeto, FUENTES } = c;
  const L = marco(-45.3);
  const FUENTE = FUENTES([
    `historia: Wikipedia en español, «${A('https://es.wikipedia.org/wiki/Dolavon', 'Dolavon')}» (CC BY-SA 4.0), resumido`,
    `ubicación aproximada: ${A('https://mapainteractivocultural.ar/places/detail/cdd85ea4-bd2f-4a7a-8c02-92b1c445d247', 'Mapa Interactivo Cultural')}, cotejada con imagen aérea`,
    `camino: ${A('https://www.openstreetmap.org/way/332771905', 'OpenStreetMap')} (ODbL)`,
  ]);

  /* ---------- the chapel: a plain volume (no open photo of today's building) ---------- */
  const capilla = new THREE.Group(), linea = c.linea();
  world.add(capilla);
  const W = 8;
  nave(c, capilla, linea, { largo: 13, ancho: W, alero: 3.8, cumbrera: 5.8, zocalo: 0.3 });

  /* ---------- the nearest mapped road (OpenStreetMap) ---------- */
  senda(([[60.9, -149.4], [30.7, -116.8], [-96.4, -242.6]] as Punto[]).map(L), 6, inkLine);
  { const [x, z] = L([-30, -170]); const r = rotulo('camino rural', x, z, 2.6, true); r.position.y = 0.4; r.material.opacity = 0.7; }

  /* ---------- what can be touched, and its texts ---------- */
  objeto({
    id: 'capilla', tipo: 'edificio', nombre: 'Capilla Ebenezer', linea, hits: mallas(capilla), vuelo: { target: V(0, 2.5, 0), pos: V(24, 9, 18) },
    ficha: () => `<div class="kicker">Edificio</div><h1>Capilla Ebenezer</h1>
  <dl class="datos"><dt>Construida</dt><dd>1894</dd><dt>Nombre</dt><dd>«Hasta aquí nos ayudó Jehová»</dd>
  <dt>Terreno</dt><dd>41 áreas y 25 centiáreas de la chacra 326, donadas por William Williams, «Drygist», farmacéutico</dd>
  <dt>Congregación</dt><dd>protestante independiente</dd><dt>Edificio actual</dt><dd>totalmente renovado, inaugurado el 21 de abril de 2014</dd></dl>
  <p class="ph">Ubicación aproximada. Ni OpenStreetMap ni una foto abierta muestran el edificio renovado, así que se dibuja solo como un volumen de medidas aproximadas; El camino junto a la capilla tampoco está en OpenStreetMap: se dibuja el camino rural más cercano que sí está.</p>
  ${FUENTE}`,
  });

  return {
    toca: 'Tocá la capilla.',
    vistas: {
      capilla: { nombre: 'La capilla', target: V(0, 2.5, 0), pos: V(24, 9, 18) },
      entorno: { nombre: 'Desde lo alto', target: V(0, 0, 0), pos: V(55, 50, 60) },
      camino: { nombre: 'Desde el camino', target: V(35, 0, 20), pos: V(190, 60, 140) },
      planta: { nombre: 'Planta', ...desdeArriba([53, 31], 430, sur(-45.3)) },
    },
    vistaInicial: 'capilla',
    intro: { target: V(0, 2.5, 0), pos: V(40, 25, 35) },
    limites: { x: [-120, 220], z: [-160, 260] }, distancia: [4, 520], enfoque: { d: 22, h: 7 },
    inicio: () => `<div class="kicker">Lugar · Ebenezer, cerca de Dolavon</div><h1>Capilla Ebenezer</h1>
  <p>Construida en 1894 en la zona rural de Ebenezer, a unos 5 km de Dolavon camino a 28 de Julio, en un terreno donado. Su edificio, totalmente renovado, se inauguró en 2014.</p>
  <h2>Cómo se lee</h2>
  <p>Tocá la capilla. Sin una foto abierta del edificio actual, se muestra solo su volumen, en una ubicación aproximada. El camino viene de OpenStreetMap.</p>
  ${FUENTE}`,
  };
}
