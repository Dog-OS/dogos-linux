-- Pantalla. output = "" es la regla para cualquier monitor: sirve en todos los equipos.
local e = require("modulos.equipo")  -- lo elegido en Ajustes
hl.monitor({
    output   = "",
    mode     = "preferred",  -- resolución y frecuencia recomendadas por la pantalla
    position = "auto",
    scale    = e.escala,     -- con 1.25, 1920x1080 se ve como 1536x864: texto más cómodo
})
