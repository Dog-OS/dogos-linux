#!/bin/bash
# Prueba el menú de arranque de DogOS sin tocar el de siempre.
#
#   sudo system/grub/instalar.sh probar    añade "Probar el menú de DogOS" al final del menú actual
#   sudo system/grub/instalar.sh quitar    borra lo que añadió
#
# No cambia grub.cfg ni el programa de GRUB: si la prueba sale mal, se apaga, se enciende y sale el menú de siempre.
# Con RAIZ=/carpeta trabaja ahí, para probarlo sin tocar /boot.
set -euo pipefail

grub=${RAIZ:-}/boot/grub
programa=${RAIZ:-}/boot/EFI/BOOT/BOOTX64.EFI
tema=$grub/themes/dogos
estacion=verano
aqui=$(dirname "$(readlink -f "$0")")
no() { echo "$1 No he cambiado nada." >&2; exit 1; }

[[ ${1:-} == probar || ${1:-} == quitar ]] || { sed -n '2,8s/^# \{0,1\}//p' "$0"; exit 1; }
[[ -n ${RAIZ:-} || $EUID -eq 0 ]] || no "Hace falta sudo: sudo $0 $1."
[[ -s $grub/grub.cfg ]] || no "No encuentro $grub/grub.cfg."
# custom.cfg podría ser de otra persona: solo se toca si es el nuestro
[[ ! -e $grub/custom.cfg ]] || grep -q "^# DogOS" "$grub/custom.cfg" || no "Ya hay un custom.cfg que no es de DogOS."

case $1 in
probar)
    # 1. Comprobar antes de escribir
    grep -q custom.cfg "$grub/grub.cfg" || no "El menú actual no lee custom.cfg."
    for m in regexp chain all_video gfxterm gfxmenu png search_fs_file efifwsetup; do
        [[ -s $grub/x86_64-efi/$m.mod ]] || no "A GRUB le falta el módulo $m."
    done
    for f in dogos.cfg custom.cfg; do grub-script-check "$aqui/$f" || no "$f tiene un error."; done
    [[ -s $aqui/temas/$estacion/theme.txt ]] || no "Falta el tema: node system/grub/montar.js $estacion."
    antes=$(sha256sum "$grub/grub.cfg" "$programa")

    # 2. Copiar al lado. La línea del menú va la última, cuando ya está todo lo que abre
    mkdir -p "$grub/themes"
    rm -rf "$tema.nuevo"
    cp -r "$aqui/temas/$estacion" "$tema.nuevo"
    diff -r "$aqui/temas/$estacion" "$tema.nuevo"
    rm -rf "$tema"
    mv "$tema.nuevo" "$tema"
    cp "$aqui/dogos.cfg" "$grub/dogos.cfg"
    cp "$aqui/custom.cfg" "$grub/custom.cfg"
    sync
    cmp "$aqui/dogos.cfg" "$grub/dogos.cfg"
    cmp "$aqui/custom.cfg" "$grub/custom.cfg"

    # 3. El menú de siempre tiene que seguir igual, byte a byte
    [[ $antes == "$(sha256sum "$grub/grub.cfg" "$programa")" ]] || { echo "¡El menú de siempre ha cambiado! No reinicies y avisa." >&2; exit 1; }
    echo "Listo. El menú de siempre no ha cambiado."
    echo "Al encender, baja hasta la última línea: Probar el menú de DogOS"
    ;;
quitar)
    rm -rf "$grub/custom.cfg" "$grub/dogos.cfg" "$tema" "$tema.nuevo"
    sync
    echo "Quitado. Queda solo el menú de siempre."
    ;;
esac
