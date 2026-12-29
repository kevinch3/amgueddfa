/**
 * The map of /plebiscito-1902/ as SVG paths: drawn at build time, straight from the coordinates, joined with
 * straight segments (a line is never smoothed or reordered: a curve would invent a place it passes through).
 */
import type { Mapa, Punto } from './index';

export const ANCHO = 328;
/** Degrees of longitude are shorter than those of latitude here: the middle of the map is at 42.8° S. */
const ACHATA = Math.cos((42.8 * Math.PI) / 180);
export const RECUADRO = { x: 258, y: 8, ancho: 62, alto: 112 };

const hilo = (puntos: Punto[], cerrar = false) => (puntos.length ? `M${puntos.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}${cerrar ? 'Z' : ''}` : '');

export function dibujar(m: Mapa) {
  const { oeste, sur, este, norte } = m.marco, k = ANCHO / ((este - oeste) * ACHATA);
  const pr = ([lon, lat]: Punto): Punto => [(lon - oeste) * ACHATA * k, (norte - lat) * k];
  const d = (l: Punto[], cerrar = false) => hilo(l.map(pr), cerrar);
  const alto = Math.round((norte - sur) * k);
  const { argentina, chile, laudo } = m.lineas;

  // between the two claims, and the part of it the award left to Argentina (it leaves the Argentine line where it starts)
  const cerca = (p: Punto) => laudo.trazo.reduce((mejor, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(laudo.trazo[mejor][0] - p[0], laudo.trazo[mejor][1] - p[1]) ? i : mejor), 0);
  const vuelta = [...chile.trazo].reverse();
  const disputa = d([...argentina.trazo, ...vuelta], true);
  const paraArgentina = d([...laudo.trazo.slice(cerca(argentina.trazo[0])), ...vuelta], true);

  // the highest summits: a small triangle every so often on their line
  let picos = '', falta = 17;
  const cumbres = argentina.trazo.map(pr);
  for (let i = 1; i < cumbres.length; i++) {
    const [a, b] = [cumbres[i - 1], cumbres[i]], largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let en = falta;
    for (; en <= largo; en += 17) {
      const x = a[0] + ((b[0] - a[0]) * en) / largo, y = a[1] + ((b[1] - a[1]) * en) / largo;
      if (y > 4 && y < alto - 4) picos += `M${x.toFixed(1)} ${(y - 5).toFixed(1)}l5 8.5h-10z`;
    }
    falta = en - largo;
  }

  const chico = ([lon, lat]: Punto): Punto => [RECUADRO.x + 3 + (lon + 76.5) * 2.42, RECUADRO.y + 3 + (-20 - lat) * 3];
  const [ax, ay] = chico([oeste, norte]), [bx, by] = chico([este, sur]);
  const [cx, cy] = pr([m.lugares[0].lon, m.lugares[0].lat]);
  const [x0, y0] = pr([-73, -42.35]), [x1, y1] = pr([-70.45, -44.05]);

  return {
    alto, disputa, paraArgentina, picos,
    tierra: m.base.tierra.map((x) => d(x, true)).join(''),
    rios: Object.values(m.base.rios).flat().map((x) => d(x)).join(''),
    lagos: Object.values(m.base.lagos).flat().map((x) => d(x, true)).join(''),
    /** A line in its stretches: the ones nobody fixed are drawn lighter. */
    linea: (id: keyof Mapa['lineas']) => m.lineas[id].tramos.map((t) => ({ d: d(m.lineas[id].trazo.slice(t.desde, t.hasta + 1)), claro: t.estado === 'interpolado' })),
    /** The whole line in one path, where it is too small to tell its stretches apart. */
    entera: (id: keyof Mapa['lineas']) => d(m.lineas[id].trazo),
    colonia: { x: +cx.toFixed(1), y: +cy.toFixed(1) },
    recuadro: {
      tierra: m.recuadro.tierra.map((x) => hilo(x.map(chico), true)).join(''), borde: m.recuadro.borde.map((x) => hilo(x.map(chico))).join(''),
      aqui: { x: ax.toFixed(1), y: ay.toFixed(1), width: (bx - ax).toFixed(1), height: (by - ay).toFixed(1) },
    },
    /** The part of the map around the colony, for «antes» and «después». */
    detalle: { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) },
  };
}
export type Dibujo = ReturnType<typeof dibujar>;
