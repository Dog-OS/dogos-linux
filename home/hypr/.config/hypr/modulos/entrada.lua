-- Teclado, touchpad y gestos.
local e = require("modulos.equipo")  -- lo elegido en Ajustes

---- Idiomas ----
-- En cada lista, el primero es el que sale al conectar el teclado, y Alt+Shift pasa al siguiente.
local del_portatil = "it,es,us"
local de_fuera     = "us,es,it"

-- Pone un idioma el primero de su lista y lo quita de donde estuviera
local function primero(cual, lista)
    if not cual:match("^%l+$") then return lista end
    -- Con una coma a cada lado, "it" solo coincide con el idioma entero
    local resto = ("," .. lista .. ","):gsub("," .. cual .. ",", ",")
    return cual .. resto:sub(1, -2)
end
del_portatil = primero(e.teclado_portatil, del_portatil)

-- El elegido en Ajustes para los de fuera lo apunta dogos-teclado
local elegido = io.open(os.getenv("HOME") .. "/.local/state/dogos/teclado-externo", "r")
if elegido then
    de_fuera = primero(elegido:read("l") or "", de_fuera)
    elegido:close()
end

hl.config({
    input = {
        kb_layout  = de_fuera,                -- vale para cualquier teclado que se conecte
        kb_options = "grp:alt_shift_toggle",

        follow_mouse = 1,  -- el foco sigue al ratón
        sensitivity  = e.velocidad / 5,  -- velocidad del puntero, de -1.0 a 1.0

        touchpad = {
            natural_scroll       = e.desplazamiento,  -- el contenido sigue a los dedos, como en el móvil. No afecta a los ratones
            tap_to_click         = e.tocar,
            disable_while_typing = e.al_escribir,
        },
    },
})
-- El teclado integrado se llama igual en casi todos los portátiles. Para otro nombre: hyprctl devices
hl.device({ name = "at-translated-set-2-keyboard", kb_layout = del_portatil })
-- El stick, la palanquita entre las teclas. dogos-equipo apunta cómo se llama en este equipo
for _, nombre in ipairs(e.sticks) do hl.device({ name = nombre, enabled = e.stick }) end

---- Qué teclado se está usando ----
-- Hyprland no avisa al pasar de un teclado a otro. Con cada pulsación se mira de cuál viene, nunca qué tecla es, y si
-- ha cambiado el teclado o su idioma se apunta el nombre para dogos-teclado y se despierta a la barra (señal 10).
local apunte = (os.getenv("XDG_RUNTIME_DIR") or "/tmp") .. "/dogos-teclado"
-- Botones y teclas especiales que el sistema también cuenta como teclados
local no_son = { "button", "hotkeys", "video%-bus", "%-control$", "avrcp", "virtual%-keyboard" }
local ultimo

local function en_uso()
    for _, d in ipairs(hl.get_devices()) do
        if d.type == "keyboard" and d.main then
            for _, patron in ipairs(no_son) do
                if d.name:find(patron) then return end
            end
            return d.name, d.name .. " " .. tostring(d.active_layout_index)
        end
    end
end

hl.on("input.keyboard.key", function()
    local nombre, ahora = en_uso()
    if not nombre or ahora == ultimo then return end
    ultimo = ahora
    local archivo = io.open(apunte, "w")
    if not archivo then return end
    archivo:write(nombre, "\n")
    archivo:close()
    hl.exec_cmd("pkill -RTMIN+10 -x waybar")
end)

---- Gestos con tres dedos ----
-- En horizontal, cambiar de escritorio. Arriba, ventanas abiertas. Abajo, menú de programas.
-- Lo abierto se cierra solo con el gesto contrario: repetir el mismo no hace nada.
local recorrido = e.recorrido  -- cuánto hay que mover los dedos para que cuente; un roce se queda corto
local descanso  = 500  -- milisegundos sin atender otro gesto, por si los dedos rebotan al levantarlos
local ultimo_gesto = -descanso

-- sentido: -1 hacia arriba, 1 hacia abajo. La orden sale una sola vez por gesto, al completar el recorrido
local function al_pasar(sentido, orden)
    local suma, hecho = 0, false
    local function mover(e)
        suma = suma + e.delta.y * sentido
        if hecho or suma < recorrido then return end
        hecho = true
        if e.time_ms - ultimo_gesto < descanso then return end
        ultimo_gesto = e.time_ms
        hl.exec_cmd(orden)
    end
    return {
        start  = function(e) suma, hecho = 0, false; mover(e) end,
        update = mover,
        finish = function() end,
    }
end

if not e.gestos then return end
hl.gesture({ fingers = 3, direction = "horizontal", action = "workspace" })
-- Cada orden: si está abierto lo contrario, lo cierra; si ya está abierto lo suyo, nada; si no, lo abre
hl.gesture({ fingers = 3, direction = "up", action = al_pasar(-1,
    "$HOME/.local/bin/dogos-programas cerrar || exec $HOME/.local/bin/dogos-windows abrir") })
hl.gesture({ fingers = 3, direction = "down", action = al_pasar(1,
    "$HOME/.local/bin/dogos-windows cerrar || exec $HOME/.local/bin/dogos-programas abrir") })  -- como el icono de la barra
