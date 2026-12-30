// Cómo se mueve el barco. Aquí no hay gráficos: solo números.
// Convenio: rumbo 0 = norte (-z), 90 = este (+x). Ángulos en grados.
import { AJUSTES } from './ajustes.js';
import { RAD, acercar, amortiguar, envolver, envolver360, limitar, suave } from './util.js';

export const NUDO = 0.5144;            // metros por segundo
const LARGO = 8.5, MANGA = 2.3;        // puntos donde el barco se apoya en el agua
const CALADO = 1.5;                    // profundidad mínima para flotar

/** Rendimiento (0 a 1) según el ángulo entre la proa y el viento. */
export function rendimientoRumbo(angulo) {
  const c = AJUSTES.barco.curvaRumbo, a = Math.abs(envolver(angulo));
  for (let i = 1; i < c.length; i++) {
    if (a <= c[i][0]) {
      const t = (a - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
      return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
    }
  }
  return c[c.length - 1][1];
}

/** Giro ideal de las vergas para un viento que llega por `relativo` grados. */
export function orientacionIdeal(relativo) {
  const max = AJUSTES.velas.giroMaximo;
  return Math.sign(relativo) * limitar((180 - Math.abs(relativo)) / 2, 0, max);
}

/** Nombre marinero del rumbo respecto al viento. */
export function nombreRumbo(relativo) {
  const a = Math.abs(relativo);
  if (a < 35) return 'Proa al viento';
  if (a < 65) return 'Ciñendo';
  if (a < 110) return 'Viento de través';
  if (a < 155) return 'Viento de aleta';
  return 'Viento en popa';
}

export class FisicaBarco {
  constructor({ x = 0, z = 0, rumbo = 0 } = {}) {
    this.x = x; this.z = z; this.rumbo = rumbo;
    this.velocidad = 0;          // nudos hacia delante
    this.deriva = 0;             // nudos hacia estribor
    this.giro = 0;               // grados por segundo
    this.timon = 0;              // -1 babor … 1 estribor
    this.nivel = 0;              // nivel de vela elegido (0 a 4)
    this.despliegue = 0;         // fuerza de vela real, cambia despacio
    this.vergas = 0;             // giro actual de las vergas
    this.automatico = true;
    this.manual = 0;             // giro pedido en modo manual
    this.relativo = 0;           // ángulo del viento: + estribor, - babor
    this.acierto = 1;            // 0 a 1: lo bien orientadas que están las velas
    this.objetivo = 0;
    this.altura = 0; this.vAltura = 0;
    this.cabeceo = 0; this.vCabeceo = 0;   // + = proa arriba
    this.escora = 0; this.vEscora = 0;     // + = se tumba a babor
    this.varado = false;
  }

  cambiarVelas(n) { this.nivel = limitar(this.nivel + n, 0, AJUSTES.velas.empuje.length - 1); }
  alternarModo() { this.automatico = !this.automatico; this.manual = this.vergas; }

  /**
   * dt en segundos; viento con {direccion, fuerza};
   * mando: {timon: -1…1, vergas: -1…1};
   * agua(x, z): altura del agua; suelo(x, z): altura del terreno.
   */
  actualizar(dt, viento, mando, agua = () => 0, suelo = () => -99) {
    const pasos = Math.max(1, Math.ceil(dt / (1 / 60)));
    this.varado = false;
    for (let i = 0; i < pasos; i++) this.#paso(dt / pasos, viento, mando, agua, suelo);
  }

  #paso(dt, viento, mando, agua, suelo) {
    const B = AJUSTES.barco, V = AJUSTES.velas;

    // --- Timón ---
    if (mando.timon) this.timon = limitar(this.timon + mando.timon * dt / B.segundosTimon
      * (Math.sign(mando.timon) !== Math.sign(this.timon) ? 2 : 1), -1, 1);
    else if (B.timonVuelveSolo) this.timon = acercar(this.timon, 0, dt / B.segundosTimonCentro);

    // --- Velas ---
    this.relativo = envolver(viento.direccion - this.rumbo);
    const ideal = orientacionIdeal(this.relativo);
    if (this.automatico) this.manual = ideal;
    else this.manual = limitar(this.manual + (mando.vergas || 0) * V.velocidadGiro * dt, -V.giroMaximo, V.giroMaximo);
    this.vergas = acercar(this.vergas, this.manual, V.velocidadGiro * dt);
    const error = Math.abs(this.vergas - ideal);
    this.acierto = Math.max(0, Math.cos(Math.min(Math.PI / 2, error * RAD * V.castigoMalOrientadas)));
    this.despliegue = acercar(this.despliegue, V.empuje[this.nivel], dt / V.segundosDesplegar * 0.6);

    // --- Velocidad ---
    const fuerza = limitar(Math.pow(Math.max(0, viento.fuerza) / AJUSTES.viento.nudosPleno, 0.6), 0, 1.12);
    this.objetivo = B.velocidadMaxima * fuerza * rendimientoRumbo(this.relativo) * this.despliegue * this.acierto;
    const tau = this.objetivo > this.velocidad ? B.segundosAcelerar : B.segundosFrenar;
    this.velocidad = amortiguar(this.velocidad, this.objetivo, tau, dt);

    // --- Giro ---
    const agarre = B.giroParado + (1 - B.giroParado) * suave(0, B.nudosGiroPleno, this.velocidad);
    this.giro = amortiguar(this.giro, this.timon * B.giroMaximo * agarre, B.segundosGiro, dt);
    const dRumbo = this.giro * dt;
    this.rumbo = envolver360(this.rumbo + dRumbo);
    this.velocidad *= 1 - B.frenoAlGirar * Math.abs(this.giro) / B.giroMaximo * dt;

    // Al girar, parte de la marcha que llevaba se convierte en derrape.
    const giroRad = dRumbo * RAD;
    this.deriva -= this.velocidad * giroRad * 0.8;
    const empujeLado = -Math.sin(this.relativo * RAD) * viento.fuerza * B.abatimiento * (0.3 + 0.7 * this.despliegue);
    this.deriva = amortiguar(this.deriva, empujeLado, B.segundosDeriva, dt);

    // --- Avance ---
    const s = Math.sin(this.rumbo * RAD), c = Math.cos(this.rumbo * RAD);
    const k = NUDO * B.escalaVelocidad * dt;
    this.x += (s * this.velocidad + c * this.deriva) * k;
    this.z += (-c * this.velocidad + s * this.deriva) * k;
    this.#orilla(dt, s, c, suelo);
    this.#flotar(dt, viento, s, c, agua);
  }

  /** Si toca fondo, lo frena y lo empuja con suavidad hacia aguas más hondas. */
  #orilla(dt, s, c, suelo) {
    let peor = 0, ex = 0, ez = 0;
    for (const [adelante, lado] of [[9.5, 0], [4, 2.2], [4, -2.2], [-4, 2.2], [-4, -2.2], [-8.5, 0]]) {
      const px = this.x + s * adelante + c * lado, pz = this.z - c * adelante + s * lado;
      const falta = suelo(px, pz) + CALADO;
      if (falta <= 0) continue;
      const e = 2.5;
      const gx = suelo(px + e, pz) - suelo(px - e, pz), gz = suelo(px, pz + e) - suelo(px, pz - e);
      const g = Math.hypot(gx, gz) || 1;
      const f = Math.min(3, 0.6 + falta);
      ex -= gx / g * f; ez -= gz / g * f;
      peor = Math.max(peor, f);
    }
    if (!peor) return;
    this.varado = true;
    const n = Math.hypot(ex, ez) || 1;
    ex /= n; ez /= n;
    // Quita solo la parte de la marcha que va contra la orilla.
    const choque = Math.max(0, -(s * ex - c * ez));
    this.velocidad *= Math.exp(-dt * (0.4 + 7 * choque));
    this.deriva *= Math.exp(-dt * 3);
    const empuje = (1.2 + peor * 2.2) * dt;
    this.x += ex * empuje; this.z += ez * empuje;
  }

  /** El casco se apoya en las olas y se inclina con el viento, con muelles suaves. */
  #flotar(dt, viento, s, c, agua) {
    const S = AJUSTES.balanceo;
    const en = (a, l) => agua(this.x + s * a + c * l, this.z - c * a + s * l);
    const proa = en(LARGO, 0), popa = en(-LARGO, 0), estribor = en(0, MANGA), babor = en(0, -MANGA), medio = en(0, 0);
    const nivelAgua = (proa + popa + estribor + babor + 2 * medio) / 6;

    this.vAltura += ((nivelAgua - this.altura) * S.muelleAltura - this.vAltura * S.frenoAltura) * dt;
    this.altura += this.vAltura * dt;

    const marcha = this.velocidad / AJUSTES.barco.velocidadMaxima;
    const cabeceo = Math.atan2(proa - popa, 2 * LARGO) / RAD * S.seguirOlas + marcha * 1.2;
    this.vCabeceo += ((cabeceo - this.cabeceo) * S.muelleGiro - this.vCabeceo * S.frenoGiro) * dt;
    this.cabeceo += this.vCabeceo * dt;

    const rel = this.relativo * RAD;
    // El viento de lado tumba más cuanto más cerrado se navega.
    const lado = Math.sin(rel) * (0.75 + 0.25 * Math.cos(rel));
    const escora = Math.atan2(estribor - babor, 2 * MANGA) / RAD * S.seguirOlas * 0.7
      + S.escoraMaxima * lado * this.despliegue * (0.35 + 0.65 * this.acierto) * Math.min(1.2, viento.fuerza / 20)
      + S.escoraEnGiro * this.giro / AJUSTES.barco.giroMaximo * marcha;
    this.vEscora += ((escora - this.escora) * S.muelleGiro - this.vEscora * S.frenoGiro) * dt;
    this.escora += this.vEscora * dt;
  }
}
