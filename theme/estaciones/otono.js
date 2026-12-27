// Otoño: un claro de la Selva Negra (Alemania) con prado, lago y bosque mixto.
// Con perro: descansa abrigado con un jersey de lana sobre las hojas.
const { P, W, H, LUZ, hex, nocturno, cielos, cordillera, loma, monte, terreno, astro, estrellas, cumulo, sombra, resplandor } = require("./comun");
const o = require("./objetos");

module.exports = function otono(n, conPerro) {
  const t1 = (v) => (n ? nocturno(v, 1.14, 0.46) : v), b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.1, 0.4)) : l), agua = 142;
  const cielo = n ? hex("#5d5470 #4b4767 #393b5b #2a2f4d #1f2440 #171a30") : hex("#f8e3bd #f0dfc6 #dcdccd #c2d1d1 #a6c4d0 #8fb5c9");
  cielos(b, cielo, 116); if (n) estrellas(b, 31, 130, 76);
  const nube = n ? hex("#3a3a56 #474761 #585871 #6f6f86") : hex("#cdbfb4 #e0d4c6 #f0e7d8 #fcf6e9");
  [[286, 46, 70, 12], [92, 62, 46, 4]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], r = P.rng(14), corteza = c(hex("#2c2224 #46342f #63493d #836451")), abeto = c(hex("#1b302c #284539 #3a5c47 #527557 #75956a"));
  // Lomas de abetos, una tras otra: cada una más clara y azul que la anterior
  const azul = c(hex("#26424a #355760 #486d72 #5f8583"));
  [[cordillera(104, 40, 150, 44), 0.66, 6, 3.2, 4], [loma(103, 15, 92, 8), 0.46, 9, 3.4, 5], [loma(117, 11, 74, 21), 0.26, 13, 4.2, 6]].forEach(([l, haze, h, paso, s], i) => {
    for (let q = 0; q < 3; q++) for (let x = -4 + q * 1.3; x < W + 4; x += paso * (0.6 + r() * 0.7)) { const y = l(x) + q * h * 0.5, a = h * (0.75 + r() * 0.5); P.conifer(b, { x: Math.round(x), base: Math.round(y) + 4, h: a, rx: a * 0.3, cols: azul, bark: corteza, haze: haze - q * 0.05, hazeCol: aire, seed: Math.round(x * 5 + q * 50 + i * 900), bare: 0, light: LUZ, gain: 1.15 }); }
    terreno(b, (x) => l(x) + h * 1.1, azul.map((v) => P.mix(v, aire, haze - 0.12)), { s: 20 + i, sx: 0.1, sy: 0.16, relieve: 3 });
    for (let y = 60; y < agua; y++) for (let x = 0; x < W; x++) { const d = y - l(x) - h, v = P.fbm(x * 0.018, y * 0.07 + i * 7, 3, 60 + i); if (d > 0 && v > 0.42) P.blend(b, x, y, aire, P.clamp(d / 14) * [0, 0.12, 0.24, 0.36][P.band(P.clamp((v - 0.42) * 3), 4, x, y, 0.4)]); } // niebla en los valles
  });
  // Bosque mixto alrededor del claro: hayas, arces, alerces, abedules y abetos
  const HOJA = { haya: "#6b3322 #96492a #c06a34 #dd8c44 #efb163 #f9d592", arce: "#5a2229 #862f33 #b04439 #cf6446 #e48a62 #f3b48e", alerce: "#6d4a20 #96692a #bf8d36 #dbae4b #eccb74 #f7e6a8", tilo: "#454d2b #636c35 #868a43 #aaa656 #cabf73 #e3d9a0" };
  const cols = Object.fromEntries(Object.entries(HOJA).map(([k, v]) => [k, c(hex(v))])), blanca = c(hex("#6d6660 #a8a198 #d6d0c4 #f3efe6"));
  const arbol = (tipo, x, base, h, haze = 0, s = 1, extra = {}) => {
    const q = { x: Math.round(x), base: Math.round(base), haze, hazeCol: aire, seed: s, light: LUZ, gain: 1.2, bark: corteza };
    if (tipo === "abeto") return P.conifer(b, { ...q, h, rx: h * 0.235, cols: abeto, bare: Math.max(1, h * 0.05), cell: h > 70 ? 2.2 : 1.7, width: Math.max(1, h * 0.02), ...extra });
    if (tipo === "alerce") return P.conifer(b, { ...q, h, rx: h * 0.24, cols: cols.alerce, bare: Math.max(1, h * 0.07), edge: 0.5, ...extra });
    const abedul = tipo === "abedul";
    P.branchTree(b, { ...q, trunk: h * (abedul ? 0.42 : 0.33), width: Math.max(1, h * (abedul ? 0.03 : 0.05)), depth: h > 34 ? 4 : 3, spread: abedul ? 0.34 : 0.54, up: abedul ? 0.4 : 0.18, clumpR: [h * 0.085, h * 0.16], cols: abedul ? cols.alerce : cols[tipo], bark: abedul ? blanca : corteza, cell: h > 34 ? 1.9 : 1.6, ...extra });
    if (abedul) for (let j = 2; j < h * 0.6; j += 3) b.pset(q.x + (P.hash(j, s) < 0.5 ? 0 : -1), q.base - j, corteza[0]);
  };
  const alto = (x) => 26 + 26 * P.clamp(Math.abs(x - 176) / 176) ** 1.2, orden = ["abeto", "haya", "abeto", "alerce", "arce", "abeto", "abedul", "tilo", "haya", "abeto", "arce", "alerce"];
  const ribera = loma(135, 3, 60, 8);
  terreno(b, ribera, c(hex("#5a5a30 #7c7638 #a09547 #c1b260 #dccf8a")), { s: 90, relieve: 4 });
  for (let fila = 0; fila < 2; fila++) { let k = fila * 5; for (let x = -6; x < W + 8; x += (fila ? 10 : 8) * (0.7 + r() * 0.7)) { const tipo = orden[k++ % 12]; arbol(tipo, x, ribera(x) + fila * 3 + 1, alto(x) * (tipo === "abeto" ? 1.28 : 0.84) * (0.8 + r() * 0.35) * (fila ? 0.82 : 1), fila ? 0.05 : 0.2, Math.round(x * 3 + fila * 777 + 40)); } }
  for (let x = 0; x < W; x++) b.rect(x, agua - 2 - (P.fbm(x * 0.12, 5, 2, 3) > 0.5), x + 1, agua, corteza[P.fbm(x * 0.2, 1, 2, 6) > 0.5 ? 1 : 0]);
  // Lago: refleja el bosque; el sol se pinta después para que no se duplique
  P.reflect(b, { y0: agua, y1: H, t: 0, T: 60, cols: c(hex("#a8a896 #7f8d90 #586b78")), keep: 0.76, falloff: 0.005, squash: 1.5 });
  astro(b, 176, 44, 10, n ? [246, 234, 212] : [255, 246, 218], n ? [150, 136, 168] : [255, 240, 204], n);
  for (let y = agua + 1; y < H; y++) for (let x = 0; x < W; x++) { const d = y - agua, v = P.fbm(x * 0.035, d * 0.85, 2, 77) - 0.5 + Math.exp(-(((x - 176) / (5 + d * 0.13)) ** 2)) * 0.22; if (v > 0.23) P.blend(b, x, y, n ? [204, 190, 190] : [255, 243, 212], v > 0.33 ? 0.6 : 0.26); }
  for (let x = 0; x < W; x++) if (P.fbm(x * 0.03, 3, 2, 12) > 0.44) P.blend(b, x, agua + 1, aire, 0.4);
  // Prado del claro
  const suave = (v) => { const u = P.clamp(v); return u * u * (3 - 2 * u); };
  const frente = (x) => 206 - 5 * P.clamp((80 - x) / 80) - 46 * suave((x - 126) / 140) - 14 * suave((x - 290) / 80) + 4 * (P.fbm(x * 0.05, 6, 2, 4) - 0.5);
  const prado = c(hex("#3f4a29 #5d6a33 #7f8a41 #a3a553 #c5bd70 #e0d596"));
  for (let x = 0; x < W; x++) { const y = Math.round(frente(x)); for (let j = 0; j < 3; j++) b.pset(x, y - 1 + j, corteza[j === 0 ? 2 : 1]); if (y < 200) P.blend(b, x, y - 2, n ? [150, 150, 170] : [250, 240, 214], 0.35); }
  terreno(b, (x) => frente(x) + 1, prado, { s: 99, sx: 0.028, sy: 0.1, relieve: 4 });
  arbol("abedul", 318, frente(318) + 6, 62, 0.05, 23); arbol("arce", 240, frente(240) + 3, 26, 0.06, 51); arbol("tilo", 334, frente(334) + 2, 17, 0.08, 77, { depth: 2 });
  P.grass(b, { x0: 0, x1: W, count: 1100, ground: (x) => frente(x) + 3 + P.hash(Math.round(x * 7), 5) ** 0.8 * 58, hmin: 2, hmax: 6, cols: prado.slice(1), seed: 15 });
  P.grass(b, { x0: 96, x1: 236, count: 60, ground: (x) => frente(x) + 2, hmin: 7, hmax: 15, cols: c(hex("#4b4226 #7a6a36 #a8934f #d0bb79")), seed: 25, density: (x) => (P.fbm(x * 0.06, 2, 2, 9) - 0.42) * 6 }); // juncos
  // Primer plano: abeto a la izquierda, haya vieja a la derecha
  sombra(b, 36, 212, 44, 6, prado[0], 0.5); arbol("abeto", 14, 216, 172, 0, 61, { rx: 40, gain: 1.12, edge: 0.94, cell: 2.7 }); arbol("abeto", 54, 213, 84, 0, 67, { rx: 23, gain: 1.15, edge: 0.94, cell: 2.4 });
  const caidas = [cols.haya, cols.arce, cols.alerce];
  const hojas = (k, x0, x1, y0, y1) => { for (let i = 0; i < k; i++) { const x = Math.round(x0 + r() * (x1 - x0)), y = Math.round(y0 + r() * (y1 - y0)), p = caidas[(r() * 3) | 0]; if (y < frente(x) + 3) continue; b.pset(x, y, p[4]); b.pset(x + 1, y, p[3]); if (r() < 0.4) b.pset(x, y + 1, p[2]); } };
  hojas(240, 250, W, 160, H); hojas(70, 90, 260, 180, H);
  sombra(b, 376, 199, 50, 9, prado[0], 0.5);
  P.branchTree(b, { x: 364, base: 199, trunk: 50, width: 7, depth: 5, spread: 0.6, up: 0.14, decay: 0.72, lean: -0.08, clumpR: [8, 13], tipClumps: 4, cols: cols.haya, bark: corteza, seed: 11, light: LUZ, cell: 2.6, gain: 1.2 });
  { const s = c(hex("#8f2420 #c93a2e #ea6a50 #fff3e2 #cbbfa9")); [[344, 209, 4], [351, 212, 3], [338, 212, 2]].forEach(([x, y, w]) => { for (let j = 0; j < w; j++) for (let i = 0; i < 2; i++) b.pset(x + i, y - j, s[3 + i]); for (let j = 0; j < w; j++) { const q = Math.round(w * Math.sqrt(1 - (j / w) ** 2)); for (let i = -q; i <= q + 1; i++) b.pset(x + i, y - w - j, s[i < -q * 0.2 && j ? 2 : i > q * 0.5 ? 0 : 1]); } b.pset(x - 1, y - w - 1, s[3]); if (w > 2) { b.pset(x + 2, y - w - 1, s[3]); b.pset(x, y - w * 2 + 1, s[3]); } }); } // setas
  if (conPerro) {
    o.tela(b, [[256, 170], [337, 167], [352, 211], [240, 213]], o.escoces, t1, { fleco: o.uno("#d9a441"), s: 8 });
    o.apoyo(b, "abrigado", 263, 149, n ? [14, 16, 30] : [58, 44, 30], 0.7); o.perro(b, "abrigado", 263, 149, t1); hojas(9, 246, 268, 176, 208); hojas(9, 326, 346, 172, 208);
    if (n) { resplandor(b, 232, 204, 62); o.farolillo(b, 232, 210, true, t1); }
  }
  for (let i = 0; i < 30; i++) { const u = r(), x = Math.round(330 - u * 230), y = Math.round(92 + u * 66 + (r() - 0.5) * 50), p = caidas[(r() * 3) | 0]; b.pset(x, y, p[4]); b.pset(x + 1, y + (r() < 0.5 ? 0 : 1), p[3]); }
  return b;
};
