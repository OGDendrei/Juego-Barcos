// La estela sobre el agua y las gotas que saltan.
import * as THREE from 'three';
import { NUDO } from './fisica.js';
import { AJUSTES } from './ajustes.js';
import { RAD } from './util.js';

export const TAMANO_ESTELA = 230;   // metros que cubre la imagen de la estela

/**
 * Cada mancha de espuma se dibuja en una imagen vista desde arriba que rodea al
 * barco. El mar lee esa imagen y la convierte en espuma de bordes nítidos.
 */
export class Estela {
  constructor(calidad) {
    this.max = calidad.espuma;
    this.p = Array.from({ length: this.max }, () => ({ vida: 0, dura: 1 }));
    this.siguiente = 0;
    this.recorrido = 0;
    this.centro = new THREE.Vector2();
    this.objetivo = new THREE.WebGLRenderTarget(calidad.texturaEstela, calidad.texturaEstela, { depthBuffer: false });
    this.objetivo.texture.generateMipmaps = false;

    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.datos = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this.datos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('dato', this.datos);
    this.geo = g;
    const malla = new THREE.Mesh(g, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uCentro: { value: this.centro } },
      vertexShader: `attribute vec4 dato; uniform vec2 uCentro; varying vec2 vP; varying float vF;
        void main(){ vP = position.xy; vF = dato.w;
        gl_Position = vec4((dato.xy + position.xy * dato.z - uCentro) / ${(TAMANO_ESTELA / 2).toFixed(1)}, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vP; varying float vF;
        void main(){ float r = dot(vP, vP); if (r > 1.0) discard; float f = (1.0 - r); gl_FragColor = vec4(vF * f * (2.0 - f)); }`,
    }));
    malla.frustumCulled = false;
    this.escena = new THREE.Scene();
    this.escena.add(malla);
    this.camara = new THREE.Camera();
  }

  mancha(x, z, vx, vz, tam, crece, dura, fuerza) {
    Object.assign(this.p[this.siguiente], { x, z, vx, vz, tam, crece, dura, vida: dura, fuerza });
    this.siguiente = (this.siguiente + 1) % this.max;
  }

  /** Va dejando manchas a lo largo del camino recorrido, no por tiempo. */
  seguirBarco(b, dt) {
    const v = Math.max(0, b.velocidad), ms = v * NUDO * AJUSTES.barco.escalaVelocidad;
    this.recorrido += ms * dt;
    const paso = Math.max(0.9, 620 / this.max), s = Math.sin(b.rumbo * RAD), c = Math.cos(b.rumbo * RAD);
    if (this.recorrido > paso * 6) this.recorrido = paso;
    const f = Math.min(1, v / 7);
    while (this.recorrido > paso) {
      this.recorrido -= paso;
      const a = -this.recorrido;   // reparte las manchas aunque vaya a pocos fotogramas
      const en = (adelante, lado) => [b.x + s * (adelante + a) + c * lado, b.z - c * (adelante + a) + s * lado];
      const j = () => (Math.random() - 0.5);
      let [x, z] = en(-8.6, j() * 1.6);
      this.mancha(x, z, j() * 0.5, j() * 0.5, 1.35 + Math.random() * 0.7, 0.17, 8 + 6 * Math.random(), 0.30 + 0.46 * f);
      if (v > 1.5) for (const l of [-1, 1]) {
        [x, z] = en(7.2, l * 1.7);
        const e = (0.185 + 0.045 * Math.random()) * ms;
        this.mancha(x, z, l * c * e + s * ms * 0.10, l * s * e - c * ms * 0.10, 0.65 + 0.35 * f, 0.13, 6 + 4 * Math.random(), 0.25 + 0.72 * f);
        // Borboteo pegado al casco.
        const q = 5.5 - Math.random() * 11;
        [x, z] = en(q, l * 2.45);
        this.mancha(x, z, l * c * 0.4, l * s * 0.4, 0.75, 0.2, 1.8, 0.75 * f);
      }
    }
  }

  actualizar(dt, x, z) {
    // Centrado a pasos de un píxel para que la espuma no tiemble.
    const px = TAMANO_ESTELA / this.objetivo.width;
    this.centro.set(Math.round(x / px) * px, Math.round(z / px) * px);
    let n = 0;
    const d = this.datos.array, freno = Math.exp(-dt * 0.22);
    for (const p of this.p) {
      if (p.vida <= 0) continue;
      p.vida -= dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= freno; p.vz *= freno;
      p.tam += p.crece * dt;
      const k = Math.max(0, p.vida / p.dura);
      d[n * 4] = p.x; d[n * 4 + 1] = p.z; d[n * 4 + 2] = p.tam;
      d[n * 4 + 3] = p.fuerza * Math.min(1, k * 1.25) * Math.min(1, (1 - k) * 14 + 0.3);
      n++;
    }
    this.geo.instanceCount = n;
    this.datos.needsUpdate = true;
  }

  dibujar(renderer) {
    const antes = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha();
    renderer.setRenderTarget(this.objetivo);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.escena, this.camara);
    renderer.setRenderTarget(antes);
    renderer.setClearColor(color, alfa);
  }
}

/** Gotas gordas de dibujo animado: proa, delfines… */
export class Salpicaduras {
  constructor(escena, calidad, material) {
    this.max = calidad.gotas;
    this.p = Array.from({ length: this.max }, () => ({ vida: 0 }));
    this.siguiente = 0;
    this.malla = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, this.max);
    this.malla.frustumCulled = false;
    this.m = new THREE.Matrix4();
    escena.add(this.malla);
  }
  gota(x, y, z, vx, vy, vz, tam, dura = 1.1) {
    Object.assign(this.p[this.siguiente], { x, y, z, vx, vy, vz, tam, dura, vida: dura });
    this.siguiente = (this.siguiente + 1) % this.max;
  }
  corona(x, y, z, n, fuerza, vx = 0, vz = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = (0.3 + Math.random()) * fuerza * 0.45;
      this.gota(x, y, z, vx + Math.cos(a) * r, (0.6 + Math.random() * 0.8) * fuerza, vz + Math.sin(a) * r, 0.10 + Math.random() * 0.17);
    }
  }
  actualizar(dt) {
    this.p.forEach((p, i) => {
      if (p.vida > 0) {
        p.vida -= dt; p.vy -= 9.8 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      const k = p.vida > 0 ? p.vida / p.dura : 0, t = p.vida > 0 ? p.tam * Math.min(1, k * 2.2) : 0;
      this.m.makeScale(t, t, t).setPosition(p.x || 0, p.y || -50, p.z || 0);
      this.malla.setMatrixAt(i, this.m);
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
}
