// La imagen fija del arranque: lo que se ve entre GRUB y Linux, en el sitio del logo de Arch.
// Es el logo en reposo, sin la barra: quieta y vacía parecería un arranque colgado. Todo cae en el mismo sitio que en la
// animación, para que al empezar a moverse no salte nada. Uso: node imagen.js   (escribe imagen.bmp)
//
// Va en BMP porque es lo único que sabe leer el pequeño programa de systemd que la enseña (systemd-stub). Con 16 colores
// por paleta, cada píxel ocupa medio byte: 1 MB en vez de los 8 que ocuparía a todo color.
"use strict";
const fs = require("fs"), path = require("path"), { P, pantalla } = require("./logo.js");

function bmp(b) {
  const fila = Math.ceil(b.w / 8) * 4, paleta = [], cabeza = Buffer.alloc(14 + 40 + 16 * 4), datos = Buffer.alloc(fila * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const c = b.px[y * b.w + x];
    let k = paleta.indexOf(c);
    if (k < 0 && (k = paleta.push(c) - 1) > 15) throw new Error("La imagen tiene más de 16 colores");
    datos[(b.h - 1 - y) * fila + (x >> 1)] |= x % 2 ? k : k << 4; // de abajo arriba, y dos píxeles por byte
  }
  cabeza.write("BM", 0); cabeza.writeUInt32LE(cabeza.length + datos.length, 2); cabeza.writeUInt32LE(cabeza.length, 10); // archivo
  [40, b.w, b.h].forEach((v, i) => cabeza.writeUInt32LE(v, 14 + i * 4));                                                 // medidas
  cabeza.writeUInt16LE(1, 26); cabeza.writeUInt16LE(4, 28); cabeza.writeUInt32LE(datos.length, 34); cabeza.writeUInt32LE(16, 46);
  paleta.forEach((c, i) => { const [r, g, a] = P.unpack(c); cabeza.set([a, g, r, 0], 54 + i * 4); });                       // azul, verde, rojo
  return Buffer.concat([cabeza, datos]);
}

const m = JSON.parse(fs.readFileSync(path.join(__dirname, "montaje.json"), "utf8"));
m.fijas = m.fijas.filter((f) => f.pieza !== "barra-carril.png");
fs.writeFileSync(path.join(__dirname, "imagen.bmp"), bmp(pantalla(m, 0, 0)));
