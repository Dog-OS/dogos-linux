// Flores del prado. Cada una se dibuja según `m`, los píxeles por metro del sitio donde nace.
const { P, hex } = require("./comun");
// a = luz, b = color, c = sombra, k = centro, y/Y = polen. De mayor a menor; se elige la que cabe
const FORMAS = {
  tulipan: [["a.b.c", "abbbc", "abbbc", "abbcc", ".bbc."], ["a.b.", "abbc", "abbc", ".bc."], ["a.b", "abc", "bbc"], ["ab", "bc"], ["ab"], ["b"]],
  margarita: [[".a.a.", "aayab", ".yYy.", "abyab", ".b.b."], [".ab.", "ayYb", ".ab."], [".a.", "ayb", ".b."], ["ab", "yb"], ["ab"], ["a"]],
  amapola: [["ab.bb", "abbbc", "abkbc", ".bcc."], ["abb", "akc", "bcc"], ["ab", "bc"], ["ab"], ["b"]],
  aciano: [["a.b.a", ".abc.", "abkcb", ".bcb."], ["a.a", "bkb", ".c."], ["ab", "bc"], ["ab"], ["b"]],
  diente: [[".aba.", "abbba", "bcbcb", ".ccc."], [".ab.", "abbc", ".cc."], ["aba", "bcb"], ["ab"], ["b"]],
};
const COLOR = {
  tulipan: ["#a82f34 #d64a42 #f07f66", "#c8961f #efc53f #fdea95", "#c04c68 #e8809a #fac0c8", "#c9bfc6 #f0e8e6 #fffdf8", "#5f3a78 #8a5aa6 #b88acb", "#c0561f #ea8038 #fbb272"],
  margarita: ["#c3c6cf #f2f0ea #ffffff"], amapola: ["#96262a #cf3b34 #f0705a"], aciano: ["#33468f #4f6cc0 #86a0e0"], diente: ["#c98a18 #f0be2e #fde071"],
};
const ALTO = { tulipan: 0.36, margarita: 0.3, amapola: 0.38, aciano: 0.36, diente: 0.17, lavanda: 0.42, vilano: 0.24 };
const CABEZA = { tulipan: 0.105, margarita: 0.1, amapola: 0.105, aciano: 0.1, diente: 0.1 };

