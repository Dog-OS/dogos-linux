-- Atajos de teclado, estilo i3. SUPER es la tecla Windows.
local mod = "SUPER"

-- Funciones propias. La tabla es global para poder llamarlas también desde fuera:
--   hyprctl eval 'dogos.lado("d")'
dogos = {}

-- "uwsm app --" abre cada programa como unidad de systemd, separado de Hyprland.
local function abrir(tecla, programa)
    hl.bind(tecla, hl.dsp.exec_cmd("uwsm app -- " .. programa))
end

---- Programas ----
abrir(mod .. " + Return",         "foot")
abrir(mod .. " + SHIFT + Return", "kitty")
abrir(mod .. " + E",              "dolphin")
hl.bind(mod .. " + D", hl.dsp.exec_cmd("fuzzel --launch-prefix='uwsm app --'"))

-- Menús propios. Ruta completa: la sesión no tiene ~/.local/bin en su PATH.
hl.bind(mod .. " + Tab",   hl.dsp.exec_cmd("$HOME/.local/bin/dogos-windows"))  -- ventanas
hl.bind(mod .. " + space", hl.dsp.exec_cmd("$HOME/.local/bin/dogos-teclado"))  -- idioma del teclado

---- Sesión ----
-- "uwsm stop" cierra los programas en orden antes de salir.
hl.bind(mod .. " + SHIFT + E", hl.dsp.exec_cmd("uwsm stop"))

---- Ventana activa ----
hl.bind(mod .. " + Q", hl.dsp.window.close())
hl.bind(mod .. " + F", hl.dsp.window.fullscreen({ mode = "fullscreen" }))
hl.bind(mod .. " + V", hl.dsp.window.float({ action = "toggle" }))
hl.bind(mod .. " + P", hl.dsp.window.pseudo())
hl.bind(mod .. " + J", hl.dsp.layout("togglesplit"))  -- gira la división: al lado o debajo

-- SUPER+ALT+flecha: en qué lado de la ventana activa se abrirá la siguiente
-- Se sombrea la zona elegida. La misma flecha otra vez, o cambiar de ventana, lo cancela.
local pendiente = nil  -- { letra, ventana } mientras se espera a que se abra una

local function terminar_lado()
    pendiente = nil
    hl.config({ group = { auto_group = true } })
    hl.exec_cmd("pkill -x dogos-lado")
end

function dogos.cancelar_lado()
    if not pendiente then return end
    hl.dispatch(hl.dsp.layout("preselect none"))
    terminar_lado()
end

function dogos.lado(letra)
    local v = hl.get_active_window()
    if not v or v.floating then return end  -- solo tiene sentido en el mosaico
    if pendiente and pendiente.letra == letra then return dogos.cancelar_lado() end

    pendiente = { letra = letra, ventana = v.address }
    -- Desde un grupo, la ventana nueva entraría como pestaña: se evita solo esta vez.
    hl.config({ group = { auto_group = false } })
    hl.dispatch(hl.dsp.layout("preselect " .. letra))

    -- Mitad de la ventana activa que ocupará la nueva
    local x, y, an, al = v.at.x, v.at.y, v.size.x, v.size.y
    if letra == "l" or letra == "r" then an = an // 2 else al = al // 2 end
    if letra == "r" then x = x + v.size.x - an end
    if letra == "d" then y = y + v.size.y - al end
    local flecha = ({ l = "←", r = "→", u = "↑", d = "↓" })[letra]
    hl.exec_cmd(string.format("pkill -x dogos-lado; exec $HOME/.local/bin/dogos-lado %d %d %d %d %s",
        x, y, an, al, flecha))
end

hl.on("window.open", function() if pendiente then terminar_lado() end end)
hl.on("window.active", function(v)
    if pendiente and v and v.address ~= pendiente.ventana then dogos.cancelar_lado() end
end)
hl.on("workspace.active", dogos.cancelar_lado)

for dir, letra in pairs({ left = "l", right = "r", up = "u", down = "d" }) do
    hl.bind(mod .. " + ALT + " .. dir, function() dogos.lado(letra) end)
end

