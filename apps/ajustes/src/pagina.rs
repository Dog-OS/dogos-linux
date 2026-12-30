//! Convierte los datos en piezas de GTK: apartados, filas, muestras y vistas.

use crate::datos::*;
use crate::dibujo::{self, Columna};
use crate::{App, Cambio};
use gtk::prelude::*;
use gtk::{Align, Orientation, glib, pango};
use std::cell::RefCell;
use std::rc::Rc;

// ---- Piezas pequeñas

pub fn caja(lado: Orientation, hueco: i32) -> gtk::Box {
    gtk::Box::new(lado, hueco)
}

pub fn letrero(texto: &str, clase: &str) -> gtk::Label {
    let l = gtk::Label::builder().label(texto).xalign(0.0).wrap(true).natural_wrap_mode(gtk::NaturalWrapMode::None).build();
    if !clase.is_empty() {
        l.add_css_class(clase);
    }
    l
}

fn boton(texto: &str) -> gtk::Button {
    gtk::Button::builder().label(texto).valign(Align::Center).build()
}

fn teclas(lista: &[String]) -> gtk::Box {
    let c = caja(Orientation::Horizontal, 4);
    c.set_valign(Align::Center);
    for t in lista {
        let tecla = letrero(t, "tecla");
        tecla.set_wrap(false);
        c.append(&tecla);
    }
    c
}

/// Título y nota a la izquierda; el mando a la derecha, o debajo si la ventana es estrecha y no cabe.
fn fila(icono: &str, titulo: &str, ayuda: &str, mando: Option<&gtk::Widget>, abajo: bool) -> gtk::Box {
    let f = caja(if abajo { Orientation::Vertical } else { Orientation::Horizontal }, if abajo { 8 } else { 16 });
    f.add_css_class("fila");
    let textos = caja(Orientation::Vertical, 0);
    textos.set_hexpand(true);
    textos.set_valign(Align::Center);
    textos.append(&letrero(titulo, ""));
    if !ayuda.is_empty() {
        textos.append(&letrero(ayuda, "nota"));
    }
    if !icono.is_empty() {
        let dibujo = dibujo::icono(icono, 1.6);
        dibujo.set_size_request(32, -1);
        dibujo.set_valign(Align::Center);
        f.append(&dibujo);
    }
    f.append(&textos);
    if let Some(m) = mando {
        m.set_valign(Align::Center);
        m.set_halign(if abajo { Align::Start } else { Align::End });
        f.append(m);
    }
    f
}

fn ficha(filas: impl IntoIterator<Item = gtk::Box>) -> gtk::Box {
    let c = caja(Orientation::Vertical, 0);
    c.add_css_class("ficha");
    filas.into_iter().for_each(|f| c.append(&f));
    c
}

// ---- La página

pub fn pagina(app: &Rc<App>, apartado: &Apartado) -> gtk::Widget {
    let datos = app.datos.borrow();
    let c = caja(Orientation::Vertical, 20);
    c.add_css_class("contenido");
    c.append(&letrero(&apartado.titulo, "titulo"));
    for b in &apartado.bloques {
        let grupo = caja(Orientation::Vertical, 8);
        if !b.titulo.is_empty() {
            grupo.append(&letrero(&b.titulo, "subtitulo"));
        }
        if !b.filas.is_empty() {
            grupo.append(&ficha(b.filas.iter().map(|f| match f {
                Fila::Ajuste(a) => fila_ajuste(app, &datos, a),
                Fila::Accion(a) => fila_accion(app, &datos, a),
            })));
        } else if let Some(a) = &b.muestras {
            if !a.ayuda.is_empty() {
                grupo.append(&letrero(&a.ayuda, "nota"));
            }
            grupo.append(&muestras(app, &datos, a));
        } else if let Some(o) = &b.orden {
            grupo.append(&orden(app, &datos, o));
        } else {
            match b.vista.as_deref() {
                Some("paisaje") => {
                    let ruta = escena(app, &datos);
                    grupo.append(&foto(&ruta, 2.4, 160, foco(&ruta)));
                }
                Some("panel") => grupo.append(&panelito(app, &datos)),
                Some("propios") => grupo.append(&propios(app, &datos)),
                Some("equipo") => grupo.append(&equipo(&datos)),
                Some("barras") => grupo.append(&barras(app, &datos)),
                Some("letras") => grupo.append(&letras(app, &datos)),
                Some("ventanas") => grupo.append(&ventanas(app, &datos)),
                Some("atajos") => grupo.append(&atajos(&datos, app.estrecha.get())),
                Some("acerca") => acerca(&datos, &grupo),
                Some("carga") => {
                    if let Some(n) = &b.datos {
                        grupo.append(&ficha([fila("bateria-9", &n.titulo, &n.ayuda, None, false)]));
                    }
                }
                otra => eprintln!("dogos-ajustes: no conozco la vista {otra:?}"),
            }
        }
        c.append(&grupo);
    }
    Columna::con(&c).upcast()
}

