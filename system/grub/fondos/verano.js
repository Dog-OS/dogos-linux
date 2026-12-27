// Fondo del menú de arranque de DogOS Linux: una playa del Caribe inspirada en el Parque Tayrona, de día.
// Una sola cuadrícula de 384x216 ampliada x5. Uso: node fondo.js [salida.png]
// Orden de lectura: los perros en su carpa, el letrero de colores y, al fondo, el cerro con su mirador de paja.
const T = "../../../theme/estaciones/";
const { P, W, H, LUZ, hex, monte, terreno, cumulo, fino, sombra } = require(T + "comun");
const perros = require("../perros");

// ---- Cámara: horizonte en la fila 104 y ojos a 2,35 m. En la fila de los perros salen 43 píxeles por metro, su escala
const HOR = 104, OJO = 2.35, FOCO = 800, CX = 192;
const pantalla = ([x, y, z]) => [CX + (FOCO * x) / z, HOR + (FOCO * (OJO - y)) / z];
const suelo = (px, py) => { const z = (FOCO * OJO) / (py - HOR); return [((px - CX) * z) / FOCO, 0, z]; }; // punto de la arena que se ve en ese píxel
const suave = (v) => { const u = P.clamp(v); return u * u * (3 - 2 * u); };
const ruido = (x, y, o, s) => P.fbm(x, y, o, s) - 0.5;
const opaco = (c) => c >>> 24 > 0, brillo = (c) => { const q = P.unpack(c); return (q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11) / 255; };
const cielo = (c) => { const q = P.unpack(c); return q[2] > 170 && q[2] > q[0] + 12; };
const tinta = (c, k) => (k < 0 ? P.mix(c, [22, 30, 66], -k) : P.mix(c, [255, 248, 226], k)); // sombra fría, luz cálida
const recta = (l, x) => { const i = P.clamp(l.findIndex((p) => p[0] >= x), 1, l.length - 1), [a, h] = l[i - 1], [c, k] = l[i]; return h + ((k - h) * (x - a)) / (c - a); };
const curva = (l, v = 9) => (x) => { let t = 0; for (let i = -v; i <= v; i += v / 6) t += recta(l, x + i); return t / 13; }; // quebrada con las esquinas redondeadas

function cieloYnubes(b) {
  const cols = hex("#e6eee4 #cbe5e6 #a9d6e4 #86c2de #68add5 #5199c9 #4287ba #3878ac");
  // Franjas lisas de tres filas: el salto entre una y otra apenas se ve. Con tramado, cada franja dejaba una línea de puntos
  for (let y = 0; y < HOR + 2; y++) { const c = P.rgb(...P.ramp(cols, Math.round(P.clamp(1 - y / (HOR + 1)) * 34) / 34).map(Math.round)); for (let x = 0; x < W; x++) b.pset(x, y, c); }
  const nube = hex("#a9c6d8 #cbdde4 #e8f0ef #fdfdf6");
  [[184, 88, 66, 5], [60, 92, 96, 8]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s, 0.12, cols[2]));
}

