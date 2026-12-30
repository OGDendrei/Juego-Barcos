// Las velas: telas que se hinchan, flamean y se recogen.
import * as THREE from 'three';
import { limitar, mezclar } from './util.js';

const NU = 12, NV = 10;

/** Pinta la tela en un lienzo: paños cosidos, refuerzos y, en la mayor, el emblema. */
function telaDibujada({ emblema = false, franja = null } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const k = c.getContext('2d');
  k.fillStyle = '#fff1d2'; k.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    k.fillStyle = i % 2 ? 'rgba(214,170,110,0.13)' : 'rgba(255,255,255,0.20)';
    k.fillRect(i * 64, 0, 64, 512);
    k.fillStyle = 'rgba(150,104,62,0.38)'; k.fillRect(i * 64 - 1, 0, 2, 512);
  }
  if (franja) { k.fillStyle = franja; k.fillRect(0, 418, 512, 46); }
  k.fillStyle = 'rgba(150,104,62,0.30)'; k.fillRect(0, 96, 512, 3);
  for (let i = 0; i < 16; i++) { k.fillStyle = '#a87647'; k.fillRect(i * 32 + 14, 96, 4, 26); }
  if (emblema) {
    // Emblema propio: un sol que asoma entre dos olas.
    k.save(); k.translate(256, 262);
    k.fillStyle = '#e8583e';
    for (let i = 0; i < 9; i++) {
      k.save(); k.rotate(-Math.PI / 2 + (i - 4) * 0.36);
      k.beginPath(); k.moveTo(84, -13); k.lineTo(i % 2 ? 122 : 142, 0); k.lineTo(84, 13); k.fill(); k.restore();
    }
    k.beginPath(); k.arc(0, 0, 72, Math.PI, 0); k.fill();
    k.lineCap = 'round'; k.lineWidth = 19;
    [['#1f7f8c', 22, 132], ['#1f7f8c', 58, 94]].forEach(([col, y, w]) => {
      k.strokeStyle = col; k.beginPath();
      for (let x = -w; x <= w; x += 4) k.lineTo(x, y + Math.sin(x / 21) * 11);
      k.stroke();
    });
    k.restore();
  }
  k.strokeStyle = '#a87647'; k.lineWidth = 12; k.strokeRect(3, 3, 506, 506);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

class Vela {
  constructor(crearMaterial, tela) {
    const g = new THREE.BufferGeometry(), uv = [], ind = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) uv.push(i / NU, 1 - j / NV);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
      ind.push(a, c, b, b, c, d);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NU + 1) * (NV + 1) * 3), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    this.malla = new THREE.Mesh(g, crearMaterial(telaDibujada(tela)));
    this.malla.castShadow = this.malla.receiveShadow = true;
    this.malla.frustumCulled = false;
    this.abierta = 0;
    this.panza = 0;
  }
  /** punto(u, v) devuelve [x, y, z] de cada nudo de la tela. */
  deformar(punto) {
    const p = this.malla.geometry.attributes.position;
    let o = 0;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { p.array.set(punto(i / NU, j / NV), o); o += 3; }
    p.needsUpdate = true;
    this.malla.geometry.computeVertexNormals();
    this.malla.visible = this.abierta > 0.03;
  }
}

/** Vela cuadra: cuelga de una verga. Popa = +z, así que hinchada va hacia -z. */
export class VelaCuadra extends Vela {
  constructor(mat, { arriba, abajo, alto, ...tela }) {
    super(mat, tela);
    Object.assign(this, { arriba, abajo, alto });
  }
  actualizar(dt, t, presion, flameo) {
    this.panza += (presion - this.panza) * Math.min(1, dt * 2.2);
    const d = this.abierta, B = this.panza * this.alto * 0.50 * mezclar(0.35, 1, d);
    this.deformar((u, v) => {
      const x = u * 2 - 1, media = mezclar(this.arriba, this.abajo, v) / 2;
      const arco = 0.13 * this.alto * (1 - x * x) * v * v * Math.min(1, 0.5 + Math.abs(this.panza));
      const ond = flameo * 0.22 * v * Math.sin(v * 7 + x * 3.2 - t * 9.5) + (1 - d) * 0.10 * Math.sin(v * 17 + x * 2);
      return [
        x * media * (1 - 0.05 * Math.abs(this.panza) * Math.sin(Math.PI * v)),
        -v * this.alto * d + arco * d,
        -B * (1 - 0.86 * x * x) * Math.sin(Math.PI * (0.10 + 0.76 * v)) + ond - 0.05,
      ];
    });
  }
  /** Puños bajos (las esquinas de abajo), para atar las escotas. */
  puno(lado) { return [lado * this.abajo / 2, -this.alto * this.abierta, -0.05]; }
}