/// El paisaje que quedaría con lo elegido, aunque no esté aplicado.
fn escena(app: &App, datos: &Datos) -> String {
    escena_a(app, datos, &app.vale(datos, "momento"))
}

fn escena_a(app: &App, datos: &Datos, momento: &str) -> String {
    let momento = match momento {
        "auto" => &datos.ahora,
        "noche" => &datos.luna,
        m => m,
    };
    let perro = match app.vale(datos, "tema") {
        t if t == "paisaje" => String::new(),
        t => format!("-{t}"),
    };
    format!("{}/{}-{momento}{perro}.png", datos.paisaje, app.vale(datos, "estacion"))
}

/// Dónde están los perros en cada paisaje, para que el recorte los enseñe.
fn foco(ruta: &str) -> (f64, f64) {
    match () {
        _ if ruta.contains("/grub/") => (0.8, 0.75),
        _ if ruta.contains("invierno") => (0.5, 0.78),
        _ => (0.5, 0.86),
    }
}

fn foto(ruta: &str, celda: f64, alto: i32, foco: (f64, f64)) -> dibujo::Pixeles {
    let f = dibujo::paisaje(ruta, celda, foco);
    f.set_size_request(-1, alto);
    f.set_hexpand(true);
    f.add_css_class("redondo");
    f
}

// ---- Los mandos

fn fila_ajuste(app: &Rc<App>, datos: &Datos, a: &Ajuste) -> gtk::Box {
    let letras: usize = a.opciones.iter().map(|o| o.titulo.chars().count() + 3).sum();
    let mando: gtk::Widget = match a.tipo.as_str() {
        _ if a.elegir.is_some() => {
            let b = boton(datos.t("cambiar"));
            b.set_widget_name(&a.clave);
            b.connect_clicked(glib::clone!(#[strong] app, #[strong(rename_to = clave)] a.clave, move |_| app.abrir(&clave)));
            b.upcast()
        }
        "interruptor" => interruptor(app, datos, a),
        "numero" => deslizador(app, a),
        _ => segmentos(app, a),
    };
    let ayuda = if a.elegir.is_some() { &a.texto } else { &a.ayuda };
    fila("", &a.titulo, ayuda, Some(&mando), match a.tipo.as_str() {
        "interruptor" => false,
        "numero" => app.estrecha.get(),
        _ => letras > 60 || app.estrecha.get() && letras > 24,
    })
}

fn pedir(app: &Rc<App>, a: &Ajuste, valor: &str) {
    app.pedir(Cambio { clave: a.clave.clone(), titulo: a.titulo.clone(), valor: valor.into(), nombre: a.nombre(valor), antes: a.valor.clone() }, a.tipo.is_empty());
}

fn interruptor(app: &Rc<App>, datos: &Datos, a: &Ajuste) -> gtk::Widget {
    let c = caja(Orientation::Horizontal, 10);
    let (si, no) = (datos.t("si").to_string(), datos.t("no").to_string());
    let puesto = app.puesto(a) == "si";
    let dice = letrero(if puesto { &si } else { &no }, "");
    let s = gtk::Switch::builder().active(puesto).valign(Align::Center).name(&a.clave).build();
    s.update_property(&[gtk::accessible::Property::Label(&a.titulo)]);
    // `clone!` reparte copias de los punteros `Rc`: el botón vive más que esta función
    s.connect_active_notify(glib::clone!(#[strong] app, #[strong] a, #[weak] dice, move |s| {
        dice.set_label(if s.is_active() { &si } else { &no });
        pedir(&app, &a, if s.is_active() { "si" } else { "no" });
    }));
    c.append(&dice);
    c.append(&s);
    c.upcast()
}

fn deslizador(app: &Rc<App>, a: &Ajuste) -> gtk::Widget {
    let (desde, hasta, paso) = a.rango.unwrap_or((0.0, 1.0, 1.0));
    let c = caja(Orientation::Horizontal, 8);
    let barra = gtk::Scale::with_range(Orientation::Horizontal, desde, hasta, paso);
    let puesto = app.puesto(a);
    barra.set_value(puesto.parse().unwrap_or(desde));
    barra.set_size_request(240, -1);
    barra.set_widget_name(&a.clave);
    barra.update_property(&[gtk::accessible::Property::Label(&a.titulo)]);
    // La rueda del ratón tiene que mover la página, no el valor que pille debajo
    for mando in barra.observe_controllers().iter::<glib::Object>().flatten() {
        if let Ok(rueda) = mando.downcast::<gtk::EventControllerScroll>() {
            rueda.set_propagation_phase(gtk::PropagationPhase::None);
        }
    }
    let dice = gtk::Label::builder().label(a.nombre(&puesto)).width_chars(6).xalign(1.0).build();
    let ultimo = RefCell::new(puesto);
    barra.connect_value_changed(glib::clone!(#[strong] app, #[strong] a, #[weak] dice, move |b| {
        let valor = (((b.value() - desde) / paso).round() * paso + desde).to_string();
        if ultimo.replace(valor.clone()) == valor {
            return;
        }
        dice.set_label(&a.nombre(&valor));
        pedir(&app, &a, &valor);
    }));
    c.append(&barra);
    c.append(&dice);
    c.upcast()
}