// ---- Mar: del azul hondo al turquesa de la orilla, en perspectiva
const orilla0 = curva([[-10, 200], [40, 188], [88, 165], [118, 146], [148, 130], [192, 122], [240, 119], [300, 116], [400, 113]]);
const orilla = (x) => orilla0(x) + ruido(x * 0.03, 4, 2, 7) * 5;
function mar(b) {
  const azul = hex("#1d6a94 #2583a4 #389bb0 #58b3b8 #86cbc0 #bce2ce");
  for (let x = 0; x < W; x++) { const fin = orilla(x); for (let y = HOR; y < fin; y++) {
    const d = y - HOR + 1, u = Math.min(1, d / (fin - HOR)), z = 46 / (d + 5), kx = 0.022 + z * 0.01;
    const onda = ruido(x * kx, z * 9, 3, 71) * 0.4 + ruido(x * kx * 2.2 + 40, z * 21, 2, 73) * 0.4;
    b.pset(x, y, azul[P.band(P.clamp(u ** 1.5 * 0.92 + 0.04 + onda * 0.34), 6, x, y, 0.2)]);
    if (onda > 0.115 + u * 0.05) P.blend(b, x, y, [240, 250, 244], onda > 0.17 ? 0.5 : 0.26);
  } }
}
function arena(b) {
  terreno(b, orilla, hex("#c39a66 #d6b27c #e4c793 #efd8a9 #f6e6c0 #fbf1d6"), { s: 80, sx: 0.02, sy: 0.09, relieve: 1.3, gain: 1.16, dither: 0.25 });
  const mojada = hex("#b48f66 #c6a274 #d8b687");
  for (let x = 0; x < W; x++) {
    const q = orilla(x), k = P.clamp((q - HOR) / 60, 0.25, 1.3), ancho = (6 + 5 * P.fbm(x * 0.03, 9, 2, 5)) * k;
    for (let y = Math.floor(q); y < q + ancho; y++) b.pset(x, y, mojada[P.band(P.clamp((y - q) / ancho), 3, x, y, 0.3)]);
    // Tres olas mansas: la última se deshace en la arena
    for (const [lejos, grueso, fuerza, s] of [[0.6, 2.1, 1, 0], [-7, 1.7, 0.95, 3], [-17, 1.1, 0.7, 6]]) {
      const yc = q + lejos * k + ruido(x * 0.045, s, 3, 15) * 6 * k, g = grueso * k * (0.6 + P.fbm(x * 0.08, s + 3, 2, 19) * 0.9); if (yc < HOR + 5) continue;
      for (let y = Math.floor(yc - g); y <= yc + g; y++) { const v = (1 - Math.abs(y - yc) / g) * fuerza + ruido(x * 0.3, y * 0.5, 2, 23) * 0.6; if (v > 0.14) P.blend(b, x, y, [255, 255, 250], v > 0.5 ? 0.94 : v > 0.3 ? 0.62 : 0.3); }
      const y = Math.round(yc + g + 0.5); if (lejos < 0) P.blend(b, x, y, [24, 92, 116], 0.22 * k); // sombra bajo la cresta
    }
  }
}

