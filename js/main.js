// Arranque y bucle del juego.
import { AJUSTES } from './ajustes.js';
import { CamaraOrbital } from './camara.js';
import { Controles } from './controles.js';
import { FisicaBarco } from './fisica.js';
import { Interfaz } from './interfaz.js';
import { Mundo } from './mundo.js';
import { Olas } from './olas.js';
import { Sonido } from './sonido.js';
import { alturaTerreno, atenuarOlas, islaCercana } from './terreno.js';
import { Viento } from './viento.js';

const $ = id => document.getElementById(id);
const CLAVE = 'viento-y-madera';
const INICIO = { x: 0, z: 0, rumbo: 18 };

// Las preferencias se guardan en el navegador; si no deja, se sigue sin ellas.
const prefs = { calidad: 'media', volumen: AJUSTES.sonido.volumen, dia: AJUSTES.dia.minutosPorDia, seguir: AJUSTES.camara.sigueAlBarco, invertir: AJUSTES.camara.invertirVertical };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* sin guardado */ }
if (!AJUSTES.calidad[prefs.calidad]) prefs.calidad = 'media';
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(prefs)); } catch { /* sin guardado */ } };
function aplicarPrefs() {
  AJUSTES.dia.minutosPorDia = prefs.dia;
  AJUSTES.camara.sigueAlBarco = prefs.seguir;
  AJUSTES.camara.invertirVertical = prefs.invertir;
}
aplicarPrefs();

const viento = new Viento(), olas = new Olas(atenuarOlas), camara = new CamaraOrbital();
const sonido = new Sonido(prefs.volumen), interfaz = new Interfaz();
let barco = new FisicaBarco(INICIO), mundo = null;
let jugando = false, pausado = false, ultimo = 0, islaActual = null, varadoDesde = 0, contraViento = 0, sinVelas = 0;
const medida = { t: 0, n: 0, avisado: false };
const agua = (x, z) => olas.altura(x, z);
olas.actualizar(0, viento, barco.x, barco.z);

function crearMundo() {
  const hora = mundo ? mundo.cielo.hora : AJUSTES.dia.horaInicial;
  mundo?.destruir();
  mundo = new Mundo($('lienzo'), prefs.calidad, { olas, camara, sonido, hora });
  Object.assign(medida, { t: 0, n: 0 });
}
function cambiarCalidad(c) { prefs.calidad = c; guardar(); crearMundo(); }

