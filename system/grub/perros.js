// Charlotte y Toby más de cerca, para el menú de arranque. Son los de theme/estaciones (charlotte.js «contenta» y perro.js «contento»):
// mismos volúmenes, paletas y luz, modelados a E veces su tamaño y reducidos con la misma celda de 8, así que caen en la misma cuadrícula.
// La cara no se estira: va puesta píxel a píxel para este tamaño. Uso: node perros.js salida.png
const { P, K, LUZ, hex, cap, ell, reducirA } = require("../../theme/estaciones/perro").taller;
const E = 1.5, M = K * E; // M: píxeles del modelo por unidad de los originales
const PELO = hex("#111215 #1d1f22 #2b2e31 #3b3e41 #4e5051 #636462 #7b7c78 #94948e #adaca5 #c4c3bb");
const MIEL = hex("#4a2a1c #6b3f26 #8a5632 #a86f42 #c08a58 #d4a470 #e6bf8c"), BLANCO = hex("#6d6668 #8f8785 #aea59f #cbc3ba #e2dbd0 #f3eee4 #fdfaf3");
const esc = (q) => (q.e ? ell(q.x * M, q.y * M, q.rx * M, q.ry * M, q.rot) : cap(q.ax * M, q.ay * M, q.bx * M, q.by * M, q.ra * M, q.rb * M));
const flecos = (l) => l.map(([x, y, dx, dy, w = 1]) => cap(x, y, x + dx, y + dy, w, 0.2));
const lleno = (b, x, y) => b.get(x, y) >>> 24 > 0, mezcla = (b, x, y, c, a) => { if (lleno(b, x, y)) b.pset(x, y, P.rgb(...P.mix(P.unpack(b.get(x, y)).slice(0, 3), c, a).map(Math.round))); };
const pon = (b, l) => l.forEach(([x, y, c]) => b.pset(x, y, P.col(typeof c === "string" ? hex(c)[0] : c)));

// Una parte del cuerpo: volumen iluminado y mechones en la dirección del pelo. `mancha(x, y)` cambia de paleta por zonas
function parte(g, formas, [lo, hi], { pal, mancha, sobre, dir = 0, largo = 2.6, pelos = 1, s = 1, claro = 0.16, oscuro = 0.17 } = {}) {
  const t = new P.Buf(g.w, g.h), n = 12; P.solid(t, formas.map(esc), Array.from({ length: n }, (_, i) => P.rgb(i * 20, 0, 0)), { k: M * 0.7, light: LUZ, ambient: 0.18, cut: 0.4 });
  const v = (x, y) => { const c = t.get(x, y); return c >>> 24 ? (c & 255) / 220 : -1; }, col = (x, y, q) => P.ramp(mancha && mancha(x / M, y / M) ? sobre : pal, P.clamp(lo + (hi - lo) * q)), r = P.rng(s);
  let area = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const q = v(x, y); if (q >= 0) { area++; g.pset(x, y, col(x, y, q)); } }
  for (let i = 0; i < (area / (K * K)) * 0.8 * pelos; i++) {
    const x = Math.round(r() * g.w), y = Math.round(r() * g.h), q = v(x, y); if (q < 0) { i -= 0.985; continue; }
    const a = dir + (r() - 0.5) * 0.6, l = largo * M * (0.6 + r() * 0.7), c = col(x, y, q + (r() < 0.52 ? claro : -oscuro) * (0.5 + r()));
    for (let k = 0; k < l; k++) { const px = Math.round(x + Math.cos(a) * k), py = Math.round(y + Math.sin(a) * k + (k / l) ** 2 * 4); if (v(px, py) < 0) break; const w = K * 0.5 * (1 - (k / l) * 0.6); for (let j = -w; j < w; j++) { const Y = Math.round(py + j * 0.8); if (v(px, Y) >= 0) g.pset(px, Y, c); } }
  }
}
// Junta capas ya reducidas: cada una deja una sombra fina en la de detrás y recibe un filo de cielo por arriba
function capas(w, h, l, pal) {
  const b = new P.Buf(w, h);
  for (const [dibuja, { filo = 0, junta = 0.45, tinta = [16, 16, 26] } = {}] of l) {
    const g = new P.Buf(w * K, h * K); dibuja(g); const c = reducirA(pal, g);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lleno(c, x, y)) for (const [i, j, a] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.7], [-1, 0, 0.5]]) if (!lleno(c, x + i, y + j)) mezcla(b, x + i, y + j, tinta, junta * a);
    if (filo) { const o = new P.Buf(w, h); o.px.set(c.px); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lleno(o, x, y)) { if (!lleno(o, x, y - 1)) mezcla(c, x, y, [176, 198, 226], filo); else if (!lleno(o, x, y - 2) || !lleno(o, x - 1, y)) mezcla(c, x, y, [176, 198, 226], filo * 0.45); } }
    b.sprite(c, 0, 0);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lleno(b, x, y) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => lleno(b, x + i, y + j))) b.pset(x, y, 0); // sin pelos sueltos en el aire
  return b;
}

