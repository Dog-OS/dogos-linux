"""Los textos que DogOS escribe en archivos de programas ajenos, que no saben usar las traducciones de idiomas/.

Los pone dogos-tema junto a los colores: la barra (barra/textos.jsonc), el saludo de la terminal (saludo.jsonc) y los
huecos @...@ de las plantillas del bloqueo y de los avisos. Lo que va entre llaves en la barra lo rellena Waybar.
"""
import json
import re
import shlex
from pathlib import Path

import idioma
from idioma import tr

SALUDO = Path(__file__).resolve().parent.parent / "home/fastfetch/.config/fastfetch/config.jsonc"

PAQUETES_FIREFOX = Path("/usr/lib/firefox/browser/extensions")


def idioma_firefox():
    """Cómo llama Firefox al idioma: "it", "es-ES", "pt-BR". Se mira en los paquetes instalados (firefox-i18n-...); el inglés va dentro."""
    cual = idioma.elegido()
    hay = sorted(m[1] for p in PAQUETES_FIREFOX.glob("langpack-*") if (m := re.match(rf"langpack-({cual}(-\w+)*)@", p.name)))
    propio = f"{cual}-{cual.upper()}"  # es-ES antes que es-AR
    return "en-US" if cual == "en" else propio if propio in hay else next(iter(hay), cual)


def huecos():
    """Para las plantillas: @frase_fallo@ y los demás."""
    return {
        "locale": idioma.de_fechas(),
        "idioma_firefox": idioma_firefox(),
        # Al traducir: el día en el bloqueo, «martes 29 de diciembre». %A es el día, %-d el número y %B el mes
        "frase_fecha": tr("%A %-d de %B"),
        "frase_espera": tr("Un momento…"),
        # Al traducir: la contraseña del bloqueo no es correcta
        "frase_fallo": tr("Esa no es"),
        # Al traducir: avisos que no caben en pantalla
        "frase_mas": tr("y {n} más").format(n="%h"),
    }


def avisar(titulo, texto, *mas):
    """La orden que lanza la barra. shlex pone las comillas: un texto en italiano puede llevar apóstrofo."""
    return shlex.join(["notify-send", "-a", "dogos-bateria", "-h", "string:x-canonical-private-synchronous:bateria", *mas, titulo, texto])


def barra():
    fechas = {"locale": idioma.de_fechas()}  # si no existiera en el sistema, el reloj desaparecería
    carga = f"<b>{tr('Batería {capacity}%')}</b>\n"
    return json.dumps({
        "custom/menu": {"tooltip-format": f"<b>{tr('Aplicaciones')}</b>\n<span alpha='70%'>{tr('Clic derecho: ajustes')}</span>"},
        "clock": fechas,
        "clock#fecha": fechas,
        "network": {
            "tooltip-format-wifi": f"<b>{{essid}}</b>\n{tr('Señal {signalStrength}%')} · {{ipaddr}}",
            "tooltip-format-ethernet": f"<b>{tr('Cable')}</b>\n{{ifname}} · {{ipaddr}}",
            "tooltip-format-disconnected": tr("Sin red"),
        },
        "pulseaudio": {"tooltip-format": f"<b>{tr('Volumen {volume}%')}</b>\n{{desc}}"},
        "battery": {  # {timeTo} saldría siempre en inglés
            "tooltip-format": carga + tr("Enchufada"),
            "tooltip-format-discharging": f"{carga}{tr('Quedan {time}')}\n{tr('Gasta {power:.0f} W')}",
            "tooltip-format-charging": f"{carga}{tr('Llena en {time}')}\n{tr('Carga a {power:.0f} W')}",
            "events": {  # al bajar de nivel sin cargador
                "on-discharging-warning": avisar(tr("Batería al 20%"), tr("Ve buscando el cargador.")),
                "on-discharging-critical": avisar(tr("Batería al 8%"), tr("Conecta el cargador ya: se apagará pronto."), "-u", "critical"),
            },
        },
    }, ensure_ascii=False, indent=2) + "\n"


def saludo():
    """La configuración de fastfetch, con sus palabras traducidas. Las del archivo original están en español."""
    texto = SALUDO.read_text()
    # Al traducir: datos del equipo en la terminal. Una palabra corta cada uno, de 12 letras como mucho
    nombres = {"sistema": tr("sistema"), "núcleo": tr("núcleo"), "escritorio": tr("escritorio"), "paquetes": tr("paquetes"),
               "memoria": tr("memoria"), "disco": tr("disco"), "batería": tr("batería"), "encendido": tr("encendido")}
    for antes, ahora in nombres.items():
        texto = texto.replace(f'"key": "{antes}"', f'"key": "{ahora}"')
    # Al traducir: «zero en DogOS»
    return (texto.replace("{user-name-colored} en DogOS", tr("{nombre} en DogOS").format(nombre="{user-name-colored}"))
            # Al traducir: cuánto se usa de cuánto hay, «3 GiB de 8 GiB»
            .replace("{used} de {total}", tr("{usado} de {total}").format(usado="{used}", total="{total}"))
            .replace("{size-used} de {size-total}", tr("{usado} de {total}").format(usado="{size-used}", total="{size-total}")))
