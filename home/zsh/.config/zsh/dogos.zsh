# DogOs · línea de órdenes de ZSH, sin frameworks. La carga una línea al final de ~/.zshrc.
#
#   huella  carpeta  rama*  ›  lo que escribes
#
# Si la orden anterior falló, la huella se pone roja y enseña el número del error. El * dice que hay cambios sin guardar en git.

autoload -Uz add-zsh-hook vcs_info
zmodload zsh/datetime zsh/stat
setopt prompt_subst   # lo que va en ${...} dentro de PROMPT se calcula cada vez

path=("$HOME/.local/bin" $path); typeset -U path   # programas propios, sin repetir
alias ls='ls --color=auto' grep='grep --color=auto'

# ---- Historial: compartido entre terminales y sin repetidos
HISTSIZE=20000 SAVEHIST=20000
setopt share_history hist_ignore_all_dups hist_ignore_space

# ---- Teclas que cada terminal manda a su manera
bindkey '^[[H' beginning-of-line '^[[F' end-of-line '^[[3~' delete-char
bindkey '^[[1;5C' forward-word '^[[1;5D' backward-word '^[[3;5~' kill-word
# Flecha arriba: busca en el historial lo que empieza como lo ya escrito
autoload -Uz up-line-or-beginning-search down-line-or-beginning-search
zle -N up-line-or-beginning-search; zle -N down-line-or-beginning-search
bindkey '^[[A' up-line-or-beginning-search '^[[B' down-line-or-beginning-search

# ---- Completar con Tab: menú con flechas, y sin distinguir mayúsculas
zstyle ':completion:*' menu select
zstyle ':completion:*' matcher-list 'm:{a-zA-Z}={A-Za-z}'

# ---- Git: rama y si hay cambios
zstyle ':vcs_info:*' enable git
zstyle ':vcs_info:git:*' check-for-changes true
zstyle ':vcs_info:git:*' unstagedstr '*'
zstyle ':vcs_info:git:*' stagedstr '*'
zstyle ':vcs_info:git:*' formats ' %b%u'
zstyle ':vcs_info:git:*' actionformats ' %b%u (%a)'   # a medias de un merge o un rebase

typeset -gA dogos=(acento yellow grupo green alerta red apagado 8)   # por si aún no hay tema

# ---- Colores del tema: si cambió la estación, esta terminal se repinta sola
dogos_colores() {
    local archivo=$HOME/.local/state/dogos/terminal.zsh
    local -a fecha
    zstat -A fecha +mtime -- $archivo 2>/dev/null || return
    [[ $fecha[1] == $dogos_fecha ]] && return
    source $archivo
    # La primera vez los colores ya son los buenos; kitty se entera por su cuenta
    [[ -n $dogos_fecha && $TERM == foot* ]] && print -rn -- $dogos_repintar
    typeset -g dogos_fecha=$fecha[1]
}

# ---- Aviso de tarea larga: notificación y tejado rojo, solo si no estás mirando la ventana
: ${DOGOS_LARGA:=30}   # segundos
dogos_empieza() { dogos_orden=$1 dogos_inicio=$EPOCHSECONDS }
dogos_termina() {
    local fallo=$?   # lo primero: cualquier otra orden lo borraría
    [[ -n $dogos_inicio ]] || return
    local -i s=$(( EPOCHSECONDS - dogos_inicio ))
    unset dogos_inicio
    (( s >= DOGOS_LARGA )) || return
    local orden=${dogos_orden//[[:cntrl:]]/ } titulo=Terminó tiempo="$s s" ventana
    (( fallo )) && titulo=Falló
    (( s >= 60 )) && tiempo="$(( s / 60 )) min $(( s % 60 )) s"
    # OSC 99, el protocolo de avisos de foot y kitty. "o" calla si estás mirando la ventana y
    # "t" lleva el proceso de la terminal: así dogos-avisos sabe cuál abrir al hacer clic
    ventana=$(print -rn -- dogos.$PPID | base64 -w0)
    printf '\e]99;i=dogos%s:d=0:o=unfocused:t=%s;%s: %s\e\\' $$ $ventana $titulo "${orden[1,60]}"
    printf '\e]99;i=dogos%s:p=body;Tardó %s\e\\\a' $$ "$tiempo"
}

# ---- Carpeta actual, para que Ctrl+Shift+N abra otra terminal en el mismo sitio
dogos_carpeta() { printf '\e]7;file://%s%s\e\\' "$HOST" "${${PWD//\%/%25}// /%20}" }

add-zsh-hook preexec dogos_empieza
add-zsh-hook precmd dogos_termina
add-zsh-hook precmd dogos_colores
add-zsh-hook precmd vcs_info
add-zsh-hook chpwd dogos_carpeta
dogos_carpeta

# %(?.A.B): A si la orden anterior fue bien, B si falló. %3~: las tres últimas carpetas
PROMPT=$'%F{%(?.${dogos[acento]}.${dogos[alerta]})}\uf1b0%(?.. %?)%f  %F{blue}%3~%f%F{${dogos[grupo]}}${vcs_info_msg_0_}%f %F{${dogos[apagado]}}›%f '
