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

    -- Grupos en turquesa, también con una sola ventana: donde veas este color y una
    -- barra de título, las ventanas nuevas entran como pestañas.
    group = {
        col = {
            border_active   = "rgba(73dacaff)",
            border_inactive = "rgba(3b7a72ff)",
        },
        groupbar = {
            font_family      = "Noto Sans Mono",
            font_size        = 13,
            height           = 24,
            gradients        = true,  -- fondo de color detrás del título
            indicator_height = 0,     -- sin la línea fina: ya marca el fondo
            rounding          = 0,
            gradient_rounding = 0,
            gaps_in          = 2,
            gaps_out         = 2,
            text_color          = "rgba(1a1b26ff)",
            text_color_inactive = "rgba(c0caf5ff)",
            col = {
                active   = "rgba(73dacaff)",
                inactive = "rgba(2b4f4cff)",
            },
        },
    },

    -- Dentro de un grupo, las flechas recorren primero las pestañas, como en i3
    binds = { movefocus_cycles_groupfirst = true },
})
