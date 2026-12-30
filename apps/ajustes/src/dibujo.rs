//! Pixel art nítido, y una columna que no se ensancha de más. Son dos piezas de GTK hechas a medida.

use gtk::prelude::*;
use gtk::subclass::prelude::*;
use gtk::{gdk, glib, graphene, gsk};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

thread_local! {
    /// Los paisajes ya leídos. Los iconos no se guardan: cambian de color con la estación.
    static LEIDOS: RefCell<HashMap<PathBuf, gdk::Texture>> = RefCell::default();
}

/// Un dibujo de la barra, por su nombre.
pub fn icono(nombre: &str, celda: f64) -> Pixeles {
    let ruta = glib::home_dir().join(format!(".local/state/dogos/barra/{nombre}.svg"));
    Pixeles::nuevo(de_svg(&ruta), celda, false)
}

/// Un paisaje que llena su hueco. `foco` es el punto que tiene que verse, de 0 a 1.
pub fn paisaje(ruta: &str, celda: f64, foco: (f64, f64)) -> Pixeles {
    let pieza = Pixeles::nuevo(de_png(Path::new(ruta)), celda, true);
    pieza.imp().foco.set(foco);
    pieza
}

/// Una muestra, sea icono o paisaje.
pub fn muestra(ruta: &str, foco: (f64, f64)) -> Pixeles {
    if ruta.ends_with(".svg") { Pixeles::nuevo(de_svg(Path::new(ruta)), 3.2, false) } else { paisaje(ruta, 0.8, foco) }
}

fn de_png(ruta: &Path) -> Option<gdk::Texture> {
    if let Some(ya) = LEIDOS.with_borrow(|l| l.get(ruta).cloned()) {
        return Some(ya);
    }
    let grande = gdk::Texture::from_filename(ruta).ok()?;
    // Los fondos de GRUB ya vienen ampliados cinco veces: se guarda un punto de cada cinco
    let veces = if grande.width() >= 1920 { 5 } else { 1 };
    let nuestra = if veces == 1 { grande } else { reducida(&grande, veces) };
    LEIDOS.with_borrow_mut(|l| l.insert(ruta.to_path_buf(), nuestra.clone()));
    Some(nuestra)
}

fn reducida(grande: &gdk::Texture, veces: usize) -> gdk::Texture {
    let (ancho, alto) = (grande.width() as usize, grande.height() as usize);
    let mut puntos = vec![0; ancho * alto * 4];
    grande.download(&mut puntos, ancho * 4);
    let (w, h) = (ancho / veces, alto / veces);
    let mut pocos = Vec::with_capacity(w * h * 4);
    for y in 0..h {
        for x in 0..w {
            let i = (y * veces * ancho + x * veces) * 4;
            pocos.extend_from_slice(&puntos[i..i + 4]);
        }
    }
    textura(w, h, pocos, gdk::MemoryFormat::B8g8r8a8Premultiplied)
}

fn textura(ancho: usize, alto: usize, puntos: Vec<u8>, formato: gdk::MemoryFormat) -> gdk::Texture {
    gdk::MemoryTexture::new(ancho as i32, alto as i32, formato, &glib::Bytes::from_owned(puntos), ancho * 4).upcast()
}

/// Los SVG de DogOS son rectángulos de 3,2 píxeles por celda, `M19 0h23v3h-23z`. Se vuelven a pasar a celdas.
fn de_svg(ruta: &Path) -> Option<gdk::Texture> {
    let texto = std::fs::read_to_string(ruta).ok()?;
    let celda = |n: f64| ((n / 1.6).round() / 2.0) as usize;
    let medida = |cual: &str| texto.split(&format!("{cual}=\"")).nth(1)?.split('"').next()?.parse().ok().map(celda);
    let (ancho, alto) = (medida("width")?, medida("height")?);
    let mut puntos = vec![0; ancho * alto * 4];
    for camino in texto.split("<path fill=\"#").skip(1) {
        let color = u32::from_str_radix(camino.get(..6)?, 16).ok()?;
        let trazos = camino.split(" d=\"").nth(1)?.split('"').next()?;
        for trazo in trazos.split('M').skip(1) {
            let n: Vec<f64> = trazo.split([' ', 'h', 'v', 'z']).filter_map(|p| p.parse().ok()).collect();
            let &[x, y, w, h, ..] = n.as_slice() else { continue };
            for fila in celda(y)..celda(y + h).min(alto) {
                for columna in celda(x)..celda(x + w).min(ancho) {
                    let i = (fila * ancho + columna) * 4;
                    let [_, r, g, b] = color.to_be_bytes();
                    puntos[i..i + 4].copy_from_slice(&[r, g, b, 255]);
                }
            }
        }
    }
    Some(textura(ancho, alto, puntos, gdk::MemoryFormat::R8g8b8a8))
}

mod dentro {
    use super::*;