/// Un botón que se queda marcado y pide su valor al pulsarlo.
fn elegible(app: &Rc<App>, a: &Ajuste, valor: &str) -> gtk::ToggleButton {
    let puesto = app.puesto(a) == valor;
    let b = gtk::ToggleButton::builder().active(puesto).name(format!("{}|{valor}", a.clave)).build();
    if puesto {
        b.add_css_class("elegido");
    }
    let (app, a, valor) = (app.clone(), a.clone(), valor.to_string());
    b.connect_clicked(move |b| {
        b.set_active(puesto); // al pedirlo se hace la página de nuevo, y ahí sale marcado
        if !puesto {
            pedir(&app, &a, &valor);
        }
    });
    b
}

fn segmentos(app: &Rc<App>, a: &Ajuste) -> gtk::Widget {
    let botones: Vec<gtk::Widget> = a.opciones.iter().map(|o| {
        let b = elegible(app, a, &o.valor);
        b.set_label(&o.titulo);
        b.upcast()
    }).collect();
    // En una ventana estrecha, si no caben en una línea: los cortos, de cuatro en cuatro; los largos, uno debajo de otro
    let letras: usize = a.opciones.iter().map(|o| o.titulo.chars().count() + 3).sum();
    let c = match botones.len() {
        _ if !app.estrecha.get() || letras <= 36 => {
            let c = caja(Orientation::Horizontal, 0);
            botones.iter().for_each(|b| c.append(b));
            c.upcast()
        }
        n => rejilla(if n > 4 { 4 } else { 1 }, botones).upcast::<gtk::Widget>(),
    };
    if let Some(g) = c.downcast_ref::<gtk::Grid>() {
        g.set_column_spacing(0);
        g.set_row_spacing(0);
    }
    c.add_css_class("segmentos");
    c
}

fn rejilla(columnas: usize, piezas: impl IntoIterator<Item = gtk::Widget>) -> gtk::Grid {
    let g = gtk::Grid::builder().column_homogeneous(true).column_spacing(12).row_spacing(12).build();
    for (i, p) in piezas.into_iter().enumerate() {
        p.set_hexpand(true);
        g.attach(&p, (i % columnas) as i32, (i / columnas) as i32, 1, 1);
    }
    g
}

