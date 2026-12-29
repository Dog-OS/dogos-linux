"""De los datos de Hyprland a lo que se entiende: el nombre y el icono de cada programa, y cómo ir a su ventana."""
import json
import os
import re
import socket
from functools import lru_cache
from pathlib import Path

from gi.repository import Gio, GLib

from idioma import tr


def conectar(buzon):
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.settimeout(2)
    s.connect(str(Path(os.environ["XDG_RUNTIME_DIR"]) / "hypr" / os.environ["HYPRLAND_INSTANCE_SIGNATURE"] / buzon))
    return s


def hypr(orden):
    """Lo mismo que hyprctl, sin abrir otro programa: responde en un milisegundo."""
    with conectar(".socket.sock") as s:
        s.sendall(orden.encode())
        trozos = []
        while trozo := s.recv(65536):
            trozos.append(trozo)
    return b"".join(trozos).decode(errors="replace")


def datos(que):
    return json.loads(hypr(f"j/{que}"))


def ventanas():
    """Las abiertas, de la más reciente a la más antigua."""
    return sorted((v for v in datos("clients") if v["mapped"]), key=lambda v: v["focusHistoryID"])


def ir_a(direccion):
    if re.fullmatch(r"0x[0-9a-f]+", direccion):  # va dentro de código Lua: solo una dirección
        hypr(f'dispatch hl.dsp.focus({{ window = "address:{direccion}" }})')


def idioma():
    """El del teclado que se está usando: "italiano". Sale de los mismos datos que el icono de la barra (dogos-teclado)."""
    usado = Path(os.environ["XDG_RUNTIME_DIR"]) / "dogos-teclado"  # lo apunta modulos/entrada.lua
    usado = usado.read_text().strip() if usado.exists() else ""
    orden = (usado, "at-translated-set-2-keyboard")
    teclados = sorted(datos("devices")["keyboards"], key=lambda t: orden.index(t["name"]) if t["name"] in orden else 2 if t["main"] else 3)
    if not teclados:
        return ""
    cual = teclados[0]["layout"].split(",")[teclados[0]["active_layout_index"]]
    return {"it": tr("italiano"), "es": tr("español"), "latam": tr("español latino"), "us": tr("inglés"), "gb": tr("inglés británico"), "fr": tr("francés"), "de": tr("alemán"),
            "pt": tr("portugués"), "br": tr("portugués de Brasil")}.get(cual, cual)


@lru_cache
def por_clase():
    """Los programas que dicen con qué nombre abren sus ventanas."""
    return {a.get_startup_wm_class().lower(): a for a in Gio.AppInfo.get_all() if isinstance(a, Gio.DesktopAppInfo) and a.get_startup_wm_class()}


@lru_cache(maxsize=64)
def programa(clase):
    """(nombre, icono). "org.kde.dolphin" es "Dolphin"."""
    if clase.startswith("dogos-"):  # ventanas nuestras: se abren en la terminal
        return "DogOS", programa("foot")[1]
    app = None
    for nombre in (clase, clase.lower()):
        try:
            app = app or Gio.DesktopAppInfo.new(f"{nombre}.desktop")
        except TypeError:  # así dice GLib que no existe
            pass
    app = app or por_clase().get(clase.lower())
    if app:
        return app.get_name(), app.get_icon() or Gio.ThemedIcon.new("application-x-executable")
    return (clase.split(".")[-1] or tr("Ventana")).capitalize(), Gio.ThemedIcon.new_from_names([clase, clase.lower(), "application-x-executable"])


def titulo_limpio(titulo, nombre, clase):
    """Sin el nombre del programa al final, que ya se dice aparte: "Descargas — Dolphin" es "Descargas"."""
    suyos = "|".join(re.escape(n) for n in {nombre, clase.split(".")[-1]} if n)
    return re.sub(rf"\s+[—–-]\s+(?:[^—–-]*\s)?(?:{suyos})$", "", titulo.strip(), flags=re.IGNORECASE).strip() or nombre
