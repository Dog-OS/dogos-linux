-- Reglas de ventanas: qué hacer con cada una según su clase o título.

-- Ignora las peticiones de maximizar: el tamaño lo decide el mosaico.
hl.window_rule({
    name  = "ignorar-maximizar",
    match = { class = ".*" },
    suppress_event = "maximize",
})

-- Corrige problemas al arrastrar en programas X11.
hl.window_rule({
    name  = "arrastre-xwayland",
    match = { class = "^$", title = "^$", xwayland = true, float = true, fullscreen = false, pin = false },
    no_focus = true,
})

-- Selector de redes que se abre desde el icono de wifi de Waybar.
hl.window_rule({
    name  = "selector-de-redes",
    match = { class = "^dogos-red$" },
    float  = true,
    size   = "640 480",
    center = true,
})

-- Dibujar sobre una captura: flota, al tamaño de la imagen.
hl.window_rule({
    name  = "dibujar-captura",
    match = { class = "^dogos-captura$" },
    float  = true,
    center = true,
})
