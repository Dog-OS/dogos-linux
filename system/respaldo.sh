#!/bin/bash
# Copia de seguridad de todo lo que interviene en el arranque, antes de tocar GRUB, SDDM o el logo.
#
#   sudo system/respaldo.sh      la guarda en /var/backups/dogos/arranque-FECHA y comprueba que es idéntica
#
# Solo lee del sistema; lo único que escribe es la copia.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Hace falta sudo: sudo $0" >&2; exit 1; }

copia=/var/backups/dogos/arranque-$(date +%Y%m%d-%H%M%S)
install -d -m 700 "$copia"      # solo la lee root, igual que /boot

for ruta in /boot /etc/default/grub /etc/grub.d /etc/kernel /etc/mkinitcpio.conf /etc/mkinitcpio.conf.d \
            /etc/mkinitcpio.d /etc/sddm.conf /etc/sddm.conf.d /etc/plymouth; do
    [[ -e $ruta ]] || continue
    cp -a --parents "$ruta" "$copia"            # --parents: /boot queda en copia/boot, /etc/kernel en copia/etc/kernel
    diff -r "$ruta" "$copia$ruta"               # si algo no es igual, lo dice y se para aquí
    echo "copiado e idéntico: $ruta"
done
efibootmgr -v > "$copia/entradas-de-la-placa.txt"   # qué puede arrancar la placa y en qué orden
pacman -Q > "$copia/paquetes.txt"
sync                                                # que esté en el disco de verdad, no solo en memoria

echo
echo "Copia lista: $copia ($(du -sh "$copia" | cut -f1))"
