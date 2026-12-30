// Rayas blancas que cruzan el aire: dejan ver hacia dónde sopla el viento.
import * as THREE from 'three';
import { mezclar } from './util.js';

export class RayasViento {
  constructor(escena, calidad) {
    const n = 26, pos = [], ind = [];
    for (let i = 0; i <= n; i++) pos.push(i / n, -1, 0, i / n, 1, 0);
    for (let i = 0; i < n; i++) ind.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ind);
    this.rayas = Array.from({ length: calidad.rayasViento }, () => {
      const u = { uO: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: 2 }, uL: { value: 40 }, uS: { value: 0 }, uF: { value: 0.5 } };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
        vertexShader: `uniform vec3 uO, uD; uniform float uA, uL, uS; varying float vF;
          void main(){
            float s = position.x;
            vec3 l = vec3(-uD.z, 0.0, uD.x);
            vec3 p = uO + uD * s * uL + l * sin(s * 5.0 + uS) * 2.0 + vec3(0.0, sin(s * 6.5 + uS * 1.7) * 1.1, 0.0);
            float c = (s - (uA - 0.42)) / 0.42;
            vF = clamp(sin(3.14159 * clamp(c, 0.0, 1.0)), 0.0, 1.0);
            vec4 v = viewMatrix * vec4(p, 1.0);
            v.y += position.y * 0.055 * vF * clamp(-v.z / 35.0, 0.6, 3.0);
            gl_Position = projectionMatrix * v; }`,
        fragmentShader: 'varying float vF; uniform float uF; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.0, 0.35, vF) * uF); }',
      }));
      m.frustumCulled = false;
      escena.add(m);
      return { u, m, espera: Math.random() * 4, vel: 0.4 };
    });
  }
  actualizar(dt, b, viento, noche) {
    for (const r of this.rayas) {
      if (r.u.uA.value > 1.42) {
        r.m.visible = false;
        r.espera -= dt * (0.4 + viento.fuerza / 14);
        if (r.espera > 0) continue;
        const L = mezclar(32, 60, Math.random()), lado = (Math.random() - 0.5) * 70, x = viento.haciaX, z = viento.haciaZ;
        r.u.uL.value = L; r.u.uA.value = 0; r.u.uS.value = Math.random() * 6; r.vel = viento.fuerza * 1.5 / L;
        r.u.uD.value.set(x, 0, z);
        r.u.uO.value.set(b.x - x * L * (0.3 + Math.random() * 0.6) - z * lado, mezclar(4, 24, Math.random()), b.z - z * L * (0.3 + Math.random() * 0.6) + x * lado);
        r.espera = 0.5 + Math.random() * 3; r.m.visible = true;
      }
      r.u.uA.value += r.vel * dt;
      r.u.uF.value = 0.55 - 0.3 * noche;
    }
  }
}
