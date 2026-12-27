// Las cuatro estaciones de DogOS, dibujadas con el núcleo de codixel (mankidev, MIT).
// Uso: node escenas.js CARPETA [estacion-momento[-toby|-charlotte|-dos] ...]     p. ej. invierno-noche verano-dia-toby
// Solo hace falta para volver a dibujar: el escritorio usa los PNG ya hechos.
const { P, perros } = require("./comun");
const fs = require("fs"), path = require("path");
// Salen a 384x216, su tamaño natural; el escritorio los amplía x5 sin suavizar (1920x1080)
const TODAS = ["primavera", "verano", "otono", "invierno"].flatMap((e) => ["dia", "noche"].flatMap((m) => ["", "-toby", "-charlotte", "-dos"].map((q) => `${e}-${m}${q}`)));

const [carpeta, ...pedidas] = process.argv.slice(2);
if (!carpeta || pedidas.some((p) => !TODAS.includes(p))) { console.error("Uso: node escenas.js CARPETA [" + TODAS.join(" ") + "]"); process.exit(1); }
fs.mkdirSync(carpeta, { recursive: true });
for (const p of pedidas.length ? pedidas : TODAS) {
  const [e, m, quien] = p.split("-");
  P.save(require("./" + e)(m === "noche", perros(quien)), path.join(carpeta, p + ".png"));
}