// ---------- Acciones ----------
function velas(n) {
  const antes = barco.nivel;
  barco.cambiarVelas(n);
  if (barco.nivel !== antes) sonido.vela();
}
function abrirPausa() {
  if (!jugando || pausado) return;
  pausado = true; controles.activo = false; controles.teclas.clear();
  document.querySelector(`input[name=calidad][value=${prefs.calidad}]`).checked = true;
  $('o-volumen').value = prefs.volumen * 100;
  $('o-hora').value = mundo.cielo.hora; ponHora();
  $('o-dia').value = prefs.dia; $('o-seguir').checked = prefs.seguir; $('o-invertir').checked = prefs.invertir;
  $('opciones').showModal();
}
function cerrarPausa() { if ($('opciones').open) $('opciones').close(); }
function ponHora() {
  const h = +$('o-hora').value;
  $('o-hora-texto').textContent = `${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
}
function silencio() { $('b-sonido').textContent = `Sonido: ${sonido.alternar() ? 'no' : 'sí'}`; }
const ayuda = () => { $('ayuda').hidden = !$('ayuda').hidden; };

const controles = new Controles($('lienzo'), {
  masVela: () => velas(1), menosVela: () => velas(-1),
  centrar: () => camara.centrar(),
  modoVelas: () => { barco.alternarModo(); interfaz.consejo(barco.automatico ? 'Las velas se orientan solas' : 'Velas manuales: gíralas con Q y E hasta que se hinchen', 4); },
  silencio, ayuda, pausa: abrirPausa,
  arrastrar: (x, y) => camara.arrastrar(x, y), zoom: f => camara.acercar(f),
});

$('b-opciones').onclick = abrirPausa;
$('b-ayuda').onclick = ayuda;
$('b-sonido').onclick = silencio;
for (const b of document.querySelectorAll('#botones button')) b.addEventListener('click', () => b.blur());
$('opciones').addEventListener('close', () => { pausado = false; controles.activo = true; guardar(); });
$('o-seguir-jugando').onclick = cerrarPausa;
$('o-puerto').onclick = () => { barco = new FisicaBarco(INICIO); camara.rumbo = null; islaActual = null; cerrarPausa(); };
document.querySelectorAll('input[name=calidad]').forEach(i => { i.onchange = () => cambiarCalidad(i.value); });
$('o-volumen').oninput = e => { prefs.volumen = e.target.value / 100; sonido.ponVolumen(prefs.volumen); };
$('o-hora').oninput = e => { mundo.cielo.hora = +e.target.value; ponHora(); };
$('o-dia').onchange = e => { prefs.dia = +e.target.value; aplicarPrefs(); };
$('o-seguir').onchange = e => { prefs.seguir = e.target.checked; aplicarPrefs(); };
$('o-invertir').onchange = e => { prefs.invertir = e.target.checked; aplicarPrefs(); };

$('zarpar').onclick = () => {
  jugando = true; controles.activo = true;
  $('zarpar').blur();
  $('portada').classList.add('fuera');
  setTimeout(() => { $('portada').hidden = true; }, 700);
  $('hud').hidden = false;
  sonido.iniciar();
  camara.giro = 0;
  barco.nivel = Math.max(barco.nivel, 1);
  interfaz.consejo('Pulsa W para abrir más velas y A o D para girar', 8);
};
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (jugando) sonido.iniciar(); });

// ---------- Ayudas durante la partida ----------
function vigilar(dt) {
  const { isla, distancia } = islaCercana(barco.x, barco.z);
  if (distancia < 75 && islaActual !== isla) { islaActual = isla; interfaz.cartel(isla.nombre, isla.lema); }
  else if (distancia > 170) islaActual = null;

  if (barco.varado) {
    if (!varadoDesde && barco.velocidad > 1.5) sonido.golpe();
    varadoDesde += dt;
    if (varadoDesde > 1.2) interfaz.consejo('Has tocado fondo: gira con A o D hacia aguas azules', 2);
  } else varadoDesde = Math.max(0, varadoDesde - dt * 2);

  contraViento = Math.abs(barco.relativo) < 33 && barco.nivel > 0 && barco.velocidad < 2.5 ? contraViento + dt : 0;
  if (contraViento > 5) { interfaz.consejo('Tienes el viento de cara: gira hasta sacar la proa de la zona roja', 5); contraViento = -15; }
  sinVelas = barco.nivel === 0 && barco.velocidad < 1 ? sinVelas + dt : 0;
  if (sinVelas > 8) { interfaz.consejo('Velas recogidas: pulsa W para abrirlas', 5); sinVelas = -30; }
}

function medirRitmo(real) {
  if (medida.avisado || prefs.calidad === 'baja' || document.hidden || real > 1) return;
  medida.t += real; medida.n++;
  if (medida.t < 10) return;
  const fps = medida.n / medida.t, menor = prefs.calidad === 'alta' ? 'media' : 'baja';
  Object.assign(medida, { t: 0, n: 0 });
  if (fps < 26) { medida.avisado = true; interfaz.aviso('El juego va un poco lento en este equipo.', `Usar calidad ${menor}`, () => cambiarCalidad(menor)); }
}

// ---------- Bucle ----------
function avanzar(dt) {
  viento.actualizar(dt);
  barco.actualizar(dt, viento, controles.leer(), agua, alturaTerreno);
  olas.actualizar(dt, viento, barco.x, barco.z);
  if (!jugando) camara.giro += dt * 2.5;
  camara.actualizar(dt, barco, agua);
  camara.encuadrar(dt, !jugando, innerWidth, innerHeight);
  mundo.actualizar(dt, barco, viento);
  sonido.actualizar(dt, barco, viento, mundo.barco.flameo);
  if (jugando) { interfaz.actualizar(dt, barco, viento); vigilar(dt); }
}
function bucle(ahora) {
  requestAnimationFrame(bucle);
  const real = (ahora - ultimo) / 1000;
  ultimo = ahora;
  const dt = Math.min(0.1, Math.max(0.001, real));
  if (!pausado) { avanzar(dt); if (jugando) medirRitmo(real); }
  else mundo.cielo.actualizar(0, barco, viento, mundo.renderer.getPixelRatio());
  mundo.dibujar();
}

try {
  crearMundo();
  // Para pruebas y para curiosear desde la consola del navegador.
  window.juego = { AJUSTES, viento, olas, camara, controles, sonido, avanzar, cambiarCalidad, get barco() { return barco; }, get mundo() { return mundo; } };
  requestAnimationFrame(t => {
    ultimo = t; bucle(t);
    $('zarpar').disabled = false; $('zarpar').textContent = 'Zarpar';
    document.documentElement.dataset.listo = 'si';
  });
} catch (e) {
  console.error(e);
  window.mostrarFallo('Tu navegador no ha podido abrir los gráficos 3D (WebGL 2). Prueba con Chrome, Edge o Firefox actualizados y con la aceleración por hardware activada.');
}
