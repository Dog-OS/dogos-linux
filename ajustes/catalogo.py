"""Lee catalogo.toml y completa las piezas de la barra con las carpetas que haya."""
import tomllib
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PIEZAS = REPO / "theme/plantillas/piezas"


def leer():
    """Devuelve {clave: ajuste}. En las piezas mandan las carpetas; el catálogo solo les pone nombre."""
    with open(REPO / "ajustes/catalogo.toml", "rb") as f:
        catalogo = tomllib.load(f)
    for clave, ajuste in catalogo.items():
        if "pieza" in ajuste:
            nombres, carpetas = ajuste["opciones"], sorted(c.name for c in (PIEZAS / clave).iterdir() if c.is_dir())
            orden = [n for n in nombres if n in carpetas] + [c for c in carpetas if c not in nombres]
            ajuste["opciones"] = {n: nombres.get(n, n.capitalize()) for n in orden}
            ajuste["muestra"] = str(Path.home() / f".local/state/dogos/muestras/{clave}/{{}}.svg")  # las colorea dogos-tema
    return catalogo
