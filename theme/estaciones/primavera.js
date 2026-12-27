// Primavera: parque japonés con cerezos en flor y, delante, un cultivo de tulipanes como los de Holanda.
// Con perro: dormido en una manta de picnic, junto a la cesta.
const { P, W, H, LUZ, hex, rampa, nocturno, cielos, cordillera, loma, monte, terreno, astro, estrellas, cumulo, sombra, resplandor } = require("./comun");
const o = require("./objetos");

const suave = (v) => { const u = P.clamp(v); return u * u * (3 - 2 * u); };
// Tulipán por tamaño: a = luz, b = color, c = sombra. Copa cerrada con tres puntas
const COPAS = [["b"], ["ab"], ["ab", "bc"], ["a.b", "abc", "bbc"], ["a.b.", "abbc", "abbc", ".bc."], ["a.b.c", "abbbc", "abbbc", "abbcc", ".bbc."], ["a..b.c", "ab.bbc", "abbbbc", "abbbcc", "abbbcc", ".bbcc."], ["a..b..c", "ab.bb.c", "abbbbbc", "abbbbcc", "abbbbcc", "abbbbcc", ".bbbcc."]];
function pagoda(b, x, y, t) { // cinco pisos: cada tejado más pequeño, con los aleros hacia arriba
  const teja = hex("#33404f #4a5a6b #6a7c8c").map(t), muro = hex("#7d3030 #a8433a #c95d49").map(t), cal = hex("#cfc6b6 #efe8d8").map(t);
  b.rect(x - 11, y - 3, x + 12, y, cal[0]); b.rect(x - 11, y - 3, x + 12, y - 2, cal[1]);
  let base = y - 3;
  for (let i = 0; i < 5; i++) {
    const m = 8 - i, a = 14 - i * 1.6, h = 7 - (i > 2);
    for (let j = 0; j < h; j++) for (let k = -m; k <= m; k++) b.pset(x + k, base - j, k === -m || k === m || k === 0 ? muro[k < 0 ? 2 : 0] : j < 2 ? muro[k < m * 0.3 ? 2 : 1] : Math.abs(k) % 3 === 1 ? muro[1] : cal[k < m * 0.3 ? 1 : 0]);
    base -= h;
    for (let j = 0; j < 4; j++) { const w = Math.round(a - j * 2.3); for (let k = -w; k <= w; k++) b.pset(x + k, base - j + (j === 0 && Math.abs(k) > w - 3 ? -1 : 0), teja[j === 0 ? 0 : k < -w * 0.1 ? 2 : 1]); }
    b.pset(x - Math.round(a) - 1, base - 2, teja[1]); b.pset(x + Math.round(a) + 1, base - 2, teja[0]); base -= 4;
  }
  for (let j = 0; j < 11; j++) b.pset(x, base - j, teja[j % 2 ? 2 : 1]); for (const j of [2, 4, 6]) { b.pset(x - 1, base - j, teja[1]); b.pset(x + 1, base - j, teja[0]); }
}

