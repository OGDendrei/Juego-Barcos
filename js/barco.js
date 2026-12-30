// El modelo del barco: casco, cubierta, palos, vergas, cabos y farol.
// Proa = -z, estribor = +x, y = 0 es la línea de agua.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.js';
import { bola, caja, cilindro, colocar, contorno, palo, pintar, toon, unir } from './dibujo.js';
import { Gallardete, VelaCangreja, VelaCuadra, VelaFoque } from './velas.js';
import { RAD, acercar, azar, limitar, suave } from './util.js';

const COLOR = {
  tablas: ['#a9653a', '#9c5a32', '#b26e40', '#944f2c'], fondo: ['#226a73', '#1d5f69', '#27747c'],
  linea: '#ffedc4', banda: ['#e2553c', '#d94c36'], cinton: '#5b2f22', oro: '#f7b93e',
  cubierta: ['#e0b074', '#d6a366', '#e8bb82'], interior: '#7f4429', palo: '#b97b45', perchas: '#8f5530',
  cabo: '#4a2f28', gallardete: '#e8583e',
};

// ---------- Forma del casco ----------
const quilla = t => -1.7 + (t < -0.5 ? ((-t - 0.5) / 0.5) ** 2 * 1.5 : 0) + (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 * 1.0 : 0);
const regala = t => 1.75 + (t < 0 ? 1.35 * (-t) ** 2.3 : 1.65 * t ** 1.7);
const manga = t => 2.75 * (t < 0 ? Math.max(0, 1 - (-t) ** 2.6) ** 0.75 : 1 - 0.30 * t ** 2.2);
const lanzamiento = (t, f) => t * 9.2 + (t < 0 ? -((-t) ** 7) * 1.7 * f : t ** 7 * 1.0 * f);
/** Punto del casco: t = de proa (-1) a popa (1); f = altura de quilla (0) a borda (1). */
function casco(t, f, lado) {
  const a = Math.acos(1 - Math.min(1, Math.max(0, f)));
  return [lado * manga(t) * Math.sin(a) ** 0.7, quilla(t) + (regala(t) - quilla(t)) * f, lanzamiento(t, f)];
}
const fraccion = (t, y) => (y - quilla(t)) / (regala(t) - quilla(t));

function geometriaSuelta(tri, normales, colores) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  if (normales) g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3)); else g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
  return g;
}

function hacerCasco() {
  // Filas de tablas: 5 bajo el agua, la línea clara y el resto hasta la borda.
  const N = 44, M = 17, rnd = azar(8), pos = [], nor = [], col = [], c = new THREE.Color();
  const fila = (t, j) => (j <= 5 ? j / 5 * fraccion(t, 0.14) : j === 6 ? fraccion(t, 0.40)
    : fraccion(t, 0.40) + (1 - fraccion(t, 0.40)) * (j - 6) / (M - 6));
  const normal = (t, f, l) => {
    const e = 0.01, T = limitar(t, -0.985, 0.99), F = limitar(f, 0.02, 0.985);
    const a = casco(T - e, F, l), b = casco(T + e, F, l), p = casco(T, F - e, l), q = casco(T, F + e, l);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const n = new THREE.Vector3(...v).cross(new THREE.Vector3(...u)).multiplyScalar(l).normalize();
    return n.toArray();
  };
  for (const l of [-1, 1]) for (let j = 0; j < M; j++) {
    const corte = Math.floor(rnd() * 6);
    let tono = 0;
    for (let i = 0; i < N; i++) {
      const t0 = i / N * 2 - 1, t1 = (i + 1) / N * 2 - 1, f = (t, k) => [t, fila(t, j + k)];
      if ((i + corte) % 6 === 0) tono = Math.floor(rnd() * 12);
      const color = j >= M - 4 && j < M - 1 ? COLOR.banda[tono % 2]
        : j < 5 ? COLOR.fondo[tono % 3] : j === 5 ? COLOR.linea : COLOR.tablas[tono % 4];
      c.set(color);
      const v = [f(t0, 0), f(t1, 0), f(t1, 1), f(t0, 1)];
      const orden = l > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const k of orden) {
        pos.push(...casco(...v[k], l)); nor.push(...normal(...v[k], l)); col.push(c.r, c.g, c.b);
      }
    }
  }
  return geometriaSuelta(pos, nor, col);
}