/** Cangreja: va detrás del palo, entre dos perchas. Se recoge hacia el palo. */
export class VelaCangreja extends Vela {
  constructor(mat, { puntos, ...tela }) { super(mat, tela); this.q = puntos; }
  actualizar(dt, t, lado, presion, flameo) {
    this.panza += (lado * presion - this.panza) * Math.min(1, dt * 2);
    const [garganta, pico, amura, puno] = this.q, d = this.abierta;
    this.deformar((u, v) => {
      const w = u * mezclar(0.06, 1, d);
      const y = mezclar(mezclar(garganta[1], pico[1], w), mezclar(amura[1], puno[1], w), v);
      const z = mezclar(mezclar(garganta[0], pico[0], w), mezclar(amura[0], puno[0], w), v);
      const x = this.panza * 1.9 * Math.sin(Math.PI * Math.pow(u, 0.75)) * Math.sin(Math.PI * (0.08 + 0.84 * v)) * d
        + flameo * 0.24 * u * Math.sin(u * 8 + v * 3 - t * 10) + (1 - d) * 0.22 * Math.sin(u * 26);
      return [x, y, z];
    });
  }
}

/** Foque: triángulo entre el bauprés y el palo de proa. Se iza por el cable. */
export class VelaFoque extends Vela {
  constructor(mat, { amura, tope, puno, ...tela }) { super(mat, tela); Object.assign(this, { amura, tope, punoBase: puno }); }
  actualizar(dt, t, lado, presion, flameo) {
    this.panza += (lado * presion - this.panza) * Math.min(1, dt * 2);
    const d = this.abierta, a = this.amura, p = this.punoBase, m = (i, b) => mezclar(a[i], b[i], d);
    const H = [m(0, this.tope), m(1, this.tope), m(2, this.tope)];
    const C = this.puno = [limitar(this.panza * 2, -1, 1) * p[0] * d, m(1, p), m(2, p)];
    this.deformar((u, v) => {
      const f = i => mezclar(H[i], mezclar(a[i], C[i], u), v);
      const x = this.panza * 2.1 * Math.sin(Math.PI * (0.05 + 0.85 * u)) * Math.sin(Math.PI * Math.pow(v, 0.9) * 0.86) * d
        + flameo * 0.22 * u * v * Math.sin(u * 7 + v * 5 - t * 11);
      return [f(0) + x, f(1), f(2)];
    });
  }
}

/** Gallardete: una cinta que señala hacia dónde sopla. */
export class Gallardete {
  constructor(material, largo, alto) {
    this.largo = largo; this.alto = alto; this.n = 14;
    const g = new THREE.BufferGeometry(), ind = [];
    for (let i = 0; i < this.n; i++) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.n + 1) * 6), 3));
    g.setIndex(ind);
    this.malla = new THREE.Mesh(g, material);
    this.malla.frustumCulled = false;
  }
  actualizar(t, anguloViento, fuerza) {
    this.malla.rotation.y = anguloViento;
    const p = this.malla.geometry.attributes.position.array, tieso = limitar(fuerza / 14, 0.25, 1);
    for (let i = 0; i <= this.n; i++) {
      const s = i / this.n, h = this.alto * (1 - s * 0.85) / 2;
      const x = Math.sin(s * 7 - t * (5 + fuerza * 0.35)) * 0.30 * s, y = -(1 - tieso) * s * s * this.largo * 0.75;
      p.set([x, y + h, s * this.largo * mezclar(0.7, 1, tieso), x, y - h, s * this.largo * mezclar(0.7, 1, tieso)], i * 6);
    }
    this.malla.geometry.attributes.position.needsUpdate = true;
    this.malla.geometry.computeVertexNormals();
  }
}
