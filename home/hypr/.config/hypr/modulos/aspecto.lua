-- Aspecto ligero para una GPU integrada: sin blur, sombras ni animaciones.
-- Colores provisionales, iguales a los de Waybar. La Fase 5 los generará.
hl.config({
    general = {
        gaps_in     = 3,  -- espacio entre ventanas
        gaps_out    = 6,  -- espacio con el borde de la pantalla
        border_size = 2,
        col = {
            active_border   = "rgba(e0af68ff)",  -- formato RRGGBBAA
            inactive_border = "rgba(565f89ff)",
        },
        layout = "dwindle",  -- cada ventana nueva divide en dos el espacio de la activa
    },

    decoration = {
        rounding = 0,  -- esquinas rectas
        shadow   = { enabled = false },
        blur     = { enabled = false },
    },

    animations = { enabled = false },

    dwindle = { preserve_split = true },  -- mantiene la dirección de cada división

    -- Pestañas de las ventanas agrupadas
    group = {
        col = {
            border_active   = "rgba(e0af68ff)",
            border_inactive = "rgba(565f89ff)",
        },
        groupbar = {
            col = {
                active   = "rgba(e0af68ff)",
                inactive = "rgba(565f89ff)",
            },
        },
    },
})
