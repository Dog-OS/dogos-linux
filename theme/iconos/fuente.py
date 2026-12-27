#!/usr/bin/env python3
"""Escribe la fuente «DogOs Huella»: un solo carácter, la huellita que tapa cada letra de la contraseña.

hyprlock solo sabe repetir un carácter de texto. Con una fuente propia, cada celda del dibujo
cae en píxeles enteros y el ancho es exacto: nada sale borroso ni cortado.

Uso: python3 theme/iconos/fuente.py        (la escribe en home/fuentes/)
"""
import struct
import sys
from pathlib import Path

LETRA = 0xE000  # zona de uso privado de Unicode: ningún texto normal la usa
CELDA = 100     # unidades por celda del dibujo
EM = 1600       # cuadro de letra: 16 celdas. A 32 px, cada celda mide 2 px justos
HUELLA = """
...##...##...
..####.####..
..####.####..
...##...##...
##.........##
###.......###
###..###..###
##..#####..##
...#######...
..#########..
..#########..
..#########..
...##...##...
"""


def tablas(filas):
    """Las tablas mínimas de un TrueType. El renglón mide lo mismo que el dibujo, sin aire."""
    alto, ancho = len(filas), max(map(len, filas))
    celda, techo = CELDA, alto * CELDA
    contornos = []
    for y, fila in enumerate(filas):
        x = 0
        while x < len(fila):  # un rectángulo por tramo seguido de celdas
            if fila[x] != "#":
                x += 1
                continue
            fin = x
            while fin < len(fila) and fila[fin] == "#":
                fin += 1
            contornos.append((x * celda, techo - (y + 1) * celda, fin * celda, techo - y * celda))
            x = fin
    puntos = [p for a, b, c, d in contornos for p in ((a, b), (a, d), (c, d), (c, b))]
    caja = (min(p[0] for p in puntos), min(p[1] for p in puntos), max(p[0] for p in puntos), max(p[1] for p in puntos))
    glifo = struct.pack(">h4h", len(contornos), *caja)
    glifo += b"".join(struct.pack(">H", i * 4 + 3) for i in range(len(contornos))) + struct.pack(">H", 0)
    glifo += b"\x01" * len(puntos)
    for eje in (0, 1):
        previo = 0
        for p in puntos:
            glifo += struct.pack(">h", p[eje] - previo)
            previo = p[eje]
    glifo += b"\0" * (-len(glifo) % 4)
    avance = ancho * celda

    mapa = struct.pack(">HHHHHHH", 4, 32, 0, 4, 4, 1, 0) + struct.pack(">HHH", LETRA, 0xFFFF, 0)
    mapa += struct.pack(">6H", LETRA, 0xFFFF, (1 - LETRA) & 0xFFFF, 1, 0, 0)
    textos = {1: "DogOs Huella", 2: "Regular", 3: "DogOs Huella 1.0", 4: "DogOs Huella", 5: "Version 1.0", 6: "DogOsHuella"}
    fichas, cadena = b"", b""
    for n, t in textos.items():
        t = t.encode("utf-16-be")
        fichas += struct.pack(">6H", 3, 1, 0x409, n, len(t), len(cadena))
        cadena += t
    return {
        "OS/2": struct.pack(">HhHHH11h10B4L4s3H3hHH2L2h3H", 4, avance, 400, 5, 0, *[0] * 11, *[0] * 10, 0, 0, 0, 0, b"DOGO",
                            0x40, LETRA, LETRA, techo, 0, 0, techo, 0, 0, 0, techo, techo, 0, 0, 1),
        "cmap": struct.pack(">HHHHL", 0, 1, 3, 1, 12) + mapa,
        "glyf": glifo,
        "head": struct.pack(">LLLLHHqq4hHHhhh", 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, EM, 0, 0, *caja, 0, 8, 2, 1, 0),
        "hhea": struct.pack(">L3hH11hH", 0x10000, techo, 0, 0, avance, 0, 0, caja[2], 1, 0, 0, 0, 0, 0, 0, 0, 2),
        "hmtx": struct.pack(">HhHh", avance, 0, avance, caja[0]),
        "loca": struct.pack(">3L", 0, 0, len(glifo)),
        "maxp": struct.pack(">L14H", 0x10000, 2, len(puntos), len(contornos), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
        "name": struct.pack(">3H", 0, len(textos), 6 + len(fichas)) + fichas + cadena,
        "post": struct.pack(">LLhhLLLLL", 0x30000, 0, 0, 0, 1, 0, 0, 0, 0),
    }


def suma(datos):
    datos += b"\0" * (-len(datos) % 4)
    return sum(struct.unpack(f">{len(datos) // 4}L", datos)) & 0xFFFFFFFF


def fuente(filas):
    t = tablas(filas)
    cabecera = struct.pack(">LHHHH", 0x10000, len(t), 128, 3, len(t) * 16 - 128)
    indice, cuerpo, lugar = b"", b"", 12 + 16 * len(t)
    for nombre, datos in t.items():
        if nombre == "head":
            ajuste = lugar + len(cuerpo) + 8
        indice += struct.pack(">4sLLL", nombre.encode(), suma(datos), lugar + len(cuerpo), len(datos))
        cuerpo += datos + b"\0" * (-len(datos) % 4)
    todo = bytearray(cabecera + indice + cuerpo)
    struct.pack_into(">L", todo, ajuste, (0xB1B0AFBA - suma(bytes(todo))) & 0xFFFFFFFF)
    return bytes(todo)


if __name__ == "__main__":
    raiz = Path(__file__).resolve().parents[2]
    destino = Path(sys.argv[1]) if len(sys.argv) > 1 else raiz / "home/fuentes/.local/share/fonts/dogos/DogOsHuella.ttf"
    destino.write_bytes(fuente(HUELLA.split()))
    print(destino)
