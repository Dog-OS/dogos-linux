"""Lo que pone cada persona: iconos de la barra y las carpetas de las capturas. Lo llama dogos-ajustes.

Los iconos llegan en PNG y salen en SVG, celda a celda, como los de theme/barra/dibujar.js. Medidas: theme/barra/MEDIDAS.md.
"""
import json
import os
import re
import shutil
from pathlib import Path

import catalogo
from idioma import tr

CAPTURAS = Path.home() / ".local/state/dogos/capturas.json"
# De qué juego salen los huecos y el CSS. Los de fábrica llevan el número dentro del dibujo, y uno ajeno lo taparía
MODELO = {"sonido": "altavoz", "bateria": "pila"}
ANCHAS = ("wifi", "sonido", "bateria")  # 20x15 celdas; los demás, 15x15


class Mal(Exception):
    pass


def celdas(ruta, ancho, alto):
    """El PNG en celdas de color "#rrggbb", o None donde es transparente."""
    import gi
    gi.require_version("GdkPixbuf", "2.0")
    from gi.repository import GdkPixbuf, GLib
    try:
        foto = GdkPixbuf.Pixbuf.new_from_file(str(ruta)).add_alpha(False, 0, 0, 0)
    except GLib.Error as error:
        raise Mal(tr("No puedo leer {archivo}: tiene que ser un PNG").format(archivo=ruta.name)) from error
    w, h = foto.get_width(), foto.get_height()
    veces = w // ancho
    if not veces or (w, h) != (ancho * veces, alto * veces):
        raise Mal(tr("{archivo} mide {w}x{h}. Tiene que medir {ancho}x{alto}, o eso mismo multiplicado: {doble}").format(
            archivo=ruta.name, w=w, h=h, ancho=ancho, alto=alto, doble=f"{ancho * 10}x{alto * 10}"))
    datos, fila = foto.get_pixels(), foto.get_rowstride()

    def punto(x, y):  # el centro de la celda
        i = (y * veces + veces // 2) * fila + (x * veces + veces // 2) * 4
        return "#" + datos[i:i + 3].hex() if datos[i + 3] > 127 else None
    hechas = [[punto(x, y) for x in range(ancho)] for y in range(alto)]
    if not any(any(f) for f in hechas):
        raise Mal(tr("{archivo} está vacío").format(archivo=ruta.name))
    return hechas


def apagada(color):
    """El mismo tono, en gris y más oscuro: para «sin red», «en silencio» o «en pausa»."""
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    return "#" + f"{round((0.3 * r + 0.59 * g + 0.11 * b) * 0.6):02x}" * 3


def en_svg(dibujo, medida):
    """Con 3,2 píxeles por celda, que en una pantalla a 1,25 son dos exactos."""
    trazos = {}
    for y, fila in enumerate(dibujo):
        x = 0
        while x < len(fila):
            n = 1
            while x + n < len(fila) and fila[x + n] == fila[x]:
                n += 1
            if fila[x]:
                a, b, c, d = (round(3.2 * v) for v in (x, y, x + n, y + 1))
                trazos[fila[x]] = trazos.get(fila[x], "") + f"M{a} {b}h{c - a}v{d - b}h-{c - a}z"
            x += n
    lineas = "\n".join(f'<path fill="{c}" d="{d}"/>' for c, d in trazos.items())
    return f'<svg xmlns="http://www.w3.org/2000/svg" {medida} shape-rendering="crispEdges">\n{lineas}\n</svg>\n'


def anadir(pieza, ruta):
    """De una imagen, un juego igual para todos los estados. De una carpeta, cada estado con su archivo. Devuelve su nombre."""
    ajuste, ruta = catalogo.en_bruto().get(pieza, {}), Path(ruta)
    if "pieza" not in ajuste or not ruta.exists():
        raise Mal(tr("No encuentro {archivo}").format(archivo=ruta.name))
    modelo = catalogo.PIEZAS / pieza / MODELO.get(pieza, ajuste["inicial"])
    medida = (20 if pieza in ANCHAS else 15, 15)
    dibujos = {f.stem: celdas(f, *medida) for f in sorted(ruta.glob("*.png"))} if ruta.is_dir() else {}
    estados = {f.stem: f for f in sorted(modelo.glob("*.svg")) if not f.stem.startswith("vivo-")}
    if ruta.is_dir() and not dibujos.keys() & estados.keys():
        raise Mal(tr("En esa carpeta no hay ningún PNG con los nombres que hacen falta. Por ejemplo: {nombre}").format(nombre=ajuste["pieza"] + ".png"))
    if ruta.is_file() and pieza == "clima":
        raise Mal(tr("El clima necesita una carpeta, con un dibujo para cada cielo"))
    base = celdas(ruta, *medida) if ruta.is_file() else dibujos.get(ajuste["pieza"]) if pieza != "clima" else None
    nombre = "mio-" + (re.sub(r"[^a-z0-9]+", "-", ruta.stem.lower()).strip("-")[:24] or "icono")
    destino, nuevo = catalogo.PROPIAS / pieza / nombre, catalogo.PROPIAS / pieza / f".{nombre}.{os.getpid()}"
    nuevo.mkdir(parents=True)  # se prepara aparte: si algo falla, no queda un icono a medias
    try:
        for estado, suyo in estados.items():
            hueco = re.search(r'width="\d+" height="\d+"', suyo.read_text())[0]
            if estado in dibujos:
                texto = en_svg(dibujos[estado], hueco)
            elif base:
                quieto = re.search("-no$|callada|pausa", estado)
                texto = en_svg([[apagada(c) if c and quieto else c for c in f] for f in base], hueco)
            else:
                texto = suyo.read_text()
            (nuevo / suyo.name).write_text(texto)
        for otro in modelo.iterdir():  # sin su .css, el sonido y la batería no dejarían arrancar la barra
            if otro.suffix in (".css", ".jsonc"):
                shutil.copyfile(otro, nuevo / otro.name)
        if destino.exists():
            shutil.rmtree(destino)
        nuevo.rename(destino)
    finally:
        shutil.rmtree(nuevo, ignore_errors=True)
    return nombre


def quitar(pieza, nombre):
    if nombre not in catalogo.propias(pieza):  # solo se borra lo que se añadió desde aquí
        raise Mal(tr("No encuentro {archivo}").format(archivo=nombre))
    shutil.rmtree(catalogo.PROPIAS / pieza / nombre)


def carpetas():
    """{"imagenes": ruta, "videos": ruta}, solo las que se han elegido y siguen existiendo."""
    try:
        dicho = json.loads(CAPTURAS.read_text())
        return {k: Path(v) for k, v in dicho.items() if Path(v).is_dir()}
    except (OSError, ValueError, AttributeError, TypeError):
        return {}


def elegir_carpeta(cual, ruta):
    if cual not in ("imagenes", "videos") or not Path(ruta).is_dir() or not os.access(ruta, os.W_OK):
        raise Mal(tr("Ahí no puedo guardar: {archivo}").format(archivo=ruta))
    nuevas = {k: str(v) for k, v in carpetas().items()} | {cual: str(Path(ruta).resolve())}
    CAPTURAS.write_text(json.dumps(nuevas, ensure_ascii=False, indent=2) + "\n")
