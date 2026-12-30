"""Lee catalogo.toml, lo traduce y completa las piezas de la barra con las carpetas que haya."""
import re
import sys
import tomllib
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PIEZAS = REPO / "theme/plantillas/piezas"
PROPIAS = Path.home() / ".local/share/dogos/piezas"  # los iconos que añade cada persona (propios.py); fuera del repositorio
sys.path.insert(0, str(REPO / "lib"))
from idioma import tr  # noqa: E402


def en_bruto():
    with open(REPO / "ajustes/catalogo.toml", "rb") as f:
        catalogo = tomllib.load(f)
    for ajuste in catalogo.values():
        # Con las opciones escritas, el menú y los programas no distinguen un tipo de otro
        if ajuste.get("tipo") == "interruptor":
            ajuste["opciones"] = {"si": "Sí", "no": "No"}
        elif ajuste.get("tipo") == "numero":
            desde, hasta, paso = ajuste["rango"]
            unidad = f" {ajuste['unidad']}" if "unidad" in ajuste else ""
            ajuste["opciones"] = {str(n): f"{n}{unidad}" for n in range(desde, hasta + 1, paso)}
    return catalogo


def frases():
    """Lo que hay que traducir, para dogos-idioma. "5 min", "6 px" o "125 %" se escriben igual en todas partes."""
    for ajuste in en_bruto().values():
        opciones = ajuste.get("opciones", {}).values() if ajuste.get("traducir", True) else ()
        yield from (t for t in (ajuste["grupo"], ajuste["titulo"], ajuste.get("ayuda"), *opciones) if t and not re.fullmatch(r"-?\d+( (min|s|px|pt|%))?", t))


def propias(clave):
    return sorted(c.name for c in (PROPIAS / clave).iterdir() if c.is_dir()) if (PROPIAS / clave).is_dir() else []


def carpeta(clave, opcion):
    """Dónde están los dibujos de una opción: con DogOS o entre los propios."""
    return (PROPIAS if opcion in propias(clave) else PIEZAS) / clave / opcion


def leer():
    """Devuelve {clave: ajuste}. En las piezas mandan las carpetas; el catálogo solo les pone nombre."""
    catalogo = en_bruto()
    for clave, ajuste in catalogo.items():
        if "pieza" in ajuste:
            nombres, carpetas = ajuste["opciones"], sorted(c.name for c in (PIEZAS / clave).iterdir() if c.is_dir())
            orden = [n for n in nombres if n in carpetas] + [c for c in carpetas if c not in nombres] + propias(clave)
            ajuste["opciones"] = {n: nombres.get(n, n.removeprefix("mio-").replace("-", " ").capitalize()) for n in orden}
            ajuste["muestra"] = str(Path.home() / f".local/state/dogos/muestras/{clave}/{{}}.svg")  # las colorea dogos-tema
        ajuste |= {"grupo": tr(ajuste["grupo"]), "titulo": tr(ajuste["titulo"])}
        if "ayuda" in ajuste:
            ajuste["ayuda"] = tr(ajuste["ayuda"])
        if "opciones" in ajuste and ajuste.pop("traducir", True):
            ajuste["opciones"] = {o: tr(t) for o, t in ajuste["opciones"].items()}
    return catalogo
