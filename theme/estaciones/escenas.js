// Las cuatro estaciones de DogOs, dibujadas con el núcleo de codixel (mankidev, MIT).
// Uso: node escenas.js CARPETA [estacion-momento[-perro] ...]     p. ej. invierno-noche verano-dia-perro
// Solo hace falta para volver a dibujar: el escritorio usa los PNG ya hechos.
const { P } = require("./comun");
const fs = require("fs"), path = require("path");
const ESCALA = 5; // 384x216 x5 = 1920x1080
const TODAS = ["primavera", "verano", "otono", "invierno"].flatMap((e) => ["dia", "noche"].flatMap((m) => [`${e}-${m}`, `${e}-${m}-perro`]));

const [carpeta, ...pedidas] = process.argv.slice(2);
if (!carpeta || pedidas.some((p) => !TODAS.includes(p))) { console.error("Uso: node escenas.js CARPETA [" + TODAS.join(" ") + "]"); process.exit(1); }
fs.mkdirSync(carpeta, { recursive: true });
for (const p of pedidas.length ? pedidas : TODAS) {
  const [e, m, perro] = p.split("-");
  P.save(require("./" + e)(m === "noche", !!perro).scaled(ESCALA), path.join(carpeta, p + ".png"));
}