    #[derive(Default)]
    pub struct Pixeles {
        pub textura: RefCell<Option<gdk::Texture>>,
        pub celda: Cell<f64>,
        pub llena: Cell<bool>,
        pub foco: Cell<(f64, f64)>,
    }

    #[glib::object_subclass]
    impl ObjectSubclass for Pixeles {
        const NAME: &'static str = "DogosPixeles";
        type Type = super::Pixeles;
        type ParentType = gtk::Widget;
    }

    impl ObjectImpl for Pixeles {}

    impl Pixeles {
        /// Lo que ocupa el dibujo. Cada celda son píxeles enteros de la pantalla: así ninguna sale borrosa ni más ancha que otra.
        fn medida(&self) -> (f64, f64) {
            let escala = self.obj().native().and_then(|n| n.surface()).map_or(1.25, |s| s.scale());
            let celda = (self.celda.get() * escala).round().max(1.0) / escala;
            self.textura.borrow().as_ref().map_or((0.0, 0.0), |t| (t.width() as f64 * celda, t.height() as f64 * celda))
        }
    }

    impl WidgetImpl for Pixeles {
        fn measure(&self, lado: gtk::Orientation, _: i32) -> (i32, i32, i32, i32) {
            let (ancho, alto) = self.medida();
            let n = if lado == gtk::Orientation::Horizontal { ancho } else { alto };
            let n = if self.llena.get() { 0 } else { n.ceil() as i32 };
            (n, n, -1, -1)
        }

        fn snapshot(&self, hoja: &gtk::Snapshot) {
            let Some(textura) = &*self.textura.borrow() else { return };
            let (ancho, alto) = (self.obj().width() as f64, self.obj().height() as f64);
            let ((w, h), (fx, fy)) = (self.medida(), self.foco.get());
            // El foco, al centro, sin dejar huecos en los bordes
            let lugar = |hueco: f64, dibujo: f64, f: f64| if dibujo <= hueco { (hueco - dibujo) / 2.0 } else { (hueco / 2.0 - dibujo * f).clamp(hueco - dibujo, 0.0) };
            let sitio = graphene::Rect::new(lugar(ancho, w, fx) as f32, lugar(alto, h, fy) as f32, w as f32, h as f32);
            hoja.push_clip(&graphene::Rect::new(0.0, 0.0, ancho as f32, alto as f32));
            hoja.append_scaled_texture(textura, gsk::ScalingFilter::Nearest, &sitio);
            hoja.pop();
        }
    }

    #[derive(Default)]
    pub struct Columna;

    #[glib::object_subclass]
    impl ObjectSubclass for Columna {
        const NAME: &'static str = "DogosColumna";
        type Type = super::Columna;
        type ParentType = gtk::Widget;
    }

    impl ObjectImpl for Columna {
        fn dispose(&self) {
            while let Some(hija) = self.obj().first_child() {
                hija.unparent();
            }
        }
    }

    impl WidgetImpl for Columna {
        fn request_mode(&self) -> gtk::SizeRequestMode {
            gtk::SizeRequestMode::HeightForWidth
        }

        fn measure(&self, lado: gtk::Orientation, para: i32) -> (i32, i32, i32, i32) {
            let Some(hija) = self.obj().first_child() else { return (0, 0, -1, -1) };
            let para = if lado == gtk::Orientation::Vertical && para > 0 { para.min(ANCHO) } else { para };
            let (minimo, natural, _, _) = hija.measure(lado, para);
            (minimo, natural, -1, -1)
        }

        fn size_allocate(&self, ancho: i32, alto: i32, base: i32) {
            let Some(hija) = self.obj().first_child() else { return };
            let suyo = ancho.min(ANCHO);
            let sitio = gsk::Transform::new().translate(&graphene::Point::new(((ancho - suyo) / 2) as f32, 0.0));
            hija.allocate(suyo, alto, base, Some(sitio));
        }
    }
}

/// Lo más ancho que se pone el contenido: 384 celdas de paisaje a 3 píxeles, en una pantalla a 1,25.
const ANCHO: i32 = 920;

glib::wrapper! {
    pub struct Pixeles(ObjectSubclass<dentro::Pixeles>) @extends gtk::Widget, @implements gtk::Accessible, gtk::Buildable, gtk::ConstraintTarget;
}

impl Pixeles {
    fn nuevo(textura: Option<gdk::Texture>, celda: f64, llena: bool) -> Self {
        let pieza: Self = glib::Object::new();
        pieza.imp().textura.replace(textura);
        pieza.imp().celda.set(celda);
        pieza.imp().llena.set(llena);
        pieza.set_overflow(gtk::Overflow::Hidden);
        pieza
    }
}

glib::wrapper! {
    pub struct Columna(ObjectSubclass<dentro::Columna>) @extends gtk::Widget, @implements gtk::Accessible, gtk::Buildable, gtk::ConstraintTarget;
}

impl Columna {
    pub fn con(hija: &impl IsA<gtk::Widget>) -> Self {
        let columna: Self = glib::Object::new();
        hija.set_parent(&columna);
        columna
    }
}
