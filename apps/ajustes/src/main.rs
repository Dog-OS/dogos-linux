//! DogOS Ajustes: la ventana. Los ajustes, sus valores y sus textos vienen de `dogos-ajustes app`.
//!
//! El recorrido de un cambio: se pulsa algo > `pedir` lo apunta en `pendientes` > «Aplicar» llama a la orden con todos >
//! se vuelve a leer todo > se pinta la página con lo que de verdad ha quedado puesto.

mod datos;
mod dibujo;
mod estilo;
mod ordenes;
mod pagina;

use datos::Datos;
use gtk::prelude::*;
use gtk::{Orientation, gdk, gio, glib};
use pagina::{caja, letrero};
use std::cell::{Cell, RefCell};
use std::rc::Rc;
use std::time::Duration;

#[derive(Clone)]
pub struct Cambio {
    clave: String,
    titulo: String,
    valor: String,
    nombre: String,
    antes: String,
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
    /// Lo elegido que aún no se ha aplicado
    pendientes: RefCell<Vec<Cambio>>,
    /// Lo último que se aplicó, por si hay que deshacerlo
    ultimo: RefCell<Vec<Cambio>>,
    abierto: Cell<usize>,
    ocupado: Cell<bool>,
    estrecha: Cell<bool>,
    /// Sube cada vez que cambia el pie: la cuenta atrás del tamaño sabe así si ya no pinta nada
    turno: Cell<u32>,
    /// Ya se ha avisado de que se cierra con cambios sin aplicar
    avisado: Cell<bool>,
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
            pendientes: RefCell::default(), ultimo: RefCell::default(), abierto: Cell::new(0), ocupado: Cell::new(false), estrecha: Cell::new(false), turno: Cell::new(0), avisado: Cell::new(false),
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
        app.ventana.connect_close_request(glib::clone!(#[strong] app, move |_| app.al_cerrar()));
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

    /// Lo elegido para un ajuste, esté aplicado o no.
    fn puesto(&self, a: &datos::Ajuste) -> String {
        self.pendientes.borrow().iter().find(|c| c.clave == a.clave).map_or(a.valor.clone(), |c| c.valor.clone())
    }

    /// Lo mismo, solo con la clave.
    fn vale(&self, datos: &Datos, clave: &str) -> String {
        self.pendientes.borrow().iter().find(|c| c.clave == clave).map_or(datos.valor(clave).to_string(), |c| c.valor.clone())
    }

    fn prever(&self, clave: &str, valor: &str) {
        if let Some(vista) = &*self.vista.borrow() {
            vista(clave, valor);
        }
    }

    // ---- Cambiar

    /// Apunta un cambio. No toca nada del escritorio hasta que se pulse «Aplicar».
    fn pedir(self: &Rc<Self>, cambio: Cambio, repintar: bool) {
        self.prever(&cambio.clave, &cambio.valor);
        let mut pendientes = self.pendientes.borrow_mut();
        pendientes.retain(|c| c.clave != cambio.clave); // de un mismo ajuste solo cuenta lo último
        if cambio.valor != cambio.antes {
            pendientes.push(cambio);
        }
        drop(pendientes); // `pintar` los lee: el préstamo tiene que haber acabado
        if repintar {
            self.pintar();
        }
        self.contar();
    }

    /// El pie, según lo que haya sin aplicar.
    fn contar(self: &Rc<Self>) {
        let pendientes = self.pendientes.borrow();
        let datos = self.datos.borrow();
        let texto = match pendientes.as_slice() {
            [] => {
                drop(datos);
                return self.descansar();
            }
            [uno] => datos.t("uno").replace("{ajuste}", &uno.titulo).replace("{valor}", &uno.nombre),
            varios => datos.t("varios").replace("{n}", &varios.len().to_string()).replace("{lista}", &titulos(varios)),
        };
        drop(datos);
        self.decir(&texto, false, &[self.boton("descartar", App::descartar), principal(self.boton("aplicar", |app| app.aplicar(true)))]);
    }

    fn descartar(self: &Rc<Self>) {
        self.pendientes.take();
        self.pintar();
        self.contar();
    }

    /// Aplica todo lo pendiente con una sola orden. `pregunta`: si cambia el tamaño de la pantalla, confirmar que se ve bien.
    fn aplicar(self: &Rc<Self>, pregunta: bool) {
        if self.pendientes.borrow().is_empty() || self.ocupado.replace(true) {
            return;
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            app.aplicar_y_esperar(pregunta).await;
        }));
    }

