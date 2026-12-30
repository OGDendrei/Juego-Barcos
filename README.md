# Viento y Madera

Juego 3D de navegación a vela para el navegador. No hay que instalar nada.

## Controles

| Control | Qué hace |
|---|---|
| **W / S** | abrir / cerrar velas |
| **A / D** | timón a la izquierda / derecha |
| **Arrastrar con el ratón** | girar la cámara |
| **Rueda** | acercar o alejar |
| **C** | cámara detrás del barco |
| **R** | velas automáticas o manuales |
| **Q / E** | girar las velas en manual |
| **M** | silenciar |
| **H** | ayuda |
| **Esc** | pausa y opciones (calidad, volumen, hora del día…) |

La flecha de la brújula muestra de dónde viene el viento. Si la proa entra en la
zona roja, el barco casi no avanza: gira hacia un lado. Los puntos verdes son las islas.

## Publicarlo en GitHub Pages

1. En el repositorio: **Settings → Pages**.
2. En *Source* elige **Deploy from a branch**.
3. Elige la rama que tiene el juego y la carpeta **/ (root)**. Pulsa **Save**.
4. En uno o dos minutos aparece ahí mismo la dirección del juego.

Abrir `index.html` con doble clic no funciona: hay que entrar por la dirección web.

## Cambiar cómo se maneja

Todos los números están juntos y explicados en [`js/ajustes.js`](js/ajustes.js).
El diseño y las fases futuras están en [`DISENO.md`](DISENO.md).

## Comprobaciones (opcional)

`npm test` prueba el manejo. `npm run prueba-arranque` abre el juego en un navegador
sin ventana y lo maneja solo (necesita Playwright).

Three.js se incluye en `vendor/three` con su licencia MIT.
