# DogOS · lo primero que lee ZSH al abrir una terminal. Sin frameworks.
#
# ~/.zshrc es un enlace a este archivo, y el repositorio es PÚBLICO: aquí no van claves ni nada tuyo.
# Eso va en ~/.config/zsh/local.zsh, que Git no ve. Si un instalador añade líneas aquí, pásalas allí.

HISTFILE=~/.histfile            # dónde se guarda el historial
setopt autocd                   # escribir solo el nombre de una carpeta entra en ella
setopt interactive_comments     # lo que va detrás de # es una nota y no se ejecuta, igual que en Bash
bindkey -e                      # Ctrl+A va al principio, Ctrl+E al final, Ctrl+R busca en el historial

autoload -Uz compinit && compinit   # completar con Tab

source ~/.config/zsh/dogos.zsh
[[ -r ~/.config/zsh/local.zsh ]] && source ~/.config/zsh/local.zsh

# Dos ayudas, instaladas con pacman. Para quitar una, borra su línea. En la consola de rescate (Ctrl+Alt+F3) no se cargan.
# La segunda tiene que ser siempre la última: colorea lo que todas las anteriores permiten escribir.
if [[ $TERM != linux ]]; then
    ayudas=/usr/share/zsh/plugins
    [[ -r $ayudas/zsh-autosuggestions ]]     && source $ayudas/zsh-autosuggestions/zsh-autosuggestions.zsh
    [[ -r $ayudas/zsh-syntax-highlighting ]] && source $ayudas/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh
    unset ayudas
fi