module.exports = function primavera(n, conPerro) {
  const t1 = (v) => (n ? nocturno(v, 1.14, 0.5) : v), b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.06, 0.5)) : l), VX = 150, VY = 112;
  const cielo = n ? hex("#5a5f88 #454f78 #334065 #263253 #1c2545 #151b36") : hex("#f8e6dc #efe3dd #d8dfe4 #b9d5e4 #9bc8e2 #83badc");
  cielos(b, cielo, 126); if (n) estrellas(b, 11, 130, 84);
  astro(b, 52, 42, 10, n ? [243, 240, 230] : [255, 248, 224], n ? [128, 142, 190] : [255, 244, 220], n);
  const nube = n ? hex("#39446a #455178 #536089 #66739b") : hex("#d3cfdc #e6e1e6 #f4eeec #fffaf4");
  [[262, 44, 66, 3], [20, 92, 46, 7]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k)), r = P.rng(4);
  // Monte Fuji: cono cóncavo con nieve en la cumbre
  const FX = 208, fuji = (x) => { const d = Math.abs(x - FX); return 128 - 74 * Math.exp(-Math.max(0, d - 5) / 46) + (d < 7 ? P.fbm(x * 0.5, 2, 2, 4) * 2 : 0); };
  const barranco = (x, y) => { const d = (x - FX) / (y - 40), q = P.fbm(d * 9, y * 0.02, 3, 6); return q * 2.4 - Math.abs(x - FX) * 0.012; };
  const opF = { height: barranco, light: LUZ, relief: 4.4, ambient: 0.4, gain: 1.2, y1: 132 };
  P.surface(b, { ...opF, cols: leja(c(hex("#536a92 #6881a6 #7f97b8 #9bb0c9")), 0.34), mask: (x, y) => y >= fuji(x) });
  P.surface(b, { ...opF, gain: 1.34, cols: leja(c(hex("#a5b8d2 #c9d6e5 #e8eef3 #fdfdfb")), 0.14), mask: (x, y) => y >= fuji(x) && y < 82 + (P.fbm((x - FX) / (y - 40) * 7, 1, 3, 9) - 0.5) * 38 });
  const verde = c(rampa(6, { hue: 104, shift: 38, sat: 0.36, light: [0.2, 0.62] })), bosque = c(hex("#2f5244 #42694f #5b835c #7c9f6d"));
  const sakura = c(hex("#9c5877 #c27e9b #dd9fb6 #eebccb #f8d8df #fff0f0")), corteza = c(hex("#33252b #503b3d #6f5551 #8d7267"));
  terreno(b, loma(124, 7, 70, 2), leja(bosque, 0.5), { s: 50, relieve: 4 });
  for (let i = 0; i < 46; i++) { const x = r() * W; P.conifer(b, { x: Math.round(x), base: loma(124, 7, 70, 2)(x) + 3, h: 7 + r() * 6, rx: 2.6, cols: bosque, bark: corteza, haze: 0.42, hazeCol: aire, seed: i + 60, bare: 0, light: LUZ }); }
  terreno(b, loma(131, 4, 90, 5), leja(verde, 0.24), { s: 51, relieve: 4 });
  pagoda(b, 104, 134, (v) => P.mix(t1(v), aire, 0.14));
  const cerezo = (x, base, h, haze, s) => P.branchTree(b, { x, base, trunk: h * 0.34, width: Math.max(1, h * 0.055), depth: h > 30 ? 4 : 3, spread: 0.62, up: 0.1, clumpR: [h * 0.12, h * 0.21], cols: sakura, bark: corteza, haze, hazeCol: aire, seed: s, light: LUZ, cell: h > 30 ? 1.9 : 1.5, gain: 1.22 });
  [[76, 22, 3], [128, 20, 5], [150, 24, 8], [174, 19, 12], [196, 23, 15], [220, 20, 18], [242, 25, 22], [60, 25, 26], [264, 21, 41], [284, 24, 44], [306, 20, 47]].forEach(([x, h, s]) => cerezo(x, 135, h, 0.2, s));

  // Cultivo: surcos que se juntan en el horizonte. Cada planta se dibuja, de lejos a cerca
  const frente = (x) => 219 - 50 * suave((x - 176) / 120) + (P.fbm(x * 0.05, 3, 2, 6) - 0.5) * 4;
  const FLOR = ["#7b2f6e #a4508f #c981b0", "#c0395a #e0647c #f49aa4", "#cfc3c4 #f1e9e4 #fffdf6", "#b8322f #dc4b3c #f58466", "#c97a1c #eda332 #fbce6a", "#c8a01f #f2cb3f #fdec95", "#c9566f #ee8a94 #fbc0bb", "#4b2a5e #6f4486 #9a70b0", "#c24a26 #ea7038 #fba56c", "#cfc3c4 #f1e9e4 #fffdf6", "#b22a48 #d84a62 #f08a92", "#c8a01f #f2cb3f #fdec95"].map((h) => { const l = hex(h); return n ? l.map((v) => nocturno(v, 1.2, 0.3)) : l; });
  const tierra = c(hex("#4f4034 #6d5943 #8a7455")), hojaT = c(hex("#24483a #356548 #4d8354 #78a565")).map(P.col), ANCHO = 0.5, SURCO = 0.12;
  for (let y = 132; y < H; y++) for (let x = 0; x < W; x++) {
    const s = (x - VX) / (y - VY), m = ((s % ANCHO) + ANCHO) % ANCHO, d = (y - 132) / 84;
    b.pset(x, y, m < SURCO ? P.mix(tierra[P.band(P.clamp(0.35 + (m / SURCO) * 0.3 + (P.fbm(x * 0.2, y * 0.35, 2, 5) - 0.5) * 0.9), 3, x, y, 0.2)], aire, 0.2 * (1 - d)) : P.mix(verde[1], aire, 0.2 * (1 - d)));
  }
  for (let y = 133, fila = 0; y < H + 14; y += Math.max(1, (y - VY) * 0.082), fila++) {
    const e = (y - VY) / 104, paso = 0.05 + 0.026 * P.clamp(e * 1.6);
    for (let i = Math.floor((-VX / (y - VY)) / ANCHO) - 1; i * ANCHO < (W - VX) / (y - VY); i++) for (let m = SURCO + 0.02; m < ANCHO - 0.01; m += paso) {
      const h1 = P.hash(fila, i * 37 + Math.round(m * 200), 3), h2 = P.hash(fila, i * 41 + Math.round(m * 170), 8);
      const x = Math.round(VX + (i * ANCHO + m + (h1 - 0.5) * paso) * (y - VY)), py = Math.round(y + (h2 - 0.5) * 2 * e), tam = P.clamp(Math.round(7.4 * e - 0.4 + h2 * 0.7), 1, 7);
      if (x < -5 || x > W + 5 || y > frente(x) + 4) continue;
      const copa = COPAS[tam], cols = FLOR[((i % 12) + 12) % 12], tallo = Math.round(e * 10 + h1 * e * 5), w = copa[copa.length - 1].length, alto = copa.length, cx = x + (w >> 1), haze = 0.22 * (1 - e);
      if (tam > 2) { // hojas largas a los lados del tallo
        for (let j = 0; j < tallo; j++) b.pset(cx, py - j, hojaT[1]);
        for (const l of [-1, 1]) for (let j = 0; j < tallo * 0.85; j++) { const q = Math.round(l * Math.sin(j / tallo * 2.2) * tam * 0.55); b.pset(cx + q, py - j, hojaT[l < 0 ? 2 + (j > tallo * 0.5) : 1]); if (tam > 4) b.pset(cx + q - l, py - j, hojaT[l < 0 ? 2 : 0]); }
      }
      copa.forEach((f, j) => [...f].forEach((q, k) => { if (q === ".") return; const v = cols[q === "a" ? 2 : q === "b" ? 1 : 0]; b.pset(x + k, py - tallo - alto + j + 1, haze > 0.05 ? P.mix(v, aire, haze) : v); }));
    }
  }
  // Prado del parque, con el cerezo grande y el farol de piedra
  terreno(b, frente, verde, { s: 66, relieve: 4.4, sx: 0.03, sy: 0.09, gain: 1.02 });
  P.grass(b, { x0: 190, x1: W, count: 520, ground: (x) => frente(x) + 2 + P.hash(Math.round(x * 9), 3) * 46, hmin: 2, hmax: 6, cols: verde.slice(1), seed: 9 });
  sombra(b, 372, 204, 60, 11, verde[0], 0.4);
  P.branchTree(b, { x: 358, base: 203, trunk: 52, width: 7, depth: 5, spread: 0.66, up: 0.1, decay: 0.72, lean: -0.1, clumpR: [8, 13], tipClumps: 4, cols: sakura, bark: corteza, seed: 6, light: LUZ, cell: 2.5, gain: 1.22 });
  const suelo = (k, x0, x1) => { for (let i = 0; i < k; i++) { const x = Math.round(x0 + r() * (x1 - x0)), y = Math.round(frente(x) + 4 + r() ** 0.8 * 40), p = sakura[3 + ((r() * 3) | 0)]; b.pset(x, y, p); if (r() < 0.5) b.pset(x + 1, y, p); } };
  suelo(190, 236, W); sombra(b, 232, 203, 13, 3, verde[0], 0.45);
  o.farolPiedra(b, 226, 204, t1, n); if (n) resplandor(b, 226, 175, 56, [255, 196, 116], 0.95);
  if (conPerro) {
    o.tela(b, [[262, 168], [345, 165], [366, 210], [246, 213]], o.cuadros, t1, { s: 5 });
    sombra(b, 353, 183, 13, 4, n ? [14, 20, 40] : [90, 40, 60], 0.35); o.cesta(b, 326, 170, t1);
    o.apoyo(b, "dormido", 262, 149, n ? [12, 18, 34] : [84, 36, 48]); o.perro(b, "dormido", 262, 149, t1);
    [[258, 204], [330, 200], [338, 196], [316, 207], [256, 190], [290, 158]].forEach(([x, y]) => { b.pset(x, y, sakura[4]); b.pset(x + 1, y, sakura[3]); });
    if (n) { resplandor(b, 340, 201, 54); o.farolillo(b, 340, 207, true, t1); }
  }
  for (let k = 0; k < 46; k++) { const x = 90 + r() * 280, y = 56 + r() * 140; b.pset(x, y, sakura[4 + (k % 2)]); if (k % 3 === 0) b.pset(x + 1, y + (k % 2), sakura[3]); } // pétalos en el aire
  return b;
};
