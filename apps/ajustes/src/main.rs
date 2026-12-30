//! DogOS Ajustes: la ventana. Los ajustes, sus valores y sus textos vienen de `dogos-ajustes app`.
//!
//! El recorrido de un cambio: se pulsa algo > `pedir` lo pone en la cola > `ejecutar` llama a la orden >
//! se vuelve a leer todo > se pinta la página con lo que de verdad ha quedado puesto.

mod datos;
mod dibujo;
mod estilo;
mod ordenes;
mod pagina;

use datos::Datos;
use gtk::prelude::*;
use gtk::{Orientation, gdk, glib};
use pagina::{caja, letrero};
use std::cell::{Cell, RefCell};
use std::collections::VecDeque;
use std::rc::Rc;
use std::time::Duration;

#[derive(Clone)]
pub struct Cambio {
    clave: String,
    titulo: String,
    valor: String,
    nombre: String,
    antes: String,
    deshace: bool,
}

/// Algo que se redibuja solo mientras se mueve un tirador: recibe la clave y el valor.
type Vista = Box<dyn Fn(&str, &str)>;

/// Todo lo que la ventana recuerda. Se comparte con `Rc`; `Cell` y `RefCell` dejan cambiarlo aunque sea compartido.
pub struct App {
    ventana: gtk::ApplicationWindow,
    lista: gtk::Box,
    buscador: gtk::SearchEntry,
    pagina: gtk::ScrolledWindow,
    pie: gtk::Box,
    css: gtk::CssProvider,
    datos: RefCell<Datos>,
    vista: RefCell<Option<Vista>>,
    cola: RefCell<VecDeque<Cambio>>,
    ultimo: RefCell<Option<Cambio>>,
    abierto: Cell<usize>,
    ocupado: Cell<bool>,
    estrecha: Cell<bool>,
    /// Sube cada vez que cambia el pie: la cuenta atrás del tamaño sabe así si ya no pinta nada
    turno: Cell<u32>,
}

/// Con menos de esto, los mandos largos bajan debajo de su nombre.
const ESTRECHA: i32 = 1016;

fn main() -> glib::ExitCode {
    // Los programas de DogOS viven aquí, y al abrir desde la barra puede no estar en la lista
    let camino = std::env::var("PATH").unwrap_or_default();
    let nuestro = glib::home_dir().join(".local/bin");
    // Seguro: todavía no hay más hilos que puedan estar leyendo las variables
    unsafe { std::env::set_var("PATH", format!("{camino}:{}", nuestro.display())) };
    let programa = gtk::Application::builder().application_id("org.dogos.Ajustes").build();
    programa.connect_activate(|programa| match programa.active_window() {
        Some(ya) => ya.present(), // abrirla dos veces enseña la que hay
        None => App::abrir_ventana(programa),
    });
    programa.run()
}

