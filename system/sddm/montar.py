#!/usr/bin/env python3
"""Monta el tema de SDDM en una carpeta, listo para copiar a /usr/share/sddm/themes/dogos.

Los paisajes, los ojos, los colores, las letras y las traducciones ya están en el repo: aquí solo se reúnen.
Uso: python3 system/sddm/montar.py CARPETA     (no necesita sudo)
"""
import gettext
import io
import json
import re
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ANCHO, ALTO = 192, 108  # celdas de cada paisaje


def ojos(conf):
    """Los rectángulos que abren los ojos: [columna, fila, ancho, alto, color], desde arriba a la izquierda."""
    salida = []
    for bloque in conf.read_text().split("input-field {")[1:]:
        w, h = re.search(r"size = ([\d.]+)%, ([\d.]+)%", bloque).groups()
        x, y = re.search(r"position = ([\d.]+)%, ([\d.]+)%", bloque).groups()
        w, h, x, y = (round(float(v) * t / 100) for v, t in ((w, ANCHO), (h, ALTO), (x, ANCHO), (y, ALTO)))
        salida.append([x, ALTO - y - h, w, h, "#" + re.search(r"inner_color = rgb\((\w{6})\)", bloque)[1]])
    return salida


def textos():
    """{idioma: {frase en español: traducción}}, con las frases que usa Main.qml. SDDM no lee la carpeta personal: van dentro del tema."""
    frases = re.findall(r'\btr\("([^"]+)"\)', (REPO / "system/sddm/dogos/Main.qml").read_text())
    salida = {"es": {}}
    for po in sorted((REPO / "idiomas").glob("*.po")):
        mo = subprocess.run(["msgfmt", "-o", "-", po], capture_output=True, check=True).stdout
        traducir = gettext.GNUTranslations(io.BytesIO(mo)).gettext
        salida[po.stem] = {f: traducir(f) for f in frases}
    return salida


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__.strip())
    destino = Path(sys.argv[1])
    shutil.copytree(REPO / "system/sddm/dogos", destino, dirs_exist_ok=True)
    (destino / "fondos").mkdir(exist_ok=True)
    escenas = sorted((REPO / "theme/bloqueo").glob("*.png"))
    for png in escenas:
        shutil.copy(png, destino / "fondos")
    for letra in ("Jersey10.ttf", "Jersey10-OFL.txt", "DogOSHuella.ttf"):
        shutil.copy(REPO / "home/fuentes/.local/share/fonts/dogos" / letra, destino)
    colores = {t.stem: {m: tomllib.loads(t.read_text())[m] for m in ("dia", "noche")} for t in (REPO / "theme/temas").glob("*.toml")}
    (destino / "datos.js").write_text(
        "// Lo escribe system/sddm/montar.py\n.pragma library\n"
        f"const colores = {json.dumps(colores)};\n"
        f"const ojos = {json.dumps({p.stem: ojos(p.with_suffix('.conf')) for p in escenas})};\n"
        f"const textos = {json.dumps(textos(), ensure_ascii=False)};\n")
    print(f"{destino}: {len(escenas)} paisajes")


main()
