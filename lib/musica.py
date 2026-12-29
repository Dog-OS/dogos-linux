"""Qué suena ahora mismo y cómo pararlo. Lo usan la nota de la barra, las teclas y el panel (dogos-musica).

Hay dos fuentes, y ninguna basta sola:
  - Los reproductores (Spotify, VLC, Firefox...) se anuncian por D-Bus con un protocolo común, MPRIS: dicen el título y
    se dejan pausar. Pero un navegador se anuncia una sola vez, aunque suenen tres pestañas.
  - El sistema de sonido ve cada sonido por separado, con su nombre. A esos no se los puede pausar, solo silenciar.
Aquí se juntan: cada cosa que suena sale una vez, y si no tiene mando se sabe.
"""
import fcntl
import json
import os
import re
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

from gi.repository import Gio, GLib

from idioma import tr

MPRIS = "org.mpris.MediaPlayer2"
OBJETO = "/org/mpris/MediaPlayer2"
# En memoria: qué se paró con "todo", qué se silenció y la fila elegida. Son títulos de lo que oyes: no van al disco
APUNTES = Path(os.environ["XDG_RUNTIME_DIR"]) / "dogos-musica.json"
# En disco solo los nombres de los programas silenciados desde aquí: el sistema de sonido recuerda el silencio por
# programa, y sin esto Firefox se abriría mudo mañana (ver repasar)
CALLADOS = Path.home() / ".local/state/dogos/callados.json"
SIN_NOMBRE = {"", "playback", "audiostream", "audio stream", "audio-src", "playback stream", "pulse", "alsa playback"}
DESCONOCIDO = "Un programa"  # el que no dice su nombre. Se guarda así en los apuntes: solo se traduce al enseñarlo


@dataclass
class Cosa:
    """Algo que suena, está en pausa o está en silencio."""
    id: str                # nombre en D-Bus, o el número del sonido
    programa: str
    titulo: str
    artista: str = ""
    estado: str = "suena"  # suena, pausa o mudo
    mando: bool = True     # se deja pausar. Si no, solo se puede silenciar
    anterior: bool = False
    siguiente: bool = False
    mueve: bool = False    # deja saltar a otro punto
    dura: int = 0          # microsegundos
    pista: str = ""
    caratula: str = ""
    pid: int = 0
    clase: str = ""        # para buscar su icono y su ventana
    micro: bool = False    # su programa está usando el micrófono: puede ser una llamada


def leer(ruta):
    try:
        return json.loads(ruta.read_text())
    except (OSError, ValueError):
        return {}


def apuntar(ruta, cambio):
    """Cambia los apuntes de uno en uno: la barra, el panel y una tecla pueden escribir a la vez."""
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(os.open(ruta, os.O_RDWR | os.O_CREAT, 0o600), "r+") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            datos = json.load(f)
        except ValueError:
            datos = {}
        cambio(datos)
        f.seek(0)
        f.truncate()
        json.dump(datos, f, ensure_ascii=False)


# ---- Reproductores, por D-Bus

def bus():
    return Gio.bus_get_sync(Gio.BusType.SESSION)


def llamar(nombre, objeto, interfaz, metodo, valores=None, espera=400):
    """Una llamada con poco tiempo de espera: un reproductor colgado no debe colgar la barra. None si falla."""
    try:
        r = bus().call_sync(nombre, objeto, interfaz, metodo, valores, None, Gio.DBusCallFlags.NONE, espera)
        return r.unpack()
    except GLib.Error:
        return None


def propiedades(nombre, interfaz):
    r = llamar(nombre, OBJETO, "org.freedesktop.DBus.Properties", "GetAll", GLib.Variant("(s)", (interfaz,)))
    return r[0] if r else {}


