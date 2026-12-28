-- Teclado, touchpad y gestos.

---- Idiomas ----
-- En cada lista, el primero es el que sale al conectar el teclado, y Alt+Shift pasa al siguiente.
local del_portatil = "it,es,us"
local de_fuera     = "us,es,it"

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
-- El gesto contrario cierra lo que esté abierto, y repetir el mismo, también.
hl.gesture({ fingers = 3, direction = "horizontal", action = "workspace" })
hl.gesture({ fingers = 3, direction = "up", action = function()
    hl.exec_cmd("pkill -x nwg-drawer || exec $HOME/.local/bin/dogos-windows")
end })
hl.gesture({ fingers = 3, direction = "down", action = function()
    hl.exec_cmd("pkill -x fuzzel || exec nwg-drawer -wm uwsm -term foot -fm dolphin -nofs -is 48 -c 7")  -- como el icono de la barra
end })
