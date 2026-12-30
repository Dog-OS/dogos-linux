// Fondos del menú de arranque en primavera, otoño e invierno: el paisaje del escritorio, el letrero de la estación
// y Charlotte y Toby sentados. El de verano tiene su propio paisaje, en verano.js.
const T = "../../../theme/estaciones/", { P, hex, nocturno } = require(T + "comun");
const perros = require("../perros"), letreros = require("../letreros");

// En celdas: el letrero, por su izquierda y su pie. Las sombras del suelo, de día y de noche
const SITIO = {
  invierno: { letrero: [155, 186], sombra: ["#8397bd", "#22355c"] },
  primavera: { letrero: [155, 186], sombra: ["#2f5230", "#0f1c22"] },
  otono: { letrero: [155, 205], sombra: ["#4a4a2a", "#14161e"] },
};
const PERROS = [["charlotte", 266, 156], ["toby", 311, 157]]; // las manos, en las filas 207 y 208
const lleno = (b, x, y) => b.get(x, y) >>> 24 > 0;

module.exports = (estacion) => ({ noche = false } = {}) => {
  const { letrero, sombra } = SITIO[estacion], b = require(T + estacion)(noche, { despejado: true }), col = hex(sombra[+noche])[0];
  letreros[estacion](b, ...letrero, noche);
  for (const [quien, x0, y0] of PERROS) {
    const p = perros[quien](), suelo = p.h - 11;
    // Sombra: el borde bajo del perro, corrido hacia la derecha en tres pasos cada vez más suaves
    for (const [i, j, a] of [[2, 1, 0.6], [3, 1, 0.4], [5, 2, 0.3]]) for (let y = suelo; y < p.h; y++) for (let x = 0; x < p.w; x++)
      if (lleno(p, x, y) && !lleno(p, x + i, y + j)) P.blend(b, x0 + x + i, y0 + y + j, col, a);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (lleno(p, x, y)) { const c = p.get(x, y); b.pset(x0 + x, y0 + y, noche ? P.col(nocturno(P.unpack(c).slice(0, 3), 1.14, 0.5)) : c); }
  }
  return b;
};
