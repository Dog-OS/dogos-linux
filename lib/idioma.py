"""En qué idioma habla DogOS. Los textos se escriben en español en el programa y se traducen al enseñarlos:

    from idioma import tr, trn
    tr("Pausar todo")
    tr("Ir a {programa}").format(programa=nombre)         # el hueco se rellena después: con f"..." no se traduciría
    trn("{n} cosa", "{n} cosas", n).format(n=n)           # el idioma elige: uno, varios

Las traducciones están en idiomas/<idioma>.po, y "dogos-idioma" las prepara. Lo que falte sale en español.
La función se llama tr y no _, como es costumbre, porque aquí _ es "lo que no hace falta" (for _ in ...).
"""
import gettext
import os
from pathlib import Path

PO = Path(__file__).resolve().parent.parent / "idiomas"
ESTADO = Path.home() / ".local/state/dogos"
ELEGIDO = ESTADO / "idioma"  # una palabra suelta, para que también lo lea un guion de Bash
HECHOS = ESTADO / "idiomas"  # los .mo: lo mismo que los .po, en el formato que se lee al momento


def disponibles():
    return ["es", *sorted(p.stem for p in PO.glob("*.po"))]


def elegido():
    """El elegido en Ajustes; si no se ha elegido, el del sistema; si no lo tenemos, español."""
    try:
        guardado = ELEGIDO.read_text().strip()
    except OSError:
        guardado = ""
    sistema = os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or ""
    return next((i for i in (guardado, sistema[:2]) if i in disponibles()), "es")


_textos = gettext.translation("dogos", HECHOS, [elegido()], fallback=True)
tr, trn = _textos.gettext, _textos.ngettext
