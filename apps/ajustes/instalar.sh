#!/bin/bash
# Compila la app de Ajustes (Rust, GTK 4) y la deja en ~/.local. No necesita contraseña.
#
#   apps/ajustes/instalar.sh           compila e instala
#   apps/ajustes/instalar.sh quitar    la quita: SUPER+A vuelve al menú de siempre
set -euo pipefail
programa=~/.local/lib/dogos/ajustes
menu=~/.local/share/applications/org.dogos.Ajustes.desktop
cd "$(dirname "$(readlink -f "$0")")"

case ${1:-} in
quitar) rm -f "$programa" "$menu"; echo "Quitada."; exit ;;
"") ;;
*) sed -n '2,5s/^# \{0,1\}//p' "$0"; exit 1 ;;
esac
command -v cargo > /dev/null || { echo "Falta rust: sudo pacman -S --needed rust" >&2; exit 1; }
cargo build --release --locked
# install deja el archivo nuevo en su sitio de una vez, aunque la app esté abierta
install -Dm755 "${CARGO_TARGET_DIR:-target}/release/dogos-ajustes" "$programa"
install -Dm644 org.dogos.Ajustes.desktop "$menu"
# El engranaje de DogOS, que dogos-tema colorea con la estación. En un .desktop la ruta tiene que ir completa
sed -i "s|^Icon=.*|Icon=$HOME/.local/state/dogos/barra/medio-engranaje.svg|" "$menu"
echo "Instalada. Se abre con SUPER+A."
