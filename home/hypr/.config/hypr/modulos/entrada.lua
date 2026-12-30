-- Teclado, touchpad y gestos.

---- Idiomas ----
-- En cada lista, el primero es el que sale al conectar el teclado, y Alt+Shift pasa al siguiente.
local del_portatil = "it,es,us"
local de_fuera     = "us,es,it"

-- El elegido en SUPER+A > Teclado externo pasa a ser el primero de los de fuera. Lo apunta dogos-teclado
local elegido = io.open(os.getenv("HOME") .. "/.local/state/dogos/teclado-externo", "r")
if elegido then
    local primero = elegido:read("l") or ""
    elegido:close()
    if primero:match("^%l+$") then
        -- Se quita de donde estuviera. Con una coma a cada lado, "it" solo coincide con el idioma entero
        local resto = ("," .. de_fuera .. ","):gsub("," .. primero .. ",", ",")
        de_fuera = primero .. resto:sub(1, -2)
    end
end

hl.config({
    input = {
        kb_layout  = de_fuera,                -- vale para cualquier teclado que se conecte
        kb_options = "grp:alt_shift_toggle",

        follow_mouse = 1,  -- el foco sigue al ratón
        sensitivity  = 0,  -- velocidad del puntero, de -1.0 a 1.0

        touchpad = {
            natural_scroll       = true,  -- el contenido sigue a los dedos, como en el móvil. No afecta a los ratones
            tap_to_click         = true,
            disable_while_typing = true,
        },
    },
})
-- El teclado integrado se llama igual en casi todos los portátiles. Para otro nombre: hyprctl devices
hl.device({ name = "at-translated-set-2-keyboard", kb_layout = del_portatil })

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
local recorrido = 60   -- cuánto hay que mover los dedos para que cuente; un roce se queda corto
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

hl.gesture({ fingers = 3, direction = "horizontal", action = "workspace" })
-- Cada orden: si está abierto lo contrario, lo cierra; si ya está abierto lo suyo, nada; si no, lo abre
hl.gesture({ fingers = 3, direction = "up", action = al_pasar(-1,
    "$HOME/.local/bin/dogos-programas cerrar || exec $HOME/.local/bin/dogos-windows abrir") })
hl.gesture({ fingers = 3, direction = "down", action = al_pasar(1,
    "$HOME/.local/bin/dogos-windows cerrar || exec $HOME/.local/bin/dogos-programas abrir") })  -- como el icono de la barra
