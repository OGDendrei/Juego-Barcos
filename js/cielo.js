// Cielo, sol, luna, estrellas, nubes y luces. Todo cambia con la hora.
import * as THREE from 'three';
import { AJUSTES } from './ajustes.js';
import { azar, mezclar, suave } from './util.js';

// Paleta por horas. Cambia estos colores para cambiar el ambiente.
const PALETA = [
  // hora, cénit,     medio,     horizonte, resplandor, luz,      fuerza, ambiente, suelo,  f.amb, mar hondo, mar medio
  [0,    '#0a1638', '#152a5c', '#2c4a80', '#1a2c55', '#9db8ff', 0.85, '#5f7fd0', '#22305c', 1.10, '#0a1f49', '#143a70'],
  [5,    '#14235a', '#3a4488', '#7a6a9c', '#7a4a68', '#a9b6ff', 0.60, '#7a86cf', '#30386a', 1.15, '#10295c', '#235089'],
  [6.4,  '#3d62b5', '#8f9fd8', '#ffbf96', '#ff8a4c', '#ffbd85', 1.70, '#b7b0e6', '#6a5a80', 1.45, '#1b4488', '#3f7fbb'],
  [8,    '#2f86e0', '#74bdf5', '#d3eefb', '#ffe2a8', '#ffecc4', 2.55, '#b9dcff', '#6f8f98', 1.65, '#0f5fae', '#2190d6'],
  [12.5, '#1c74dc', '#5bb2f7', '#c4ecff', '#ffffff', '#fffaf0', 2.80, '#c2e4ff', '#7c9c9a', 1.70, '#0b5cb0', '#1c94de'],
  [17,   '#2b78d2', '#7ab6ee', '#ffe6bd', '#ffcf7e', '#ffe2ab', 2.55, '#c3d6f6', '#86848a', 1.60, '#0f59a6', '#2787cd'],
  [19.3, '#3b4fa6', '#b07cc0', '#ff9f6e', '#ff6a3c', '#ff9d62', 1.75, '#b79be0', '#6e4f78', 1.40, '#23408a', '#5b69b2'],
  [20.7, '#1b2763', '#49418a', '#a8647f', '#b04a5c', '#b7a2e8', 0.55, '#7d78cc', '#343364', 1.20, '#142a62', '#2c4a8c'],
  [22,   '#0a1638', '#152a5c', '#2c4a80', '#1a2c55', '#9db8ff', 0.85, '#5f7fd0', '#22305c', 1.10, '#0a1f49', '#143a70'],
].map(f => f.map((v, i) => (typeof v === 'string' ? new THREE.Color(v) : v)));
PALETA.push([24, ...PALETA[0].slice(1)]);

/** Color del cielo en una dirección. Lo usan el cielo, la bruma del mar y las nubes. */
export const GLSL_CIELO = /* glsl */`
uniform vec3 uCenit, uMedio, uHorizonte, uResplandor, uDirSol;
vec3 colorCielo(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uHorizonte, uMedio, smoothstep(0.0, 0.26, y));
  c = mix(c, uCenit, smoothstep(0.18, 0.85, y));
  vec2 a = normalize(d.xz + 1e-5), b = normalize(uDirSol.xz + 1e-5);
  float cerca = max(dot(a, b), 0.0);
  float bajo = 1.0 - smoothstep(0.05, 0.75, abs(uDirSol.y));
  c = mix(c, uResplandor, pow(cerca, 5.0) * (1.0 - smoothstep(0.0, 0.42, y)) * 0.75 * bajo);
  return c;
}`;

