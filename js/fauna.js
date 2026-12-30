// Gaviotas y delfines.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.js';
import { NUDO } from './fisica.js';
import { ISLAS, alturaTerreno } from './terreno.js';
import { bola, contorno, pintar, toon, unir } from './dibujo.js';
import { RAD, acercar, azar, limitar, mezclar, suave } from './util.js';

function triangulos(lista, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lista.flat(2), 3));
  g.computeVertexNormals();
  return pintar(g, color);
}

/** Cuerpo de gaviota en una pieza: cabeza, pecho y cola afinada. */
function cuerpoLiso() {
  const perfil = [[-0.70, 0.01], [-0.66, 0.08], [-0.56, 0.135], [-0.45, 0.125], [-0.34, 0.15], [-0.12, 0.205], [0.12, 0.185], [0.36, 0.11], [0.58, 0.04], [0.62, 0.005]];
  const g = new THREE.LatheGeometry(perfil.map(([y, r]) => new THREE.Vector2(r, y)), 14).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.92 + 0.10 * suave(-0.25, -0.55, p.getZ(i)));
  g.computeVertexNormals();
  return pintar(g, (x, y) => (y > 0.10 ? '#ffffff' : '#f4f8fa'));
}

function geoGaviota() {
  const cuerpo = unir([
    cuerpoLiso(),
    pintar(new THREE.ConeGeometry(0.055, 0.24, 5).rotateX(-Math.PI / 2).translate(0, 0.07, -0.74), '#f4a02c'),
    triangulos([[[0, 0.03, 0.35], [-0.20, 0.03, 0.82], [0.20, 0.03, 0.82]]], '#eef3f6'),
    bola(0.028, '#22222c', [0.11, 0.14, -0.60], undefined, 1), bola(0.028, '#22222c', [-0.11, 0.14, -0.60], undefined, 1),
  ]);
  const ala = l => unir([
    triangulos([[[0, 0, -0.24], [0, 0, 0.18], [l * 0.75, 0.10, -0.32]], [[0, 0, 0.18], [l * 0.75, 0.10, 0.06], [l * 0.75, 0.10, -0.32]]], '#dfe8ee'),
    triangulos([[[l * 0.75, 0.10, -0.32], [l * 0.75, 0.10, 0.06], [l * 1.35, 0.02, -0.06]]], '#cfdbe4'),
    triangulos([[[l * 0.75, 0.10, -0.32], [l * 1.35, 0.02, -0.06], [l * 1.62, -0.02, 0.10]]], '#474c5e'),
  ]);
  return { cuerpo, izq: ala(-1), der: ala(1) };
}

function geoDelfin() {
  const L = 3.1, n = 18, m = 12, pos = [], col = [], c = new THREE.Color();
  const radio = s => 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(limitar(s * 0.97 + 0.03, 0, 1), 0.62)), 0.85) * (s < 0.13 ? mezclar(0.34, 1, suave(0.05, 0.15, s)) : 1) + 0.03;
  const punto = (s, a) => { const r = radio(s); return [Math.cos(a) * r * 0.88, Math.sin(a) * r + (s < 0.13 ? -0.06 : 0), (s - 0.42) * L]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const s0 = i / n, s1 = (i + 1) / n, a0 = j / m * 6.2832, a1 = (j + 1) / m * 6.2832;
    pos.push(...punto(s0, a0), ...punto(s0, a1), ...punto(s1, a0), ...punto(s1, a0), ...punto(s0, a1), ...punto(s1, a1));
    const h = Math.sin((a0 + a1) / 2);
    c.set(h < -0.35 && s0 < 0.72 ? '#f2f6f4' : h < 0.1 ? '#8fb6cf' : '#4c7ea6');
    for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Normales redondeadas a partir de la forma.
  const nor = [];
  for (let i = 0; i < pos.length; i += 3) { const l = Math.hypot(pos[i], pos[i + 1]) || 1; nor.push(pos[i] / l, pos[i + 1] / l, 0); }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const z = s => (s - 0.42) * L;
  return unir([g,
    triangulos([[[0, 0.34, z(0.38)], [0, 0.34, z(0.56)], [0, 0.82, z(0.60)]], [[0.05, 0.3, z(0.38)], [0, 0.82, z(0.60)], [0.05, 0.3, z(0.56)]]], '#41709a'),
    triangulos([-1, 1].map(l => [[l * 0.02, 0, z(0.95)], [l * 0.62, 0, z(1.10)], [0, 0, z(1.03)]]), '#41709a'),
    triangulos([-1, 1].map(l => [[l * 0.3, -0.16, z(0.27)], [l * 0.3, -0.16, z(0.37)], [l * 0.82, -0.42, z(0.44)]]), '#41709a'),
    ...[-1, 1].map(l => bola(0.035, '#1c2230', [l * 0.27, 0.04, z(0.155)], undefined, 1)),
  ]);
}

