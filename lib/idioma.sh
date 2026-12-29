# Textos traducidos en los guiones de Bash y ZSH. Lo mismo que tr() en Python:
#   frase "En silencio"
#   frase "Brillo {nivel}%" nivel 40      los huecos van detrás: nombre y valor
frase() {
    local elegido= texto=$1
    { read -r elegido < "$HOME/.local/state/dogos/idioma"; } 2>/dev/null || elegido=${LANG:0:2}
    # gettext busca ~/.local/state/dogos/idiomas/<LANGUAGE>/LC_MESSAGES/dogos.mo. El español ya está escrito
    [[ $elegido == es ]] || texto=$(LANGUAGE=$elegido TEXTDOMAINDIR=$HOME/.local/state/dogos/idiomas gettext dogos "$1" 2>/dev/null) || texto=$1
    shift
    while (( $# > 1 )); do texto=${texto//"{$1}"/$2}; shift 2; done
    printf '%s' "$texto"
}
