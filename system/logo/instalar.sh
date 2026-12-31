#!/bin/bash
# Cambia el logo de Arch que sale entre GRUB y el inicio de sesión por el de DogOS Linux, animado. Solo en linux-zen.
#
#   sudo system/logo/instalar.sh probar    instala Plymouth y crea un arranque aparte: Elegir núcleo > Arch Linux · prueba
#   sudo system/logo/instalar.sh fijar     pone en linux-zen lo que se ha probado, también para las próximas actualizaciones
#   sudo system/logo/instalar.sh quitar    vuelve al logo de Arch y quita todo lo anterior
#
# El logo va dentro del archivo del núcleo (UKI). Si uno no arrancara: Elegir núcleo > Arch Linux · lts, o F12 > DogOS rescate.
set -euo pipefail

linux=/boot/EFI/Linux
zen=$linux/arch-linux-zen.efi
lts=$linux/arch-linux-lts.efi
prueba=$linux/dogos-prueba.efi
ajustes=/etc/mkinitcpio.d/linux-zen.preset              # de aquí lee pacman cómo rehacer linux-zen en cada actualización
nuestro=/etc/dogos/arranque                             # aquí van la imagen y las opciones que se le añaden
tema=/usr/share/plymouth/themes/dogos
unidades=/etc/systemd/system
de_arch=/usr/share/systemd/bootctl/splash-arch.bmp
vieja=/usr/local/share/dogos/arranque.bmp               # la primera versión, sin animación, la dejaba aquí
aqui=$(dirname "$(readlink -f "$0")")
no() { echo "$1" >&2; exit 1; }
mal() { echo "¡$1 No reinicies y avisa. Si ya has reiniciado, elige Arch Linux · lts." >&2; exit 1; }

