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
Una frase entera cada vez, no trozos que se pegan: en otro idioma el orden cambia. Un comentario que empiece por
`# Al traducir:` justo encima llega al `.po`. Después, `dogos-idioma preparar` la añade a todos los idiomas, vacía.

## Añadir un idioma
Copia `en.po` con el código del idioma nuevo (`fr.po`), cambia `Language:` y `Plural-Forms:` de la cabecera, traduce, y
añádelo a `opciones` en `ajustes/catalogo.toml`. Las reglas del plural de cada idioma están en el manual de gettext.

## Piezas
| Archivo | Para qué |
|---|---|
| `lib/idioma.py` | sabe qué idioma toca y da `tr` y `trn` |
| `dogos-idioma` | cambia de idioma y prepara las traducciones |
| `~/.local/state/dogos/idioma` | el elegido. Si no existe, el del sistema |
| `~/.local/state/dogos/idiomas/` | los `.mo`: las traducciones en el formato que leen los programas. Se hacen solos |