def nombres():
    """Los reproductores abiertos, primero el último que se usó (lo sabe playerctld)."""
    todos = (llamar("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "ListNames") or [[]])[0]
    todos = [n for n in todos if n.startswith(MPRIS + ".") and not n.endswith(".playerctld")]
    r = llamar(f"{MPRIS}.playerctld", OBJETO, "org.freedesktop.DBus.Properties", "Get",
               GLib.Variant("(ss)", ("com.github.altdesktop.playerctld", "PlayerNames")))
    recientes = r[0] if r else []
    return sorted(todos, key=lambda n: (recientes.index(n) if n in recientes else len(recientes), n))


def reproductores():
    lista = []
    for nombre in nombres():
        p = propiedades(nombre, MPRIS + ".Player")
        estado = {"Playing": "suena", "Paused": "pausa"}.get(p.get("PlaybackStatus"))
        if not estado:  # parado del todo: no hay nada que seguir
            continue
        quien, meta = propiedades(nombre, MPRIS), p.get("Metadata", {})
        pid = llamar("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "GetConnectionUnixProcessID", GLib.Variant("(s)", (nombre,)))
        programa = (quien.get("Identity") or nombre.split(".")[3]).removeprefix("Mozilla ")
        programa = programa[:1].upper() + programa[1:]
        artista = meta.get("xesam:artist") or []
        dura = meta.get("mpris:length") or 0
        lista.append(Cosa(
            nombre, programa, str(meta.get("xesam:title") or "").strip() or programa, ", ".join(artista) if isinstance(artista, list) else str(artista), estado,
            anterior=bool(p.get("CanGoPrevious")), siguiente=bool(p.get("CanGoNext")), mueve=bool(p.get("CanSeek")),
            dura=int(dura) if 0 < int(dura) < 2 ** 62 else 0,  # una radio en directo dice una duración imposible
            pista=str(meta.get("mpris:trackid") or ""), caratula=str(meta.get("mpris:artUrl") or ""),
            pid=pid[0] if pid else 0, clase=quien.get("DesktopEntry") or nombre.split(".")[3]))
    return lista


def posicion(cosa):
    r = llamar(cosa.id, OBJETO, "org.freedesktop.DBus.Properties", "Get", GLib.Variant("(ss)", (MPRIS + ".Player", "Position")))
    return r[0] if r else 0


# ---- Sonidos, por el sistema de sonido

def pactl(*orden):
    try:
        return subprocess.run(["pactl", *orden], capture_output=True, text=True, timeout=2, env=os.environ | {"LC_ALL": "C.UTF-8"}).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""


def lista_de(que):
    try:
        return json.loads(pactl("-f", "json", "list", que) or "[]")
    except ValueError:
        return []


def sonidos():
    """Cada sonido abierto. Los avisos cortos del sistema no cuentan."""
    lista = []
    for s in lista_de("sink-inputs"):
        p = s.get("properties", {})
        if str(p.get("media.role", "")).lower() in ("event", "notification", "a11y", "accessibility"):
            continue
        lista.append({"id": str(s["index"]), "programa": p.get("application.name") or p.get("node.name") or DESCONOCIDO, "nombre": p.get("media.name") or "",
                      "pid": int(p.get("application.process.id") or 0), "binario": p.get("application.process.binary") or "",
                      "suena": not s.get("corked"), "mudo": bool(s.get("mute"))})
    return lista


def ancestros(pid):
    """El proceso y los que lo abrieron: Chromium saca el sonido por un proceso hijo."""
    vistos = []
    while pid > 1 and len(vistos) < 12:
        vistos.append(pid)
        try:
            pid = int(re.search(r"\) \S (\d+)", Path(f"/proc/{pid}/stat").read_text())[1])
        except (OSError, TypeError):
            break
    return vistos


def llano(texto):
    return re.sub(r"\W+", " ", texto.casefold()).strip()


def del_mismo(cosa, s):
    if cosa.pid and s["pid"]:
        return cosa.pid in ancestros(s["pid"])
    return llano(s["programa"]) in (llano(cosa.programa), llano(cosa.clase))


def juntar(repro, sonidos, micros=(), silenciados=(), duenos=None):
    """Reproductores y sonidos, sin repetir.

    "silenciados" son los números de los que se callaron desde aquí, y "duenos" qué sonido es de cada reproductor cuando
    ya se sabe (lo aprende Repaso)."""
    todo, vistos = [], set()
    for c in repro:
        suyos = [s for s in sonidos if del_mismo(c, s) and s["id"] not in vistos and s["id"] not in silenciados]
        # Si no se sabe, el suyo es el que se llama igual: la pestaña dice "Título - YouTube" y el reproductor, "Título"
        t = llano(c.titulo)
        suyo = next((s for s in suyos if s["id"] == (duenos or {}).get(c.id)), None) or next((s for s in suyos if t and s["nombre"] and (t in llano(s["nombre"]) or llano(s["nombre"]) in t)), None)
        if not suyo and c.estado == "suena":
            # Sin nombre que comparar, uno cualquiera de los anónimos; o el único que hay
            suyo = next((s for s in suyos if llano(s["nombre"]) in SIN_NOMBRE), suyos[0] if len(suyos) == 1 else None)
        if suyo:
            vistos.add(suyo["id"])
        todo.append(c)
    for s in sonidos:
        mudo = s["id"] in silenciados
        if s["id"] in vistos or not (s["suena"] or mudo) or (s["mudo"] and not mudo):
            continue
        dueno = next((c for c in repro if del_mismo(c, s)), None)
        anonimo = llano(s["nombre"]) in SIN_NOMBRE | {llano(s["programa"])}
        programa = tr("Un programa") if s["programa"] == DESCONOCIDO else s["programa"]
        todo.append(Cosa(s["id"], dueno.programa if dueno else programa.removeprefix("Mozilla "),
                         (tr("Otra pestaña") if dueno else programa) if anonimo else s["nombre"],
                         estado="mudo" if mudo else "suena", mando=False, pid=s["pid"], clase=dueno.clase if dueno else s["binario"] or s["programa"]))
    for c in todo:
        c.micro = any(m["pid"] == c.pid or llano(m["programa"]) == llano(c.programa) for m in micros)
    return todo


def ahora():
    """Todo lo que suena, está en pausa o se silenció desde aquí."""
    a = leer(APUNTES)
    micros = [{"pid": int(s.get("properties", {}).get("application.process.id") or 0), "programa": s.get("properties", {}).get("application.name", "")} for s in lista_de("source-outputs")]
    return juntar(reproductores(), sonidos(), micros, a.get("mudos", {}), a.get("duenos", {}))


# ---- Órdenes

def jugador(cosa, metodo, *valores):
    return llamar(cosa.id, OBJETO, MPRIS + ".Player", metodo, *valores)


def callar(cosa, si):
    """Silencia un sonido sin mando, o lo devuelve. Queda apuntado para poder deshacerlo."""
    s = next((s for s in sonidos() if s["id"] == cosa.id), None)
    if not s:
        return
    if si:  # se apunta antes de callarlo: así Repaso sabe que es cosa nuestra, y si algo se corta a medias lo arregla
        apuntar(CALLADOS, lambda a: a.update(programas=sorted({*a.get("programas", []), s["programa"]})))
        apuntar(APUNTES, lambda a: a.setdefault("mudos", {}).update({s["id"]: [s["nombre"], s["pid"]]}))
    pactl("set-sink-input-mute", s["id"], "1" if si else "0")
    if not si:
        olvidar(s)


def olvidar(s):
    """Ya tiene voz, y eso es lo último que recuerda de él el sistema de sonido."""
    apuntar(APUNTES, lambda a: a.setdefault("mudos", {}).pop(s["id"], None))
    apuntar(CALLADOS, lambda a: a.update(programas=[p for p in a.get("programas", []) if p != s["programa"]]))


def parar(cosa):
    if not cosa.mando:
        callar(cosa, True)
    elif jugador(cosa, "Pause") is None:
        jugador(cosa, "Stop")  # una radio en directo no se pausa: se para


def seguir(cosa):
    if cosa.mando:
        jugador(cosa, "Play")
    else:
        callar(cosa, False)


def alternar(cosa):
    (parar if cosa.estado == "suena" else seguir)(cosa)


def parar_todo(cosas):
    """Para lo que suena y apunta qué era. Quien usa el micrófono se libra: puede ser una llamada."""
    para = [c for c in cosas if c.estado == "suena" and not (c.micro and not c.mando)]
    if para:
        con_mando = [c for c in para if c.mando]
        for c in con_mando:
            parar(c)
        if con_mando and len(para) > len(con_mando):
            # Al pausar, el sonido se detiene en una décima. El que siga es de otra cosa, y a ese sí hay que callarlo
            time.sleep(0.25)
            siguen = {s["id"] for s in sonidos() if s["suena"]}
            para = [c for c in para if c.mando or c.id in siguen]
        for c in para:
            if not c.mando:
                parar(c)
        apuntar(APUNTES, lambda a: a.update(parado=[c.id for c in para]))
    return para


def para_seguir(cosas):
    """Lo que se paró a la vez y sigue ahí; si no, lo último que estuvo sonando."""
    parado = leer(APUNTES).get("parado", [])
    return [c for c in cosas if c.id in parado and c.estado != "suena"] or [c for c in cosas if c.estado == "pausa"][:1]


def principal(cosas):
    """La fila grande: la que se eligió mientras siga ahí; si no, lo último que se puso en marcha."""
    elegida = leer(APUNTES).get("elegida")
    return next((c for c in cosas if c.id == elegida and c.estado == "suena"), None) or next((c for c in cosas if c.estado == "suena"), None) or next(iter(cosas), None)


def elegir(cosa):
    apuntar(APUNTES, lambda a: a.update(elegida=cosa.id))


class Repaso:
    """Lo que hay que ir mirando con cada cambio. Lo hace la barra, que siempre está en marcha.

    Aprende qué sonido es de cada reproductor: si los dos arrancan o se paran a la vez, van juntos.

    Y devuelve la voz a quien no debía estar callado.
    El sistema de sonido recuerda el silencio por programa: si callas una pestaña, la siguiente que suene en Firefox,
    hoy o mañana, saldría muda. Aquí se le quita, menos a la que callaste tú. Solo se miran los sonidos recién llegados:
    si luego silencias algo desde el mezclador, se respeta.
    """

    def __init__(self):
        self.llegada, self.antes = {}, None

    def aprender(self, repro, todos):
        ahora = {c.id: c.estado == "suena" for c in repro} | {s["id"]: s["suena"] for s in todos}
        if self.antes is not None:
            for c in repro:
                if ahora[c.id] != self.antes.get(c.id, False):
                    a_la_vez = [s["id"] for s in todos if s["suena"] == ahora[c.id] != self.antes.get(s["id"], False) and del_mismo(c, s)]
                    if len(a_la_vez) == 1:
                        apuntar(APUNTES, lambda a: a.setdefault("duenos", {}).update({c.id: a_la_vez[0]}))
        self.antes = ahora

    def mirar(self):
        todos, ahora = sonidos(), time.monotonic()
        self.aprender(reproductores(), todos)
        self.llegada = {s["id"]: self.llegada.get(s["id"], ahora) for s in todos}
        a, programas = leer(APUNTES), leer(CALLADOS).get("programas", [])
        mudos, vivos = a.get("mudos", {}), {s["id"]: s for s in todos}
        for s in todos:
            if s["id"] in mudos and not s["mudo"]:
                time.sleep(0.2)  # quizá se está callando ahora mismo: se mira otra vez
                if any(o["id"] == s["id"] and not o["mudo"] for o in sonidos()):  # le devolvieron la voz desde otro sitio
                    olvidar(s)
            elif s["mudo"] and s["id"] not in mudos and s["programa"] in programas and ahora - self.llegada[s["id"]] < 3:
                mismo = next((n for n, quien in mudos.items() if n not in vivos and s["nombre"] and quien == [s["nombre"], s["pid"]]), None)
                if mismo:  # la misma pestaña, sin haber cerrado el programa, que ha vuelto a empezar: sigue callada
                    apuntar(APUNTES, lambda a: a["mudos"].update({s["id"]: a["mudos"].pop(mismo, mudos[mismo])}))
                else:
                    pactl("set-sink-input-mute", s["id"], "0")
                    olvidar(s)


class Oyente:
    """Avisa cuando cambia algo, sin preguntar todo el rato. Junta los cambios seguidos en uno."""

    def __init__(self, al_cambiar, pausa=80):
        self.al_cambiar, self.pausa, self.pendiente = al_cambiar, pausa, False
        c = bus()
        c.signal_subscribe(None, "org.freedesktop.DBus.Properties", "PropertiesChanged", OBJETO, None, Gio.DBusSignalFlags.NONE, self.cambia)
        c.signal_subscribe("org.freedesktop.DBus", "org.freedesktop.DBus", "NameOwnerChanged", None, MPRIS, Gio.DBusSignalFlags.MATCH_ARG0_NAMESPACE, self.cambia)
        self.escuchar()

    def escuchar(self):
        # setpriv: si este programa muere de golpe, pactl muere con él
        try:
            self.pactl = Gio.Subprocess.new(["setpriv", "--pdeathsig", "TERM", "pactl", "subscribe"], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE)
        except GLib.Error:
            return False
        self.lineas = Gio.DataInputStream.new(self.pactl.get_stdout_pipe())
        self.lineas.read_line_async(GLib.PRIORITY_DEFAULT, None, self.linea)
        return False

    def linea(self, origen, resultado):
        texto = origen.read_line_finish_utf8(resultado)[0]
        if texto is None:  # el sistema de sonido se ha reiniciado
            GLib.timeout_add_seconds(2, self.escuchar)
            return
        if re.search(r"(sink-input|source-output) #", texto):
            self.cambia()
        origen.read_line_async(GLib.PRIORITY_DEFAULT, None, self.linea)

    def cambia(self, *_):
        if not self.pendiente:
            self.pendiente = True
            GLib.timeout_add(self.pausa, self.contar)

    def contar(self):
        self.pendiente = False
        self.al_cambiar()
        return False
