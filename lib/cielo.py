"""Qué hay en el cielo ahora: amanecer, día, atardecer o noche, y la fase de la luna. Todo se calcula aquí, sin internet.

Uso: python3 lib/cielo.py     enseña las horas de hoy
"""
import json
import math
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ELECCION = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local/state") / "dogos/clima.json"
UBICACION = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "dogos/ubicacion.json"
ZONAS = Path("/usr/share/zoneinfo")
MINUTOS = timedelta(minutes=1)
# Cada franja, en minutos desde que sale o se pone el sol
AMANECER, ATARDECER = (-30, 60), (-60, 30)
FASES = ("nueva", "creciente", "llena", "menguante")
UNA_NUEVA, MES_LUNAR = 947182440, 29.530588853 * 86400  # la luna nueva del 6-1-2000, 18:14 UTC


def leer(ruta):
    try:
        return json.loads(ruta.read_text())
    except (OSError, ValueError):
        return {}


def donde():
    """(latitud, longitud) de la ciudad del clima. Solo lee lo que dogos-weather ya sabe: aquí no se pregunta a nadie."""
    eleccion, vista = leer(ELECCION), leer(UBICACION)
    sitio = {"ciudad": eleccion.get("ciudad"), "internet": vista.get("internet", {}).get("sitio")}.get(eleccion.get("modo"))
    if sitio:
        return sitio["lat"], sitio["lon"]
    zona = str(Path("/etc/localtime").resolve()).removeprefix(f"{ZONAS}/")
    try:
        filas = [f.split("\t") for f in (ZONAS / "zone.tab").read_text().splitlines() if not f.startswith("#")]
    except OSError:
        return None
    # Las coordenadas van como ±GGMM±GGGMM, a veces con segundos
    for junto in [f[1] for f in filas if f[2] == zona]:
        a, lat, b, lon = re.fullmatch(r"([+-])(\d+)([+-])(\d+)", junto).groups()
        return tuple((int(n[:c]) + int(n[c:c + 2]) / 60) * (-1 if s == "-" else 1) for s, n, c in ((a, lat, 2), (b, lon, 3)))
    return None  # por ejemplo UTC, que no es de ningún sitio


def sol(dia, sitio):
    """(sale, se pone) ese día, con uno o dos minutos de error. Donde ese día no sale o no se pone: "noche" o "dia"."""
    if not sitio:
        return dia.replace(hour=7, minute=0), dia.replace(hour=19, minute=0)
    lat, lon = math.radians(sitio[0]), sitio[1]
    doce = dia.replace(hour=12, minute=0, second=0, microsecond=0)
    g = 2 * math.pi / 365 * (doce.timetuple().tm_yday - 1)  # por dónde va la Tierra en su vuelta al Sol
    # Las dos fórmulas son de la NOAA: cuánto se adelanta el mediodía, en minutos, y la inclinación del sol
    adelanto = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g) - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    inclina = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g) + 0.000907 * math.sin(2 * g)
               - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
    # 90,833 grados: el borde del sol en el horizonte, contando lo que el aire dobla la luz
    giro = (math.cos(math.radians(90.833)) - math.sin(lat) * math.sin(inclina)) / (math.cos(lat) * math.cos(inclina))
    if abs(giro) > 1:
        return "noche" if giro > 1 else "dia"
    medio = doce.astimezone(timezone.utc).replace(hour=0) + (720 - 4 * lon - adelanto) * MINUTOS
    if abs(medio - doce) > timedelta(hours=12):  # al otro lado del mundo, el día UTC es otro
        medio += timedelta(days=1 if medio < doce else -1)
    media = 4 * math.degrees(math.acos(giro)) * MINUTOS
    return tuple((medio + s * media).astimezone(doce.tzinfo) for s in (-1, 1))


def tramos(ahora=None):
    """[(hora en que empieza, momento)] del día, en orden. Vacío donde el sol no sale o no se pone."""
    ahora = ahora or datetime.now().astimezone()
    horas = sol(ahora, donde())
    if isinstance(horas, str):
        return []
    sale, pone = horas
    return [(sale + AMANECER[0] * MINUTOS, "amanecer"), (sale + AMANECER[1] * MINUTOS, "dia"),
            (pone + ATARDECER[0] * MINUTOS, "atardecer"), (pone + ATARDECER[1] * MINUTOS, "noche")]


def momento(ahora=None):
    ahora = ahora or datetime.now().astimezone()
    hoy = tramos(ahora)
    if not hoy:
        return sol(ahora, donde())
    # En días muy cortos el atardecer empieza antes de acabar el amanecer: manda el último que ha empezado
    return next((cual for hora, cual in reversed(hoy) if ahora >= hora), "noche")


# Hay dos juegos de colores para la barra y las ventanas: así no cambian cuatro veces al día
def tono(cual):
    return "dia" if cual in ("amanecer", "dia") else "noche"


def dibujo(cual):
    """El nombre del momento en los paisajes: la noche lleva su luna. La llena es "noche", a secas."""
    return cual if cual != "noche" or fase() == "llena" else f"noche_{fase()}"


def fase(cuando=None):
    """La fase más cercana. Cada una dura una semana larga, centrada en su día."""
    edad = ((cuando or time.time()) - UNA_NUEVA) / MES_LUNAR
    return FASES[round(edad * 4) % 4]


if __name__ == "__main__":
    for hora, cual in tramos():
        print(f"{hora:%H:%M}  {cual}")
    print(f"ahora  {momento()}, luna {fase()}")
