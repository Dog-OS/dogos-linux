#!/bin/bash
# Instala DogOS Linux sobre Arch Linux: el escritorio, la app de Ajustes y el inicio de sesión.
#
#   ./instalar.sh             pregunta lo justo, enseña lo que va a hacer y pide permiso
#   ./instalar.sh --ensayo    lo mismo, pero sin cambiar nada: solo dice las órdenes
#   ./instalar.sh --si        sin preguntas, con lo de fábrica (o lo de DOGOS_IDIOMA, DOGOS_TECLADO y DOGOS_PERRO)
#   ./instalar.sh --quitar    quita DogOS y devuelve los archivos que había antes. Los paquetes se quedan
#
# Se puede repetir sin miedo: también sirve para poner DogOS al día después de un "git pull".
# No toca el arranque del equipo. El menú de GRUB y el logo se instalan aparte: system/grub y system/logo.
set -euo pipefail

aqui=$(dirname "$(readlink -f "$0")")
estado=$HOME/.local/state/dogos
copias=$HOME/.local/share/dogos/copias

# Como frase() de lib/idioma.sh, pero leyendo el .po: gettext no traduce en un Arch sin idiomas generados
declare -A dicho_en=()
frase() {
    local texto=${dicho_en[$1]:-$1}; shift
    while (( $# > 1 )); do texto=${texto//"{$1}"/$2}; shift 2; done
    printf '%s' "$texto"
}

ensayo= seguro= quitar=
for opcion in "$@"; do
    case $opcion in
        --ensayo) ensayo=1 ;;
        --si) seguro=1 ;;
        --quitar) quitar=1 ;;
        *) sed -n '2,10s/^# \{0,1\}//p' "$0"; exit 1 ;;
    esac
done

