-- DogOS · Hyprland. Este archivo solo carga módulos; cada tema vive en modulos/.
-- require("modulos.x") ejecuta modulos/x.lua (el punto separa carpetas).

require("modulos.monitor")   -- pantalla y escala
require("modulos.entorno")   -- variables de entorno
require("modulos.entrada")   -- teclado, touchpad y gestos
require("modulos.aspecto")   -- bordes, espacios, animaciones y layout
require("modulos.reglas")    -- reglas de ventanas
require("modulos.mover")     -- mover ventanas y grupos
require("modulos.medida")    -- soltar ventanas y cambiarles el tamaño
require("modulos.atajos")    -- atajos de teclado

-- Ajustes propios de este equipo. Es opcional y Git lo ignora.
-- Va el último para que pueda cambiar cualquier valor anterior.
local ruta_local = os.getenv("HOME") .. "/.config/hypr/local.lua"
local archivo = io.open(ruta_local, "r")
if archivo then
    archivo:close()
    dofile(ruta_local)
end
