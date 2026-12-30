# DogOS · línea de órdenes de ZSH, sin frameworks. La carga ~/.zshrc.
#
#   carpeta   git rama* ⟨dónde está⟩ ↑2   entorno
#   huella ›  lo que escribes
#
# El * dice que hay cambios sin guardar en git. Después de la rama: un portátil si solo está en este
# equipo, o el logo de GitHub, GitLab... con ↑ lo que falta por subir y ↓ lo que falta por bajar.
# Si la orden anterior falló, la huella se pone roja y enseña el número del error.

autoload -Uz add-zsh-hook
zmodload zsh/datetime zsh/stat
setopt prompt_subst   # lo que va en ${...} dentro de PROMPT se calcula cada vez

path=("$HOME/.local/bin" $path); typeset -U path   # programas propios, sin repetir
alias ls='ls --color=auto' grep='grep --color=auto'
# fastfetch enseña lo mismo que dogos: el perro, los colores y el idioma elegidos. Con -c, la configuración que le pidas
fastfetch() { if (( ${argv[(I)(-c|--config*)]} )); then command fastfetch "$@"; else dogos "$@"; fi }

# ---- Historial: compartido entre terminales y sin repetidos
HISTSIZE=20000 SAVEHIST=20000
setopt share_history hist_ignore_all_dups hist_ignore_space   # con un espacio delante, no se guarda
setopt hist_verify   # sudo !! enseña la orden completa y espera otro Intro antes de ejecutarla

# ---- Teclas que cada terminal manda a su manera
bindkey '^[[H' beginning-of-line '^[[F' end-of-line '^[[3~' delete-char
bindkey '^[[1~' beginning-of-line '^[[4~' end-of-line   # Inicio y Fin en la consola de rescate
bindkey '^[[1;5C' emacs-forward-word '^[[1;5D' backward-word '^[[3;5~' kill-word   # Ctrl con flechas y Supr: por palabras
# Flecha arriba: busca en el historial lo que empieza como lo ya escrito
autoload -Uz up-line-or-beginning-search down-line-or-beginning-search
zle -N up-line-or-beginning-search; zle -N down-line-or-beginning-search
bindkey '^[[A' up-line-or-beginning-search '^[[B' down-line-or-beginning-search

# ---- Completar con Tab: menú con flechas, y sin distinguir mayúsculas
zstyle ':completion:*' menu select
zstyle ':completion:*' matcher-list 'm:{a-zA-Z}={A-Za-z}'
zstyle ':completion:*' list-colors 'di=1;34' 'ln=1;36' 'ex=1;32'   # carpetas, enlaces y programas, como en ls

# ---- Colores de lo que escribes (zsh-syntax-highlighting; lo que no está aquí sale como el texto normal)
# Por su nombre, no por su valor: así son los de la estación y cambian con ella
typeset -gA ZSH_HIGHLIGHT_STYLES=(
    unknown-token     fg=red,underline   # no existe o está mal escrito. Subrayado además de rojo: nunca solo color
    precommand        fg=green,bold      # sudo y otros que ejecutan lo que va detrás
    path              fg=blue            # existe: del color de la carpeta de la línea de arriba
    autodirectory     fg=blue            # una carpeta sola: entra en ella
    suffix-alias      fg=green
    globbing          fg=magenta         # * y ?, que se cambian por nombres de archivos
    history-expansion fg=magenta         # !!
    comment           fg=8
)

typeset -gA dogos=(acento yellow grupo green alerta red apagado 8)   # por si aún no hay tema

# ---- Colores del tema: si cambió la estación, esta terminal se repinta sola
dogos_colores() {
    local archivo=$HOME/.local/state/dogos/terminal.zsh
    local -a fecha
    zstat -A fecha +mtime -- $archivo 2>/dev/null || return
    [[ $fecha[1] == $dogos_fecha ]] && return
    source $archivo
    typeset -g ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE=fg=${dogos[apagado]}   # la sugerencia, más apagada que lo escrito
    # La primera vez los colores ya son los buenos; kitty se entera por su cuenta
    [[ -n $dogos_fecha && $TERM == foot* ]] && print -rn -- $dogos_repintar
    typeset -g dogos_fecha=$fecha[1]
}

