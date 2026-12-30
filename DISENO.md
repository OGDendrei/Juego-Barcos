# Viento y Madera — Documento de diseño

Juego 3D de navegación a vela para el navegador. Se juega sin instalar nada,
desde una página de GitHub Pages.

## 1. La idea en una frase

Llevar un barco de madera por un mar de dibujos animados, leyendo el viento
para llegar antes y disfrutar del viaje.

## 2. Pilares

1. **El viento manda.** Mirar de dónde sopla y elegir el rumbo es el juego.
2. **Peso, pero cómodo.** El barco tarda en acelerar, frenar y girar, y aun así
   siempre obedece. Nunca se queda atascado sin solución.
3. **Mar de cuento.** Colores vivos, sombras a dos o tres tonos y espuma blanca
   de bordes nítidos.
4. **Todo original.** Barco, islas, emblema, nombres y sonidos son propios.
   Los sonidos se generan por código: no hay archivos de terceros, salvo la
   librería gráfica Three.js (licencia MIT).

## 3. Fase 1 — Navegar (esta fase)

### Barco
Dos palos con velas cuadras, un foque (triángulo de proa) y una cangreja
(vela de popa). Hay 5 niveles de vela:

| Nivel | Nombre | Velas abiertas |
|---|---|---|
| 0 | Recogidas | ninguna |
| 1 | Poca vela | foque y cangreja |
| 2 | Media vela | + las dos velas altas |
| 3 | Casi todo | + la vela baja de proa |
| 4 | Todo el trapo | + la vela baja mayor |

### Cómo se calcula la velocidad
`velocidad objetivo = máxima × viento × rumbo × velas abiertas × orientación`

| El viento llega… | Nombre | Rendimiento aproximado |
|---|---|---|
| de frente (0–30°) | proa al viento | casi nada |
| 45° | ceñida | la mitad |
| 90° | de través | muy bueno |
| 120° | de aleta | el mejor |
| 180° | en popa | bueno |

El barco se acerca poco a poco a esa velocidad: eso da la sensación de peso.
El timón gira más con velocidad, pero parado conserva un giro mínimo para poder
salir siempre de una mala posición.

### Viento
Dirección y fuerza (7 a 22 nudos) eligen un destino nuevo cada cierto tiempo y
se mueven hacia él despacio, con rachas suaves. El oleaje sigue al viento.

### Mar
Suma de 6 olas. La misma fórmula se usa para dibujar y para hacer flotar el
barco, así que lo que se ve coincide con lo que se siente. Cerca de las islas el
agua se aclara y las olas bajan.

### Controles
| Control | Acción |
|---|---|
| W / S | abrir / cerrar velas un nivel |
| A / D | timón a babor (izquierda) / estribor (derecha) |
| Arrastrar con el ratón | girar la cámara |
| Rueda | acercar / alejar |
| C | cámara detrás del barco |
| R | velas automáticas / manuales |
| Q / E | girar las velas (en manual) |
| M | silenciar |
| H | mostrar / ocultar la ayuda |
| Esc | pausa y opciones |

### Islas
- **Isla Candil**: verde, con un faro que se enciende de noche.
- **Los Colmillos**: agujas de roca.
- **Atolón Media Luna**: arena, palmeras y una laguna.

### Ambiente
Día y noche, nubes, estrellas, gaviotas, delfines cuando se navega rápido, y
sonido de mar, viento, madera y velas.

### Calidad gráfica
| | Baja | Media | Alta |
|---|---|---|---|
| Resolución | reducida | normal | máxima |
| Sombras | no | sí | sí, más finas |
| Mar | sencillo | detallado | muy detallado |
| Nubes y vegetación | pocas | normales | muchas |

### La fase 1 está terminada cuando…
- arranca sin errores en las tres calidades;
- de cara al viento el barco casi no avanza y de través corre;
- se puede ir de una isla a otra sin atascarse;
- se entiende de dónde viene el viento sin leer instrucciones.

## 4. Fases futuras

**Fase 2 — Tormentas.** Lluvia, rayos, olas grandes, cielo oscuro y rachas que
obligan a recoger velas. Avisos en el horizonte para esquivarlas.

**Fase 3 — Puertos.** Atracar, hablar con habitantes, comerciar, reparar,
mapa y guardado de partida.

**Fase 4 — Cañones.** Baterías por banda, puntería, munición, daños en casco y
velas. La lentitud del giro pasa a ser táctica.

**Fase 5 — Más barcos.** Balandra rápida, bergantín equilibrado y galeón
pesado; barcos mercantes y enemigos con inteligencia propia, y pequeñas flotas.

**Ideas sueltas.** Controles táctiles para móvil, mando, tripulación visible,
tesoros y ballenas.

## 5. Organización del código

No hace falta compilar nada: los archivos se publican tal cual.

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `css/estilo.css` | la página y su aspecto |
| `js/ajustes.js` | **todos los números de manejo, viento, mar y calidad** |
| `js/main.js` | une todas las piezas y mueve el juego |
| `js/fisica.js` | movimiento del barco (sin gráficos, se puede probar aparte) |
| `js/viento.js`, `js/olas.js`, `js/terreno.js` | viento, oleaje y forma de las islas |
| `js/barco.js`, `js/velas.js` | modelo del barco y velas |
| `js/mar.js`, `js/espuma.js` | dibujo del agua, estela y salpicaduras |
| `js/cielo.js`, `js/islas.js`, `js/fauna.js`, `js/rayas.js` | cielo, islas, animales y rayas de viento |
| `js/mundo.js` | reúne todo lo que se dibuja y lo rehace al cambiar la calidad |
| `js/camara.js`, `js/controles.js`, `js/interfaz.js`, `js/sonido.js` | cámara, teclas, pantalla y audio |
| `js/dibujo.js`, `js/util.js` | materiales de dibujo animado y utilidades |
| `vendor/three/` | la librería Three.js, incluida para no depender de otras webs |
| `pruebas/` | comprobaciones automáticas |

Cada fase nueva debería llegar como archivos nuevos (`tormentas.js`,
`puertos.js`, `canones.js`…) conectados desde `main.js`. `fisica.js` admite
varios barcos: cada uno es un objeto independiente.