---- Grupos: varias ventanas en el mismo sitio, como pestañas ----
hl.bind(mod .. " + G",           hl.dsp.group.toggle())
-- Las flechas recorren las pestañas; esto cambia la activa de sitio. Al final, da la vuelta.
hl.bind(mod .. " + SHIFT + Tab", hl.dsp.group.move_window({ forward = true }))

-- Títulos en fila (pestañas) o en columna (apilados). Afecta a todos los grupos.
function dogos.alternar_titulos()
    local apilado = hl.get_config("group.groupbar.stacked")
    hl.config({ group = { groupbar = { stacked = not apilado } } })
    -- Recalcula el espacio; sin esto, los títulos quedan detrás de la barra.
    hl.dispatch(hl.dsp.force_renderer_reload())
end

hl.bind(mod .. " + T", dogos.alternar_titulos)

---- Flechas: enfocar. Con SHIFT: mover ----
for _, dir in ipairs({ "left", "right", "up", "down" }) do
    hl.bind(mod .. " + " .. dir, hl.dsp.focus({ direction = dir }))
    -- group_aware: al mover contra un grupo, la ventana entra o sale de él
    hl.bind(mod .. " + SHIFT + " .. dir, hl.dsp.window.move({ direction = dir, group_aware = true }))
end

---- Escritorios del 1 al 10 (la tecla 0 es el 10). Con SHIFT: llevar la ventana ----
for i = 1, 10 do
    local tecla = i % 10
    hl.bind(mod .. " + " .. tecla,         hl.dsp.focus({ workspace = i }))
    hl.bind(mod .. " + SHIFT + " .. tecla, hl.dsp.window.move({ workspace = i }))
end

-- Escritorio oculto que aparece y desaparece
hl.bind(mod .. " + S",         hl.dsp.workspace.toggle_special("magic"))
hl.bind(mod .. " + SHIFT + S", hl.dsp.window.move({ workspace = "special:magic" }))

---- Ratón ----
hl.bind(mod .. " + mouse_down", hl.dsp.focus({ workspace = "e+1" }))
hl.bind(mod .. " + mouse_up",   hl.dsp.focus({ workspace = "e-1" }))
hl.bind(mod .. " + mouse:272",  hl.dsp.window.drag(),   { mouse = true })  -- botón izquierdo
hl.bind(mod .. " + mouse:273",  hl.dsp.window.resize(), { mouse = true })  -- botón derecho

---- Teclas multimedia ----
-- locked: funcionan con la pantalla bloqueada. repeating: se repiten al mantenerlas.
local mantener = { locked = true, repeating = true }
hl.bind("XF86AudioRaiseVolume",  hl.dsp.exec_cmd("wpctl set-volume -l 1 @DEFAULT_AUDIO_SINK@ 5%+"), mantener)
hl.bind("XF86AudioLowerVolume",  hl.dsp.exec_cmd("wpctl set-volume @DEFAULT_AUDIO_SINK@ 5%-"),      mantener)
hl.bind("XF86MonBrightnessUp",   hl.dsp.exec_cmd("brightnessctl -e4 -n2 set 5%+"),                  mantener)
hl.bind("XF86MonBrightnessDown", hl.dsp.exec_cmd("brightnessctl -e4 -n2 set 5%-"),                  mantener)

local bloqueada = { locked = true }
hl.bind("XF86AudioMute",    hl.dsp.exec_cmd("wpctl set-mute @DEFAULT_AUDIO_SINK@ toggle"),   bloqueada)
hl.bind("XF86AudioMicMute", hl.dsp.exec_cmd("wpctl set-mute @DEFAULT_AUDIO_SOURCE@ toggle"), bloqueada)
hl.bind("XF86AudioNext",    hl.dsp.exec_cmd("playerctl next"),       bloqueada)
hl.bind("XF86AudioPrev",    hl.dsp.exec_cmd("playerctl previous"),   bloqueada)
hl.bind("XF86AudioPlay",    hl.dsp.exec_cmd("playerctl play-pause"), bloqueada)
hl.bind("XF86AudioPause",   hl.dsp.exec_cmd("playerctl play-pause"), bloqueada)
