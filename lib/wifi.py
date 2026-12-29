"""El wifi, sin dibujar nada: qué redes hay, y conectar, desconectar u olvidar. Lo usa dogos-wifi.

Todo se le pide a NetworkManager, que es quien manda en la red y quien guarda las contraseñas (solo las lee root). Aquí la
contraseña va por D-Bus, nunca dentro de una orden: ahí la vería cualquier programa con un "ps". Y no se guarda.
"""
import time
from dataclasses import dataclass

import gi

gi.require_version("NM", "1.0")
from gi.repository import NM, Gio, GLib  # noqa: E402

from idioma import tr  # noqa: E402

CIFRADO, BANDERAS = getattr(NM, "80211ApSecurityFlags"), getattr(NM, "80211ApFlags")
USUARIO = CIFRADO.KEY_MGMT_802_1X | CIFRADO.KEY_MGMT_EAP_SUITE_B_192
ABIERTA = CIFRADO.KEY_MGMT_OWE | CIFRADO.KEY_MGMT_OWE_TM  # abiertas que cifran sin contraseña
ESPERA = 30  # segundos hasta dar por perdido un intento


@dataclass
class Red:
    ssid: bytes
    nombre: str
    fuerza: int            # de 0 a 100
    tipo: str              # "clave", "abierta", "usuario" (empresa o universidad) o "rara" (sistemas viejos)
    solo_wpa3: bool
    punto: object          # la antena que mejor se recibe, de las que tienen ese nombre
    perfil: object = None  # lo que guarda NetworkManager, si ya se usó

    @property
    def nivel(self):
        """De 1 a 3, con los mismos cortes que el icono de la barra."""
        return 3 if self.fuerza >= 60 else 2 if self.fuerza >= 35 else 1


def nombre_de(ssid):
    return NM.utils_ssid_to_utf8(ssid) or tr("Red sin nombre")


def tipo_de(punto):
    seguro = punto.get_wpa_flags() | punto.get_rsn_flags()
    if seguro & USUARIO:
        return "usuario"
    if seguro & (CIFRADO.KEY_MGMT_PSK | CIFRADO.KEY_MGMT_SAE):
        return "clave"
    if seguro & ABIERTA or not (seguro or punto.get_flags() & BANDERAS.PRIVACY):
        return "abierta"
    return "rara"


