"""Capturar y grabar la pantalla: elegir la zona, hacer la foto o el vídeo, copiarlo y guardarlo. Sin ventanas propias."""
import json
import os
import re
import signal
import subprocess
import time
from pathlib import Path

from idioma import tr

ESTADO = Path.home() / ".local/state/dogos"
CACHE = Path.home() / ".cache/dogos/capturas"   # aquí nacen; lo que no se guarda se borra al día siguiente
CORRIENDO = Path(os.environ["XDG_RUNTIME_DIR"]) / "dogos-captura.json"  # la grabación en marcha
BARRA = Path(os.environ["XDG_RUNTIME_DIR"]) / "dogos-grabando"          # lo que enseña la barra; lo lee Waybar


def hypr(que):
    return json.loads(subprocess.run(["hyprctl", que, "-j"], capture_output=True, text=True, check=True).stdout)


def color(nombre):
    return re.search(rf"@define-color {nombre}\s+(#\w{{6}})", (ESTADO / "colores.css").read_text())[1]


def nueva(final):
    CACHE.mkdir(parents=True, exist_ok=True)
    for vieja in CACHE.iterdir():
        if time.time() - vieja.stat().st_mtime > 86400:
            vieja.unlink(missing_ok=True)
    return CACHE / f"{time.strftime('%Y-%m-%d %H.%M.%S')}.{final}"


def pantallas():
    """[(nombre, x, y, ancho, alto, escritorios a la vista, si tiene el foco)], en píxeles lógicos."""
    lista = []
    for m in hypr("monitors"):
        ancho, alto = (m["height"], m["width"]) if m["transform"] % 2 else (m["width"], m["height"])
        lista.append((m["name"], m["x"], m["y"], round(ancho / m["scale"]), round(alto / m["scale"]),
                      {m[c].get("id") for c in ("activeWorkspace", "specialWorkspace")}, m["focused"]))
    return lista


def elegir_zona():
    """Arrastrar un rectángulo, o un clic en una ventana o en el fondo. "x,y anchoxalto", o nada si se cancela con Esc."""
    todas = pantallas()
    vistos = set().union(*(p[5] for p in todas))
    cajas = [f"{x},{y} {w}x{h}" for _, x, y, w, h, *_ in todas]
    cajas += ["{},{} {}x{}".format(*v["at"], *v["size"]) for v in hypr("clients") if v["workspace"]["id"] in vistos and not v["hidden"]]
    orden = ["slurp", "-d", "-w", "2", "-b", color("fondo") + "99", "-c", color("acento") + "ff", "-B", "#00000000", "-F", "Noto Sans"]
    return subprocess.run(orden, input="\n".join(cajas), capture_output=True, text=True).stdout.strip()


def foto(zona=None):
    """La captura, ya copiada. Sin zona, la pantalla donde se está trabajando."""
    archivo = nueva("png")
    donde = ["-g", zona] if zona else ["-o", next(p[0] for p in pantallas() if p[6])]
    subprocess.run(["grim", *donde, str(archivo)], check=True)
    copiar(archivo)
    return archivo


def copiar(archivo):
    """Una imagen se copia tal cual; un vídeo o un GIF, como archivo: así lo pegan los chats y el gestor de archivos."""
    if archivo.suffix == ".png":
        tipo, datos = "image/png", archivo.read_bytes()
    else:
        tipo, datos = "text/uri-list", (archivo.as_uri() + "\r\n").encode()
    subprocess.run(["wl-copy", "--type", tipo], input=datos, check=False)


def carpeta(video):
    from gi.repository import GLib
    try:  # la elegida en Ajustes, si sigue ahí
        elegida = Path(json.loads((ESTADO / "capturas.json").read_text())["videos" if video else "imagenes"])
        if elegida.is_dir():
            return elegida
    except (OSError, ValueError, KeyError, TypeError):
        pass
    suya = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_VIDEOS if video else GLib.UserDirectory.DIRECTORY_PICTURES)
    # Sin carpetas de imágenes ni vídeos en el sistema, la de medios o la personal
    base = Path(suya) if suya and Path(suya) != Path.home() else next((c for c in (Path.home() / n for n in ("Media", "Pictures")) if c.is_dir()), Path.home())
    return base / tr("Capturas")


