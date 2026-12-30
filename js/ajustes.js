// =====================================================================
//  AJUSTES DEL JUEGO
//  Aquí están juntos todos los números que cambian cómo se siente el juego.
//  Cambia un número, guarda y recarga la página. No hace falta tocar nada más.
// =====================================================================

export const AJUSTES = {

  // ---------------- MANEJO DEL BARCO ----------------
  barco: {
    velocidadMaxima: 14,        // nudos, con todo a favor. Más = barco más rápido
    escalaVelocidad: 1.9,       // cuánto se nota en pantalla cada nudo (no cambia el marcador)
    segundosAcelerar: 8,        // más = le cuesta más ganar velocidad (más peso)
    segundosFrenar: 11,         // más = se desliza más tiempo al recoger velas

    giroMaximo: 13,             // grados por segundo con el timón a tope
    giroParado: 0.30,           // parte del giro que conserva casi parado (0 a 1)
    nudosGiroPleno: 6,          // a partir de esta velocidad gira del todo
    segundosGiro: 1.3,          // más = tarda más en empezar y en dejar de girar
    frenoAlGirar: 0.10,         // velocidad que pierde al virar con fuerza

    segundosTimon: 0.9,         // lo que tarda el timón en ir del centro a tope
    timonVuelveSolo: true,      // true = al soltar A/D el timón se centra
    segundosTimonCentro: 0.7,   // lo que tarda en centrarse

    segundosDeriva: 1.6,        // más = derrapa más de lado en los giros
    abatimiento: 0.05,          // cuánto lo empuja el viento de lado

    // Rendimiento según de dónde llega el viento:
    // [grados desde la proa, rendimiento de 0 a 1]
    curvaRumbo: [
      [0, 0.02], [25, 0.05], [35, 0.20], [45, 0.50], [60, 0.76],
      [90, 0.95], [120, 1.00], [150, 0.92], [180, 0.82],
    ],
  },

  // ---------------- VELAS ----------------
  velas: {
    nombres: ['Recogidas', 'Poca vela', 'Media vela', 'Casi todo', 'Todo el trapo'],
    empuje: [0, 0.34, 0.62, 0.83, 1.0],   // fuerza de cada nivel
    segundosDesplegar: 2.6,     // lo que tarda una vela en abrirse o cerrarse
    giroMaximo: 62,             // grados que pueden girar las vergas a cada lado
    velocidadGiro: 26,          // grados por segundo al orientarse
    castigoMalOrientadas: 1.35, // más = más penalización si las orientas mal en manual
  },

  // ---------------- VIENTO ----------------
  viento: {
    minimo: 7,                  // nudos
    maximo: 22,
    inicial: 14,
    direccionInicial: 150,      // grados: de dónde viene (0 norte, 90 este, 180 sur)
    segundosEntreCambios: [45, 95],  // cada cuánto elige un nuevo destino
    cambioMaximo: 70,           // grados que puede rolar en cada cambio
    gradosPorSegundo: 0.9,      // lo rápido que gira hacia el nuevo destino
    nudosPorSegundo: 0.16,
    rachas: 0.08,               // tamaño de las rachas (0 = sin rachas)
    nudosPleno: 17,             // viento con el que el barco llega a su máxima
  },

  // ---------------- MAR ----------------
  mar: {
    alturaOlas: 1.0,            // 0 = plato, 2 = mar muy movida
    velocidadOlas: 0.85,
    // [longitud en metros, altura en metros, desvío respecto al viento en grados]
    olas: [
      [68, 0.72, -14], [47, 0.52, 22], [33, 0.36, -38],
      [22, 0.22, 9], [14.5, 0.12, 48], [9.5, 0.06, -27],
    ],
  },

  // ---------------- BALANCEO ----------------
  balanceo: {
    escoraMaxima: 13,           // grados que se tumba con el viento de lado
    escoraEnGiro: 4,            // grados que se inclina al virar
    seguirOlas: 0.85,           // cuánto copia la pendiente de las olas (0 a 1)
    muelleAltura: 5.5, frenoAltura: 3.0,   // cómo sube y baja
    muelleGiro: 4.2, frenoGiro: 2.4,       // cómo cabecea y se inclina
  },

  // ---------------- CÁMARA ----------------
  camara: {
    distancia: 42, distanciaMinima: 14, distanciaMaxima: 130,
    altura: 13,                 // grados sobre el horizonte
    sensibilidad: 0.28,         // grados por píxel de ratón
    invertirVertical: false,
    sigueAlBarco: true,         // true = la cámara gira con el barco
    suavidad: 5,                // más = responde más rápido
  },

  // ---------------- DÍA Y NOCHE ----------------
  dia: {
    minutosPorDia: 12,          // lo que dura un día completo
    horaInicial: 9.2,
  },

  // ---------------- ANIMALES ----------------
  fauna: {
    delfinesDesde: 7.5,         // nudos a partir de los que aparecen
    delfinesHasta: 5.5,         // nudos por debajo de los que se van
    segundosParaVenir: 6,
  },

  // ---------------- SONIDO ----------------
  sonido: { volumen: 0.7 },

  // ---------------- CALIDAD GRÁFICA ----------------
  calidad: {
    baja: {
      resolucion: 0.8, suavizado: false, sombras: 0, contornos: false,
      mallaMar: 110, detalleMar: 0, texturaEstela: 256, espuma: 260, gotas: 40,
      nubes: 13, vegetacion: 0.45, gaviotas: 5, delfines: 2, estrellas: 500, rayasViento: 5,
    },
    media: {
      resolucion: 1.25, suavizado: true, sombras: 1024, contornos: true,
      mallaMar: 190, detalleMar: 1, texturaEstela: 512, espuma: 560, gotas: 110,
      nubes: 26, vegetacion: 0.8, gaviotas: 9, delfines: 3, estrellas: 1100, rayasViento: 9,
    },
    alta: {
      resolucion: 2, suavizado: true, sombras: 2048, contornos: true,
      mallaMar: 300, detalleMar: 2, texturaEstela: 1024, espuma: 900, gotas: 220,
      nubes: 40, vegetacion: 1, gaviotas: 13, delfines: 4, estrellas: 2000, rayasViento: 13,
    },
  },
};
