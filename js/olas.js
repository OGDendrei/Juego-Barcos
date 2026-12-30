// El oleaje. La MISMA fórmula se usa aquí (para que flote el barco) y en la
// tarjeta gráfica (para dibujar el agua), así que siempre coinciden.
import { AJUSTES } from './ajustes.js';
import { mezclar } from './util.js';

export const NUM_OLAS = AJUSTES.mar.olas.length;
const G = 9.81;

export class Olas {
  /** atenuar(x, z): de 0 a 1, cuánto bajan las olas cerca de la costa. */
  constructor(atenuar = () => 1) {
    this.atenuar = atenuar;
    this.x = 0; this.z = 0;            // punto de referencia (sigue al barco)
    this.fases = AJUSTES.mar.olas.map((_, i) => i * 1.7);
    this.datos = new Float32Array(NUM_OLAS * 4);   // kx, kz, altura, fase
  }

  actualizar(dt, viento, x, z) {
    const M = AJUSTES.mar, dx = x - this.x, dz = z - this.z;
    this.x = x; this.z = z;
    const estado = mezclar(0.30, 1.0, Math.min(1.3, viento.base / 20)) * M.alturaOlas;
    const rumbo = Math.atan2(viento.haciaZ, viento.haciaX);
    M.olas.forEach(([largo, alto, desvio], i) => {
      const k = 2 * Math.PI / largo, a = rumbo + desvio * Math.PI / 180;
      const kx = k * Math.cos(a), kz = k * Math.sin(a);
      // La fase se mide desde el barco: aunque el viento role, las olas no saltan.
      let f = this.fases[i] + kx * dx + kz * dz - Math.sqrt(G * k) * M.velocidadOlas * dt;
      f %= 2 * Math.PI;
      this.fases[i] = f;
      this.datos.set([kx, kz, alto * estado, f], i * 4);
    });
  }

  altura(x, z) {
    const d = this.datos; let h = 0;
    for (let i = 0; i < d.length; i += 4) {
      const q = Math.sin(d[i] * (x - this.x) + d[i + 1] * (z - this.z) + d[i + 3]) * 0.5 + 0.5;
      h += d[i + 2] * (2 * q * q - 0.75);
    }
    return h * this.atenuar(x, z);
  }
}

// La misma fórmula para la tarjeta gráfica. Devuelve altura y pendientes.
export const GLSL_OLAS = /* glsl */`
uniform vec4 uOlas[${NUM_OLAS}];
vec3 oleaje(vec2 p) {
  vec3 r = vec3(0.0);
  for (int i = 0; i < ${NUM_OLAS}; i++) {
    vec4 o = uOlas[i];
    float f = dot(o.xy, p) + o.w;
    float q = sin(f) * 0.5 + 0.5;
    r.x += o.z * (2.0 * q * q - 0.75);
    r.yz += o.xy * (o.z * 2.0 * q * cos(f));
  }
  return r;
}`;