/** Suelo de tablas a una altura fija, ajustado a la forma del casco. */
function hacerCubierta(t0, t1, y) {
  const pos = [], col = [], c = new THREE.Color(), filas = 14, tablas = 12, rnd = azar(3);
  const tonos = Array.from({ length: tablas }, () => COLOR.cubierta[Math.floor(rnd() * 3)]);
  const semi = t => Math.max(0, casco(t, Math.min(1, fraccion(t, y)), 1)[0] - 0.12);
  for (let i = 0; i < filas; i++) {
    const a = t0 + (t1 - t0) * i / filas, b = t0 + (t1 - t0) * (i + 1) / filas;
    const za = lanzamiento(a, fraccion(a, y)), zb = lanzamiento(b, fraccion(b, y));
    for (let k = 0; k < tablas; k++) {
      const u = k / tablas * 2 - 1, v = (k + 1) / tablas * 2 - 1;
      const A = [u * semi(a), y, za], B = [v * semi(a), y, za], C = [u * semi(b), y, zb], D = [v * semi(b), y, zb];
      pos.push(...A, ...C, ...B, ...B, ...C, ...D);
      c.set(tonos[k]); for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
    }
  }
  return geometriaSuelta(pos, null, col);
}

/** Cara interior de la borda, desde la cubierta hasta la regala. */
function hacerInterior(t0, t1, y) {
  const pos = [], col = [], c = new THREE.Color(COLOR.interior), n = 24;
  for (const l of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + 1) / n;
    const punto = (t, arriba) => {
      const p = casco(t, arriba ? 1 : fraccion(t, y), l);
      return [l * Math.max(0, Math.abs(p[0]) - 0.13), p[1], p[2]];
    };
    const A = punto(a, 0), B = punto(b, 0), C = punto(a, 1), D = punto(b, 1);
    pos.push(...(l > 0 ? [...A, ...B, ...C, ...B, ...D, ...C] : [...A, ...C, ...B, ...B, ...C, ...D]));
    for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
  }
  return geometriaSuelta(pos, null, col);
}

/** Moldura que recorre el casco a una altura dada. */
function moldura(f, radio, color, afuera = 0.03, t0 = -1, t1 = 1) {
  const p = [], n = 30;
  for (const l of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = casco(t0 + (t1 - t0) * i / n, f, l), b = casco(t0 + (t1 - t0) * (i + 1) / n, f, l);
    a[0] += l * afuera; b[0] += l * afuera;
    p.push(palo(a, b, radio, radio, color, 5));
  }
  return p;
}

function hacerPopa() {
  const pos = [], col = [], c = new THREE.Color('#8a4a2b'), n = 14, centro = [0, 1.4, casco(1, fraccion(1, 1.4), 1)[2]];
  const borde = [];
  for (let i = 0; i <= n; i++) borde.push(casco(1, 1 - i / n, -1));
  for (let i = 0; i <= n; i++) borde.push(casco(1, i / n, 1));
  borde.push(borde[0]);
  for (let i = 0; i < borde.length - 1; i++) {
    pos.push(...centro, ...borde[i], ...borde[i + 1]);
    for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b);
  }
  return geometriaSuelta(pos, null, col);
}

const PALOS = [
  { z: -4.7, pie: 0.9, tope: 15.2, escala: 0.90 },   // trinquete (proa)
  { z: 1.5, pie: 0.9, tope: 17.2, escala: 1.0 },     // mayor
];
const VERGAS = [{ y: 7.5, ancho: 8.6, abajo: 9.0, alto: 4.7 }, { y: 12.3, ancho: 6.4, abajo: 8.2, alto: 4.5 }];
const BAUPRES = [[0, 2.55, -9.0], [0, 4.35, -15.2]];

