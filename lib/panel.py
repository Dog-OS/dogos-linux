"""Un panel que cuelga de la barra: el de la campana, el del clima y los que vengan.

Sale encima de todo, se cierra con Esc o con un clic fuera (el icono de la barra también es fuera), y toma los colores
de la estación. Cada programa pone solo su contenido y su CSS.
"""
import fcntl
import os
import re
import signal
from pathlib import Path

ESTADO = Path.home() / ".local/state/dogos"


def unico(nombre):
    """Falso si ya estaba abierto: entonces lo cierra. El archivo queda tomado mientras el panel viva."""
    turno = open(Path(os.environ["XDG_RUNTIME_DIR"]) / f"{nombre}.pid", "a+")
    try:
        fcntl.flock(turno, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        turno.seek(0)
        os.kill(int(turno.read()), signal.SIGTERM)
        return False
    turno.truncate(0)
    turno.write(str(os.getpid()))
    turno.flush()
    unico.turno = turno  # sin esto Python lo cerraría, y con él el turno
    return True


class Panel:
    """La ventana. "caja" es el hueco donde cada programa pone lo suyo con cambiar()."""

    def __init__(self, nombre, css):
        import gi  # aquí y no arriba: la barra llama a estos programas a menudo, y casi nunca para abrir el panel
        gi.require_version("Gdk", "3.0")
        gi.require_version("Gtk", "3.0")
        gi.require_version("GtkLayerShell", "0.1")
        from gi.repository import Gdk, Gtk, GtkLayerShell, Pango
        self.Gtk, self.Pango = Gtk, Pango

        # Tema neutro: el de los programas (dogos-tema) cambiaría la letra y los márgenes
        Gtk.Settings.get_default().props.gtk_theme_name = "Adwaita"
        estilo = Gtk.CssProvider()
        estilo.load_from_data(((ESTADO / "colores.css").read_text() + BASE + css.replace("ESTADO", str(ESTADO))).encode())
        Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), estilo, Gtk.STYLE_PROVIDER_PRIORITY_USER)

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
        barra = re.search(r'"height":\s*(\d+)', (ESTADO / "barra/tipo.jsonc").read_text())
        self.ventana.connect("button-press-event", Gtk.main_quit)
        self.ventana.connect("key-press-event", lambda _, tecla: tecla.keyval == Gdk.KEY_Escape and Gtk.main_quit())
        self.caja = Gtk.EventBox(halign=Gtk.Align.END, valign=Gtk.Align.START, margin=8, margin_top=(int(barra[1]) if barra else 32) + 8)
        self.caja.connect("button-press-event", lambda *_: True)  # dentro del panel, el clic no cierra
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

    def abrir(self):
        """Lo enseña y espera a que se cierre."""
        self.ventana.show_all()
        self.Gtk.main()


BASE = """
* { color: @texto; background: none; border: none; box-shadow: none; text-shadow: none; padding: 0; margin: 0; min-height: 0; min-width: 0; outline: none; }
#panel { background: @fondo; border: 4px solid @acento; border-radius: 8px; padding: 12px; }
"""
