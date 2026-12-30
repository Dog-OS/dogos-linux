"""Un panel que cuelga de la barra: el de la campana, el del clima y los que vengan.

Sale encima de todo, se cierra con Esc o con un clic fuera (el icono de la barra también es fuera), y toma los colores
de la estación. Cada programa pone solo su contenido y su CSS.
"""
import fcntl
import math
import os
import re
import signal
from pathlib import Path

ESTADO = Path.home() / ".local/state/dogos"


def unico(nombre, cerrar=True):
    """Falso si ya estaba abierto: entonces lo cierra, si no se dice lo contrario. El archivo queda tomado mientras el panel viva."""
    turno = open(Path(os.environ["XDG_RUNTIME_DIR"]) / f"{nombre}.pid", "a+")
    try:
        fcntl.flock(turno, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        if cerrar:
            turno.seek(0)
            os.kill(int(turno.read()), signal.SIGTERM)
        return False
    turno.truncate(0)
    turno.write(str(os.getpid()))
    turno.flush()
    unico.turno = turno  # sin esto Python lo cerraría, y con él el turno
    return True


def elegido():
    """El borde que se eligió en Ajustes. Va el último, para que mande."""
    try:
        return (ESTADO / "panel.css").read_text()
    except OSError:  # aún no ha pasado dogos-tema: se queda el de BASE
        return ""



def poner_estilo(Gtk, Gdk, css):
    """Los colores y la letra de la estación, y el CSS de cada programa."""
    # Tema neutro: el de los programas (dogos-tema) cambiaría la letra y los márgenes
    Gtk.Settings.get_default().props.gtk_theme_name = "Adwaita"
    estilo = Gtk.CssProvider()
    estilo.load_from_data(((ESTADO / "colores.css").read_text() + BASE + css.replace("ESTADO", str(ESTADO)) + elegido()).encode())
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), estilo, Gtk.STYLE_PROVIDER_PRIORITY_USER)


class Panel:
    """La ventana. "caja" es el hueco donde cada programa pone lo suyo con cambiar()."""

    def __init__(self, nombre, css):
        import gi  # aquí y no arriba: la barra llama a estos programas a menudo, y casi nunca para abrir el panel
        gi.require_version("Gdk", "3.0")
        gi.require_version("Gtk", "3.0")
        gi.require_version("GtkLayerShell", "0.1")
        from gi.repository import Gdk, Gtk, GtkLayerShell, Pango
        self.Gdk, self.Gtk, self.Pango = Gdk, Gtk, Pango

        poner_estilo(Gtk, Gdk, css)

        # Ocupa toda la pantalla, transparente: un clic fuera del panel lo cierra. También cubre la barra, para que
        # el ratón deje de estar en ella: si no, el texto emergente del icono taparía el panel
        self.ventana = Gtk.Window(name="fuera")
        self.ventana.set_visual(self.ventana.get_screen().get_rgba_visual())
        GtkLayerShell.init_for_window(self.ventana)
        GtkLayerShell.set_namespace(self.ventana, nombre)
        GtkLayerShell.set_layer(self.ventana, GtkLayerShell.Layer.OVERLAY)
        GtkLayerShell.set_keyboard_mode(self.ventana, GtkLayerShell.KeyboardMode.EXCLUSIVE)
        for borde in (GtkLayerShell.Edge.TOP, GtkLayerShell.Edge.RIGHT, GtkLayerShell.Edge.BOTTOM, GtkLayerShell.Edge.LEFT):
            GtkLayerShell.set_anchor(self.ventana, borde, True)
        GtkLayerShell.set_exclusive_zone(self.ventana, -1)
        # Debajo de la barra: su alto y, en la de islas, lo que se separa del borde
        alto = sum(int(n) for n in re.findall(r'"(?:height|margin-top)":\s*(\d+)', (ESTADO / "barra/tipo.jsonc").read_text())) or 32
        self.ventana.connect("button-press-event", Gtk.main_quit)
        self.ventana.connect("key-press-event", lambda _, tecla: tecla.keyval == Gdk.KEY_Escape and (self.antes_de_cerrar() or Gtk.main_quit()))
        self.antes_de_cerrar = lambda: False  # si devuelve algo cierto, Esc no cierra el panel
        self.caja = Gtk.EventBox(halign=Gtk.Align.END, valign=Gtk.Align.START, margin=8, margin_top=alto + 8)
        self.caja.connect("button-press-event", lambda *_: not self.lleno)  # dentro del panel, el clic no cierra
        self.lleno = False
        self.ventana.add(self.caja)

    def texto(self, contenido, clase, **lugar):
        """Un texto que baja de línea si no cabe."""
        e = self.Gtk.Label(label=contenido, xalign=0, wrap=True, wrap_mode=self.Pango.WrapMode.WORD_CHAR, max_width_chars=1, **lugar)
        e.get_style_context().add_class(clase)
        return e

    def cambiar(self, contenido):
        if self.caja.get_child():
            self.caja.get_child().destroy()
        self.caja.add(contenido)
        self.caja.show_all()

    def centrar(self):
        """En medio de la pantalla y con lo de detrás en penumbra: para lo que pide decidir algo."""
        self.caja.set_properties(halign=self.Gtk.Align.CENTER, valign=self.Gtk.Align.CENTER, margin=0)
        self.ventana.get_style_context().add_class("penumbra")

    def llenar(self):
        """Toda la pantalla menos la barra. No hay "fuera": cierra el clic en cualquier hueco."""
        self.lleno = True
        self.caja.set_properties(halign=self.Gtk.Align.FILL, valign=self.Gtk.Align.FILL, margin=0, margin_top=self.caja.get_margin_top() - 8)

    def fila(self, cosas, accion):
        """Una fila de botones grandes: [(clave, dibujo, nombre)]. Con flechas e Intro o con el ratón; nunca hay dos encendidos."""
        fila = self.Gtk.Box(spacing=8, halign=self.Gtk.Align.CENTER)
        for clave, dibujo, nombre in cosas:
            b = self.Gtk.Button(relief=self.Gtk.ReliefStyle.NONE)
            dentro = self.Gtk.Box(orientation=self.Gtk.Orientation.VERTICAL, spacing=8, valign=self.Gtk.Align.CENTER)
            dentro.add(self.grande(dibujo))
            dentro.add(self.Gtk.Label(label=nombre))
            b.add(dentro)
            b.get_style_context().add_class("tecla")
            b.connect("clicked", lambda _, c=clave: accion(c))
            b.connect("enter-notify-event", lambda b, _: b.grab_focus())
            fila.add(b)
        return fila

    def grande(self, dibujo):
        d = self.Gtk.Box(halign=self.Gtk.Align.CENTER)
        for clase in ("grande", dibujo):
            d.get_style_context().add_class(clase)
        return d

    def abrir(self):
        """Lo enseña y espera a que se cierre."""
        self.ventana.show_all()
        self.Gtk.main()


