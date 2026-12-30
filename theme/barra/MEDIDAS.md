# Medidas de los dibujos

Para añadir un dibujo propio a DogOS sin que se vea borroso ni cortado.

## La regla
La pantalla está ampliada a 1,25 y cada **celda** del dibujo ocupa 2x2 píxeles de pantalla.
Por eso se dibuja en celdas, y el tamaño se cuenta así:

| Pieza | Dibuja en (celdas) | En pantalla (píxeles) | En la barra (tamaño lógico) |
|---|---|---|---|
| Wifi y sonido | **20x15** | 40x30 | 32x24 |
| Campana, clima, cable, menú, música | **15x15** | 30x30 | 24x24 |
| Batería | **20x15**, o 25x15 con señal al lado | 40x30, o 50x30 | 32x24, o 40x24 |
| Caseta | **20x20** | 40x40 | 32x32 |
| Caseta con perro | **25x20** | 50x40 | 40x32 |
| Aviso grande de volumen y brillo | **80x25** | 160x50 | 128x40 |
| Aviso grande del micrófono | **30x30** | 60x60 | 48x48 |
| Signos de los paneles (pausa, candado, ojo...) | **15x15** | 30x30 | 24x24 |
| Ajustes y apagar en botones de 64 | **25x25** | 50x50 | 40x40 |
| Los de música en el aviso | **15x15**, al doble | 60x60 | 48x48 |

## Si tienes una imagen más grande
Redúcela a las celdas de la tabla **antes** de usarla, sin suavizado («vecino más próximo»). Con ffmpeg, para el wifi:
```bash
ffmpeg -i mi-dibujo.png -vf scale=20:15:flags=neighbor wifi-3.png
```
Queda limpia si la imagen es un múltiplo exacto (200x150, 400x300...). Una foto reducida así no se entenderá: a
este tamaño hay que dibujar pensando en 20x15.

## Qué dibujos hacen falta
| Pieza | Archivos | Cuándo sale cada uno |
|---|---|---|
| Wifi | `wifi-1`, `wifi-2`, `wifi-3`, `wifi-no` | señal menor de 35 %, de 35 a 59 %, 60 % o más, sin red |
| Sonido | `volumen-0` a `volumen-10`, `volumen-no`, y `sonido.css` | 0 %, hasta 10, 20... y más de 90 %; en silencio. El `sonido.css` dice cuánto mide y dónde va el número, o lo esconde: **sin él la barra no arranca** |
| Batería | `bateria-0` a `bateria-9`, y cada uno con `-carga`; `bateria.css` y `bateria.jsonc` | hasta 8, 20, 30, 40... y 100 %; `-carga`, enchufada. El `.css` dice cuánto mide y dónde va el número; el `.jsonc`, si lleva «%». **Sin el `.css` la barra no arranca** |
| Campana | `campana`, `campana-avisos`, `campana-callada` | sin avisos, con avisos, no molestar |
| Clima | `cielo-` y `sol`, `luna`, `sol-nube`, `luna-nube`, `nube`, `niebla`, `lluvia`, `nieve`, `tormenta`, `amanecer`, `atardecer` | el tiempo que hace, y los dos soles del panel |
| Clima en movimiento | `vivo-` y los nueve cielos (sin los dos soles) | el icono grande del panel: los fotogramas en fila, de 15x15 cada uno, 6, 12 o 16. El primero, igual que el `cielo-` fijo. Un juego de iconos sin ellos se queda quieto |
| Menú, cable | `huella`, `cable` | siempre el mismo |
| Música | `musica`, `musica-pausa` | suena algo, todo en pausa |

## Consejos
- Fondo transparente. La barra siempre es oscura: el dibujo tiene que leerse sobre los ocho fondos de `theme/temas/`.
- Tres tonos por forma (luz, base y sombra), con la luz arriba a la izquierda.
- Todos los estados, del mismo ancho y en el mismo sitio, o el icono dará saltos.
- Míralo a tamaño real antes de darlo por bueno, no solo ampliado.

## Dónde van
Cada opción es una carpeta: `theme/plantillas/piezas/<pieza>/<nombre>/`. Con eso ya aparece en `SUPER+A`.
```bash
dogos-ajustes lista           # todas las piezas y sus opciones
dogos-ajustes sonido pico     # poner una
```
Los archivos son SVG y los escribe `node theme/barra/dibujar.js`, que coloca cada celda para que la pantalla la
enseñe nítida. Por ahora un PNG propio no se puede añadir directamente: lo hará la app «DogOS Ajustes».

## Iconos propios

Desde Ajustes > Barra y menú, o con `dogos-ajustes icono anadir PIEZA RUTA`:

- **Una imagen** PNG vale para todos los estados. En «sin red», «en silencio» o «en pausa» sale en gris.
- **Una carpeta** con un PNG por estado, con los nombres de arriba (`volumen-7.png`, `cielo-lluvia.png`...). Lo que falte se rellena.
- Mide las celdas de la tabla (20x15 o 15x15) o un múltiplo exacto, por ejemplo 200x150.

Se guardan en `~/.local/share/dogos/piezas/`, fuera del repositorio.