class Wifi:
    """"cambio" se llama, sin parámetros, cada vez que algo se mueve."""

    def __init__(self, cambio):
        self.cambio, self.intento, self.pendiente, self.fallo = cambio, None, None, None
        self.cliente = NM.Client.new(None)
        self.aparato = next((d for d in self.cliente.get_devices() if isinstance(d, NM.DeviceWifi)), None)
        self.portero = Portero(self)
        for que in ("notify::wireless-enabled", "notify::connectivity", "notify::active-connections", "connection-added", "connection-removed"):
            self.cliente.connect(que, self.avisa)
        if self.aparato:
            for que in ("access-point-added", "access-point-removed", "notify::active-access-point", "notify::ip4-connectivity"):
                self.aparato.connect(que, self.avisa)
            self.aparato.connect("state-changed", self.estado_nuevo)

    def avisa(self, *_):
        """Muchos avisos seguidos son un solo cambio."""
        if not self.pendiente:
            self.pendiente = GLib.timeout_add(80, self.ya)

    def ya(self):
        self.pendiente = None
        self.cambio()
        return False

    # ---- Mirar

    @property
    def encendido(self):
        return self.cliente.wireless_get_enabled()

    @property
    def bloqueado(self):
        """Apagado con la tecla o el interruptor del portátil: desde aquí no se puede encender."""
        return not self.cliente.wireless_hardware_get_enabled()

    def encender(self, si):
        # La propiedad de NM.Client avisa tarde; así se pide directamente
        self.cliente.dbus_set_property("/org/freedesktop/NetworkManager", "org.freedesktop.NetworkManager", "WirelessEnabled", GLib.Variant("b", si), -1, None, None)

    def buscar(self):
        if self.aparato and self.encendido:
            self.aparato.request_scan_async(None, None)  # si acaba de buscar, NetworkManager dice que no, y da igual

    def cable(self):
        """La conexión por cable, si está puesta."""
        return next((d.get_active_connection() for d in self.cliente.get_devices() if isinstance(d, NM.DeviceEthernet) and d.get_state() == NM.DeviceState.ACTIVATED), None)

    def internet(self, activa=None):
        """Si se llega a internet por ahí: "si", "no", "pagina" (hay que entrar en una web) o "" si no se sabe."""
        aparato = activa.get_devices()[0] if activa and activa.get_devices() else self.aparato
        c, como = NM.ConnectivityState, aparato.get_connectivity(2)  # 2 es IPv4
        return {c.FULL: "si", c.PORTAL: "pagina", c.LIMITED: "no", c.NONE: "no"}.get(como, "")

    def pagina(self):
        """Una dirección cualquiera sin cifrar: la red la cambia por la de su página de entrada."""
        return self.cliente.connectivity_check_get_uri() or "http://ping.archlinux.org/nm-check.txt"

    def actual(self):
        """(red, estado) con estado "conectada" o "conectando"; o (None, "")."""
        activa = self.aparato and self.aparato.get_active_connection()
        if not activa:
            return None, ""
        s, estado = NM.DeviceState, self.aparato.get_state()
        if estado == s.ACTIVATED:
            como = "conectada"
        elif s.PREPARE <= estado <= s.SECONDARIES:
            como = "conectando"
        else:
            return None, ""
        perfil = activa.get_connection()
        ajuste = perfil and perfil.get_setting_wireless()
        punto = self.aparato.get_active_access_point()
        ssid = ajuste.get_ssid().get_data() if ajuste and ajuste.get_ssid() else punto.get_ssid().get_data() if punto and punto.get_ssid() else b""
        return Red(ssid, nombre_de(ssid), punto.get_strength() if punto else 0, tipo_de(punto) if punto else "clave", False, punto, perfil), como

    def redes(self):
        """Las que se ven, cada nombre una vez, de la que mejor se recibe a la que peor."""
        if not self.aparato or not self.encendido:
            return []
        juntas = {}
        for punto in self.aparato.get_access_points():
            ssid = punto.get_ssid() and punto.get_ssid().get_data()
            if ssid and ssid.strip(b"\0"):  # las ocultas no dicen su nombre
                juntas.setdefault((ssid, tipo_de(punto)), []).append(punto)
        perfiles = [p for p in self.cliente.get_connections() if p.get_setting_wireless()]
        lista = []
        for (ssid, tipo), puntos in juntas.items():
            mejor = max(puntos, key=lambda p: p.get_strength())
            # De una en una: mejor.filter_connections(perfiles) hace lo mismo, pero desde Python deja las redes a medio borrar
            suyos = [p for p in perfiles if mejor.connection_valid(p) and self.sirve(p)]
            suyos.sort(key=lambda p: p.get_setting_connection().get_timestamp(), reverse=True)  # el último usado
            todas = [p.get_wpa_flags() | p.get_rsn_flags() for p in puntos]
            lista.append(Red(ssid, nombre_de(ssid), mejor.get_strength(), tipo, all(not f & CIFRADO.KEY_MGMT_PSK for f in todas), mejor, suyos[0] if suyos else None))
        return sorted(lista, key=lambda r: (-r.fuerza, r.nombre))

    @staticmethod
    def sirve(perfil):
        """Los puntos de acceso que crea este portátil también son "wifi", pero no son redes a las que conectarse."""
        return perfil.get_setting_wireless().get_mode() in (None, "infrastructure")

    # ---- Conectar

    def conectar(self, red, clave=None):
        """Empieza un intento. Al acabar, self.intento es None y, si falló, self.fallo dice por qué."""
        antes, como = self.actual()
        self.fallo = None
        self.intento = {"red": red, "clave": clave, "antes": antes.perfil if antes and como == "conectada" else None, "desde": time.monotonic(),
                        "activa": None, "nuevo": not red.perfil, "perfil": red.perfil, "anulado": False}
        GLib.timeout_add_seconds(ESPERA, self.tarda, self.intento)
        if not red.perfil:
            self.cliente.add_and_activate_connection2(self.perfil_nuevo(red, clave), self.aparato, red.punto.get_path(),
                                                      # Si no llega a conectar, desaparece sola: no quedan redes a medias. Ver guardar()
                                                      GLib.Variant("a{sv}", {"persist": GLib.Variant("s", "volatile")}), None, self.empieza, self.intento)
        elif clave:  # guardada, con otra contraseña. En memoria hasta que funcione: si no, vale la de antes
            nuevo = NM.SimpleConnection.new_clone(red.perfil)
            nuevo.add_setting(self.seguridad(red, clave))
            red.perfil.update2(nuevo.to_dbus(NM.ConnectionSerializationFlags.ALL), NM.SettingsUpdate2Flags.IN_MEMORY, None, None, self.con_otra_clave, self.intento)
        else:
            self.cliente.activate_connection_async(red.perfil, self.aparato, red.punto.get_path() if red.punto else None, None, self.empieza, self.intento)
        self.avisa()

    @staticmethod
    def seguridad(red, clave):
        s = NM.SettingWirelessSecurity.new()
        s.set_property(NM.SETTING_WIRELESS_SECURITY_KEY_MGMT, "sae" if red.solo_wpa3 else "wpa-psk")
        s.set_property(NM.SETTING_WIRELESS_SECURITY_PSK, clave)
        return s

    def perfil_nuevo(self, red, clave):
        c = NM.SimpleConnection.new()
        s = NM.SettingConnection.new()
        s.set_property(NM.SETTING_CONNECTION_ID, red.nombre)
        s.set_property(NM.SETTING_CONNECTION_TYPE, NM.SETTING_WIRELESS_SETTING_NAME)
        s.set_property(NM.SETTING_CONNECTION_UUID, NM.utils_uuid_generate())
        if self.cliente.get_permission_result(NM.ClientPermission.SETTINGS_MODIFY_SYSTEM) != NM.ClientPermissionResult.YES:
            s.add_permission("user", GLib.get_user_name(), None)  # sin permiso para todos los usuarios, solo para este
        c.add_setting(s)
        s = NM.SettingWireless.new()
        s.set_property(NM.SETTING_WIRELESS_SSID, GLib.Bytes.new(red.ssid))
        c.add_setting(s)
        if clave:
            c.add_setting(self.seguridad(red, clave))
        return c

    def con_otra_clave(self, perfil, resultado, intento):
        try:
            perfil.update2_finish(resultado)
        except GLib.Error as error:
            return self.termina(intento, "otro", error.message)
        self.cliente.activate_connection_async(perfil, self.aparato, intento["red"].punto.get_path(), None, self.empieza, intento)

    def empieza(self, cliente, resultado, intento):
        try:
            if intento["nuevo"]:
                intento["activa"] = cliente.add_and_activate_connection2_finish(resultado)[0]
            else:
                intento["activa"] = cliente.activate_connection_finish(resultado)
        except GLib.Error as error:
            return self.termina(intento, "otro", error.message)
        intento["perfil"] = intento["activa"].get_connection() or intento["perfil"]
        intento["activa"].connect("state-changed", self.va, intento)
        if intento["anulado"]:  # se canceló antes de que contestara
            self.cliente.deactivate_connection_async(intento["activa"], None, None)
        self.va(intento["activa"], intento["activa"].get_state(), 0, intento)

    def va(self, activa, estado, _motivo, intento):
        if estado == NM.ActiveConnectionState.ACTIVATED:
            self.termina(intento)
        elif estado == NM.ActiveConnectionState.DEACTIVATED:
            # El motivo bueno lo da el aparato, y puede llegar un instante después
            GLib.timeout_add(150, lambda: self.termina(intento, intento.get("motivo", "otro")) and False)

    def estado_nuevo(self, _aparato, nuevo, _antes, motivo):
        r = NM.DeviceStateReason
        if self.intento and nuevo == NM.DeviceState.FAILED:
            self.intento["motivo"] = {r.NO_SECRETS: "clave", r.SSID_NOT_FOUND: "lejos", r.IP_CONFIG_UNAVAILABLE: "direccion", r.IP_CONFIG_EXPIRED: "direccion",
                                      r.DHCP_START_FAILED: "direccion", r.DHCP_ERROR: "direccion", r.DHCP_FAILED: "direccion"}.get(motivo, "otro")
        self.avisa()

    def tarda(self, intento):
        if self.intento is intento:
            intento["motivo"] = intento.get("motivo") or ("direccion" if self.aparato.get_state() == NM.DeviceState.IP_CONFIG else "tarda")
            if intento["activa"]:
                self.cliente.deactivate_connection_async(intento["activa"], None, None)
            self.termina(intento, intento["motivo"])
        return False

    def cancelar(self):
        """Deja el intento y vuelve a la red de antes."""
        if intento := self.intento:
            intento["anulado"] = True
            if intento["activa"]:
                self.cliente.deactivate_connection_async(intento["activa"], None, None)
            self.termina(intento)

    def termina(self, intento, motivo=None, detalle=""):
        if self.intento is not intento:
            return
        self.intento = None
        if motivo or intento["anulado"]:
            if motivo:
                self.fallo = {"red": intento["red"], "clave": intento["clave"], "motivo": motivo, "detalle": detalle, "antes": intento["antes"]}
            if intento["antes"]:  # la red de antes vuelve sin esperar a que NetworkManager decida
                self.cliente.activate_connection_async(intento["antes"], self.aparato, None, None, None)
        else:
            self.guardar(intento)
        intento["clave"] = None
        self.avisa()

    def guardar(self, intento):
        """Funcionó: ahora sí se escribe en el disco, para la próxima vez."""
        perfil = intento["perfil"]
        if perfil and perfil.get_flags() & (NM.SettingsConnectionFlags.VOLATILE | NM.SettingsConnectionFlags.UNSAVED):
            perfil.update2(None, NM.SettingsUpdate2Flags.TO_DISK, None, None, lambda p, r: self.escrita(p, r))

    @staticmethod
    def escrita(perfil, resultado):
        try:
            perfil.update2_finish(resultado)
        except GLib.Error as error:
            print(f"dogos-wifi: no se pudo guardar la red: {error.message}", flush=True)

    # ---- Dejar una red

    def desconectar(self):
        """No vuelve sola hasta que se elija una red."""
        self.aparato.disconnect_async(None, None)

    @staticmethod
    def olvidar(perfil):
        perfil.delete_async(None, None)


