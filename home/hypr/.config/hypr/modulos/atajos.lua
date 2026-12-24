-- Atajos de teclado, estilo i3. SUPER es la tecla Windows.
local mod = "SUPER"

-- "uwsm app --" abre cada programa como unidad de systemd, separado de Hyprland.
local function abrir(tecla, programa)
    hl.bind(tecla, hl.dsp.exec_cmd("uwsm app -- " .. programa))
end

---- Programas ----
abrir(mod .. " + Return",         "foot")
abrir(mod .. " + SHIFT + Return", "kitty")
abrir(mod .. " + E",              "dolphin")
hl.bind(mod .. " + D", hl.dsp.exec_cmd("fuzzel --launch-prefix='uwsm app --'"))

---- Sesión ----
-- "uwsm stop" cierra los programas en orden antes de salir.
hl.bind(mod .. " + SHIFT + E", hl.dsp.exec_cmd("uwsm stop"))

---- Ventana activa ----
hl.bind(mod .. " + Q", hl.dsp.window.close())
hl.bind(mod .. " + F", hl.dsp.window.fullscreen({ mode = "fullscreen" }))
hl.bind(mod .. " + V", hl.dsp.window.float({ action = "toggle" }))
hl.bind(mod .. " + P", hl.dsp.window.pseudo())
hl.bind(mod .. " + J", hl.dsp.layout("togglesplit"))  -- división horizontal o vertical

---- Grupos: varias ventanas en el mismo sitio, como pestañas ----
hl.bind(mod .. " + G",           hl.dsp.group.toggle())
hl.bind(mod .. " + Tab",         hl.dsp.group.next())
hl.bind(mod .. " + SHIFT + Tab", hl.dsp.group.prev())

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
