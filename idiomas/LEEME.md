# Idiomas de DogOS

Los programas están escritos en español. Aquí hay un archivo por cada idioma más, con cada frase y su traducción.
Lo que no esté traducido sale en español. Se elige en `SUPER+A` > Idioma, o con `dogos-idioma it`.

## Corregir una traducción
1. Abre `en.po` o `it.po` con cualquier editor. Cada frase se ve así:
   ```
   #: home/bin/.local/bin/dogos-musica
   msgid "Ir a {programa}"
   msgstr "Vai a {programa}"
   ```
   `#:` es el programa donde sale y `msgid`, la frase en español: **no se tocan**. Se corrige `msgstr`.
2. Lo que va entre llaves (`{programa}`) se deja igual, aunque puede cambiar de sitio: ahí irá el nombre.
3. Donde hay `msgstr[0]` y `msgstr[1]`, el primero es para uno y el segundo para varios.
4. Aplícalo:
   ```bash
   dogos-idioma preparar
   ```
   Si hay un error dice en qué línea, y se sigue usando la traducción de antes.
5. Vuelve a abrir el panel. La barra y las ventanas abiertas no se cierran nunca: para que lo tomen, elige otra vez tu
   idioma (`dogos-idioma it`).

Ojo con el largo: el texto tiene que caber donde cabía el español.

## Escribir una frase nueva en un programa
```python
from idioma import tr, trn
tr("Pausar todo")
tr("Ir a {programa}").format(programa=nombre)   # nunca tr(f"Ir a {nombre}"): esa frase no estaría en la lista
trn("{n} cosa", "{n} cosas", n).format(n=n)
```
En Bash y ZSH, `lib/idioma.sh` hace lo mismo con `frase`:
```bash
. "$(dirname "$(readlink -f "$0")")/../../../../lib/idioma.sh"
frase "En silencio"
frase "Brillo {nivel}%" nivel 40      # los huecos van detrás: nombre y valor
```
Los nombres del menú de Ajustes se escriben en `ajustes/catalogo.toml`, y los textos de la barra, del bloqueo y del
saludo de la terminal, en `lib/textos.py`: son programas ajenos, y `dogos-tema` les escribe el texto ya traducido.

Una frase entera cada vez, no trozos que se pegan: en otro idioma el orden cambia. Un comentario que empiece por
`# Al traducir:` justo encima llega al `.po`. Después, `dogos-idioma preparar` la añade a todos los idiomas, vacía.

## Añadir un idioma
Copia `en.po` con el código del idioma nuevo (`fr.po`), cambia `Language:` y `Plural-Forms:` de la cabecera, traduce, y
añádelo a `opciones` en `ajustes/catalogo.toml`. Las reglas del plural de cada idioma están en el manual de gettext.

Para el menú del clima, copia también `ciudades.en.tsv` (`home/dogos/.config/dogos/`) con las ciudades en ese idioma.

## Los días, los meses y los demás programas
Las fechas y los programas ajenos (Dolphin, Chromium...) usan los idiomas del sistema, y cada uno hay que generarlo una
vez. Si falta, se usa otro que sí esté:
```bash
sudo sed -i 's/^#it_IT.UTF-8/it_IT.UTF-8/' /etc/locale.gen   # quita el # de su línea
sudo locale-gen                                              # lo genera
dogos-idioma it                                              # la barra y el bloqueo lo toman
```
Los programas leen el idioma al empezar la sesión (`home/uwsm/.config/uwsm/env`): hay que cerrarla y volver a entrar.
Firefox necesita además su paquete, `firefox-i18n-it`; el idioma se lo pone `dogos-tema` en `user.js`.

## El inicio de sesión
Sus frases están en `system/sddm/dogos/Main.qml`, dentro de `tr()`. SDDM no puede leer la carpeta personal, así que las
traducciones se copian dentro del tema al instalarlo. Si cambias una:
```bash
dogos-idioma preparar
sudo system/sddm/instalar.sh
```
Las fechas las trae Qt en todos los idiomas. El menú de GRUB no se traduce: sus nombres son imágenes.

## Piezas
| Archivo | Para qué |
|---|---|
| `lib/idioma.py` | sabe qué idioma toca y da `tr` y `trn` |
| `lib/idioma.sh` | lo mismo para Bash y ZSH, con `frase` |
| `lib/textos.py` | los textos de la barra, el bloqueo, los avisos y el saludo |
| `dogos-idioma` | cambia de idioma y prepara las traducciones |
| `~/.local/state/dogos/idioma` | el elegido. Si no existe, el del sistema |
| `~/.local/state/dogos/idiomas/` | los `.mo`: las traducciones en el formato que leen los programas. Se hacen solos |
