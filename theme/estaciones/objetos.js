// Objetos de las escenas: perro, telas, parasol, cesta, faroles, canoa y caseta.
// Todos reciben `t`, que convierte un color de día en el de la hora de la escena.
const { P, W, H, hex, fino, sombra } = require("./comun");
const path = require("path");
const uno = (s) => hex(s)[0];

const sprite = (n) => P.load(path.join(__dirname, "sprites", `perro-${n}.png`));
// Pega el perro; `luz(x, y)` oscurece por zonas (p. ej. dentro de la caseta) y `ver` recorta
function perro(b, nombre, x0, y0, t, { luz, ver } = {}) {
  const s = sprite(nombre);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const c = s.get(x, y); if (!(c >>> 24) || (ver && !ver(x0 + x, y0 + y))) continue;
    const k = luz ? luz(x0 + x, y0 + y) : 1; b.pset(x0 + x, y0 + y, t(P.unpack(c).map((v) => v * k)));
  }
}
// Sombra de contacto: el borde inferior del perro proyectado sobre la tela
function apoyo(b, nombre, x0, y0, col, a = 0.5) {
  const s = sprite(nombre);
  for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) if (s.get(x, y) >>> 24) for (const [i, j, k] of [[3, 2, 1], [5, 3, 0.55]]) if (!(s.get(x + i, y + j) >>> 24)) P.blend(b, x0 + x + i, y0 + y + j, col, a * k * 0.5);
}
// Tela tendida en el suelo, en perspectiva: `dibujo(u, v)` da el color; los pliegues son bandas suaves
function tela(b, [A, B, C, D], dibujo, t, { fleco, s = 1 } = {}) {
  const xs = [A, B, C, D].map((p) => p[0]), ys = [A, B, C, D].map((p) => p[1]);
  const dentro = (x, y) => { const q = P.invBilinear(x, y, A, B, C, D); return q && q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1 ? q : null; };
  for (let y = Math.floor(Math.min(...ys)) - 1; y <= Math.max(...ys) + 3; y++) for (let x = Math.floor(Math.min(...xs)) - 4; x <= Math.max(...xs) + 4; x++) {
    const q = dentro(x, y);
    if (q) {
      const f = P.fbm(q[0] * 5 + s, q[1] * 2.2, 2, s), g = P.fbm(q[0] * 5 + s + 0.25, q[1] * 2.2 + 0.1, 2, s), k = g - f > 0.05 ? 0.86 : f - g > 0.05 ? 1.07 : 1;
      b.pset(x, y, t(dibujo(q[0], q[1]).map((v) => Math.min(255, v * k))));
    } else if (dentro(x - 1, y - 2)) P.blend(b, x, y, t([60, 48, 50]), 0.45); // grosor y sombra
    else if (fleco && (dentro(x + 2, y) || dentro(x - 2, y)) && y % 2) b.pset(x, y, t(fleco));
  }
}
const COLORES = "#d9483f #ef8a35 #f6c945 #4fa765 #2f8fb8 #7a5aa6 #e0608a".split(" ").map(uno);
const toalla = (u, v) => { // franjas a lo ancho, con ribete
  const f = u * 9, i = Math.floor(f), r = f - i, base = [uno("#1f8f98"), uno("#f7ecd2"), uno("#f2b441"), uno("#f7ecd2"), uno("#dd5a4a"), uno("#f7ecd2"), uno("#f2b441"), uno("#f7ecd2"), uno("#1f8f98")][P.clamp(i, 0, 8)];
  return v < 0.04 || v > 0.96 ? uno("#f7ecd2") : i % 2 === 0 && r > 0.44 && r < 0.56 ? P.mix(base, [255, 255, 255], 0.35) : base;
};
const escoces = (u, v) => { // manta de lana: verde botella y mostaza
  const a = (u * 6) % 1, d = (v * 4) % 1, h = (q) => q > 0.42 && q < 0.58, l = (q) => q < 0.08;
  if (u < 0.02 || u > 0.98 || v < 0.03 || v > 0.97) return uno("#d9a441");
  return h(a) && h(d) ? uno("#e6bd62") : h(a) || h(d) ? uno("#8f8440") : l(a) || l(d) ? uno("#6f3a35") : uno((Math.floor(u * 6) + Math.floor(v * 4)) % 2 ? "#2f5a4c" : "#3a6a58");
};
const cuadros = (u, v) => { // mantel de picnic: hilos que se cruzan
  if (u < 0.025 || u > 0.975 || v < 0.035 || v > 0.965) return uno("#c23b40");
  const a = Math.floor(u * 11) % 2, c = Math.floor(v * 7) % 2; return a && c ? uno("#c23b40") : a || c ? uno("#e48d86") : uno("#fbf1e4");
};
function parasol(b, x, y, xb, yb, t, { rx = 54, ry = 30, giro = -0.2 } = {}) {
  const palo = hex("#8d8a86 #cfcac0 #f4efe4"), m = 14, w = rx * 2 + m * 2, h = ry * 2 + m * 2, ca = Math.cos(giro), sa = Math.sin(giro);
  for (let i = 0; i <= 120; i++) { const u = i / 120, px = Math.round(P.lerp(x, xb, u)), py = Math.round(P.lerp(y, yb, u)); [2, 1, 0].forEach((c, k) => b.pset(px + k - 1, py, t(u < 0.16 ? P.mix(palo[c], [70, 70, 90], 0.5) : palo[c]))); }
  const gajos = 9;
  fino(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h, (g, k) => {
    for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) {
      const dx = i / k - w / 2, dy = j / k - h / 2, X = (dx * ca + dy * sa) / rx, Y = (-dx * sa + dy * ca) / ry;
      const alto = Y < 0 ? Math.sqrt(Math.max(0, 1 - Y * Y)) : 1; if (Math.abs(X) >= alto && Y < 0) continue;
      const u = P.clamp(X / alto, -0.999, 0.999), lon = Math.asin(u) / Math.PI + 0.5, q = lon * gajos, s = Math.floor(q), f = q - s, ancho = Math.sqrt(Math.max(0, 1 - u * u));
      const borde = 0.1 * ancho + 0.09 * Math.sin(Math.PI * f); // festón
      if (Math.abs(X) > 1) continue;
      if (Y > borde) continue;
      const luz = P.clamp(0.98 - (u + 0.35) ** 2 * 0.3 - (Y + 0.9) * 0.16 + (f < 0.12 ? -0.1 : f > 0.86 ? 0.07 : 0), 0.45, 1.12), banda = [0.62, 0.78, 0.9, 1, 1.1][P.clamp(Math.floor((luz - 0.45) / 0.134), 0, 4)];
      const base = COLORES[[0, 1, 2, 3, 4, 5, 6, 0, 2][s]], franja = Y > borde - 0.1 ? P.mix(base, [255, 250, 236], 0.72) : base;
      g.pset(i, j, t(franja.map((v) => Math.min(255, v * banda + (banda > 1 ? 14 : 0)))));
    }
  });
  const tx = Math.round(x + sa * ry), ty = Math.round(y - ca * ry); b.rect(tx - 1, ty - 3, tx + 1, ty + 1, t(palo[2])); b.pset(tx - 1, ty - 4, t(palo[1]));
}
function cesta(b, x, y, t) { // mimbre trenzado: tiras que pasan por encima y por debajo
  const m = hex("#5a3a22 #7f5530 #a87440 #cb985a #e6c085"), A = 30, L = 17, p = (i, j, c) => b.pset(x + i, y + j, t(c));
  for (let i = -13; i <= 13; i++) { const h = Math.round(Math.sqrt(1 - (i / 13.5) ** 2) * 14); for (let k = 0; k < 2; k++) p(A / 2 + i, -h - k, m[k ? 4 - (i > 3) - (i > 9) : 1 + (i < 0)]); }
  for (let j = 0; j < L; j++) { const e = Math.round(j / 6); for (let i = e; i < A - e; i++) {
    const col = Math.floor(i / 3), fila = Math.floor(j / 2), sobre = (col + fila) % 2, l = 3 - (i > A * 0.55) - (i > A * 0.82) - (j > L * 0.7);
    p(i, j, m[P.clamp(j < 3 ? l + 1 : sobre ? l + (j % 2 ? 0 : 1) : l - 1, 0, 4)]);
  } }
  for (let i = 1; i < A - 1; i++) { p(i, 3, m[0]); }
  for (let i = 17; i < 29; i++) for (let j = 0; j < 8 - Math.abs(i - 23) * 0.7; j++) p(i, j - 1, (Math.floor(i / 2) + Math.floor(j / 2)) % 2 ? uno("#f7ecd8") : uno("#5f93b5")); // servilleta
  for (let k = 0; k < 13; k++) for (let d = 0; d < 4; d++) p(4 + k * 0.62 + d, -1 - k * 0.8 + d * 0.55, uno(k % 4 === 2 && d < 3 ? "#f0cf94" : ["#e0aa62", "#d09650", "#bb7e40", "#94602f"][d])); // pan
}
function farolPiedra(b, x, y, t, encendido) { // tōrō: base, fuste, cámara de luz y tejado
  const g = hex("#4a4c50 #686a6c #898a88 #a9a9a2 #c8c7bb"), musgo = hex("#5b6f48 #7d9159"), fila = (j, w, k = 0) => { for (let i = -w; i <= w; i++) { const u = i / (w + 0.5), l = P.clamp(Math.round(3 - u * 1.6 + k + (P.fbm((x + i) * 0.4, (y - j) * 0.4, 2, 5) - 0.5) * 2), 0, 4); b.pset(x + i, y - j, t(g[l])); } };
  for (let j = 0; j < 3; j++) fila(j, 9 - j); for (let j = 3; j < 6; j++) fila(j, 6, j === 5 ? 1 : -1);
  for (let j = 6; j < 22; j++) fila(j, j < 8 || j > 19 ? 4 : 3); for (let j = 22; j < 25; j++) fila(j, 5 + j - 22, j === 24 ? 1 : -1);
  for (let j = 25; j < 33; j++) fila(j, 5, -0.5);
  for (let j = 26; j < 32; j++) for (let i = -3; i <= 3; i++) if (i) b.pset(x + i, y - j, encendido ? [[255, 226, 150], [255, 196, 104]][j < 28 ? 1 : 0] : t(g[0]));
  for (let j = 33; j < 41; j++) { const w = Math.round(11 - (j - 33) * 1.25); fila(j, w, j === 33 ? -2 : 0.4); }
  b.pset(x - 12, y - 34, t(g[3])); b.pset(x + 12, y - 34, t(g[1])); for (let j = 41; j < 46; j++) fila(j, j === 41 || j === 45 ? 1 : 2);
  for (let i = -8; i < 8; i++) if (P.hash(i, 4, 9) < 0.55) b.pset(x + i, y - 35 - Math.round((9 - Math.abs(i)) * 0.55), t(musgo[i < 0 ? 1 : 0]));
}
function farolillo(b, x, y, encendido, t) { // farol de mano
  const m = hex(encendido ? "#6b6660 #a39b8c #d8ccb0" : "#2b2d33 #4d5058 #7c8088"); const p = (i, j, c) => b.pset(x + i, y + j, c);
  for (let i = -3; i <= 3; i++) { p(i, 0, t(m[1])); p(i, -1, t(m[0])); p(i, -9, t(m[1])); } for (let i = -2; i <= 2; i++) p(i, -10, t(m[2])); p(0, -11, t(m[1]));
  [[-2, -12], [2, -12], [-1, -13], [0, -14], [1, -13]].forEach(([i, j]) => p(i, j, t(m[1])));
  for (let j = -8; j < -1; j++) for (let i = -3; i <= 3; i++) p(i, j, Math.abs(i) === 3 ? t(m[i < 0 ? 2 : 0]) : encendido ? (Math.abs(i) < 2 && j > -7 ? [255, 238, 176] : [255, 200, 108]) : t([190, 206, 206]));
}
function canoa(b, x0, y0, t, { farol } = {}) { // canoa caribeña de madera pintada, con dos pescadores
  const L = 50, fila = [uno("#f4c430"), uno("#f4c430"), uno("#12918f"), uno("#0f7d80"), uno("#f6efe0"), uno("#d63a36"), uno("#a82a30")];
  const quilla = (u) => 6.6 - 5.2 * Math.abs(u * 2 - 1) ** 4.2, borda = (u) => -5.2 * Math.abs(u * 2 - 1) ** 3.4 + 0.4;
  const g = (nombre, x, y, sombrero, camisa, piel) => { // sentado: sombrero de paja, camisa y brazos
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) b.pset(x + i, y - 1 - j, t(camisa.map((v) => v * (i > 2 ? 0.72 : i ? 0.92 : 1)))); 
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) b.pset(x + i, y - 6 - j, t(piel)); 
    for (let i = -2; i < 6; i++) b.pset(x + i, y - 8, t(sombrero.map((v) => v * (i > 2 ? 0.8 : 1)))); for (let i = 0; i < 4; i++) b.pset(x + i, y - 9, t(sombrero)); b.pset(x + 1, y - 10, t(sombrero)); b.pset(x + 2, y - 10, t(sombrero));
  };
  const paja = uno("#e8c987"), piel = uno("#6b4330");
  g("a", x0 + 13, y0 + 1, paja, uno("#e8734a"), piel); g("b", x0 + 32, y0 + 1, paja, uno("#f3efe2"), piel);
  b.line(x0 + 37, y0 - 5, x0 + 43, y0 + 8, t(uno("#8a5c36"))); b.line(x0 + 35, y0 - 3, x0 + 38, y0 - 3, t(piel)); // remo
  b.line(x0 + 11, y0 - 3, x0 - 6, y0 - 13, t(uno("#a87a4a"))); b.line(x0 - 6, y0 - 12, x0 - 7, y0 + 5, t(uno("#dfe7e6"))); // caña y sedal
  for (let i = 0; i <= L; i++) { const u = i / L, a = borda(u), z = quilla(u); for (let j = Math.round(a); j <= Math.round(z); j++) {
    const v = (j - a) / Math.max(1, z - a); let c = fila[P.clamp(Math.floor(v * 7), 0, 6)]; if (i % 9 === 4 && v > 0.28 && v < 0.55) c = uno("#f4c430"); // adornos
    b.pset(x0 + i, y0 + j, t(c.map((q) => q * (u > 0.8 ? 0.82 : 1)))); } }
  if (farol) { b.line(x0 + 25, y0, x0 + 25, y0 - 7, t([80, 70, 66])); b.rect(x0 + 24, y0 - 10, x0 + 27, y0 - 6, [255, 224, 146]); }
  for (let j = 1; j < 17; j++) for (let i = -2; i <= L + 2; i++) { // reflejo roto por el agua en calma
    const w = Math.round((P.fbm(i * 0.08, j * 0.9, 2, 31) - 0.5) * (2 + j * 0.7)), sy = y0 + 7 - Math.round(j * 0.95), c = b.get(x0 + i + w, sy), u = (i + w) / L;
    if (u < 0.03 || u > 0.97 || (P.fbm(i * 0.1, j * 0.85, 2, 37) < 0.36 + j * 0.012)) continue;
    P.blend(b, x0 + i, y0 + 7 + j, P.unpack(c), 0.62 - j * 0.028);
  }
}
function caseta(b, x, y, t, { luz } = {}) { // caseta nórdica: tabla roja, ribete blanco y nieve en el tejado
  const A = 64, alto = 40, pico = 28, F = 24, rojo = hex("#5d2228 #7e2f31 #9c3f3b #b55148"), blanco = hex("#b9bfcb #dfe2e6 #f6f3ec"), nieve = hex("#a9bcd6 #c9d7e8 #e6eef6 #fbfdfe");
  const p = (i, j, c) => b.pset(x + i, y - j, t(c)), M = A / 2, tejado = (i) => alto + pico * (1 - Math.abs(i - M) / (M + 5));
  for (let i = 0; i < F; i++) for (let j = 0; j < alto; j++) p(A + i, j + Math.round(i * 0.22), rojo[(j + 1) % 6 === 0 ? 0 : 1]); // pared lateral, en sombra
  for (let j = 0; j < pico + 14; j++) for (let i = M; i < A + F + 12; i++) { // agua lateral del tejado: paralelogramo macizo
    const e = (q) => M + (M + 5) * (1 - q / (pico + 6)); let k = -1; for (let q = 0; q <= F + 5; q++) { const h = j - q * 0.22; if (h >= 0 && h <= pico + 6 && Math.abs(i - q - e(h)) < 1) { k = h; break; } }
    if (k >= 0) p(i, alto - 5 + j, nieve[k < 2.5 ? 0 : P.fbm(i * 0.09, j * 0.12, 2, 4) > 0.52 ? 2 : 1]);
  }
  for (let i = 0; i < A; i++) for (let j = 0; j < tejado(i) - 1; j++) p(i, j, i % 7 === 0 ? rojo[0] : i < 2 || i > A - 3 ? blanco[i < 2 ? 2 : 1] : rojo[P.clamp(2 + (P.fbm(i * 0.7, j * 0.1, 2, 8) > 0.55) - (i > A * 0.62) - (j > tejado(i) - 7), 0, 3)]);
  const R = 23, puerta = (i, j) => { const dx = i - M + 0.5; return Math.abs(dx) < R && (j < 20 || dx * dx + (j - 20) ** 2 * 1.35 < R * R); };
  for (let i = 0; i < A; i++) for (let j = 0; j < 46; j++) if (puerta(i, j)) b.pset(x + i, y - j, luz ? P.mix([92, 54, 34], [38, 24, 28], P.clamp(j / 34)) : t(P.mix(uno("#3a2628"), uno("#1d161d"), P.clamp(j / 30)))); else if (puerta(i - 2, j) || puerta(i + 2, j) || puerta(i, j - 2)) p(i, j, blanco[i < M ? 2 : 1]);
  for (let i = -5; i < A + 5; i++) { const h = tejado(i), g = 6 + 2.4 * P.fbm(i * 0.12, 2, 2, 3); for (let j = -1; j < g; j++) p(i, h + j - 1, j < 0 ? rojo[0] : nieve[j < 1.5 ? 0 : i > M ? (j > g - 2 ? 2 : 1) : j > g - 2.4 ? 3 : 2]); if (i % 5 === 1 && P.hash(i, 3) < 0.7) for (let k = 0; k < 2 + P.hash(i, 5) * 4; k++) p(i, h - 3 - k, blanco[k ? 1 : 2]); }
  for (let i = -5; i <= 5; i++) for (let j = -2; j <= 2; j++) if ((Math.abs(j) < 2 && Math.abs(i) < 5) || (Math.abs(i) >= 3 && Math.abs(j) === 2 && Math.abs(i) < 6)) p(M + i, 53 + j, blanco[j < 0 ? 1 : 2]); // hueso
  return { puerta: (px, py) => py >= y || puerta(px - x, y - py) };
}
module.exports = { uno, sprite, perro, apoyo, tela, toalla, cuadros, escoces, parasol, cesta, farolPiedra, farolillo, canoa, caseta };
