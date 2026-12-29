"""El dibujo del panel del clima: recibe los datos de Open-Meteo y devuelve SVG. No abre ventanas ni usa la red.

El panel se dibuja una vez. Para seguir al ratón no hay tiempo de redibujarlo, así que tira() deja hechas las 24 horas en
una sola imagen, y dogos-weather enseña el trozo que toca encima del panel.
"""
import html
import re
from datetime import datetime

from dibujo import C, ESTADO, Lapiz, grados, hoja, icono, mezcla, rect, redondo
from idioma import tr

ANCHO, ALTO, ALTO_VACIO = 432, 400, 160     # el contenido; el borde y el margen los pone la ventana
COLUMNAS = ANCHO // C      # 108 celdas para 24 horas
BOTONES = 124              # hueco de "Hoy", "Mañana" y "5 días": de 124 a 152
CIMA, FILAS = 160, 28      # la temperatura: dónde empieza y cuántas celdas mide de alto
ALTA, BAJA = 8, 20         # entre qué filas se mueve la línea; arriba y abajo caben los rótulos
SOLES = 276                # los dos soles, al pie de la loma
LLUVIA, NIVELES = 340, 8   # la lluvia: 8 celdas de alto son el 100 %
AZUL = "#55b7ea"           # el de las gotas de los iconos: en este panel, el azul es siempre lluvia

# Códigos de la Organización Meteorológica Mundial: hasta cuál, dibujo de día, de noche y texto
# Al traducir: el estado del cielo, hasta 12 letras
CIELOS = ((0, "sol", "luna", tr("Despejado")), (2, "sol-nube", "luna-nube", tr("Algo nuboso")), (3, "nube", "nube", tr("Nublado")),
          (48, "niebla", "niebla", tr("Niebla")), (57, "lluvia", "lluvia", tr("Llovizna")), (67, "lluvia", "lluvia", tr("Lluvia")),
          (77, "nieve", "nieve", tr("Nieve")), (82, "lluvia", "lluvia", tr("Chubascos")),
          # Al traducir: chubascos de nieve, hasta 12 letras
          (86, "nieve", "nieve", tr("Nevadas")),
          (999, "tormenta", "tormenta", tr("Tormenta")))
SECO = 48  # de aquí en adelante, cae algo
# Al traducir: hasta 9 letras, y mejor 8
DIAS = (tr("Lunes"), tr("Martes"), tr("Miércoles"), tr("Jueves"), tr("Viernes"), tr("Sábado"), tr("Domingo"))
GOTA = ("...#...", "...#...", "..###..", "..###..", ".#####.", ".#####.", "#######", "#o#####", "#oo####", ".#####.", "..###..")
GOTITA = ("..#..", "..#..", ".###.", "#####", "#o###", "#####", ".###.")


# --- Los datos --------------------------------------------------------------

def cielo(momento):
    """El dibujo y el texto del cielo: ("sol-nube", "Algo nuboso")."""
    _, dia, noche, texto = next(c for c in CIELOS if momento["weather_code"] <= c[0])
    return dia if momento["is_day"] else noche, texto


def en_hora(datos, i):
    """Lo previsto de la hora i a la siguiente, contando desde el primer día guardado.

    Open-Meteo da la temperatura y las nubes de cada hora en punto, pero la lluvia, de la hora que acaba de pasar:
    la que cae de 16 a 17 viene en el dato de las 17."""
    horas = datos["hourly"]
    momento = {campo: valores[i] for campo, valores in horas.items()}
    if max(momento["weather_code"], horas["weather_code"][i + 1]) > SECO:
        momento["weather_code"] = horas["weather_code"][i + 1]
    momento["lluvia"] = horas["precipitation_probability"][i + 1] or 0
    return momento


def que_cae(horas):
    codigos = [h["weather_code"] for h in horas]
    if max(codigos) >= 95:
        return tr("Tormenta")
    return tr("Nieve") if nieva(codigos) else tr("Lluvia")


def nieva(codigos):
    return max(codigos) < 95 and any(c in (71, 73, 75, 77, 85, 86) for c in codigos)