fn con_nombre(dibujo: &impl IsA<gtk::Widget>, alto: i32, nombre: &str) -> gtk::Box {
    let c = caja(Orientation::Vertical, 0);
    let hueco = gtk::CenterBox::new();
    hueco.add_css_class("foto");
    hueco.set_size_request(-1, alto);
    hueco.set_overflow(gtk::Overflow::Hidden);
    dibujo.set_vexpand(true);
    hueco.set_center_widget(Some(dibujo));
    c.append(&hueco);
    let n = letrero(nombre, "nombre");
    n.set_xalign(0.5);
    n.set_justify(gtk::Justification::Center);
    c.append(&n);
    c
}

/// La imagen de una opción; la que no tiene suya («igual que el escritorio») enseña el paisaje puesto.
fn imagen(app: &App, datos: &Datos, o: &Opcion) -> (dibujo::Pixeles, i32) {
    let ruta = &o.muestra.clone().unwrap_or_else(|| escena(app, datos));
    let d = dibujo::muestra(ruta, foco(ruta));
    let paisaje = !ruta.ends_with(".svg");
    d.set_hexpand(paisaje);
    (d, if paisaje { 88 } else { 64 })
}

fn columnas(app: &App, cuantas: usize) -> usize {
    match (app.estrecha.get(), cuantas) {
        (true, 4) => 2,
        (true, n) => n.min(3),
        (false, n) => n,
    }
}

fn muestras(app: &Rc<App>, datos: &Datos, a: &Ajuste) -> gtk::Grid {
    rejilla(columnas(app, a.opciones.len()), a.opciones.iter().map(|o| {
        let b = elegible(app, a, &o.valor);
        b.add_css_class("muestra");
        let (d, alto) = if a.clave == "momento" {
            // El cielo es lo que cambia: el sol está a la izquierda y la luna, a la derecha
            let ruta = escena_a(app, datos, &o.valor);
            let d = dibujo::muestra(&ruta, (if ruta.contains("-noche") { 0.68 } else { 0.22 }, 0.12));
            d.set_hexpand(true);
            (d, 88)
        } else {
            imagen(app, datos, o)
        };
        b.set_child(Some(&con_nombre(&d, alto, &o.titulo)));
        b.upcast()
    }))
}

fn letras(app: &Rc<App>, datos: &Datos) -> gtk::Grid {
    let Some(a) = datos.ajuste("letra") else { return gtk::Grid::new() };
    rejilla(3, a.opciones.iter().map(|o| {
        let familia = if o.valor == "jetbrains" { "JetBrainsMono Nerd Font" } else { &o.titulo };
        let prueba = letrero(if app.estrecha.get() { "Aa Ñ" } else { "Aa Ññ 123" }, "letras");
        let atributos = pango::AttrList::new();
        atributos.insert(pango::AttrString::new_family(familia));
        prueba.set_attributes(Some(&atributos));
        let b = elegible(app, a, &o.valor);
        b.add_css_class("muestra");
        b.set_child(Some(&con_nombre(&prueba, 72, &o.titulo)));
        b.upcast()
    }))
}

