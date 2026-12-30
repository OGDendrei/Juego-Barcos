// El viento: de dónde viene y con cuánta fuerza. Cambia poco a poco.
import { AJUSTES } from './ajustes.js';
import { RAD, acercar, envolver, envolver360, limitar, mezclar } from './util.js';

const A = AJUSTES.viento;
const PUNTOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const FUERZAS = [[4, 'Ventolina'], [7, 'Brisa suave'], [11, 'Brisa agradable'], [16, 'Brisa moderada'],
  [21, 'Brisa fresca'], [27, 'Viento fuerte'], [99, 'Temporal']];

export class Viento {
  constructor(azar = Math.random) {
    this.azar = azar;
    this.direccion = A.direccionInicial;   // de dónde VIENE, en grados
    this.base = A.inicial;                 // fuerza sin rachas
    this.fuerza = A.inicial;               // fuerza final, en nudos
    this.destinoDireccion = this.direccion;
    this.destinoFuerza = this.base;
    this.espera = A.segundosEntreCambios[0];
    this.tiempo = 0;
    this.giro = 0;
  }

  actualizar(dt) {
    this.tiempo += dt;
    this.espera -= dt;
    if (this.espera <= 0) {
      this.espera = mezclar(...A.segundosEntreCambios, this.azar());
      this.destinoDireccion = envolver360(this.direccion + (this.azar() * 2 - 1) * A.cambioMaximo);
      this.destinoFuerza = mezclar(A.minimo, A.maximo, this.azar());
    }
    // Empieza y termina de rolar con suavidad.
    const falta = envolver(this.destinoDireccion - this.direccion);
    const ritmo = limitar(falta * 0.12, -A.gradosPorSegundo, A.gradosPorSegundo);
    this.giro += (ritmo - this.giro) * Math.min(1, dt * 0.5);
    this.direccion = envolver360(this.direccion + this.giro * dt);
    this.base = acercar(this.base, this.destinoFuerza, A.nudosPorSegundo * dt);
    const t = this.tiempo;
    const racha = Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.83 + 1.3) * 0.3 + Math.sin(t * 1.9 + 4) * 0.2;
    this.fuerza = this.base * (1 + racha * A.rachas);
  }

  /** Hacia dónde sopla, como vector en el plano del mar (x = este, z = sur). */
  get haciaX() { return -Math.sin(this.direccion * RAD); }
  get haciaZ() { return Math.cos(this.direccion * RAD); }
  get punto() { return PUNTOS[Math.round(this.direccion / 45) % 8]; }
  get nombre() { return FUERZAS.find(f => this.fuerza < f[0])[1]; }
}
