// El dibujo del mar: olas, colores por franjas, espuma, orillas y brillos.
import * as THREE from 'three';
import { GLSL_OLAS } from './olas.js';
import { GLSL_CIELO } from './cielo.js';
import { TAMANO_ESTELA } from './espuma.js';
import { alturaTerreno, FONDO, ISLAS } from './terreno.js';

const MUNDO = 2400;         // lado del mapa de profundidad, en metros
const RADIO = 3600;         // hasta dónde llega la malla del agua

/** Imagen con la altura del fondo, para saber dónde hay orilla. */
function mapaFondo(n) {
  const d = new Float32Array(n * n).fill(FONDO), t = MUNDO / n;
  for (const isla of ISLAS) {
    const r = isla.radio * 1.9;
    const i0 = Math.max(0, Math.floor((isla.x - r + MUNDO / 2) / t)), i1 = Math.min(n - 1, Math.ceil((isla.x + r + MUNDO / 2) / t));
    const j0 = Math.max(0, Math.floor((isla.z - r + MUNDO / 2) / t)), j1 = Math.min(n - 1, Math.ceil((isla.z + r + MUNDO / 2) / t));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
      d[j * n + i] = Math.min(20, alturaTerreno((i + 0.5) * t - MUNDO / 2, (j + 0.5) * t - MUNDO / 2));
  }
  const medio = new Uint16Array(d.length);
  for (let i = 0; i < d.length; i++) medio[i] = THREE.DataUtils.toHalfFloat(d[i]);
  const tex = new THREE.DataTexture(medio, n, n, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Malla fina cerca del barco y cada vez más ancha hacia el horizonte. */
function mallaMar(n) {
  const pos = new Float32Array((n + 1) ** 2 * 3), ind = [], centro = 0.62, paso = 130 / (n / 2 * centro);
  const eje = i => {
    const u = i / n * 2 - 1, a = Math.abs(u);
    if (a <= centro) return u / centro * 130;
    const t = (a - centro) / (1 - centro);
    return Math.sign(u) * (130 + 130 * t * (1 - centro) / centro + (RADIO - 210) * t ** 3.2);
  };
  for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[o++] = eje(i); pos[o++] = 0; pos[o++] = eje(j); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, e = c + 1;
    ind.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(ind);
  return { g, paso };
}

export class Mar {
  constructor(escena, calidad, olas, cielo, estela, ruidoTex) {
    this.olas = olas;
    const { g, paso } = mallaMar(calidad.mallaMar);
    this.paso = paso;
    this.uniformes = {
      ...cielo.uniformes,
      uOlas: { value: Array.from({ length: olas.datos.length / 4 }, () => new THREE.Vector4()) },
      uOrigen: { value: new THREE.Vector2() },
      uFondo: { value: mapaFondo(calidad.detalleMar ? 1024 : 512) },
      uEstela: { value: estela.objetivo.texture }, uCentroEstela: { value: estela.centro },
      uRuido: { value: ruidoTex },
      uBarco: { value: new THREE.Vector4() }, uViento: { value: new THREE.Vector3() },
      uFarol: { value: new THREE.Vector4() },
    };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniformes,
      defines: { DETALLE: calidad.detalleMar },
      vertexShader: /* glsl */`
        uniform vec2 uOrigen; uniform sampler2D uFondo;
        varying vec3 vMundo; varying float vAlto; varying float vCosta; varying float vCalma;
        ${GLSL_OLAS}
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec2 uv = w.xz / ${MUNDO.toFixed(1)} + 0.5;
          float suelo = (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) ? ${FONDO.toFixed(1)} : texture2D(uFondo, uv).r;
          vCosta = 0.16 + 0.84 * smoothstep(0.5, 11.0, -suelo);
          float d = length(position.xz);
          vCalma = 1.0 - smoothstep(130.0, 900.0, d);           // a lo lejos, agua lisa
          vec3 o = oleaje(w.xz - uOrigen);
          vAlto = o.x * vCosta * vCalma;
          w.y = vAlto;
          vMundo = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        uniform vec2 uOrigen, uCentroEstela; uniform sampler2D uFondo, uEstela, uRuido;
        uniform vec3 uDirLuz, uLuz, uAmbiente, uMarHondo, uMarMedio, uViento;
        uniform vec4 uBarco, uFarol; uniform float uTiempo, uNoche;
        varying vec3 vMundo; varying float vAlto; varying float vCosta; varying float vCalma;
        ${GLSL_OLAS}
        ${GLSL_CIELO}
        float corte(float a, float v){ float f = fwidth(v) * 0.75 + 0.002; return smoothstep(a - f, a + f, v); }
        void main(){
          vec2 p = vMundo.xz;
          // No dibuja agua dentro del casco.
          vec2 r = p - uBarco.xy;
          float a = dot(r, uBarco.zw), l = dot(r, vec2(-uBarco.w, uBarco.z));
          float t = clamp(a / 8.6, -1.0, 1.0);
          float manga = 2.1 * (1.0 - (a > 0.0 ? 1.0 : 0.45) * t * t);
          if (abs(a) < 8.4 && abs(l) < manga) discard;

          vec3 v = cameraPosition - vMundo; float dist = length(v); v /= dist;
          vec2 uv = p / ${MUNDO.toFixed(1)} + 0.5;
          float suelo = (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) ? ${FONDO.toFixed(1)} : texture2D(uFondo, uv).r;
          float hondo = vAlto - suelo;
          vec2 des = uViento.xy * uTiempo;

          vec3 o = oleaje(p - uOrigen);
          vec2 pend = o.yz * vCosta * mix(0.25, 1.0, vCalma);
          float g1 = texture2D(uRuido, p * 0.021 + des * 0.012).g;
          float g2 = texture2D(uRuido, p * 0.047 - des * 0.017).a;
          vec2 riz = vec2(g1 - 0.5, g2 - 0.5);
          vec3 n = normalize(vec3(-pend.x + riz.x * 0.22, 1.0, -pend.y + riz.y * 0.22));

          // Color por franjas, como pintado a brocha.
          float alto = vAlto * 0.55 + (g1 - 0.5) * 1.1 + dot(n, uDirLuz) * 0.35;
          float tono = 0.30 + 0.22 * corte(0.02, alto) + 0.22 * corte(0.38, alto) + 0.26 * corte(0.80, alto);
          tono = mix(0.55 + (g1 - 0.5) * 0.35, tono, 0.35 + 0.65 * vCalma);
          vec3 claro = mix(uMarMedio, vec3(0.30, 0.80, 0.86) * (uAmbiente * 0.36 + uLuz * 0.12), 0.30);
          vec3 c = mix(uMarHondo, claro, tono);

          // Agua turquesa cerca de la costa.
          vec3 luzAgua = uAmbiente * 0.34 + uLuz * 0.16;
          float borde = hondo + (g1 - 0.5) * 2.2;
          c = mix(c, vec3(0.05, 0.52, 0.66) * luzAgua * 1.15, 0.60 * (1.0 - smoothstep(8.5, 12.0, borde)));
          c = mix(c, vec3(0.10, 0.70, 0.72) * luzAgua * 1.15, 0.75 * (1.0 - smoothstep(4.6, 5.4, borde)));
          c = mix(c, vec3(0.44, 0.90, 0.80) * luzAgua * 1.10, 0.75 * (1.0 - smoothstep(1.7, 2.1, borde)));

          // Sombras de nube que cruzan el mar.
          float nube = texture2D(uRuido, p * 0.00055 + des * 0.0016).g;
          c *= 1.0 - 0.20 * (1.0 - uNoche) * smoothstep(0.555, 0.575, nube);

          // Reflejo del cielo cuando se mira de lado.
          float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0);
          vec3 ref = reflect(-v, n); ref.y = abs(ref.y);
          c = mix(c, colorCielo(ref), fr * 0.50);

          // Destellos del sol o de la luna.
          vec3 nb = normalize(vec3(n.x * 0.75 + riz.x * 0.30, 1.0, n.z * 0.75 + riz.y * 0.30));
          float br = max(dot(reflect(-v, nb), uDirLuz), 0.0);
          float grano = texture2D(uRuido, p * vec2(0.11, 0.09) + des * 0.05).b;
          float destello = corte(0.90, pow(br, 26.0) + (0.5 - grano) * 0.55);
          c += uLuz * mix(0.13, 0.30, uNoche) * destello * smoothstep(0.02, 0.2, br);

          // Red de espuma: trazos blancos ondulados que se juntan en manchas.
          vec2 giro = texture2D(uRuido, p * 0.013 + des * 0.0012).ga - 0.5;
          vec2 q = p * 0.021 + giro * 0.30 + riz * 0.10;
          float red = texture2D(uRuido, q + des * 0.0022).r;
          #if DETALLE > 0
            float red2 = texture2D(uRuido, p * 0.058 + riz * 0.05 - des * 0.004).r;
          #else
            float red2 = 0.5 + riz.y;
          #endif
          float zonas = texture2D(uRuido, p * 0.0031 + des * 0.0010 + 0.31).g;
          float rotura = texture2D(uRuido, p * 0.031 - des * 0.003 + 0.63).g;
          float grueso = 0.15 * smoothstep(0.52, 0.70, zonas + vAlto * 0.05) * smoothstep(0.40, 0.60, rotura);
          float aa = fwidth(red) * 0.8 + 0.01;
          float esp = (1.0 - smoothstep(grueso - aa, grueso + aa, red)) * smoothstep(0.004, 0.02, grueso) * 0.62;
          // Crestas que rompen con viento fuerte.
          float cresta = vAlto + (0.5 - red2) * 0.55 + (g2 - 0.5) * 1.3;
          float limite = mix(1.55, 0.92, uViento.z);
          esp = max(esp, corte(limite, cresta) * 0.92 * vCalma);
          esp *= 1.0 - smoothstep(260.0, 1100.0, dist) * 0.8;

          // Estela y salpicaduras alrededor del barco.
          vec2 ue = (p - uCentroEstela) / ${TAMANO_ESTELA.toFixed(1)} + 0.5;
          vec2 dentro = step(vec2(0.004), ue) * step(ue, vec2(0.996));
          float e = texture2D(uEstela, ue).r * dentro.x * dentro.y;
          float dib = texture2D(uRuido, p * 0.085 + riz * 0.05).r;
          #if DETALLE > 1
            dib = dib * 0.7 + 0.3 * texture2D(uRuido, p * 0.19 + 0.2).r;
          #endif
          c = mix(c, vec3(0.30, 0.82, 0.88) * luzAgua, 0.55 * smoothstep(0.05, 0.12, e));
          esp = max(esp, corte(0.0, e - 0.16 - dib * 0.62) * 0.98);

          // Orilla: borde de espuma y ondas que llegan a la playa.
          float ir = texture2D(uRuido, p * 0.03).g;
          float onda = sin(hondo * 2.1 + uTiempo * 0.9 + ir * 9.0);
          float lin = corte(0.93 - 0.25 * (1.0 - smoothstep(0.6, 5.5, hondo)), onda) * (1.0 - smoothstep(3.6, 5.6, hondo + ir));
          esp = max(esp, lin * 0.8);
          esp = max(esp, 1.0 - corte(0.42 + 0.22 * sin(uTiempo * 0.8 + ir * 14.0), hondo));

          vec3 blanco = min(uAmbiente * 0.40 + uLuz * 0.22, vec3(1.0));
          c = mix(c, blanco, clamp(esp, 0.0, 1.0));

          // Luz del farol del barco sobre el agua, de noche.
          vec3 hf = vec3(uFarol.xyz) - vMundo;
          c += vec3(1.0, 0.55, 0.20) * uFarol.w * min(0.20, 4.0 / dot(hf, hf));

          // Bruma hacia el horizonte, del mismo color que el cielo.
          vec3 h = colorCielo(normalize(vec3(-v.x, 0.012, -v.z)));
          c = mix(c, h, smoothstep(250.0, 3300.0, dist) * 0.96);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.malla.frustumCulled = false;
    escena.add(this.malla);
  }

  actualizar(barco, viento, farol) {
    const u = this.uniformes, d = this.olas.datos;
    // La malla avanza a pasos exactos de su cuadrícula: los vértices no "nadan".
    this.malla.position.set(Math.round(barco.x / this.paso) * this.paso, 0, Math.round(barco.z / this.paso) * this.paso);
    u.uOrigen.value.set(this.olas.x, this.olas.z);
    u.uOlas.value.forEach((v, i) => v.fromArray(d, i * 4));
    const r = barco.rumbo * Math.PI / 180;
    u.uBarco.value.set(barco.x, barco.z, Math.sin(r), -Math.cos(r));
    u.uViento.value.set(-0.5, -0.85, Math.min(1, Math.max(0, (viento.base - 8) / 14)));
    u.uFarol.value.copy(farol);
  }
}