// ---- El cabo: cerro cubierto de selva, rocas redondas de granito y el mirador de paja
const GRANITO = hex("#4a4548 #696261 #8b8379 #aca294 #cbc1ae #e6ddca");
function roca(b, x, y, rx, ry, giro = 0, s = 1) { // canto rodado de granito: varios lomos fundidos, vetas y una grieta
  const q = P.rng(s * 31 + 7), l = [P.ell(x, y, rx, ry, giro)], c = Math.cos(giro), d = Math.sin(giro);
  if (rx > 4) for (let i = 0; i < 2; i++) { const u = (i ? 0.75 : -0.75) * (0.6 + q() * 0.5), w = (q() - 0.35) * 0.7; l.push(P.ell(x + c * rx * u - d * ry * w, y + d * rx * u + c * ry * w, rx * (0.38 + q() * 0.25), ry * (0.5 + q() * 0.3), giro + (q() - 0.5) * 0.7)); }
  const t = new P.Buf(W, H); P.solid(t, l, GRANITO.map((k) => P.mix(k, [178, 206, 216], 0.1)), { light: LUZ, ambient: 0.2, k: 1.1, cut: 0.4, shade: (i, j) => (x < 236 ? 0.72 : 0.88) + P.fbm(i * 0.3, j * 0.22, 2, s) * 0.32 });
  if (rx > 7.8) { const g = q() < 0.5 ? -0.8 : 0.7; let gx = x + (q() - 0.5) * rx * 0.6 - g * ry * 0.5; for (let j = Math.round(y - ry * 0.2); j < y + ry; j++) { gx += g * (0.4 + q() * 0.9); if (opaco(t.get(Math.round(gx), j)) && opaco(t.get(Math.round(gx) + 1, j))) t.pset(Math.round(gx), j, P.rgb(82, 80, 86)); } }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (opaco(t.get(i, j))) for (const [u, w] of [[1, 0], [0, 1], [-1, 0]]) if (!opaco(t.get(i + u, j + w)) && !cielo(b.get(i + u, j + w))) P.blend(b, i + u, j + w, [22, 34, 40], 0.4); // junta en sombra: separa unas de otras
  b.sprite(t, 0, 0);
}
const cumbre = curva([[202, 118], [211, 106], [221, 89], [236, 75], [260, 65], [282, 61], [312, 61], [330, 67], [352, 79], [374, 88], [400, 92]], 5);
const SELVA = hex("#15342c #1c4335 #28563d #3a6c45 #557f4c #779757").map((c) => P.mix(c, [150, 190, 206], 0.1)), MATAS = { cell: 1.9, edge: 0.75, light: LUZ, gain: 1.35, ambient: 0.2, shadowDist: 4, seed: 5 };
const mata = (b, l, cols = SELVA) => { l.forEach((m) => b.blob(m.x, m.y, Math.max(1, m.r - 1.5), cols[0])); P.foliage(b, l, { cols, ...MATAS }); };
function cabo(b) {
  // Estribaciones de la Sierra Nevada, lejos: dos perfiles lisos que se pierden en la bruma
  for (const [alto, x0, s, col] of [[17, 150, 3, "#a3c6d0"], [10, 168, 9, "#86afb9"]]) for (let x = x0; x < 300; x++) { const y = HOR - alto * suave((x - x0) / 74) * (0.75 + P.fbm(x * 0.045, s, 3, s) * 0.5); for (let j = Math.round(y); j < HOR; j++) b.pset(x, j, P.rgb(...P.mix(hex(col)[0], [205, 226, 226], ((j - y) / alto) * 0.5).map(Math.round))); }
  const q = P.rng(12), matas = [], pie = (x) => 108 + suave((x - 206) / 40) * 3;
  for (let i = 0; i < 560; i++) { const x = 206 + q() * 186, c = cumbre(x), f = pie(x), y = c + (f - c) * q() ** 0.85, r = 2.6 + q() * 3.2; if (y < f) matas.push({ x, y: Math.max(y, c + r * 0.6), r, z: (y - c) * 0.22 + q() * 6 }); }
  for (let x = 206; x < W; x++) for (let y = Math.round(cumbre(x)) + 3; y < pie(x) + 3; y++) b.pset(x, y, SELVA[0]);
  mata(b, matas);
  // Granito que asoma en la ladera, con la selva cerrándose por debajo
  [[331, 75, 7, 5, 0.5, 4], [316, 92, 6, 4.4, 0.2, 5], [246, 92, 5, 3.6, -0.3, 6]].forEach((v) => { roca(b, ...v); const [x, y, rx, ry] = v; mata(b, [-0.9, -0.2, 0.5, 1.1].map((u, i) => ({ x: x + rx * u, y: y + ry * (0.95 + (i % 2) * 0.2), r: 2.6 + (i % 2), z: 9 }))); });
  // Al pie: rocas mojadas en la punta, bloques grandes y claros en el centro
  [[228, 105, 6, 4.4, 0.4, 7], [243, 106, 7, 5.6, -0.3, 8], [283, 107, 7, 5, 0.1, 9], [262, 101, 11.5, 8, -0.62, 10], [207, 114, 5, 2.6, 0, 11], [216, 111, 6.4, 4.4, -0.1, 12], [232, 112, 7.6, 4.6, 0.2, 13], [250, 113, 8.4, 4.8, 0, 14], [271, 113, 9, 5, 0.1, 15], [290, 114, 6.4, 3.8, 0, 16], [240, 116, 5, 2.6, 0, 17], [303, 115, 5, 2.8, 0, 18], [351, 110, 7.4, 5, 0.2, 19], [378, 109, 9, 6.4, -0.2, 20], [364, 113, 6.4, 3.8, 0, 21]].forEach((v) => roca(b, ...v));
  // Arbustos claros de playa donde la ladera se apoya en la arena
  const claro = hex("#2c5a3c #42784a #63964f #8fb45c #b4cb74"), l = []; for (let x = 309; x < 346; x += 3.2) l.push({ x, y: 111 + q() * 3, r: 2.8 + q() * 2, z: q() * 5 }); mata(b, l, claro);
  for (let x = 300; x < W; x++) { const y0 = 114 + Math.round(ruido(x * 0.15, 3, 2, 5) * 4); for (let j = 0; j < 3; j++) if (brillo(b.get(x, y0 + j)) > 0.55) P.blend(b, x, y0 + j, [120, 96, 92], 0.36 - j * 0.1); }
  for (let x = 200; x < 300; x++) { const y = 117 + Math.round(ruido(x * 0.2, 2, 2, 3) * 3 - suave((214 - x) / 14) * 2); P.blend(b, x, y - 1, [30, 60, 74], 0.45); if (P.hash(x, 4) < 0.7) P.blend(b, x, y, [250, 255, 250], 0.8); if (P.hash(x, 7) < 0.4) P.blend(b, x, y + 1, [250, 255, 250], 0.45); }
}
function mirador(b, x, y) { // (x, y): centro del suelo. 4,2 píxeles por metro
  const paja = hex("#4d3f35 #6b5949 #8b765c #ab9470 #cbb68b"), madera = hex("#3a2c26 #5d4736 #83674a #a98a62"), R = 21, alto = 19;
  for (const i of [-14, -8, 0, 8, 14]) for (let j = -9; j < 5; j++) { b.pset(x + i, y + j, madera[i < 0 ? 2 : 1]); if (i === 0) b.pset(x + 1, y + j, madera[1]); }
  b.rect(x - 15, y - 6, x + 16, y - 5, madera[1]); b.rect(x - 15, y - 5, x + 16, y - 4, madera[0]);           // piso de arriba
  for (let i = -15; i < 16; i++) { for (let j = -13; j < -6; j++) b.pset(x + i, y + j, j < -10 ? hex("#2c2426")[0] : i % 3 === 0 ? madera[1] : madera[i < -4 ? 3 : 2]); b.pset(x + i, y - 10, madera[3]); } // baranda de cañas
  for (const i of [-15, -9, -3, 4, 10, 15]) for (let j = -13; j < -10; j++) b.pset(x + i, y + j, madera[1]);
  for (let j = 0; j <= alto; j++) { // cono de paja, algo cóncavo, con el alero deshilachado
    const v = j / alto, r = R * (0.1 + 0.9 * v ** 1.12), yy = y - 13 - alto + j;
    for (let i = Math.round(-r); i <= Math.round(r); i++) {
      const u = i / Math.max(r, 1), haz = P.fbm((i / Math.max(r, 2)) * 7 + 20, j * 0.16, 2, 6);
      b.pset(x + i, yy, paja[P.clamp(Math.round(2.5 - u * 1.7 + (haz - 0.5) * 3.2 - (v > 0.93 ? 0.8 : 0)), 0, 4)]);
    }
  }
  for (let i = -R; i <= R; i++) { const l = 1 + Math.round(P.hash(i, 8) * 2); for (let j = 0; j < l; j++) b.pset(x + i, y - 12 + j, paja[j === l - 1 ? 0 : i < 4 ? 2 : 1]); }
  for (let j = 0; j < 4; j++) b.pset(x, y - 13 - alto - j, madera[j > 1 ? 1 : 2]);
  roca(b, x + 9, y + 2, 7.4, 4.4, 0.25, 2);
  mata(b, [-19, -15, -11, -7, -3, 1, 5, 14, 18, 22].map((i) => ({ x: x + i, y: y + 4 + (Math.abs(i) % 3) * 0.7, r: 2.7 + (Math.abs(i) % 2) * 0.7, z: 4 })));
}

