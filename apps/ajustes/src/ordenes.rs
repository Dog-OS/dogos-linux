//! Hablar con las órdenes de DogOS. La app no cambia nada por su cuenta: llama a `dogos-ajustes`.

use crate::datos::Datos;
use gtk::gio::{Subprocess, SubprocessFlags, SubprocessLauncher};
use gtk::glib;
use std::ffi::OsStr;

/// Lee todo. Es una función `async`: mientras Python contesta, la ventana sigue viva.
pub async fn leer() -> Result<Datos, String> {
    let orden = ["dogos-ajustes", "app"].map(OsStr::new);
    let proceso = Subprocess::newv(&orden, SubprocessFlags::STDOUT_PIPE | SubprocessFlags::STDERR_PIPE).map_err(|e| e.to_string())?;
    let (salida, errores) = proceso.communicate_utf8_future(None).await.map_err(|e| e.to_string())?;
    // `?` devuelve el error a quien llamó; con él sobran los `if` de comprobar cada paso
    serde_json::from_str(&salida.unwrap_or_default()).map_err(|e| format!("{e}\n{}", errores.unwrap_or_default()))
}

/// Ejecuta `dogos-ajustes ...` y espera a que acabe. Si falla, devuelve lo que dijo.
pub async fn ejecutar(partes: &[&str]) -> Result<(), String> {
    // Los errores van a un archivo y no a una tubería: hay órdenes que dejan programas en marcha, y la tubería no se cerraría nunca
    let nota = glib::user_runtime_dir().join("dogos-ajustes-error");
    let lanzador = SubprocessLauncher::new(SubprocessFlags::STDOUT_SILENCE);
    lanzador.set_stderr_file_path(Some(&nota));
    let _ = std::fs::remove_file(&nota);
    let orden: Vec<&OsStr> = std::iter::once("dogos-ajustes").chain(partes.iter().copied()).map(OsStr::new).collect();
    let proceso = lanzador.spawn(&orden).map_err(|e| e.to_string())?;
    let fin = proceso.wait_check_future().await;
    fin.map_err(|e| {
        // Primero, lo que dijo la orden; detrás de una línea en blanco, el detalle
        let dicho = std::fs::read_to_string(&nota).unwrap_or_default();
        format!("{}\n\ndogos-ajustes {}\n{e}", dicho.trim(), partes.join(" "))
    })
}
