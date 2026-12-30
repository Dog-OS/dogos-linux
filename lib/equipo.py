"""Ventanas, teclado, trackpad, avisos y terminales: lo elegido en Ajustes que no es color ni dibujo.

Lo cambia dogos-equipo y lo leen dogos-equipo, dogos-tema, dogos-iconos y dogos-toby. Hyprland lee equipo.lua.
Qué valores hay y cuál es el de fábrica lo dice ajustes/catalogo.toml.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "ajustes"))
import catalogo  # noqa: E402

ARCHIVO = Path.home() / ".local/state/dogos/equipo.json"


def mios():
    return {k: a for k, a in catalogo.leer().items() if a.get("poner", "").startswith("dogos-equipo ")}


def leer(ajustes=None):
    """{clave: valor}, siempre completo y siempre con valores que existen: lo que falte o esté mal, el de fábrica."""
    try:
        guardado = json.loads(ARCHIVO.read_text())
    except (OSError, ValueError):
        guardado = {}
    if not isinstance(guardado, dict):
        guardado = {}
    return {k: guardado[k] if guardado.get(k) in list(a["opciones"]) else a["inicial"] for k, a in (ajustes or mios()).items()}