export class Fauna {
  constructor(escena, calidad, { salpicar, estela, sonido }) {
    Object.assign(this, { salpicar, estela, sonido });
    const r = azar(99), mat = toon({ side: THREE.DoubleSide, emissive: '#1a2028' }), geo = geoGaviota();
    this.gaviotas = Array.from({ length: calidad.gaviotas }, (_, i) => {
      const g = new THREE.Group(), cuerpo = new THREE.Mesh(geo.cuerpo, mat), izq = new THREE.Mesh(geo.izq, mat), der = new THREE.Mesh(geo.der, mat);
      izq.position.x = -0.1; der.position.x = 0.1;
      g.add(cuerpo, izq, der); g.scale.setScalar(1.25); g.rotation.order = 'YXZ';
      escena.add(g);
      const conBarco = i % 3 !== 2, isla = ISLAS[i % ISLAS.length];
      return {
        g, izq, der, conBarco, cx: conBarco ? 0 : isla.x, cz: conBarco ? 0 : isla.z, base: conBarco ? 0 : 14,
        radio: conBarco ? mezclar(9, 34, r()) : mezclar(30, 90, r()), alto: mezclar(9, 25, r()), a: r() * 6.28,
        vel: mezclar(6, 9, r()) * (r() < 0.5 ? -1 : 1), fase: r() * 50, aleteo: r() * 6,
      };
    });
    const gd = geoDelfin();
    this.delfines = Array.from({ length: calidad.delfines }, (_, i) => {
      const m = toon({ side: THREE.DoubleSide }), curva = { value: 0 };
      m.onBeforeCompile = s => {
        s.uniforms.uCurva = curva;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uCurva;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= uCurva * position.z * position.z;');
      };
      m.customProgramCacheKey = () => 'delfin';
      const malla = new THREE.Mesh(gd, m);
      malla.castShadow = true; malla.visible = false; malla.rotation.order = 'YXZ'; malla.scale.setScalar(1.15);
      escena.add(malla);
      return { malla, curva, lado: i % 2 ? 1 : -1, fuera: 7.2 + Math.floor(i / 2) * 3 + r(), fase: i * 0.31, ritmo: mezclar(0.30, 0.36, r()), dentro: true, seguro: false };
    });
    this.ganas = 0; this.presencia = 0; this.graznido = 5; this.t = 0;
  }

  actualizar(dt, barco, agua, camara) {
    this.t += dt;
    this.camara = camara;
    this.#volar(dt, barco);
    this.#nadar(dt, barco, agua);
  }

