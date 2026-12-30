#!/bin/bash
# Instala o quita el inicio de sesión de DogOS (tema de SDDM).
#
#   sudo system/sddm/instalar.sh           lo instala o lo actualiza; se ve en el próximo inicio de sesión
#   sudo system/sddm/instalar.sh quitar    lo deja como estaba: SDDM vuelve a su tema de reserva
#
# No reinicia SDDM: eso cerraría la sesión abierta. Con RAIZ=/carpeta lo monta ahí, para probar o para la ISO.
set -euo pipefail

raiz=${RAIZ:-}
tema=/usr/share/sddm/themes/dogos       # el tema
ajuste=/etc/sddm.conf.d/dogos.conf      # lo que le dice a SDDM que use ese tema
datos=/var/lib/dogos                    # la estación elegida; la escribe dogos-tema, sin sudo
cursor=/usr/share/icons/dogos-entrada   # el cursor, enlazado a $datos
teclado=/etc/X11/xorg.conf.d/90-dogos-teclado.conf   # los idiomas entre los que se puede elegir
aqui=$(dirname "$(readlink -f "$0")")
persona=${SUDO_USER:-$(id -un)}

[[ -n $raiz || $EUID -eq 0 ]] || { echo "Hace falta sudo: sudo $0 $*" >&2; exit 1; }
[[ $persona != root ]] || { echo "Lánzalo con sudo desde tu cuenta, no como root: así sé de quién es la estación." >&2; exit 1; }

if [[ ${1:-} == quitar ]]; then
    rm -f "$raiz$ajuste" "$raiz$teclado"                                    # primero el ajuste: así nunca apunta a un tema que no está
    rm -rf "$raiz$tema" "$raiz$datos" "$raiz$cursor"
    echo "Quitado. En el próximo inicio de sesión verás el tema de reserva de SDDM."
    exit
fi

# 1. Se monta aparte y se comprueba. Si algo falta, no se ha tocado nada
nuevo=$(mktemp -d)
trap 'rm -rf "$nuevo"' EXIT
python3 -I "$aqui/montar.py" "$nuevo/dogos"
for pieza in Main.qml datos.js theme.conf metadata.desktop Jersey10.ttf DogOSHuella.ttf fondos/invierno-noche.png; do
    [[ -s $nuevo/dogos/$pieza ]] || { echo "Falta $pieza; no instalo nada." >&2; exit 1; }
done

# 2. La carpeta de la estación, de la persona que usa el escritorio. SDDM solo la lee
install -d -m 755 -o "$persona" "$raiz$datos" "$raiz$datos/cursors"

# 3. El tema. theme.conf.user es el archivo que SDDM lee encima de theme.conf
ln -s "$datos/sddm.conf" "$nuevo/dogos/theme.conf.user"
chmod -R u=rwX,go=rX "$nuevo/dogos"
install -d "$raiz${tema%/*}" "$raiz${ajuste%/*}" "$raiz$cursor"
rm -rf "$raiz$tema"
cp -r "$nuevo/dogos" "$raiz$tema"

# 4. El cursor
printf '[Icon Theme]\nName=DogOS, inicio de sesión\nInherits=Adwaita\n' > "$raiz$cursor/index.theme"
ln -sfn "$datos/cursors" "$raiz$cursor/cursors"

# 5. Los idiomas del teclado, los mismos y en el mismo orden que en el escritorio. Aquí van juntos para
# todos los teclados: SDDM no sabe cuál se usa, y por eso se elige en pantalla. El número 90 hace que se
# lea después de 00-keyboard.conf, el del sistema, que no se toca
idiomas=$(sed -n 's/^local del_portatil *= *"\([a-z,]*\)".*/\1/p' "$aqui/../../home/hypr/.config/hypr/modulos/entrada.lua")
[[ $idiomas =~ ^[a-z]+(,[a-z]+)*$ ]] || { echo "No encuentro los idiomas en entrada.lua; el teclado se queda como estaba." >&2; idiomas=; }
# El elegido en Ajustes para el portátil va el primero: es con el que se escribe la contraseña
casa=$(getent passwd "$persona" | cut -d: -f6)
primero=$(sed -n 's/.*"teclado_portatil": *"\([a-z]*\)".*/\1/p' "$casa/.local/state/dogos/equipo.json" 2>/dev/null || true)
if [[ $idiomas && $primero ]]; then
    resto=,$idiomas,; resto=${resto/,$primero,/,}; resto=${resto#,}
    idiomas=$primero${resto:+,${resto%,}}
fi
if [[ -n $idiomas ]]; then
    install -d "$raiz${teclado%/*}"
    cat > "$raiz$teclado" <<FIN
# DogOS: idiomas del teclado en el inicio de sesión. Los escribe system/sddm/instalar.sh.
Section "InputClass"
        Identifier "dogos-teclado"
        MatchIsKeyboard "on"
        Option "XkbLayout" "$idiomas"
        Option "XkbOptions" "grp:alt_shift_toggle,terminate:ctrl_alt_bksp"
EndSection
FIN
    chmod 644 "$raiz$teclado"
fi
# El archivo de arriba vale para cada teclado, también los que se conecten después. Pero hasta la primera
# tecla, el servidor gráfico cree que solo hay inglés, y no dejaría elegir con el ratón. SDDM ejecuta esto
# antes de enseñar la pantalla
cat > "$raiz$tema/teclado.sh" <<FIN
#!/bin/sh
[ -z "$idiomas" ] || setxkbmap -layout "$idiomas" -option "" -option grp:alt_shift_toggle
exit 0
FIN
chmod 755 "$raiz$tema/teclado.sh"

# 6. Lo último, el ajuste que lo activa
cat > "$raiz$ajuste" <<FIN
# DogOS: tema del inicio de sesión. Para volver al de reserva, borra este archivo.
[Theme]
Current=dogos
CursorTheme=dogos-entrada
CursorSize=30

[X11]
# El tema ya se ajusta solo al tamaño de la pantalla: ampliado otra vez, los píxeles saldrían borrosos
EnableHiDPI=false
DisplayCommand=$tema/teclado.sh
FIN
chmod 644 "$raiz$ajuste" "$raiz$cursor/index.theme"

[[ -z ${DOGOS_SEGUIDO:-} ]] || exit 0    # ese paso lo da el instalador general
echo "Instalado. Falta un paso, sin sudo, para que tome tu estación y tu cursor:"
echo "    dogos-tema entrada igual"
