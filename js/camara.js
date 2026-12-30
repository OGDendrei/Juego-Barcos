// Cámara que gira alrededor del barco.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.js';
import { RAD, amortiguar, envolver, limitar } from './util.js';
import { alturaTerreno } from './terreno.js';

export class CamaraOrbital {
  constructor() {
    const C = AJUSTES.camara;
    this.objeto = new THREE.PerspectiveCamera(50, 1, 0.5, 7000);
    this.giro = 24; this.alto = C.altura; this.dist = C.distancia;       // lo que pide el jugador
    this.vGiro = this.giro; this.vAlto = this.alto; this.vDist = this.dist; // lo que se ve, suavizado
    this.rumbo = null;
    this.mira = new THREE.Vector3();
    this.portada = 1;   // 1 = barco a la derecha para dejar sitio al título
  }
  arrastrar(dx, dy) {
    const C = AJUSTES.camara;
    this.giro += dx * C.sensibilidad;
    this.alto = limitar(this.alto + dy * C.sensibilidad * (C.invertirVertical ? -1 : 1), -6, 82);
  }
  acercar(factor) { const C = AJUSTES.camara; this.dist = limitar(this.dist * factor, C.distanciaMinima, C.distanciaMaxima); }
  centrar() { this.giro = this.vGiro + envolver(-this.vGiro); this.alto = AJUSTES.camara.altura; this.dist = AJUSTES.camara.distancia; }

  actualizar(dt, b, agua) {
    const C = AJUSTES.camara, s = 1 / C.suavidad;
    if (this.rumbo === null) { this.rumbo = b.rumbo; this.mira.set(b.x, 5, b.z); this.antes = [b.x, b.z]; }
    if (C.sigueAlBarco) this.rumbo += envolver(b.rumbo - this.rumbo) * (1 - Math.exp(-dt * 1.4));
    this.vGiro = amortiguar(this.vGiro, this.giro, s, dt);
    this.vAlto = amortiguar(this.vAlto, this.alto, s, dt);
    this.vDist = amortiguar(this.vDist, this.dist, s, dt);
    const cerca = limitar((60 - this.vDist) / 46, 0, 1);
    this.mira.set(b.x, amortiguar(this.mira.y, 4.8 + cerca * 0.4 + b.altura * 0.35, 0.5, dt), b.z);

    const a = (this.rumbo - this.vGiro) * RAD, e = this.vAlto * RAD, p = this.objeto.position;
    p.set(this.mira.x - Math.sin(a) * Math.cos(e) * this.vDist, this.mira.y + Math.sin(e) * this.vDist, this.mira.z + Math.cos(a) * Math.cos(e) * this.vDist);
    const minimo = Math.max(agua(p.x, p.z) + 1.3, alturaTerreno(p.x, p.z) + 2.5);
    if (p.y < minimo) p.y = minimo;
    this.objeto.lookAt(this.mira);
    const fov = 50 + limitar(b.velocidad / AJUSTES.barco.velocidadMaxima, 0, 1) * 5;
    if (Math.abs(fov - this.objeto.fov) > 0.02) { this.objeto.fov = fov; this.objeto.updateProjectionMatrix(); }
  }
  /** Desplaza la imagen a un lado mientras se ve la portada. */
  encuadrar(dt, enPortada, ancho, alto) {
    this.portada = amortiguar(this.portada, enPortada ? 1 : 0, 0.5, dt);
    const k = ancho > 900 ? this.portada : 0;
    if (k > 0.002) this.objeto.setViewOffset(ancho, alto, -0.20 * ancho * k, 0, ancho, alto);
    else if (this.objeto.view) this.objeto.clearViewOffset();
  }
  /** Hacia dónde mira la cámara, en grados. */
  get mirando() { return this.rumbo - this.vGiro; }
}
