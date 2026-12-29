# Añadir un idioma a DogOS: instrucciones para una IA

Léelas enteras antes de empezar. Valen también para una persona. Los ejemplos usan el francés, `fr`: cambia el código por
el del idioma pedido. La persona solo tiene que decirte: «Lee `idiomas/NUEVO_IDIOMA.md` y añade el francés».

## Reglas
- Trabaja desde la raíz del repositorio y en una rama aparte. Antes de empezar, `git status` debe estar limpio.
- **Traduce tú, frase a frase.** No uses servicios de traducción de internet ni dejes el inglés «por ahora».
- No toques los textos en español de los programas: son la clave con la que se busca cada traducción.
- **No ejecutes `sudo` ni pidas contraseñas.** Dale a la persona cada orden, explícale qué hace y pide la salida.
- `dogos-idioma fr` cambia el escritorio que está usando la persona. Pídele permiso antes y, al acabar, vuelve al que tenía
  (`dogos-idioma ver` lo dice).
- GRUB no se traduce: los nombres de su menú son imágenes.

## 1. Crear el archivo
```bash
dogos-idioma nuevo fr
```
El código es el de dos letras (ISO 639-1), sin país: `fr`, `pt`, `ja`. La variante (Portugal o Brasil) la deciden el idioma
generado en el sistema y el paquete de Firefox, en el paso 5. Pregunta cuál quiere si hay duda, porque también cambia el
vocabulario.

Crea `idiomas/fr.po` con todas las frases vacías. Mira su cabecera: `Plural-Forms` debe tener las reglas de ese idioma. Si
el programa avisa de que falta, escríbela; están en el manual de gettext, apartado «Plural forms».

## 2. Traducir `idiomas/fr.po`
Se rellena `msgstr`. No se cambian `msgid` ni las líneas que empiezan por `#`.

- **Ten `en.po` e `it.po` delante.** Son traducciones aprobadas: enseñan el tono, y qué se acortó.
- **Las líneas `#. Al traducir:`** explican lo que la frase sola no dice. Léelas siempre. `#:` dice en qué programa sale: si
  dudas del sentido, ábrelo.
- **Lo que va entre llaves se copia igual** (`{ciudad}`, `{power:.0f}`), aunque cambie de sitio. Lo rellena el programa.
- **Plurales:** tantos `msgstr[n]` como diga `nplurals`. En ruso son tres; en japonés, uno.
- `\n` es un salto de línea: van los mismos y en el mismo sitio.
- `%A %-d de %B` y `dddd d 'de' MMMM` son la misma fecha escrita para dos programas. Ordénalas como se haga en ese idioma y
  no traduzcas las letras. En la segunda, lo que se lee tal cual va entre comillas simples.
- **Usa la tipografía de ese idioma:** apóstrofo `’`, sus comillas y sus espacios (el francés pone uno fino, U+202F, ante `: ; ? ! %`).
- **Tono:** cercano, de tú donde el idioma lo permita, frases cortas y sin tecnicismos. Di qué hacer, no qué falló.
- **La misma palabra para lo mismo** en todo el archivo: red, contraseña, escritorio (el espacio con ventanas), aviso.
- Los nombres propios se quedan: DogOS, Toby, Charlotte, «Picó» (el equipo de sonido de las fiestas de Barranquilla).

### Lo que tiene que caber
Los paneles tienen un ancho fijo y hay una letra ancha (JetBrains Mono). Máximos, en letras, comprobados con ella:

| Dónde | Máximo |
|---|---|
| Campana: «{n} avisos» + «Borrar todos» + «No molestar» | 34 entre las tres, con un número de dos cifras |
| Avisos de volumen, brillo y micrófono | 15, contando «100%» |
| Música: «Todo en pausa», «Suenan {n} de {total}» | 18 |
| Cielo del clima: «Despejado», «Algo nuboso»... | 12 |
| Datos del equipo en la terminal (`sistema`, `núcleo`...) | 12 |
| Días de la semana en el clima | 9, y mejor 8 |
| Lo demás | sin tope: lo que ocupe la más larga entre español, inglés e italiano se sabe que cabe |

Si una palabra corriente no cabe («Hoy» es «Aujourd’hui»), no la fuerces: déjala bien escrita y apúntala para el paso 6.
En chino, japonés y coreano cada signo ocupa como dos letras.

## 3. Lo que no está en el `.po`
| Archivo | Qué se hace |
|---|---|
| `ajustes/catalogo.toml`, `[idioma]` | añadir `fr = "Français"` a `opciones`, con su nombre en su propio idioma |
| `home/dogos/.config/dogos/ciudades.fr.tsv` | copiar `ciudades.en.tsv` y traducir nombre y lugar. Los números no se tocan, y las columnas se separan con tabuladores |
| `home/bin/.local/bin/dogos-weather`, `PREFIJO` | es una expresión regular con lo que se quita del lugar: «Provincia de», «Province of». Añade cómo se dice en ese idioma, para que salga «Toronto, Jefferson» y no «Toronto, Comté de Jefferson» |

