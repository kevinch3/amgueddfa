/** The smoke of a funnel: soft discs that leave the top, grow, thin out and go with the wind. By eye: the Vesta burned coal, and nobody described her smoke. */
import * as THREE from 'three';
const T = THREE, N = 64, VIDA = 15; // discs, seconds
/** Metres a second, as felt on board: `viaje` she steams into it, so it trails aft; `favor` the light fair wind that filled the sails; `parado` engines stopped, only the fires. */
export const AIRES = { viaje: { v: [-4.6, 1.5, -1.1], cuanto: 1 }, favor: { v: [0.9, 2.0, -1.7], cuanto: 0.9 }, parado: { v: [-0.5, 1.9, -0.6], cuanto: 0.45 } } as const;
export type Aire = keyof typeof AIRES;
const azar = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export function humo() {
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const sitio = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), pinta = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); geo.setAttribute('sitio', sitio); geo.setAttribute('pinta', pinta); geo.instanceCount = N;
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 sitio; attribute vec3 pinta; varying vec2 q; varying vec3 k; void main(){ q=position.xy; k=pinta; vec4 p=viewMatrix*vec4(sitio.xyz,1.); p.xy+=position.xy*sitio.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 q; varying vec3 k; void main(){ float a=atan(q.y,q.x), r=length(q)/(0.86+0.07*sin(a*3.+k.z)+0.05*sin(a*5.-k.z*1.7)); float d=(1.-smoothstep(.35,1.,r))*k.x; if(d<.004) discard; float luz=smoothstep(-.7,.9,q.y-q.x*.35); vec3 c=mix(vec3(.27,.28,.28),vec3(.62,.63,.61),k.y); gl_FragColor=vec4(c+luz*.1,d);
#include <colorspace_fragment>
}` });
  const malla = new T.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = 5;
  let v = [...AIRES.viaje.v], cuanto = AIRES.viaje.cuanto as number, antes = 0;
  /** `s` seconds, `boca` the top of the funnel in the world. The wind changes little by little, unless `ya`. */
  const mover = (s: number, boca: THREE.Vector3, aire: Aire, ya = false) => {
    const A = AIRES[aire], f = ya ? 1 : 1 - Math.exp(-Math.min(0.1, Math.max(0, s - antes)) * 1.6); antes = s; v = v.map((x, i) => x + (A.v[i] - x) * f); cuanto += (A.cuanto - cuanto) * f;
    const base = s / VIDA * N, n0 = Math.floor(base);
    for (let i = 0; i < N; i++) { // the oldest first, so the new smoke is drawn over it
      const n = n0 - (N - 1 - i), e = (base - n) / N, t = e * VIDA, a = azar(n), b = azar(n + 0.37), c = azar(n + 0.71), abre = 0.25 + t * 0.2, bocanada = 0.72 + 0.28 * Math.sin(n * 0.55) * Math.sin(n * 0.21 + 1);
      const sube = 2.6 * (1 - Math.exp(-t * 0.9)); // it leaves with a push, then the wind takes it
      sitio.setXYZW(i, boca.x + v[0] * t * (1 - 0.35 * Math.exp(-t)) + (a - 0.5) * abre * 1.6, boca.y + v[1] * t * 0.8 + sube + (b - 0.5) * abre * 1.5, boca.z + v[2] * t + (c - 0.5) * abre * 1.8, 1.05 + (0.62 * t) ** 0.86 * (0.8 + 0.4 * b));
      pinta.setXYZ(i, 0.8 * cuanto * bocanada * Math.min(1, e * 14) * (1 - e) ** 1.7, Math.min(1, e * 1.7 + a * 0.12), n * 1.9 % 6.283);
    }
    sitio.needsUpdate = pinta.needsUpdate = true;
  };
  return { malla, mover };
}