[[ ${1:-} =~ ^(probar|fijar|quitar)$ ]] || { sed -n '2,8s/^# \{0,1\}//p' "$0"; exit 1; }
[[ $EUID -eq 0 ]] || no "Hace falta sudo: sudo $0 $1."
[[ -s $zen && -s $lts ]] || no "Tienen que estar los dos núcleos, zen y lts, en $linux. No he cambiado nada."
[[ -s $ajustes ]] || no "No encuentro $ajustes. No he cambiado nada."
version=$(grep -lx linux-zen /usr/lib/modules/*/pkgbase | head -1 | cut -d/ -f5)
[[ -n $version ]] || no "No encuentro los módulos de linux-zen. No he cambiado nada."

fijado() { grep -q "^# DogOS" "$ajustes"; }
# Un UKI guarda cada cosa en su sección: .splash la imagen fija, .cmdline las opciones, .initrd lo que se carga antes que el disco
seccion() { objcopy -O binary --only-section="$1" "$2" /dev/stdout 2>/dev/null; }
de_version() { [[ $(seccion .uname "$1" | tr -d '\0') == "$version" ]]; }
con_imagen() { cmp -s <(seccion .splash "$2" | head -c "$(stat -c %s "$1")") "$1"; }
animado() {
    local t; t=$(mktemp)
    seccion .initrd "$1" > "$t"
    lsinitcpio -l "$t" > "$t.lista" 2>/dev/null || true
    local bien=0
    grep -q "themes/dogos/dogos.script" "$t.lista" && grep -q "bin/plymouthd" "$t.lista" && [[ $(seccion .cmdline "$1" | tr -d '\0') == *" splash"* ]] && bien=1
    rm -f "$t" "$t.lista"
    (( bien ))
}

# construir DESTINO IMAGEN [opciones de mkinitcpio]: igual que lo hace pacman, pero en una carpeta aparte.
# Solo si ha salido bien se copia al lado del destino, se compara y se cambia de una vez: nunca queda un núcleo a medias.
construir() {
    local destino=$1 imagen=$2 lts_antes; shift 2
    (( $(df --output=avail -m "$linux" | tail -1) > 150 )) || no "Hacen falta 150 MB libres en /boot. Tus núcleos no han cambiado."
    lts_antes=$(sha256sum "$lts")
    tmp=$(mktemp -d); nuevo=$destino.nuevo; trap 'rm -rf "$tmp" "$nuevo"' EXIT
    echo "Preparo linux-zen $version. Tarda un poco."
    mkinitcpio -k "$version" -U "$tmp/nucleo.efi" --splash "$imagen" "$@" > "$tmp/registro" 2>&1 || { tail -5 "$tmp/registro" >&2; no "mkinitcpio ha fallado. Tus núcleos no han cambiado."; }
    { de_version "$tmp/nucleo.efi" && con_imagen "$imagen" "$tmp/nucleo.efi"; } || no "El archivo no ha salido bien. Tus núcleos no han cambiado."
    [[ $destino != "$prueba" ]] || animado "$tmp/nucleo.efi" || no "Al archivo le falta la animación. Tus núcleos no han cambiado."
    { cp "$tmp/nucleo.efi" "$nuevo" && cmp "$tmp/nucleo.efi" "$nuevo"; } || no "La copia a /boot no ha salido bien. Tus núcleos no han cambiado."
    mv "$nuevo" "$destino"
    [[ $lts_antes == "$(sha256sum "$lts")" ]] || mal "linux-lts ha cambiado!"
}
sin_bloque() { sed -i -e '/^# DogOS/,$d' -e "/^default_options=/s|$vieja|$de_arch|" "$ajustes"; }

case $1 in
probar)
    grep -q "^# DogOS" /boot/grub/grub.cfg || no "El menú de DogOS no está fijado: sudo system/grub/instalar.sh fijar. No he cambiado nada."
    # 1. Antes que Plymouth, los ajustes que lo dejan dormido si el núcleo no lleva «splash»: así linux-lts no lo nota
    install -Dm644 "$aqui/unidades/dogos-splash.conf" "$unidades/plymouth-.service.d/dogos-splash.conf"
    install -Dm644 "$aqui/unidades/dogos-final.conf" "$unidades/plymouth-quit.service.d/dogos-final.conf"
    # 2. Plymouth. Al instalarlo, pacman rehace los dos núcleos con los ajustes de siempre, como en cualquier actualización
    pacman -Q plymouth > /dev/null 2>&1 || pacman -S --needed plymouth || no "Plymouth no se ha instalado. Tus núcleos no han cambiado."
    systemctl daemon-reload || true
    # 3. El tema y las opciones
    rm -rf "$tema"
    install -d "$tema"
    install -m644 "$aqui"/tema/* "$aqui"/piezas/* "$tema"
    install -Dm644 "$aqui/ajustes/plymouthd.conf" /etc/plymouth/plymouthd.conf
    install -Dm644 "$aqui/ajustes/mkinitcpio.conf" "$nuestro/mkinitcpio.conf"
    install -Dm644 "$aqui/ajustes/logo.conf" "$nuestro/opciones/20-logo.conf"
    ln -sfn /etc/kernel/cmdline "$nuestro/opciones/10-las-de-siempre.conf"
    install -m644 "$aqui/imagen.bmp" "$nuestro/imagen.bmp"
    # 4. El arranque de prueba, y el menú aprende a enseñarlo
    construir "$prueba" "$nuestro/imagen.bmp" -c "$nuestro/mkinitcpio.conf" --cmdline "$nuestro/opciones"
    "$aqui/../grub/instalar.sh" fijar > /dev/null
    echo "Listo. La primera opción del menú y linux-lts arrancan igual que antes."
    echo "Al encender: Elegir núcleo > Arch Linux · prueba"
    ;;
fijar)
    if [[ ! -s $prueba ]] && fijado && cmp -s "$aqui/imagen.bmp" "$nuestro/imagen.bmp" && con_imagen "$nuestro/imagen.bmp" "$zen"; then
        echo "Ya estaba fijado: linux-zen arranca con este logo. No hay nada más que hacer."
        exit
    fi
    [[ -s $prueba ]] || no "Primero hay que probarlo: sudo $0 probar. No he cambiado nada."
    de_version "$prueba" || no "El núcleo se ha actualizado desde la prueba. Repite probar. No he cambiado nada."
    animado "$prueba" || no "La prueba que hay es la antigua, sin animación. Repite probar. No he cambiado nada."
    sin_bloque
    cat >> "$ajustes" <<FIN
# DogOS: logo animado. Lo pone y lo quita system/logo/instalar.sh. Estas líneas mandan sobre las de arriba
default_config="$nuestro/mkinitcpio.conf"
default_cmdline="$nuestro/opciones"
default_options="--splash $nuestro/imagen.bmp"
FIN
    mv "$prueba" "$zen"                                  # el mismo archivo que ya has arrancado
    rm -f "$vieja"
    echo "Listo. linux-zen arranca con el logo animado, y lo conservará al actualizarse. linux-lts no ha cambiado."
    ;;
quitar)
    if fijado || grep -q "$vieja" "$ajustes"; then
        construir "$zen" "$de_arch"
        sin_bloque
    fi
    rm -f "$prueba" "$vieja"
    if pacman -Q plymouth > /dev/null 2>&1; then pacman -Rs plymouth || no "Plymouth sigue instalado, pero ya no hace nada. Los dos núcleos llevan el logo de Arch."; fi
    rm -rf "$tema" "$nuestro" "$unidades/plymouth-.service.d/dogos-splash.conf" "$unidades/plymouth-quit.service.d/dogos-final.conf"
    rmdir --ignore-fail-on-non-empty /etc/dogos "$unidades/plymouth-.service.d" "$unidades/plymouth-quit.service.d" 2>/dev/null || true
    rm -f /etc/plymouth/plymouthd.conf.pacsave /var/lib/plymouth/boot-duration
    systemctl daemon-reload || true
    echo "Quitado. Los dos núcleos llevan el logo de Arch."
    ;;
esac
sync
