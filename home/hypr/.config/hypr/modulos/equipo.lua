-- Lo elegido en Ajustes sobre ventanas, teclado y trackpad. Lo escribe dogos-equipo.
-- Estos son los valores de fábrica, los mismos que "inicial" en ajustes/catalogo.toml: valen mientras no se cambie nada.
local e = {
    escala = 1.25, separacion = 6, borde = 2, esquinas = true, movimiento = true, titulos = "fila",
    dolphin = 92, cursor = 24, teclado_portatil = "it", desplazamiento = true, tocar = true, al_escribir = true,
    velocidad = 0, stick = true, sticks = {}, gestos = true, recorrido = 60,
}
local hay, elegido = pcall(dofile, os.getenv("HOME") .. "/.local/state/dogos/equipo.lua")
if hay and type(elegido) == "table" then
    for clave, valor in pairs(elegido) do
        -- Un valor de otro tipo se ignora: es preferible el de fábrica a quedarse sin teclado
        if e[clave] ~= nil and type(valor) == type(e[clave]) then e[clave] = valor end
    end
end
return e
