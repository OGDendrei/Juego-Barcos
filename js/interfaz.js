// Lo que se ve encima del juego: brújula, velocidad, velas, timón y carteles.
import { AJUSTES } from './ajustes.js';
import { nombreRumbo } from './fisica.js';
import { ISLAS } from './terreno.js';
import { RAD } from './util.js';

const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const nuevo = (tipo, atr, padre) => {
  const e = document.createElementNS(SVG, tipo);
  for (const [k, v] of Object.entries(atr)) e.setAttribute(k, v);
  padre.append(e);
  return e;
};
const coma = v => v.toFixed(1).replace('.', ',');

export class Interfaz {
  constructor() {
    this.cache = new Map();
    this.#hacerRosa();
    const r = 97, a = 33 * RAD;
    document.querySelector('.muerta').setAttribute('d', `M0,0 L${-Math.sin(a) * r},${-Math.cos(a) * r} A${r},${r} 0 0 1 ${Math.sin(a) * r},${-Math.cos(a) * r} Z`);
    this.pips = [...$('niveles').children];
    this.finCartel = 0; this.finConsejo = 0; this.t = 0;
  }

  #hacerRosa() {
    const g = $('rosa');
    for (let i = 0; i < 24; i++) {
      const p = i % 6 === 0; if (p) continue;
      nuevo('line', { x1: 0, y1: -97, x2: 0, y2: i % 3 ? -90 : -84, class: 'raya', transform: `rotate(${i * 15})` }, g);
    }
    this.letras = ['N', 'E', 'S', 'O'].map((l, i) => {
      const t = nuevo('text', i ? {} : { class: 'norte' }, g); t.textContent = l; t.angulo = i * 90; return t;
    });
    this.marcas = ISLAS.map(i => {
      const m = nuevo('g', { class: 'isla' }, g);
      nuevo('circle', { cx: 0, cy: -100, r: 6.5 }, m);
      return { m, i };
    });
  }

  // Solo toca la página cuando algo cambia de verdad.
  #texto(id, v) { if (this.cache.get(id) !== v) { this.cache.set(id, v); $(id).textContent = v; } }
  #giro(id, g) { const v = g.toFixed(1); if (this.cache.get(id) !== v) { this.cache.set(id, v); $(id).setAttribute('transform', `rotate(${v})`); } }

  actualizar(dt, b, viento) {
    this.t += dt;
    this.#giro('rosa', -b.rumbo);
    this.#giro('flecha-viento', b.relativo);
    this.#giro('zona-muerta', b.relativo);
    for (const t of this.letras) {
      const a = t.angulo * RAD;
      t.setAttribute('transform', `translate(${(Math.sin(a) * 82).toFixed(1)},${(-Math.cos(a) * 82).toFixed(1)}) rotate(${b.rumbo.toFixed(1)})`);
    }
    for (const { m, i } of this.marcas) m.setAttribute('transform', `rotate(${(Math.atan2(i.x - b.x, b.z - i.z) / RAD).toFixed(1)})`);
    const velas = $('silueta-velas').children;
    velas[0].setAttribute('transform', `translate(0,-10) rotate(${(-b.vergas).toFixed(1)})`);
    velas[1].setAttribute('transform', `translate(0,9) rotate(${(-b.vergas).toFixed(1)})`);

    this.#texto('viento-fuerza', `Viento ${viento.punto} · ${Math.round(viento.fuerza)} nudos`);
    this.#texto('viento-nombre', viento.nombre);
    this.#texto('rumbo-viento', nombreRumbo(b.relativo));
    $('rumbo-viento').classList.toggle('mal', Math.abs(b.relativo) < 35);

    this.#texto('nudos', coma(Math.max(0, b.velocidad)));
    this.#texto('velas-nombre', AJUSTES.velas.nombres[b.nivel]);
    this.pips.forEach((p, i) => p.classList.toggle('on', i < b.nivel));
    $('timon').firstElementChild.style.transform = `translateX(${(b.timon * 51).toFixed(1)}px)`;
    this.#texto('timon-nombre', Math.abs(b.timon) < 0.04 ? 'Al centro' : b.timon < 0 ? 'A babor (izq.)' : 'A estribor (der.)');
    this.#texto('modo-velas', b.automatico ? 'Velas automáticas (R para manual)' : `Velas manuales · orientación ${Math.round(b.acierto * 100)} % · Q / E`);
    $('modo-velas').classList.toggle('manual', !b.automatico);

    if (this.t > this.finCartel) $('cartel').classList.remove('visible');
    if (this.t > this.finConsejo) $('consejo').classList.remove('visible');
  }

  cartel(titulo, texto, segundos = 5) {
    const [a, c] = $('cartel').children;
    a.textContent = titulo; c.textContent = texto;
    $('cartel').classList.add('visible');
    this.finCartel = this.t + segundos;
  }
  consejo(texto, segundos = 5) {
    $('consejo').textContent = texto;
    $('consejo').classList.add('visible');
    this.finConsejo = this.t + segundos;
  }
  aviso(texto, boton, accion) {
    const a = $('aviso'), [t, si, no] = a.children;
    t.textContent = texto; si.textContent = boton; a.hidden = false;
    si.onclick = () => { a.hidden = true; accion(); };
    no.onclick = () => { a.hidden = true; };
  }
}