module.exports = (b, c, noche) => {
  const flor = (h) => (noche ? c(hex(h)).map((v) => P.mix(v, [150, 170, 220], 0.06)) : c(hex(h))), paleta = Object.fromEntries(Object.entries(COLOR).map(([k, l]) => [k, l.map(flor)]));
  const hoja = c(hex("#24462f #356440 #4f8449 #79a659")), polen = c(hex("#d99a22 #f6cf52 #3a2a2e")), blanco = c(hex("#d3d9df #ffffff")), malva = c(hex("#5d4a8c #8069b4 #ac98d8"));
  const aire = (v, h, a) => (h > 0.02 ? P.mix(v, a, h) : v);
  function planta(tipo, x, y, m, h1, h2, haze = 0, cielo, tono = 0) {
    const alto = Math.round(ALTO[tipo] * m * (0.8 + h1 * 0.4)), lean = Math.round((h2 - 0.5) * alto * 0.3), cab = [x + lean, y - alto];
    for (let j = 0; j < alto; j++) b.pset(x + Math.round(lean * (j / alto) ** 1.6), y - j, aire(hoja[j < alto * 0.4 ? 1 : 2], haze, cielo));
    if (m > 20) { // hojas: anchas en el tulipán, en roseta en el diente de león, finas en el resto
      const l = tipo === "tulipan" ? alto * 0.72 : tipo === "diente" || tipo === "vilano" ? 4 : alto * 0.4;
      for (const d of [-1, 1]) for (let j = 0; j < l; j++) { const q = tipo === "diente" || tipo === "vilano" ? [d * (j + 1), Math.round(j * 0.35)] : [Math.round(d * Math.sin(j / l * 2.3) * (tipo === "tulipan" ? m * 0.055 : 2)), j]; b.pset(x + q[0], y - q[1], hoja[d < 0 ? 2 + (j > l * 0.5) : 1]); if (tipo === "tulipan" && m > 36 && j < l * 0.7) b.pset(x + q[0] - d, y - q[1], hoja[d < 0 ? 2 : 0]); }
    }
    if (tipo === "lavanda") { const l = Math.max(1, Math.round(m * 0.2)), w = m > 30 ? 1 : 0; for (let j = 0; j < l; j++) for (let i = -w; i <= w; i++) if (!(w && (j === l - 1 || j % 3 === 2) && i)) b.pset(cab[0] + i, cab[1] - j + 1, aire(malva[(i < 0 || (i + j) % 2 === 0 ? 2 : 1) - (i > 0 ? 1 : 0)], haze, cielo)); return; }
    if (tipo === "vilano") { const r = m * 0.052; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j); if (d <= r + 0.3) P.blend(b, cab[0] + i, cab[1] + j, blanco[1], d > r - 0.7 ? ((i + j) % 2 ? 0.85 : 0.5) : d < 0.6 ? 0.2 : 0.4); } return; }
    const an = Math.max(1, Math.round(m * CABEZA[tipo])), fs = FORMAS[tipo], f = fs.find((q) => q[0].length <= an) || fs[fs.length - 1], ps = paleta[tipo], p = ps[(tono + (h1 > 0.88 ? 1 : 0)) % ps.length], w = f[0].length;
    return { f, w, x: cab[0] - (w >> 1), y: cab[1] - f.length + 1, pinta: (col) => f.forEach((fila, j) => [...fila].forEach((q, i) => { if (q !== ".") b.pset(cab[0] - (w >> 1) + i, cab[1] - f.length + 1 + j, aire(q === "y" ? polen[1] : q === "Y" ? polen[0] : q === "k" ? polen[2] : (col || p)["cba".indexOf(q)], haze, cielo)); })) };
  }
  // Girasol: tallo grueso, hojas acorazonadas y pétalos en punta alrededor del disco
  function girasol(x, y, m, s, talla = 1) {
    const r = P.rng(s), alto = 1.45 * m * talla * (0.9 + r() * 0.2), R = Math.max(1.5, 0.15 * m * talla), g = m > 34 ? 1 : 0, lean = (r() - 0.5) * alto * 0.12, cx = Math.round(x + lean - R * 0.15), cy = Math.round(y - alto);
    const pet = flor("#b5741a #dd9f24 #f6c93c #fde27a"), disco = c(hex("#4a2f1e #6b4526 #956534"));
    for (let j = 0; j < alto; j++) { const px = Math.round(x + lean * (j / alto) ** 2); b.pset(px, y - j, hoja[2]); if (g) b.pset(px + 1, y - j, hoja[1]); }
    for (let k = 0; k < 6; k++) { const u = 0.12 + k * 0.135, d = k % 2 ? 1 : -1, l = R * (1.35 - u * 0.5), x0 = x + lean * u * u, y0 = y - alto * u; // hojas
      for (let i = 0; i <= l; i++) { const v = i / l, an = Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.18)) * l * 0.36, yc = y0 - l * 0.35 * Math.sin(v * 2.4); for (let q = -an; q <= an; q++) b.pset(x0 + d * (i + 1), yc + q, hoja[Math.abs(q) < 0.5 ? 3 : q < 0 ? (d < 0 ? 3 : 2) : 1]); } }
    for (let j = -Math.ceil(R + 1); j <= R + 1; j++) for (let i = -Math.ceil(R + 1); i <= R + 1; i++) {
      const d = Math.hypot(i, j * 1.06), a = Math.atan2(j, i), n = R > 4 ? 13 : 8, pico = R * (0.8 + 0.24 * Math.abs(Math.cos(a * n / 2))), luz = (-i - j) / (R * 1.5);
      if (d < R * 0.46) b.pset(cx + i, cy + j, disco[d > R * 0.34 ? 0 : (i + j) % 2 ? 1 : 2]);
      else if (d <= pico) b.pset(cx + i, cy + j, pet[P.clamp(Math.round(1.7 + luz + (Math.abs(Math.cos(a * n / 2)) > 0.6 ? 0.4 : -0.7)), 0, 3)]);
    }
  }
  // Jazmín: arbusto oscuro salpicado de estrellas blancas y capullos rosados
  function jazmin(x, base, an, alt, s, luz) {
    const r = P.rng(s), cl = []; for (let i = 0; i < an * 1.1; i++) { const u = r() * 2 - 1, h = Math.sqrt(1 - u * u * 0.9) * alt; cl.push({ x: x + u * an / 2, y: base - r() * h * 0.9, r: 2.6 + r() * 2.6, z: r() * 5 }); }
    P.foliage(b, cl, { cols: c(hex("#17321f #25492b #386338 #558049 #7b9f5c")), cell: 1.8, edge: 0.72, light: luz, seed: s, gain: 1.15 });
    for (let i = 0; i < an * alt * 0.075; i++) { const u = r() * 2 - 1, px = Math.round(x + u * an * 0.5), py = Math.round(base - 1 - r() * Math.sqrt(1 - u * u * 0.9) * alt), rosa = r() < 0.2;
      if (rosa) { b.pset(px, py, c(hex("#e6a3b4"))[0]); b.pset(px, py + 1, c(hex("#c97f98"))[0]); continue; }
      (i % 2 ? [[0, -1], [-1, 0], [1, 0], [0, 1]] : [[-1, -1], [1, -1], [-1, 1], [1, 1]]).forEach(([p, q]) => b.pset(px + p, py + q, blanco[p + q > 0 ? 0 : 1])); b.pset(px, py, i % 2 ? polen[1] : blanco[1]); }
  }
  return { planta, girasol, jazmin };
};
