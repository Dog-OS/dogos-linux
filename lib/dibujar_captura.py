"""El editor de las capturas: flechas, trazos, marcos, textos, cuadros que tapan y pegatinas. Lo abre dogos-captura.

Todo se guarda como una lista de piezas, en píxeles de la imagen, y se dibuja encima cada vez: por eso se puede deshacer, y la
imagen sale a su tamaño aunque en pantalla se vea reducida. La rueda cambia el tamaño de la pieza que hay bajo el ratón.
"""
import math
from pathlib import Path

import cairo
import captura
from idioma import tr
from panel import COMUN, poner_estilo

COLORES = ("#ff4d4d", "#ffd23f", "#3ecf6a", "#3aa0ff", "#ffffff", "#15181f")
EMOJIS = ("👍", "👏", "😂", "😍", "😮", "🤔", "🎉", "🔥", "👀", "✅", "❌")
# Las de DogOS y las tuyas: cualquier PNG, SVG o WebP que dejes en esa carpeta
PEGATINAS = (Path(__file__).resolve().parents[1] / "theme/pegatinas", Path.home() / ".config/dogos/pegatinas")
CUADRO = 16  # píxeles de cada cuadro al tapar: con menos, un texto se podría adivinar

CSS = COMUN + """
window { background: @fondo; }
#barra { padding: 8px; }
#aviso { font-size: 16px; }
#pegatinas { padding: 0 8px 8px 8px; }
button.pegatina { background: none; padding: 0; border-bottom: 4px solid transparent; border-radius: 4px; }
button.pegatina:hover { background: @superficie; }
button.pegatina.puesta { background: @superficie; border-color: @acento; }
button.color { min-width: 28px; min-height: 28px; padding: 0; border: 4px solid @fondo; border-radius: 14px; }
button.color.puesto { border-color: @texto; }
button.c5 { box-shadow: inset 0 0 0 2px @apagado; }
entry { background: @fondo; color: @texto; border: 2px solid @acento; border-radius: 4px; padding: 4px 8px; }
""" + "".join(f"button.c{i}, button.c{i}:hover {{ background: {c}; }}\n" for i, c in enumerate(COLORES))


def rgb(c, a=1):
    return (*(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)), a)


