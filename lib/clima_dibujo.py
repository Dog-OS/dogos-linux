"""El dibujo del panel del clima: recibe los datos de Open-Meteo y devuelve un SVG. No abre ventanas ni usa la red.

Todo cae en celdas de 4 píxeles, que en una pantalla a 1,25 son 5 exactos. La letra de píxeles (Jersey 10) solo sale
limpia en múltiplos de 14,93: aquí, 29,87 para la ciudad y 74,67 para la temperatura. Las palabras, en Noto Sans.
"""
import html
import math
import re
from datetime import datetime
from pathlib import Path

ESTADO = Path.home() / ".local/state/dogos"
C = 4                      # una celda
ANCHO, ALTO, ALTO_VACIO = 432, 328, 160     # el contenido; el borde y el margen los pone la ventana
COLUMNAS = ANCHO // C      # 108 celdas para 24 horas
BOTONES = 124              # hueco de "Hoy" y "Mañana": de 124 a 152
CIMA, FILAS = 156, 28      # el gráfico: dónde empieza y cuántas celdas mide de alto
ALTA, BAJA = 8, 20         # entre qué filas se mueve la línea; arriba y abajo caben los rótulos

# Códigos de la Organización Meteorológica Mundial: hasta cuál, dibujo de día, de noche y texto
CIELOS = ((0, "sol", "luna", "Despejado"), (2, "sol-nube", "luna-nube", "Algo nuboso"), (3, "nube", "nube", "Nublado"),
          (48, "niebla", "niebla", "Niebla"), (57, "lluvia", "lluvia", "Llovizna"), (67, "lluvia", "lluvia", "Lluvia"),
          (77, "nieve", "nieve", "Nieve"), (82, "lluvia", "lluvia", "Chubascos"), (86, "nieve", "nieve", "Nevadas"),
          (999, "tormenta", "tormenta", "Tormenta"))


def cielo(momento):
    """El dibujo y el texto del cielo: ("sol-nube", "Algo nuboso")."""
    _, dia, noche, texto = next(c for c in CIELOS if momento["weather_code"] <= c[0])
    return dia if momento["is_day"] else noche, texto


def redondo(n):
    return math.floor(n + 0.5)  # 12,5 es 13; el round() de Python daría 12


def grados(n):
    return f"{redondo(n)}°".replace("-", "−")


def colores():
    """Los de la estación, del archivo que comparten la barra y los paneles."""
    return dict(re.findall(r"@define-color (\w+)\s+(#\w+)", (ESTADO / "colores.css").read_text()))


def mezcla(a, b, cuanto):
    pares = ((int(a[i:i + 2], 16), int(b[i:i + 2], 16)) for i in (1, 3, 5))  # rojo, verde y azul
    return "#" + "".join(f"{redondo(x + (y - x) * cuanto):02x}" for x, y in pares)


def texto(x, y, contenido, color, letra=18, peso=500, lado="start", familia="Noto Sans"):
    return (f'<text x="{x}" y="{y}" fill="{color}" font-family="&quot;{familia}&quot;" font-size="{letra}" font-weight="{peso}" '
            f'text-anchor="{lado}">{contenido}</text>')


def con_valor(x, y, nombre, valor, p, lado="start", letra=18, color="apagado"):
    """Una etiqueta y su dato, que es lo que tiene que saltar a la vista."""
    return texto(x, y, f'{nombre} <tspan fill="{p["texto"]}" font-weight="600">{valor}</tspan>', p[color], letra, lado=lado)


def icono(nombre, x, y):
    """Un dibujo de la barra, ampliado a 4 píxeles por celda. El archivo guarda 5 celdas en 16 píxeles: 3,2 por celda."""
    piezas = []
    for color, trazos in re.findall(r'<path fill="(#\w+)" d="([^"]+)"', (ESTADO / f"barra/{nombre}.svg").read_text()):
        for trazo in re.findall(r"M(\d+) (\d+)h(\d+)v(\d+)", trazos):
            a, b, w, h = map(int, trazo)
            x0, y0, x1, y1 = (redondo(v / 3.2) * C for v in (a, b, a + w, b + h))
            piezas.append(f'<rect fill="{color}" x="{x + x0}" y="{y + y0}" width="{x1 - x0}" height="{y1 - y0}"/>')
    return "".join(piezas)


def hoja(alto, partes):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{ANCHO}" height="{alto}" viewBox="0 0 {ANCHO} {alto}">'
            f'<g shape-rendering="crispEdges">{"".join(partes)}</g></svg>')


