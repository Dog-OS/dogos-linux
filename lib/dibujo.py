"""Piezas para dibujar los paneles en SVG con la letra, los colores y los iconos del escritorio.

Todo cae en celdas de 4 píxeles, que en una pantalla a 1,25 son 5 exactos.
"""
import math
import re
from pathlib import Path

ESTADO = Path.home() / ".local/state/dogos"
C = 4  # una celda


def redondo(n):
    return math.floor(n + 0.5)  # 12,5 es 13; el round() de Python daría 12


def grados(n):
    return f"{redondo(n)}°".replace("-", "−")


def estilo():
    """Los colores de la estación, y la letra y su tamaño en la barra: de colores.css, que comparten la barra y los paneles."""
    css = (ESTADO / "colores.css").read_text()
    letra, tamano = re.search(r'font-family: "([^"]+)".*?font-size: (\d+)px', css).groups()
    return dict(re.findall(r"@define-color (\w+)\s+(#\w+)", css)) | {"letra": letra, "tamano": int(tamano)}


def mezcla(a, b, cuanto):
    pares = ((int(a[i:i + 2], 16), int(b[i:i + 2], 16)) for i in (1, 3, 5))  # rojo, verde y azul
    return "#" + "".join(f"{redondo(x + (y - x) * cuanto):02x}" for x, y in pares)


class Lapiz:
    """Escribe con la letra elegida. Los tamaños son para Noto Sans; las letras anchas bajan un píxel, como en la barra."""

    def __init__(self, **mas):
        self.p = estilo() | mas  # los colores; "mas" son los propios de un panel

    def texto(self, x, y, contenido, color="texto", letra=18, peso=500, lado="start"):
        return (f'<text x="{x}" y="{y}" fill="{self.p[color]}" font-family="&quot;{self.p["letra"]}&quot;" font-size="{letra + self.p["tamano"] - 16}" '
                f'font-weight="{peso}" text-anchor="{lado}">{contenido}</text>')

    def pixeles(self, x, y, contenido, color="texto", veces=2):
        """Con la letra de píxeles, que es dibujo y no cambia. Solo sale limpia en múltiplos de 14,93."""
        return (f'<text x="{x}" y="{y}" fill="{self.p[color]}" font-family="&quot;Jersey 10&quot;" font-size="{14.9333 * veces:.2f}">{contenido}</text>')

    def con_valor(self, x, y, nombre, valor, lado="start", letra=18, color="apagado"):
        """Una etiqueta y su dato, que es lo que tiene que saltar a la vista."""
        return self.texto(x, y, f'{nombre} <tspan fill="{self.p["texto"]}" font-weight="700">{valor}</tspan>', color, letra, lado=lado)


def rect(x, y, ancho, alto, color):
    return f'<rect x="{x:g}" y="{y:g}" width="{ancho:g}" height="{alto:g}" fill="{color}"/>'


def icono(nombre, x, y, celda=C):
    """Un dibujo de la barra. Celdas nítidas en una pantalla a 1,25: de 1.6 (como en la barra), 2.4 o 4 píxeles."""
    piezas = []
    for color, trazos in re.findall(r'<path fill="(#\w+)" d="([^"]+)"', (ESTADO / f"barra/{nombre}.svg").read_text()):
        for trazo in re.findall(r"M(\d+) (\d+)h(\d+)v(\d+)", trazos):
            a, b, w, h = map(int, trazo)  # 3,2 píxeles por celda, y los perros van media celda más abajo
            x0, y0, x1, y1 = (redondo(v / 1.6) // 2 * celda for v in (a, b, a + w, b + h))
            piezas.append(rect(x + x0, y + y0, x1 - x0, y1 - y0, color))
    return "".join(piezas)


def hoja(ancho, alto, partes):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{ancho}" height="{alto}" viewBox="0 0 {ancho} {alto}">'
            f'<g shape-rendering="crispEdges">{"".join(partes)}</g></svg>')
