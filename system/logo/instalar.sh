#!/bin/bash
# Cambia el logo de Arch que sale entre GRUB y Linux por el de DogOS Linux. Solo en linux-zen: linux-lts no se toca nunca.
#
#   sudo system/logo/instalar.sh probar    crea un arranque aparte: en el menú, Elegir núcleo > Arch Linux · prueba
#   sudo system/logo/instalar.sh fijar     pone en linux-zen lo que se ha probado, también para las próximas actualizaciones
#   sudo system/logo/instalar.sh quitar    vuelve al logo de Arch y borra la prueba
#
# El logo va dentro del archivo del núcleo (UKI). Si uno no arrancara: Elegir núcleo > Arch Linux · lts, o F12 > DogOS rescate.
# Con RAIZ=/carpeta trabaja ahí, para probarlo sin tocar /boot ni /etc.
set -euo pipefail

raiz=${RAIZ:-}
linux=$raiz/boot/EFI/Linux
zen=$linux/arch-linux-zen.efi
prueba=$linux/dogos-prueba.efi
ajustes=$raiz/etc/mkinitcpio.d/linux-zen.preset         # de aquí lee pacman qué logo poner en cada actualización
de_arch=/usr/share/systemd/bootctl/splash-arch.bmp
imagen=$raiz/usr/local/share/dogos/arranque.bmp
aqui=$(dirname "$(readlink -f "$0")")
no() { echo "$1 No he cambiado nada." >&2; exit 1; }
mal() { echo "¡$1 No reinicies y avisa. Si ya has reiniciado, elige Arch Linux · lts." >&2; exit 1; }

[[ ${1:-} =~ ^(probar|fijar|quitar)$ ]] || { sed -n '2,8s/^# \{0,1\}//p' "$0"; exit 1; }
[[ -n $raiz || $EUID -eq 0 ]] || no "Hace falta sudo: sudo $0 $1."
[[ -s $zen && -s $linux/arch-linux-lts.efi ]] || no "Tienen que estar los dos núcleos, zen y lts, en $linux."
[[ -s $ajustes ]] || no "No encuentro $ajustes."

fijado() { grep -q "^default_options=.*$imagen" "$ajustes"; }
# Un UKI guarda cada cosa en su sección: .splash es el logo y .uname la versión del núcleo
seccion() { objcopy -O binary --only-section="$1" "$2" /dev/stdout 2>/dev/null | tr -d '\0'; }
con_logo() { cmp -s <(objcopy -O binary --only-section=.splash "$2" /dev/stdout 2>/dev/null | head -c "$(stat -c %s "$1")") "$1"; }
version=$(grep -lx linux-zen /usr/lib/modules/*/pkgbase | head -1 | cut -d/ -f5)
[[ -n $version ]] || no "No encuentro los módulos de linux-zen."

# construir LOGO DESTINO: igual que lo hace pacman y con los mismos ajustes, pero en una carpeta aparte.
# Solo si ha salido bien se copia al lado del destino, se compara y se cambia de una vez: nunca queda un núcleo a medias.
construir() {
    (( $(df --output=avail -m "$linux" | tail -1) > 150 )) || no "Hacen falta 150 MB libres en /boot."
    tmp=$(mktemp -d); nuevo=$2.nuevo; trap 'rm -rf "$tmp" "$nuevo"' EXIT
    echo "Preparo linux-zen $version. Tarda un poco."
    mkinitcpio -k "$version" -U "$tmp/nucleo.efi" --splash "$1" > "$tmp/registro" 2>&1 || { tail -5 "$tmp/registro" >&2; no "mkinitcpio ha fallado."; }
    [[ $(seccion .uname "$tmp/nucleo.efi") == "$version" ]] && con_logo "$1" "$tmp/nucleo.efi" || no "El archivo no ha salido bien."
    cp "$tmp/nucleo.efi" "$2.nuevo" && cmp "$tmp/nucleo.efi" "$2.nuevo" || no "La copia a /boot no ha salido bien."
    mv "$2.nuevo" "$2"
}

lts_antes=$(sha256sum "$linux/arch-linux-lts.efi")
case $1 in
probar)
    grep -q "^# DogOS" "$raiz/boot/grub/grub.cfg" || no "El menú de DogOS no está fijado: sudo system/grub/instalar.sh fijar."
    construir "$aqui/imagen.bmp" "$prueba"
    "$aqui/../grub/instalar.sh" fijar > /dev/null       # el menú aprende a enseñar la línea de prueba
    echo "Listo. Tus dos núcleos no han cambiado."
    echo "Al encender: Elegir núcleo > Arch Linux · prueba"
    ;;
fijar)
    [[ -s $prueba ]] || no "Primero hay que probarlo: sudo $0 probar."
    [[ $(seccion .uname "$prueba") == "$version" ]] || no "El núcleo se ha actualizado desde la prueba. Repite probar."
    con_logo "$aqui/imagen.bmp" "$prueba" || no "El logo ha cambiado desde la prueba. Repite probar."
    fijado || grep -q "^default_options=.*$de_arch" "$ajustes" || no "$ajustes no tiene la línea del logo de Arch."
    install -Dm644 "$aqui/imagen.bmp" "$imagen"
    sed -i "/^default_options=/s|$de_arch|$imagen|" "$ajustes"
    fijado || mal "No se ha podido cambiar $ajustes!"
    mv "$prueba" "$zen"                                  # el mismo archivo que ya has arrancado
    echo "Listo. linux-zen enseña el logo de DogOS Linux, y lo conservará al actualizarse. linux-lts no ha cambiado."
    ;;
quitar)
    if fijado; then
        construir "$de_arch" "$zen"
        sed -i "/^default_options=/s|$imagen|$de_arch|" "$ajustes"
        ! fijado || mal "No se ha podido cambiar $ajustes!"
    fi
    rm -f "$prueba"
    rm -f "$imagen"
    echo "Quitado. Los dos núcleos llevan el logo de Arch."
    ;;
esac
sync
[[ $lts_antes == "$(sha256sum "$linux/arch-linux-lts.efi")" ]] || mal "linux-lts ha cambiado!"
