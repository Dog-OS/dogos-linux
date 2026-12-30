-- Aspecto ligero para una GPU integrada: sin blur ni sombras, y con movimiento corto.
-- Los colores y la letra los genera dogos-tema; si aún no existen, se usan estos grises.
local hay, c = pcall(dofile, os.getenv("HOME") .. "/.local/state/dogos/hypr.lua")
if not hay then
    c = { letra = "Noto Sans", fondo = "1a1a1a", texto = "eeeeee", apagado = "777777", acento = "dddddd",
          grupo = "aaaaaa", grupo_medio = "666666", grupo_bajo = "444444" }
end
local e = require("modulos.equipo")  -- lo elegido en Ajustes
local function color(papel) return "rgba(" .. c[papel] .. "ff)" end  -- formato RRGGBBAA

hl.config({
    general = {
        gaps_in     = e.separacion // 2,  -- cada ventana pone la mitad del espacio que las separa
        gaps_out    = e.separacion,       -- espacio con el borde de la pantalla
        border_size = e.borde,
        resize_on_border = true,        -- tirar de un borde o de una esquina cambia el tamaño
        extend_border_grab_area = 12,   -- cuánto sobresale el sitio donde agarrar: 2 píxeles de borde serían imposibles
        col = {
            active_border   = color("acento"),
            inactive_border = color("apagado"),
        },
        layout = "dwindle",  -- cada ventana nueva divide en dos el espacio de la activa
    },

    decoration = {
        -- Esquinas redondas. Cada programa cuenta el radio a su manera: para que en pantalla
        -- todas midan 10 píxeles, aquí va 8, en mako 6, en fuzzel 7 y en CSS 8. Si cambias
        -- uno, cambia todos.
        rounding = e.esquinas and 8 or 0,
        shadow   = { enabled = false },
        blur     = { enabled = false },
    },

    animations = { enabled = e.movimiento },  -- false las apaga todas

    -- Al entrar y al salir hay un momento sin paisaje. Ahí se ve un color liso de la estación, no el
    -- dibujo ni la frase de Hyprland
    misc = {
        force_default_wallpaper  = 0,
        disable_hyprland_logo    = true,
        disable_splash_rendering = true,
        background_color         = color("fondo"),
    },
    -- Sin ventanas de Hyprland por encima del escritorio: novedades al actualizar y petición de donativos
    ecosystem = { no_update_news = true, no_donation_nag = true },

    dwindle = { preserve_split = true },  -- mantiene la dirección de cada división

    -- Grupos con su propio color, también con una sola ventana: donde veas este color y una
    -- barra de título, las ventanas nuevas entran como pestañas.
    group = {
        col = {
            border_active   = color("grupo"),
            border_inactive = color("grupo_medio"),
        },
        groupbar = {
            stacked          = e.titulos == "columna",  -- SUPER+T lo cambia por un rato
            font_family      = c.letra,
            font_size        = 13,
            height           = 24,
            gradients        = true,  -- fondo de color detrás del título
            indicator_height = 0,     -- sin la línea fina: ya marca el fondo
            rounding          = 10,  -- este va en píxeles de pantalla, sin escala
            gradient_rounding = 10,
            gaps_in          = 2,
            gaps_out         = 2,
            text_color          = color("fondo"),
            text_color_inactive = color("texto"),
            col = {
                active   = color("grupo"),
                inactive = color("grupo_bajo"),
            },
        },
    },

    -- Dentro de un grupo, las flechas recorren primero las pestañas, como en i3
    binds = { movefocus_cycles_groupfirst = true },
})

-- Movimiento de ventanas: corto y sin rebotes. La velocidad va en décimas de segundo (1.8 = 180 ms).
-- Los menús y avisos no se animan: se abren muchas veces al día y deben salir al instante.
hl.curve("salida", { type = "bezier", points = { {0.23, 1}, {0.32, 1} } })          -- arranca rápido y frena
hl.curve("entrada_salida", { type = "bezier", points = { {0.77, 0}, {0.175, 1} } })  -- para cruzar la pantalla
hl.animation({ leaf = "global",      enabled = false })
hl.animation({ leaf = "windowsIn",   enabled = true, speed = 1.8, bezier = "salida", style = "popin 95%" })
hl.animation({ leaf = "windowsOut",  enabled = true, speed = 1.5, bezier = "salida", style = "popin 95%" })
hl.animation({ leaf = "windowsMove", enabled = true, speed = 1.8, bezier = "entrada_salida" })
hl.animation({ leaf = "fadeIn",      enabled = true, speed = 1.8, bezier = "salida" })
hl.animation({ leaf = "fadeOut",     enabled = true, speed = 1.5, bezier = "salida" })
hl.animation({ leaf = "workspaces",  enabled = true, speed = 1.2, bezier = "salida", style = "fade" })