function hacerDetalles() {
  const O = COLOR.oro, P = [];
  // Regala, cintones y roda.
  P.push(...moldura(1.0, 0.13, COLOR.cinton, -0.05), ...moldura(0.76, 0.075, O, 0.03), ...moldura(0.56, 0.10, COLOR.cinton, 0.02));
  for (let i = 0; i < 9; i++) {
    const a = casco(-1, i / 9, 1), b = casco(-1, (i + 1) / 9, 1);
    P.push(palo([0, a[1], a[2] - 0.05], [0, b[1], b[2] - 0.05], 0.17, 0.17, COLOR.cinton, 6));
  }
  // Paredes que separan los niveles de cubierta.
  const zp = lanzamiento(0.42, 0.7), zq = lanzamiento(-0.62, 0.7);
  P.push(caja(4.9, 1.15, 0.16, COLOR.interior, [0, 1.52, zp]), caja(4.0, 0.72, 0.14, COLOR.interior, [0, 1.32, zq]));
  P.push(caja(1.0, 0.95, 0.1, '#5b2f22', [1.0, 1.42, zp - 0.1]), bola(0.06, O, [1.35, 1.42, zp - 0.18], undefined, 1));
  // Barandilla de la toldilla y escalera.
  for (let i = -3; i <= 3; i++) if (Math.abs(i + 2) > 0.5) P.push(cilindro(0.05, 0.07, 0.72, O, [i * 0.66, 2.45, zp], undefined, 6));
  P.push(caja(4.6, 0.10, 0.16, COLOR.cinton, [0, 2.84, zp]));
  for (let i = 0; i < 4; i++) P.push(caja(0.9, 0.12, 0.28, COLOR.palo, [-1.32, 1.15 + i * 0.25, zp - 0.85 + i * 0.22]));
  // Timón de rueda.
  const zr = 6.0;
  P.push(caja(0.34, 0.95, 0.30, COLOR.interior, [0, 2.5, zr]));
  P.push(pintar(colocar(new THREE.TorusGeometry(0.52, 0.055, 6, 18), [0, 3.05, zr - 0.25]), COLOR.palo));
  for (let i = 0; i < 4; i++) P.push(caja(1.42, 0.06, 0.06, COLOR.palo, [0, 3.05, zr - 0.25], [0, 0, i * Math.PI / 4]));
  P.push(bola(0.12, O, [0, 3.05, zr - 0.3], undefined, 1));
  // Escotilla, barriles, cajas y rollo de cabo.
  P.push(caja(1.8, 0.28, 1.5, COLOR.interior, [0, 1.08, -1.6]));
  for (let i = 0; i < 5; i++) P.push(caja(1.6, 0.07, 0.14, COLOR.palo, [0, 1.25, -2.15 + i * 0.28]));
  for (const [x, z] of [[-1.75, 2.9], [-1.15, 3.0], [1.85, -0.6]]) {
    P.push(cilindro(0.27, 0.27, 0.8, '#a8622f', [x, 1.36, z], undefined, 10), cilindro(0.31, 0.31, 0.34, '#bb7440', [x, 1.36, z], undefined, 10));
    P.push(cilindro(0.325, 0.325, 0.06, '#4c4f5c', [x, 1.20, z], undefined, 10), cilindro(0.325, 0.325, 0.06, '#4c4f5c', [x, 1.52, z], undefined, 10));
  }
  P.push(caja(0.75, 0.62, 0.75, '#c98a4c', [1.75, 1.27, 0.7], [0, 0.25, 0]), caja(0.78, 0.09, 0.78, '#8a5230', [1.75, 1.42, 0.7], [0, 0.25, 0]));
  P.push(pintar(colocar(new THREE.TorusGeometry(0.30, 0.09, 6, 14), [-1.7, 1.05, -0.6], [Math.PI / 2, 0, 0]), '#e9cf9a'));
  P.push(cilindro(0.34, 0.42, 0.6, COLOR.interior, [0, 1.95, -6.9], undefined, 8));
  // Espejo de popa: ventanas y adornos.
  const zv = casco(1, fraccion(1, 2.1), 1)[2];
  P.push(caja(3.3, 0.10, 0.18, O, [0, 1.62, zv]), caja(3.5, 0.10, 0.18, O, [0, 2.62, zv + 0.12]));
  for (const x of [-1.05, 0, 1.05]) P.push(caja(0.82, 0.82, 0.10, O, [x, 2.12, zv + 0.04]));
  P.push(caja(0.18, 2.3, 0.7, COLOR.cinton, [0, -0.35, 9.35]));   // pala del timón
  // Mascarón propio: una ola dorada que se enrosca.
  for (let i = 0; i < 14; i++) {
    const p = k => { const a = k / 14 * 4.6 - 0.6, r = 0.85 * (1 - k / 14 * 0.78); return [0, 2.35 + Math.sin(a) * r, -11.45 - Math.cos(a) * r * 0.9]; };
    P.push(palo(p(i), p(i + 1), 0.24 * (1 - i / 17), 0.24 * (1 - (i + 1) / 17), O, 7));
  }
  // Anclas a los lados de la proa.
  for (const l of [-1, 1]) {
    P.push(palo([l * 1.85, 2.2, -7.4], [l * 2.0, 0.95, -7.3], 0.07, 0.07, '#4c4f5c', 6));
    P.push(pintar(colocar(new THREE.TorusGeometry(0.42, 0.07, 5, 10, Math.PI), [l * 2.0, 1.35, -7.3], [0, Math.PI / 2, Math.PI]), '#4c4f5c'));
  }
  // Farol de popa.
  P.push(palo([0, 3.3, 9.7], [0, 4.5, 10.2], 0.07, 0.06, O, 6), cilindro(0.05, 0.30, 0.22, O, [0, 5.18, 10.2], undefined, 8), cilindro(0.24, 0.18, 0.08, O, [0, 4.52, 10.2], undefined, 8));
  // Bauprés y palos.
  P.push(palo(...BAUPRES, 0.24, 0.11, COLOR.palo, 8));
  for (const m of PALOS) {
    P.push(palo([0, m.pie, m.z], [0, m.tope * 0.62, m.z], 0.27, 0.21, COLOR.palo, 10), palo([0, m.tope * 0.60, m.z + 0.08], [0, m.tope, m.z + 0.08], 0.17, 0.08, COLOR.perchas, 8));
    P.push(cilindro(0.85, 0.6, 0.20, COLOR.interior, [0, m.tope * 0.585, m.z], undefined, 12), pintar(colocar(new THREE.TorusGeometry(0.85, 0.06, 5, 16), [0, m.tope * 0.585 + 0.32, m.z], [Math.PI / 2, 0, 0]), COLOR.perchas));
    P.push(bola(0.16, O, [0, m.tope + 0.05, m.z + 0.08], undefined, 1));
    for (const y of [2.6, 4.4, 6.2]) P.push(cilindro(0.265, 0.265, 0.12, '#e9cf9a', [0, y, m.z], undefined, 10));
  }
  return P;
}