// ---- Toby: mestizo de schnauzer, sal y pimienta. Cabeza clara y despeinada, orejas negras dobladas, barba larga, lomo oscuro
function toby(conCara = true) {
  const w = Math.ceil(29 * E), h = Math.ceil(21 * E), pal = PELO, CX = 12.5, d = (f) => (g) => f(g);
  const b = capas(w, h, [
    [d((g) => { // lomo y anca, detrás
      parte(g, [ell(19.6, 11.6, 7.6, 6.6), ell(15, 11.6, 7, 6.2)], [0.06, 0.6], { pal, dir: 0.45, largo: 3.2, s: 5, claro: 0.2 });
      parte(g, [ell(23.4, 14.8, 4, 4.4), cap(24, 18, 21, 18.8, 1.8, 1.5)], [0.14, 0.62], { pal, dir: 1.1, largo: 3, s: 6, claro: 0.2 });
    }), { filo: 0.42 }],
    [d((g) => { // pecho oscuro y manos claras
      parte(g, [ell(CX, 13.4, 7.6, 5.4), cap(7.4, 8, 7.2, 13, 1.8, 1.8), cap(17.6, 8, 17.8, 13, 1.8, 1.8)], [0.02, 0.4], { pal, dir: 1.5, s: 51 });
      parte(g, [cap(6.8, 14.6, 5.8, 18, 2.3, 2.1), ...flecos([[5, 15, -0.9, 2.4]])], [0.4, 1], { pal, dir: 1.6, s: 52, claro: 0.2 });
      parte(g, [cap(18.2, 14.6, 19.2, 18, 2.3, 2.1), ...flecos([[20, 15, 0.9, 2.4]])], [0.32, 0.9], { pal, dir: 1.5, s: 53, claro: 0.2 });
    }), { junta: 0.6 }],
    [d((g) => { // orejas: nacen altas, doblan hacia fuera y cuelgan
      parte(g, [cap(8, 4, 4.6, 5.6, 1.7, 2), cap(4.4, 6, 4.2, 10, 2, 1.2)], [0.02, 0.36], { pal, dir: 1.8, s: 55 });
      parte(g, [cap(17, 4, 20.4, 5.6, 1.7, 2), cap(20.6, 6, 20.8, 10, 2, 1.2)], [0, 0.3], { pal, dir: 1.3, s: 56 });
    }), { filo: 0.36, junta: 0.6 }],
    [d((g) => { // cabeza, con el flequillo de punta, y hocico con barba
      parte(g, [ell(CX, 7.2, 6, 5.4), ...flecos([[8.6, 4, -1, -0.9, 1.3], [10.4, 2.9, -0.5, -1, 1.4], [12.6, 3, 0.2, -0.9, 1.8], [14.8, 3, 0.7, -0.9, 1.4], [16.6, 4.2, 1, -0.7, 1.2], [7.4, 9, -1.4, 1.8, 1.3], [17.6, 9, 1.4, 1.8, 1.3]])], [0.24, 0.84], { pal, dir: -1.57, largo: 2.2, s: 54, claro: 0.2 });
      parte(g, [ell(CX, 11.6, 4.6, 3.4), ...flecos([[9, 12.4, -1.2, 3, 1.3], [10.6, 13.6, -0.5, 3.2, 1.3], [CX, 14, 0, 3.4, 1.4], [14.4, 13.6, 0.5, 3.2, 1.3], [16, 12.4, 1.2, 3, 1.3]])], [0.46, 1], { pal, dir: 1.57, largo: 2.4, s: 57, claro: 0.2 });
    }), { filo: 0.3, junta: 0.7 }],
  ], [...PELO]);
  if (!conCara) return b;
  const D = (l) => pon(b, l.flatMap(([x, y, c, c2]) => [[x, y, typeof c === "number" ? PELO[c] : c], [37 - x, y, typeof (c2 ?? c) === "number" ? PELO[c2 ?? c] : c2 ?? c]])); // simétrico respecto al hocico
  // Cuencas oscuras, cejas largas que caen hacia fuera y caña del hocico
  D([[12, 11, 4], [13, 9, 3], [14, 9, 2], [15, 9, 2], [16, 10, 3], [16, 11, 3], [16, 12, 4], [12, 12, 4], [13, 13, 5], [14, 13, 6], [15, 13, 5], [18, 5, 5], [18, 6, 4], [18, 7, 3], [18, 8, 3], [18, 9, 4], [17, 9, 5], [17, 10, 6], [17, 11, 6], [17, 12, 7], [18, 10, 5], [18, 11, 5], [18, 12, 5], [18, 13, "#6b6152"], [17, 13, 7], [18, 14, "#594f40"], [17, 14, "#6b6152"]]);
  D([[17, 6, 7, 6], [17, 7, 8, 7], [16, 7, 9, 8], [15, 7, 9, 8], [14, 7, 8, 7], [16, 8, 8, 7], [15, 8, 9, 8], [14, 8, 9, 9], [13, 8, 9, 8], [12, 9, 9, 8], [12, 8, 8, 7], [11, 10, 9, 8], [11, 9, 8, 7], [11, 11, 8, 7], [10, 12, 8, 7], [16, 9, 7, 6]]);
  // Ojos abiertos, castaños, con su brillo del lado de la luz
  D([[13, 10, 0], [14, 10, 0], [15, 10, 0], [13, 11, 0], [14, 11, 0], [15, 11, 0], [13, 12, 1], [14, 12, "#4a3020"], [15, 12, "#33211a"]]); pon(b, [[14, 10, "#e4eaee"], [23, 10, "#e4eaee"]]);
  // Trufa, bigotes y barba
  D([[17, 15, 1], [18, 15, 1], [16, 16, 1], [17, 16, 0], [18, 16, 0], [16, 17, 0], [17, 17, 0], [18, 17, 0], [17, 18, 0], [18, 18, 0], [18, 19, 1], [15, 16, 5], [16, 15, 5], [15, 17, 6]]); pon(b, [[17, 15, "#59616c"], [18, 15, "#59616c"], [17, 16, "#39404a"]]);
  D([[16, 18, 7, 6], [15, 18, 9, 8], [14, 19, 9, 8], [13, 20, 9, 8], [13, 21, 8, 7], [16, 19, 8, 7], [17, 19, 6, 5], [15, 19, 9, 8], [15, 20, 8, 7], [14, 20, 8, 7], [12, 22, 8, 7], [16, 20, 5, 4], [15, 21, 4, 3], [14, 22, 4, 3], [17, 20, 2], [16, 21, 1], [16, 22, 2], [16, 23, 3], [15, 22, 6, 5], [15, 23, 7, 6], [15, 24, 8, 7], [14, 23, 7, 6], [14, 24, 8, 6], [16, 24, 5, 4]]);
  D([[18, 20, "#3a1518"], [17, 21, "#c4637a"], [18, 21, "#a94f66"], [17, 22, "#cf7288", "#c4637a"], [18, 22, "#b2566d"], [17, 23, "#cf7288", "#c4637a"], [18, 23, "#b2566d"], [17, 24, "#c4637a", "#b2566d"], [18, 24, "#c4637a"], [18, 25, "#b2566d"]]);
  pon(b, [[7, 28, PELO[4]], [9, 28, PELO[4]], [7, 29, PELO[2]], [9, 29, PELO[2]], [28, 28, PELO[3]], [30, 28, PELO[3]], [28, 29, PELO[1]], [30, 29, PELO[1]]].filter(([x, y]) => lleno(b, x, y))); // dedos
  return b;
}