def abrir(archivo):
    import gi
    gi.require_version("Gdk", "3.0")
    gi.require_version("Gtk", "3.0")
    gi.require_version("PangoCairo", "1.0")
    from gi.repository import Gdk, GdkPixbuf, GLib, Gtk, Pango, PangoCairo
    GLib.set_prgname("dogos-captura")  # la regla de Hyprland que la hace flotar busca este nombre
    poner_estilo(Gtk, Gdk, CSS)

    imagen = cairo.ImageSurface.create_from_png(str(archivo))
    ANCHO, ALTO = imagen.get_width(), imagen.get_height()
    monitor = Gdk.Display.get_default().get_primary_monitor() or Gdk.Display.get_default().get_monitor(0)
    zona = monitor.get_geometry()
    escala = next((p["scale"] for p in captura.hypr("monitors") if p["focused"]), 1)
    z = min(1 / escala, zona.width * 0.9 / ANCHO, (zona.height - 240) / ALTO)
    grosor = max(5, round(min(ANCHO, ALTO) / 160))

    piezas, ahora = [], {"modo": "flecha", "color": COLORES[0], "haciendo": None, "mueve": None, "pegatina": None, "texto": None}
    dibujos = {}

    # ---- Dibujar
    def disposicion(cr, texto, alto, letra="Noto Sans Bold"):
        d = PangoCairo.create_layout(cr)
        f = Pango.FontDescription(letra)
        f.set_absolute_size(alto * Pango.SCALE)
        d.set_font_description(f)
        d.set_text(texto, -1)
        return d

    def pegar(cr, p):
        x, y, t = p["x"], p["y"], p["alto"]
        if isinstance(p["que"], str):
            d = disposicion(cr, p["que"], t * 0.8, "Noto Color Emoji")
            w, h = d.get_pixel_size()
            cr.move_to(x - w / 2, y - h / 2)
            PangoCairo.show_layout(cr, d)
            p["caja"] = (x - w / 2, y - h / 2, w, h)
            return
        if p["que"] not in dibujos:
            b = GdkPixbuf.Pixbuf.new_from_file(str(p["que"]))
            dibujos[p["que"]] = Gdk.cairo_surface_create_from_pixbuf(b, 1, None)
        s = dibujos[p["que"]]
        k = t / s.get_height()
        w = s.get_width() * k
        cr.save()
        cr.translate(x - w / 2, y - t / 2)
        cr.scale(k, k)
        cr.set_source_surface(s, 0, 0)
        if p["que"].suffix == ".svg":
            cr.get_source().set_filter(cairo.FILTER_NEAREST)  # píxeles nítidos
        cr.paint()
        cr.restore()
        p["caja"] = (x - w / 2, y - t / 2, w, t)

    def tapar(cr, p):
        x, y, w, h = recta(p)
        x, y, w, h = int(max(0, x)), int(max(0, y)), int(min(w, ANCHO - max(0, x))), int(min(h, ALTO - max(0, y)))
        if w < 2 or h < 2:
            return
        m, n = max(1, math.ceil(w / CUADRO)), max(1, math.ceil(h / CUADRO))
        chica = cairo.ImageSurface(cairo.FORMAT_RGB24, m, n)
        c = cairo.Context(chica)
        c.scale(m / w, n / h)
        c.set_source_surface(imagen, -x, -y)
        c.get_source().set_filter(cairo.FILTER_BEST)
        c.paint()
        cr.save()
        cr.rectangle(x, y, w, h)
        cr.clip()
        cr.translate(x, y)
        cr.scale(w / m, h / n)
        cr.set_source_surface(chica, 0, 0)
        cr.get_source().set_filter(cairo.FILTER_NEAREST)
        cr.paint()
        cr.restore()

    def recta(p):
        (a, b), (c, d) = p["a"], p["b"]
        return min(a, c), min(b, d), abs(a - c), abs(b - d)

    def linea(cr, p, camino):
        """Con un borde suave por detrás, para que se vea sobre cualquier fondo."""
        contorno = "#ffffff" if p["color"] == COLORES[-1] else "#000000"
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        for tono, ancho in ((rgb(contorno, 0.45), grosor + 4), (rgb(p["color"]), grosor)):
            cr.set_source_rgba(*tono)
            cr.set_line_width(ancho)
            camino()
            cr.stroke()

    def pintar_pieza(cr, p):
        t = p["t"]
        if t == "flecha":
            (a, b), (c, d) = p["a"], p["b"]
            g, punta = math.atan2(d - b, c - a), min(grosor * 5, math.hypot(c - a, d - b) * 0.6)

            def camino():
                cr.move_to(a, b)
                cr.line_to(c, d)
                for lado in (2.55, -2.55):
                    cr.move_to(c, d)
                    cr.line_to(c + punta * math.cos(g + lado), d + punta * math.sin(g + lado))
            linea(cr, p, camino)
        elif t == "lapiz":
            def camino():
                cr.move_to(*p["puntos"][0])
                for q in p["puntos"][1:] or p["puntos"]:
                    cr.line_to(*q)
            linea(cr, p, camino)
        elif t == "marco":
            linea(cr, p, lambda: cr.rectangle(*recta(p)))
        elif t == "pixelar":
            tapar(cr, p)
        elif t == "letra":
            d = disposicion(cr, p["texto"], p["alto"])
            w, h = d.get_pixel_size()
            cr.move_to(p["x"], p["y"])
            PangoCairo.layout_path(cr, d)
            cr.set_line_join(cairo.LINE_JOIN_ROUND)
            cr.set_line_width(max(4, p["alto"] / 7))
            cr.set_source_rgba(*rgb("#ffffff" if p["color"] == COLORES[-1] else "#15181f"))
            cr.stroke_preserve()
            cr.set_source_rgba(*rgb(p["color"]))
            cr.fill()
            p["caja"] = (p["x"], p["y"], w, h)
        elif t == "pegatina":
            pegar(cr, p)

    def pintar_todo(cr):
        cr.set_source_surface(imagen, 0, 0)
        cr.paint()
        # Lo tapado, primero: si no, borraría lo dibujado encima
        for p in sorted(piezas + ([ahora["haciendo"]] if ahora["haciendo"] else []), key=lambda p: p["t"] != "pixelar"):
            pintar_pieza(cr, p)

    # ---- La ventana
    v = Gtk.Window(title=tr("Dibujar en la captura"))
    v.set_resizable(False)
    v.connect("destroy", Gtk.main_quit)
    todo = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
    barra = Gtk.Box(spacing=4)
    pregunta = Gtk.Box(spacing=4)
    arriba = Gtk.Stack(name="barra")  # las herramientas o, al salir sin copiar, la pregunta en su sitio
    arriba.add_named(barra, "barra")
    arriba.add_named(pregunta, "pregunta")
    todo.add(arriba)
    fila_pegatinas = Gtk.FlowBox(name="pegatinas", selection_mode=Gtk.SelectionMode.NONE, max_children_per_line=30, no_show_all=True)
    todo.add(fila_pegatinas)
    lienzo = Gtk.DrawingArea()
    lienzo.set_size_request(round(ANCHO * z), round(ALTO * z))
    lienzo.add_events(Gdk.EventMask.BUTTON_PRESS_MASK | Gdk.EventMask.BUTTON_RELEASE_MASK | Gdk.EventMask.POINTER_MOTION_MASK | Gdk.EventMask.SCROLL_MASK)
    hoja = Gtk.Fixed(halign=Gtk.Align.CENTER, margin_bottom=8)
    hoja.put(lienzo, 0, 0)
    todo.add(hoja)

    def boton(signo, ayuda, accion, texto=None):
        b = Gtk.Button(relief=Gtk.ReliefStyle.NONE, can_focus=False, tooltip_text=ayuda)
        b.set_size_request(40 if not texto else -1, 40)
        d = Gtk.Box(spacing=8, halign=Gtk.Align.CENTER, valign=Gtk.Align.CENTER)
        s = Gtk.Box(width_request=24, height_request=24)
        for c in ("signo", signo):
            s.get_style_context().add_class(c)
        d.add(s)
        if texto:
            d.add(Gtk.Label(label=texto))
        else:
            b.get_style_context().add_class("solo")
        b.add(d)
        b.connect("clicked", lambda *_: accion())
        return b

    def marcar(b, si, clase="si"):
        (b.get_style_context().add_class if si else b.get_style_context().remove_class)(clase)

    modos, tintas = {}, []

    def elegir(modo):
        acabar_texto()
        ahora["modo"] = modo
        for m, b in modos.items():
            marcar(b, m == modo)
        fila_pegatinas.set_visible(modo == "pegatina")
        mano = {"letra": "text", "pegatina": "default"}.get(modo, "crosshair")
        if lienzo.get_window():
            lienzo.get_window().set_cursor(Gdk.Cursor.new_from_name(v.get_display(), mano))

    for modo, ayuda in (("flecha", tr("Flecha")), ("lapiz", tr("Lápiz")), ("marco", tr("Marco")), ("letra", tr("Texto")), ("pixelar", tr("Tapar")), ("pegatina", tr("Pegatinas"))):
        modos[modo] = boton(modo, ayuda, lambda m=modo: elegir(m))
        barra.add(modos[modo])

    def tenir(i):
        ahora["color"] = COLORES[i]
        for n, b in enumerate(tintas):
            marcar(b, n == i, "puesto")
        if ahora["texto"]:
            ahora["texto"]["color"] = COLORES[i]
    for i in range(len(COLORES)):
        b = Gtk.Button(relief=Gtk.ReliefStyle.NONE, can_focus=False, valign=Gtk.Align.CENTER, margin_start=8 if not i else 0)
        for c in ("color", f"c{i}"):
            b.get_style_context().add_class(c)
        b.connect("clicked", lambda _, i=i: tenir(i))
        tintas.append(b)
        barra.add(b)
    barra.add(boton("deshacer", tr("Deshacer"), lambda: deshacer()))
    barra.pack_end(boton("guardar", None, lambda: terminar(True), tr("Guardar")), False, False, 0)
    marcar(barra.get_children()[-1], True)
    barra.pack_end(boton("copiar", None, lambda: terminar(False), tr("Copiar")), False, False, 0)
    aviso = Gtk.Label(name="aviso")
    pregunta.pack_start(aviso, False, False, 8)
    for texto, accion in ((tr("Salir"), v.destroy), (tr("Seguir dibujando"), lambda: arriba.set_visible_child_name("barra"))):
        b = Gtk.Button(label=texto, relief=Gtk.ReliefStyle.NONE, can_focus=False)
        b.set_size_request(-1, 40)
        b.connect("clicked", lambda _, a=accion: a())
        pregunta.pack_end(b, False, False, 0)
    marcar(b, True)  # destaca el que no pierde nada

    def avisar(texto):
        aviso.set_text(texto)
        arriba.set_visible_child_name("pregunta")

    def coger(que, b):
        ahora["pegatina"] = que
        for otro in fila_pegatinas.get_children():
            marcar(otro.get_child(), otro.get_child() is b, "puesta")
    def muestra_de(q):
        """Alto en la lista. Las de DogOS, con la celda de todas igual: 3 píxeles de la pantalla."""
        if isinstance(q, str) or q.parent != PEGATINAS[0]:
            return 32
        return GdkPixbuf.Pixbuf.get_file_info(str(q))[2] / 8 * 3 / escala
    lista = [a for c in PEGATINAS if c.is_dir() for a in sorted(c.iterdir()) if a.suffix.lower() in (".svg", ".png", ".webp")]
    for que in (*lista, *EMOJIS):
        b = Gtk.Button(relief=Gtk.ReliefStyle.NONE, can_focus=False)
        b.set_size_request(44, 44)
        b.get_style_context().add_class("pegatina")
        muestra = Gtk.DrawingArea()
        muestra.connect("draw", lambda _, cr, q=que: pegar(cr, {"que": q, "x": 22, "y": 20, "alto": muestra_de(q)}))
        b.add(muestra)
        b.connect("clicked", lambda b, q=que: coger(q, b))
        b.show_all()
        fila_pegatinas.add(b)
    fila_pegatinas.show_all()
    coger(lista[0] if lista else EMOJIS[0], fila_pegatinas.get_children()[0].get_child())

    # ---- El ratón y el teclado
    lienzo.connect("draw", lambda _, cr: (cr.scale(z, z), pintar_todo(cr)) and False)

    def debajo(x, y):
        """El texto o la pegatina que hay en ese punto: se arrastra en vez de poner otra."""
        for p in reversed(piezas):
            if "caja" in p and p["caja"][0] <= x <= p["caja"][0] + p["caja"][2] and p["caja"][1] <= y <= p["caja"][1] + p["caja"][3]:
                return p
        return None

    def pulsa(_, e):
        if e.button != 1 or e.type != Gdk.EventType.BUTTON_PRESS:
            return
        arriba.set_visible_child_name("barra")
        x, y, modo = e.x / z, e.y / z, ahora["modo"]
        if ahora["texto"]:
            return acabar_texto()
        if modo in ("letra", "pegatina") and (p := debajo(x, y)):
            ahora["mueve"] = (p, p["x"] - x, p["y"] - y)
        elif modo == "letra":
            escribir(x, y)
        elif modo == "pegatina":
            piezas.append({"t": "pegatina", "que": ahora["pegatina"], "x": x, "y": y, "alto": max(48, min(ANCHO, ALTO) / 6)})
            ahora["mueve"] = (piezas[-1], 0, 0)
        elif modo == "lapiz":
            ahora["haciendo"] = {"t": "lapiz", "puntos": [(x, y)], "color": ahora["color"]}
        else:
            ahora["haciendo"] = {"t": modo, "a": (x, y), "b": (x, y), "color": ahora["color"]}
        lienzo.queue_draw()

    def arrastra(_, e):
        x, y = e.x / z, e.y / z
        if h := ahora["haciendo"]:
            if h["t"] == "lapiz":
                h["puntos"].append((x, y))
            else:
                h["b"] = (x, y)
        elif ahora["mueve"]:
            p, dx, dy = ahora["mueve"]
            p["x"], p["y"] = x + dx, y + dy
        else:
            return
        lienzo.queue_draw()

    def suelta(*_):
        h = ahora["haciendo"]
        if h and (h["t"] == "lapiz" or math.dist(h["a"], h["b"]) > 6):  # un clic sin arrastrar no deja nada
            piezas.append(h)
        ahora["haciendo"] = ahora["mueve"] = None
        lienzo.queue_draw()

    def rueda(_, e):
        if p := debajo(e.x / z, e.y / z):
            _, _, dy = e.get_scroll_deltas() if e.direction == Gdk.ScrollDirection.SMOOTH else (0, 0, -1 if e.direction == Gdk.ScrollDirection.UP else 1)
            p["alto"] = max(16, min(ALTO, p["alto"] * (1 - 0.1 * max(-1, min(1, dy)))))
            lienzo.queue_draw()

    def escribir(x, y):
        campo = Gtk.Entry(placeholder_text=tr("Escribe y pulsa Intro"), width_chars=22)
        ahora["texto"] = {"t": "letra", "x": x, "y": y, "alto": max(24, min(ANCHO, ALTO) / 18), "color": ahora["color"], "campo": campo}
        hoja.put(campo, max(0, min(round(x * z), round(ANCHO * z) - 300)), max(0, min(round(y * z), round(ALTO * z) - 44)))
        campo.connect("activate", lambda *_: acabar_texto())
        campo.show()
        campo.grab_focus()

    def acabar_texto(vale=True):
        if not (t := ahora["texto"]):
            return
        ahora["texto"] = None
        campo = t.pop("campo")
        t["texto"] = campo.get_text().strip()
        campo.destroy()
        if vale and t["texto"]:
            piezas.append(t)
        lienzo.queue_draw()

    def deshacer():
        acabar_texto(False)
        if piezas:
            piezas.pop()
        lienzo.queue_draw()

    def terminar(guardada):
        acabar_texto()
        final = cairo.ImageSurface(cairo.FORMAT_RGB24, ANCHO, ALTO)
        pintar_todo(cairo.Context(final))
        nuevo = captura.nueva("png")
        final.write_to_png(str(nuevo))
        captura.copiar(nuevo)
        if guardada:
            try:
                captura.guardar(nuevo)
            except OSError:
                return avisar(tr("No se ha podido guardar, pero está copiada"))
        v.destroy()

    def al_cerrar(*_):
        """Con algo dibujado, pregunta una vez; a la segunda, se cierra."""
        if piezas and arriba.get_visible_child_name() == "barra":
            avisar(tr("¿Salir sin copiar el dibujo?"))
            return True
        return False

    def tecla(_, e):
        control, letra = e.state & Gdk.ModifierType.CONTROL_MASK, Gdk.keyval_name(Gdk.keyval_to_lower(e.keyval))
        if letra == "Escape":
            if ahora["texto"]:
                acabar_texto(False)
            elif not al_cerrar():
                v.destroy()
            return True
        if ahora["texto"] or not control:
            return False
        accion = {"z": deshacer, "c": lambda: terminar(False), "s": lambda: terminar(True)}.get(letra)
        return bool(accion and (accion(), True))
    lienzo.connect("button-press-event", pulsa)
    lienzo.connect("motion-notify-event", arrastra)
    lienzo.connect("button-release-event", suelta)
    lienzo.connect("scroll-event", rueda)
    v.connect("key-press-event", tecla)
    v.connect("delete-event", al_cerrar)
    v.add(todo)
    v.show_all()
    tenir(0)
    elegir("flecha")
    Gtk.main()
