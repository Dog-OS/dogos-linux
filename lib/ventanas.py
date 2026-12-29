"""La vista de ventanas abiertas (dogos-windows). Se queda cargada y dormida hasta que le llega un recado.

Primero se ven los nombres, y las fotos entran según llegan. Nada cambia de sitio: ni al buscar, ni al llegar una foto.
"""
import ctypes
import gc
import os
import re
import shutil
import socket
import subprocess
import tempfile
import threading
import traceback
import unicodedata
from pathlib import Path

import gi

gi.require_version("Gdk", "3.0")
gi.require_version("Gtk", "3.0")
gi.require_version("GtkLayerShell", "0.1")
from gi.repository import Gdk, GLib, Gtk, GtkLayerShell, Pango  # noqa: E402

import programas  # noqa: E402
from idioma import tr  # noqa: E402
from panel import BASE, COMUN, reducir  # noqa: E402

ESTADO = Path.home() / ".local/state/dogos"
# Medidas en píxeles lógicos, en múltiplos de 4 para que las casetas y los bordes salgan nítidos
BORDE, ARRIBA, ABAJO = 32, 80, 20          # márgenes; arriba va el buscador
ENTRE, GRUPO, FILA, CABEZA = 12, 32, 20, 44  # entre tarjetas, entre escritorios, entre filas, y la caseta con su nombre
MINIMA = 84                                 # alto de la foto más pequeña que aún se reconoce
AYUDA = (tr("Enter"), tr("abre")), ("Tab", tr("pasa a la siguiente")), (tr("Esc"), tr("cierra"))
MAGICO = 10 ** 6                            # el escritorio oculto, el último


def llano(texto):
    """Sin mayúsculas ni acentos: "musica" encuentra "Música"."""
    return "".join(c for c in unicodedata.normalize("NFD", texto.casefold()) if not unicodedata.combining(c))


def subrayar(texto, busca):
    """Lo que coincide con lo buscado, para que se vea por qué ha salido."""
    marcas = Pango.AttrList()
    letras = [(l, i) for i, c in enumerate(texto) for l in llano(c)]  # cada letra sin acento, y de cuál salió
    plano = "".join(l for l, _ in letras)
    for b in busca:
        if (i := plano.find(b)) >= 0:
            raya = Pango.attr_underline_new(Pango.Underline.SINGLE)
            raya.start_index = len(texto[:letras[i][1]].encode())  # Pango cuenta en bytes
            raya.end_index = len(texto[:letras[i + len(b) - 1][1] + 1].encode())
            marcas.insert(raya)
    return marcas


def repartir(cuantas, ancho, alto):
    """Cómo colocar los escritorios, dados sus números de ventanas: la foto más grande con la que cabe todo.

    Un escritorio no se parte entre dos filas salvo que él solo no quepa en una. Devuelve las filas, con trozos
    (escritorio, desde, hasta), y las medidas de la tarjeta. Si ni las pequeñas caben, se baja con dos dedos.
    """
    mejor = None
    for k in range(1, 9):  # tarjetas por fila
        filas, n = [[]], 0
        for g, total in enumerate(cuantas):
            for i in range(0, total, k):
                son = min(k, total - i)
                if n and (n + son > k or i):
                    filas.append([])
                    n = 0
                filas[-1].append((g, i, i + son))
                n += son
        cabe = min((ancho - 2 * BORDE - (len(f) - 1) * GRUPO - (sum(b - a for _, a, b in f) - len(f)) * ENTRE) / max(sum(b - a for _, a, b in f), k) for f in filas)
        chica = cabe < 240
        pie, w = (80 if chica else 92), min(600, int(cabe / 4) * 4)
        con_cabeza = sum(f[0][1] == 0 for f in filas)
        libre = (alto - ARRIBA - ABAJO - (len(filas) - 1) * FILA - con_cabeza * CABEZA) / len(filas) - pie - 16
        h = int(min(libre, (w - 16) * 0.8) / 4) * 4
        area = (w - 16) * h if h >= MINIMA else -len(filas)
        if not mejor or area > mejor["area"]:
            mejor = {"filas": filas, "w": w, "h": max(h, MINIMA), "pie": pie, "chica": chica, "area": area}
    return mejor