class Portero:
    """Responde a NetworkManager cuando pregunta una contraseña.

    Al fallar una, la pide otra vez. Sin esto contestaría nm-applet, con su propia ventana encima del panel. Decimos "el
    usuario no quiere", y así falla enseguida y el panel puede enseñar lo que se escribió. Lo que no sea nuestro sigue su
    camino: contestamos que no lo sabemos.
    """
    RUTA = "/org/freedesktop/NetworkManager/SecretAgent"
    LADO = """<node><interface name="org.freedesktop.NetworkManager.SecretAgent">
      <method name="GetSecrets"><arg type="a{sa{sv}}" direction="in"/><arg type="o" direction="in"/><arg type="s" direction="in"/>
        <arg type="as" direction="in"/><arg type="u" direction="in"/><arg type="a{sa{sv}}" direction="out"/></method>
      <method name="CancelGetSecrets"><arg type="o" direction="in"/><arg type="s" direction="in"/></method>
      <method name="SaveSecrets"><arg type="a{sa{sv}}" direction="in"/><arg type="o" direction="in"/></method>
      <method name="DeleteSecrets"><arg type="a{sa{sv}}" direction="in"/><arg type="o" direction="in"/></method>
    </interface></node>"""

    def __init__(self, wifi):
        self.wifi, self.bus = wifi, wifi.cliente.get_dbus_connection()
        self.bus.register_object_with_closures2(self.RUTA, Gio.DBusNodeInfo.new_for_xml(self.LADO).interfaces[0], self.pide, None, None)
        self.bus.call("org.freedesktop.NetworkManager", "/org/freedesktop/NetworkManager/AgentManager", "org.freedesktop.NetworkManager.AgentManager",
                      "RegisterWithCapabilities", GLib.Variant("(su)", ("dogos.wifi", 0)), None, Gio.DBusCallFlags.NONE, -1, None, self.apuntado)

    @staticmethod
    def apuntado(bus, resultado):
        try:
            bus.call_finish(resultado)
        except GLib.Error as error:
            print(f"dogos-wifi: NetworkManager no nos preguntará a nosotros: {error.message}", flush=True)

    def pide(self, _bus, _quien, _ruta, _interfaz, metodo, datos, llamada):
        if metodo != "GetSecrets":
            return llamada.return_value(None)
        conexion, _, _, _, pide = datos.unpack()
        intento = self.wifi.intento
        # Solo si pide otra (2), porque la que tiene no vale. Si pide la guardada, quizá la tenga el llavero, a través de nm-applet
        nuestra = intento and pide & 2 and bytes(conexion.get("802-11-wireless", {}).get("ssid", b"")) == intento["red"].ssid
        if nuestra:
            intento["motivo"] = "clave"
        error = "UserCanceled" if nuestra else "NoSecrets"
        llamada.return_dbus_error(f"org.freedesktop.NetworkManager.SecretAgent.{error}", "dogos-wifi")