fn barras(app: &Rc<App>, datos: &Datos) -> gtk::Box {
    let c = caja(Orientation::Vertical, 12);
    let Some(a) = datos.ajuste("barra") else { return c };
    let hora = glib::DateTime::now_local().and_then(|h| h.format("%H:%M")).unwrap_or_default();
    for o in &a.opciones {
        let (islas, minima) = (o.valor == "islas", o.valor == "minima");
        let dibujos = |nombres: &[&str]| {
            let c = caja(Orientation::Horizontal, 8);
            nombres.iter().for_each(|n| c.append(&dibujo::icono(n, 1.6)));
            c
        };
        let centro = if minima {
            let c = caja(Orientation::Horizontal, 12);
            c.append(&gtk::Label::new(Some("1")));
            c.append(&dibujo::icono("impar", 1.6));
            c.append(&gtk::Label::new(Some("3")));
            c
        } else {
            dibujos(&["caseta-vacia", "caseta-impar", "caseta-vacia"])
        };
        let derecha = dibujos(if minima { &["campana"] } else if app.estrecha.get() { &["wifi-3", "bateria-7"] } else { &["campana", "cielo-sol-nube", "wifi-3", "volumen-7", "bateria-7"] });
        derecha.append(&gtk::Label::new(Some(&hora)));
        let tira = gtk::CenterBox::new();
        let partes = [dibujos(&["huella"]), centro, derecha];
        if islas {
            partes.iter().for_each(|p| p.add_css_class("isla"));
        } else {
            tira.add_css_class("barra-calle");
        }
        if minima {
            tira.add_css_class("barra-minima");
        }
        let [izquierda, centro, derecha] = &partes;
        tira.set_start_widget(Some(izquierda));
        tira.set_center_widget(Some(centro));
        tira.set_end_widget(Some(derecha));
        tira.add_css_class(&format!("letra-{}", app.vale(datos, "letra_barra")));
        let todo = caja(Orientation::Vertical, 0);
        if islas {
            // La barra partida deja ver el cielo
            let capas = gtk::Overlay::new();
            capas.set_child(Some(&foto(&escena(app, datos), 2.4, 44, (0.5, 0.15))));
            capas.add_overlay(&tira);
            capas.set_measure_overlay(&tira, true);
            todo.append(&capas);
        } else {
            todo.append(&tira);
        }
        let nombre = letrero(&o.titulo, "nombre");
        nombre.set_xalign(0.5);
        todo.append(&nombre);
        let b = elegible(app, a, &o.valor);
        b.add_css_class("muestra");
        b.set_child(Some(&todo));
        c.append(&b);
    }
    c
}

/// Tres ventanas en pequeño que cambian mientras se mueve el tirador.
fn ventanas(app: &Rc<App>, datos: &Datos) -> gtk::Overlay {
    let capas = gtk::Overlay::new();
    capas.set_child(Some(&foto(&escena(app, datos), 2.4, 180, (0.5, 0.3))));
    let (todas, pila) = (caja(Orientation::Horizontal, 6), caja(Orientation::Vertical, 6));
    todas.set_homogeneous(true);
    pila.set_homogeneous(true);
    let tres = [0, 1, 2].map(|_| gtk::Box::builder().css_classes(["ventanita"]).build());
    tres[0].add_css_class("activa");
    todas.append(&tres[0]);
    pila.append(&tres[1]);
    pila.append(&tres[2]);
    todas.append(&pila);
    capas.add_overlay(&todas);
    let poner = move |clave: &str, valor: &str| match clave {
        "separacion" => {
            let n = valor.parse().unwrap_or(6);
            todas.set_spacing(n);
            pila.set_spacing(n);
            [gtk::Widget::set_margin_start, gtk::Widget::set_margin_end, gtk::Widget::set_margin_top, gtk::Widget::set_margin_bottom]
                .iter().for_each(|margen| margen(todas.upcast_ref(), n));
        }
        "borde" => tres.iter().for_each(|v| {
            (1..=5).for_each(|n| v.remove_css_class(&format!("borde-{n}")));
            v.add_css_class(&format!("borde-{valor}"));
        }),
        "esquinas" => tres.iter().for_each(|v| if valor == "si" { v.add_css_class("redonda") } else { v.remove_css_class("redonda") }),
        _ => (),
    };
    ["separacion", "borde", "esquinas"].iter().for_each(|c| poner(c, &app.vale(datos, c)));
    app.vista.replace(Some(Box::new(poner)));
    capas
}

