// Pequeñas cuentas que se usan en todas partes.
export const RAD = Math.PI / 180;
export const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
export const mezclar = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, v) => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const acercar = (v, destino, paso) => (v < destino ? Math.min(destino, v + paso) : Math.max(destino, v - paso));
/** Mezcla que no depende de los fotogramas por segundo. */
export const amortiguar = (v, destino, segundos, dt) => destino + (v - destino) * Math.exp(-dt / segundos);
/** Lleva un ángulo en grados al rango -180…180. */
export const envolver = g => ((g + 180) % 360 + 360) % 360 - 180;
export const envolver360 = g => (g % 360 + 360) % 360;

/** Azar repetible: con la misma semilla salen siempre los mismos números. */
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const enRejilla = (x, y, p) => {
  if (p) { x = ((x % p) + p) % p; y = ((y % p) + p) % p; }
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruido suave de 0 a 1. `periodo` hace que se repita sin costuras. */
export function ruido(x, y, periodo = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return mezclar(
    mezclar(enRejilla(xi, yi, periodo), enRejilla(xi + 1, yi, periodo), u),
    mezclar(enRejilla(xi, yi + 1, periodo), enRejilla(xi + 1, yi + 1, periodo), u), v);
}
export function ruidoFino(x, y, capas = 4, periodo = 0) {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < capas; i++) {
    s += a * ruido(x + i * 17, y + i * 31, periodo); t += a;
    x *= 2; y *= 2; a *= 0.5; periodo *= 2;
  }
  return s / t;
}
