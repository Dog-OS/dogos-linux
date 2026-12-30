"""Lo que enseña la app «DogOS Ajustes», ya traducido y con cada valor: apartados.toml + catalogo.toml + el equipo."""
import re
import subprocess
import time
import tomllib
from pathlib import Path

import catalogo
from idioma import tr

REPO = catalogo.REPO
CONTENIDO = REPO / "ajustes/apartados.toml"


def en_bruto():
    with open(CONTENIDO, "rb") as f:
        return tomllib.load(f)


def frases():
    """Lo que hay que traducir, para dogos-idioma."""
    todo = en_bruto()
    for a in todo["apartado"]:
        yield from (a["tema"], a["titulo"], *filter(None, [a.get("busca")]), *(b["titulo"] for b in a["bloques"] if "titulo" in b))
    for a in (*todo["accion"].values(), *todo["orden"].values()):
        yield from (a[c] for c in ("titulo", "ayuda", "boton") if c in a)
        yield from a.get("opciones", {}).values()
    for tema, lista in todo["atajos"].items():
        yield from (tema, *(que for _, que in lista))


def textos():
    """Las palabras propias de la ventana. Lo que va entre llaves lo rellena la app."""
    return {
        "ventana": tr("Ajustes de DogOS"), "buscar": tr("Buscar"), "nada": tr("Nada con «{que}». Prueba con otra palabra"),
        "abrir": tr("Abrir"), "ver": tr("Ver"), "cambiar": tr("Cambiar"), "si": tr("Sí"), "no": tr("No"),
        "deshacer": tr("Deshacer"), "listo": tr("Todo se aplica al momento"), "hecho": tr("{ajuste}: {valor}"),
        "trabajando": tr("Un momento: {ajuste}. Si hay que dibujar el paisaje animado, tarda unos 20 segundos"),
        "fallo": tr("No se ha podido cambiar: {ajuste}. Sigue como estaba"), "motivo": tr("Ver el motivo"),
        "se_ve": tr("¿Se ve bien? Vuelve al de antes en {n} s"), "dejar": tr("Dejarlo así"), "volver": tr("Volver"),
        "seguro": tr("¿Volver a fábrica?"), "copiar": tr("Copiar la orden"), "copiada": tr("Copiada"),
        "pasos": tr("Pégala en la terminal con Ctrl+Shift+V, pulsa Intro y escribe tu contraseña"), "terminal": tr("Abrir la terminal"),
    }


def leido(ruta):
    try:
        return Path(ruta).read_text().strip()
    except OSError:
        return ""


def carga():
    """Los límites de carga de la batería, si el equipo los tiene."""
    for b in sorted(Path("/sys/class/power_supply").glob("BAT*")):
        hasta, desde = leido(b / "charge_control_end_threshold"), leido(b / "charge_control_start_threshold")
        if hasta:
            return {"titulo": tr("Se carga hasta el {hasta} %").format(hasta=hasta),
                    "ayuda": tr("No vuelve a cargar hasta bajar del {desde} %. Así dura más años").format(desde=desde) if desde else ""}
    return None


def acerca():
    sistema = dict(re.findall(r'^(\w+)="?([^"\n]*)"?$', leido("/etc/os-release"), re.M)).get("PRETTY_NAME", "Linux")
    hypr = re.search(r"Hyprland (\S+)", subprocess.run(["hyprctl", "version"], capture_output=True, text=True).stdout)
    version = subprocess.run(["git", "-C", str(REPO), "describe", "--tags", "--always"], capture_output=True, text=True).stdout.strip()
    memoria = re.search(r"MemTotal:\s+(\d+)", leido("/proc/meminfo"))
    return [[tr("Versión"), version or "DogOS Linux"], [tr("Sistema"), sistema + (f" · Hyprland {hypr[1]}" if hypr else "")],
            [tr("Equipo"), f"{leido('/sys/class/dmi/id/sys_vendor')} {leido('/sys/class/dmi/id/product_name')}".strip()
             + (f" · {round(int(memoria[1]) / 1048576)} GB" if memoria else "")],
            [tr("Los perros"), tr("Toby, schnauzer, y Charlotte")], [tr("Licencia"), tr("MIT. Los créditos, en assets/CREDITS.md")]]


def carpeta(cual):
    """~/Imágenes/Capturas: la misma cuenta que hace lib/captura.py, sin cargar GTK."""
    dicho = re.search(rf'^XDG_{cual}_DIR="([^"]+)"', leido(Path.home() / ".config/user-dirs.dirs"), re.M)
    suya = Path(dicho[1].replace("$HOME", str(Path.home()))) if dicho else Path.home()
    if suya == Path.home():
        suya = next((c for c in (Path.home() / n for n in ("Media", "Pictures")) if c.is_dir()), Path.home())
    return suya / tr("Capturas")