// ---- Charlotte: miel y blanca, con sus lazos
const dentro = (m, x, y) => m.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (P.fbm(x * 0.55, y * 0.55, 3, 7) - 0.5) * 0.9 < 1);
function charlotte(conCara = true) {
  const w = Math.ceil(37 * E), h = Math.ceil(29 * E), B = { pal: BLANCO, claro: 0.12, oscuro: 0.13 }, Ml = { pal: MIEL, claro: 0.13, oscuro: 0.15 };
  const X = 16, Y = 9.4;
  const b = capas(w, h, [
    [(g) => {
      parte(g, [cap(30, 13, 33.6, 9.6, 2.2, 1.9), ...flecos([[33, 9.4, 2.2, 2.6], [31.6, 11.4, 2.8, 2.4], [33.6, 8.6, 1.2, -2]])], [0.4, 1], { ...B, dir: 1, s: 60 });
      parte(g, [ell(23.6, 15.2, 9, 8.8)], [0.26, 0.9], { ...B, sobre: MIEL, mancha: (x, y) => dentro([[24.4, 9, 7.6, 5.6], [31, 16, 3, 4]], x, y), dir: 0.7, largo: 3.2, s: 61 });
    }, { filo: 0.2 }],
    [(g) => {
      parte(g, [ell(16, 18.6, 9, 7.9), ...flecos([[8.4, 15, -1.6, 2.6], [23.6, 15, 1.6, 2.6], [12.6, 25, -0.3, 1.6, 1.3], [15, 25.4, 0, 1.6, 1.3], [17.6, 25.2, 0.3, 1.5, 1.3]])], [0.34, 1.02], { ...B, dir: 1.57, largo: 3.6, s: 62 });
      parte(g, [ell(16, 16, 5.6, 5), ...flecos([[12.6, 18.6, -0.2, 3], [15, 19.8, 0, 3], [17.4, 19.8, 0, 3], [19.6, 18.6, 0.2, 3]])], [0.52, 1.06], { ...B, dir: 1.57, largo: 3.4, s: 65 });
    }, { junta: 0.3, tinta: [92, 78, 88] }],
    [(g) => {
      parte(g, [cap(9.8, 20.4, 8.4, 24, 2.7, 2.3), cap(8.2, 25, 8, 25.8, 2.5, 2.2)], [0.54, 1.08], { ...B, dir: 1.7, s: 63 });
      parte(g, [cap(22.2, 20.4, 23.6, 24, 2.7, 2.3), cap(23.8, 25, 24, 25.8, 2.5, 2.2)], [0.42, 1.02], { ...B, dir: 1.4, s: 64 });
    }, { junta: 0.42, tinta: [92, 78, 88] }],
    [(g) => {
      parte(g, [ell(X, Y, 6.4, 5.4), cap(X - 3.4, Y + 2.6, X + 3.4, Y + 2.6, 3.4, 3.4)], [0.42, 0.92], { ...Ml, dir: 1.57, largo: 2, s: 70 });
      parte(g, [cap(X, Y - 5, X, Y - 1, 2.1, 1.1), cap(X, Y - 1, X, Y + 3, 1.1, 2)], [0.62, 1.05], { ...B, dir: 1.57, largo: 1.6, s: 71 });
      parte(g, [ell(X, Y + 4.6, 3.4, 2.8)], [0.55, 1.05], { ...B, dir: 1.57, largo: 1.4, s: 72 });
    }, { junta: 0.6, tinta: [104, 82, 84] }],
    [(g) => { for (const d of [-1, 1]) parte(g, [cap(X + d * 4.4, Y - 4.2, X + d * 7.6, Y - 2, 1.7, 1.9), cap(X + d * 7.6, Y - 1.4, X + d * 8.2, Y + 1.8, 1.9, 1), ...flecos([[X + d * 8.6, Y - 0.6, d, 2.8], [X + d * 7.2, Y + 1, d * 0.2, 2.8]])], d < 0 ? [0.16, 0.66] : [0.08, 0.56], { ...Ml, dir: 1.57 - d * 0.2, largo: 2.2, s: 74 + d }); }, { filo: 0.14, junta: 0.4, tinta: [58, 30, 24] }],
  ], [...MIEL, ...BLANCO]);
  if (!conCara) return b;
  const D = (l) => pon(b, l.flatMap(([x, y, c, c2]) => [[x, y, c], [47 - x, y, c2 ?? c]])), [m, w0] = [MIEL, BLANCO], OJO = "#1d1412", BOCA = "#6a4038", LENGUA = "#c4637a";
  // Ojos abiertos, con ceja más oscura y párpado claro debajo
  D([[17, 13, OJO], [18, 13, OJO], [19, 13, OJO], [17, 14, OJO], [18, 14, OJO], [19, 14, OJO], [17, 15, OJO], [18, 15, "#4a2a1c"], [19, 15, "#33201a"], [16, 14, m[2]], [20, 14, m[3]], [17, 16, m[6], m[5]], [18, 16, m[6], m[5]], [19, 16, m[6], m[5]], [17, 11, m[2]], [18, 11, m[2]], [19, 11, m[3]], [16, 12, m[3]], [18, 12, m[4]], [17, 12, m[3]], [19, 12, m[4]]]);
  pon(b, [[18, 13, "#fdfaf3"], [29, 13, "#fdfaf3"]]);
  // Trufa, boca que sonríe y lengua fuera
  D([[22, 18, "#7c4d49"], [23, 18, "#8d5c57"], [21, 19, "#6b403d"], [22, 19, "#7c4d49"], [23, 19, "#7c4d49"], [22, 20, "#3f2322"], [23, 20, "#5a3433"], [23, 21, BOCA], [22, 21, w0[2]], [21, 20, w0[2]], [22, 22, BOCA], [21, 22, BOCA], [20, 21, BOCA], [19, 20, w0[2]], [19, 21, w0[3]], [20, 22, w0[2]], [23, 22, "#5a2230"]]);
  pon(b, [[22, 18, "#b08580"], [23, 18, "#a0706a"]]);
  D([[22, 23, LENGUA], [23, 23, "#a94f66"], [22, 24, "#cf7288", LENGUA], [23, 24, "#b2566d"], [22, 25, "#cf7288", LENGUA], [23, 25, "#b2566d"], [22, 26, LENGUA, "#b2566d"], [23, 26, LENGUA], [23, 27, "#b2566d"]]);
  pon(b, [[20, 18, m[5]], [27, 19, m[5]], [19, 19, w0[2]], [28, 18, m[6]], [26, 16, m[6]]]); // pecas
  // Lazos burdeos
  const LAZO = ["rr.......rr", "rrrg.o.grrr", "rrgggoggggr", "gggg.o.gggg", "gg.......gg"], TELA = { r: "#a63a4c", g: "#842338", o: "#5e1626" };
  for (const x of [8, 29]) LAZO.forEach((q, j) => [...q].forEach((k, i) => TELA[k] && pon(b, [[x + i, 3 + j, TELA[k]]])));
  pon(b, [[11, 40, w0[2]], [13, 40, w0[2]], [11, 41, w0[1]], [13, 41, w0[1]], [35, 40, w0[2]], [37, 40, w0[1]], [35, 41, w0[1]], [37, 41, w0[0]], [12, 36, m[6]], [14, 38, m[6]], [36, 35, m[6]]].filter(([x, y]) => lleno(b, x, y))); // dedos y pecas de las patas
  return b;
}
module.exports = { toby, charlotte, E };
if (require.main === module) P.save(P.sheet([{ buf: charlotte(), label: "charlotte", scale: 14 }, { buf: toby(), label: "toby", scale: 14 }]), process.argv[2]);