export class Cielo {
  constructor(escena, calidad, ruidoTex) {
    this.hora = AJUSTES.dia.horaInicial;
    this.noche = 0;
    this.dirLuz = new THREE.Vector3(0, 1, 0);
    this.dirSol = new THREE.Vector3();
    this.brilloMar = new THREE.Color();
    const c = () => ({ value: new THREE.Color() });
    this.uniformes = {
      uCenit: c(), uMedio: c(), uHorizonte: c(), uResplandor: c(), uDirSol: { value: this.dirSol },
      uDirLuna: { value: new THREE.Vector3() }, uNoche: { value: 0 }, uTiempo: { value: 0 },
      uRuido: { value: ruidoTex }, uDirLuz: { value: this.dirLuz }, uLuz: c(), uAmbiente: c(),
      uMarHondo: c(), uMarMedio: c(), uNubes: { value: new THREE.Vector2() },
    };
    this.#crearBoveda(escena);
    this.#crearEstrellas(escena, calidad.estrellas);
    this.#crearNubes(escena, calidad.nubes);

    this.sol = new THREE.DirectionalLight('#fff', 1);
    this.sol.castShadow = calidad.sombras > 0;
    if (calidad.sombras) {
      const s = this.sol.shadow, L = 27;
      s.mapSize.set(calidad.sombras, calidad.sombras);
      Object.assign(s.camera, { left: -L, right: L, top: L, bottom: -L, near: 10, far: 200 });
      s.bias = -0.0028; s.normalBias = 0.22; s.radius = 1.5;
    }
    this.ambiente = new THREE.HemisphereLight('#fff', '#888', 1);
    escena.add(this.sol, this.sol.target, this.ambiente);
    escena.fog = this.niebla = new THREE.Fog('#fff', 260, 3000);
  }