def frase(horas, desde):
    """Cuándo puede llover en lo que queda de día, y con qué probabilidad: ("Lluvia probable de 16:00 a 19:00", 82)."""
    tope = max(h["lluvia"] for h in horas[desde:])
    if tope < 10:
        return tr("Sin lluvia prevista"), None
    if tope < 30:
        return tr("Lluvia poco probable"), tope
    if tope < 50:
        cual = next(i for i in range(desde, 24) if horas[i]["lluvia"] == tope)
        puede = tr("Puede nevar hacia las {hora}") if nieva([horas[cual]["weather_code"]]) else tr("Puede llover hacia las {hora}")
        return puede.format(hora=f"{cual:02}:00"), tope
    empieza = next(i for i in range(desde, 24) if horas[i]["lluvia"] >= 50)
    acaba = next((i for i in range(empieza, 24) if horas[i]["lluvia"] < 50), 24)
    inicio, fin = f"{empieza:02}:00", f"{acaba:02}:00"
    if (empieza, acaba) == (desde, 24):
        cuando = tr("el resto del día") if desde else tr("todo el día")
    elif empieza == desde and desde:
        cuando = tr("hasta las {hora}").format(hora=fin)
    elif acaba == 24:
        cuando = tr("desde las {hora}").format(hora=inicio)
    elif acaba == empieza + 1:
        cuando = tr("hacia las {hora}").format(hora=inicio)
    else:
        cuando = tr("de {inicio} a {fin}").format(inicio=inicio, fin=fin)
    # Al traducir: {que} es Lluvia, Nieve o Tormenta; {cuando}, "todo el día", "de 16:00 a 19:00"... En total, hasta 36 letras
    return tr("{que} probable {cuando}").format(que=que_cae(horas[empieza:acaba]), cuando=cuando), max(h["lluvia"] for h in horas[empieza:acaba])


def general(horas):
    """El cielo que manda en un día: (dibujo, texto). El código diario de Open-Meteo no sirve, porque da el peor momento:
    una hora de llovizna pintaría de lluvia un día de sol."""
    de_dia = [h for h in horas if h["is_day"]] or horas
    mojadas = [h for h in de_dia if h["weather_code"] > SECO]
    cielos = [cielo(h | {"is_day": 1}) for h in (mojadas if len(mojadas) >= 3 else [h for h in de_dia if h not in mojadas] or mojadas)]
    return max(cielos, key=cielos.count)


# --- El dibujo --------------------------------------------------------------

def gota(x, y, l, color, mapa=GOTA):
    brillo = mezcla(color, l.p["texto"], 0.6)
    return "".join(rect(x + i * 1.6, y + j * 1.6, 1.6, 1.6, brillo if celda == "o" else color)
                   for j, fila in enumerate(mapa) for i, celda in enumerate(fila) if celda != ".")


def ranura(hora):
    """Dónde empieza cada hora: 4 celdas y media, así que las barras miden 4 y 3 con una de hueco."""
    return redondo(hora * COLUMNAS / 24)


