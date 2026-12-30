// Comprueba el manejo sin abrir el juego:  npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { FisicaBarco, orientacionIdeal } from '../js/fisica.js';
import { Olas } from '../js/olas.js';
import { Viento } from '../js/viento.js';
import { ISLAS, alturaTerreno, atenuarOlas } from '../js/terreno.js';
import { azar } from '../js/util.js';

const QUIETO = { timon: 0, vergas: 0 };
function navegar({ relativo, nivel = 4, fuerza = 17, segundos = 60, preparar }) {
  const b = new FisicaBarco();
  b.nivel = nivel;
  preparar?.(b);
  for (let t = 0; t < segundos; t += 1 / 30) b.actualizar(1 / 30, { direccion: relativo, fuerza }, QUIETO);
  return b;
}

test('de cara al viento casi no avanza', () => {
  assert.ok(navegar({ relativo: 0 }).velocidad < 1);
  assert.ok(navegar({ relativo: 20 }).velocidad < 1);
});
test('de aleta corre más que en popa, y en popa más que ciñendo', () => {
  const v = a => navegar({ relativo: a }).velocidad;
  assert.ok(v(120) > v(180) && v(180) > v(45) && v(45) > 4);
  assert.ok(Math.abs(v(90) - v(-90)) < 0.01, 'da igual babor que estribor');
});
test('más viento y más velas dan más velocidad; sin velas se para', () => {
  assert.ok(navegar({ relativo: 90, fuerza: 20 }).velocidad > navegar({ relativo: 90, fuerza: 8 }).velocidad + 2);
  let antes = -1;
  for (let n = 0; n <= 4; n++) {
    const v = navegar({ relativo: 90, nivel: n }).velocidad;
    assert.ok(v > antes, `nivel ${n}`); antes = v;
  }
  assert.ok(navegar({ relativo: 90, nivel: 0, preparar: b => { b.velocidad = 12; } }).velocidad < 0.2);
});
test('tiene inercia: no alcanza la velocidad de golpe ni frena de golpe', () => {
  const lento = navegar({ relativo: 120, segundos: 3 }).velocidad, final = navegar({ relativo: 120 }).velocidad;
  assert.ok(lento < final * 0.4);
  assert.ok(navegar({ relativo: 120, nivel: 0, segundos: 4, preparar: b => { b.velocidad = 12; b.despliegue = 1; } }).velocidad > 7);
});
test('en manual, orientar mal las velas frena', () => {
  const mal = navegar({ relativo: 90, preparar: b => { b.automatico = false; b.manual = b.vergas = -45; } });
  const bien = navegar({ relativo: 90, preparar: b => { b.automatico = false; b.manual = b.vergas = orientacionIdeal(90); } });
  assert.ok(mal.velocidad < 1 && bien.velocidad > 10);
});
test('A gira a babor, D a estribor, y parado también gira', () => {
  for (const lado of [-1, 1]) {
    const b = new FisicaBarco();
    for (let i = 0; i < 300; i++) b.actualizar(1 / 30, { direccion: 0, fuerza: 10 }, { timon: lado });
    const giro = ((b.rumbo + 180) % 360) - 180;
    assert.ok(giro * lado > 15, `giro ${giro}`);
  }
});
test('el viento de estribor tumba el barco a babor', () => {
  assert.ok(navegar({ relativo: 90 }).escora > 4);
  assert.ok(navegar({ relativo: -90 }).escora < -4);
});
test('el viento cambia poco a poco y dentro de sus límites', () => {
  const v = new Viento(azar(5));
  let dir = v.direccion, f = v.base, cambio = 0;
  for (let t = 0; t < 1800; t += 0.1) {
    v.actualizar(0.1);
    const d = Math.abs(((v.direccion - dir + 540) % 360) - 180);
    assert.ok(d < 0.15 && Math.abs(v.base - f) < 0.05);
    assert.ok(v.base >= 7 && v.base <= 22);
    cambio += d; dir = v.direccion; f = v.base;
  }
  assert.ok(cambio > 60, 'en media hora ha rolado');
});
test('las olas no dan saltos aunque cambie el viento y se mueva el barco', () => {
  const v = new Viento(azar(2)), o = new Olas();
  o.actualizar(0, v, 0, 0);
  let x = 0, h = o.altura(0, 0);
  for (let i = 0; i < 5000; i++) {
    v.actualizar(1 / 30); x += 0.4;
    o.actualizar(1 / 30, v, x, 0);
    const n = o.altura(x, 0);
    assert.ok(Math.abs(n - h) < 0.35 && Math.abs(n) < 4); h = n;
  }
});
test('nunca atraviesa una isla ni se queda atascado', () => {
  for (const isla of ISLAS) for (let ang = 0; ang < 360; ang += 30) {
    const r = ang * Math.PI / 180;
    const b = new FisicaBarco({ x: isla.x + Math.sin(r) * 300, z: isla.z - Math.cos(r) * 300, rumbo: ang + 180 });
    b.nivel = 4;
    const viento = { direccion: ang, fuerza: 20 };          // viento en popa contra la isla
    const olas = new Olas(atenuarOlas);
    olas.actualizar(0, new Viento(), 0, 0);
    let peor = -99;
    for (let i = 0; i < 1800; i++) {
      b.actualizar(1 / 30, viento, QUIETO, (x, z) => olas.altura(x, z), alturaTerreno);
      peor = Math.max(peor, alturaTerreno(b.x, b.z));
      assert.ok(Number.isFinite(b.x + b.z + b.escora + b.altura));
    }
    assert.ok(peor < 1.5, `${isla.id} ${ang}°: el centro subió a ${peor.toFixed(1)}`);
    // Ahora se intenta salir, como haría un jugador: de frente al mar o algo a un lado.
    let salio = 0;
    for (const desvio of [0, 50, -50]) {
      const c = Object.assign(new FisicaBarco({ x: b.x, z: b.z, rumbo: b.rumbo }), { nivel: 4 });
      const salida = ang + desvio, v = { direccion: salida + 90, fuerza: 20 };
      for (let i = 0; i < 2400 && salio < 100; i++) {
        const dif = ((salida - c.rumbo + 540) % 360) - 180;
        c.actualizar(1 / 30, v, { timon: Math.max(-1, Math.min(1, dif / 10)) }, () => 0, alturaTerreno);
        salio = Math.max(salio, Math.hypot(c.x - b.x, c.z - b.z));
      }
    }
    assert.ok(salio > 100, `${isla.id} ${ang}°: solo se movió ${salio.toFixed(0)} m`);
  }
});