function hacerJarcia() {
  const p = [];
  for (const m of PALOS) for (const l of [-1, 1]) {
    const arriba = [l * 0.12, m.tope * 0.6, m.z], pies = [0.35, 1.25, 2.15].map(d => {
      const t = (m.z + d) / 9.2, q = casco(t, 1, l); return [q[0], q[1], m.z + d];
    });
    for (const f of pies) p.push(...f, ...arriba);
    for (let i = 1; i < 11; i++) {        // flechastes: los peldaños de cuerda
      const k = i / 12, u = f => f.map((v, j) => v + (arriba[j] - v) * k);
      p.push(...u(pies[0]), ...u(pies[2]));
    }
    const b = casco((m.z + 2.8) / 9.2, 1, l);
    p.push(l * 0.05, m.tope - 0.6, m.z, b[0], b[1], m.z + 2.8);
  }
  const [F, M] = PALOS;
  p.push(0, F.tope - 0.4, F.z, ...BAUPRES[1], 0, F.tope * 0.6, F.z, 0, 3.4, -12.0);
  p.push(0, M.tope - 0.4, M.z, 0, F.tope * 0.62, F.z, 0, M.tope * 0.6, M.z, 0, 2.2, F.z + 0.4);
  p.push(...BAUPRES[1], 0, 0.6, -9.9);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

export class Barco {
  constructor(escena, calidad) {
    this.grupo = new THREE.Group();
    this.grupo.rotation.order = 'YXZ';
    escena.add(this.grupo);
    const madera = toon({ side: THREE.DoubleSide });
    const sombra = m => { m.castShadow = m.receiveShadow = true; return m; };

    const cascoMalla = sombra(new THREE.Mesh(unir([
      hacerCasco(), hacerPopa(),
      hacerCubierta(-0.63, 0.43, 0.95), hacerCubierta(0.42, 1.0, 2.08), hacerCubierta(-0.97, -0.62, 1.66),
      hacerInterior(-0.63, 0.43, 0.95), hacerInterior(0.42, 1.0, 2.08), hacerInterior(-0.99, -0.62, 1.66),
    ]), madera));
    const detalles = sombra(new THREE.Mesh(unir(hacerDetalles()), madera));
    if (calidad.contornos) { contorno(cascoMalla, 0.06); contorno(detalles, 0.035); }
    this.materialCabo = new THREE.LineBasicMaterial({ color: COLOR.cabo });
    this.grupo.add(cascoMalla, detalles, new THREE.LineSegments(hacerJarcia(), this.materialCabo));

    // Cristales que se encienden de noche.
    this.cristal = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const zv = casco(1, fraccion(1, 2.1), 1)[2];
    const vidrios = [-1.05, 0, 1.05].map(x => caja(0.62, 0.62, 0.1, '#ffffff', [x, 2.12, zv + 0.10]));
    vidrios.push(cilindro(0.21, 0.17, 0.52, '#ffffff', [0, 4.82, 10.2], undefined, 8));
    this.grupo.add(new THREE.Mesh(unir(vidrios), this.cristal));
    this.farol = new THREE.PointLight('#ff9d45', 0, 34, 1.6);
    this.farol.position.set(0, 5.0, 10.0);
    this.grupo.add(this.farol);
    this.luzFarol = new THREE.Vector4();

    // Velas.
    this.materialesVela = [];
    const tela = textura => {
      const m = new THREE.MeshToonMaterial({ gradientMap: madera.gradientMap, map: textura, side: THREE.DoubleSide, emissive: '#fff1d2', emissiveMap: textura });
      this.materialesVela.push(m);
      return m;
    };
    this.arboles = PALOS.map((m, k) => {
      const g = new THREE.Group();
      g.position.set(0, 0, m.z);
      const perchas = [], e = m.escala;
      const velas = VERGAS.map((v, j) => {
        const y = v.y * (k ? 1 : 0.95), a = v.ancho * e / 2;
        perchas.push(palo([-a - 0.5, y, -0.42], [0, y, -0.42], 0.07, 0.14, COLOR.perchas, 7), palo([0, y, -0.42], [a + 0.5, y, -0.42], 0.14, 0.07, COLOR.perchas, 7));
        const vela = new VelaCuadra(tela, { arriba: v.ancho * e, abajo: v.abajo * e, alto: v.alto * (k ? 1 : 0.95), emblema: k === 1 && j === 0, franja: j === 1 ? '#e8583e' : null });
        vela.malla.position.set(0, y - 0.1, -0.5);
        vela.nivel = j === 1 ? 2 : k === 0 ? 3 : 4;
        // Rollo de tela que se ve sobre la verga cuando la vela está recogida.
        vela.rollo = sombra(new THREE.Mesh(pintar(new THREE.CapsuleGeometry(0.24, v.ancho * e * 0.86, 4, 8).rotateZ(Math.PI / 2), '#f3dfb6'), madera));
        vela.rollo.position.set(0, y + 0.02, -0.55);
        g.add(vela.malla, vela.rollo);
        return vela;
      });
      const mp = sombra(new THREE.Mesh(unir(perchas), madera));
      if (calidad.contornos) contorno(mp, 0.03);
      g.add(mp);
      this.grupo.add(g);
      return { grupo: g, velas };
    });

    const mz = PALOS[1].z;
    this.cangreja = new VelaCangreja(tela, { puntos: [[0.35, 8.6], [5.3, 11.3], [0.35, 4.0], [7.2, 4.3]], franja: '#1f7f8c' });
    this.cangreja.nivel = 1;
    this.botavara = new THREE.Group();
    this.botavara.position.set(0, 0, mz);
    this.botavara.add(this.cangreja.malla, sombra(new THREE.Mesh(unir([
      palo([0, 3.9, 0.2], [0, 4.15, 7.6], 0.12, 0.08, COLOR.perchas, 7), palo([0, 8.55, 0.2], [0, 11.45, 5.6], 0.11, 0.07, COLOR.perchas, 7)]), madera)));
    this.grupo.add(this.botavara);
    this.foque = new VelaFoque(tela, { amura: [0, 4.35, -14.7], tope: [0, 12.6, -5.8], puno: [1.7, 3.5, -5.9] });
    this.foque.nivel = 1;
    this.grupo.add(this.foque.malla);
    this.velas = [...this.arboles.flatMap(a => a.velas), this.cangreja, this.foque];

    const matGallardete = toon({ vertexColors: false, color: COLOR.gallardete, side: THREE.DoubleSide, emissive: '#5a1408' });
    this.gallardetes = PALOS.map((m, i) => {
      const f = new Gallardete(matGallardete, i ? 4.2 : 2.8, i ? 0.75 : 0.55);
      f.malla.position.set(0, m.tope - 0.25, m.z + 0.08);
      this.grupo.add(f.malla);
      return f;
    });

    // Escotas: cabos que siguen las esquinas de las velas.
    this.escotas = new THREE.BufferGeometry();
    this.escotas.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6), 3));
    const lineas = new THREE.LineSegments(this.escotas, this.materialCabo);
    lineas.frustumCulled = false;
    this.grupo.add(lineas);
    this.giroBotavara = 0;
    this.t = 0;
  }

  actualizar(dt, f, viento, noche) {
    this.t += dt;
    const t = this.t, g = this.grupo, V = AJUSTES.velas;
    g.position.set(f.x, f.altura, f.z);
    g.rotation.set(f.cabeceo * RAD, -f.rumbo * RAD, f.escora * RAD);

    const rel = f.relativo * RAD, fuerza = limitar(0.35 + viento.fuerza / 26, 0.4, 1.1);
    // Cuánto empuja el viento de frente sobre las velas cuadras (negativo = al revés).
    const empuje = -Math.cos(f.vergas * RAD + rel);
    const presion = Math.sign(empuje) * Math.sqrt(Math.abs(empuje)) * fuerza * (empuje < 0 ? 0.45 : 1);
    const flameo = limitar(1 - Math.abs(empuje) * 3.2, 0.06, 1) * fuerza;
    this.flameo = flameo * f.despliegue;
    for (const v of this.velas) v.abierta = acercar(v.abierta, f.nivel >= v.nivel ? 1 : 0, dt / V.segundosDesplegar);

    for (const a of this.arboles) {
      a.grupo.rotation.y = f.vergas * RAD;
      for (const v of a.velas) {
        v.actualizar(dt, t, presion, flameo);
        const r = Math.max(0.12, 1 - v.abierta * 0.75);
        v.rollo.scale.set(1, r, r);
      }
    }
    const sota = -Math.sign(f.relativo || 1);     // lado hacia el que cae la tela
    const abierto = 9 + 46 * (1 - Math.min(1, Math.abs(f.vergas) / V.giroMaximo));
    this.giroBotavara = acercar(this.giroBotavara, sota * abierto, 48 * dt);
    this.botavara.rotation.y = this.giroBotavara * RAD;
    const lleno = suave(8, 40, Math.abs(f.relativo)) * fuerza;
    this.cangreja.actualizar(dt, t, sota, lleno * 0.8, limitar(1.1 - lleno * 1.4, 0.05, 1));
    this.foque.actualizar(dt, t, sota, lleno * (Math.abs(f.relativo) > 150 ? 0.5 : 0.85), limitar(1.1 - lleno * 1.4, 0.05, 1));

    this.gallardetes.forEach((b, i) => b.actualizar(t + i * 3, -rel, viento.fuerza));
    this.#atarEscotas();

    const parpadeo = 0.93 + 0.07 * Math.sin(t * 9) * Math.sin(t * 5.3);
    this.farol.intensity = noche * 130 * parpadeo;
    this.cristal.color.set('#6f93a6').lerp(new THREE.Color('#ffd27a'), suave(0.15, 0.7, noche));
    const p = this.farol.getWorldPosition(new THREE.Vector3());
    this.luzFarol.set(p.x, p.y, p.z, noche * parpadeo);
    for (const m of this.materialesVela) m.emissiveIntensity = 0.20 * (1 - noche) + 0.03;
  }

  #atarEscotas() {
    const p = this.escotas.attributes.position.array;
    let o = 0;
    const une = (a, b) => { p.set(a, o); p.set(b, o + 3); o += 6; };
    for (const a of this.arboles) {
      const v = a.velas[0], r = a.grupo.rotation.y, c = Math.cos(r), s = Math.sin(r);
      for (const l of [-1, 1]) {
        const [x, y, z] = v.puno(l), zz = z - 0.5;
        const pos = [x * c + zz * s, y + v.malla.position.y, -x * s + zz * c + a.grupo.position.z];
        une(v.abierta > 0.05 ? pos : [l * 2.4, 1.9, a.grupo.position.z + 2], [l * 2.4, 1.9, a.grupo.position.z + 2]);
      }
    }
    une(this.foque.puno, [this.foque.puno[0] > 0 ? 2.1 : -2.1, 1.9, -3.4]);
    const b = this.giroBotavara * RAD;
    une([Math.sin(b) * 6.6, 4.1, PALOS[1].z + Math.cos(b) * 6.6], [0, 2.4, 8.2]);
    this.escotas.attributes.position.needsUpdate = true;
  }
}