class Dia:
    """Un día por horas. "ahora" es la hora de la ciudad, de 0 a 24, o None si no es hoy."""

    def __init__(self, datos, dia, ahora, actual, columna, l):
        self.datos, self.dia, self.ahora, self.actual, self.columna, self.l = datos, dia, ahora, actual, columna, l
        self.horas = [en_hora(datos, dia * 24 + h) for h in range(24)]

    def cabecera(self, hora=None):
        """El tiempo de ahora o, con el ratón encima, el de esa hora. El naranja es siempre ahora."""
        l, x = self.l, self.columna
        suya = hora is not None and hora != (None if self.ahora is None else int(self.ahora))
        momento = self.horas[hora] if suya else self.actual
        dibujo, nombre = cielo(momento)
        siente, moja = tr("Sensación"), tr("Humedad")
        dato = x + max(100, 11 * max(len(siente), len(moja)))
        return "".join((
            icono(f"cielo-{dibujo}", 0, 40),
            l.pixeles(76, 88, grados(momento["temperature_2m"]), "texto" if suya else "acento", veces=5),
            l.texto(x, 53, f"{f'{hora:02}:00' if suya else tr('Ahora')}, {nombre.lower()}", peso=700),
            l.texto(x, 77, siente, "apagado"), l.texto(dato, 77, grados(momento["apparent_temperature"]), peso=700),
            l.texto(x, 101, moja, "apagado"), l.texto(dato, 101, f"{momento['relative_humidity_2m']}%", peso=700)))

    def lluvia(self, hora=None):
        """La frase de la lluvia, con su probabilidad a la derecha."""
        l, desde = self.l, int(self.ahora or 0)
        texto, cuanta = frase(self.horas, desde)
        llueve = cuanta is not None
        if hora is not None:
            texto, cuanta = tr("{que} a las {hora}").format(que=que_cae([self.horas[hora]]), hora=f"{hora:02}:00"), self.horas[hora]["lluvia"]
        partes = [gota(0, 315.2, l, AZUL if llueve else l.p["apagado"]), l.texto(20, 330, texto, "texto" if llueve or hora is not None else "apagado")]
        if cuanta is not None:
            partes.append(l.texto(ANCHO, 330, f"{cuanta}%", "azul" if cuanta >= 10 else "apagado", peso=700, lado="end"))
        return "".join(partes)

    def grafico(self, hora=None):
        """La temperatura como una loma, clara donde hay sol, y debajo la lluvia. Lo que ya pasó, apagado."""
        p, l = self.l.p, self.l
        temperaturas = self.datos["hourly"]["temperature_2m"][self.dia * 24:self.dia * 24 + 25]  # la 25.ª, medianoche, cierra la línea
        alta, baja = max(temperaturas[:24]), min(temperaturas[:24])
        rango = max(alta - baja, 10)  # un día sin cambios tiene que verse plano
        tenue = mezcla(p["fondo"], p["superficie"], 0.45)

        def celda(columna, fila, ancho, alto, color):
            return rect(columna * C, CIMA + fila * C, ancho * C, alto * C, color)

        def fila_en(columna):
            h = (columna + 0.5) / COLUMNAS * 24
            i = int(h)
            grado = temperaturas[i] + (temperaturas[i + 1] - temperaturas[i]) * (h - i)
            return redondo((ALTA + BAJA) / 2 - (grado - (alta + baja) / 2) / rango * (BAJA - ALTA))

        filas = [fila_en(c) for c in range(COLUMNAS)]
        filas[0], filas[-1] = filas[1], filas[-2]  # sin muescas de una celda en las puntas
        sale, se_pone = self.sol()
        desde, hasta = (min(COLUMNAS, max(0, redondo(h / 24 * COLUMNAS))) for h in (sale, se_pone))
        actual = None if self.ahora is None else min(COLUMNAS - 2, max(1, int(self.ahora / 24 * COLUMNAS)))

        partes = []
        for c, fila in enumerate(filas):
            partes.append(celda(c, fila, 1, FILAS - fila, p["superficie"] if desde <= c < hasta else tenue))
            # La línea mide una celda; si salta más de una fila, se estira hasta la vecina
            antes = filas[c - 1] if c else fila
            arriba, abajo = (min(fila, antes + 1), fila) if fila > antes else (fila, max(fila, antes - 1))
            partes.append(celda(c, arriba, 1, abajo - arriba + 1, p["apagado"] if actual and c < actual else p["texto"]))

        for h, momento in enumerate(self.horas):
            x, ancho = ranura(h), ranura(h + 1) - ranura(h) - 1
            nivel = min(NIVELES, -(-momento["lluvia"] * NIVELES // 100)) if momento["lluvia"] >= 10 else 0
            color = p["texto"] if h == hora else mezcla(p["fondo"], AZUL, 0.5) if self.ahora is not None and h < int(self.ahora) else AZUL
            partes.append(rect(x * C, LLUVIA + (NIVELES - (nivel or 1)) * C, ancho * C, (nivel or 1) * C, color if nivel or h == hora else tenue))

        def rotulo(nombre, valor, encima):
            """La máxima, encima de la línea; la mínima, debajo. Nunca la pisan, ni la mínima pisa el mástil de ahora."""
            x = min(ANCHO - 52, max(52, ranura(temperaturas.index(valor)) * C))
            if not encima and actual and abs(x - actual * C) < 56:
                mastil = actual * C
                x = mastil + 58 if mastil < 106 or (x >= mastil and mastil + 106 <= ANCHO) else mastil - 54
            cerca = filas[max(0, x // C - 12):x // C + 12]  # las que quedan bajo el texto
            y = CIMA + ((min(cerca) - 3) * C + 2 if encima else (max(cerca) + 5) * C + 2)
            return x, y, l.con_valor(x, y, nombre, grados(valor), "middle", 16, "texto")

        def hueco(columna, fila):
            return celda(columna - 2, fila - 1, 5, 3, p["fondo"]) + celda(columna - 1, fila - 2, 3, 5, p["fondo"])

        x_minima, y_minima, minima = rotulo(tr("Mínima"), baja, False)
        if actual:  # ahora: un cuadrado del color de la temperatura grande y un mástil de puntos
            partes += [celda(actual, f, 1, 1, p["acento"]) for f in range(filas[actual] + 3, FILAS, 2)] + [hueco(actual, filas[actual])]
        if hora is not None:  # la hora señalada: un aro blanco y un mástil continuo, que se corta detrás de "Mínima"
            c = ranura(hora) + 1
            partes += [celda(c, f, 1, 1, p["texto"]) for f in range(filas[c] + 3, FILAS)
                       if abs(c * C + 2 - x_minima) >= 56 or not y_minima - 18 < CIMA + f * C < y_minima + 12]
            partes += [hueco(c, filas[c]), celda(c - 1, filas[c] - 1, 3, 3, p["texto"]), celda(c, filas[c], 1, 1, p["fondo"])]
        if actual:
            partes.append(celda(actual - 1, filas[actual] - 1, 3, 3, p["acento"]))
        return "".join(partes) + minima + rotulo(tr("Máxima"), alta, True)[2] + self.soles()

    def sol(self):
        """Horas de salida y puesta. Si no sale, las dos son iguales; si no se pone, hay 24 entre ellas."""
        diario = self.datos["daily"]
        medianoche = datetime.fromisoformat(diario["time"][self.dia])
        return [(datetime.fromisoformat(diario[c][self.dia]) - medianoche).total_seconds() / 3600 for c in ("sunrise", "sunset")]

    def soles(self):
        """El sol sale y se pone al pie de la loma, justo donde empieza y acaba la luz. No llevan nombre: ahí no cabe."""
        l, (sale, se_pone) = self.l, self.sol()
        if not 0 < se_pone - sale < 24:
            return l.texto(ANCHO // 2, SOLES + 18, tr("El sol no se pone en todo el día") if se_pone > sale else tr("El sol no sale en todo el día"), "apagado", 16, lado="middle")
        a, b = (redondo(h / 24 * COLUMNAS) * C for h in (sale, se_pone))
        dentro = b - a >= 144  # con 8 horas de luz caben las dos horas entre los soles; con menos, van por fuera
        if b - a < 32:  # casi noche polar: que no se pisen
            a = (a + b) // 2 // C * C - 16
            b = a + 32
        a, b = max(12, a), min(ANCHO - 12, b)
        lados = ((20, "start"), (-20, "end")) if dentro else ((-20, "end"), (20, "start"))
        partes = []
        for x, campo, dibujo, (dx, lado) in zip((a, b), ("sunrise", "sunset"), ("amanecer", "atardecer"), lados):
            partes += [icono(f"cielo-{dibujo}", x - 12, SOLES, 1.6), l.texto(x + dx, SOLES + 18, self.datos["daily"][campo][self.dia][-5:], letra=16, peso=700, lado=lado)]
        return "".join(partes)

    def pie(self):
        """Las horas, que valen para la loma y para la lluvia."""
        l = self.l
        partes = [l.texto(n * ANCHO // 4, 392, f"{n * 6:02}:00", "apagado", 16, lado=lado)
                  for n, lado in enumerate(("start", "middle", "middle", "middle", "end"))]
        return "".join(partes)


def cinco_dias(datos, primero, l):
    """Un día por fila: cielo, lluvia si es fácil que caiga, y de la mínima a la máxima en una escala común."""
    p, diario = l.p, datos["daily"]
    dias = range(primero, min(primero + 5, len(diario["time"]) - 1))
    if not dias:
        return ""
    minimas, maximas = diario["temperature_2m_min"], diario["temperature_2m_max"]
    menor, mayor = min(minimas[d] for d in dias), max(maximas[d] for d in dias)
    if mayor - menor < 10:
        menor = (menor + mayor) / 2 - 5
        mayor = menor + 10
    partes = []
    for n, d in enumerate(dias):
        horas, y = [en_hora(datos, d * 24 + h) for h in range(24)], 172 + n * 44
        dibujo, nombre = general(horas)
        lluvia = max(h["lluvia"] for h in horas)
        empieza, acaba = (redondo((v - menor) / (mayor - menor) * 20) for v in (minimas[d], maximas[d]))
        empieza = min(empieza, acaba - 2, 18)
        partes += [l.texto(0, y + 28, DIAS[datetime.fromisoformat(diario["time"][d]).weekday()]), icono(f"cielo-{dibujo}", 96, y + 4, 2.4),
                   l.texto(140, y + (19 if lluvia >= 30 else 28), nombre, "apagado"),
                   l.texto(296, y + 28, grados(minimas[d]), "apagado", lado="end"),
                   rect(304, y + 18, 80, 8, mezcla(p["fondo"], p["superficie"], 0.45)), rect(304 + empieza * C, y + 18, max(2, acaba - empieza) * C, 8, p["apagado"]),
                   l.texto(ANCHO, y + 28, grados(maximas[d]), peso=700, lado="end")]
        if lluvia >= 30:
            partes += [gota(140, y + 27.2, l, AZUL, GOTITA), l.texto(153, y + 39, f"{lluvia}%", "azul", 16, 700)]
    return "".join(partes)


def el_dia(datos, momento, ahora, hoy, vista, l):
    """vista: 0 es hoy y 1, mañana."""
    # La columna de textos no se mueve al recorrer el día: deja sitio a la temperatura más ancha de las dos vistas
    vistas = [momento["temperature_2m"], *datos["hourly"]["temperature_2m"][hoy * 24:(hoy + 2) * 24]]
    ancha = max(sum({"1": 16, "−": 24}.get(letra, 28) for letra in grados(t)) for t in vistas)
    return Dia(datos, hoy + vista, None if vista else ahora, momento, 76 + ancha + 16, l)


def panel(datos, momento, ahora, ciudad, nota="", alerta=False, hoy=0, vista=0):
    """datos: la respuesta de Open-Meteo. momento: el tiempo de ahora. ahora: la hora de la ciudad, de 0 a 24.
    hoy: qué día de los guardados es hoy. vista: 0, hoy; 1, mañana; 2, los próximos cinco días."""
    l = Lapiz(azul=AZUL)
    caben = int((ANCHO - len(nota) * 8.6 - 16 * bool(nota)) / 11.2)  # una letra de píxeles a este tamaño mide 11,2
    if len(ciudad) > caben:
        ciudad = ciudad[:caben - 1].rstrip() + "…"
    dia = el_dia(datos, momento, ahora, hoy, vista % 2, l)
    partes = [l.pixeles(0, 24, html.escape(ciudad)), l.texto(ANCHO, 24, nota, "alerta" if alerta else "apagado", 16, lado="end"), dia.cabecera()]
    return hoja(ANCHO, ALTO, partes + ([cinco_dias(datos, hoy + 1, l)] if vista == 2 else [dia.lluvia(), dia.grafico(), dia.pie()]))


# --- Las 24 horas, para seguir al ratón -------------------------------------
# En la tira, de arriba abajo, la cabecera y la frase de cada hora; al final, en fila, las 24 columnas del gráfico
CABECERA, FRASE, COLUMNA = (0, 36, ANCHO, 80), (0, 312, ANCHO, 24), (None, CIMA, 20, LLUVIA + NIVELES * C - CIMA)  # x, y, ancho, alto
ANCHO_TIRA, ALTO_TIRA = 24 * COLUMNA[2], 24 * (CABECERA[3] + FRASE[3]) + COLUMNA[3]


def columna_x(hora):
    return max(0, (ranura(hora) - 1) * C)


def tira(datos, momento, ahora, hoy=0, vista=0):
    l = Lapiz(azul=AZUL)
    dia = el_dia(datos, momento, ahora, hoy, vista, l)

    def trozo(x, y, contenido, x0, y0, ancho, alto):
        return (f'<svg x="{x}" y="{y}" width="{ancho}" height="{alto}" viewBox="{x0} {y0} {ancho} {alto}">'
                f'{rect(x0, y0, ancho, alto, l.p["fondo"])}{contenido}</svg>')

    partes = []
    for h in range(24):
        y = h * (CABECERA[3] + FRASE[3])
        partes += [trozo(0, y, dia.cabecera(h), *CABECERA), trozo(0, y + CABECERA[3], dia.lluvia(h), *FRASE),
                   trozo(h * COLUMNA[2], ALTO_TIRA - COLUMNA[3], dia.grafico(h), columna_x(h), *COLUMNA[1:])]
    return hoja(ANCHO_TIRA, ALTO_TIRA, partes)


def estilos_tira():
    """Las reglas CSS que enseñan el trozo de cada hora: la clase h16 es las 16:00."""
    reglas = [f"#tira-cabecera, #tira-frase, #tira-columna {{ background-size: {ANCHO_TIRA}px {ALTO_TIRA}px; background-repeat: no-repeat; }}",
              f"#tira-columna {{ min-width: {COLUMNA[2]}px; }}"]  # así el margen se suma al ancho, en vez de comérselo
    for h in range(24):
        y = h * (CABECERA[3] + FRASE[3])
        reglas += [f"#tira-cabecera.h{h} {{ background-position: 0 -{y}px; }}", f"#tira-frase.h{h} {{ background-position: 0 -{y + CABECERA[3]}px; }}",
                   f"#tira-columna.h{h} {{ background-position: -{h * COLUMNA[2]}px -{ALTO_TIRA - COLUMNA[3]}px; margin-left: {columna_x(h)}px; }}"]
    return "\n".join(reglas)


# --- El icono que se mueve ---------------------------------------------------
# Otra tira: una fila por cielo y, en cada fila, sus fotogramas. El primero es el icono quieto, así que empieza sin salto
VIVO, PASO = (0, 40, 60), 200  # x, y, lado; y milisegundos por fotograma
PASOS = 48  # se mueve unos 10 segundos y descansa. Es múltiplo de 16, 12 y 6: todos acaban en el primer fotograma


def fotogramas():
    """De cada cielo, cuántos fotogramas tiene. Los dibuja theme/barra/dibujar.js."""
    nombres = dict.fromkeys(n for _, dia, noche, _ in CIELOS for n in (dia, noche))
    return {n: int(re.search(r'width="(\d+)"', (ESTADO / f"barra/vivo-{n}.svg").read_text())[1]) // 48 for n in nombres}


def vivos(cuantos):
    lado, ancho = VIVO[2], VIVO[2] * max(cuantos.values())
    return hoja(ancho, lado * len(cuantos), [rect(0, 0, ancho, lado * len(cuantos), Lapiz().p["fondo"])]
                + [icono(f"vivo-{n}", 0, fila * lado) for fila, n in enumerate(cuantos)])


def estilos_vivos(cuantos, archivo):
    """La clase lluvia-3 enseña el cuarto fotograma de la lluvia."""
    lado = VIVO[2]
    return "\n".join([f'#vivo {{ background-image: url("{archivo}"); background-size: {lado * max(cuantos.values())}px {lado * len(cuantos)}px; background-repeat: no-repeat; }}']
                     + [f"#vivo.{n}-{i} {{ background-position: -{i * lado}px -{fila * lado}px; }}" for fila, (n, total) in enumerate(cuantos.items()) for i in range(total)])


def cielos(datos, momento, ahora, hoy=0, vista=0):
    """El dibujo de cada hora del día que se ve; el último, en -1, es el de ahora."""
    dias = [cielo(en_hora(datos, (hoy + vista) * 24 + h))[0] for h in range(24)] + [cielo(momento)[0]]
    if not vista:
        dias[int(ahora)] = dias[-1]
    return dias


def vacio(mensaje, consejo):
    """Lo que se ve sin datos: el perro dormido y qué hacer."""
    l, centro = Lapiz(), ANCHO // 2
    return hoja(ANCHO, ALTO_VACIO, [icono("impar-duerme", centro - 40, 12), l.texto(centro, 108, mensaje, peso=700, lado="middle"),
                                    l.texto(centro, 136, consejo, "apagado", lado="middle")])