class Plano:
    """Una hoja donde cada pieza va en su sitio exacto. En múltiplos de 4 los dibujos de píxeles salen nítidos.

    La "y" de los textos es la de su renglón, como en los dibujos. "clases" son las de COMUN y las de cada programa.
    """

    def __init__(self, panel, ancho=432):
        self.panel, self.Gtk, self.ancho, self.alto = panel, panel.Gtk, ancho, 0
        self.fijo = panel.Gtk.Fixed()

    def poner(self, pieza, x, y, ancho=-1, alto=-1, clases=""):
        for clase in clases.split():
            pieza.get_style_context().add_class(clase)
        pieza.set_size_request(ancho, alto)
        self.fijo.put(pieza, x, y)
        return pieza

    def caja(self, x, y, ancho, alto, clases):
        return self.poner(self.Gtk.Box(), x, y, ancho, alto, clases)

    def texto(self, x, y, contenido, clases="", ancho=None, lineas=1, lado=0, medio=False):
        """Si no cabe en "ancho", acaba en puntos suspensivos; con "medio", se quita del centro y se conserva el final."""
        corte = self.panel.Pango.EllipsizeMode.MIDDLE if medio else self.panel.Pango.EllipsizeMode.END
        e = self.Gtk.Label(label=contenido, xalign=lado, ellipsize=corte, max_width_chars=1)
        if lineas > 1:
            e.set_properties(wrap=True, wrap_mode=self.panel.Pango.WrapMode.WORD_CHAR, lines=lineas)
        return self.poner(e, x, y - (17 if "chico" in clases.split() else 19), ancho or self.ancho - x, clases=clases)

    def alto_de(self, texto, ancho):
        """Cuánto ocupa un texto de varios renglones."""
        texto.show()  # escondido mediría cero
        return texto.get_preferred_height_for_width(ancho)[1]

    def zona(self, x, y, ancho, alto, accion, clases="fila"):
        """Un trozo que se ilumina bajo el ratón y se puede pulsar. Lo que lleva encima se pone después."""
        z, bajo = self.Gtk.EventBox(), self.Gtk.StateFlags.PRELIGHT
        z.add_events(self.panel.Gdk.EventMask.ENTER_NOTIFY_MASK | self.panel.Gdk.EventMask.LEAVE_NOTIFY_MASK)
        z.connect("enter-notify-event", lambda *_: z.set_state_flags(bajo, False))
        z.connect("leave-notify-event", lambda *_: z.unset_state_flags(bajo))
        z.connect("button-press-event", lambda _, e: e.button == 1 and (accion(), True)[1])
        return self.poner(z, x, y, ancho, alto, clases)

    def signo(self, x, y, nombre, clases=""):
        return self.poner(self.Gtk.Box(), x, y, 24, 24, f"signo {nombre} {clases}")

    def boton(self, x, y, alto, accion, texto=None, signo=None, clases="", ancho=None, derecha=False, ayuda=None):
        """Con "derecha", la "x" es donde acaba. "ayuda" es lo que se lee al dejar el ratón encima. Devuelve dónde empieza y dónde acaba."""
        b = self.Gtk.Button(relief=self.Gtk.ReliefStyle.NONE, can_focus=False, tooltip_text=ayuda)
        dentro = self.Gtk.Box(spacing=8, halign=self.Gtk.Align.CENTER, valign=self.Gtk.Align.CENTER)
        if signo:
            s = self.Gtk.Box(width_request=24, height_request=24, valign=self.Gtk.Align.CENTER)
            for clase in ("signo", signo):
                s.get_style_context().add_class(clase)
            dentro.add(s)
        if texto:
            dentro.add(self.Gtk.Label(label=texto))
        b.add(dentro)
        b.connect("clicked", lambda *_: accion())
        for clase in clases.split():
            b.get_style_context().add_class(clase)
        if not ancho:
            b.show_all()
            ancho = math.ceil(b.get_preferred_width()[1] / 4) * 4
        x -= ancho if derecha else 0
        self.poner(b, x, y, ancho, alto)
        return x, x + ancho