# ---- Aviso de tarea larga: notificación y tejado rojo, solo si no estás mirando la ventana
: ${DOGOS_LARGA:=30}   # segundos
dogos_frases=${${(%):-%x}:A:h:h:h:h:h}/lib/idioma.sh   # %x es este archivo y :A sigue el enlace de Stow hasta el repo
dogos_empieza() { dogos_orden=$1 dogos_inicio=$EPOCHSECONDS }
dogos_termina() {
    local fallo=$?   # lo primero: cualquier otra orden lo borraría
    [[ -n $dogos_inicio ]] || return
    local -i s=$(( EPOCHSECONDS - dogos_inicio ))
    unset dogos_inicio
    (( s >= DOGOS_LARGA )) || return
    source $dogos_frases   # aquí y no al abrir la terminal: casi nunca hace falta
    local orden=${dogos_orden//[[:cntrl:]]/ } titulo=$(frase "Terminó") tiempo="$s s" ventana
    (( fallo )) && titulo=$(frase "Falló")
    (( s >= 60 )) && tiempo="$(( s / 60 )) min $(( s % 60 )) s"
    # OSC 99, el protocolo de avisos de foot y kitty. "o" calla si estás mirando la ventana y
    # "t" lleva el proceso de la terminal: así dogos-avisos sabe cuál abrir al hacer clic
    ventana=$(print -rn -- dogos.$PPID | base64 -w0)
    printf '\e]99;i=dogos%s:d=0:o=unfocused:t=%s;%s: %s\e\\' $$ $ventana $titulo "${orden[1,60]}"
    printf '\e]99;i=dogos%s:p=body;%s\e\\\a' $$ "$(frase "Tardó {tiempo}" tiempo "$tiempo")"
}

# ---- Carpeta actual, para que Ctrl+Shift+N abra otra terminal en el mismo sitio
dogos_carpeta() { printf '\e]7;file://%s%s\e\\' "$HOST" "${${PWD//\%/%25}// /%20}" }

# ---- Git: rama, cambios sin guardar y dónde está publicada
dogos_git() {
    local carpeta datos l rama id lejos sube=0 baja=0 cambios medias
    local -a copias   # lista: con un solo resultado, zsh tomaría el [1] como su primera letra
    carpeta=$(git rev-parse --git-dir 2>/dev/null) || return   # fuera de un repositorio
    datos=$(git --no-optional-locks status --porcelain=v2 --branch -uno 2>/dev/null) || return
    for l in ${(f)datos}; do
        case $l in
            '# branch.oid '*)      id=${l##* } ;;
            '# branch.head '*)     rama=${l#\# branch.head } ;;
            '# branch.upstream '*) lejos=${l#\# branch.upstream } ;;
            '# branch.ab '*)       sube=${${l#*+}%% *} baja=${l##*-} ;;
            '#'*) ;;
            *) cambios='*'; break ;;
        esac
    done
    if [[ $rama == '(detached)' ]]; then
        rama=${id[1,7]} lejos=   # en un commit suelto, sin rama
    elif [[ $datos != *$'\n# branch.ab '* ]]; then
        # Subida sin "-u": git no la enlaza, pero guarda una copia de lo que hay allí
        copias=(${(f)"$(git for-each-ref --format='%(refname:lstrip=2) %(ahead-behind:HEAD)' "refs/remotes/*/$rama" 2>/dev/null)"})
        l=$copias[1]
        [[ -n $l ]] && lejos=${l%% *} baja=${${l#* }%% *} sube=${l##* }
    fi
    # A medias de una operación: git espera que la termines
    [[ -f $carpeta/MERGE_HEAD ]] && medias=' (merge)'
    [[ -f $carpeta/CHERRY_PICK_HEAD ]] && medias=' (cherry-pick)'
    [[ -d $carpeta/rebase-merge || -d $carpeta/rebase-apply ]] && medias=' (rebase)'

    local sitio="%F{${dogos[apagado]}}"$'\uf109' servidor
    if [[ -n $lejos ]]; then
        servidor=$(git remote get-url -- ${lejos%%/*} 2>/dev/null)
        servidor=${${${servidor#*://}#*@}%%[:/]*}   # git@github.com:yo/cosa.git -> github.com
        case $servidor in
            *github*) sitio=$'%F{white}\uf408' ;;
            *gitlab*) sitio=$'%F{yellow}\uf296' ;;
            *)        sitio="%F{${dogos[apagado]}}"$'\uf0c2' ;;
        esac
        (( sube )) && sitio+="  ↑$sube"
        (( baja )) && sitio+="${${sube:#0}:+ }${${(M)sube:#0}:+  }↓$baja"
    fi
    (( $#rama > 40 )) && rama="${rama[1,39]}…"
    # "%" es especial en la línea de órdenes: doble para que salga tal cual
    dogos_arriba+="   %F{${dogos[grupo]}}"$'\U000f02a2'"  ${rama//\%/%%}$cambios$medias  $sitio%f"
}

# ---- Entornos activos: cada herramienta deja una variable al activarse
export VIRTUAL_ENV_DISABLE_PROMPT=1 CONDA_CHANGEPS1=no NODE_VIRTUAL_ENV_DISABLE_PROMPT=1   # ya los enseñamos aquí
dogos_entorno() {   # color, icono y nombre
    local nombre=${3//[[:cntrl:]]/}
    dogos_arriba+="   %F{$1}$2  ${nombre//\%/%%}%f"
}
dogos_entornos() {
    local nombre
    local -a version
    if [[ -n $VIRTUAL_ENV ]]; then
        nombre=${VIRTUAL_ENV:t}
        [[ $nombre == (.|)(venv|env) ]] && nombre=${VIRTUAL_ENV:h:t}   # ".venv" no dice nada: mejor el proyecto
        [[ -r $VIRTUAL_ENV/pyvenv.cfg ]] && version=(${(M)${(f)"$(<$VIRTUAL_ENV/pyvenv.cfg)"}:#version*})
        version=(${(s:.:)${version[1]##*= }})   # 3.14.2 -> 3 14 2
        dogos_entorno yellow $'\ue235' "$nombre ${(j:.:)version[1,2]}"
    fi
    [[ -n $CONDA_DEFAULT_ENV ]]  && dogos_entorno green $'\U000f150e' $CONDA_DEFAULT_ENV
    [[ -n $NODE_VIRTUAL_ENV ]]   && dogos_entorno green $'\U000f0399' ${NODE_VIRTUAL_ENV:t}
    [[ -n $IN_NIX_SHELL ]]       && dogos_entorno blue $'\uf313' ${name:-nix}
    [[ -n $CONTAINER_ID ]]       && dogos_entorno cyan $'\uf4b7' $CONTAINER_ID   # distrobox
}

dogos_linea() {
    setopt localoptions extendedglob
    typeset -g dogos_arriba=
    dogos_git; dogos_entornos
    # Lo que ocupa sin los códigos de color: el resto del ancho es para la carpeta
    typeset -gi dogos_ocupa=${#${(%)dogos_arriba}//$'\e'\[[0-9;]#m/}
}

# ---- Consola de rescate (Ctrl+Alt+F3): sin iconos, avisos ni git. Una línea sencilla y se acaba aquí
if [[ $TERM == linux ]]; then
    PROMPT='%F{blue}%~%f %(?..%F{red}%? %f)%# '
    return
fi

add-zsh-hook preexec dogos_empieza
add-zsh-hook precmd dogos_termina
add-zsh-hook precmd dogos_colores
add-zsh-hook precmd dogos_linea
add-zsh-hook chpwd dogos_carpeta
dogos_carpeta

# Arriba: %~ es la carpeta; si no cabe, se recorta por la izquierda para no partir la línea.
# Abajo: %(?.A.B) es A si la orden anterior fue bien y B si falló; %? es el número del error.
PROMPT=$'%F{blue}\uf07b  %$((COLUMNS - dogos_ocupa > 24 ? COLUMNS - dogos_ocupa - 5 : 19))<…<%~%<<%f${dogos_arriba} \n'
PROMPT+=$'%F{%(?.${dogos[acento]}.${dogos[alerta]})}\uf1b0%(?.  .  %? )%f%F{${dogos[apagado]}}›%f '
