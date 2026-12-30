// Dibuja las islas: terreno, palmeras, árboles, rocas, faro, casas y muelle.
import * as THREE from 'three';
import { ISLAS, alturaTerreno } from './terreno.js';
import { bola, caja, cilindro, colocar, palo, pintar, toon, unir } from './dibujo.js';
import { azar, mezclar, suave } from './util.js';

function materialTerreno(ruidoTex, roca) {
  const m = toon({ vertexColors: false });
  m.onBeforeCompile = s => {
    s.uniforms.uRuido = { value: ruidoTex }; s.uniforms.uRoca = { value: roca };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNorM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position,1.0)).xyz; vNorM = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo, vNorM; uniform sampler2D uRuido; uniform float uRoca;
      float filo(float a, float v){ float f = fwidth(v) * 0.8 + 0.003; return smoothstep(a - f, a + f, v); }
      vec3 tinte(float r, float g, float b){ return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }`)
      .replace('#include <color_fragment>', `
      float r1 = texture2D(uRuido, vMundo.xz * 0.018).g, r2 = texture2D(uRuido, vMundo.xz * 0.06).a;
      float al = vMundo.y + (r1 - 0.5) * 2.4, inc = 1.0 - normalize(vNorM).y;
      vec3 col = mix(tinte(214.0,178.0,116.0), tinte(250.0,226.0,164.0), filo(0.55 + (r2 - 0.5) * 0.5, vMundo.y));
      vec3 hierba = mix(tinte(126.0,190.0,72.0), tinte(98.0,168.0,66.0), filo(0.50, r1));
      hierba = mix(hierba, tinte(160.0,212.0,88.0), filo(0.60, r2) * 0.8);
      vec3 seca = mix(tinte(150.0,176.0,92.0), tinte(122.0,156.0,84.0), filo(0.52, r1));
      hierba = mix(hierba, seca, uRoca);
      col = mix(col, hierba, filo(2.55, al));
      float veta = sin(vMundo.y * 0.42 + sin(vMundo.y * 0.17) * 2.2 + r1 * 9.0 + r2 * 1.5);
      vec3 piedra = mix(tinte(150.0,122.0,112.0), tinte(176.0,148.0,130.0), filo(0.1, veta));
      vec3 violeta = mix(tinte(146.0,122.0,136.0), tinte(166.0,141.0,147.0), filo(0.25, veta));
      piedra = mix(piedra, violeta, uRoca);
      col = mix(col, piedra, filo(mix(0.20, 0.17, uRoca) + (r2 - 0.5) * mix(0.16, 0.05, uRoca), inc) * filo(0.8, vMundo.y));
      col = mix(col, piedra * 0.62, uRoca * (1.0 - filo(1.0 + (r2 - 0.5) * 0.8, vMundo.y)) * filo(0.2, inc));
      diffuseColor.rgb = col;`);
  };
  m.customProgramCacheKey = () => 'terreno';
  return m;
}

function mallaIsla(isla, paso) {
  const L = isla.radio * 1.35, n = Math.ceil(2 * L / paso), pos = [], nor = [], ind = [], h = new Float32Array((n + 1) ** 2);
  for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++, o++) {
    const x = isla.x - L + i * paso, z = isla.z - L + j * paso, e = 1.2;
    h[o] = alturaTerreno(x, z);
    pos.push(x, h[o], z);
    if (h[o] > -6) {
      const v = new THREE.Vector3(alturaTerreno(x - e, z) - alturaTerreno(x + e, z), 2 * e, alturaTerreno(x, z - e) - alturaTerreno(x, z + e)).normalize();
      nor.push(v.x, v.y, v.z);
    } else nor.push(0, 1, 0);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    if (Math.max(h[a], h[b], h[c], h[d]) > -2.5) ind.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(ind);
  return g;
}

// ---------- Plantas y rocas ----------
function geoPalmera() {
  const P = [], tronco = k => [Math.sin(k * 1.3) * 1.5 * k, k * 6.4, 0];
  for (let i = 0; i < 6; i++) P.push(palo(tronco(i / 6), tronco((i + 1) / 6), 0.27 - i * 0.02, 0.22 - i * 0.02, i % 2 ? '#a9794c' : '#956840', 6));
  const c = tronco(1), pos = [], col = [];
  const cc = new THREE.Color();
  for (let h = 0; h < 8; h++) {
    const a = h / 8 * Math.PI * 2 + 0.2, largo = 3.3 + (h % 3) * 0.35, sube = 0.55 + (h % 2) * 0.45;
    const eje = k => [c[0] + Math.cos(a) * largo * k, c[1] + sube * Math.sin(k * 2.4) * 1.3 - k * k * 2.1, c[2] + Math.sin(a) * largo * k];
    for (let i = 0; i < 5; i++) {
      const k0 = i / 5, k1 = (i + 1) / 5, w = k => 0.62 * Math.sin(Math.PI * Math.min(1, k * 0.92 + 0.08)) ** 0.7;
      const A = eje(k0), B = eje(k1);
      for (const l of [-1, 1]) {
        const lat = (p, k) => [p[0] - Math.sin(a) * w(k) * l, p[1] - w(k) * 0.45, p[2] + Math.cos(a) * w(k) * l];
        const A2 = lat(A, k0), B2 = lat(B, k1);
        pos.push(...(l > 0 ? [...A, ...A2, ...B, ...B, ...A2, ...B2] : [...A, ...B, ...A2, ...B, ...B2, ...A2]));
        cc.set(l > 0 ? '#5fb548' : '#4a9d44');
        for (let q = 0; q < 6; q++) col.push(cc.r, cc.g, cc.b);
      }
    }
  }
  const hojas = new THREE.BufferGeometry();
  hojas.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hojas.computeVertexNormals();
  hojas.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  P.push(hojas);
  for (let i = 0; i < 3; i++) P.push(bola(0.2, '#7a4a2a', [c[0] + Math.cos(i * 2.1) * 0.28, c[1] - 0.25, Math.sin(i * 2.1) * 0.28], undefined, 1));
  return unir(P);
}
const copa = (x, y, z, r) => pintar(colocar(new THREE.IcosahedronGeometry(r, 2), [x, y, z], undefined, [1, 0.86, 1]), (a, b) => (b > y + r * 0.12 ? '#8ccb55' : '#66ad48'));
const geoArbol = () => unir([palo([0, -0.5, 0], [0.15, 2.4, 0], 0.32, 0.2, '#8a5a38', 6), copa(0, 3.7, 0, 1.75), copa(1.15, 3.0, 0.5, 1.15), copa(-1.0, 3.1, -0.55, 1.2)]);
const geoArbusto = () => unir([copa(0, 0.45, 0, 0.8), copa(0.65, 0.3, 0.3, 0.55), copa(-0.55, 0.3, 0.2, 0.55)]);
function geoRoca() {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 0.82 + 0.34 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.7 + v.z * 7.3));
    p.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k);
  }
  g.computeVertexNormals();
  return pintar(g, (x, y) => (y > 0.25 ? '#b39b8c' : '#8f786f'));
}

function repartir(calidad) {
  const r = azar(41), listas = { palmera: [], arbol: [], arbusto: [], roca: [] };
  const plan = {
    candil: [['palmera', 26, 1.4, 3.2], ['arbol', 80, 4.2, 22], ['arbusto', 90, 3.2, 24], ['roca', 22, -0.6, 12]],
    colmillos: [['arbusto', 40, 2.4, 30], ['roca', 46, -1.0, 10], ['arbol', 14, 3.0, 24]],
    medialuna: [['palmera', 90, 1.7, 6], ['arbusto', 60, 2.0, 6], ['roca', 16, -0.8, 2.5]],
  };
  for (const isla of ISLAS) for (const [tipo, n, min, max] of plan[isla.id]) {
    const quiero = Math.round(n * (tipo === 'roca' ? 1 : calidad.vegetacion));
    for (let i = 0, puestos = 0; i < quiero * 40 && puestos < quiero; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * isla.radio * 1.05;
      const x = isla.x + Math.cos(a) * d, z = isla.z + Math.sin(a) * d, y = alturaTerreno(x, z), e = 1.5;
      if (y < min || y > max) continue;
      const pend = Math.hypot(alturaTerreno(x + e, z) - y, alturaTerreno(x, z + e) - y) / e;
      if (tipo !== 'roca' && pend > 0.55) continue;
      if (isla.id === 'candil' && tipo !== 'roca' && RESERVADO.some(q => Math.hypot(x - isla.x - q[0], z - isla.z - q[1]) < q[2])) continue;
      listas[tipo].push({ x, y: y - 0.12, z, giro: r() * 6.28, t: mezclar(0.75, 1.3, r()) * (tipo === 'roca' ? mezclar(0.8, 2.2, r()) : 1), luz: mezclar(0.86, 1.1, r()) });
      puestos++;
    }
  }
  return listas;
}

const FARO = [-38, -22], CASAS = [[30, 34, 0.3, '#d9553f'], [44, 22, -0.5, '#2a8791'], [16, 40, 0.9, '#e69a3a']];
const RESERVADO = [[...FARO, 9], ...CASAS.map(c => [c[0], c[1], 8])];

export class Islas {
  constructor(escena, calidad, ruidoTex) {
    const paso = calidad.detalleMar === 0 ? 3.6 : 2.4;
    for (const isla of ISLAS) {
      const m = new THREE.Mesh(mallaIsla(isla, paso), materialTerreno(ruidoTex, isla.roca));
      m.receiveShadow = true;
      escena.add(m);
    }
    const listas = repartir(calidad), mat = toon({ side: THREE.DoubleSide });
    const geos = { palmera: geoPalmera, arbol: geoArbol, arbusto: geoArbusto, roca: geoRoca };
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (const [tipo, lista] of Object.entries(listas)) {
      const im = new THREE.InstancedMesh(geos[tipo](), mat, lista.length);
      lista.forEach((p, i) => {
        M.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.giro), new THREE.Vector3(p.t, p.t, p.t));
        im.setMatrixAt(i, M); im.setColorAt(i, c.setScalar(p.luz));
      });
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      escena.add(im);
    }
    this.#pueblo(escena, mat);
  }

  #pueblo(escena, mat) {
    const isla = ISLAS[0], P = [], luces = [];
    // Faro.
    const fx = isla.x + FARO[0], fz = isla.z + FARO[1], fy = alturaTerreno(fx, fz) - 1;
    P.push(cilindro(3.6, 4.0, 1.8, '#a58d80', [fx, fy + 0.9, fz], undefined, 14));
    for (let i = 0; i < 6; i++) {
      const r = 2.7 - i * 0.2;
      P.push(cilindro(r - 0.2, r, 2.7, i % 2 ? '#e2553c' : '#fff3dc', [fx, fy + 3.1 + i * 2.7, fz], undefined, 16));
    }
    const yt = fy + 18;
    P.push(cilindro(2.5, 2.1, 0.5, '#5b2f22', [fx, yt + 0.2, fz], undefined, 16), cilindro(0, 2.0, 1.9, '#1f7f8c', [fx, yt + 3.9, fz], undefined, 12), bola(0.3, '#f7b93e', [fx, yt + 5.0, fz], undefined, 1));
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; P.push(cilindro(0.06, 0.06, 1, '#5b2f22', [fx + Math.cos(a) * 2.3, yt + 0.9, fz + Math.sin(a) * 2.3], undefined, 5)); }
    P.push(pintar(colocar(new THREE.TorusGeometry(2.3, 0.07, 5, 20), [fx, yt + 1.4, fz], [Math.PI / 2, 0, 0]), '#5b2f22'));
    luces.push(cilindro(1.25, 1.25, 2.4, '#ffffff', [fx, yt + 1.7, fz], undefined, 12));
    // Casas.
    for (const [dx, dz, giro, techo] of CASAS) {
      const x = isla.x + dx, z = isla.z + dz, y = alturaTerreno(x, z) - 0.6, g = [], v = [];
      g.push(caja(6, 4.2, 5, '#fff0d4', [0, 2.1, 0]), caja(6.3, 0.8, 5.3, '#a58d80', [0, 0.4, 0]));
      for (const l of [-1, 1]) g.push(caja(6.9, 0.35, 3.7, techo, [0, 5.15, l * 1.45], [l * 0.68, 0, 0]));
      const fr = new THREE.BufferGeometry();
      fr.setAttribute('position', new THREE.Float32BufferAttribute([3, 4.1, 2.5, 3, 4.1, -2.5, 3, 6.1, 0, -3, 4.1, -2.5, -3, 4.1, 2.5, -3, 6.1, 0], 3));
      fr.computeVertexNormals();
      g.push(pintar(fr, '#fff0d4'), caja(0.9, 1.9, 0.9, '#a58d80', [1.7, 6.2, -0.9]), caja(1.2, 2.3, 0.15, '#8a5230', [0, 1.5, 2.53]));
      for (const xx of [-1.9, 1.9]) { g.push(caja(1.25, 1.25, 0.12, '#8a5230', [xx, 2.4, 2.51])); v.push(caja(0.95, 0.95, 0.12, '#ffffff', [xx, 2.4, 2.57])); }
      for (const [de, a] of [[g, P], [v, luces]]) for (const k of de) a.push(colocar(k, [x, y, z], [0, giro, 0]));
    }
    // Muelle: sale de la playa del sur, la que mira al punto de partida.
    let mz = 30; const mx = isla.x + 8;
    while (alturaTerreno(mx, isla.z + mz) > 0.6 && mz < 200) mz++;
    const z0 = isla.z + mz - 5;
    for (let i = 0; i < 22; i++) P.push(caja(3, 0.18, 0.86, i % 3 ? '#c08a56' : '#ad7746', [mx, 1.75, z0 + i * 0.95]));
    for (let i = 0; i <= 4; i++) for (const l of [-1, 1]) P.push(cilindro(0.2, 0.22, 6, '#7a4a2f', [mx + l * 1.4, -0.4, z0 + 1 + i * 4.8], undefined, 7));
    // Cabaña de paja en el atolón.
    const at = ISLAS[2]; let ca = null;
    for (let a = 0; a < 6.28 && !ca; a += 0.05) { const x = at.x + Math.cos(a) * at.radio * 0.66, z = at.z + Math.sin(a) * at.radio * 0.66; if (alturaTerreno(x, z) > 3.2) ca = [x, alturaTerreno(x, z), z]; }
    if (ca) {
      const [x, y, z] = ca;
      P.push(cilindro(2.4, 2.5, 2.6, '#d9ab66', [x, y + 1.1, z], undefined, 10), cilindro(0.1, 3.7, 2.8, '#c08a3e', [x, y + 3.7, z], undefined, 10));
      luces.push(caja(1.1, 1.0, 5.1, '#ffffff', [x, y + 1.3, z]));
    }
    const malla = new THREE.Mesh(unir(P), mat);
    malla.castShadow = malla.receiveShadow = true;
    this.cristal = new THREE.MeshBasicMaterial();
    escena.add(malla, new THREE.Mesh(unir(luces), this.cristal));

    // Haz del faro: dos conos de luz que giran.
    const cono = new THREE.CylinderGeometry(0.7, 15, 230, 20, 1, true).translate(0, -115, 0).rotateX(-Math.PI / 2);
    this.matHaz = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uF: { value: 0 } },
      vertexShader: 'varying float vL; void main(){ vL = length(position) / 230.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vL; uniform float uF; void main(){ gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * uF * pow(max(0.0, 1.0 - vL), 1.6), 1.0); }',
    });
    this.haz = new THREE.Group();
    this.haz.position.set(fx, yt + 1.8, fz);
    this.haz.add(new THREE.Mesh(cono, this.matHaz), new THREE.Mesh(cono, this.matHaz));
    this.haz.children[1].rotation.y = Math.PI;
    escena.add(this.haz);
  }

  actualizar(dt, noche) {
    const f = suave(0.15, 0.7, noche);
    this.cristal.color.set('#7fa6b5').lerp(new THREE.Color('#ffd98a'), f);
    this.haz.rotation.y += dt * 0.55;
    this.haz.visible = f > 0.01;
    this.matHaz.uniforms.uF.value = f * 0.30;
  }
}
