// Teclado y ratón. Usa la posición de las teclas, así que vale para cualquier idioma.
export class Controles {
  constructor(zona, acciones) {
    this.teclas = new Set();
    this.activo = false;
    this.punteros = new Map();
    const una = {
      KeyW: 'masVela', ArrowUp: 'masVela', KeyS: 'menosVela', ArrowDown: 'menosVela', KeyC: 'centrar', KeyR: 'modoVelas',
      KeyM: 'silencio', KeyH: 'ayuda',
    };
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape') { if (this.activo) { e.preventDefault(); acciones.pausa(); } return; }
      if (!this.activo || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      this.teclas.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat && una[e.code]) acciones[una[e.code]]();
    });
    addEventListener('keyup', e => this.teclas.delete(e.code));
    addEventListener('blur', () => this.teclas.clear());

    zona.addEventListener('contextmenu', e => e.preventDefault());
    zona.addEventListener('pointerdown', e => {
      this.punteros.set(e.pointerId, [e.clientX, e.clientY]);
      try { zona.setPointerCapture(e.pointerId); } catch { /* sin captura también funciona */ }
      zona.classList.add('arrastrando');
    });
    zona.addEventListener('pointermove', e => {
      const p = this.punteros.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      if (this.punteros.size === 2) {           // pellizco en pantallas táctiles
        const otro = [...this.punteros].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(p[0] - otro[0], p[1] - otro[1]), d1 = Math.hypot(e.clientX - otro[0], e.clientY - otro[1]);
        if (d1 > 5) acciones.zoom(d0 / d1);
      } else acciones.arrastrar(dx, dy);
      this.punteros.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const soltar = e => { this.punteros.delete(e.pointerId); if (!this.punteros.size) zona.classList.remove('arrastrando'); };
    zona.addEventListener('pointerup', soltar);
    zona.addEventListener('pointercancel', soltar);
    zona.addEventListener('wheel', e => {
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      acciones.zoom(Math.exp(Math.max(-120, Math.min(120, px)) * 0.0011));
    }, { passive: false });
  }
  #eje(menos, mas) { const p = l => l.some(k => this.teclas.has(k)); return this.activo ? (p(mas) ? 1 : 0) - (p(menos) ? 1 : 0) : 0; }
  leer() { return { timon: this.#eje(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), vergas: this.#eje(['KeyQ'], ['KeyE']) }; }
}
