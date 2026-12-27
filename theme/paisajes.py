#!/usr/bin/env python3
"""Dibuja los paisajes de DogOs en pixel art, sin dependencias.

Uso: paisajes.py CARPETA [lago] [bosque] [nieve]

Cada escena mide 384x216 y se amplía x5 (1920x1080) sin suavizar.
Se pinta de atrás hacia delante; lo lejano es más claro y gris que lo cercano.
La semilla es fija: el mismo código da siempre la misma imagen.
"""
import math
import random
import struct
import sys
import zlib
from pathlib import Path

ANCHO, ALTO, ESCALA = 384, 216, 5
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))


def rgb(hexa):
    return tuple(int(hexa[i:i + 2], 16) for i in (1, 3, 5))


def mezcla(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Lienzo:
    def __init__(self):
        self.p = [[(0, 0, 0)] * ANCHO for _ in range(ALTO)]

    def punto(self, x, y, color):
        if 0 <= x < ANCHO and 0 <= y < ALTO:
            self.p[y][x] = color

    def linea(self, x0, x1, y, color):
        for x in range(x0, x1 + 1):
            self.punto(x, y, color)

    def caja(self, x0, y0, x1, y1, color):
        for y in range(y0, y1 + 1):
            self.linea(x0, x1, y, color)

    def tramar(self, x, y, color, fuerza):
        """Pinta el punto solo si la trama lo permite: así se funden dos colores."""
        if fuerza * 16 > BAYER[y % 4][x % 4]:
            self.punto(x, y, color)

    def dibujo(self, x, y, filas, colores):
        for j, fila in enumerate(filas):
            for i, letra in enumerate(fila):
                if letra in colores:
                    self.punto(x + i, y + j, colores[letra])

    def guardar(self, ruta):
        crudo = bytearray()
        for fila in self.p:
            linea = b"\0" + b"".join(bytes(c) * ESCALA for c in fila)
            crudo += linea * ESCALA

        def trozo(tipo, datos):
            return (struct.pack(">I", len(datos)) + tipo + datos
                    + struct.pack(">I", zlib.crc32(tipo + datos)))
        cabecera = struct.pack(">IIBBBBB", ANCHO * ESCALA, ALTO * ESCALA, 8, 2, 0, 0, 0)
        Path(ruta).write_bytes(b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", cabecera)
                               + trozo(b"IDAT", zlib.compress(bytes(crudo), 9)) + trozo(b"IEND", b""))


# ---------- piezas comunes ----------

def cielo(l, colores, hasta):
    """Bandas de color; solo se traman cerca de cada cambio, para que quede sereno."""
    paradas = [rgb(c) for c in colores]
    n = len(paradas) - 1
    for y in range(hasta):
        pos = y / hasta * n
        i = min(int(pos), n - 1)
        t = min(1, max(0, (pos - i - 0.5) * 2.2 + 0.5))
        for x in range(ANCHO):
            l.punto(x, y, paradas[i])
            l.tramar(x, y, paradas[i + 1], t)


def perfil(azar, base, alto, grano):
    """Altura de una cordillera en cada columna: ruido suave a varias escalas."""
    alturas = [0.0] * ANCHO
    paso, peso, total = grano, 1.0, 0.0
    while paso >= 3:
        nudos = [azar.random() for _ in range(ANCHO // paso + 3)]
        for x in range(ANCHO):
            i, f = divmod(x / paso, 1)
            i = int(i)
            alturas[x] += (nudos[i] * (1 - f) + nudos[i + 1] * f) * peso
        total += peso
        paso, peso = paso // 2, peso * 0.45
    return [round(base - a / total * alto) for a in alturas]


def montes(l, cumbre, hasta, luz, base, sombra=None, nieve=None, lado=-1):
    """Ilumina la ladera que mira a la luz: lado -1 es la izquierda y 1 la derecha."""
    for x in range(ANCHO):
        for y in range(cumbre[x], hasta):
            d = y - cumbre[x]
            a = cumbre[max(0, min(ANCHO - 1, x - 4 + d // 5))]
            b = cumbre[max(0, min(ANCHO - 1, x + 4 + d // 5))]
            if lado > 0:
                a, b = b, a
            color = luz if a > b + 1 else (sombra or base) if b > a + 1 else base
            if nieve and d < 9 + (x * 7 % 5) + (cumbre[x] % 4) - max(0, cumbre[x] - min(cumbre)) // 3:
                color = nieve[0] if color == luz else nieve[1]
            l.punto(x, y, color)


def pino(l, x, pie, alto, luz, base, sombra, nieve=None, lado=-1):
    pisos = max(3, alto // 7)
    azar = random.Random(x * 1000 + alto)
    # Cada piso guarda la nieve en un tramo distinto, para que no salgan rayas
    tramos = [(azar.uniform(-1.05, -.35), azar.uniform(-.1, .75)) for _ in range(pisos)]
    for i in range(alto):
        parte = i / alto * pisos
        piso, dentro = int(parte), parte % 1
        medio = int((0.35 + piso * 0.55 / pisos + dentro * 0.42) * alto * 0.27 * min(1, 0.25 + i / alto * 1.3))
        y = pie - alto + i
        for dx in range(-medio, medio + 1):
            hacia = dx * -lado  # negativo: el lado iluminado
            color = luz if hacia < -medio * 0.35 else sombra if hacia > medio * 0.35 else base
            desde, fin = tramos[piso]
            if nieve and dentro < .22 + (dx * 7 + piso * 5) % 5 * .08 and desde * medio <= hacia <= fin * medio:
                color = nieve[0] if hacia <= 0 else nieve[1]
            l.punto(x + dx, y, color)
    for y in range(pie, pie + max(1, alto // 12)):
        l.linea(x, x + (alto > 30), y, sombra)


PERRO = (  # schnauzer sentado, de perfil: hocico cuadrado con barba, y pecho recto
    "..........o......",
    ".........ooo.....",
    ".........oooo....",
    ".........oocooo..",
    ".........ooooobb.",
    ".........ooobbbb.",
    ".........orrbbbb.",
    "........oooo.bb..",
    ".......ooooo.....",
    "......oooooo.....",
    "....oooooooo.....",
    "...ooooooooo.....",
    "..oooooooooo.....",
    "..ooooooo.oo.....",
    "o.ooooooo.oo.....",
    "oooooooooooo.....",
    ".oooooooobbbb....",
)

CASETA = (
    "..........tt..........",
    ".........tttt.........",
    "........ttttTT........",
    ".......ttttTTTT.......",
    "......ttttTTTTTT......",
    ".....ttttwwwwTTTT.....",
    "....ttttwwwwwwTTTT....",
    "...ttttwwwwwwwwTTTT...",
    "..ttttwwwwwwwwwwTTTT..",
    ".ttttwwwwhhhhwwwWTTTT.",
    "tttt.wwwhhhhhhwwW.TTTT",
    ".....wwhhhhhhhhwW.....",
    ".....wwhhhhhhhhwW.....",
    ".....wwhhhhhhhhwW.....",
    ".....wwhhhhhhhhwW.....",
    ".....wwhhhhhhhhwW.....",
)


# ---------- escenas ----------

def lago():
    l, azar = Lienzo(), random.Random(7)
    agua = 122
    cielo(l, ["#22224a", "#33305f", "#51406f", "#7d527c", "#ad6a80", "#d98a7e", "#f2b087", "#f9cf9c"], agua)
    for _ in range(46):
        x, y = azar.randrange(ANCHO), azar.randrange(44)
        l.punto(x, y, rgb("#8f86b4" if azar.random() < .7 else "#e9d9e4"))
    sx, sy, r = 262, 82, 13
    for y in range(sy - r, sy + r + 1):
        for x in range(sx - r, sx + r + 1):
            if (x - sx) ** 2 + (y - sy) ** 2 <= r * r + 3:
                l.punto(x, y, rgb("#ffe9bd"))
    for x0, y, largo, c in ((40, 62, 84, "#94607f"), (58, 65, 46, "#c57a80"), (196, 74, 96, "#b87482"),
                            (216, 77, 60, "#eaa184"), (300, 54, 70, "#7a527f"), (318, 57, 40, "#a7677f"),
                            (96, 88, 74, "#eaa184"), (112, 90, 40, "#f7c494"), (286, 96, 60, "#f7c494")):
        l.linea(x0, x0 + largo, y, rgb(c))
        l.linea(x0 + largo // 6, x0 + largo * 3 // 4, y - 1, rgb(c))
        l.linea(x0 + largo // 3, x0 + largo // 2, y - 2, rgb(c))
    montes(l, perfil(azar, 117, 44, 90), agua, rgb("#b9788c"), rgb("#a56c88"), rgb("#946382"), lado=1)
    montes(l, perfil(azar, 123, 30, 60), agua, rgb("#7d5480"), rgb("#6d4b79"), rgb("#604471"), lado=1)
    orilla = [min(agua - 2, y) for y in perfil(azar, 124, 12, 40)]
    montes(l, orilla, agua, rgb("#443762"), rgb("#443762"))
    for x in range(-2, ANCHO, 3):
        if x < 150 or x > 296:
            pino(l, x + azar.randrange(3), agua - 1, azar.randrange(8, 19), rgb("#4b3c69"), rgb("#3f345d"), rgb("#362e54"), lado=1)

    # Agua: reflejo de la escena, más oscuro y con las líneas algo desplazadas
    hondo = rgb("#2a2850")
    for y in range(agua, ALTO):
        d = y - agua
        origen = max(0, agua - 1 - int(d * 1.15))
        ola = round(math.sin(d * 1.7) * (1 + d / 26))
        for x in range(ANCHO):
            visto = l.p[origen][min(ANCHO - 1, max(0, x + ola))]
            if visto == rgb("#ffe9bd"):  # el sol no se refleja entero: su luz son las líneas de abajo
                visto = rgb("#d98a7e")
            l.p[y][x] = mezcla(visto, hondo, round((0.22 + d / 190) * 10) / 10)
    for y in range(agua + 1, ALTO - 24, 2):  # camino de luz del sol
        d = y - agua
        medio = max(2, 12 - d // 9 + round(4 * math.sin(d * .9)))
        l.linea(sx - medio, sx + medio, y, mezcla(rgb("#ffdfae"), rgb("#c9808a"), min(1, d / 66)))
    for _ in range(70):
        y = azar.randrange(agua + 4, ALTO - 12)
        x, largo = azar.randrange(ANCHO), azar.randrange(4, 8 + (y - agua) // 5)
        l.linea(x, x + largo, y, mezcla(l.p[y][x], rgb("#d99a98"), .22))

    # Muelle con el perro mirando el sol
    tabla, canto, poste = rgb("#6b4a63"), rgb("#8f6472"), rgb("#2b2340")
    for x in (18, 52, 86, 116):
        l.caja(x, 173, x + 3, 190, poste)
        l.linea(x - 2, x + 6, 191, mezcla(hondo, rgb("#d99a98"), .3))
    l.caja(0, 167, 124, 168, canto)
    l.caja(0, 169, 124, 173, tabla)
    for x in range(8, 124, 11):
        l.caja(x, 167, x, 173, rgb("#4c3752"))
    l.linea(0, 124, 174, poste)
    for x in (52, 116):
        l.caja(x, 159, x + 3, 167, rgb("#4c3752"))
        l.linea(x, x + 3, 158, canto)
    l.dibujo(90, 150, PERRO, {"o": rgb("#2b2340"), "c": rgb("#b98a94"), "b": rgb("#b98a94"), "r": rgb("#f2a97e")})

    # Orilla cercana, con juncos
    cerca = perfil(azar, 218, 16, 70)
    for x in range(ANCHO):
        l.caja(x, max(194, cerca[x] + (4 if 180 < x < 290 else 0)), x, ALTO - 1, rgb("#1f1c38"))
    for _ in range(46):
        x = azar.choice((azar.randrange(132, 172), azar.randrange(300, ANCHO), azar.randrange(320, ANCHO)))
        alto = azar.randrange(8, 25)
        inclina = azar.choice((-1, 0, 1))
        for i in range(alto):
            l.punto(x + inclina * (i * i // 160), ALTO - 10 - i, rgb("#1f1c38"))
        if azar.random() < .4:
            l.caja(x + inclina * (alto * alto // 160), ALTO - 14 - alto, x + inclina * (alto * alto // 160) + 1, ALTO - 9 - alto, rgb("#4c3752"))
    return l


def niebla(l, azar, y0, color):
    """Jirones largos y planos, con solo el borde inferior tramado."""
    onda = perfil(azar, 0, 8, 90)
    for _ in range(7):
        x0, largo, y = azar.randrange(-60, ANCHO), azar.randrange(90, 210), y0 + azar.randrange(16)
        for x in range(x0, x0 + largo):
            if 0 <= x < ANCHO:
                borde = min(x - x0, x0 + largo - x)
                grueso = min(4, 1 + borde // 12)
                for k in range(grueso):
                    l.punto(x, y + onda[x] - k, color)
                l.tramar(x, y + onda[x] + 1, color, .5)


def bosque():
    l, azar = Lienzo(), random.Random(21)
    cielo(l, ["#8fa69b", "#a3b6a7", "#b9c5b1", "#ced2bb", "#dedcc4"], 130)
    l.caja(0, 130, ANCHO - 1, ALTO - 1, rgb("#c3ccb6"))
    for y in range(34, 67):  # sol velado
        for x in range(232, 265):
            q = (x - 248) ** 2 + (y - 50) ** 2
            if q <= 125:
                l.punto(x, y, rgb("#f1ead0"))
            elif q <= 235:
                l.tramar(x, y, rgb("#dedcc4"), .5)
    montes(l, perfil(azar, 104, 46, 110), 150, rgb("#a4b7a8"), rgb("#9db1a3"), rgb("#96ab9e"), lado=1)
    capas = ((118, 22, 34, 5, "#8ba397"), (134, 28, 46, 7, "#718d80"), (150, 38, 62, 10, "#56756a"), (170, 48, 82, 15, "#3d5a50"))
    for n, (suelo, menor, mayor, paso, tono) in enumerate(capas):
        base = rgb(tono)
        luz, sombra = mezcla(base, rgb("#dedcc4"), .13), mezcla(base, rgb("#18231f"), .13)
        tierra = perfil(azar, suelo + 6, 10, 70)
        for x in range(ANCHO):
            l.caja(x, tierra[x], x, ALTO - 1, base)
        for x in range(-4, ANCHO + 6, paso):
            px = x + azar.randrange(paso)
            claro = abs(px - 214) / 100  # un claro del bosque deja respirar el centro
            if n >= 2 and claro < (.42 if n == 2 else .82):
                continue
            pino(l, px, tierra[max(0, min(ANCHO - 1, px))] + 3, azar.randrange(menor, mayor), luz, base, sombra, lado=1)
        if n < 3:
            niebla(l, azar, suelo + 2, mezcla(rgb("#d3d8c3"), base, .35 + n * .15))

    # Claro: hierba, sendero, caseta y perro
    suelo = perfil(azar, 184, 9, 90)
    for x in range(ANCHO):
        l.caja(x, suelo[x], x, ALTO - 1, rgb("#33493f"))
        l.linea(x, x, suelo[x], rgb("#5d7a66"))
    for y in range(180, ALTO):
        d = y - 180
        centro = 226 + round(math.sin(d / 13) * 14) - d
        for x in range(centro - 4 - d // 3, centro + 5 + d // 2):
            if 0 <= x < ANCHO and y > suelo[x]:
                l.punto(x, y, rgb("#8b9078" if x < centro + d // 4 else "#767e69"))
    cx, cy = 236, 168
    l.dibujo(cx, cy, CASETA, {"t": rgb("#b98f62"), "T": rgb("#8a6a4c"), "w": rgb("#8f7a5c"), "W": rgb("#6b5c48"), "h": rgb("#1f2a25")})
    l.linea(cx + 3, cx + 20, cy + 16, rgb("#22332c"))
    l.dibujo(203, 168, PERRO, {"o": rgb("#3a4240"), "c": rgb("#d9d6c2"), "b": rgb("#d9d6c2"), "r": rgb("#c96f55")})
    l.linea(203, 216, 185, rgb("#22332c"))
    for _ in range(90):
        x, y = azar.randrange(ANCHO), azar.randrange(188, ALTO)
        if l.p[y][x] == rgb("#33493f"):
            l.caja(x, y - 1, x, y, rgb(azar.choice(("#3f594c", "#2b3e35"))))

    # Primer plano: dos pinos grandes a los lados enmarcan la escena
    for x, pie, alto in ((-6, 214, 168), (34, 222, 118), (386, 216, 182), (346, 224, 124)):
        pino(l, x, pie, alto, rgb("#263a32"), rgb("#1e2e28"), rgb("#18231f"), lado=1)
    borde = perfil(azar, 217, 10, 50)
    for x in range(ANCHO):
        l.caja(x, borde[x] + 2, x, ALTO - 1, rgb("#18231f"))
    return l


def nieve():
    l, azar = Lienzo(), random.Random(12)
    cielo(l, ["#121a33", "#17223f", "#1e2d50", "#283c63", "#365078", "#4b678d"], 140)
    for _ in range(120):
        x, y = azar.randrange(ANCHO), int(azar.random() ** 1.5 * 100)
        l.punto(x, y, rgb(azar.choice(("#51688f", "#51688f", "#8aa0c2", "#dbe6f5"))))
    lx, ly = 92, 46  # luna, con un halo tenue
    for y in range(ly - 24, ly + 25):
        for x in range(lx - 24, lx + 25):
            q = math.hypot(x - lx, y - ly)
            if q <= 11.3:
                l.punto(x, y, rgb("#cfdcec" if (x - lx) + (y - ly) > 7 else "#eef4fb"))
            elif q <= 23:
                l.tramar(x, y, rgb("#3b5279"), (23 - q) / 26)
    for x, y in ((88, 42), (89, 42), (95, 47), (96, 47), (95, 48), (90, 51)):
        l.punto(x, y, rgb("#cfdcec"))
    montes(l, perfil(azar, 140, 82, 100), 170, rgb("#5f7ba2"), rgb("#4c668d"), rgb("#40587e"), (rgb("#a9bfdb"), rgb("#7f98bd")))
    montes(l, perfil(azar, 150, 38, 64), 175, rgb("#3b5277"), rgb("#33486b"), rgb("#2c3f60"))
    for suelo, menor, mayor, paso, tono, manto in ((152, 16, 28, 6, "#2b4061", "#6d88ae"), (166, 26, 44, 11, "#203250", "#8ea7c9")):
        base = rgb(tono)
        tierra = perfil(azar, suelo + 4, 9, 80)
        for x in range(ANCHO):
            l.caja(x, tierra[x], x, ALTO - 1, rgb(manto))
        for x in range(-3, ANCHO + 4, paso):
            px = x + azar.randrange(paso)
            if paso > 6 and 176 < px < 326:
                continue
            pino(l, px, tierra[max(0, min(ANCHO - 1, px))] + 3, azar.randrange(menor, mayor), mezcla(base, rgb(manto), .2), base,
                 mezcla(base, rgb("#131c30"), .3), (rgb(manto), mezcla(rgb(manto), base, .45)))

    # Nieve cercana en tres tonos, ondulada
    for base_y, alto, tono, canto in ((178, 14, "#9db3d2", "#c3d3e8"), (198, 16, "#b4c6e0", "#dce7f4")):
        ondas = perfil(azar, base_y, alto, 110)
        for x in range(ANCHO):
            l.caja(x, ondas[x], x, ALTO - 1, rgb(tono))
            l.caja(x, ondas[x], x, ondas[x] + 1, rgb(canto))
        if base_y == 178:
            cx, cy = 246, max(ondas[250], ondas[262]) - 13
            # Luz cálida que sale de la caseta y cae sobre la nieve
            for y in range(cy + 12, cy + 34):
                for x in range(cx - 26, cx + 48):
                    q = math.hypot((x - cx - 11) / 36, (y - cy - 16) / 17)
                    if q < 1 and 0 <= y < ALTO and y >= ondas[x]:
                        l.tramar(x, y, rgb("#e6c39c"), (1 - q) * 1.1)
            l.dibujo(cx, cy, CASETA, {"t": rgb("#eef4fb"), "T": rgb("#b4c6e0"), "w": rgb("#7a5a4c"), "W": rgb("#5b4440"), "h": rgb("#f3bd72")})
            l.caja(cx + 10, cy + 12, cx + 12, cy + 15, rgb("#fbe0a6"))
            l.dibujo(cx - 24, cy + 1, PERRO, {"o": rgb("#2a3350"), "c": rgb("#c9d3e4"), "b": rgb("#c9d3e4"), "r": rgb("#ee8080")})
            l.linea(cx - 24, cx - 11, cy + 18, rgb("#7f98bd"))
    for x, pie, alto in ((14, 212, 104), (52, 217, 66), (362, 214, 122), (326, 219, 60)):
        pino(l, x, pie, alto, rgb("#263a5c"), rgb("#1b2944"), rgb("#131c30"), (rgb("#dce7f4"), rgb("#9db3d2")))
    for _ in range(110):  # copos
        x, y = azar.randrange(ANCHO), azar.randrange(ALTO - 30)
        l.punto(x, y, rgb("#dce7f4"))
        if azar.random() < .2:
            l.punto(x + 1, y, rgb("#dce7f4"))
    return l


ESCENAS = {"lago": lago, "bosque": bosque, "nieve": nieve}

if __name__ == "__main__":
    if len(sys.argv) < 2 or any(n not in ESCENAS for n in sys.argv[2:]):
        sys.exit(__doc__)
    carpeta = Path(sys.argv[1])
    carpeta.mkdir(parents=True, exist_ok=True)
    for nombre in sys.argv[2:] or ESCENAS:
        ESCENAS[nombre]().guardar(carpeta / f"{nombre}.png")
