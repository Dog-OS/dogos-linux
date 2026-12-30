//! El CSS de la ventana, con los colores y la letra que tenga puestos el escritorio.

use gtk::glib;

/// Junta `colores.css`, que escribe `dogos-tema`, con lo nuestro.
pub fn css() -> String {
    let suyo = std::fs::read_to_string(glib::home_dir().join(".local/state/dogos/colores.css")).unwrap_or_default();
    // De ahí salen los colores; de su línea de letra, solo la letra: el tamaño de la barra es otro
    let colores: String = suyo.lines().filter(|l| l.starts_with("@define-color")).map(|l| format!("{l}\n")).collect();
    let colores = if colores.is_empty() { DE_RESERVA } else { &colores };
    let letra = suyo.split("font-family: ").nth(1).and_then(|r| r.split(';').next()).unwrap_or("sans-serif");
    let ancha = letra.contains("Mono") as i32; // las letras anchas, un píxel menos, como en la barra
    // Las medidas que se pueden elegir, una clase por valor: así las muestras cambian sin tocar el CSS
    let bordes: String = (0..=8).map(|n| format!(".panelito.b{n} {{ border-width: {n}px; }}\n")).collect();
    let esquinas: String = (0..=24).map(|n| format!(".panelito.r{n} {{ border-radius: {n}px; }}\n")).collect();
    let letras: String = (14..=20).map(|n| format!(".letra-{n} label {{ font-size: {}px; }}\n", n - ancha)).collect();
    format!("{colores}{NUESTRO}{bordes}{esquinas}{letras}\nwindow.ajustes {{ font-family: {letra}; font-size: {}px; }}\n.nota, .tecla {{ font-size: {}px; }}", 18 - ancha, 16 - ancha)
}

const DE_RESERVA: &str = "@define-color fondo #131c30; @define-color superficie #293a5a; @define-color apagado #7f94b8;
@define-color texto #e6edf7; @define-color acento #f3bd72; @define-color grupo #8fd0e0; @define-color alerta #ee8080;\n";

const NUESTRO: &str = "
@define-color ficha mix(@fondo, @superficie, 0.35);
@define-color nota mix(@apagado, @texto, 0.35);
@define-color encima mix(@superficie, @texto, 0.12);

window.ajustes { background: @fondo; color: @texto; font-weight: 500; }
window.ajustes label, window.ajustes button { text-shadow: none; -gtk-icon-shadow: none; }
.lista { background: mix(@fondo, black, 0.16); padding: 16px 12px; }
.lista .tema { color: @apagado; margin: 12px 0 4px 12px; }
.contenido { padding: 24px; }
.estrecha .contenido { padding: 16px; }
.titulo { font-size: 24px; font-weight: 700; }
.subtitulo, .elegido, .apartado.abierto { font-weight: 700; }
.nota { color: @nota; }

/* Los botones, planos: el relleno de acento significa «elegido» */
window.ajustes button { background: @superficie; color: @texto; border: none; border-radius: 4px; box-shadow: none; min-height: 28px; padding: 6px 14px;
  outline: 2px solid transparent; outline-offset: 2px; transition: background 120ms; font-weight: 500; }
window.ajustes button:hover { background: @encima; }
window.ajustes button:focus-visible, window.ajustes scale:focus-visible { outline-color: @texto; }
window.ajustes button.elegido, window.ajustes button.principal { background: @acento; color: @fondo; font-weight: 700; }
window.ajustes button.apartado { background: transparent; padding: 4px 8px; border-left: 4px solid transparent; outline-offset: -2px; }
window.ajustes button.apartado:hover { background: @ficha; }
window.ajustes button.apartado.abierto { background: @superficie; border-left-color: @acento; font-weight: 700; }
window.ajustes .segmentos { background: @superficie; border-radius: 4px; }
window.ajustes .segmentos button { padding: 6px 12px; }

.ficha { background: @ficha; border-radius: 4px; }
.fila { padding: 8px 16px; min-height: 44px; }
.fila + .fila { border-top: 1px solid @superficie; }
.tecla { background: @superficie; border-radius: 4px; padding: 1px 8px; border-bottom: 2px solid @apagado; }