def todo(ajustes, muestra):
    """ajustes: los de dogos-ajustes, con su valor. muestra(ajuste, opcion) da la ruta de su dibujo."""
    bruto = en_bruto()

    def ajuste(clave):
        a = ajustes.get(clave)
        if a is None:
            return None
        campos = ("titulo", "ayuda", "tipo", "rango", "unidad", "valor", "texto", "elegir")
        opciones = [{"valor": o, "titulo": t, "muestra": muestra(a, o)} for o, t in a.get("opciones", {}).items()]
        return {"clave": clave, "clase": "ajuste", "opciones": opciones} | {c: a[c] for c in campos if c in a}

    def fila(clave):
        a = bruto["accion"].get(clave)
        if a is None:
            return ajuste(clave)
        ayuda = str(carpeta(a["carpeta"])).replace(str(Path.home()), "~") if "carpeta" in a else tr(a["ayuda"]) if "ayuda" in a else ""
        return {"clave": clave, "clase": "accion", "titulo": tr(a["titulo"]), "ayuda": ayuda, "icono": a.get("icono", ""),
                "teclas": a.get("teclas", "").split(), "boton": tr(a["boton"]) if "boton" in a else "", "confirmar": a.get("confirmar", False), "ver": "carpeta" in a}

    def orden(clave):
        o = bruto["orden"][clave]
        return {"ayuda": tr(o["ayuda"]), "opciones": [
            {"valor": v, "titulo": tr(t), "orden": f"sudo {REPO}/{o['orden'].format(v)}",
             "muestra": str(REPO / o["muestra"].format(por_fecha() if v == "auto" else v)) if "muestra" in o else None} for v, t in o["opciones"].items()]}

    apartados = []
    for a in bruto["apartado"]:
        bloques = []
        for b in a["bloques"]:
            hecho = {"titulo": tr(b["titulo"])} if "titulo" in b else {}
            if "filas" in b:
                hecho["filas"] = [f for f in map(fila, b["filas"]) if f]
                if "carpeta_videos" in b["filas"] and carpeta("VIDEOS") == carpeta("PICTURES"):
                    del hecho["filas"][1:]  # todo va al mismo sitio
                    hecho["filas"][0]["titulo"] = tr("Imágenes y vídeos")
            elif "muestras" in b:
                hecho["muestras"] = ajuste(b["muestras"])
                if not hecho["muestras"] or len(hecho["muestras"]["opciones"]) < 2:
                    continue  # con una sola opción no hay nada que elegir
                hecho.setdefault("titulo", hecho["muestras"]["titulo"])
            elif "orden" in b:
                hecho["orden"] = orden(b["orden"])
            else:
                hecho["vista"] = b["vista"]
                if b["vista"] == "carga":
                    hecho["datos"] = carga()
                    if not hecho["datos"]:
                        continue
            bloques.append(hecho)
        apartados.append({"clave": a["clave"], "tema": tr(a["tema"]), "titulo": tr(a["titulo"]), "icono": a["icono"],
                          "busca": tr(a["busca"]) if "busca" in a else "", "bloques": bloques})
    valores = {k: a["valor"] for k, a in ajustes.items()}
    momento = {"auto": "dia" if 7 <= time.localtime().tm_hour < 19 else "noche"}.get(valores["momento"], valores["momento"])
    perro = "" if valores["tema"] == "paisaje" else f"-{valores['tema']}"
    return {"textos": textos(), "paisaje": str(REPO / f"theme/fondos/{valores['estacion']}-{momento}{perro}.png"), "apartados": apartados, "acerca": acerca(),
            "ajustes": {k: ajuste(k) for k in ("barra", "letra")}, "valores": valores,
            "atajos": [[tr(t), [[teclas.split(), tr(que)] for teclas, que in lista]] for t, lista in bruto["atajos"].items()]}


def por_fecha():
    return ("invierno", "primavera", "verano", "otono")[time.localtime().tm_mon % 12 // 3]


def abrir(clave):
    """La orden de una acción, o None."""
    a = en_bruto()["accion"].get(clave)
    if a and "carpeta" in a:
        ruta = carpeta(a["carpeta"])
        return ["xdg-open", str(ruta if ruta.is_dir() else ruta.parent)]
    if clave == "terminal":
        return ["foot"]
    elegir = catalogo.leer().get(clave, {}).get("elegir")
    return a["orden"] if a else elegir.split() if isinstance(elegir, str) else elegir
