#!/bin/bash
# Prueba, instala o quita el menú de arranque de DogOS.
#
#   sudo system/grub/instalar.sh probar    añade "Probar el menú de DogOS" al final del menú de siempre, que no cambia
#   sudo system/grub/instalar.sh fijar     lo deja como menú principal y guarda el de siempre en grub.cfg.antes
#   sudo system/grub/instalar.sh quitar    vuelve al menú de siempre y borra todo lo de DogOS
#
# Detrás de probar o fijar se puede decir la estación: primavera, verano, otono, invierno, o auto para que cambie
# sola con la fecha. Si no se dice, se queda la que hubiera; la primera vez, auto.
#
# Nunca toca el programa de GRUB (BOOTX64.EFI). Si el menú fijado fallara: tecla c y configfile /grub/antes.cfg
# Con RAIZ=/carpeta trabaja ahí, para probarlo sin tocar /boot.
set -euo pipefail

grub=${RAIZ:-}/boot/grub
programa=${RAIZ:-}/boot/EFI/BOOT/BOOTX64.EFI
tema=$grub/themes/dogos
estaciones=(primavera verano otono invierno)
aqui=$(dirname "$(readlink -f "$0")")
no() { echo "$1 No he cambiado nada." >&2; exit 1; }

[[ ${1:-} =~ ^(probar|fijar|quitar)$ ]] || { sed -n '2,11s/^# \{0,1\}//p' "$0"; exit 1; }
estacion=${2:-$(sed -n 's/^set estacion=//p' "$tema/estacion.cfg" 2>/dev/null || true)}
estacion=${estacion:-auto}
[[ " auto ${estaciones[*]} " == *" $estacion "* ]] || no "No conozco la estación $estacion. Vale auto, ${estaciones[*]}."
[[ -n ${RAIZ:-} || $EUID -eq 0 ]] || no "Hace falta sudo: sudo $0 $1."
[[ -s $grub/grub.cfg ]] || no "No encuentro $grub/grub.cfg."
# custom.cfg podría ser de otra persona: solo se toca si es el nuestro
[[ ! -e $grub/custom.cfg ]] || grep -q "^# DogOS" "$grub/custom.cfg" || no "Ya hay un custom.cfg que no es de DogOS."

fijado() { grep -q "^# DogOS" "$grub/grub.cfg"; }     # ¿el menú principal ya es el nuestro?
igual() { cmp "$1" "$2" || { echo "¡$2 no se ha copiado bien! No reinicies y avisa." >&2; exit 1; }; }

comprobar() {
    for m in regexp chain all_video gfxterm gfxterm_background gfxmenu png search_fs_file efifwsetup datehook test; do
        [[ -s $grub/x86_64-efi/$m.mod ]] || no "A GRUB le falta el módulo $m."
    done
    for f in dogos.cfg custom.cfg antes.cfg; do grub-script-check "$aqui/$f" || no "$f tiene un error."; done
    for e in "${estaciones[@]}"; do
        [[ -s $aqui/temas/$e/theme.txt ]] || no "Falta el tema: node system/grub/montar.js $e."
    done
}
copiar_tema() {     # las cuatro estaciones; se montan al lado y se cambian de una vez
    rm -rf "$tema.nuevo"
    mkdir -p "$tema.nuevo"
    for e in "${estaciones[@]}"; do
        cp -r "$aqui/temas/$e" "$tema.nuevo/$e"
        diff -r "$aqui/temas/$e" "$tema.nuevo/$e"
    done
    echo "set estacion=$estacion" > "$tema.nuevo/estacion.cfg"
    rm -rf "$tema"
    mv "$tema.nuevo" "$tema"
    cp "$aqui/dogos.cfg" "$grub/dogos.cfg"
    igual "$aqui/dogos.cfg" "$grub/dogos.cfg"
}

antes=$(sha256sum "$programa")
case $1 in
probar)
    ! fijado || no "El menú de DogOS ya es el principal. Para ponerlo al día usa fijar."
    grep -q custom.cfg "$grub/grub.cfg" || no "El menú actual no lee custom.cfg."
    comprobar
    antes_menu=$(sha256sum "$grub/grub.cfg")
    copiar_tema
    cp "$aqui/custom.cfg" "$grub/custom.cfg"        # la línea del menú va la última, cuando ya está todo lo que abre
    igual "$aqui/custom.cfg" "$grub/custom.cfg"
    [[ $antes_menu == "$(sha256sum "$grub/grub.cfg")" ]] || { echo "¡El menú de siempre ha cambiado! No reinicies y avisa." >&2; exit 1; }
    echo "Listo. El menú de siempre no ha cambiado."
    echo "Al encender, baja hasta la última línea: Probar el menú de DogOS"
    ;;
fijar)
    comprobar
    [[ -s ${RAIZ:-}/boot/EFI/Linux/arch-linux-zen.efi || -s ${RAIZ:-}/boot/EFI/Linux/arch-linux-lts.efi ]] || no "No encuentro ningún núcleo en /boot/EFI/Linux."
    copiar_tema
    if ! fijado; then                               # el de siempre se guarda y se comprueba antes de sustituirlo
        cp "$grub/grub.cfg" "$grub/grub.cfg.antes"
        igual "$grub/grub.cfg" "$grub/grub.cfg.antes"
    fi
    cp "$aqui/antes.cfg" "$grub/antes.cfg"
    igual "$aqui/antes.cfg" "$grub/antes.cfg"
    cp "$aqui/dogos.cfg" "$grub/grub.cfg.nuevo"
    igual "$aqui/dogos.cfg" "$grub/grub.cfg.nuevo"
    sync
    mv "$grub/grub.cfg.nuevo" "$grub/grub.cfg"      # de una vez: nunca queda un menú a medias
    rm -f "$grub/custom.cfg"                        # ya no hace falta la línea de prueba
    echo "Listo. Al encender saldrá el menú de DogOS (estación: $estacion). El de siempre está en grub.cfg.antes."
    ;;
quitar)
    if fijado; then
        [[ -s $grub/grub.cfg.antes ]] || no "No encuentro el menú de siempre (grub.cfg.antes)."
        mv "$grub/grub.cfg.antes" "$grub/grub.cfg"
    fi
    rm -rf "$grub/custom.cfg" "$grub/dogos.cfg" "$grub/antes.cfg" "$grub/grub.cfg.antes" "$grub/grub.cfg.nuevo" "$tema" "$tema.nuevo"
    echo "Quitado. Queda solo el menú de siempre."
    ;;
esac
sync
[[ $antes == "$(sha256sum "$programa")" ]] || { echo "¡El programa de GRUB ha cambiado! No reinicies y avisa." >&2; exit 1; }