impl App {
    fn abrir_ventana(programa: &gtk::Application) {
        let ventana = gtk::ApplicationWindow::builder()
            .application(programa).default_width(1180).default_height(780).decorated(false).css_classes(["ajustes"]).build();
        let izquierda = caja(Orientation::Vertical, 0);
        izquierda.add_css_class("lista");
        let buscador = gtk::SearchEntry::new();
        let lista = caja(Orientation::Vertical, 0);
        let baja = gtk::ScrolledWindow::builder().child(&lista).hscrollbar_policy(gtk::PolicyType::Never).vexpand(true).width_request(232).build();
        izquierda.append(&buscador);
        izquierda.append(&baja);
        let derecha = caja(Orientation::Vertical, 0);
        // External: si no cabe a lo ancho no obliga a la ventana a crecer, y así nos enteramos de que es estrecha
        let pagina = gtk::ScrolledWindow::builder().hscrollbar_policy(gtk::PolicyType::External).vexpand(true).hexpand(true).build();
        let pie = caja(Orientation::Horizontal, 12);
        pie.add_css_class("pie");
        derecha.append(&pagina);
        derecha.append(&pie);
        let todo = caja(Orientation::Horizontal, 0);
        todo.append(&izquierda);
        todo.append(&derecha);
        ventana.set_child(Some(&todo));

        let app = Rc::new(App {
            ventana, lista, buscador, pagina, pie, css: gtk::CssProvider::new(), datos: RefCell::default(), vista: RefCell::default(),
            cola: RefCell::default(), ultimo: RefCell::default(), abierto: Cell::new(0), ocupado: Cell::new(false), estrecha: Cell::new(false), turno: Cell::new(0),
        });
        // Por encima del tema de GTK del usuario, que también es nuestro pero vale para todos los programas
        gtk::style_context_add_provider_for_display(&WidgetExt::display(&app.ventana), &app.css, gtk::STYLE_PROVIDER_PRIORITY_USER + 1);
        app.teclado();
        app.buscador.connect_search_changed(glib::clone!(#[strong] app, move |_| app.pintar()));
        app.buscador.connect_stop_search(glib::clone!(#[strong] app, move |b| { b.set_text(""); app.pintar(); }));
        // Intro va al primer resultado; la flecha, a la lista de resultados
        app.buscador.connect_activate(glib::clone!(#[strong] app, move |b| if !b.text().trim().is_empty() {
            app.pagina.child_focus(gtk::DirectionType::TabForward);
            if let Some(primero) = GtkWindowExt::focus(&app.ventana).and_downcast::<gtk::Button>() { primero.emit_clicked() }
        }));
        app.ventana.connect_is_active_notify(glib::clone!(#[strong] app, move |v| if v.is_active() { app.releer() }));
        app.ventana.connect_realize(glib::clone!(#[strong] app, move |v| {
            let Some(superficie) = v.surface() else { return };
            superficie.connect_layout(glib::clone!(#[strong] app, move |_, ancho, _| {
                if app.estrecha.replace(ancho < ESTRECHA) != (ancho < ESTRECHA) {
                    // No se puede cambiar el contenido mientras GTK lo está colocando: se deja para el siguiente momento libre
                    glib::idle_add_local_once(glib::clone!(#[strong] app, move || app.pintar()));
                }
            }));
        }));
        glib::spawn_future_local(async move {
            app.cargar().await;
            app.lista_nueva();
            app.pintar();
            app.descansar();
            app.ventana.present();
        });
    }

    // ---- Leer y pintar

    async fn cargar(&self) {
        match ordenes::leer().await {
            Ok(datos) => {
                self.ventana.set_title(Some(datos.t("ventana")));
                self.buscador.set_placeholder_text(Some(datos.t("buscar")));
                self.datos.replace(datos);
            }
            Err(motivo) => eprintln!("dogos-ajustes: {motivo}"),
        }
        self.css.load_from_string(&estilo::css());
    }

    /// Al volver a la ventana: puede haber cambiado algo desde la barra o la terminal.
    fn releer(self: &Rc<Self>) {
        if self.ocupado.get() || self.datos.borrow().apartados.is_empty() {
            return;
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            let antes = app.datos.borrow().valores.clone();
            app.cargar().await;
            if !app.ocupado.get() && antes != app.datos.borrow().valores {
                app.lista_nueva();
                app.pintar();
            }
        }));
    }

    fn lista_nueva(self: &Rc<Self>) {
        while let Some(viejo) = self.lista.first_child() {
            self.lista.remove(&viejo);
        }
        let mut tema = "";
        let datos = self.datos.borrow();
        for (i, a) in datos.apartados.iter().enumerate() {
            if a.tema != tema {
                tema = &a.tema;
                self.lista.append(&letrero(tema, "tema"));
            }
            let dentro = caja(Orientation::Horizontal, 12);
            let dibujo = dibujo::icono(&a.icono, 1.6);
            dibujo.set_size_request(32, 24);
            dentro.append(&dibujo);
            dentro.append(&gtk::Label::new(Some(&a.titulo)));
            let b = gtk::Button::builder().child(&dentro).css_classes(["apartado"]).name(format!("apartado|{i}")).build();
            b.connect_clicked(glib::clone!(#[strong(rename_to = app)] self, move |_| app.ir(i, "")));
            self.lista.append(&b);
        }
    }

    /// Hace de nuevo la página abierta y deja la altura y el foco donde estaban.
    fn pintar(self: &Rc<Self>) {
        let n = self.datos.borrow().apartados.len();
        if n == 0 {
            return;
        }
        let foco = GtkWindowExt::focus(&self.ventana).map(|w| w.widget_name());
        let altura = self.pagina.vadjustment().value();
        self.vista.take();
        if self.estrecha.get() { self.pagina.add_css_class("estrecha") } else { self.pagina.remove_css_class("estrecha") }
        let abierto = self.abierto.get().min(n - 1);
        let que = self.buscador.text();
        let nueva = if que.trim().is_empty() {
            let datos = self.datos.borrow();
            pagina::pagina(self, &datos.apartados[abierto])
        } else {
            pagina::resultados(self, que.trim())
        };
        self.pagina.set_child(Some(&nueva));
        let mut hija = self.lista.first_child();
        while let Some(b) = hija {
            if b.widget_name() == format!("apartado|{abierto}") { b.add_css_class("abierto") } else { b.remove_css_class("abierto") }
            hija = b.next_sibling();
        }
        if let Some(w) = foco.filter(|f| f.contains('|') || self.datos.borrow().valores.contains_key(f.as_str())).and_then(|f| con_nombre(&nueva, &f)) {
            w.grab_focus();
        }
        // La altura se repone cuando la página nueva ya tiene su tamaño
        glib::idle_add_local_once(glib::clone!(#[weak(rename_to = p)] self.pagina, move || p.vadjustment().set_value(altura)));
    }

    /// Abre un apartado y, si viene del buscador, deja el foco en el ajuste.
    fn ir(self: &Rc<Self>, cual: usize, clave: &str) {
        self.abierto.set(cual);
        self.buscador.set_text("");
        self.pagina.vadjustment().set_value(0.0);
        self.pintar();
        if !clave.is_empty() {
            let clave = clave.to_string();
            glib::timeout_add_local_once(Duration::from_millis(60), glib::clone!(#[strong(rename_to = app)] self, move || {
                let Some(pagina) = app.pagina.child() else { return };
                let valor = app.valor(&clave);
                if let Some(w) = con_nombre(&pagina, &clave).or_else(|| con_nombre(&pagina, &format!("{clave}|{valor}"))) {
                    app.ventana.set_focus_visible(true);
                    w.grab_focus();
                }
            }));
        }
    }

    fn valor(&self, clave: &str) -> String {
        self.datos.borrow().valor(clave).to_string()
    }

    fn prever(&self, clave: &str, valor: &str) {
        if let Some(vista) = &*self.vista.borrow() {
            vista(clave, valor);
        }
    }

    // ---- Cambiar

    /// Pone un cambio en la cola. Van de uno en uno: dos órdenes a la vez podrían pisarse los archivos.
    fn pedir(self: &Rc<Self>, cambio: Cambio) {
        self.prever(&cambio.clave, &cambio.valor);
        let mut cola = self.cola.borrow_mut();
        cola.retain(|c| c.clave != cambio.clave); // de un mismo ajuste solo cuenta lo último
        cola.push_back(cambio);
        drop(cola);
        if self.ocupado.replace(true) {
            return;
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            loop {
                // En su propia línea: si el préstamo de la cola siguiera vivo durante el `await`, otro clic haría fallar el programa
                let siguiente = app.cola.borrow_mut().pop_front();
                let Some(c) = siguiente else { break };
                app.hacer(c).await;
            }
            app.ocupado.set(false);
        }));
    }

    async fn hacer(self: &Rc<Self>, c: Cambio) {
        let texto = self.datos.borrow().t("trabajando").replace("{ajuste}", &c.titulo);
        // Si acaba enseguida no se avisa: sería un parpadeo
        let aviso = glib::timeout_add_local_once(Duration::from_millis(300), glib::clone!(#[strong(rename_to = app)] self, move || {
            let espera = gtk::Spinner::new();
            espera.start();
            app.decir(&texto, false, &[espera.upcast()]);
        }));
        let fin = ordenes::ejecutar(&[&c.clave, &c.valor]).await;
        if glib::MainContext::default().find_source_by_id(&aviso).is_some() {
            aviso.remove();
        }
        self.cargar().await;
        let tirador = self.datos.borrow().ajuste(&c.clave).is_some_and(|a| a.tipo == "numero");
        if fin.is_err() || c.deshace || !tirador {
            // Con un tirador no: se rompería si lo siguen moviendo, y ya enseña su valor
            self.lista_nueva();
            self.pintar();
        }
        match fin {
            Err(motivo) => self.fallo(&c, motivo),
            Ok(()) if c.clave == "escala" && !c.deshace => self.preguntar_tamano(c),
            Ok(()) => self.hecho(c),
        }
    }

    fn deshacer(self: &Rc<Self>) {
        if let Some(c) = self.ultimo.take() {
            let nombre = self.datos.borrow().ajuste(&c.clave).map_or(c.antes.clone(), |a| a.nombre(&c.antes));
            self.pedir(Cambio { valor: c.antes, antes: c.valor, nombre, deshace: true, ..c });
        }
    }

    fn abrir(self: &Rc<Self>, clave: &str) {
        let clave = clave.to_string();
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            if let Err(motivo) = ordenes::ejecutar(&["abrir", &clave]).await {
                app.decir(&motivo, true, &[]);
            }
        }));
    }

