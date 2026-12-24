-- Teclado, touchpad y gestos.
hl.config({
    input = {
        kb_layout  = "it,es,us",              -- el primero es el del teclado físico
        kb_options = "grp:alt_shift_toggle",  -- Alt+Shift pasa al siguiente

        follow_mouse = 1,  -- el foco sigue al ratón
        sensitivity  = 0,  -- velocidad del puntero, de -1.0 a 1.0

        touchpad = {
            natural_scroll       = false,
            tap_to_click         = true,
            disable_while_typing = true,
        },
    },
})

-- Tres dedos en horizontal: cambiar de escritorio.
hl.gesture({ fingers = 3, direction = "horizontal", action = "workspace" })
