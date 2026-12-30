// Junta todo lo que se dibuja. Se vuelve a crear al cambiar la calidad gráfica.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.js';
import { Barco } from './barco.js';
import { Cielo } from './cielo.js';
import { texturaRuido, toon } from './dibujo.js';
import { Estela, Salpicaduras } from './espuma.js';
import { Fauna } from './fauna.js';
import { Islas } from './islas.js';
import { Mar } from './mar.js';
import { RayasViento } from './rayas.js';
import { NUDO } from './fisica.js';
import { RAD } from './util.js';

export class Mundo {
  constructor(contenedor, nombreCalidad, { olas, camara, sonido, hora }) {
    const Q = this.calidad = AJUSTES.calidad[nombreCalidad];
    this.nombreCalidad = nombreCalidad;
    this.olas = olas; this.camara = camara.objeto; this.contenedor = contenedor;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: Q.suavizado, powerPreference: 'high-performance' });
    r.shadowMap.enabled = Q.sombras > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    contenedor.append(r.domElement);
    const e = this.escena = new THREE.Scene();
    const ruido = texturaRuido(Q.detalleMar ? 512 : 256);

    this.cielo = new Cielo(e, Q, ruido);
    this.cielo.hora = hora;
    this.estela = new Estela(Q);
    this.gotas = new Salpicaduras(e, Q, toon({ vertexColors: false, color: '#ffffff', emissive: '#46606e' }));
    this.mar = new Mar(e, Q, olas, this.cielo, this.estela, ruido);
    this.islas = new Islas(e, Q, ruido);
    this.barco = new Barco(e, Q);
    this.fauna = new Fauna(e, Q, { salpicar: this.gotas, estela: this.estela, sonido });
    this.rayas = new RayasViento(e, Q);
    this.ajustarTamano = this.ajustarTamano.bind(this);
    addEventListener('resize', this.ajustarTamano);
    this.ajustarTamano();
  }

  ajustarTamano() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const base = window.devicePixelRatio || 1, R = this.calidad.resolucion;
    this.renderer.setPixelRatio(R < 1 ? R : Math.min(base, R));
    this.renderer.setSize(w, h);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
  }

  actualizar(dt, b, viento) {
    const c = this.cielo;
    c.actualizar(dt, b, viento, this.renderer.getPixelRatio());
    this.barco.actualizar(dt, b, viento, c.noche);
    this.estela.seguirBarco(b, dt);
    this.#rociones(dt, b);
    this.fauna.actualizar(dt, b, (x, z) => this.olas.altura(x, z), this.camara);
    this.gotas.actualizar(dt);
    // La imagen de la estela cubre sobre todo lo que queda por detrás del barco.
    this.estela.actualizar(dt, b.x - Math.sin(b.rumbo * RAD) * 35, b.z + Math.cos(b.rumbo * RAD) * 35);
    this.islas.actualizar(dt, c.noche);
    this.rayas.actualizar(dt, b, viento, c.noche);
    this.mar.actualizar(b, viento, this.barco.luzFarol);
  }

  /** Agua que salta en la proa cuando cabecea y va rápido. */
  #rociones(dt, b) {
    if (b.velocidad < 4) return;
    const golpe = Math.max(0, -b.vCabeceo) * 0.25 + 0.25, n = golpe * b.velocidad * dt * 2.6;
    const s = Math.sin(b.rumbo * RAD), c = Math.cos(b.rumbo * RAD), v = b.velocidad * NUDO * AJUSTES.barco.escalaVelocidad;
    for (let i = Math.floor(n + Math.random()); i > 0; i--) {
      const l = Math.random() < 0.5 ? -1 : 1, a = 7 + Math.random() * 1.6, x = b.x + s * a + c * l * 1.5, z = b.z - c * a + s * l * 1.5;
      const f = 1.2 + Math.random() * 2.2 * (0.6 + golpe), lado = l * (1 + Math.random() * 1.8);
      this.gotas.gota(x, this.olas.altura(x, z) + 0.3, z, s * v * 0.55 + c * lado, f, -c * v * 0.55 + s * lado, 0.07 + Math.random() * 0.13, 0.9);
    }
  }

  dibujar() {
    this.cielo.seguirCamara(this.camara);
    this.estela.dibujar(this.renderer);
    this.renderer.render(this.escena, this.camara);
  }

  destruir() {
    removeEventListener('resize', this.ajustarTamano);
    this.escena.traverse(o => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
    });
    this.estela.objetivo.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