// Tronco que trajo el mar: madera lavada y gris, medio hundida en la arena
function tronco(b, x0, y0) {
  const cols = hex("#6b5d53 #8d7d6e #b0a08c #cfc0a9 #e8dcc6"), t = new P.Buf(W, H), eje = [[0, 1.5, 4.6], [17, -1, 4.4], [36, -2, 3.6], [54, -5.5, 2.7], [68, -10, 1.3]];
  P.limb(t, x0 + 33, y0 - 2, x0 + 41, y0 - 11, 2.6, 1.1, cols); P.limb(t, x0 + 3, y0, x0 - 5, y0 - 6, 3, 1.2, cols);
  for (let i = 1; i < eje.length; i++) P.limb(t, x0 + eje[i - 1][0], y0 + eje[i - 1][1], x0 + eje[i][0], y0 + eje[i][1], eje[i - 1][2], eje[i][2], cols);
  for (let x = x0 - 6; x < x0 + 66; x++) { const u = (x - x0) / 66, y = y0 + 5 - 11 * Math.max(0, u - 0.35) ** 1.1; for (let j = -2; j < 3; j++) P.blend(b, x + 2, y + j, [120, 92, 88], 0.42 * (1 - Math.abs(j) / 3.5) * (1 - Math.max(0, u - 0.75) * 2)); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = t.get(x, y); if (opaco(c)) b.pset(x, y, P.fbm(x * 0.07, y * 0.95 + x * 0.06, 2, 6) < 0.36 ? cols[1] : c); }
}

