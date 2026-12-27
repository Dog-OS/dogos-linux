// Dibuja a Toby con letras para el saludo de la terminal (orden "dogos").
// Uso: node theme/terminal/saludo.js · necesita codixel; el resultado ya está en el repo.
// Cada letra es "▀": el color de la letra pinta el píxel de arriba y el del fondo, el de abajo.
const fs = require("fs"), path = require("path");
const P = require(process.env.CODIXEL || process.env.HOME + "/.claude/skills/codixel/core/pixel.js");
const perro = require("../estaciones/perro.js");
const DESTINO = path.join(__dirname, "../../home/fastfetch/.config/fastfetch");
const POSTURA = { primavera: "rosca", verano: "estirado", otono: "abrigado", invierno: "asomado" }; // la del paisaje

for (const [estacion, postura] of Object.entries(POSTURA)) {
  const b = P.trim(P.selout(perro(postura), P.rgb(123, 124, 120), P.rgb(78, 80, 81)), 0); // contorno: que no se pierda en lo oscuro
  const color = (x, y) => { const c = y < b.h ? b.get(x, y) : 0; return c >>> 24 ? P.unpack(c).join(";") : null; };
  const filas = [];
  for (let y = 0; y < b.h; y += 2) {
    let fila = "";
    for (let x = 0; x < b.w; x++) {
      const a = color(x, y), d = color(x, y + 1);
      fila += !a && !d ? " " : !a ? `\x1b[38;2;${d}m▄\x1b[0m` : `\x1b[38;2;${a}${d ? ";48;2;" + d : ""}m▀\x1b[0m`;
    }
    filas.push(fila);
  }
  fs.writeFileSync(path.join(DESTINO, `toby-${estacion}.txt`), filas.join("\n") + "\n");
}