    /// Devuelve si salió bien.
    async fn aplicar_y_esperar(self: &Rc<Self>, pregunta: bool) -> bool {
        // `clone` y no `take`: mientras se aplica, la página sigue enseñando lo elegido
        let cambios = self.pendientes.borrow().clone();
        self.trabajando();
        let mut partes = vec!["aplicar".to_string()];
        partes.extend(cambios.iter().map(|c| format!("{}={}", c.clave, c.valor)));
        let fin = ordenes::ejecutar(&partes.iter().map(String::as_str).collect::<Vec<_>>()).await;
        // Lo que se haya elegido mientras tanto sigue pendiente
        self.pendientes.borrow_mut().retain(|p| !cambios.iter().any(|c| c.clave == p.clave && c.valor == p.valor));
        self.cargar().await;
        self.lista_nueva();
        self.pintar();
        self.ocupado.set(false);
        let bien = fin.is_ok();
        match fin {
            Err(motivo) => self.fallo(motivo),
            Ok(()) if !self.pendientes.borrow().is_empty() => self.contar(),
            Ok(()) => match cambios.iter().find(|c| c.clave == "escala").filter(|_| pregunta).cloned() {
                Some(escala) => self.preguntar_tamano(escala, cambios),
                None => self.hecho(cambios),
            },
        }
        bien
    }

    /// Con algo pendiente, quita lo último elegido; si no, devuelve lo último aplicado a como estaba.
    fn deshacer(self: &Rc<Self>) {
        if self.ocupado.get() {
            return;
        }
        let quitado = self.pendientes.borrow_mut().pop();
        if quitado.is_some() {
            self.pintar();
            return self.contar();
        }
        let ultimo = self.ultimo.take();
        self.volver(ultimo);
    }

    fn volver(self: &Rc<Self>, cambios: Vec<Cambio>) {
        let datos = self.datos.borrow();
        let alreves = cambios.into_iter().map(|c| {
            let nombre = datos.ajuste(&c.clave).map_or(c.antes.clone(), |a| a.nombre(&c.antes));
            Cambio { valor: c.antes, antes: c.valor, nombre, ..c }
        }).collect();
        drop(datos);
        self.pendientes.replace(alreves);
        self.aplicar(false);
    }