def guardar(archivo):
    """La deja en su carpeta. Devuelve dónde."""
    destino = carpeta(archivo.suffix == ".mp4") / f"{tr('Captura')} {archivo.name}"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(archivo.read_bytes())
    return destino


# ---- Grabar

def par(zona):
    """La zona, con medidas que en la pantalla sean píxeles enteros y pares: el vídeo no admite otras."""
    x, y, w, h = map(int, re.split("[, x]", zona))
    escala = next((m["scale"] for m in hypr("monitors") if m["x"] <= x < m["x"] + m["width"] / m["scale"] and m["y"] <= y < m["y"] + m["height"] / m["scale"]), 1)
    justo = lambda v: next((n for n in range(v, max(v - 40, 0), -1) if abs(n * escala / 2 - round(n * escala / 2)) < 0.001), v // 2 * 2)  # noqa: E731
    return x, y, justo(w), justo(h)


def empezar(zona, archivo):
    """Lanza wf-recorder con la gráfica, que casi no gasta procesador; si no puede, con el procesador."""
    comun = ["wf-recorder", "-y", "-g", "{},{} {}x{}".format(*zona), "-r", "30", "-f", str(archivo)]
    tarjeta = next(iter(sorted(Path("/dev/dri").glob("renderD*"))), None)
    formas = [["-c", "h264_vaapi", "-d", str(tarjeta), "-p", "qp=26", "-F", "scale_vaapi=format=nv12:out_range=limited:out_color_matrix=bt709"]] if tarjeta else []
    formas.append(["-c", "libx264", "-p", "preset=veryfast", "-p", "crf=26", "-F", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p"])
    for forma in formas:
        proceso = subprocess.Popen([*comun, *forma], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(0.6)
        if proceso.poll() is None:
            CORRIENDO.write_text(json.dumps({"pid": proceso.pid}))
            return proceso
    return None


def grabando():
    """El proceso que graba, o nada."""
    try:
        pid = json.loads(CORRIENDO.read_text())["pid"]
        return pid if Path(f"/proc/{pid}/comm").read_text().strip() == "wf-recorder" else None
    except (OSError, ValueError, KeyError):
        return None


def parar():
    if pid := grabando():
        os.kill(pid, signal.SIGINT)  # así cierra bien el archivo


def en_la_barra(segundos=None):
    if segundos is None:
        BARRA.unlink(missing_ok=True)
    else:
        BARRA.write_text(json.dumps({"text": f"{segundos // 60}:{segundos % 60:02}", "tooltip": tr("Grabando la pantalla. Un clic para parar")}, ensure_ascii=False))
    subprocess.run(["pkill", "-RTMIN+11", "-x", "waybar"], check=False)


def ligero(archivo):
    """El índice, al principio: así los chats enseñan el vídeo sin bajarlo entero. Y anota cómo van los colores."""
    nuevo = archivo.with_suffix(".tmp.mp4")
    if subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", archivo, "-c", "copy", "-bsf:v", "h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", "-movflags", "+faststart", nuevo], check=False).returncode == 0:
        nuevo.replace(archivo)
    nuevo.unlink(missing_ok=True)


def a_gif(video):
    """GIF ligero: 12 dibujos por segundo, 800 de ancho como mucho y una paleta propia."""
    gif = video.with_suffix(".gif")
    filtro = "fps=12,scale='min(800,iw)':-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle"
    bien = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-filter_complex", filtro, gif], check=False).returncode == 0
    return gif if bien else None


def peso(archivo):
    n = archivo.stat().st_size
    return f"{n / 1e6:.1f} MB".replace(".", ",") if n >= 1e6 else f"{max(1, round(n / 1e3))} KB"