window.ajustes button.muestra { padding: 4px; background: @ficha; min-height: 0; }
window.ajustes button.muestra:hover { background: @superficie; }
window.ajustes button.muestra.elegido { background: @acento; }
.muestra .foto { background: mix(@fondo, black, 0.16); border-radius: 2px; }
.muestra .nombre { padding: 5px 2px 3px; }
.muestra .letras { color: @texto; font-size: 24px; font-weight: 500; }
.redondo { border-radius: 4px; }

window.ajustes entry { background: @ficha; color: @texto; border: none; border-radius: 4px; box-shadow: none; min-height: 40px; outline: 2px solid transparent; outline-offset: -2px; }
window.ajustes entry:focus-within { outline-color: @texto; }
window.ajustes entry text > placeholder { color: @nota; opacity: 1; }
window.ajustes entry text > selection { background: @acento; color: @fondo; }
window.ajustes switch { background: @apagado; border: none; border-radius: 4px; min-width: 44px; min-height: 24px; padding: 0; box-shadow: none; outline: 2px solid transparent; outline-offset: 2px; }
window.ajustes switch:checked { background: @acento; }
window.ajustes switch:focus-visible { outline-color: @texto; }
window.ajustes switch > slider { background: @fondo; border: none; border-radius: 2px; min-width: 16px; min-height: 16px; margin: 4px; box-shadow: none; }
window.ajustes switch > image { opacity: 0; }
window.ajustes scale { padding: 10px; border-radius: 4px; outline: 2px solid transparent; }
window.ajustes scale > trough { background: @apagado; border: none; min-height: 4px; border-radius: 2px; }
window.ajustes scale > trough > highlight { background: @acento; border: none; min-height: 4px; border-radius: 2px; }
window.ajustes scale > trough > slider { background: @texto; border: none; box-shadow: none; border-radius: 4px; min-width: 20px; min-height: 20px; margin: -8px; }
window.ajustes scrollbar { background: transparent; border: none; }
window.ajustes scrollbar slider { background: @apagado; border-radius: 2px; min-width: 6px; min-height: 40px; }

.pie { background: mix(@fondo, black, 0.16); padding: 8px 24px; min-height: 44px; border-left: 4px solid transparent; }
.pie.error { border-left-color: @alerta; }
.orden { background: mix(@fondo, black, 0.16); border-radius: 4px; padding: 10px 14px; font-family: \"JetBrainsMono Nerd Font\", monospace; font-size: 16px; }

.panelito { background: @fondo; border: 4px solid @acento; padding: 12px 20px; }
.panelito.c-grupo { border-color: @grupo; } .panelito.c-texto { border-color: @texto; } .panelito.c-superficie { border-color: @superficie; }
window.ajustes dropdown > button { min-height: 28px; }
window.ajustes popover > contents { background: @fondo; color: @texto; border: 2px solid @acento; border-radius: 4px; box-shadow: none; padding: 4px; }
window.ajustes popover listview { background: transparent; color: @texto; }
window.ajustes popover row { background: transparent; padding: 6px 10px; border-radius: 4px; }
window.ajustes popover row:hover, window.ajustes popover row:selected { background: @superficie; color: @texto; }
.homenaje { background: @ficha; border-radius: 4px; padding: 16px 20px; border-left: 4px solid @acento; }

/* La muestra de ventanas: los bordes van de 1 a 5 */
.ventanita { background: @fondo; border: 2px solid @superficie; padding: 6px 10px; }
.ventanita.activa { border-color: @acento; }
.ventanita.redonda { border-radius: 8px; }
.borde-1 { border-width: 1px; } .borde-3 { border-width: 3px; } .borde-4 { border-width: 4px; } .borde-5 { border-width: 5px; }

.barra-calle, .isla { background: @fondo; color: @texto; font-size: 15px; font-weight: 500; }
.barra-calle { border-radius: 2px; padding: 0 10px; min-height: 40px; }
.barra-minima { min-height: 28px; }
.isla { border-radius: 8px; padding: 2px 10px; margin: 4px 6px; }
";