/// Un panel en pequeño, con el borde elegido.
fn panelito(app: &Rc<App>, datos: &Datos) -> gtk::Overlay {
    let capas = gtk::Overlay::new();
    capas.set_child(Some(&foto(&escena(app, datos), 2.4, 140, (0.5, 0.2))));
    let panel = caja(Orientation::Horizontal, 16);
    panel.set_halign(Align::Center);
    panel.set_valign(Align::Center);
    let hora = glib::DateTime::now_local().and_then(|h| h.format("%H:%M")).unwrap_or_default();
    panel.append(&dibujo::icono("cielo-sol-nube", 3.2));
    panel.append(&letrero(&hora, "titulo"));
    panel.append(&dibujo::icono("musica", 3.2));
    capas.add_overlay(&panel);
    let elegido = RefCell::new([String::new(), String::new(), String::new()]);
    let poner = move |clave: &str, valor: &str| {
        let (cual, clase) = match clave {
            "panel_borde" => (0, format!("b{valor}")),
            "panel_esquinas" => (1, format!("r{valor}")),
            "panel_color" => (2, format!("c-{valor}")),
            _ => return,
        };
        let mut clases = elegido.borrow_mut();
        clases[cual] = clase;
        let todas: Vec<&str> = std::iter::once("panelito").chain(clases.iter().map(String::as_str)).filter(|c| !c.is_empty()).collect();
        panel.set_css_classes(&todas);
    };
    ["panel_borde", "panel_esquinas", "panel_color"].iter().for_each(|c| poner(c, &app.vale(datos, c)));
    app.vista.replace(Some(Box::new(poner)));
    capas
}

/// Añadir un icono desde un PNG o una carpeta, y quitar los añadidos.
fn propios(app: &Rc<App>, datos: &Datos) -> gtk::Box {
    let nombres: Vec<&str> = datos.piezas.iter().map(|(_, titulo, _)| titulo.as_str()).collect();
    let cual = gtk::DropDown::from_strings(&nombres);
    cual.set_valign(Align::Center);
    let claves: Vec<String> = datos.piezas.iter().map(|(clave, ..)| clave.clone()).collect();
    let mandos = caja(Orientation::Horizontal, 8);
    for (texto, carpeta) in [("imagen", false), ("carpeta", true)] {
        let b = boton(datos.t(texto));
        b.connect_clicked(glib::clone!(#[strong] app, #[strong] claves, #[weak] cual, move |_| {
            let Some(clave) = claves.get(cual.selected() as usize).cloned() else { return };
            app.elegir_archivo(carpeta, move |app, ruta| app.orden_suelta(vec!["icono".into(), "anadir".into(), clave.clone(), ruta], "anadido"));
        }));
        mandos.append(&b);
    }
    let mut filas = vec![
        fila("", datos.t("para"), "", Some(cual.upcast_ref()), false),
        fila("", datos.t("dibujo"), datos.t("propio"), Some(mandos.upcast_ref()), true),
    ];
    for (clave, titulo, suyos) in &datos.piezas {
        for suyo in suyos {
            let nombre = datos.ajuste(clave).map_or(suyo.clone(), |a| a.nombre(suyo));
            let b = boton(datos.t("quitar"));
            let partes: Vec<String> = ["icono", "quitar", clave, suyo].map(String::from).to_vec();
            b.connect_clicked(glib::clone!(#[strong] app, move |_| app.orden_suelta(partes.clone(), "quitado")));
            filas.push(fila("", &nombre, titulo, Some(b.upcast_ref()), false));
        }
    }
    ficha(filas)
}

fn atajos(datos: &Datos, estrecha: bool) -> gtk::Grid {
    rejilla(if estrecha { 1 } else { 2 }, datos.atajos.iter().map(|(tema, lista)| {
        let c = caja(Orientation::Vertical, 8);
        c.append(&letrero(tema, "subtitulo"));
        c.append(&ficha(lista.iter().map(|(t, que)| fila("", que, "", Some(teclas(t).upcast_ref()), false))));
        c.upcast()
    }))
}

fn acerca(datos: &Datos, grupo: &gtk::Box) {
    let entrada = datos.apartados.iter().flat_map(|a| &a.bloques).filter_map(|b| b.orden.as_ref()).flat_map(|o| &o.opciones).find_map(|o| o.muestra.as_ref());
    if let Some(ruta) = entrada {
        grupo.append(&foto(ruta, 3.2, 288, (0.8, 0.84)));
    }
    let palabras = caja(Orientation::Vertical, 10);
    palabras.add_css_class("homenaje");
    for (i, parrafo) in datos.homenaje.iter().enumerate() {
        palabras.append(&letrero(parrafo, if i == 0 { "subtitulo" } else { "" }));
    }
    grupo.append(&palabras);
}

fn equipo(datos: &Datos) -> gtk::Box {
    ficha(datos.acerca.iter().map(|(que, dato)| {
        let d = letrero(dato, "nota");
        d.set_selectable(true);
        d.set_focusable(false);
        fila("", que, "", Some(d.upcast_ref()), false)
    }))
}

// ---- Lo que no son ajustes

fn fila_accion(app: &Rc<App>, datos: &Datos, a: &Accion) -> gtk::Box {
    let c = caja(Orientation::Horizontal, 12);
    c.append(&teclas(&a.teclas));
    if !a.carpeta.is_empty() {
        let otra = boton(datos.t("cambiar"));
        otra.connect_clicked(glib::clone!(#[strong] app, #[strong(rename_to = cual)] a.carpeta, move |_| {
            let cual = cual.clone();
            app.elegir_archivo(true, move |app, ruta| app.orden_suelta(vec!["carpeta".into(), cual.clone(), ruta], "guardado"));
        }));
        c.append(&otra);
    }
    let b = boton(match a {
        _ if !a.boton.is_empty() => &a.boton,
        _ if a.confirmar => datos.t("volver"),
        _ if !a.carpeta.is_empty() => datos.t("ver"),
        _ => datos.t("abrir"),
    });
    b.set_widget_name(&a.clave);
    b.update_property(&[gtk::accessible::Property::Label(&format!("{}: {}", b.label().unwrap_or_default(), a.titulo))]);
    if !a.confirmar && a.boton.is_empty() {
        // La flecha dice que se abre otra ventana
        let dentro = caja(Orientation::Horizontal, 8);
        dentro.append(&gtk::Label::new(b.label().as_deref()));
        let flecha = dibujo::icono("signo-flecha", 0.8);
        flecha.set_valign(Align::Center);
        dentro.append(&flecha);
        b.set_child(Some(&dentro));
    }
    let seguro = datos.t("seguro").to_string();
    b.connect_clicked(glib::clone!(#[strong] app, #[strong] a, move |b| {
        if !a.confirmar {
            app.abrir(&a.clave);
        } else if b.has_css_class("principal") {
            app.fabrica();
        } else {
            // El primer clic pregunta y el segundo lo hace
            b.add_css_class("principal");
            b.set_label(&seguro);
        }
    }));
    c.append(&b);
    fila(&a.icono, &a.titulo, &a.ayuda, Some(c.upcast_ref()), app.estrecha.get() && a.teclas.len() > 1)
}

