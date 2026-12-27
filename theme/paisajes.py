#!/usr/bin/env python3
"""Dibuja las cuatro estaciones de DogOs en pixel art, sin dependencias.

Uso: paisajes.py CARPETA [estacion-momento ...]     p. ej. invierno-noche, verano-dia

Cada escena mide 384x216 y se amplía x5 (1920x1080) sin suavizar.
Se pinta de atrás hacia delante; lo lejano es más claro y gris que lo cercano.
Día y noche comparten dibujo y semilla: solo cambian los colores, así un fundido
entre los dos parece que atardece. Aquí solo hay naturaleza.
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


def tonos(texto):
    """"#aaa #bbb" -> lista de colores."""
    return [rgb(c) for c in texto.split()]


def colina(base, alto, periodo, fase):
    """Loma suave: dos ondas largas sumadas."""
    return [round(base - alto * (math.sin(x / periodo + fase) + .4 * math.sin(x / periodo * 2.3 + fase * 2)) / 1.4)
            for x in range(ANCHO)]


def suelo(l, borde, color, canto=None, grueso=1):
    for x in range(ANCHO):
        l.caja(x, borde[x], x, ALTO - 1, color)
        if canto:
            l.caja(x, borde[x], x, borde[x] + grueso - 1, canto)


def astro(l, x0, y0, r, color, sombra=None, halo=None):
    """Sol o luna. El halo es una trama muy tenue."""
    for y in range(y0 - 2 * r, y0 + 2 * r + 1):
        for x in range(x0 - 2 * r, x0 + 2 * r + 1):
            q = math.hypot(x - x0, y - y0)
            if q <= r + .3:
                l.punto(x, y, sombra if sombra and (x - x0) + (y - y0) > r * .65 else color)
            elif halo and q <= 2 * r:
                l.tramar(x, y, halo, (2 * r - q) / r * .45)


def estrellas(l, azar, cuantas, hasta, tenue, viva):
    for _ in range(cuantas):
        x, y = azar.randrange(ANCHO), int(azar.random() ** 1.4 * hasta)
        l.punto(x, y, viva if azar.random() < .22 else tenue)


def nube(l, azar, x, y, ancho, luz, base, sombra):
    """Bultos redondos sobre una base plana."""
    bultos = []
    n = max(5, ancho // 7)
    for i in range(n):
        px = x + ancho * (i + .5) / n + azar.uniform(-2, 2)
        cerca = 1 - abs(px - x - ancho / 2) / (ancho / 2)
        bultos.append((px, 3.5 + math.sqrt(max(0, cerca)) * ancho * .12 * azar.uniform(.75, 1.15)))
    for cx in range(x, x + ancho + 1):
        alto = max([math.sqrt(r * r - (cx - px) ** 2) + r * .35 for px, r in bultos if abs(cx - px) < r] or [0])
        for d in range(round(alto)):
            parte = d / alto
            l.punto(cx, y - round(alto) + d, luz if parte < .45 else base if parte < .8 else sombra)


def copa(l, azar, cx, cy, rx, ry, luz, base, sombra, lado=-1):
    """Copa de árbol: racimos redondos, los de abajo en sombra y los de arriba con luz."""
    r0 = min(rx, ry)
    for y in range(-round(ry * .62), round(ry * .62) + 1):  # corazón macizo, sin huecos
        medio = round(rx * .68 * math.sqrt(max(0, 1 - (y / (ry * .64)) ** 2)))
        l.linea(cx - medio, cx + medio, cy + y, sombra if y > 0 else base)
    racimos = []
    for _ in range(max(9, rx * ry // 24)):
        ang, dist = azar.uniform(0, math.tau), math.sqrt(azar.random()) * .82
        racimos.append((cx + math.cos(ang) * dist * rx, cy + math.sin(ang) * dist * ry, max(1.6, r0 * azar.uniform(.17, .3))))
    for px, py, r in sorted(racimos, key=lambda c: -c[1]):
        altura = (cy - py) / ry * .75 + (px - cx) / rx * lado * .3  # el racimo entero recibe más o menos luz
        for y in range(round(py - r), round(py + r) + 1):
            for x in range(round(px - r * 1.25), round(px + r * 1.25) + 1):
                if ((x - px) / 1.25) ** 2 + (y - py) ** 2 > r * r + .4:
                    continue
                claridad = altura + ((x - px) * lado * .4 - (y - py)) / r * .42
                l.punto(x, y, luz if claridad > .42 else sombra if claridad < -.3 else base)


def tronco(l, x, arriba, pie, grueso, luz, base, inclina=0):
    alto = pie - arriba
    for y in range(arriba, pie + 1):
        t = (y - arriba) / alto
        g = max(1, round(grueso * (.55 + .45 * t) + (1 if t > .95 and grueso > 3 else 0)))
        px = x + round(inclina * (1 - t) ** 2)
        l.linea(px, px + g - 1, y, base)
        l.linea(px, px + max(0, g // 3 - 1), y, luz)


def hierba(l, azar, x0, x1, base_y, cuantas, altos, color):
    for _ in range(cuantas):
        x, alto, inclina = azar.randrange(x0, x1), azar.randrange(*altos), azar.choice((-1, 1, 1))
        y = base_y[min(ANCHO - 1, max(0, x))]
        for i in range(alto):
            l.punto(x + inclina * (i * i // (alto * 3)), y - i, color)


def reflejo(l, orilla, hasta, hondo, fuerza=.2, sin=(), cambio=None):
    """Copia la escena boca abajo, más oscura y con las líneas algo desplazadas.

    Los colores de "sin" (el astro) no se copian: su luz ya la dibuja camino_de_luz."""
    for y in range(orilla, hasta):
        d = y - orilla
        origen = max(0, orilla - 1 - int(d * 1.15))
        ola = round(math.sin(d * 1.7) * (1 + d / 26))
        for x in range(ANCHO):
            visto = l.p[origen][min(ANCHO - 1, max(0, x + ola))]
            if visto in sin:
                visto = cambio
            l.p[y][x] = mezcla(visto, hondo, round((fuerza + d / 190) * 10) / 10)


def destellos(l, azar, cuantos, y0, y1, color, fuerza=.3):
    for _ in range(cuantos):
        y = azar.randrange(y0, y1)
        x, largo = azar.randrange(ANCHO), azar.randrange(4, 9 + (y - y0) // 4)
        l.linea(x, x + largo, y, mezcla(l.p[y][min(ANCHO - 1, x)], color, fuerza))


def camino_de_luz(l, x0, y0, y1, medio, cerca, lejos):
    for y in range(y0, y1, 2):
        d = (y - y0) / (y1 - y0)
        m = max(1, round(medio * (1 - d * .6) + medio * .35 * math.sin(y * 2.1)))
        l.linea(x0 - m, x0 + m, y, mezcla(cerca, lejos, d))


# ---------- escenas: m es "dia" o "noche"; c, sus colores ----------

PRIMAVERA = {
    "dia": dict(cielo=["#8fc0dc", "#a9d0e0", "#c4dde0", "#e2e4dc", "#f6e3d6"], astro="#fff6dc", halo="#f6ecd8", sombra=None,
                nube="#fbf7f1 #ecebec #d5dce6", monte="#b9cbd6 #adc1cf #a1b6c7", lejos="#a9c9a6 #b9d6ae", medio="#8dba86 #a4cc93",
                cerca="#6fa56f #8bbd7d", frente="#4d8060 #6a9a6b", rio="#a8cfdd #d3e6e6", flor="#fbe0e6 #f2b9c8 #d78fa9",
                corteza="#8a6a68 #6a4f55", petalo="#f8d3dc", flores="#f6b7c6 #fbf3e4 #f3d383 #b9a4dc", brizna="#3c6b52"),
    "noche": dict(cielo=["#1b1f3b", "#232a4c", "#2f385f", "#414b73", "#5b6087"], astro="#f4f0e4", halo="#59628c", sombra="#d6d5dc",
                  nube="#5d678f #4c567d #414a70", monte="#38436a #323c61 #2c3658", lejos="#36506a #41607a", medio="#2c4660 #385873",
                  cerca="#243b53 #304e66", frente="#1a2b40 #263e54", rio="#4f6488 #7f8fb0", flor="#c9a3c4 #a37fab #755d8d",
                  corteza="#40395a #2f2a47", petalo="#b893bb", flores="#b98db3 #c9c8dd #c7b489 #8d84bd", brizna="#15233a"),
}


def primavera(c, m):
    l, azar = Lienzo(), random.Random(5)
    cielo(l, c["cielo"], 128)
    if m == "noche":
        estrellas(l, random.Random(1), 80, 80, rgb("#58648f"), rgb("#d9deee"))
    astro(l, 268, 44, 10, rgb(c["astro"]), c["sombra"] and rgb(c["sombra"]), rgb(c["halo"]))
    for x, y, an in ((150, 50, 62), (306, 72, 54), (206, 84, 38)):
        nube(l, azar, x, y, an, *tonos(c["nube"]))
    montes(l, perfil(azar, 122, 46, 110), 140, *tonos(c["monte"]), lado=1)
    for (tono, canto), (base, alto, per, fase), tam in (
            (tonos(c["lejos"]), (128, 9, 60, .6), 4), (tonos(c["medio"]), (143, 11, 74, 3.4), 6), (tonos(c["cerca"]), (162, 11, 92, 1.2), 9)):
        loma = colina(base, alto, per, fase)
        suelo(l, loma, tono, canto, 2)
        for i in range(7 if tam < 9 else 3):  # árboles en flor, en grupos
            x = (azar.choice((206, 318)) + azar.randrange(-26, 34)) if tam < 9 else (296 + i * 27)
            y = loma[min(ANCHO - 1, x)]
            tronco(l, x, y - tam, y + 1, max(1, tam // 4), *tonos(c["corteza"]))
            mezclados = [mezcla(f, tono, .35 if tam == 4 else .18 if tam == 6 else 0) for f in tonos(c["flor"])]
            copa(l, azar, x, y - tam - tam // 2, tam, round(tam * .8), *mezclados, lado=1)
    agua, brillo = tonos(c["rio"])  # arroyo que baja hacia el observador
    for y in range(158, ALTO):
        d = y - 158
        centro = 214 + round(math.sin(d / 10) * (9 + d / 5)) - d // 2
        ancho = d // 4 + (d > 3)
        for x in range(centro - ancho, centro + ancho + 1):
            l.punto(x, y, agua)
        l.punto(centro - ancho - 1, y, rgb(c["brizna"]))
        if y % 3 == 0:
            l.linea(centro - ancho // 3, centro + ancho // 4, y, brillo)
    frente = [y + (14 if 120 < x < 236 else round(14 * max(0, 1 - min(abs(x - 120), abs(x - 236)) / 40))) for x, y in enumerate(colina(192, 7, 58, 2.2))]
    suelo(l, frente, *tonos(c["frente"]))
    hierba(l, azar, 0, ANCHO, [y + 1 for y in frente], 150, (3, 9), tonos(c["frente"])[1])
    hierba(l, azar, 0, ANCHO, [ALTO - 1] * ANCHO, 170, (4, 13), rgb(c["brizna"]))
    paleta = tonos(c["flores"])
    for _ in range(26):  # flores en manchas, cada mancha de un color
        mx, tono = azar.choice((azar.randrange(0, 128), azar.randrange(236, ANCHO))), azar.choice(paleta)
        for _ in range(azar.randrange(4, 10)):
            x, y = mx + azar.randrange(-9, 10), azar.randrange(198, 213)
            if 0 <= x < ANCHO and y > frente[x] + 1:
                l.punto(x, y, tono); l.punto(x + 1, y, tono); l.punto(x, y - 1, tono)
                l.punto(x + 1, y - 1, mezcla(tono, rgb("#ffffff"), .35))
                l.punto(x, y + 1, rgb(c["brizna"]))
    # Cerezo que enmarca la izquierda
    luz, base = tonos(c["corteza"])
    tronco(l, 34, 96, 204, 11, luz, base, 7)
    for i in range(34):
        l.caja(40 + i, 124 - round(i * .8), 42 + i, 126 - round(i * .8), base)
    copa(l, azar, 30, 66, 62, 40, *tonos(c["flor"]), lado=1)
    copa(l, azar, 82, 92, 28, 17, *tonos(c["flor"]), lado=1)
    for _ in range(34):
        x, y = azar.randrange(20, 250), azar.randrange(70, 196)
        l.punto(x, y, rgb(c["petalo"]))
        l.punto(x + 1, y, rgb(c["petalo"]))
    return l


VERANO = {
    "dia": dict(cielo=["#5fb0d8", "#7cc2de", "#9bd2e2", "#bfe0e2", "#e4ecdc"], astro="#fff8d8", halo="#dff0e4", sombra=None,
                nube="#ffffff #eef4f4 #cfe2ea", isla="#8fbcc4 #82b0bb #75a4b1", cabo="#6d9f96 #5f9189 #52837d",
                mar="#3f9fb8 #55b3bf #74c7c6 #a0dbcf", brillo="#e6f6ee", espuma="#fdfcf4", mojada="#d3b98c", arena="#efdcae #f8eac6 #e2cb9a",
                palma="#7fb069 #55915c #3b7252", corteza="#b08a64 #8a6a50", mata="#7da068", concha="#f2b5a0", senda=None),
    "noche": dict(cielo=["#0f1c38", "#152749", "#1d365d", "#2b4a73", "#45648a"], astro="#f6f1e0", halo="#3c5c86", sombra="#d8dbe0",
                  nube="#4a6890 #3c587f #32496f", isla="#34527a #2e4a70 #284266", cabo="#223b5c #1e3552 #1a2f4a",
                  mar="#1d3f63 #234a6d #2c5878 #3c6c87", brillo="#7fa3bb", espuma="#c5d6de", mojada="#57637c", arena="#6f7a92 #808ba1 #616c86",
                  palma="#2f5560 #223f50 #182f40", corteza="#3b425c #2a3049", mata="#2c4a58", concha="#a78fa3", senda="#f0e2bd"),
}


def verano(c, m):
    l, azar = Lienzo(), random.Random(9)
    horizonte = 112
    cielo(l, c["cielo"], horizonte)
    if m == "noche":
        estrellas(l, random.Random(2), 130, 92, rgb("#46618c"), rgb("#dfe8f2"))
    astro(l, 128, 46, 11, rgb(c["astro"]), c["sombra"] and rgb(c["sombra"]), rgb(c["halo"]))
    for x, y, an in ((176, 84, 92), (30, 92, 60), (268, 98, 58)):
        nube(l, azar, x, y, an, *tonos(c["nube"]))
    isla = [min(horizonte, y + abs(x - 214) // 5 - 4) for x, y in enumerate(perfil(azar, 114, 16, 40))]
    montes(l, isla, horizonte, *tonos(c["isla"]))
    cabo = [min(horizonte + 3, round(118 - max(0, x - 286) * .32 + (y - 100) * .5)) for x, y in enumerate(perfil(azar, 106, 14, 34))]
    montes(l, cabo, horizonte + 3, *tonos(c["cabo"]))
    mares = tonos(c["mar"])
    orilla = [round(171 + 10 * math.sin(x / 62 + .5) - x * .045) for x in range(ANCHO)]
    for x in range(ANCHO):
        for y in range(horizonte if cabo[x] >= horizonte else horizonte + 3, orilla[x] + 1):
            parte = (y - horizonte) / (orilla[x] - horizonte) * 3
            i = min(2, int(parte))
            l.punto(x, y, mares[i])
            l.tramar(x, y, mares[i + 1], min(1, max(0, (parte - i - .6) * 2.6)))
    destellos(l, azar, 95, horizonte + 2, 160, rgb(c["brillo"]), .32)
    if c["senda"]:
        camino_de_luz(l, 128, horizonte + 1, 166, 10, rgb(c["senda"]), rgb("#5b7f98"))
    arena, clara, honda = tonos(c["arena"])
    for x in range(ANCHO):  # espuma, arena mojada y arena seca
        ola = round(2 * math.sin(x / 9) + 1.5 * math.sin(x / 23))
        l.caja(x, orilla[x] - 9 + ola, x, orilla[x] - 9 + ola + (x // 17 % 3 > 0), rgb(c["espuma"]))
        l.caja(x, orilla[x] + ola // 2, x, orilla[x] + ola // 2 + 1, rgb(c["espuma"]))
        l.caja(x, orilla[x] + ola // 2 + 2, x, orilla[x] + 9 + ola, rgb(c["mojada"]))
        l.caja(x, orilla[x] + 9 + ola, x, ALTO - 1, arena)
    for base, alto, per, fase in ((200, 4, 40, 1), (209, 4, 52, 3)):
        for x, y in enumerate(colina(base, alto, per, fase)):
            if x % 97 < 70:
                l.punto(x, y, honda); l.punto(x, y - 1, clara)
    for _ in range(80):
        x, y = azar.randrange(ANCHO), azar.randrange(192, ALTO)
        l.punto(x, y, azar.choice((clara, honda)))
    for x, y in ((92, 203), (188, 197), (236, 208)):
        l.linea(x, x + 2, y, rgb(c["concha"])); l.punto(x + 1, y - 1, rgb(c["concha"]))
    # Dunas y palmeras que enmarcan la derecha
    duna = [round(214 - max(0, x - 262) * .24 - 3 * math.sin(x / 15)) for x in range(ANCHO)]
    for x in range(262, ANCHO):
        l.caja(x, duna[x], x, ALTO - 1, arena)
        l.caja(x, duna[x], x, duna[x] + 1, clara)
    hierba(l, azar, 296, ANCHO, [y + 1 for y in duna], 70, (6, 17), rgb(c["mata"]))
    claro, medio, oscuro = tonos(c["palma"])
    for x, pie, arriba, inclina in ((362, 198, 58, -26), (330, 202, 104, -13)):
        tronco(l, x, arriba, pie, 6 if pie < 200 else 5, *tonos(c["corteza"]), inclina)
        for y in range(arriba + 4, pie, 6):
            px = x + round(inclina * (1 - (y - arriba) / (pie - arriba)) ** 2)
            l.linea(px, px + 3, y, tonos(c["corteza"])[1])
        tx, largo = x + inclina + 2, 46 if arriba < 80 else 30
        for k, ang in enumerate((-2.9, -.25, -2.45, -.7, -3.35, .2, -1.95, -1.2)):
            for i in range(largo):
                t = i / largo
                px, py = tx + math.cos(ang) * i, arriba + math.sin(ang) * i * .72 + t * t * largo * .62
                hoja = round(math.sin(math.pi * min(1, t + .12)) * largo * .17)
                for h in range(hoja + 1):
                    if h == 0 or i % 3:
                        l.punto(round(px), round(py) + h, oscuro if k < 2 or h > hoja * .6 else medio)
                l.punto(round(px), round(py), claro if k > 1 else medio)
    return l


OTONO = {
    "dia": dict(cielo=["#9dbccb", "#b7cbcf", "#d3d5c8", "#ecdcb9", "#f7dda6"], astro="#fff3cf", halo="#f7e6bd", sombra=None,
                nube="#fbf3e2 #efe5d3 #dccfc0", monte="#b7a9a6 #ab9d9e #9e9196",
                bosque=["#e3b06c #cf955c #b27a52", "#dd8d4c #c27243 #9f573c", "#d3a144 #b98238 #966434", "#c4603f #a54a38 #833a34"],
                tierra="#a58a55 #8b7049", hondo="#5b5a5e", brillo="#f9e3b4", frente="#6b4a37 #8f6540", brizna="#4b332c",
                gran="#f0a552 #d57b3d #a8532f", corteza="#6d4b3d #4a332e", hoja="#e98f42 #d0603a #edb757"),
    "noche": dict(cielo=["#1c1830", "#282140", "#392d51", "#513f60", "#6f546b"], astro="#f8e6c6", halo="#6b526c", sombra="#dcc3ac",
                  nube="#5d4a6b #4e3e5e #433553", monte="#413551 #392e48 #332941",
                  bosque=["#7c5560 #684757 #543a4e", "#81504f #6a4049 #533341", "#7a5d50 #644b48 #4f3b41", "#6e4150 #593546 #462b3c"],
                  tierra="#4a3a4a #3d3042", hondo="#1f1a33", brillo="#e2b894", frente="#2b2233 #43323f", brizna="#1d1727",
                  gran="#a8654c #854b45 #5e3640", corteza="#3b2c3b #281e2e", hoja="#c07a4d #a0564a #c79a62"),
}


def otono(c, m):
    l, azar = Lienzo(), random.Random(17)
    orilla = 134
    cielo(l, c["cielo"], 122)
    if m == "noche":
        estrellas(l, random.Random(3), 90, 80, rgb("#5f4f76"), rgb("#eadfe2"))
    astro(l, 150, 54, 12, rgb(c["astro"]), c["sombra"] and rgb(c["sombra"]), rgb(c["halo"]))
    for x, y, an in ((40, 60, 58), (196, 78, 70)):
        nube(l, azar, x, y, an, *tonos(c["nube"]))
    montes(l, perfil(azar, 116, 44, 100), orilla, *tonos(c["monte"]))
    niebla_c = rgb(c["cielo"][3])
    for base, alto, per, fase, tam, lejania in ((119, 7, 62, 1.1, 5, .42), (127, 7, 48, 3.7, 7, .2), (133, 3, 70, .4, 10, 0)):
        loma = colina(base, alto, per, fase)
        for x in range(ANCHO):
            l.caja(x, loma[x], x, orilla - 1, mezcla(tonos(c["tierra"])[1], niebla_c, lejania))
        for x in range(-4, ANCHO + 6, tam + 1):
            px = x + azar.randrange(4)
            if tam == 10 and 150 < px < 262:  # claro por el que respira el centro
                continue
            trio = [mezcla(k, niebla_c, lejania) for k in tonos(azar.choice(c["bosque"]))]
            r = tam + azar.randrange(-1, 3)
            copa(l, azar, px, loma[max(0, min(ANCHO - 1, px))] - r // 2, r, r, *trio)
    for x in range(ANCHO):
        l.linea(x, x, orilla - 1, tonos(c["tierra"])[1])
    reflejo(l, orilla, ALTO, rgb(c["hondo"]), .18, [rgb(c[k]) for k in ("astro", "sombra", "halo") if c[k]], rgb(c["cielo"][2]))
    camino_de_luz(l, 150, orilla + 2, 182, 7, rgb(c["brillo"]), mezcla(rgb(c["brillo"]), rgb(c["hondo"]), .5))
    destellos(l, azar, 60, orilla + 3, 190, rgb(c["brillo"]), .22)
    # Orilla cercana con hojas caídas
    frente = [round(206 - max(0, x - 170) * .11 - max(0, 90 - x) * .12 + 2 * math.sin(x / 13)) for x in range(ANCHO)]
    suelo(l, frente, *tonos(c["frente"]), 2)
    hierba(l, azar, 0, ANCHO, [y + 2 for y in frente], 130, (4, 13), rgb(c["brizna"]))
    hierba(l, azar, 0, ANCHO, [y + 2 for y in frente], 60, (3, 9), tonos(c["frente"])[1])
    hojas = tonos(c["hoja"])
    for _ in range(210):
        x = azar.randrange(ANCHO)
        y = azar.randrange(frente[x] + 3, ALTO + 6)
        l.linea(x, x + 1, y, azar.choice(hojas))
    # Árbol grande que enmarca la derecha, y hojas que se lleva el viento
    luz, base = tonos(c["corteza"])
    tronco(l, 340, 92, 196, 13, luz, base, -5)
    for i in range(36):
        l.caja(336 - i, 122 - round(i * .75), 339 - i, 124 - round(i * .75), base)
    copa(l, azar, 346, 62, 66, 42, *tonos(c["gran"]))
    copa(l, azar, 296, 90, 26, 16, *tonos(c["gran"]))
    for i in range(38):
        t = azar.random()
        x, y = round(300 - t * 260 + azar.randrange(-14, 15)), round(100 + t * 62 + 12 * math.sin(t * 9) + azar.randrange(-20, 21))
        tono = azar.choice(hojas)
        l.linea(x, x + 1, y, tono)
        l.punto(x + azar.choice((-1, 2)), y + 1, tono)
    return l


INVIERNO = {
    "dia": dict(cielo=["#86aed2", "#9dc0dc", "#b6d0e4", "#cfdfea", "#e8e8e6", "#f4e6dc"], astro="#fffbe8", sombra=None, halo="#d8e6ec",
                monte="#a9c0d8 #98b1cd #87a1c1", cima="#fbfdff #dbe7f2", loma="#8ea9c6 #829dbc #7691b1",
                bosques=[("#6d8cab", "#d5e2ee"), ("#4f7090", "#e4edf5")], nieve=[("#d3e0ed", "#f0f5fa"), ("#e6eef6", "#ffffff")],
                sombra_nieve="#c3d4e6", pino="#4d6f8c #3b5a77 #2d4863", manto="#ffffff #cbdaea", copo="#ffffff"),
    "noche": dict(cielo=["#121a33", "#17223f", "#1e2d50", "#283c63", "#365078", "#4b678d"], astro="#eef4fb", sombra="#cfdcec", halo="#3b5279",
                  monte="#5f7ba2 #4c668d #40587e", cima="#a9bfdb #7f98bd", loma="#3b5277 #33486b #2c3f60",
                  bosques=[("#2b4061", "#6d88ae"), ("#203250", "#8ea7c9")], nieve=[("#9db3d2", "#c3d3e8"), ("#b4c6e0", "#dce7f4")],
                  sombra_nieve="#8ba3c6", pino="#263a5c #1b2944 #131c30", manto="#dce7f4 #9db3d2", copo="#dce7f4"),
}


def invierno(c, m):
    l, azar = Lienzo(), random.Random(12)
    cielo(l, c["cielo"], 140)
    for _ in range(120):  # se sortean también de día, para que el resto del dibujo no cambie
        x, y = azar.randrange(ANCHO), int(azar.random() ** 1.5 * 100)
        tono = azar.choice(tonos("#51688f #51688f #8aa0c2 #dbe6f5"))
        if m == "noche":
            l.punto(x, y, tono)
    astro(l, 92, 46, 11, rgb(c["astro"]), c["sombra"] and rgb(c["sombra"]), rgb(c["halo"]))
    montes(l, perfil(azar, 140, 82, 100), 170, *tonos(c["monte"]), tonos(c["cima"]))
    montes(l, perfil(azar, 150, 38, 64), 175, *tonos(c["loma"]))
    for (base, manto), (alto_suelo, menor, mayor, paso) in zip(c["bosques"], ((152, 16, 28, 6), (166, 26, 44, 11))):
        base, manto = rgb(base), rgb(manto)
        tierra = perfil(azar, alto_suelo + 4, 9, 80)
        suelo(l, tierra, manto)
        for x in range(-3, ANCHO + 4, paso):
            px = x + azar.randrange(paso)
            if paso > 6 and 176 < px < 326:
                continue
            pino(l, px, tierra[max(0, min(ANCHO - 1, px))] + 3, azar.randrange(menor, mayor), mezcla(base, manto, .2), base,
                 mezcla(base, rgb("#131c30"), .3), (manto, mezcla(manto, base, .45)))
    viento = random.Random(4)
    for (tono, canto), (base_y, alto) in zip(c["nieve"], ((178, 14), (198, 16))):
        ondas = perfil(azar, base_y, alto, 110)
        suelo(l, ondas, rgb(tono), rgb(canto), 2)
        for _ in range(9):  # pliegues suaves del viento en la nieve
            x, largo = viento.randrange(90, 300), viento.randrange(16, 44)
            y = ondas[min(ANCHO - 1, x)] + viento.randrange(6, 15)
            l.linea(x, x + largo, y, rgb(c["sombra_nieve"]) if base_y == 178 else mezcla(rgb(tono), rgb(c["sombra_nieve"]), .5))
    for x, pie, alto in ((14, 224, 116), (52, 226, 75), (362, 224, 132), (326, 226, 67)):
        pino(l, x, pie, alto, *tonos(c["pino"]), tonos(c["manto"]))
    for _ in range(100):  # copos
        x, y = azar.randrange(ANCHO), azar.randrange(ALTO - 30)
        l.punto(x, y, rgb(c["copo"]))
        if azar.random() < .2:
            l.punto(x + 1, y, rgb(c["copo"]))
    return l


ESTACIONES = {"primavera": (primavera, PRIMAVERA), "verano": (verano, VERANO), "otono": (otono, OTONO), "invierno": (invierno, INVIERNO)}
ESCENAS = [f"{e}-{m}" for e in ESTACIONES for m in ("dia", "noche")]

if __name__ == "__main__":
    if len(sys.argv) < 2 or any(n not in ESCENAS for n in sys.argv[2:]):
        sys.exit(__doc__)
    carpeta = Path(sys.argv[1])
    carpeta.mkdir(parents=True, exist_ok=True)
    for nombre in sys.argv[2:] or ESCENAS:
        estacion, momento = nombre.split("-")
        dibujar, colores = ESTACIONES[estacion]
        dibujar(colores[momento], momento).guardar(carpeta / f"{nombre}.png")