// ---- Letrero de playa: letras macizas con grosor, cada una de su color y con su dibujo, sobre un zócalo
const enElipse = (x, y, cx, cy, rx, ry, n = 2) => Math.abs((x - cx) / rx) ** n + Math.abs((y - cy) / ry) ** n <= 1;
const trazoS = (() => { const l = [], arco = (cx, cy, rx, ry, a, z) => { for (let i = 0; i <= 30; i++) { const g = ((a + ((z - a) * i) / 30) * Math.PI) / 180; l.push([cx + Math.cos(g) * rx, cy + Math.sin(g) * ry]); } }; arco(7.2, 6.8, 4.6, 4.1, -22, -270); arco(7.2, 15.2, 4.6, 4.1, -90, 158); return l; })();
const LETRAS = { // ancho, alto, cuánto baja del renglón y forma
  D: [16, 22, 0, (x, y) => (x < 7 ? x >= 0 : enElipse(x, y, 7, 11, 9, 11, 2.3)) && !(x > 5.6 && enElipse(x, y, 5.6, 11, 4.9, 5.4, 2.3))],
  o: [15, 16, 0, (x, y) => enElipse(x, y, 7.5, 8, 7.5, 8, 2.2) && !enElipse(x, y, 7.5, 8, 2.4, 2.8)],
  g: [15, 23, 7, (x, y) => (enElipse(x, y, 7, 8, 7, 8, 2.2) && !enElipse(x, y, 6.8, 8, 3.2, 3.9)) || (x > 10 && x < 15 && y > 0 && y < 19) || (y >= 18 && enElipse(x, y, 7.6, 16.4, 7.4, 6.6, 2.6) && !(x < 10 && y < 19))],
  O: [18, 22, 0, (x, y) => enElipse(x, y, 9, 11, 9, 11, 2.3) && !enElipse(x, y, 9, 11, 3.3, 5.3)],
  S: [15, 22, 0, (x, y) => trazoS.some(([a, c]) => Math.hypot(x - a, y - c) < 2.85)],
};
const MOTIVO = { // dibujos sencillos, como los de las letras pintadas de Barranquilla
  D: [hex("#d8392f")[0], (x, y) => (x > 7 && Math.hypot(x - 7, y - 11) > 6.6 && Math.hypot(x - 7, y - 11) < 7.8 ? "#f6c431" : null)],
  o: [hex("#f3bb2a")[0], (x, y) => { const r = Math.hypot(x - 7.5, y - 8), a = Math.atan2(y - 8, x - 7.5); return r < 4.2 || (r < 6 && Math.cos(a * 8) > 0.35) ? "#2f9150" : null; }], // sol
  g: [hex("#2a62c4")[0], (x, y) => (Math.abs(((y + Math.sin(x * 0.8) * 1.1) % 5) - 2.5) < 0.65 ? "#4f93e2" : null)],                       // olas
  O: [hex("#2f9a55")[0], (x, y) => (Math.abs(((x * 0.75 + y * 0.75 + Math.sin(y * 0.5) * 1.2) % 6) - 3) < 0.6 ? "#a5d25a" : null)],         // hojas
  S: [hex("#ea7430")[0], (x, y) => ((Math.floor(x) + 2) % 4 === 0 && Math.floor(y) % 4 === 1 ? "#ffe08a" : null)],                           // puntos
};
function letrero(b, x0, base) {
  const zocalo = 10, fondo = 4, ancho = [..."DogOS"].reduce((s, l) => s + LETRAS[l][0] + 3, -3), cal = hex("#b3a794 #ddd2bd #f7f0df");
  sombra(b, x0 + ancho / 2 + 9, base + 1, ancho / 2 + 10, 4, hex("#9a744e")[0], 0.5);
  // Zócalo encalado: cara de arriba, frente y costado en sombra
  for (let k = 0; k <= fondo; k++) for (let x = x0 - 4 + k; x < x0 + ancho + 4 + k; x++) b.pset(x, base - zocalo - k + 1, cal[2]);
  for (let k = 1; k <= fondo; k++) for (let j = 1; j < zocalo; j++) b.pset(x0 + ancho + 3 + k, base - zocalo + 1 + j - k, cal[0]);
  for (let j = 1; j < zocalo; j++) for (let x = x0 - 4; x < x0 + ancho + 4; x++) b.pset(x, base - zocalo + 1 + j, cal[j === zocalo - 1 ? 0 : 1]);
  let x = x0;
  for (const l of "DogOS") {
    const [w, h, baja, dentro] = LETRAS[l], [color, dibujo] = MOTIVO[l], y = base - zocalo + 1 + baja - h, m = new Uint8Array((w + 2) * (h + 2));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m[(j + 1) * (w + 2) + i + 1] = dentro(i + 0.5, j + 0.5) ? 1 : 0;
    const en = (i, j) => i >= 0 && j >= 0 && i < w && j < h && m[(j + 1) * (w + 2) + i + 1] === 1;
    // Canto: cada píxel sigue su diagonal hasta el borde del que sale y toma el tono según hacia dónde mire
    const mira = (i, j) => { let u = 0, v = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (!en(i + p, j + q)) { u += p; v += q; } return Math.atan2(-v, u); };
    const libre = (i, j) => l === "g" && j > 15 && i < 10; // el hueco entre la panza y la cola de la g se queda limpio: es lo que la hace leer como g
    for (let j = -3; j < h; j++) for (let i = 0; i < w + 3; i++) for (let k = 1; k < 4 && !en(i, j) && !libre(i, j); k++) if (en(i - k, j + k)) {
      const a = mira(i - k, j + k), Y = y + j; if (Y > base - zocalo + 1) { if (k === 1) P.blend(b, x + i, Y, [96, 84, 84], 0.5); break; } // la cola de la g baja por delante del zócalo: ahí solo da sombra
      b.pset(x + i, Y, P.rgb(...tinta(color, a > 1.2 ? 0.42 : a > 0.6 ? 0.08 : -0.42).map(Math.round))); break;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (en(i, j)) {
      const c = dibujo(i + 0.5, j + 0.5), borde = !en(i, j - 1) || !en(i - 1, j) ? 0.22 : !en(i, j + 1) || !en(i + 1, j) ? -0.2 : 0;
      b.pset(x + i, y + j, P.rgb(...tinta(c && !borde ? hex(c)[0] : color, borde).map(Math.round)));
    }
    x += w + 3;
  }
  // Magueyes al pie, como en los letreros de verdad
  for (const [mx, my, n] of [[x0 - 1, base + 2, 5], [x0 + 6, base + 3, 4], [x0 + ancho - 3, base + 3, 5]]) {
    const verde = hex("#2c5f43 #4a8757 #7fb06a"); sombra(b, mx + 2, my + 1, n + 2, 1.6, hex("#8a6a4e")[0], 0.45);
    for (const [g, k] of [[-1.1, 0], [1.1, 0], [-0.65, 1], [0.7, 0], [-0.2, 2], [0.25, 1]]) for (let i = 0; i <= n + 1; i++) b.pset(Math.round(mx + Math.sin(g) * i), Math.round(my - Math.cos(g) * i), verde[k]);
  }
}

// ---- Carpa de playa: lona azul a dos aguas sobre postes finos, abierta por delante y por detrás
const LONA = hex("#1b3d7e #244f9b #2e60b1 #3c73c4 #5a8ed8 #8db4ec");
function carpa(b, dentro) {
  const A = suelo(359, 209), g = (25 * Math.PI) / 180, u = [-Math.cos(g), Math.sin(g)], v = [Math.sin(g), Math.cos(g)], ANCHO = 2.2, LARGO = 1.6, PARED = 1.12, CIMA = 1.78, AIRE = 0.16;
  const p = (a, l, y) => pantalla([A[0] + u[0] * a * ANCHO + v[0] * l * LARGO, y, A[2] + u[1] * a * ANCHO + v[1] * l * LARGO]); // a: de derecha a izquierda; l: hacia el fondo
  const cara = (q, pinta, ver = () => true) => { const xs = q.map((k) => k[0]), ys = q.map((k) => k[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) { const i = P.invBilinear(x + 0.5, y + 0.5, ...q); if (i && i[0] >= 0 && i[0] <= 1 && i[1] >= 0 && i[1] <= 1 && ver(x, y)) { const c = pinta(i[0], i[1], x, y); if (c) b.pset(x, y, c); } } };
  const tono = (n, x, y, trama = 0.25) => LONA[P.band(P.clamp(n / 6, 0, 0.9999), 6, x, y, trama)], LISO = 0.001; // LISO: sin tramado, para que los pliegues no dejen puntos sueltos
  const boca = [p(1, 0, 0), p(1, 0, PARED), p(0.5, 0, CIMA), p(0, 0, PARED), p(0, 0, 0)], hueco = (x, y) => P.inPoly(x + 0.5, y + 0.5, boca);
  // Sombra en la arena: el sol viene de arriba a la izquierda
  const caeA = (a, l, y) => { const q = [A[0] + u[0] * a * ANCHO + v[0] * l * LARGO + y * 0.5, 0, A[2] + u[1] * a * ANCHO + v[1] * l * LARGO + y * 0.25]; return pantalla(q); };
  const lados = [[p(1, 0, 0), caeA(1, 0, PARED), caeA(0.5, 0, CIMA), caeA(0, 0, PARED), p(0, 0, 0)], [p(1, 0, 0), p(1, 1, 0), p(0, 1, 0), p(0, 0, 0)], [p(0, 0, 0), caeA(0, 0, PARED), caeA(0, 1, PARED), p(0, 1, 0)], [caeA(0, 0, PARED), caeA(0.5, 0, CIMA), caeA(0.5, 1, CIMA), caeA(0, 1, PARED)], [caeA(0.5, 0, CIMA), caeA(1, 0, PARED), caeA(1, 1, PARED), caeA(0.5, 1, CIMA)]];
  for (let y = 180; y < 214; y++) for (let x = 236; x < W; x++) if (lados.some((l) => P.inPoly(x + 0.5, y + 0.5, l))) P.blend(b, x, y, [92, 84, 110], 0.46);
  // Por dentro: la pared de la izquierda y su agua del techo, en penumbra azul
  cara([p(1, 0, PARED), p(1, 1, PARED), p(1, 1, AIRE), p(1, 0, AIRE)], (s, t, x, y) => tono(1.9 - s * 0.9 + (t < 0.05 ? 0.8 : 0) + ruido(s * 7, t * 0.6, 2, 4) * 1.4, x, y, LISO), hueco);
  cara([p(1, 0, PARED), p(0.5, 0, CIMA), p(0.5, 1, CIMA), p(1, 1, PARED)], (s, t, x, y) => tono(2.9 - t * 0.8 + ruido(s * 2, t * 5, 2, 9), x, y), hueco);
  // Pared del fondo: oscura arriba y más clara abajo, por la luz que rebota en la arena; recorta a los perros. Tampoco llega al suelo y deja ver una franja de arena
  cara([p(1, 1, PARED), p(0, 1, PARED), p(0, 1, AIRE), p(1, 1, AIRE)], (s, t, x, y) => tono(1.1 + 2.5 * t ** 1.5 + ruido(s * 8, t * 0.4, 2, 14) * 0.7, x, y), hueco);
  { const q = [p(1, 1, PARED), p(0.5, 1, CIMA), p(0, 1, PARED)]; for (let y = 100; y < H; y++) for (let x = 200; x < W; x++) if (hueco(x, y) && P.inPoly(x + 0.5, y + 0.5, q)) b.pset(x, y, tono(1.5, x, y)); }
  const negro = hex("#1d2230 #3d4660"), palo = (q, w, ancho = 2, ver = () => true) => { const n = Math.ceil(Math.max(Math.abs(q[0] - w[0]), Math.abs(q[1] - w[1]))); for (let i = 0; i <= n; i++) { const x = Math.round(P.lerp(q[0], w[0], i / n)), y = Math.round(P.lerp(q[1], w[1], i / n)); if (!ver(x, y)) continue; if (ancho > 1) b.pset(x + 1, y, negro[0]); b.pset(x, y, negro[ancho > 1 ? 1 : 0]); } };
  palo(p(1, 1, 0), p(1, 1, PARED), 1); palo(p(0, 1, 0), p(0, 1, PARED), 1); palo(p(1, 1, PARED), p(0.5, 1, CIMA), 1, hueco); palo(p(0, 1, PARED), p(0.5, 1, CIMA), 1, hueco); palo(p(1, 1, PARED), [p(0, 1, PARED)[0], p(1, 1, PARED)[1]], 1, hueco);
  dentro();
  // Por fuera: el agua de la derecha recibe el sol de refilón; la pared queda más oscura, con pliegues que cuelgan
  cara([p(0, 0, PARED), p(0, 1, PARED), p(0, 1, AIRE), p(0, 0, AIRE)], (s, t, x, y) => tono(2.5 - t * 0.5 + ruido(s * 9, t * 0.5, 2, 21) * 1.7 - (t > 0.95 ? 1 : 0), x, y, LISO));
  cara([p(0.5, -0.03, CIMA), p(0.5, 1.02, CIMA), p(-0.02, 1.02, PARED - 0.03), p(-0.02, -0.03, PARED - 0.03)], (s, t, x, y) => tono(4.2 - t * 0.55 + ruido(s * 5, t * 1.2, 2, 33) * 1.5 + (t < 0.05 ? 1.2 : 0) - (t > 0.94 ? 1.3 : 0), x, y));
  palo(p(1, 0, 0), p(1, 0, PARED)); palo(p(0, 0, 0), p(0, 0, PARED)); palo(p(1, 0, PARED), p(0.5, 0, CIMA), 1); palo(p(0.5, 0, CIMA), p(0, 0, PARED), 1); palo(p(0, 1, 0), p(0, 1, AIRE), 1);
  // Remate de la lona sobre el arco de la entrada
  for (const [m, n] of [[p(1, 0, PARED), p(0.5, 0, CIMA)], [p(0.5, 0, CIMA), p(0, 0, PARED)]]) for (let i = 0; i <= 60; i++) b.pset(P.lerp(m[0], n[0], i / 60), P.lerp(m[1], n[1], i / 60) - 1, LONA[5]);
  // Viento de cuerda y su estaca
  const c = p(1, 0, PARED), e = p(1.17, -0.12, 0); for (let i = 0; i <= 80; i++) P.blend(b, Math.round(P.lerp(c[0] - 1, e[0], i / 80)), Math.round(P.lerp(c[1], e[1], i / 80)), [96, 104, 92], i % 2 ? 0 : 0.8);
  b.rect(Math.round(e[0]) - 1, Math.round(e[1]) - 1, Math.round(e[0]) + 1, Math.round(e[1]) + 2, hex("#5d4736")[0]);
}

module.exports = function general() {
  const b = new P.Buf(W, H);
  cieloYnubes(b); mar(b); arena(b); cabo(b); mirador(b, 298, 59); tronco(b, 84, 198);
  letrero(b, 157, 147);
  // Los dos a la entrada de la carpa: Charlotte apoya en la fila 206 y Toby, un poco más adelante, en la 208
  const c = perros.charlotte(), y = perros.toby(), [xc, yc, xt, yt] = [264, 165, 312, 179];
  const apoyo = (s, x0, y0, desde) => { for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) if (opaco(s.get(x, y))) for (const [i, j, k] of [[2, 1, 1], [3, 1, 0.8], [5, 2, 0.5]]) if (y0 + y + j >= desde && !opaco(s.get(x + i, y + j))) P.blend(b, x0 + x + i, y0 + y + j, [70, 58, 84], 0.4 * k); };
  carpa(b, () => { apoyo(c, xc, yc, 197); b.sprite(c, xc, yc); apoyo(y, xt, yt, 200); b.sprite(y, xt, yt); });
  return b;
};