/// Lo que pide contraseña: se elige, sale la orden, y la persona la pega en su terminal.
fn orden(app: &Rc<App>, datos: &Datos, o: &Orden) -> gtk::Box {
    let c = caja(Orientation::Vertical, 12);
    c.append(&letrero(&o.ayuda, "nota"));
    let texto = letrero("", "orden");
    texto.set_wrap_mode(pango::WrapMode::WordChar);
    texto.set_selectable(true);
    let copiar = boton(datos.t("copiar"));
    copiar.add_css_class("principal");
    let copiada = datos.t("copiada").to_string();
    copiar.connect_clicked(glib::clone!(#[weak] texto, move |b| {
        b.clipboard().set_text(&texto.label());
        b.set_label(&copiada);
    }));
    let terminal = boton(datos.t("terminal"));
    terminal.connect_clicked(glib::clone!(#[strong] app, move |_| app.abrir("terminal")));
    let botones = caja(Orientation::Horizontal, 12);
    botones.append(&copiar);
    botones.append(&terminal);
    let debajo = caja(Orientation::Vertical, 8);
    debajo.append(&texto);
    debajo.append(&letrero(datos.t("pasos"), "nota"));
    debajo.append(&botones);
    debajo.set_visible(false);

    let todos: Rc<RefCell<Vec<gtk::ToggleButton>>> = Rc::default();
    let copia = datos.t("copiar").to_string();
    let piezas: Vec<gtk::Widget> = o.opciones.iter().map(|op| {
        let b = gtk::ToggleButton::new();
        if op.muestra.is_some() {
            b.add_css_class("muestra");
            let (d, alto) = imagen(app, datos, op);
            b.set_child(Some(&con_nombre(&d, alto, &op.titulo)));
        } else {
            b.set_label(&op.titulo);
        }
        b.connect_clicked(glib::clone!(#[weak] todos, #[weak] texto, #[weak] debajo, #[weak] copiar, #[strong(rename_to = linea)] op.orden, #[strong] copia, move |este| {
            for b in todos.borrow().iter() {
                b.set_active(b == este);
                if b == este { b.add_css_class("elegido") } else { b.remove_css_class("elegido") }
            }
            texto.set_label(&linea);
            copiar.set_label(&copia);
            debajo.set_visible(true);
        }));
        todos.borrow_mut().push(b.clone());
        b.upcast()
    }).collect();
    let con_foto = o.opciones.iter().any(|op| op.muestra.is_some());
    let g = rejilla(if app.estrecha.get() && !con_foto { 1 } else { columnas(app, piezas.len()) }, piezas);
    // Los botones conocen la lista con un puntero débil; la rejilla la mantiene viva
    g.connect_destroy(move |_| drop(todos.take()));
    c.append(&g);
    c.append(&debajo);
    c
}