    /// Cerrar con cambios sin aplicar pregunta una vez; la segunda, cierra.
    fn al_cerrar(self: &Rc<Self>) -> glib::Propagation {
        if self.pendientes.borrow().is_empty() || self.avisado.replace(true) {
            return glib::Propagation::Proceed;
        }
        let texto = self.datos.borrow().t("salir").to_string();
        self.decir(&texto, false, &[
            self.boton("cerrar", |app| app.ventana.destroy()),
            principal(self.boton("cerrar_si", |app| {
                if app.ocupado.replace(true) {
                    return;
                }
                glib::spawn_future_local(glib::clone!(#[strong] app, async move {
                    if app.aplicar_y_esperar(false).await {
                        app.ventana.destroy();
                    }
                }));
            })),
        ]);
        self.avisado.set(true);
        glib::Propagation::Stop
    }

    /// Un cambio que se hace en el momento porque no es elegir un valor: añadir un icono o cambiar una carpeta.
    fn orden_suelta(self: &Rc<Self>, partes: Vec<String>, despues: &'static str) {
        if self.ocupado.replace(true) {
            return;
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            app.trabajando();
            let fin = ordenes::ejecutar(&partes.iter().map(String::as_str).collect::<Vec<_>>()).await;
            app.cargar().await;
            app.lista_nueva();
            app.pintar();
            app.ocupado.set(false);
            let texto = app.datos.borrow().t(despues).to_string();
            match fin {
                Ok(()) => app.decir(&texto, false, &[]),
                Err(motivo) => app.decir(motivo.split("\n\n").next().unwrap_or_default(), true, &[]),
            }
        }));
    }

    /// La ventana del sistema para escoger un PNG o una carpeta.
    fn elegir_archivo(self: &Rc<Self>, carpeta: bool, hace: impl Fn(&Rc<App>, String) + 'static) {
        let dialogo = gtk::FileDialog::new();
        if !carpeta {
            let solo_png = gtk::FileFilter::new();
            solo_png.add_mime_type("image/png");
            dialogo.set_default_filter(Some(&solo_png));
        }
        glib::spawn_future_local(glib::clone!(#[strong(rename_to = app)] self, async move {
            let elegido: Result<gio::File, glib::Error> =
                if carpeta { dialogo.select_folder_future(Some(&app.ventana)).await } else { dialogo.open_future(Some(&app.ventana)).await };
            // Cancelar también llega como error: no hay nada que decir
            if let Some(ruta) = elegido.ok().and_then(|f| f.path()) {
                hace(&app, ruta.to_string_lossy().into_owned());
            }
        }));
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
            app.pendientes.take();
            app.trabajando();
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
        self.avisado.set(false);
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

    fn trabajando(&self) {
        let texto = self.datos.borrow().t("trabajando").to_string();
        let espera = gtk::Spinner::new();
        espera.start();
        self.decir(&texto, false, &[espera.upcast()]);
    }

    fn descansar(&self) {
        let texto = self.datos.borrow().t("listo").to_string();
        self.decir(&texto, false, &[]);
    }

    fn hecho(self: &Rc<Self>, cambios: Vec<Cambio>) {
        let texto = self.datos.borrow().t("aplicado").replace("{lista}", &titulos(&cambios));
        self.ultimo.replace(cambios);
        self.decir(&texto, false, &[self.boton("deshacer", App::deshacer)]);
    }

    fn fallo(self: &Rc<Self>, motivo: String) {
        let texto = self.datos.borrow().t("fallo").to_string();
        self.decir(&texto, true, &[self.boton("motivo", move |app| app.decir(&motivo, true, &[]))]);
    }

    /// Con un tamaño que no se ve bien quizá no se pueda ni pulsar: si nadie contesta, vuelve solo.
    fn preguntar_tamano(self: &Rc<Self>, escala: Cambio, todos: Vec<Cambio>) {
        let frase = self.datos.borrow().t("se_ve").to_string();
        let vuelve = move |app: &Rc<App>| app.volver(vec![escala.clone()]);
        let volver = self.boton("volver", vuelve.clone());
        let dejar = self.boton("dejar", move |app| app.hecho(todos.clone()));
        self.decir(&frase.replace("{n}", "15"), false, &[dejar, volver.clone()]);
        volver.grab_focus();
        let (app, turno, faltan) = (self.clone(), self.turno.get(), Cell::new(15));
        glib::timeout_add_seconds_local(1, move || {
            if app.turno.get() != turno {
                return glib::ControlFlow::Break;
            }
            faltan.set(faltan.get() - 1);
            if faltan.get() == 0 {
                vuelve(&app);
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
                gdk::Key::s | gdk::Key::Return if mas.contains(gdk::ModifierType::CONTROL_MASK) => app.aplicar(true),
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

fn titulos(cambios: &[Cambio]) -> String {
    cambios.iter().map(|c| c.titulo.as_str()).collect::<Vec<_>>().join(", ")
}

/// El botón que más se usa de los que hay al lado.
fn principal(b: gtk::Widget) -> gtk::Widget {
    b.add_css_class("principal");
    b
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