    fn fabrica(self: &Rc<Self>) {
        if self.ocupado.replace(true) {
            return;
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            let espera = gtk::Spinner::new();
            espera.start();
            app.decir("…", false, &[espera.upcast()]);
            let fin = ordenes::ejecutar(&["fabrica"]).await;
            app.cargar().await;
            app.lista_nueva();
            app.pintar();
            app.ocupado.set(false);
            app.ultimo.take();
            match fin {
                Ok(()) => app.descansar(),
                Err(motivo) => app.decir(&motivo, true, &[]),
            }
        }));
    }

    // ---- El pie: qué ha pasado y cómo deshacerlo

    fn decir(&self, texto: &str, error: bool, piezas: &[gtk::Widget]) {
        self.turno.set(self.turno.get() + 1);
        while let Some(viejo) = self.pie.first_child() {
            self.pie.remove(&viejo);
        }
        if error { self.pie.add_css_class("error") } else { self.pie.remove_css_class("error") }
        let l = letrero(texto, "");
        l.set_hexpand(true);
        l.set_selectable(error);
        self.pie.append(&l);
        piezas.iter().for_each(|p| self.pie.append(p));
    }

    fn boton(self: &Rc<Self>, texto: &str, hace: impl Fn(&Rc<App>) + 'static) -> gtk::Widget {
        let b = gtk::Button::builder().label(self.datos.borrow().t(texto)).valign(gtk::Align::Center).build();
        b.connect_clicked(glib::clone!(#[strong(rename_to = app)] self, move |_| hace(&app)));
        b.upcast()
    }

    fn descansar(&self) {
        let texto = self.datos.borrow().t("listo").to_string();
        self.decir(&texto, false, &[]);
    }

    fn hecho(self: &Rc<Self>, c: Cambio) {
        let texto = self.datos.borrow().t("hecho").replace("{ajuste}", &c.titulo).replace("{valor}", &c.nombre);
        self.ultimo.replace(Some(c));
        self.decir(&texto, false, &[self.boton("deshacer", App::deshacer)]);
    }

    fn fallo(self: &Rc<Self>, c: &Cambio, motivo: String) {
        let texto = self.datos.borrow().t("fallo").replace("{ajuste}", &c.titulo);
        self.decir(&texto, true, &[self.boton("motivo", move |app| app.decir(&motivo, true, &[]))]);
    }

    /// Con un tamaño que no se ve bien quizá no se pueda ni pulsar: si nadie contesta, vuelve solo.
    fn preguntar_tamano(self: &Rc<Self>, c: Cambio) {
        self.ultimo.replace(Some(c.clone()));
        let frase = self.datos.borrow().t("se_ve").to_string();
        let volver = self.boton("volver", App::deshacer);
        let dejar = self.boton("dejar", move |app| app.hecho(c.clone()));
        self.decir(&frase.replace("{n}", "15"), false, &[dejar, volver.clone()]);
        volver.grab_focus();
        let (app, turno, faltan) = (self.clone(), self.turno.get(), Cell::new(15));
        glib::timeout_add_seconds_local(1, move || {
            if app.turno.get() != turno {
                return glib::ControlFlow::Break;
            }
            faltan.set(faltan.get() - 1);
            if faltan.get() == 0 {
                app.deshacer();
                return glib::ControlFlow::Break;
            }
            if let Some(l) = app.pie.first_child().and_downcast::<gtk::Label>() {
                l.set_label(&frase.replace("{n}", &faltan.get().to_string()));
            }
            glib::ControlFlow::Continue
        });
    }

    // ---- El teclado

    fn teclado(self: &Rc<Self>) {
        let teclas = gtk::EventControllerKey::new();
        teclas.set_propagation_phase(gtk::PropagationPhase::Capture);
        teclas.connect_key_pressed(glib::clone!(#[strong(rename_to = app)] self, move |_, tecla, _, mas| {
            let n = app.datos.borrow().apartados.len().max(1);
            let abierto = app.abierto.get();
            let escribe = GtkWindowExt::focus(&app.ventana).is_some_and(|w| w.is_ancestor(&app.buscador));
            match tecla {
                gdk::Key::f if mas.contains(gdk::ModifierType::CONTROL_MASK) => { app.buscador.grab_focus(); }
                gdk::Key::z if mas.contains(gdk::ModifierType::CONTROL_MASK) && !escribe => app.deshacer(),
                gdk::Key::Page_Down if mas.contains(gdk::ModifierType::CONTROL_MASK) => app.ir((abierto + 1) % n, ""),
                gdk::Key::Page_Up if mas.contains(gdk::ModifierType::CONTROL_MASK) => app.ir((abierto + n - 1) % n, ""),
                gdk::Key::Down if escribe => { app.pagina.child_focus(gtk::DirectionType::TabForward); }
                gdk::Key::F6 => {
                    let en_lista = GtkWindowExt::focus(&app.ventana).is_some_and(|w| w.is_ancestor(&app.lista));
                    if en_lista {
                        app.pagina.child_focus(gtk::DirectionType::TabForward);
                    } else if let Some(b) = con_nombre(app.lista.upcast_ref(), &format!("apartado|{abierto}")) {
                        b.grab_focus();
                    }
                }
                // Escribir sin más ya busca. Los espacios no: con ellos se pulsan los botones
                _ if !escribe && !mas.intersects(gdk::ModifierType::CONTROL_MASK | gdk::ModifierType::ALT_MASK | gdk::ModifierType::SUPER_MASK) => {
                    let Some(letra) = tecla.to_unicode().filter(|c| c.is_alphanumeric()) else { return glib::Propagation::Proceed };
                    app.buscador.grab_focus();
                    app.buscador.set_text(&letra.to_string());
                    app.buscador.set_position(-1);
                }
                _ => return glib::Propagation::Proceed,
            }
            glib::Propagation::Stop
        }));
        self.ventana.add_controller(teclas);
    }
}

/// Busca una pieza por su nombre, hacia dentro.
fn con_nombre(donde: &gtk::Widget, nombre: &str) -> Option<gtk::Widget> {
    if donde.widget_name() == nombre {
        return Some(donde.clone());
    }
    let mut hija = donde.first_child();
    while let Some(h) = hija {
        if let Some(esta) = con_nombre(&h, nombre) {
            return Some(esta);
        }
        hija = h.next_sibling();
    }
    None
}