class Vista:
    def __init__(self):
        Gtk.Settings.get_default().props.gtk_theme_name = "Adwaita"
        self.estilo = Gtk.CssProvider()
        Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), self.estilo, Gtk.STYLE_PROVIDER_PRIORITY_USER)
        self.colores = self.ventana = None
        self.turno = 0  # cada apertura tiene el suyo: una foto que llega tarde se tira
        self.memoria()
        self.orden, self.resto, self.espera = [v["address"] for v in programas.ventanas()], b"", None
        self.avisos = programas.conectar(".socket2.sock")
        GLib.io_add_watch(self.avisos.fileno(), GLib.PRIORITY_DEFAULT, GLib.IOCondition.IN | GLib.IOCondition.HUP, self.pasa_algo)
        # Una vuelta en vacío: deja cargadas las letras y los iconos, y la primera vez ya abre rápido
        self.vestir()
        prueba = Gtk.OffscreenWindow()
        prueba.add(Gtk.Label(label="Escritorio"))
        prueba.show_all()
        GLib.idle_add(lambda: prueba.destroy() and False)

    def memoria(self):
        """Las fotos de tus ventanas, en memoria y solo para ti. Se borran al cerrar la vista."""
        self.carpeta = Path(tempfile.mkdtemp(prefix="dogos-ventanas.", dir=os.environ["XDG_RUNTIME_DIR"]))

    def vestir(self):
        colores = (ESTADO / "colores.css").read_text()
        if colores != self.colores:  # cambió la estación o la letra
            self.estilo.load_from_data((colores + BASE + (COMUN + CSS).replace("ESTADO", str(ESTADO))).encode())
            self.colores = colores

    # ---- Qué ventana se usó antes. Al ir a otro escritorio, Hyprland enfoca un instante la última de allí, y luego la
    #      que se pidió: en su historial, "la anterior" sería una que nadie miró. Aquí solo cuentan las que duran

    def pasa_algo(self, *_):
        datos = self.avisos.recv(65536)
        *lineas, self.resto = (self.resto + datos).split(b"\n")
        for linea in lineas:
            if m := re.fullmatch(rb"activewindowv2>>([0-9a-f]+)", linea):
                if self.espera:
                    GLib.source_remove(self.espera)
                self.espera = GLib.timeout_add(250, self.usada, f"0x{m[1].decode()}")
        return bool(datos)

    def usada(self, direccion):
        self.espera = None
        self.orden = [direccion, *(d for d in self.orden if d != direccion)][:100]
        return False

    # ---- Los datos

    def leer(self, direccion=None):
        """Los escritorios con sus ventanas, en su orden. Con una dirección, solo las de su programa y su escritorio."""
        lugar = {d: i for i, d in enumerate(self.orden)}
        todas = sorted(programas.ventanas(), key=lambda v: (v["focusHistoryID"] != 0, lugar.get(v["address"], 100 + v["focusHistoryID"])))
        if direccion:
            una = next((v for v in todas if v["address"] == direccion), None)
            todas = [v for v in todas if una and (v["class"], v["workspace"]["name"]) == (una["class"], una["workspace"]["name"])]
        self.todas = []
        for uso, v in enumerate(todas):
            nombre, icono = programas.programa(v["class"])
            numero = v["workspace"].get("id", 0)  # el oculto (SUPER+S) no tiene número
            self.todas.append({"uso": uso, "direccion": v["address"], "id": v["stableId"], "nombre": nombre, "icono": icono,
                               "titulo": programas.titulo_limpio(v["title"], nombre, v["class"]), "aqui": v["focusHistoryID"] == 0,
                               "escritorio": numero if numero > 0 else MAGICO, "sitio": tuple(v["at"]), "grupo": v["grouped"]})
        # Dentro de un escritorio, como están en la pantalla: de izquierda a derecha y de arriba abajo
        # Las de un grupo están en el mismo sitio, una sobre otra: en el orden de sus pestañas
        self.todas.sort(key=lambda v: (v["escritorio"], v["sitio"], v["grupo"].index(v["direccion"]) if v["direccion"] in v["grupo"] else 0))
        numeros = sorted({v["escritorio"] for v in self.todas})
        return [(n, [v for v in self.todas if v["escritorio"] == n]) for n in numeros]

    # ---- La ventana

    def abrir(self, direccion=None):
        grupos = self.leer(direccion)
        if direccion and len(self.todas) < 2:  # una sola: no hace falta elegir
            for v in self.todas:
                programas.ir_a(v["direccion"])
            return
        self.vestir()
        self.turno += 1
        self.raton = None
        pantalla = next(m for m in programas.datos("monitors") if m["focused"])
        self.actual = MAGICO if pantalla["specialWorkspace"]["name"] else pantalla["activeWorkspace"]["id"]
        izquierda, arriba, derecha, abajo = pantalla["reserved"]  # lo que ocupa la barra
        largo, corto = pantalla["width"], pantalla["height"]
        if pantalla.get("transform", 0) % 2:
            largo, corto = corto, largo
        self.ancho, self.alto = int(largo / pantalla["scale"]) - izquierda - derecha, int(corto / pantalla["scale"]) - arriba - abajo
        self.visibles = sorted({1, 2, 3, 4, 5} | {w["id"] for w in programas.datos("workspaces") if w.get("id", 0) > 0 and w["monitor"] == pantalla["name"]})

        self.ventana = v = Gtk.Window(name="ventanas")
        GtkLayerShell.init_for_window(v)
        GtkLayerShell.set_namespace(v, "dogos-ventanas")
        GtkLayerShell.set_layer(v, GtkLayerShell.Layer.OVERLAY)
        GtkLayerShell.set_keyboard_mode(v, GtkLayerShell.KeyboardMode.EXCLUSIVE)
        for borde in (GtkLayerShell.Edge.TOP, GtkLayerShell.Edge.RIGHT, GtkLayerShell.Edge.BOTTOM, GtkLayerShell.Edge.LEFT):
            GtkLayerShell.set_anchor(v, borde, True)
        GtkLayerShell.set_exclusive_zone(v, 0)  # debajo de la barra, sin taparla
        v.connect("key-press-event", self.tecla)
        v.connect("button-press-event", lambda *_: self.cerrar())
        v.add(self.dibujar(grupos))
        por_uso = sorted(self.todas, key=lambda t: t["uso"])
        self.marcar(por_uso[1] if len(por_uso) > 1 else por_uso[0] if por_uso else None)
        v.show_all()
        self.buscador.grab_focus_without_selecting()
        for t in self.todas:
            threading.Thread(target=self.retratar, args=(t, self.turno), daemon=True).start()

    def cerrar(self):
        if self.ventana:
            self.ventana.destroy()
            self.ventana = None
            self.turno += 1
            for foto in self.carpeta.iterdir():
                foto.unlink(missing_ok=True)
            self.todas, self.elegida, self.rollo, self.buscador, self.pista, self.cuenta = [], None, None, None, None, None
            GLib.timeout_add(400, self.soltar, self.turno)
        return True

    def soltar(self, turno):
        """Devuelve al sistema la memoria de las fotos: Python y la biblioteca de C se la guardarían "por si acaso"."""
        if turno == self.turno:
            gc.collect()
            ctypes.CDLL(None).malloc_trim(0)
        return False

    def ir(self, t):
        self.cerrar()
        # Cuando la vista ya ha soltado el teclado: si no, Hyprland devolvería el foco a la ventana de antes
        Gdk.Display.get_default().sync()
        programas.ir_a(t["direccion"])

    def dibujar(self, grupos):
        r = repartir([len(vs) for _, vs in grupos], self.ancho, self.alto) if grupos else None
        self.medidas = r
        hoja = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        arriba = Gtk.Box(margin_start=BORDE, margin_end=BORDE, margin_top=24, height_request=44, spacing=12)
        busca = Gtk.Box(name="buscador", width_request=464, height_request=44, spacing=12, hexpand=False)
        lupa = Gtk.Box(width_request=24, height_request=24, valign=Gtk.Align.CENTER, margin_start=12)
        for clase in ("signo", "lupa"):
            lupa.get_style_context().add_class(clase)
        self.buscador = Gtk.Entry(has_frame=False)
        self.buscador.connect("changed", lambda *_: self.filtrar())
        # El texto de ayuda va aparte: el de GTK desaparece en cuanto se puede escribir, y aquí se puede desde el principio
        self.pista = Gtk.Label(label=tr("Escribe para buscar"), halign=Gtk.Align.START, margin_start=2)
        self.pista.get_style_context().add_class("apagado")
        campo = Gtk.Overlay()
        campo.add(self.buscador)
        campo.add_overlay(self.pista)
        campo.set_overlay_pass_through(self.pista, True)
        self.cuenta = Gtk.Label(margin_end=12)
        self.cuenta.get_style_context().add_class("chico")
        self.cuenta.get_style_context().add_class("apagado")
        for pieza, llena in ((lupa, False), (campo, True), (self.cuenta, False)):
            busca.pack_start(pieza, llena, llena, 0)
        arriba.pack_start(busca, False, False, 0)
        ayuda = Gtk.Box(spacing=8)
        for tecla, que in AYUDA:
            for texto, clase, hueco in ((tecla, "titulo", 12), (que, "apagado", 0)):
                e = Gtk.Label(label=texto, margin_start=hueco)
                e.get_style_context().add_class(clase)
                e.get_style_context().add_class("chico")
                ayuda.pack_start(e, False, False, 0)
        arriba.pack_end(ayuda, False, False, 0)
        hoja.pack_start(arriba, False, False, 0)
        lienzo = Gtk.Fixed(margin_top=ARRIBA - 68)
        if not grupos:
            nada = Gtk.Label(label=tr("No hay ventanas abiertas"), xalign=0.5)
            nada.get_style_context().add_class("titulo")
            nada.set_size_request(self.ancho, -1)
            lienzo.put(nada, 0, self.alto // 2 - ARRIBA - 24)
        else:
            y = 0
            for n, fila in enumerate(r["filas"]):
                x = BORDE
                cabeza = CABEZA if fila[0][1] == 0 else 0
                for g, desde, hasta in fila:
                    numero, vs = grupos[g]
                    largo = (hasta - desde) * (r["w"] + ENTRE) - ENTRE
                    if desde == 0:
                        self.cabecera(lienzo, numero, x, y, largo)
                    for i, t in enumerate(vs[desde:hasta]):
                        t.update(fila=n, x=x + i * (r["w"] + ENTRE), y=y + cabeza, tarjeta=self.tarjeta(t, r))
                        lienzo.put(t["tarjeta"], t["x"], t["y"])
                        if t["grupo"]:  # el color de los grupos, encima de sus tarjetas y sin cortarse entre ellas
                            sigue = i + 1 < hasta - desde and vs[desde + i + 1]["direccion"] in t["grupo"]
                            tramo = Gtk.Box(width_request=r["w"] + (ENTRE if sigue else 0), height_request=4)
                            tramo.get_style_context().add_class("grupo")
                            lienzo.put(tramo, t["x"], t["y"] - (12 if cabeza else 8))
                    x += largo + GRUPO
                y += cabeza + r["h"] + 16 + r["pie"] + FILA
        self.rollo = Gtk.ScrolledWindow(hscrollbar_policy=Gtk.PolicyType.NEVER, vexpand=True)
        self.rollo.add(lienzo)
        hoja.pack_start(self.rollo, True, True, 0)
        return hoja

    def cabecera(self, lienzo, numero, x, y, largo):
        aqui = numero == self.actual
        caseta = "caseta-luz"
        if aqui and numero in self.visibles:  # el perro que vive ahí en la barra
            caseta = "caseta-" + ("impar", "par")[self.visibles.index(numero) % 2]
        ancho = 40  # la caseta con perro es más ancha: el hueco es el mismo para que los nombres no se muevan
        casa = Gtk.Box(width_request=ancho, height_request=32)
        self.poner_fondo(casa, ESTADO / f"barra/{caseta}.svg", f"0 0 / {40 if aqui and numero in self.visibles else 32}px 32px")
        lienzo.put(casa, x, y)
        nombre = Gtk.Label(label=tr("Escritorio oculto") if numero == MAGICO else tr("Escritorio {n}").format(n=numero), xalign=0, ellipsize=Pango.EllipsizeMode.END, max_width_chars=1)
        nombre.set_size_request(largo - ancho - 8, 24)
        nombre.get_style_context().add_class("titulo")
        lienzo.put(nombre, x + ancho + 8, y + 4)
        raya = Gtk.Box(width_request=largo, height_request=4)
        raya.get_style_context().add_class("raya")
        lienzo.put(raya, x, y + 32)

    def tarjeta(self, t, r):
        """La foto, el programa con su icono de verdad, y el título."""
        zona = Gtk.EventBox(width_request=r["w"], height_request=r["h"] + 16 + r["pie"])
        zona.get_style_context().add_class("tarjeta")
        zona.connect("button-press-event", lambda _, e: e.button == 1 and (self.ir(t) or True))
        zona.add_events(Gdk.EventMask.POINTER_MOTION_MASK | Gdk.EventMask.ENTER_NOTIFY_MASK)
        for suceso in ("enter-notify-event", "motion-notify-event"):
            zona.connect(suceso, lambda _, e: self.senalar(t, e.x_root, e.y_root))
        f = Gtk.Fixed()
        dentro = r["w"] - 16
        t["foto"] = Gtk.Box(width_request=dentro, height_request=r["h"])
        t["foto"].get_style_context().add_class("foto")
        f.put(t["foto"], 8, 8)
        lado = 24 if r["chica"] else 32
        f.put(Gtk.Image(gicon=t["icono"], pixel_size=lado), 8, r["h"] + (14 if r["chica"] else 16))
        aqui = Gtk.Label(label=tr("Aquí") if r["chica"] else tr("Estás aquí")) if t["aqui"] else None
        hueco = 0
        if aqui:
            aqui.get_style_context().add_class("aqui")
            aqui.show()
            hueco = aqui.get_preferred_width()[1] + 8
            f.put(aqui, 8 + dentro - hueco + 8, r["h"] + (15 if r["chica"] else 21))
        nombre = Gtk.Label(label=t["nombre"], xalign=0, ellipsize=Pango.EllipsizeMode.END, max_width_chars=1)
        nombre.set_size_request(dentro - lado - 8 - hueco, -1)
        nombre.get_style_context().add_class("programa")
        f.put(nombre, 8 + lado + 8, r["h"] + (15 if r["chica"] else 21))
        titulo = Gtk.Label(label=t["titulo"], xalign=0, yalign=0, wrap=True, wrap_mode=Pango.WrapMode.WORD_CHAR, lines=2, ellipsize=Pango.EllipsizeMode.END, max_width_chars=1)
        titulo.set_size_request(dentro, -1)
        titulo.get_style_context().add_class("nombre")
        t["rotulo"] = titulo
        if r["chica"]:
            titulo.get_style_context().add_class("chico")
        f.put(titulo, 8, r["h"] + (39 if r["chica"] else 48))
        zona.add(f)
        return zona

    def poner_fondo(self, pieza, imagen, como):
        estilo = Gtk.CssProvider()
        estilo.load_from_data(f'* {{ background: url("{imagen}") no-repeat {como}; }}'.encode())
        pieza.get_style_context().add_provider(estilo, Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)

    # ---- Las fotos, cada una en su hilo

    def retratar(self, t, turno):
        ancho, alto = self.medidas["w"] - 16, self.medidas["h"]
        try:
            foto = subprocess.run(["grim", "-T", t["id"], "-t", "jpeg", "-q", "70", "-"], capture_output=True, timeout=3).stdout
        except (OSError, subprocess.TimeoutExpired):
            foto = b""
        destino = self.carpeta / f"{turno}-{t['uso']}.bmp"
        hecha = bool(foto) and turno == self.turno and reducir(foto, destino, ancho, alto)
        GLib.idle_add(self.llega, t, turno, destino if hecha else None)

    def llega(self, t, turno, foto):
        if turno != self.turno:  # la vista ya se cerró
            if foto:
                foto.unlink(missing_ok=True)
        elif foto:
            self.poner_fondo(t["foto"], foto, "0 0 / cover")  # desde arriba a la izquierda, que es por donde se reconoce
        else:  # las tapadas dentro de un grupo no se dejan retratar: su icono, en grande
            icono = Gtk.Image(gicon=t["icono"], pixel_size=min(96, self.medidas["h"] - 24), hexpand=True)
            t["foto"].add(icono)
            icono.show()
        return False

    # ---- Elegir

    def marcar(self, t, bajar=True):
        if getattr(self, "elegida", None) and self.elegida.get("tarjeta"):
            self.elegida["tarjeta"].get_style_context().remove_class("elegida")
        self.elegida = t
        if t:
            t["tarjeta"].get_style_context().add_class("elegida")
            barra, alto = self.rollo.get_vadjustment(), self.medidas["h"] + 16 + self.medidas["pie"]
            if bajar and barra.get_page_size() > 1:  # si hay que bajar, que se vea entera
                barra.clamp_page(t["y"] - CABEZA, t["y"] + alto + ABAJO)

    def valen(self):
        busca = llano(self.buscador.get_text()).split()
        return [t for t in self.todas if all(b in llano(f"{t['nombre']} {t['titulo']}") for b in busca)]

    def filtrar(self):
        """Lo que no coincide se apaga sin moverse de su sitio."""
        valen = self.valen()
        busca = llano(self.buscador.get_text()).split()
        for t in self.todas:
            t["rotulo"].set_attributes(subrayar(t["titulo"], busca))
            (t["tarjeta"].get_style_context().remove_class if t in valen else t["tarjeta"].get_style_context().add_class)("fuera")
        self.pista.set_visible(not self.buscador.get_text())
        self.cuenta.set_text(tr("{n} de {total}").format(n=len(valen), total=len(self.todas)) if self.buscador.get_text() else "")
        if self.elegida not in valen:
            self.marcar(min(valen, key=lambda t: (t["aqui"], t["uso"])) if valen else None)

    def senalar(self, t, x, y):
        """El ratón elige, pero solo cuando se mueve: al abrir, lo que tenga debajo por casualidad no cuenta."""
        self.raton = self.raton or (x, y)
        if abs(x - self.raton[0]) + abs(y - self.raton[1]) >= 4:
            self.raton = (x, y)
            if t is not self.elegida and t in self.valen():
                self.marcar(t, False)

    def pasar(self, paso):
        """Por uso: de la más reciente a la más antigua, y vuelta a empezar."""
        orden = sorted(self.valen(), key=lambda t: t["uso"])
        if orden:
            self.marcar(orden[(orden.index(self.elegida) + paso) % len(orden)] if self.elegida in orden else orden[0])

    def mover(self, dx, dy):
        """Con las flechas, como se ven dibujadas."""
        valen, e = self.valen(), self.elegida
        if not e or not valen:
            return
        if dx:
            orden = sorted(valen, key=lambda t: (t["fila"], t["x"]))
            i = orden.index(e) + dx
            return self.marcar(orden[i]) if 0 <= i < len(orden) else None
        filas = [t["fila"] for t in valen if (t["fila"] - e["fila"]) * dy > 0]
        if filas:
            fila = min(filas) if dy > 0 else max(filas)
            self.marcar(min((t for t in valen if t["fila"] == fila), key=lambda t: abs(t["x"] - e["x"])))

    def tecla(self, _, e):
        flechas = {Gdk.KEY_Left: (-1, 0), Gdk.KEY_Right: (1, 0), Gdk.KEY_Up: (0, -1), Gdk.KEY_Down: (0, 1)}
        if e.keyval == Gdk.KEY_Escape:
            if self.buscador.get_text():  # primero se borra lo escrito
                self.buscador.set_text("")
            else:
                self.cerrar()
        elif e.keyval in (Gdk.KEY_Return, Gdk.KEY_KP_Enter):
            if self.elegida:
                self.ir(self.elegida)
        elif e.keyval in (Gdk.KEY_Tab, Gdk.KEY_ISO_Left_Tab):
            self.pasar(-1 if e.keyval == Gdk.KEY_ISO_Left_Tab or e.state & Gdk.ModifierType.SHIFT_MASK else 1)
        elif e.keyval in flechas:
            self.mover(*flechas[e.keyval])
        else:
            return False  # lo demás, al buscador
        return True

    # ---- Los recados

    def recado(self, que):
        abierta = bool(self.ventana)
        if que == "cerrar":
            self.cerrar()
            return "si" if abierta else "no"
        if abierta:
            if que == "alternar":
                self.pasar(1)
            return "si"
        self.abrir(que if que.startswith("0x") else None)
        return "si"


def servir(buzon):
    vista = Vista()
    Path(buzon).unlink(missing_ok=True)
    escucha = socket.socket(socket.AF_UNIX)
    escucha.bind(buzon)
    os.chmod(buzon, 0o600)
    escucha.listen()

    def llaman(*_):
        with escucha.accept()[0] as c:
            c.settimeout(1)
            try:
                que = c.recv(64).decode()
                if re.fullmatch("abrir|cerrar|alternar|0x[0-9a-f]+", que):
                    c.sendall(vista.recado(que).encode())
            except Exception:  # un fallo no puede dejar SUPER+Tab muerto: se apunta y se sigue
                traceback.print_exc()
                vista.cerrar()
        return True
    # Con prioridad normal: con más, GTK estaría a medias de leer los mensajes de Wayland y los dos se esperarían siempre
    GLib.io_add_watch(escucha.fileno(), GLib.PRIORITY_DEFAULT, GLib.IOCondition.IN, llaman)
    try:
        Gtk.main()
    finally:
        shutil.rmtree(vista.carpeta, ignore_errors=True)
        Path(buzon).unlink(missing_ok=True)


CSS = """
#ventanas { background: @fondo; }
#buscador { background: mix(@fondo, @superficie, 0.45); border-radius: 4px; }
entry { caret-color: @texto; }
entry selection { background: @apagado; color: @fondo; }
.raya { background: @superficie; }
.grupo { background: @grupo; }
.tarjeta { background: mix(@fondo, @superficie, 0.45); border-radius: 4px; }
.foto { background-color: @fondo; border-radius: 2px; }
.programa { font-size: 16px; color: @apagado; }
.nombre { font-weight: 600; }
.aqui { font-size: 16px; font-weight: 600; }
.elegida { background: @acento; }
.elegida .programa, .elegida .nombre, .elegida .aqui { color: @fondo; }
.fuera { opacity: 0.35; }
scrollbar { min-width: 8px; }
scrollbar slider { min-width: 4px; background: @apagado; border-radius: 4px; }
"""
