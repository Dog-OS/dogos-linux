-- El tamaño de las ventanas.
--   dogos.flotar()       suelta la ventana activa del mosaico, o la devuelve
--   dogos.medida(signo)  1 la agranda, -1 la reduce
-- Con el ratón, sin órdenes: tirar de un borde o de una esquina (aspecto.lua, resize_on_border).
dogos = dogos or {}

local PASO = 80                           -- píxeles de ancho en cada pulsación
local MINIMO = { x = 320, y = 200 }

local function hacer(accion) hl.dispatch(accion) end

local function pantalla()
    local m = hl.get_active_monitor()
    return m.width / m.scale, m.height / m.scale
end

function dogos.flotar()
    hacer(hl.dsp.window.float({ action = "toggle" }))
    local v = hl.get_active_window()
    if not v or not v.floating then return end
    -- Recién suelta mide lo mismo que en el mosaico: no se nota que flota y sus esquinas quedan fuera de la pantalla.
    -- Si ya la habías ajustado antes, Hyprland recuerda tu medida y no se toca.
    local ancho, alto = pantalla()
    if v.size.x > ancho * 0.9 or v.size.y > alto * 0.9 then
        hacer(hl.dsp.window.resize({ x = math.floor(ancho * 0.6), y = math.floor(alto * 0.68) }))
        hacer(hl.dsp.window.center())
    end
end

function dogos.medida(signo)
    local v = hl.get_active_window()
    if not v or v.fullscreen ~= 0 then return end
    local w, h = v.size.x, v.size.y
    if not v.floating then
        -- En el mosaico se corre la división. Hacia dónde crece depende del lado en que esté la ventana
        local ancho = pantalla()
        local toca_derecha = v.at.x + w > ancho - 40
        hacer(hl.dsp.window.resize({ x = signo * PASO * (toca_derecha and -1 or 1), y = 0, relative = true }))
        return
    end
    -- Flotando, conserva la proporción. Hyprland ya la hace crecer desde el centro
    local ancho, alto = pantalla()
    local nuevo = math.max(MINIMO.x, math.min(ancho - 24, w + signo * PASO))
    local dx = nuevo - w
    local dy = math.floor(dx * h / w)
    if h + dy < MINIMO.y or h + dy > alto - 60 then return end
    hacer(hl.dsp.window.resize({ x = dx, y = dy, relative = true }))
end
