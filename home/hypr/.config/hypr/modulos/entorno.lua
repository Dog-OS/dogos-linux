-- Variables de entorno que Hyprland pasa a los programas.
local e = require("modulos.equipo")  -- lo elegido en Ajustes
-- "dogos" es siempre el cursor de la estación puesta: lo cambia dogos-iconos
hl.env("XCURSOR_THEME", "dogos")
hl.env("HYPRCURSOR_THEME", "dogos")
hl.env("XCURSOR_SIZE", tostring(e.cursor))    -- tamaño del cursor en programas X11 y GTK
hl.env("HYPRCURSOR_SIZE", tostring(e.cursor)) -- tamaño del cursor de Hyprland