def grafico(datos, dia, hora, p):
    """La temperatura del día como una loma: clara donde hay sol, y con lo que ya pasó apagado. "hora" es None si no es hoy."""
    temperaturas = datos["hourly"]["temperature_2m"][dia * 24:dia * 24 + 25]  # la 25.ª, medianoche, solo cierra la línea
    alta, baja = max(temperaturas[:24]), min(temperaturas[:24])
    rango = max(alta - baja, 10)  # un día sin cambios tiene que verse plano

    def celda(columna, fila, ancho, alto, color):
        return f'<rect x="{columna * C}" y="{CIMA + fila * C}" width="{ancho * C}" height="{alto * C}" fill="{color}"/>'

    def fila_en(columna):
        h = (columna + 0.5) / COLUMNAS * 24
        i = min(int(h), len(temperaturas) - 2)
        grado = temperaturas[i] + (temperaturas[i + 1] - temperaturas[i]) * (h - i)
        return redondo((ALTA + BAJA) / 2 - (grado - (alta + baja) / 2) / rango * (BAJA - ALTA))

    filas = [fila_en(c) for c in range(COLUMNAS)]
    filas[0], filas[-1] = filas[1], filas[-2]  # sin muescas de una celda en las puntas

    # Dónde hay sol. Si no sale, las dos horas son iguales; si no se pone, hay 24 entre ellas
    medianoche = datetime.fromisoformat(datos["daily"]["time"][dia])
    sale, se_pone = ((datetime.fromisoformat(datos["daily"][c][dia]) - medianoche).total_seconds() / 3600 for c in ("sunrise", "sunset"))
    desde, hasta = (min(COLUMNAS, max(0, redondo(h / 24 * COLUMNAS))) for h in (sale, se_pone))
    actual = None if hora is None else min(COLUMNAS - 2, max(1, int(hora / 24 * COLUMNAS)))

    dibujo = []
    for c, fila in enumerate(filas):
        dibujo.append(celda(c, fila, 1, FILAS - fila, p["superficie"] if desde <= c < hasta else mezcla(p["fondo"], p["superficie"], 0.45)))
        # La línea mide una celda; si salta más de una fila, se estira hasta la vecina
        antes = filas[c - 1] if c else fila
        arriba, abajo = (min(fila, antes + 1), fila) if fila > antes else (fila, max(fila, antes - 1))
        dibujo.append(celda(c, arriba, 1, abajo - arriba + 1, p["apagado"] if actual and c < actual else p["texto"]))
    if actual:  # ahora: un cuadrado del color de la temperatura grande, con un hueco alrededor y un mástil de puntos
        fila = filas[actual]
        dibujo += [celda(actual, f, 1, 1, p["acento"]) for f in range(fila + 3, FILAS, 2)]
        dibujo += [celda(actual - 2, fila - 1, 5, 3, p["fondo"]), celda(actual - 1, fila - 2, 3, 5, p["fondo"]), celda(actual - 1, fila - 1, 3, 3, p["acento"])]

    def rotulo(nombre, valor, encima):
        """La máxima, encima de la línea; la mínima, debajo. Nunca la pisan, ni la mínima pisa el mástil."""
        columna = min(COLUMNAS - 1, redondo(temperaturas.index(valor) / 24 * COLUMNAS))
        x = min(ANCHO - 52, max(52, columna * C))
        if not encima and actual and abs(x - actual * C) < 56:
            mastil = actual * C
            x = mastil + 58 if mastil < 106 or (x >= mastil and mastil + 106 <= ANCHO) else mastil - 54
        cerca = filas[max(0, x // C - 12):x // C + 12]  # las que quedan bajo el texto
        y = CIMA + ((min(cerca) - 3) * C + 2 if encima else (max(cerca) + 5) * C + 2)
        return con_valor(x, y, nombre, grados(valor), p, "middle", 16, "texto")

    dibujo += [rotulo("Máxima", alta, True), rotulo("Mínima", baja, False)]
    for n, lado in enumerate(("start", "middle", "middle", "middle", "end")):
        dibujo.append(texto(n * ANCHO // 4, 288, f"{n * 6:02}:00", p["apagado"], 16, lado=lado))
    if 0 < se_pone - sale < 24:
        dibujo += [con_valor(0, 320, "Amanecer", datos["daily"]["sunrise"][dia][-5:], p),
                   con_valor(ANCHO, 320, "Atardecer", datos["daily"]["sunset"][dia][-5:], p, "end")]
    else:
        dibujo.append(texto(0, 320, "El sol no se pone en todo el día" if se_pone > sale else "El sol no sale en todo el día", p["texto"]))
    return "".join(dibujo)


def panel(datos, momento, hora, ciudad, nota="", alerta=False, hoy=0, dia=0):
    """datos: la respuesta de Open-Meteo. momento: el tiempo de ahora. hora: la de la ciudad, de 0 a 24.
    hoy y dia: qué día de los guardados es hoy, y cuál se enseña en el gráfico."""
    p = colores()
    dibujo_cielo, nombre_cielo = cielo(momento)
    caben = int((ANCHO - len(nota) * 8.6 - 16 * bool(nota)) / 11.2)  # una letra de Jersey a 29,87 mide 11,2
    if len(ciudad) > caben:
        ciudad = ciudad[:caben - 1].rstrip() + "…"
    grande = grados(momento["temperature_2m"])
    x = 76 + sum({"1": 16, "−": 24}.get(letra, 28) for letra in grande) + 16  # lo que ocupa cada cifra a 74,67
    partes = [
        texto(0, 24, html.escape(ciudad), p["texto"], 29.87, 400, familia="Jersey 10"),
        texto(ANCHO, 24, nota, p["alerta" if alerta else "apagado"], 16, lado="end"),
        icono(f"cielo-{dibujo_cielo}", 0, 40),
        texto(76, 88, grande, p["acento"], 74.67, 400, familia="Jersey 10"),
        texto(x, 57, f"Ahora, {nombre_cielo.lower()}", p["texto"], peso=600),
        texto(x, 82, "Sensación", p["apagado"]), texto(x + 100, 82, grados(momento["apparent_temperature"]), p["texto"], peso=600),
        texto(x, 107, "Humedad", p["apagado"]), texto(x + 100, 107, f"{momento['relative_humidity_2m']}%", p["texto"], peso=600),
        grafico(datos, dia, hora if dia == hoy else None, p),
    ]
    return hoja(ALTO, partes)


def vacio(mensaje, consejo):
    """Lo que se ve sin datos: el perro dormido y qué hacer."""
    p, centro = colores(), ANCHO // 2
    return hoja(ALTO_VACIO, [icono("impar-duerme", centro - 40, 12), texto(centro, 108, mensaje, p["texto"], peso=600, lado="middle"),
                             texto(centro, 136, consejo, p["apagado"], lado="middle")])