  #volar(dt, b) {
    for (const g of this.gaviotas) {
      if (g.conBarco) { const k = 1 - Math.exp(-dt * 0.9); g.cx += (b.x - g.cx) * k; g.cz += (b.z - g.cz) * k; if (Math.hypot(b.x - g.cx, b.z - g.cz) > 200) { g.cx = b.x; g.cz = b.z; } }
      const t = this.t + g.fase, radio = g.radio * (1 + 0.25 * Math.sin(t * 0.17));
      g.a += g.vel / radio * dt;
      const x = g.cx + Math.cos(g.a) * radio, z = g.cz + Math.sin(g.a) * radio * 0.8;
      const y = g.alto + 3 * Math.sin(t * 0.23) + g.base;
      const o = g.g.position, vx = (x - o.x) / Math.max(dt, 1e-3), vz = (z - o.z) / Math.max(dt, 1e-3);
      o.set(x, Math.max(y, alturaTerreno(x, z) + 6), z);
      const s = Math.sign(g.vel);
      if (Math.hypot(vx, vz) > 0.5) g.g.rotation.y = Math.atan2(-vx, -vz);
      g.g.rotation.z = -s * 0.35;
      g.g.visible = o.distanceToSquared(this.camara.position) > 400;   // que no tapen la vista
      // Bate las alas a ratos y luego planea.
      const bate = suave(-0.1, 0.3, Math.sin(t * 0.7)), ang = 0.12 + bate * 0.62 * Math.sin(t * 9.5);
      g.der.rotation.z = ang; g.izq.rotation.z = -ang;
    }
    this.graznido -= dt;
    if (this.graznido < 0) {
      this.graznido = 7 + Math.random() * 16;
      const cerca = this.gaviotas.some(g => g.g.position.distanceTo(new THREE.Vector3(b.x, 8, b.z)) < 60);
      if (cerca) this.sonido.gaviota();
    }
  }

  #nadar(dt, b, agua) {
    const F = AJUSTES.fauna;
    const rapido = b.velocidad > (this.ganas > 0.99 ? F.delfinesHasta : F.delfinesDesde) && !b.varado;
    this.ganas = acercar(this.ganas, rapido ? 1 : 0, dt / (rapido ? F.segundosParaVenir : 3));
    const antes = this.presencia;
    this.presencia = acercar(this.presencia, this.ganas > 0.99 ? 1 : 0, dt / 6);
    if (antes === 0 && this.presencia > 0) this.sonido.delfin();
    const p = suave(0, 1, this.presencia), s = Math.sin(b.rumbo * RAD), c = Math.cos(b.rumbo * RAD);
    const marcha = Math.max(3, b.velocidad * NUDO * AJUSTES.barco.escalaVelocidad);
    for (const d of this.delfines) {
      if (p < 0.05) { d.malla.visible = false; d.dentro = true; continue; }
      d.fase += d.ritmo * dt;
      const k = d.fase % 1, salto = 0.42;
      const adelante = 4 + 5 * Math.sin(this.t * 0.21 + d.fuera) - (1 - p) * 34, lado = d.lado * (d.fuera + 1.2 * Math.sin(this.t * 0.4 + d.fuera) + (1 - p) * 12);
      const x = b.x + s * adelante + c * lado, z = b.z - c * adelante + s * lado;
      if (k > salto) d.seguro = alturaTerreno(x, z) < -6 && p > 0.35;   // decide antes de saltar
      const u = k / salto, enAire = k < salto && d.seguro, alt = 2.5, w = agua(x, z);
      const y = enAire ? w - 0.7 + alt * 4 * u * (1 - u) * 0.95 : w - 0.7 - 1.6 * Math.sin(Math.PI * Math.min(1, (k - salto) / (1 - salto)));
      const vy = enAire ? alt * 4 * (1 - 2 * u) * d.ritmo / salto : 0;
      d.malla.position.set(x, y, z);
      d.malla.rotation.set(Math.atan2(vy, marcha * 0.8), -b.rumbo * RAD, 0);
      d.curva.value = enAire ? 0.13 : 0.05 * Math.sin(this.t * 8);
      d.malla.visible = enAire;
      const dentro = y < w + 0.1;
      if (dentro !== d.dentro && (enAire || dentro)) {
        this.salpicar.corona(x, w + 0.1, z, 9, 2.6, s * marcha * 0.45, -c * marcha * 0.45);
        for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.5; this.estela.mancha(x + Math.cos(a) * r * 0.4, z + Math.sin(a) * r * 0.4, Math.cos(a) * r, Math.sin(a) * r, 0.3 + Math.random() * 0.6, 0.3, 1 + Math.random() * 1.3, 0.85); }
      }
      d.dentro = dentro;
    }
  }
}
