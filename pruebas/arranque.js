// Abre el juego en un navegador real sin ventana, lo maneja con el teclado y el
// ratón, y falla si aparece cualquier error. Necesita tener instalado Playwright.
//   node pruebas/arranque.js            prueba las tres calidades
//   node pruebas/arranque.js media      prueba solo una
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Se sirve dentro de una subcarpeta, igual que hace GitHub Pages.
const BASE = '/Juego/';
const servidor = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (!p.startsWith(BASE)) { r.writeHead(404).end(); return; }
  p = p.slice(BASE.length) || 'index.html';
  try { const d = await readFile(path.join(RAIZ, p)); r.writeHead(200, { 'content-type': TIPOS[path.extname(p)] || 'text/plain' }).end(d); }
  catch { r.writeHead(404).end(); }
});
await new Promise(l => servidor.listen(0, l));
const navegador = await chromium.launch();

async function probar(calidad) {
  const errores = [], pagina = await navegador.newPage({ viewport: { width: 400, height: 260 } });
  pagina.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) errores.push(m.text()); });
  pagina.on('pageerror', e => errores.push(e.stack));
  pagina.on('response', r => { if (r.status() >= 400) errores.push(`${r.status()} ${r.url()}`); });
  await pagina.addInitScript(c => localStorage.getItem('viento-y-madera') || localStorage.setItem('viento-y-madera', JSON.stringify({ calidad: c })), calidad);
  await pagina.goto(`http://localhost:${servidor.address().port}${BASE}`);
  await pagina.waitForSelector('html[data-listo=si]', { timeout: 60000 });
  await pagina.click('#zarpar');
  await pagina.waitForSelector('#portada', { state: 'hidden' });

  const estado = () => pagina.evaluate(() => { const b = juego.barco; return { nivel: b.nivel, timon: b.timon, v: b.velocidad, rumbo: b.rumbo, giro: juego.camara.giro, dist: juego.camara.dist, auto: b.automatico, manual: b.manual, calidad: juego.mundo.nombreCalidad }; });
  const hasta = (f, a) => pagina.waitForFunction(f, a, { timeout: 60000 });
  assert.equal((await estado()).calidad, calidad);

  // Velas
  for (const t of ['w', 'w', 'w', 'w', 'w']) await pagina.keyboard.press(t);
  assert.equal((await estado()).nivel, 4, 'W abre velas hasta el máximo');
  await hasta(() => juego.barco.velocidad > 1.5);
  // Timón
  await pagina.keyboard.down('d'); await hasta(() => juego.barco.timon > 0.5 && juego.barco.giro > 0.5); await pagina.keyboard.up('d');
  await pagina.keyboard.down('a'); await hasta(() => juego.barco.timon < -0.5); await pagina.keyboard.up('a');
  await hasta(() => juego.barco.timon === 0);
  // Cámara (abajo, donde no estorba el aviso de «va lento»)
  let antes = await estado();
  await pagina.mouse.move(200, 190); await pagina.mouse.down(); await pagina.mouse.move(300, 215, { steps: 3 }); await pagina.mouse.up();
  await pagina.mouse.wheel(0, 300);
  await hasta(([g, d]) => juego.camara.giro > g + 10 && juego.camara.dist > d + 2, [antes.giro, antes.dist]);
  // Velas a mano
  await pagina.keyboard.press('r');
  antes = await estado(); assert.equal(antes.auto, false);
  await pagina.keyboard.down('q'); await hasta(m => Math.abs(juego.barco.manual - m) > 5, antes.manual); await pagina.keyboard.up('q');
  await pagina.keyboard.press('r');
  // Pausa: el barco se detiene y luego sigue
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('#opciones[open]');
  const x0 = await pagina.evaluate(() => juego.barco.x + juego.barco.z);
  await pagina.waitForTimeout(500);
  assert.equal(await pagina.evaluate(() => juego.barco.x + juego.barco.z), x0, 'en pausa no se mueve');
  // Cambio de calidad en marcha
  const otra = calidad === 'baja' ? 'media' : 'baja';
  await pagina.check(`input[value=${otra}]`);
  await hasta(c => juego.mundo.nombreCalidad === c, otra);
  assert.equal(await pagina.locator('#lienzo canvas').count(), 1);
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('#opciones', { state: 'hidden' });
  await hasta(x => juego.barco.x + juego.barco.z !== x, x0);
  // Un día completo, con delfines, a velocidad acelerada
  const dia = await pagina.evaluate(() => {
    const j = juego; let delfines = 0, peor = 0;
    j.AJUSTES.dia.minutosPorDia = 0.6;
    for (let i = 0; i < 1100; i++) {
      j.avanzar(1 / 30);
      if (i > 300) delfines = Math.max(delfines, j.mundo.fauna.delfines.filter(d => d.malla.visible).length);
      peor = Math.max(peor, Math.abs(j.barco.escora), Math.abs(j.barco.cabeceo));
    }
    return { delfines, peor, v: j.barco.velocidad };
  });
  assert.ok(Number.isFinite(dia.v) && dia.peor < 35, `balanceo razonable: ${dia.peor}`);
  // Sonido: suena y no satura
  const nivelAudio = await pagina.evaluate(async () => {
    const s = juego.sonido; if (!s.ctx || s.ctx.state !== 'running') return null;
    const a = s.ctx.createAnalyser(); a.fftSize = 8192; s.salida.connect(a);
    await new Promise(r => setTimeout(r, 900));
    const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d);
    return Math.max(...d.map(Math.abs));
  });
  if (nivelAudio !== null) assert.ok(nivelAudio > 0.005 && nivelAudio < 1.2, `volumen ${nivelAudio}`);
  // Los ajustes se recuerdan
  await pagina.reload(); await pagina.waitForSelector('html[data-listo=si]', { timeout: 60000 });
  assert.equal((await estado()).calidad, otra, 'recuerda la calidad elegida');
  await pagina.close();
  assert.deepEqual(errores, []);
  console.log(`✔ ${calidad}: sin errores · delfines a la vez ${dia.delfines} · inclinación máxima ${dia.peor.toFixed(1)}° · sonido ${nivelAudio === null ? 'no disponible aquí' : nivelAudio.toFixed(2)}`);
}

let mal = 0;
for (const c of process.argv[2] ? [process.argv[2]] : ['baja', 'media', 'alta']) {
  try { await probar(c); } catch (e) { mal = 1; console.error(`✘ ${c}:`, e.stack); }
}
await navegador.close(); servidor.close();
process.exit(mal);
