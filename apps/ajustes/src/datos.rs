//! Lo que se puede ajustar. Llega en JSON de `dogos-ajustes app`; aquí solo se dice qué forma tiene.

use serde::Deserialize;
use std::collections::HashMap;

#[derive(Deserialize, Default)]
pub struct Datos {
    pub textos: HashMap<String, String>,
    pub apartados: Vec<Apartado>,
    pub ajustes: HashMap<String, Ajuste>,
    pub valores: HashMap<String, String>,
    pub atajos: Vec<(String, Vec<Atajo>)>,
    pub acerca: Vec<(String, String)>,
    /// La carpeta de los paisajes.
    pub paisaje: String,
    /// El momento de ahora, con el nombre de su paisaje: "dia", "noche_creciente"...
    pub ahora: String,
    /// La noche con la luna de hoy.
    pub luna: String,
    pub homenaje: Vec<String>,
    /// De cada icono de la barra: su clave, su título y los que ha añadido la persona.
    pub piezas: Vec<(String, String, Vec<String>)>,
}

/// Las teclas y lo que hacen.
pub type Atajo = (Vec<String>, String);

#[derive(Deserialize)]
pub struct Apartado {
    pub tema: String,
    pub titulo: String,
    pub icono: String,
    pub busca: String,
    pub bloques: Vec<Bloque>,
}

/// Un trozo de página. Cada uno trae solo una de estas cosas; `default` deja vacías las demás.
#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Bloque {
    pub titulo: String,
    pub filas: Vec<Fila>,
    pub muestras: Option<Ajuste>,
    pub orden: Option<Orden>,
    pub vista: Option<String>,
    pub datos: Option<Nota>,
}

/// Una fila es un ajuste o una acción: lo dice su campo "clase".
#[derive(Deserialize)]
#[serde(tag = "clase", rename_all = "lowercase")]
pub enum Fila {
    Ajuste(Ajuste),
    Accion(Accion),
}

#[derive(Deserialize, Clone)]
pub struct Ajuste {
    pub clave: String,
    pub titulo: String,
    pub valor: String,
    #[serde(default)]
    pub ayuda: String,
    #[serde(default)]
    pub tipo: String,
    #[serde(default)]
    pub texto: String,
    pub rango: Option<(f64, f64, f64)>,
    pub elegir: Option<serde_json::Value>,
    pub opciones: Vec<Opcion>,
}

impl Ajuste {
    /// El nombre de un valor: "92" es "92 %".
    pub fn nombre(&self, valor: &str) -> String {
        self.opciones.iter().find(|o| o.valor == valor).map_or(valor.to_string(), |o| o.titulo.clone())
    }
}

#[derive(Deserialize, Clone)]
pub struct Opcion {
    pub valor: String,
    pub titulo: String,
    pub muestra: Option<String>,
    #[serde(default)]
    pub orden: String,
}

#[derive(Deserialize, Clone)]
pub struct Accion {
    pub clave: String,
    pub titulo: String,
    pub ayuda: String,
    pub icono: String,
    pub teclas: Vec<String>,
    pub boton: String,
    pub confirmar: bool,
    pub carpeta: String,
}

#[derive(Deserialize)]
pub struct Orden {
    pub ayuda: String,
    pub opciones: Vec<Opcion>,
}

#[derive(Deserialize)]
pub struct Nota {
    pub titulo: String,
    pub ayuda: String,
}

impl Datos {
    /// Un texto de la ventana, en el idioma elegido.
    pub fn t<'a>(&'a self, clave: &'a str) -> &'a str {
        self.textos.get(clave).map_or(clave, String::as_str)
    }

    pub fn valor(&self, clave: &str) -> &str {
        self.valores.get(clave).map_or("", String::as_str)
    }

    pub fn ajuste(&self, clave: &str) -> Option<&Ajuste> {
        self.ajustes.get(clave).or_else(|| {
            self.apartados.iter().flat_map(|a| &a.bloques).find_map(|b| {
                let en_filas = b.filas.iter().find_map(|f| match f {
                    Fila::Ajuste(a) if a.clave == clave => Some(a),
                    _ => None,
                });
                en_filas.or(b.muestras.as_ref().filter(|a| a.clave == clave))
            })
        })
    }
}

/// Minúsculas y sin tildes, para que «raton» encuentre «Ratón».
pub fn sencillo(texto: &str) -> String {
    let sin_tilde = |c| match c {
        'á' | 'à' => 'a',
        'é' | 'è' => 'e',
        'í' | 'ì' => 'i',
        'ó' | 'ò' => 'o',
        'ú' | 'ù' | 'ü' => 'u',
        _ => c,
    };
    texto.to_lowercase().chars().map(sin_tilde).collect()
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn busca_sin_tildes() {
        assert_eq!(sencillo("Ratón È Ñandú"), "raton e ñandu");
    }

    #[test]
    fn una_fila_es_ajuste_o_accion() {
        let fila = r#"{"clase":"accion","clave":"x","titulo":"X","ayuda":"","icono":"","teclas":[],"boton":"","confirmar":false,"carpeta":"videos"}"#;
        assert!(matches!(serde_json::from_str(fila), Ok(Fila::Accion(a)) if a.carpeta == "videos"));
        assert!(serde_json::from_str::<Fila>(r#"{"clase":"otra"}"#).is_err());
    }
}