Prueba `PREFIJO` con sitios de varios países en ese idioma, y comprueba que no cambia ninguno en español, inglés ni italiano:
```bash
curl -s 'https://geocoding-api.open-meteo.com/v1/search?name=Toronto&count=3&language=fr' | jq -r '.results[] | [.name, .admin1, .admin2] | @tsv'
```
El buscador de ciudades (Open-Meteo) no conoce todos los idiomas. Pruébalo con una ciudad que cambie de nombre; si
responde en inglés, díselo a la persona y sigue:
```bash
curl -s 'https://geocoding-api.open-meteo.com/v1/get?id=3173435&language=fr'   # Milán; en francés, "Milan"
```

**Solo si la persona va a escribir con un teclado de ese idioma** (la lengua del escritorio y la del teclado son
independientes): añade su código a `home/hypr/.config/hypr/modulos/entrada.lua` y su nombre a `nombre()` en `dogos-teclado` y a `nombres` en
`system/sddm/dogos/Main.qml`.

## 4. Preparar y revisar
```bash
dogos-idioma preparar      # todas las líneas deben tener el mismo número, y ninguna decir «sin traducir»
dogos-idioma revisar fr    # lo que falta, en las frases y en el equipo
```
`revisar` no cambia nada. Cada `✗` lleva debajo cómo se arregla. Repite hasta que solo queden las cosas que instala la
persona. Las frases que salen como «más largas» no son un error: son las que hay que mirar en pantalla.

Después relee el archivo entero como si fueras alguien de ese país que usa el escritorio por primera vez, y corrige lo que
suene a traducción.

## 5. Lo que instala la persona
Las órdenes exactas las da `dogos-idioma revisar fr`. Son estas:

| Qué | Para qué | Orden |
|---|---|---|
| Idioma del sistema | fechas y los demás programas | `sudo sed -i 's/^#fr_FR.UTF-8/fr_FR.UTF-8/' /etc/locale.gen`<br>`sudo locale-gen` |
| Firefox | sus menús | `sudo pacman -S --needed firefox-i18n-fr` |
| Inicio de sesión | sus frases van dentro del tema | `sudo system/sddm/instalar.sh` |
| Letra, solo si faltan signos | que no salgan cuadros vacíos | `sudo pacman -S --needed noto-fonts-cjk` (chino, japonés, coreano) o `noto-fonts-extra` |

Con el equipo sin actualizar, primero `sudo pacman -Syu`; nunca `-Sy` solo. Apunta en `packages/base.txt` los paquetes nuevos
que se vayan a quedar. Los demás programas ya traen casi todos sus idiomas.

Luego, `dogos-idioma fr`, cerrar la sesión y volver a entrar.

## 6. Verlo en pantalla
Con permiso de la persona, y con la letra ancha puesta (`dogos-ajustes letra jetbrains`; después, la que tuviera), abre
cada cosa y busca textos cortados, que se montan o que siguen en español:

| Qué | Cómo |
|---|---|
| Música, wifi, clima, campana | clic en la barra; el clima, con clic derecho y en sus tres vistas |
| Ciudades y ajustes | clic en la nube; `SUPER+A` |
| Ventanas abiertas | `SUPER+Tab` |
| Volumen, brillo y micrófono | sus teclas |
| Textos emergentes | el ratón sobre cada icono de la barra |
| Terminal | `dogos` |
| Bloqueo | `SUPER+L`, y su contraseña para salir |

El inicio de sesión se puede ver sin salir:
```bash
python3 system/sddm/montar.py /tmp/tema-prueba
sed -i 's/^idioma=.*/idioma=fr/' /tmp/tema-prueba/theme.conf
sddm-greeter-qt6 --test-mode --theme /tmp/tema-prueba     # se cierra con SUPER+Q
```

## Límites
- **Árabe, hebreo y persa** se escriben de derecha a izquierda. Los paneles están pensados de izquierda a derecha y no se
  han probado así: avisa a la persona antes de empezar.
- La letra de píxeles solo dibuja números (hora, casetas y temperatura): no hay nada que añadir.
- La ayuda de las órdenes en la terminal está solo en español.

## Terminado cuando
1. `dogos-idioma revisar fr` dice «Todo listo», o solo falta lo que la persona ha decidido no instalar.
2. Has visto cada sitio del paso 6, o has dicho cuáles no pudiste ver.
3. `git status` enseña solo archivos de esta guía (los nuevos no salen en `git diff`). En los otros `.po` no ha cambiado ninguna traducción.
4. Has contado a la persona qué frases dudaste, para que las lea alguien que hable ese idioma.