def reducir(origen, destino, ancho, alto):
    """Deja una imagen al tamaño justo para llenar ancho x alto, en un formato que se lee al momento. Vale en otro hilo."""
    from gi.repository import GdkPixbuf, GLib
    carga = GdkPixbuf.PixbufLoader()

    def medida(_, w, h):
        escala = max(ancho * 2 / w, alto * 2 / h)  # el doble: GTK dibuja al doble y la pantalla lo reduce
        carga.set_size(max(1, round(w * escala)), max(1, round(h * escala)))
    carga.connect("size-prepared", medida)
    try:
        carga.write(origen)
        carga.close()
        carga.get_pixbuf().savev(str(destino), "bmp", [], [])
    except GLib.Error:
        return False
    return True


def vestir(panel, pieza, css):
    """Un estilo solo para esa pieza: su foto, por ejemplo."""
    estilo = panel.Gtk.CssProvider()
    estilo.load_from_data(css.encode())
    pieza.get_style_context().add_provider(estilo, panel.Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)


GRANDES = ("bloquear", "suspender", "salir", "reiniciar", "apagar", "zona", "pantalla", "grabar")
TECLAS = """
.penumbra { background: alpha(black, 0.4); }
.grande { min-width: 60px; min-height: 60px; background: no-repeat 0 0 / 60px 60px; }
button.tecla { min-width: 132px; min-height: 124px; padding: 0; }
button.tecla label { font-size: 16px; }
button.tecla:focus, button.tecla:hover { background: @acento; }
button.tecla:focus label, button.tecla:hover label { color: @fondo; }
""" + "".join(f"""
.{g} {{ background-image: url("ESTADO/barra/grande-{g}.svg"); }}
button.tecla:focus .{g}, button.tecla:hover .{g} {{ background-image: url("ESTADO/barra/grande-{g}-si.svg"); }}
""" for g in GRANDES)

SIGNOS = ("anterior", "pausa", "reproducir", "siguiente", "puntos", "ojo", "ojo-no", "flecha", "lapiz", "marco", "letra", "pixelar", "pegatina", "deshacer", "guardar", "copiar", "cerrar", "engranaje", "encender")  # los que van en botones
# Fichas, botones y signos que comparten los paneles nuevos. Un botón "si" está encendido
COMUN = """
* { font-weight: 500; font-size: 18px; }
.titulo { font-weight: 700; }
.chico { font-size: 16px; }
.apagado { color: @apagado; }
.ficha { background: mix(@fondo, @superficie, 0.45); border-radius: 4px; }
button { background: @superficie; border-radius: 4px; padding: 0 12px; }
button.solo { padding: 0; }
button.llano { background: none; }
button.si { background: @acento; }
button.si label { color: @fondo; }
button:hover { background: @apagado; }
button.si:hover { background: mix(@acento, @texto, 0.35); }
button:hover label { color: @fondo; }
.signo { background: no-repeat 0 0 / 24px 24px; }
tooltip { background: @superficie; border-radius: 4px; padding: 4px 8px; }
""" + "".join(f"""
.{s} {{ background-image: url("ESTADO/barra/signo-{s}.svg"); }}
""" for s in (*SIGNOS, "candado", "lupa", "aviso")) + "".join(f"""
button.si .{s}, button:hover .{s} {{ background-image: url("ESTADO/barra/signo-{s}-si.svg"); }}
""" for s in SIGNOS)

BASE = """
* { color: @texto; background: none; border: none; box-shadow: none; text-shadow: none; padding: 0; margin: 0; min-height: 0; min-width: 0; outline: none; }
#panel { background: @fondo; border: 4px solid @acento; border-radius: 8px; padding: 12px; }
"""