  #crearBoveda(escena) {
    this.boveda = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.uniformes,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        varying vec3 vDir;
        uniform vec3 uDirLuna, uLuz; uniform float uNoche, uTiempo; uniform sampler2D uRuido; uniform vec2 uNubes;
        ${GLSL_CIELO}
        void main(){
          vec3 d = normalize(vDir);
          vec3 c = colorCielo(d);
          // Nubes altas y finas, peinadas por el viento.
          {
            vec2 p = d.xz / (max(d.y, 0.0) + 0.16);
            float n = texture2D(uRuido, p * vec2(0.055, 0.16) + uNubes).g;
            float m = texture2D(uRuido, p * 0.035 - uNubes * 0.4).g;
            float v = smoothstep(0.56, 0.60, n * 0.6 + m * 0.5) * smoothstep(0.03, 0.28, d.y);
            c = mix(c, mix(uHorizonte, vec3(1.0), 0.45 * (1.0 - uNoche)), v * 0.42);
          }
          // Sol con dos halos de dibujo.
          float s = dot(d, normalize(uDirSol));
          float sobre = smoothstep(-0.03, 0.01, d.y);
          vec3 cs = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.97, 0.84), smoothstep(0.05, 0.45, uDirSol.y));
          c = mix(c, cs, sobre * (0.16 * smoothstep(0.9885, 0.9895, s) + 0.26 * smoothstep(0.9948, 0.9954, s)));
          c = mix(c, cs * 1.15, sobre * smoothstep(0.99812, 0.99835, s));
          // Luna creciente.
          vec3 l = normalize(uDirLuna);
          float disco = smoothstep(0.99890, 0.99905, dot(d, l));
          float mordida = smoothstep(0.99895, 0.99910, dot(d, normalize(l + vec3(0.024, 0.016, 0.0))));
          c = mix(c, vec3(0.82, 0.88, 1.0), sobre * uNoche * 0.13 * smoothstep(0.9935, 0.9945, dot(d, l)));
          c = mix(c, vec3(1.0, 0.98, 0.88), sobre * uNoche * disco * (1.0 - mordida));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.boveda.renderOrder = -10;
    this.boveda.frustumCulled = false;
    escena.add(this.boveda);
  }

  #crearEstrellas(escena, n) {
    const r = azar(11), pos = [], tam = [];
    for (let i = 0; i < n; i++) {
      const y = r() * 0.97 + 0.03, a = r() * Math.PI * 2, h = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * h * 5000, y * 5000, Math.sin(a) * h * 5000);
      tam.push(1.6 + Math.pow(r(), 6) * 4.2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tam', new THREE.Float32BufferAttribute(tam, 1));
    this.estrellas = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...this.uniformes, uEscala: { value: 1 } },
      vertexShader: `attribute float tam; varying float vB; uniform float uTiempo, uEscala;
        void main(){ vB = 0.65 + 0.35 * sin(uTiempo * (0.6 + tam) + position.x);
        vB *= smoothstep(150.0, 900.0, position.y);
        gl_PointSize = tam * uEscala; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying float vB; uniform float uNoche;
        void main(){ vec2 p = abs(gl_PointCoord - 0.5); if (p.x + p.y > 0.5) discard;
        gl_FragColor = vec4(1.0, 0.97, 0.88, vB * uNoche); }`,
    }));
    this.estrellas.renderOrder = -9;
    this.estrellas.frustumCulled = false;
    escena.add(this.estrellas);
  }

  /** Cúmulos: cada nube es un montón de bolas de base plana. */
  #crearNubes(escena, n) {
    const r = azar(23);
    this.nubes = [];
    const partes = [];
    for (let i = 0; i < n; i++) {
      const ancho = mezclar(90, 230, r());
      const nube = {
        x: (r() * 2 - 1) * 2600, z: (r() * 2 - 1) * 2600, y: mezclar(170, 430, r()),
        primera: partes.length, ritmo: mezclar(0.8, 1.25, r()),
      };
      const m = 7 + Math.floor(r() * 7);
      for (let k = 0; k < m; k++) {
        const u = (k + 0.5) / m * 2 - 1, alto = 1 - u * u * 0.75;
        const t = ancho * mezclar(0.24, 0.40, r()) * (0.45 + 0.55 * alto);
        partes.push({ x: u * ancho, y: t * 0.272, z: (r() - 0.5) * ancho * 0.45, t });   // todas apoyadas en la misma base
        if (alto > 0.45) { const s = t * mezclar(0.5, 0.8, r()); partes.push({ x: u * ancho * 0.8 + (r() - 0.5) * t, y: t * 0.75 + s * 0.35 * r(), z: (r() - 0.5) * ancho * 0.3, t: s }); }
      }
      nube.ultima = partes.length;
      this.nubes.push(nube);
    }
    this.partesNube = partes;
    const g = new THREE.IcosahedronGeometry(1, n < 20 ? 2 : n < 35 ? 3 : 4);
    this.mallaNubes = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniformes,
      vertexShader: `varying vec3 vN, vP; varying float vAlto;
        void main(){
          vec3 q = position; q.y = max(q.y, -0.32);           // base plana
          vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.0);
          vN = normalize(position); vP = w.xyz; vAlto = position.y;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN, vP; varying float vAlto;
        uniform vec3 uDirLuz, uLuz, uAmbiente; uniform float uNoche; ${GLSL_CIELO}
        void main(){
          vec3 n = normalize(vN), v = vP - cameraPosition; float dist = length(v); v /= dist;
          float l = dot(n, normalize(uDirLuz + vec3(0.0, 0.5, 0.0)));
          float luz = smoothstep(0.02, 0.10, l) * 0.65 + smoothstep(0.52, 0.60, l) * 0.35;
          vec3 cielo = colorCielo(v);
          vec3 sombra = mix(uAmbiente * 0.42, uMedio, 0.35);
          vec3 claro = uLuz * 0.33 + uAmbiente * 0.24;
          vec3 c = mix(sombra, claro, luz);
          c = mix(c, sombra * 0.96, 1.0 - smoothstep(-0.34, -0.26, vAlto));
          c = mix(c, cielo, smoothstep(900.0, 3400.0, dist) * 0.75);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }), partes.length);
    this.mallaNubes.frustumCulled = false;
    escena.add(this.mallaNubes);
  }

  actualizar(dt, centro, viento, escalaPixel) {
    const D = AJUSTES.dia, u = this.uniformes;
    if (D.minutosPorDia > 0) this.hora = (this.hora + dt * 24 / (D.minutosPorDia * 60)) % 24;
    u.uTiempo.value += dt;
    u.uNubes.value.x += viento.haciaX * dt * 0.0006; u.uNubes.value.y += viento.haciaZ * dt * 0.0006;

    // Mezcla las dos filas de la paleta que rodean la hora actual.
    let i = 1; while (PALETA[i][0] < this.hora) i++;
    const a = PALETA[i - 1], b = PALETA[i], t = suave(0, 1, (this.hora - a[0]) / (b[0] - a[0]));
    const mz = (dest, k) => dest.copy(a[k]).lerp(b[k], t);
    mz(u.uCenit.value, 1); mz(u.uMedio.value, 2); mz(u.uHorizonte.value, 3); mz(u.uResplandor.value, 4);
    mz(this.sol.color, 5); mz(this.ambiente.color, 7); mz(this.ambiente.groundColor, 8);
    mz(u.uMarHondo.value, 10); mz(u.uMarMedio.value, 11);
    const fuerza = mezclar(a[6], b[6], t), fuerzaAmb = mezclar(a[9], b[9], t);

    // El sol sale por el este, pasa por el sur y se pone por el oeste.
    const ang = (this.hora - 6) / 12 * Math.PI;
    this.dirSol.set(Math.cos(ang), Math.sin(ang) * 0.95, 0.45).normalize();
    u.uDirLuna.value.set(-Math.cos(ang) * 0.9, -Math.sin(ang) * 0.75, 0.55).normalize();
    this.noche = 1 - suave(-0.14, 0.10, Math.sin(ang));
    u.uNoche.value = this.noche;
    // Al amanecer y al anochecer la luz pasa del sol a la luna apagándose un instante.
    const deDia = Math.sin(ang) > -0.02;
    this.dirLuz.copy(deDia ? this.dirSol : u.uDirLuna.value);
    this.dirLuz.y = Math.max(this.dirLuz.y, 0.16); this.dirLuz.normalize();
    const relevo = suave(0, 0.13, Math.abs(Math.sin(ang) + 0.02));
    this.sol.intensity = fuerza * relevo;
    this.ambiente.intensity = fuerzaAmb;
    u.uLuz.value.copy(this.sol.color).multiplyScalar(this.sol.intensity);
    u.uAmbiente.value.copy(this.ambiente.color).multiplyScalar(fuerzaAmb);
    this.niebla.color.copy(u.uHorizonte.value).lerp(u.uMedio.value, 0.25);

    // Las sombras siguen al barco a saltitos para que no tiemblen.
    const p = 1.5;
    this.sol.target.position.set(Math.round(centro.x / p) * p, 6, Math.round(centro.z / p) * p);
    this.sol.position.copy(this.sol.target.position).addScaledVector(this.dirLuz, 100);

    this.estrellas.visible = this.noche > 0.02;
    this.estrellas.material.uniforms.uEscala.value = escalaPixel;
    this.#moverNubes(dt, centro, viento);
  }

  seguirCamara(camara) {
    this.boveda.position.copy(camara.position);
    this.estrellas.position.copy(camara.position);
  }

  #moverNubes(dt, centro, viento) {
    const L = 2700, m = new THREE.Matrix4();
    for (const n of this.nubes) {
      n.x += viento.haciaX * viento.base * 0.35 * n.ritmo * dt;
      n.z += viento.haciaZ * viento.base * 0.35 * n.ritmo * dt;
      if (n.x - centro.x > L) n.x -= 2 * L; else if (n.x - centro.x < -L) n.x += 2 * L;
      if (n.z - centro.z > L) n.z -= 2 * L; else if (n.z - centro.z < -L) n.z += 2 * L;
      // Encogen al llegar al límite, para que no aparezcan ni desaparezcan de golpe.
      const e = suave(L, L * 0.82, Math.max(Math.abs(n.x - centro.x), Math.abs(n.z - centro.z)));
      for (let i = n.primera; i < n.ultima; i++) {
        const p = this.partesNube[i], t = Math.max(0.001, p.t * e);
        m.makeScale(t, t * 0.85, t).setPosition(n.x + p.x * e, n.y + p.y * e, n.z + p.z * e);
        this.mallaNubes.setMatrixAt(i, m);
      }
    }
    this.mallaNubes.instanceMatrix.needsUpdate = true;
  }
}
