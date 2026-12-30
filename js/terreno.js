// La forma de las islas, como una función de altura. No dibuja nada:
// la usan el mapa de profundidad, el dibujo de las islas y los choques.
import { limitar, mezclar, ruidoFino, ruido, suave } from './util.js';

export const FONDO = -18;

// Las posiciones están en metros: x hacia el este, z hacia el sur.
export const ISLAS = [
  { id: 'candil', nombre: 'Isla Candil', lema: 'El faro que nunca duerme', x: 175, z: -450, radio: 135, roca: 0.25 },
  { id: 'colmillos', nombre: 'Los Colmillos', lema: 'Agujas de piedra y viento', x: -640, z: 60, radio: 150, roca: 1.0 },
  { id: 'medialuna', nombre: 'Atolón Media Luna', lema: 'Arena blanca y agua quieta', x: 520, z: 470, radio: 175, roca: 0.0 },
];

// Agujas de roca de Los Colmillos: [x, z, radio, altura], desde el centro de la isla.
const AGUJAS = [[-18, -12, 60, 88], [42, 26, 46, 62], [-62, 44, 40, 50], [28, -66, 34, 44],
  [96, -34, 18, 26], [-112, -30, 17, 24], [78, 104, 20, 30], [-50, 122, 15, 20], [128, 40, 12, 15]];

function alturaCandil(dx, dz, r, R) {
  const borde = R * (0.86 + 0.26 * ruido(2 + 1.6 * dx / (r + 1) + 3, 2 + 1.6 * dz / (r + 1)));
  const costa = (borde - r) * 0.15;
  const q = r / borde;
  // Una loma alta al noroeste para el faro y otra más baja y ancha.
  const loma = 25 * Math.exp(-((dx + 38) ** 2 + (dz + 22) ** 2) / 1500);
  const colina = 13 * Math.exp(-((dx - 34) ** 2 + (dz - 6) ** 2) / 2600);
  const relieve = (loma + colina) * suave(1.0, 0.72, q) * (0.85 + 0.3 * ruidoFino(dx * 0.03, dz * 0.03));
  return Math.min(costa, 2.2 + 0.8 * suave(0.9, 0.5, q)) + relieve;
}
function alturaColmillos(dx, dz, r, R) {
  const costa = Math.min((R * 0.62 - r) * 0.16, 2.0);
  let h = costa;
  // Colmillos: paredes empinadas, punta redondeada y surcos verticales.
  for (const [ax, az, ar, ah] of AGUJAS) {
    const x = dx - ax, z = dz - az, r1 = Math.hypot(x, z);
    if (r1 > ar) continue;
    const a = Math.atan2(z, x), surco = 0.80 + 0.10 * Math.sin(a * 5 + ax) + 0.08 * Math.sin(a * 9 + az) + 0.22 * (ruidoFino(dx * 0.05, dz * 0.05) - 0.5);
    // La punta queda algo ladeada, como un diente curvo.
    const d = Math.hypot(x + ar * 0.10 * (1 - r1 / ar), z) / (ar * surco * 0.80);
    if (d < 1) h = Math.max(h, (ah + 6) * Math.pow(1 - Math.pow(d, 1.35), 1.15) - 6);
  }
  return h;
}
function alturaMediaLuna(dx, dz, r, R) {
  const ang = Math.atan2(dz, dx);                 // la entrada mira al noroeste
  const lejosBoca = Math.abs(Math.atan2(Math.sin(ang + 2.3), Math.cos(ang + 2.3)));
  const ancho = mezclar(6, 40, suave(0.35, 1.5, lejosBoca)) * (0.85 + 0.3 * ruido(ang * 2 + 9, 4));
  const d = Math.abs(r - R * 0.66) / ancho;
  const hueco = suave(0.62, 0.3, lejosBoca) * 9;
  let h = (1 - d) * ancho * 0.15;
  if (r < R * 0.66) h = Math.max(h, -4.5);        // laguna navegable y poco profunda
  h = Math.min(h, 2.4) + 3.2 * suave(0.75, 0.1, d) * ruidoFino(dx * 0.035 + 5, dz * 0.035);
  return h - hueco;
}
const FORMAS = { candil: alturaCandil, colmillos: alturaColmillos, medialuna: alturaMediaLuna };

/** Altura del suelo en un punto (negativa = bajo el agua). */
export function alturaTerreno(x, z) {
  let h = FONDO;
  for (const isla of ISLAS) {
    const dx = x - isla.x, dz = z - isla.z, r = Math.hypot(dx, dz);
    if (r < isla.radio * 1.9) h = Math.max(h, FORMAS[isla.id](dx, dz, r, isla.radio));
  }
  return limitar(h, FONDO, 200);
}

/** Cuánto bajan las olas al acercarse a la costa. Igual que en mar.js. */
export const atenuarOlas = (x, z) => 0.16 + 0.84 * suave(0.5, 11, -alturaTerreno(x, z));

/** La isla más cercana y la distancia hasta su orilla aproximada. */
export function islaCercana(x, z) {
  let mejor = null, d = Infinity;
  for (const i of ISLAS) {
    const e = Math.hypot(x - i.x, z - i.z) - i.radio;
    if (e < d) { d = e; mejor = i; }
  }
  return { isla: mejor, distancia: d };
}
