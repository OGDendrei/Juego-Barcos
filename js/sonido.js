// Todo el sonido se fabrica por código: ruido filtrado y tonos sencillos.
import { limitar } from './util.js';

export class Sonido {
  constructor(volumen) { this.volumen = volumen; this.mudo = false; this.ctx = null; this.crujido = 4; }

  /** El navegador solo deja sonar después de un clic o una tecla. */
  iniciar() {
    if (this.ctx) { if (!document.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.salida = c.createGain();
    this.salida.gain.value = this.mudo ? 0 : this.volumen;
    const comp = c.createDynamicsCompressor();
    this.salida.connect(comp).connect(c.destination);
    this.ruidos = { rosa: this.#ruido('rosa'), marron: this.#ruido('marron') };
    this.mar = this.#capa('marron', 'lowpass', 460, 0.6);
    this.olas = this.#capa('rosa', 'bandpass', 780, 0.5);
    this.viento = this.#capa('rosa', 'bandpass', 420, 1.3);
    this.silbido = this.#capa('rosa', 'bandpass', 1150, 7);
    this.casco = this.#capa('rosa', 'bandpass', 1700, 0.5);
    this.tela = this.#capa('rosa', 'bandpass', 260, 0.9);
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()).catch(() => {}));
  }
  #ruido(tipo) {
    const c = this.ctx, n = c.sampleRate * 5, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let a = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (tipo === 'marron') { a = (a + 0.02 * w) / 1.02; d[i] = a * 3.2; }
      else { b0 = 0.997 * b0 + w * 0.0296; b1 = 0.985 * b1 + w * 0.0325; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; }
    }
    // Funde el final con el principio para que no se note el bucle.
    const f = Math.floor(c.sampleRate * 0.4);
    for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    b.inicioBucle = 0.4;
    return b;
  }
  #capa(ruido, tipo, freq, q) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.ruidos[ruido]; s.loop = true; s.loopStart = 0.4; s.loopEnd = s.buffer.duration;
    f.type = tipo; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.salida); s.start(0, Math.random() * 3);
    return { f: f.frequency, g: g.gain };
  }

  actualizar(dt, barco, viento, flameo) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime, pon = (p, v, s = 0.25) => p.setTargetAtTime(v, t, s);
    const w = limitar(viento.fuerza / 22, 0, 1.2), v = limitar(barco.velocidad / 14, 0, 1);
    const vaiven = 0.62 + 0.38 * Math.sin(t * 0.52) * Math.sin(t * 0.19 + 1);
    pon(this.mar.g, 0.30 + 0.16 * w);
    pon(this.olas.g, (0.07 + 0.12 * w) * vaiven + 0.05 * v);
    pon(this.viento.g, 0.03 + 0.20 * w ** 1.7); pon(this.viento.f, 300 + 380 * w + 60 * Math.sin(t * 0.7), 0.5);
    pon(this.silbido.g, 0.16 * Math.max(0, w - 0.45) ** 1.5); pon(this.silbido.f, 900 + 500 * w + 120 * Math.sin(t * 0.43), 0.6);
    pon(this.casco.g, 0.22 * v ** 1.3 * (0.8 + 0.2 * vaiven));
    pon(this.tela.g, Math.max(0, flameo - 0.18) * 0.7 * (0.5 + 0.5 * Math.sin(t * 58) * Math.sin(t * 23)), 0.012);
    this.crujido -= dt * (0.6 + Math.abs(barco.vEscora) * 0.12 + v);
    if (this.crujido < 0) { this.crujido = 3 + Math.random() * 8; this.crujir(); }
  }

  #nota(tipo, puntos, dur, gan, filtro, pan = 0, cuando = 0) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime + cuando, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = tipo;
    puntos.forEach(([k, f], i) => (i ? o.frequency.linearRampToValueAtTime(f, t + k * dur) : o.frequency.setValueAtTime(f, t)));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gan, t + dur * 0.18); g.gain.linearRampToValueAtTime(gan * 0.7, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    p.pan.value = pan;
    let u = o;
    if (filtro) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filtro[0]; f.Q.value = filtro[1]; u = o.connect(f); }
    u.connect(g).connect(p).connect(this.salida);
    o.start(t); o.stop(t + dur + 0.05);
  }
  crujir() {
    const f = 11 + Math.random() * 9;
    this.#nota('sawtooth', [[0, f], [0.5, f * 1.7], [1, f * 0.8]], 0.5 + Math.random() * 0.6, 0.45, [380 + Math.random() * 320, 9], Math.random() - 0.5);
  }
  gaviota() {
    const pan = Math.random() * 1.4 - 0.7, n = 2 + Math.floor(Math.random() * 3), b = 0.9 + Math.random() * 0.25;
    for (let i = 0; i < n; i++) this.#nota('sawtooth', [[0, 820 * b], [0.25, 1480 * b], [0.6, 1250 * b], [1, 760 * b]], 0.26 + (i ? 0 : 0.14), 0.055, [1700, 1.6], pan, i * 0.36 + (i ? 0.12 : 0));
  }
  delfin() {
    for (let i = 0; i < 5; i++) { const f = 2600 + Math.random() * 1800; this.#nota('sine', [[0, f], [0.4, f * 1.7], [1, f * 1.1]], 0.13, 0.05, null, Math.random() - 0.5, i * 0.16 + Math.random() * 0.06); }
  }
  golpe() { this.#nota('sine', [[0, 95], [1, 38]], 0.45, 0.6, null); this.crujir(); }
  vela() { this.#nota('triangle', [[0, 130], [1, 62]], 0.22, 0.16, [220, 1]); }

  ponVolumen(v) { this.volumen = v; this.#aplicar(); }
  alternar() { this.mudo = !this.mudo; this.#aplicar(); return this.mudo; }
  #aplicar() { if (this.ctx) this.salida.gain.setTargetAtTime(this.mudo ? 0 : this.volumen, this.ctx.currentTime, 0.08); }
}
