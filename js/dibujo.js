// Materiales de dibujo animado, contornos y utilidades para construir modelos.
import * as THREE from 'three';
import { ruidoFino, azar } from './util.js';

/** Degradado de tres tonos: sombra, media luz y luz, con bordes casi nítidos. */
const degradado = (() => {
  const n = 256, d = new Uint8Array(n);
  const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    d[i] = 255 * (0.06 + 0.54 * s(0.505, 0.535, x) + 0.40 * s(0.735, 0.765, x));
  }
  const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

export function toon(opciones = {}) {
  return new THREE.MeshToonMaterial({ gradientMap: degradado, vertexColors: true, ...opciones });
}

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** Coloca una geometría: p = posición, r = giro en radianes, s = escala. */
export function colocar(geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  _q.setFromEuler(_e.set(...r));
  return geo.applyMatrix4(_m.compose(new THREE.Vector3(...p), _q, new THREE.Vector3(...s)));
}

/** Pinta toda una geometría de un color, o vértice a vértice con una función. */
export function pintar(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  if (typeof color !== 'function') _c.set(color);
  for (let i = 0; i < pos.count; i++) {
    if (typeof color === 'function') _c.set(color(pos.getX(i), pos.getY(i), pos.getZ(i), i));
    _c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Une varias piezas ya pintadas en una sola: así el juego va mucho más rápido. */
export function unir(piezas) {
  const total = piezas.reduce((n, g) => n + g.attributes.position.count, 0);
  const salida = new THREE.BufferGeometry();
  for (const nombre of ['position', 'normal', 'color']) {
    const datos = new Float32Array(total * 3);
    let o = 0;
    for (const g of piezas) { datos.set(g.attributes[nombre].array, o); o += g.attributes[nombre].array.length; }
    salida.setAttribute(nombre, new THREE.BufferAttribute(datos, 3));
  }
  piezas.forEach(g => g.dispose());
  salida.computeBoundingSphere();
  return salida;
}

/** Atajos para piezas frecuentes. */
export const caja = (a, h, l, color, p, r) => pintar(colocar(new THREE.BoxGeometry(a, h, l), p, r), color);
export const cilindro = (r1, r2, h, color, p, r, lados = 10) => pintar(colocar(new THREE.CylinderGeometry(r1, r2, h, lados), p, r), color);
export const bola = (radio, color, p, s, detalle = 2) => pintar(colocar(new THREE.IcosahedronGeometry(radio, detalle), p, undefined, s), color);
/** Palo recto entre dos puntos. */
export function palo(a, b, r1, r2, color, lados = 7) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r2, r1, l, lados);
  _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyMatrix4(_m.compose(A.add(B).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1)));
  return pintar(g, color);
}

/** Contorno oscuro alrededor de un modelo. Se añade como hijo de la malla. */
export function contorno(malla, grosor = 0.045, color = '#2b1a1f') {
  const g = malla.geometry, pos = g.attributes.position, nor = g.attributes.normal;
  const suma = new Map(), clave = i => `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = clave(i), s = suma.get(k) || [0, 0, 0];
    s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
    suma.set(k, s);
  }
  const lisas = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const s = suma.get(clave(i)), l = Math.hypot(...s) || 1;
    lisas.set([s[0] / l, s[1] / l, s[2] / l], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', new THREE.BufferAttribute(lisas, 3));
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uGrosor: { value: grosor } },
    vertexShader: `uniform float uGrosor;
      void main(){
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        p.xyz += n * uGrosor * clamp(-p.z / 28.0, 0.35, 3.0);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.esContorno = true;
  malla.add(m);
  return m;
}

/**
 * Textura de ruido sin costuras que usan el mar, el cielo y las islas.
 * R = red de celdas (0 en los bordes), G = manchas suaves,
 * B = distancia al centro de celda, A = grano fino.
 */
export function texturaRuido(n = 512) {
  const rnd = azar(77), celdas = 9, puntos = [];
  for (let i = 0; i < celdas * celdas; i++) puntos.push([rnd(), rnd()]);
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n;
    const x = u * celdas, y = v * celdas, cx = Math.floor(x), cy = Math.floor(y);
    let f1 = 9, f2 = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = puntos[((cy + b + celdas) % celdas) * celdas + (cx + a + celdas) % celdas];
      const q = Math.hypot(cx + a + p[0] - x, cy + b + p[1] - y);
      if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q;
    }
    const o = (j * n + i) * 4;
    d[o] = Math.min(255, (f2 - f1) * 330);
    d[o + 1] = 255 * ruidoFino(u * 6, v * 6, 5, 6);
    d[o + 2] = Math.min(255, f1 * 230);
    d[o + 3] = 255 * ruidoFino(u * 24 + 5, v * 24 + 9, 3, 24);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