# ---- Hablar ----
paso() { printf '\n\e[1;33m▸ %s\e[0m\n' "$1"; }
dice() { printf '  %s\n' "$1"; }
ojo()  { printf '\e[33m  ! %s\e[0m\n' "$1"; }
no()   { printf '\e[31m✗ %s\e[0m\n' "$1" >&2; exit 1; }
# Toda orden que cambia algo pasa por aquí: así el ensayo enseña exactamente lo que se haría
exec 3>&1    # el ensayo escribe por aquí, aunque la orden mande su salida a otro sitio
haz()  { if [[ $ensayo ]]; then { printf '    '; printf '%q ' "$@"; echo; } >&3; else "$@"; fi; }
si_no() {   # si_no PREGUNTA s|n     la letra es la respuesta de Intro, y la de --si
    local dicho=
    [[ $seguro ]] || read -rp "  $1 [$([[ $2 == s ]] && frase "S/n" || frase "s/N")] " dicho
    [[ ${dicho:-$2} =~ ^[sSyY] ]]
}
elige() {   # elige PREGUNTA valor=nombre ...     deja el valor en $elegido; Intro es el primero
    local pregunta=$1 n=0 dicho= o; shift
    printf '\n  %s\n' "$pregunta"
    for o in "$@"; do n=$((n + 1)); printf '    %d) %s\n' $n "${o#*=}"; done
    while :; do
        read -rp "  [1] " dicho; dicho=${dicho:-1}
        [[ $dicho =~ ^[0-9]+$ ]] && (( dicho >= 1 && dicho <= $# )) && break
    done
    elegido=${!dicho%%=*}
}

# ---- El idioma, lo primero ----
[[ $EUID -ne 0 ]] || no "Lánzalo desde tu cuenta, sin sudo · Run it from your account, without sudo · Avvialo dal tuo account, senza sudo"
if [[ -z ${DOGOS_IDIOMA:-} ]]; then
    { read -r DOGOS_IDIOMA < "$estado/idioma"; } 2>/dev/null || DOGOS_IDIOMA=
    if [[ -z $DOGOS_IDIOMA && -z $seguro ]]; then
        elige "Idioma · Language · Lingua" es=Español en=English it=Italiano; DOGOS_IDIOMA=$elegido
    fi
fi
DOGOS_IDIOMA=${DOGOS_IDIOMA:-es}
[[ -s $aqui/idiomas/$DOGOS_IDIOMA.po || $DOGOS_IDIOMA == es ]] || no "DOGOS_IDIOMA: es, en, it"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
while IFS=$'\t' read -r de a; do dicho_en[$de]=$a; done < <(
    [[ $DOGOS_IDIOMA == es ]] || sed -n '/^msgid "..*"$/{N;s/^msgid "\(.*\)"\nmsgstr "\(..*\)"$/\1\t\2/p}' "$aqui/idiomas/$DOGOS_IDIOMA.po" | sed 's/\\"/"/g')
trap 'printf "\n\e[31m✗ %s\e[0m\n" "$(frase "Algo ha fallado en la línea {n}. Lo hecho hasta aquí se queda. Cuando lo arregles, repite la instalación: sigue donde estaba" n $LINENO)" >&2' ERR
[[ -z $ensayo ]] || ojo "$(frase "Ensayo: no se cambia nada")"

servicios=(waybar mako hypridle hyprpolkitagent dogos-fondo dogos-tema.service dogos-tema.timer dogos-toby dogos-ventanas dogos-encendido)
paquetes_stow=$(cd "$aqui/home" && printf '%s\n' */ | tr -d /)
# Archivos de otros programas en los que DogOS también escribe: no se apartan, se copian antes de tocarlos
compartidos=(.config/kdeglobals .config/qt6ct/qt6ct.conf .config/chromium-flags.conf)
instalado() { pacman -Qq "$1" >/dev/null 2>&1; }

# ---- Quitar ----
if [[ $quitar ]]; then
    paso "$(frase "Quitar DogOS")"
    dice "$(frase "Los paquetes y lo que elegiste en Ajustes se quedan")"
    si_no "$(frase "¿Sigo?")" s || exit 0
    haz systemctl --user disable "${servicios[@]}" || true
    haz "$aqui/apps/ajustes/instalar.sh" quitar
    # shellcheck disable=SC2086 # una palabra por paquete
    haz stow -D -d "$aqui/home" -t "$HOME" $paquetes_stow
    for clave in gtk-theme icon-theme cursor-theme cursor-size font-name color-scheme; do
        haz gsettings reset org.gnome.desktop.interface $clave || true
    done
    # La copia más antigua es la de antes de DogOS
    vieja=$(find "$copias" -mindepth 1 -maxdepth 1 -type d -name '2*' 2>/dev/null | sort | head -1 || true)
    if [[ $vieja ]]; then
        dice "$(frase "Devuelvo tus archivos de {carpeta}" carpeta "$vieja")"
        haz cp -a --no-clobber "$vieja/." "$HOME/"
    fi
    for f in "${compartidos[@]}"; do
        if [[ -f $vieja/$f ]]; then
            haz cp -a "$vieja/$f" "$HOME/$f"
        elif [[ $f == *chromium* && -f $HOME/$f ]]; then
            haz sed -i '/^# DogOS:/d; /^--load-extension=.*dogos/d' "$HOME/$f"
        elif [[ -f $HOME/$f ]]; then    # lo creó DogOS, pero otro programa puede haber añadido algo: se guarda
            haz mkdir -p "$(dirname "$copias/al-quitar/$f")"
            haz mv "$HOME/$f" "$copias/al-quitar/$f"
        fi
    done
    # Todo esto lo genera dogos-tema, y vuelve a salir solo si se instala otra vez
    haz rm -rf "$HOME"/.local/share/{themes,icons}/dogos{,-*} "$HOME/.local/share/color-schemes/DogOS.colors"
    if [[ -e /usr/share/sddm/themes/dogos ]] && si_no "$(frase "¿Quito también el inicio de sesión de DogOS? Pide tu contraseña")" s; then
        haz sudo "$aqui/system/sddm/instalar.sh" quitar
    fi
    [[ ! -s $estado/gestor-antes ]] || ojo "$(frase "Antes entrabas con {gestor}. Para volver: {orden}" gestor "$(cat "$estado/gestor-antes")" orden "sudo systemctl enable --force $(cat "$estado/gestor-antes")")"
    paso "$(frase "Listo. Cierra la sesión para terminar")"
    exit 0
fi

# ---- 1. Mirar el equipo, sin tocar nada ----
paso "$(frase "Miro tu equipo")"
command -v pacman >/dev/null && [[ $(uname -m) == x86_64 ]] || no "$(frase "DogOS se instala sobre Arch Linux de 64 bits")"
command -v sudo >/dev/null || no "$(frase "Falta sudo, y tu cuenta tiene que poder usarlo")"
[[ $aqui != *[[:space:]]* && $aqui != /tmp/* ]] || no "$(frase "Mueve la carpeta de DogOS a un sitio fijo y sin espacios, por ejemplo {ruta}: el escritorio la usa siempre" ruta "~/dogos-linux")"
[[ $aqui == "$HOME"/* ]] || no "$(frase "La carpeta de DogOS tiene que estar dentro de tu carpeta personal")"
(( $(df --output=avail -m "$HOME" | tail -1) > 6000 )) || no "$(frase "Hacen falta 6 GB libres")"
! instalado pulseaudio || no "$(frase "Tienes PulseAudio, y DogOS usa PipeWire. Cámbialo antes: {orden}" orden "sudo pacman -S pipewire-pulse")"

listas=(base)
tarjetas=$(cat /sys/class/drm/card*/device/vendor 2>/dev/null | sort -u || true)
[[ $tarjetas != *0x8086* ]] || listas+=(intel)
[[ $tarjetas != *0x1002* ]] || listas+=(amd)
if [[ $tarjetas == *0x10de* ]]; then
    ojo "$(frase "Tienes una tarjeta NVIDIA. DogOS no se ha probado con ellas y no instala su controlador: mira antes {ruta}" ruta "https://wiki.hypr.land/Nvidia/")"
fi
if compgen -G '/sys/class/power_supply/BAT*' >/dev/null; then
    if instalado power-profiles-daemon || instalado tuned; then dice "$(frase "Ya tienes un gestor de energía: se queda")"; else listas+=(portatil); fi
fi
mapfile -t faltan < <(for l in "${listas[@]}"; do cat "$aqui/packages/$l.txt"; done | sort -u | while read -r p; do instalado "$p" || echo "$p"; done)
dice "$(frase "Paquetes que faltan: {n}" n ${#faltan[@]}) (${listas[*]})"

# Lo que ya hay en el sitio de un archivo nuestro. Un enlace que lleva a esta carpeta es de una instalación anterior
mapfile -t estorban < <(
    cd "$aqui/home"
    { find -- */ \( -type f -o -type l \) -not -path '*/__pycache__/*' | cut -d/ -f2-; echo .config/hypr/hyprland.conf; } | while read -r f; do
        ruta=
        IFS=/ read -ra trozos <<< "$f"
        for t in "${trozos[@]}"; do
            ruta=${ruta:+$ruta/}$t
            [[ -e $HOME/$ruta || -L $HOME/$ruta ]] || break
            if [[ -L $HOME/$ruta ]]; then
                [[ $(readlink -m "$HOME/$ruta") == "$aqui"/* ]] || echo "$ruta"
                break
            fi
            [[ $ruta != "$f" ]] || echo "$ruta"
        done
    done | sort -u)
(( ! ${#estorban[@]} )) || dice "$(frase "Archivos tuyos que aparto a una copia: {n}" n ${#estorban[@]})"

gestor=$(basename "$(readlink /etc/systemd/system/display-manager.service 2>/dev/null)" .service 2>/dev/null || true)

# ---- 2. Preguntar ----
teclado=${DOGOS_TECLADO:-} perro=${DOGOS_PERRO:-}
[[ $teclado =~ ^(it|es|us|)$ ]] || no "DOGOS_TECLADO: it, es, us"
[[ $perro =~ ^(toby|charlotte|dos|paisaje|)$ ]] || no "DOGOS_PERRO: toby, charlotte, dos, paisaje"
nueva=; [[ -s $estado/eleccion.json ]] || nueva=1    # si ya hay ajustes, no se vuelven a preguntar
if [[ $nueva && -z $seguro ]]; then
    [[ $teclado ]] || { elige "$(frase "¿Qué teclado tienes? Con Alt+Shift se cambia entre los tres")" es=Español us="English (US)" it=Italiano; teclado=$elegido; }
    [[ $perro ]] || { elige "$(frase "¿Quién te acompaña?")" dos="$(frase "Los dos")" toby=Toby charlotte=Charlotte paisaje="$(frase "Solo paisaje")"; perro=$elegido; }
    echo
fi
[[ $DOGOS_IDIOMA == en ]] && de_fabrica=us || de_fabrica=$DOGOS_IDIOMA
[[ $de_fabrica =~ ^(it|es|us)$ ]] || de_fabrica=us
teclado=${teclado:-$de_fabrica} perro=${perro:-dos}
entrada=1
if [[ $gestor && $gestor != sddm ]]; then
    si_no "$(frase "Ahora entras con {gestor}. ¿Lo cambio por el inicio de sesión de DogOS?" gestor "$gestor")" n || entrada=
fi
red=
if ! systemctl is-enabled --quiet NetworkManager 2>/dev/null; then
    if systemctl is-enabled --quiet systemd-networkd 2>/dev/null || systemctl is-enabled --quiet iwd 2>/dev/null; then
        ojo "$(frase "Tu red no usa NetworkManager, y el panel del wifi lo necesita")"
        si_no "$(frase "¿Lo activo en el próximo arranque, en lugar de lo que usas ahora? Tendrás que volver a poner la clave del wifi")" n && red=cambia
    else
        red=activa
    fi
fi
zsh=
[[ $(getent passwd "$USER" | cut -d: -f7) == */zsh ]] || { si_no "$(frase "¿Uso ZSH en la terminal? Es la que lleva los colores y el saludo de DogOS")" s && zsh=1; }

paso "$(frase "Esto es lo que voy a hacer")"
dice "1. $(frase "Actualizar Arch e instalar {n} paquetes" n ${#faltan[@]})"
dice "2. $(frase "Enlazar la configuración de DogOS en tu carpeta personal")"
dice "3. $(frase "Preparar los colores, los idiomas y la app de Ajustes")"
[[ -z $entrada ]] && dice "4. $(frase "Activar los servicios")" || dice "4. $(frase "Activar los servicios y el inicio de sesión de DogOS")"
dice "$(frase "No toco el arranque del equipo. Te pedirá tu contraseña para lo que es del sistema")"
si_no "$(frase "¿Sigo?")" s || exit 0

# ---- 3. Paquetes ----
paso "$(frase "Paquetes")"
# Siempre con -u: en Arch, instalar sin actualizar puede romper programas
haz sudo pacman -Syu --needed ${seguro:+--noconfirm} "${faltan[@]}"

# ---- 4. La configuración ----
paso "$(frase "Configuración")"
copia=$copias/$(date +%Y%m%d-%H%M%S)
if [[ $nueva ]]; then
    for f in "${compartidos[@]}"; do
        [[ ! -f $HOME/$f ]] || { haz mkdir -p "$(dirname "$copia/$f")"; haz cp -a "$HOME/$f" "$copia/$f"; }
    done
fi
if (( ${#estorban[@]} )); then
    for f in "${estorban[@]}"; do
        haz mkdir -p "$(dirname "$copia/$f")"
        haz mv "$HOME/$f" "$copia/$f"
    done
    dice "$(frase "Tus archivos están en {carpeta}" carpeta "$copia")"
fi
# Estas carpetas son de todos los programas: tienen que existir para que Stow no las convierta en un enlace
haz mkdir -p "$HOME"/.config/{systemd/user,zsh,hypr} "$HOME"/.local/{bin,state/dogos,share/{icons,fonts,applications}}
# shellcheck disable=SC2086
haz stow -R -d "$aqui/home" -t "$HOME" $paquetes_stow
haz fc-cache -f

# ---- 5. Idioma, colores y app ----
paso "$(frase "Colores, idiomas y app de Ajustes")"
if [[ $nueva && ! $ensayo ]]; then    # dogos-tema completa lo que falte con lo de fábrica
    echo "$DOGOS_IDIOMA" > "$estado/idioma"
    printf '{\n  "tema": "%s"\n}\n' "$perro" > "$estado/eleccion.json"
    echo "$teclado" > "$estado/teclado-externo"
    "$HOME/.local/bin/dogos-equipo" "teclado_portatil=$teclado"
fi
haz "$HOME/.local/bin/dogos-idioma" preparar > "$tmp/idiomas" 2>&1 || { cat "$tmp/idiomas" >&2; false; }
haz "$HOME/.local/bin/dogos-tema" colores
# Sin la app, Super+A abre el menú sencillo: si no compila, se sigue
haz "$aqui/apps/ajustes/instalar.sh" || ojo "$(frase "La app de Ajustes no se ha podido compilar. El resto sigue; repítelo luego con {orden}" orden "$aqui/apps/ajustes/instalar.sh")"

# ---- 6. El sistema ----
paso "$(frase "Sistema")"
region=$(printf %s "$DOGOS_IDIOMA" | tr '[:lower:]' '[:upper:]'); [[ $DOGOS_IDIOMA != en ]] || region=GB
if ! locale -a 2>/dev/null | grep -qi "^${DOGOS_IDIOMA}_$region\.utf"; then    # sin él, las fechas saldrían en inglés
    haz sudo sed -i "s/^#\s*\(${DOGOS_IDIOMA}_$region\.UTF-8 \)/\1/" /etc/locale.gen
    haz sudo locale-gen
    haz "$HOME/.local/bin/dogos-tema" colores
fi
haz systemctl --user daemon-reload
haz systemctl --user enable "${servicios[@]}"
haz sudo systemctl enable bluetooth fstrim.timer
[[ " ${listas[*]} " != *" intel "* ]] || haz sudo systemctl enable thermald
[[ " ${listas[*]} " != *" portatil "* ]] || haz sudo systemctl enable tlp
if [[ $red ]]; then
    # De uno en uno: con uno que no existiera, systemctl no haría caso a los demás
    [[ $red != cambia ]] || for u in $(systemctl list-unit-files --state=enabled --no-legend 'systemd-networkd*' 'iwd*' | cut -d' ' -f1); do haz sudo systemctl disable "$u"; done
    haz sudo systemctl enable NetworkManager
fi
if [[ $entrada ]]; then
    haz sudo env DOGOS_SEGUIDO=1 "$aqui/system/sddm/instalar.sh"
    if [[ ! $ensayo ]]; then    # el cursor se saca de los iconos, que si no se harían al entrar por primera vez
        estacion=$("$HOME/.local/bin/dogos-tema" ver | jq -r .estacion)
        tono=$(PYTHONPATH=$aqui/lib python3 -c 'import cielo; print(cielo.tono(cielo.momento()))')
        "$HOME/.local/bin/dogos-iconos" "dogos-$estacion-$tono"
    fi
    [[ $ensayo ]] || "$HOME/.local/bin/dogos-tema" entrada "$(jq -r '.entrada // "igual"' "$estado/eleccion.json")"    # le deja el paisaje y el cursor
    if [[ $gestor && $gestor != sddm ]]; then
        [[ $ensayo ]] || echo "$gestor" > "$estado/gestor-antes"
        haz sudo systemctl enable --force sddm
    else
        haz sudo systemctl enable sddm
    fi
fi
[[ -z $zsh ]] || haz sudo chsh -s /usr/bin/zsh "$USER"

# ---- 7. Comprobar ----
if [[ ! $ensayo ]]; then
    paso "$(frase "Compruebo")"
    mal=0
    mira() { if [[ $2 ]]; then printf '  \e[32m✓\e[0m %s\n' "$1"; else printf '  \e[31m✗ %s\e[0m\n' "$1"; mal=1; fi; }
    mira "$(frase "Configuración enlazada")" "$([[ $(readlink -f ~/.config/hypr/hyprland.lua) == "$aqui"/* ]] && echo 1)"
    mira "$(frase "Colores y letras")" "$([[ -s $estado/colores.css && -s $estado/hypr.lua ]] && echo 1)"
    mira "$(frase "Servicios")" "$(systemctl --user is-enabled "${servicios[@]}" >/dev/null 2>&1 && echo 1)"
    mira "$(frase "Configuración de Hyprland sin errores")" "$(hyprland --verify-config --config ~/.config/hypr/hyprland.lua 2>&1 | grep -q 'config ok' && echo 1)"
    mira "$(frase "App de Ajustes")" "$([[ -x ~/.local/lib/dogos/ajustes ]] && echo 1)"
    [[ -z $entrada ]] || mira "$(frase "Inicio de sesión")" "$([[ -s /usr/share/sddm/themes/dogos/Main.qml ]] && systemctl is-enabled --quiet sddm && echo 1)"
    (( ! mal )) || ojo "$(frase "Hay algo por arreglar. Puedes repetir la instalación")"
fi
paso "$(frase "Listo")"
[[ $entrada ]] && dice "$(frase "Reinicia y entra en la sesión Hyprland (uwsm). Con Super+A abres los Ajustes")" ||
    dice "$(frase "Al entrar, elige la sesión Hyprland (uwsm). Con Super+A abres los Ajustes")"
dice "$(frase "El menú de arranque y el logo son aparte: mira el README")"