// ---- El buscador

/// Lo encontrado: los ajustes llevan a su sitio y los atajos enseñan sus teclas.
pub fn resultados(app: &Rc<App>, que: &str) -> gtk::Widget {
    let datos = app.datos.borrow();
    let c = caja(Orientation::Vertical, 12);
    c.add_css_class("contenido");
    let buscado = sencillo(que);
    let casa = |partes: &[&str]| { let t = sencillo(&partes.join(" ")); buscado.split_whitespace().all(|p| t.contains(p)) };
    let mut hallados: Vec<(bool, gtk::Button)> = Vec::new();
    for (i, ap) in datos.apartados.iter().enumerate() {
        let mut ver = |titulo: &str, clave: &str, mas: &str| {
            if !casa(&[titulo, mas, &ap.titulo, &ap.busca]) {
                return;
            }
            let b = gtk::Button::new();
            let dentro = caja(Orientation::Horizontal, 12);
            let dibujo = dibujo::icono(&ap.icono, 1.6);
            dibujo.set_size_request(32, 28);
            dentro.append(&dibujo);
            let nombre = letrero(titulo, "");
            nombre.set_hexpand(true);
            dentro.append(&nombre);
            dentro.append(&letrero(&ap.titulo, "nota"));
            b.set_child(Some(&dentro));
            let clave = clave.to_string();
            b.connect_clicked(glib::clone!(#[strong] app, move |_| app.ir(i, &clave)));
            hallados.push((!casa(&[titulo]), b));
        };
        for bloque in &ap.bloques {
            for f in &bloque.filas {
                match f {
                    Fila::Ajuste(a) => ver(&a.titulo, &a.clave, &format!("{} {}", a.ayuda, a.texto)),
                    Fila::Accion(a) => ver(&a.titulo, &a.clave, &a.ayuda),
                }
            }
            let suyo = match bloque.vista.as_deref() {
                Some("barras") => datos.ajuste("barra"),
                Some("letras") => datos.ajuste("letra"),
                _ => bloque.muestras.as_ref(),
            };
            if let Some(a) = suyo {
                let nombres: Vec<&str> = a.opciones.iter().map(|o| o.titulo.as_str()).collect();
                ver(if bloque.titulo.is_empty() { &a.titulo } else { &bloque.titulo }, &a.clave, &nombres.join(" "));
            } else if bloque.orden.is_some() {
                ver(&bloque.titulo, "", "");
            }
        }
    }
    // Primero lo que coincide por su nombre. `sort_by_key` respeta el orden de los empates
    hallados.sort_by_key(|(por_otra_cosa, _)| *por_otra_cosa);
    hallados.iter().for_each(|(_, b)| c.append(b));
    let suyos: Vec<_> = datos.atajos.iter().flat_map(|(tema, l)| l.iter().filter(|(t, que)| casa(&[tema, que, &t.join(" ")]))).collect();
    if !suyos.is_empty() {
        c.append(&ficha(suyos.iter().map(|(t, que)| fila("", que, "", Some(teclas(t).upcast_ref()), false))));
    } else if hallados.is_empty() {
        c.append(&letrero(&datos.t("nada").replace("{que}", que), ""));
    }
    Columna::con(&c).upcast()
}
