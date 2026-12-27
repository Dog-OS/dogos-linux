-- Mover ventanas y grupos con las flechas.
--   dogos.mover(dir)        la ventana activa: recorre las pestañas de su grupo y,
--                           al llegar al límite, sale por ese lado; entra en los grupos vecinos
--   dogos.mover_grupo(dir)  el grupo entero, sin mezclarlo con nada
-- dir es "left", "right", "up" o "down".
dogos = dogos or {}

local OPUESTO = { left = "right", right = "left", up = "down", down = "up" }

local function es_horizontal(dir) return dir == "left" or dir == "right" end
local function hacer(accion) hl.dispatch(accion) end

-- ¿Está b hacia "dir" desde a, y a su misma altura (o en su misma columna)?
-- Devuelve la distancia entre las dos, o nil si no lo está.
local function distancia(a, b, dir)
    local ejes = es_horizontal(dir) and { "x", "y" } or { "y", "x" }
    local e, c = ejes[1], ejes[2]
    if dir == "left" or dir == "up" then a, b = b, a end
    local hueco  = b.at[e] - (a.at[e] + a.size[e])
    local comun  = math.min(a.at[c] + a.size[c], b.at[c] + b.size[c]) - math.max(a.at[c], b.at[c])
    if hueco >= -2 and comun > 0 then return hueco end
end

-- Ventanas del mosaico que se ven en el escritorio, sin contar v ni su propio grupo.
local function otras(v)
    local lista = {}
    for _, w in ipairs(hl.get_workspace_windows(v.workspace)) do
        local tapada = w.group and w.group.current and w.group.current.address ~= w.address
        local propia = w.address == v.address
        for _, m in ipairs(v.group and v.group.members or {}) do
            propia = propia or m.address == w.address
        end
        if w.mapped and not w.floating and not tapada and not propia then lista[#lista + 1] = w end
    end
    return lista
end

-- La más cercana hacia ese lado; si hay empate, la usada más recientemente.
local function vecina(v, dir)
    local mejor, cerca
    for _, w in ipairs(otras(v)) do
        local d = distancia(v, w, dir)
        if d and (not cerca or d < cerca or (d == cerca and w.focus_history_id < mejor.focus_history_id)) then
            mejor, cerca = w, d
        end
    end
    return mejor
end

-- Mover sin entrar ni salir de grupos.
local function desplazar(v, dir)
    if vecina(v, dir) or #hl.get_monitors() > 1 then
        return hacer(hl.dsp.window.move({ direction = dir }))
    end
    -- Nada en ese eje: ocupa todo el alto o el ancho. Se gira la división
    -- para que quede arriba, abajo o al lado de su vecina.
    local ref = vecina(v, es_horizontal(dir) and "up" or "left") or vecina(v, es_horizontal(dir) and "down" or "right")
    if ref and not vecina(v, OPUESTO[dir]) then
        hacer(hl.dsp.layout("togglesplit"))
        if vecina(hl.get_active_window(), dir) then hacer(hl.dsp.layout("swapsplit")) end
    end
end

local function activa()
    local v = hl.get_active_window()
    if not v or (v.fullscreen or 0) ~= 0 then return end
    if dogos.cancelar_lado then dogos.cancelar_lado() end
    if v.floating then return nil, true end
    return v
end

function dogos.mover(dir)
    local v, flotante = activa()
    if flotante then return hacer(hl.dsp.window.move({ direction = dir })) end
    if not v then return end

    local adelante = dir == "right" or dir == "down"
    -- Con los títulos en fila se recorren con izquierda y derecha; apilados, con arriba y abajo.
    local recorre = es_horizontal(dir) ~= hl.get_config("group.groupbar.stacked")
    local g = v.group

    if g and g.size > 1 then
        local limite = adelante and g.size or 1
        if recorre and g.current_index ~= limite then
            return hacer(hl.dsp.group.move_window({ forward = adelante }))
        end
        -- Límite, o dirección sin pestañas: sale y parte en dos el sitio del grupo.
        -- El puntero va antes al centro: Hyprland inserta la ventana donde esté.
        hacer(hl.dsp.cursor.move({ x = v.at.x + v.size.x // 2, y = v.at.y + v.size.y // 2 }))
        hacer(hl.dsp.layout("preselect " .. dir:sub(1, 1)))  -- l, r, u o d
        hacer(hl.dsp.window.move({ out_of_group = true }))
        return
    end

    local n = vecina(v, dir)
    if n and n.group and not n.group.locked then
        if g then hacer(hl.dsp.group.toggle()) end  -- un grupo de una sola ventana se disuelve
        hacer(hl.dsp.window.move({ into_group = dir }))
        -- Entra por el lado más cercano: la primera pestaña o la última.
        g = hl.get_active_window().group
        if g and recorre then
            local destino = adelante and 1 or g.size
            for _ = 1, g.size do
                if g.current_index == destino then break end
                hacer(hl.dsp.group.move_window({ forward = destino > g.current_index }))
                g = hl.get_active_window().group
            end
        end
        return
    end
    desplazar(v, dir)
end

function dogos.mover_grupo(dir)
    local v, flotante = activa()
    if flotante then return hacer(hl.dsp.window.move({ direction = dir })) end
    if v then desplazar(v, dir) end
end
