// Objetos de las escenas: perro, telas, parasol, cesta, faroles, canoa y caseta.
// Todos reciben `t`, que convierte un color de día en el de la hora de la escena.
const { P, W, H, hex, mov, fino, sombra } = require("./comun");
const PERROS = { toby: require("./perro"), charlotte: require("./charlotte") };
const DORMIDO = { contento: "recostado", contento2: "recostado", contenta: "recostada" };
const sprite = (nombre, aire = {}) => { let [quien, pose] = nombre.split("/"); if (mov.ojos) pose = (DORMIDO[pose] || pose) + (mov.ojos === "despiertos" ? "-despierto" : ""); return PERROS[quien](pose, aire[quien]); }; // "charlotte/rosca"
const uno = (s) => hex(s)[0];

// Pega el perro; `luz(x, y)` oscurece por zonas (p. ej. dentro de la caseta) y `ver` recorta
function perro(b, nombre, x0, y0, t, { luz, ver } = {}) {
  const s = sprite(nombre, mov.aire);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const c = s.get(x, y); if (!(c >>> 24) || (ver && !ver(x0 + x, y0 + y))) continue;
    const k = luz ? luz(x0 + x, y0 + y) : 1; b.pset(x0 + x, y0 + y, t(P.unpack(c).map((v) => v * k)));
  }
}
// Sombra de contacto: el borde inferior del perro proyectado sobre la tela
function apoyo(b, nombre, x0, y0, col, a = 0.5, desde = 0) {
  const s = sprite(nombre);
  for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) if (s.get(x, y) >>> 24) for (const [i, j, k] of [[2, 1, 1], [3, 1, 0.8], [4, 2, 0.5]]) if (y0 + y + j >= desde && !(s.get(x + i, y + j) >>> 24)) P.blend(b, x0 + x + i, y0 + y + j, col, a * k * 0.5);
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
    } else if (dentro(x - 1, y - 1)) P.blend(b, x, y, t([60, 48, 50]), 0.45); // grosor y sombra
    else if (fleco && (dentro(x + 2, y) || dentro(x - 2, y)) && y % 2) b.pset(x, y, t(fleco));
  }
}
const COLORES = "#d9483f #ef8a35 #f6c945 #4fa765 #2f8fb8 #7a5aa6 #e0608a".split(" ").map(uno);
const toalla = (u, v) => { // franjas a lo ancho, con ribete
  const f = u * 9, i = Math.floor(f), r = f - i, base = [uno("#1f8f98"), uno("#f7ecd2"), uno("#f2b441"), uno("#f7ecd2"), uno("#dd5a4a"), uno("#f7ecd2"), uno("#f2b441"), uno("#f7ecd2"), uno("#1f8f98")][P.clamp(i, 0, 8)];
  return v < 0.02 || v > 0.94 ? uno("#f7ecd2") : i % 2 === 0 && r > 0.44 && r < 0.56 ? P.mix(base, [255, 255, 255], 0.35) : base;
};
const escoces = (u, v) => { // manta de lana: verde botella y mostaza
  const a = (u * 6) % 1, d = (v * 4) % 1, h = (q) => q > 0.42 && q < 0.58, l = (q) => q < 0.08;
  if (u < 0.02 || u > 0.98 || v < 0.03 || v > 0.97) return uno("#d9a441");
  return h(a) && h(d) ? uno("#e6bd62") : h(a) || h(d) ? uno("#8f8440") : l(a) || l(d) ? uno("#6f3a35") : uno((Math.floor(u * 6) + Math.floor(v * 4)) % 2 ? "#2f5a4c" : "#3a6a58");
};
const mantel = (fuerte, medio, claro) => (u, v) => { // de picnic: hilos que se cruzan
  if (u < 0.025 || u > 0.975 || v < 0.035 || v > 0.965) return uno(fuerte);
  const a = Math.floor(u * 11) % 2, c = Math.floor(v * 7) % 2; return uno(a && c ? fuerte : a || c ? medio : claro);
};
const cuadros = mantel("#c23b40", "#e48d86", "#fbf1e4"), cuadrosLila = mantel("#7d62a8", "#b9a3d3", "#f7f0f8");
const coral = (u, v) => { // la toalla de Charlotte: coral con franjas crema y ribete
  const d = Math.min(u, 1 - u); return v < 0.03 || v > 0.95 ? uno("#fbe9d0") : uno(d < 0.09 ? "#d9636b" : d < 0.15 ? "#fbe9d0" : d < 0.18 ? "#d9636b" : "#f0a58a");
};
function pelota(b, x, y, t) { // de tenis, con su costura
  const p = hex("#8c9a2e #b9c63f #d8e25c #eef29a"); [" 23 ", "2322", "1w21", " 10 "].forEach((f, j) => [...f].forEach((k, i) => k !== " " && b.pset(x + i, y + j, t(k === "w" ? [246, 246, 232] : p[+k]))));
}
// Cama de hojas secas; `delante` pinta las que tapan un poco al perro
function hojarasca(b, x, y, t, delante) {
  const r = P.rng(delante ? 5 : 9), hoja = hex("#8f3a24 #b8402a #d9622b #e8953a #f0bd55");
  for (let i = 0; i < (delante ? 40 : 430); i++) {
    const a = r() * 2 * Math.PI, d = Math.sqrt(r()), X = Math.round(delante ? x - 24 + r() * 48 : x + Math.cos(a) * d * 30), Y = Math.round(delante ? y + 1 + r() * 4 : y + Math.sin(a) * d * 7), k = P.clamp(Math.floor(r() * 5) - (!delante && Y > y + 3 ? 1 : 0), 0, 4);
    b.pset(X, Y, t(hoja[k])); if (r() < 0.6) b.pset(X + 1, Y, t(hoja[Math.max(0, k - 1)]));
  }
}
function parasol(b, x, y, xb, yb, t, { rx = 54, ry = 30, giro = -0.2 } = {}) {
  const palo = hex("#8d8a86 #cfcac0 #f4efe4"), m = 10, w = rx * 2 + m * 2, h = ry * 2 + m * 2, ca = Math.cos(giro), sa = Math.sin(giro);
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
function cesta(b, x, y, t) { // mimbre trenzado; (x, y) es la esquina superior izquierda del cuerpo
  const m = hex("#5a3a22 #7f5530 #a87440 #cb985a #e6c085"), A = 21, L = 11, p = (i, j, c) => b.pset(x + i, y + j, t(c));
  for (let k = 0; k <= 60; k++) { const a = Math.PI * k / 60, i = Math.round(A / 2 - Math.cos(a) * 8.6), h = Math.round(Math.sin(a) * 9); p(i, -h, m[a < 1.6 ? 4 : 2]); p(i, -h + 1, m[a < 1.6 ? 3 : 1]); }
  for (let j = 0; j < L; j++) { const e = Math.round(j / 5); for (let i = e; i < A - e; i++) { const l = 3 - (i > A * 0.6) - (i > A * 0.85) - (j > L * 0.7), sobre = (Math.floor(i / 2) + Math.floor(j / 2)) % 2; p(i, j, m[P.clamp(j < 2 ? l + 1 : j === 2 ? 0 : sobre ? l + 1 : l - 1, 0, 4)]); } }
  for (let i = 12; i < 20; i++) for (let j = 0; j < 5 - Math.abs(i - 15.5) * 0.6; j++) p(i, j, (i + j) % 2 ? uno("#f7ecd8") : uno("#5f93b5")); // servilleta
  for (let k = 0; k < 8; k++) for (let d = 0; d < 3; d++) p(3 + Math.round(k * 0.5) + d, -1 - k, uno(k % 3 === 1 && d < 2 ? "#f0cf94" : ["#e0aa62", "#c98a49", "#94602f"][d])); // pan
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
// Caseta nórdica: tablas de color, ribete blanco y nieve en el tejado. La de Toby es roja y con un hueso;
// la de Charlotte, amarilla, algo mayor y con su moño
const DUENO = {
  toby: { A: 46, R: 14, recto: 9, tabla: hex("#5d2228 #7e2f31 #9c3f3b #b55148") },
  charlotte: { A: 50, R: 15, recto: 10, tabla: hex("#7d5321 #a5752c #c9963c #dfb256") },
};
function caseta(b, x, y, t, { luz, de = "toby" } = {}) {
  const { A, R, recto, tabla: rojo } = DUENO[de], alto = 25, pico = 20, F = 17, blanco = hex("#b9bfcb #dfe2e6 #f6f3ec"), nieve = hex("#a9bcd6 #c9d7e8 #e6eef6 #fbfdfe");
  const p = (i, j, c) => b.pset(x + i, y - j, t(c)), M = A / 2, V = 4, tejado = (i) => alto + pico * (1 - Math.abs(i - M + 0.5) / (M + V));
  for (let i = 0; i < F; i++) for (let j = 0; j < alto; j++) p(A + i, j + Math.round(i * 0.2), rojo[(j + 1) % 5 === 0 ? 0 : 1]); // pared lateral, en sombra
  for (let j = 0; j < pico + 10; j++) for (let i = M; i < A + F + 9; i++) { // agua lateral del tejado
    const e = (q) => M + (M + V) * (1 - q / (pico + 4)); let k = -1; for (let q = 0; q <= F + 4; q++) { const h = j - q * 0.2; if (h >= 0 && h <= pico + 4 && Math.abs(i - q - e(h)) < 1) { k = h; break; } }
    if (k >= 0) p(i, alto - 4 + j, nieve[k < 2 ? 0 : P.fbm(i * 0.1, j * 0.14, 2, 4) > 0.52 ? 2 : 1]);
  }
  for (let i = 0; i < A; i++) for (let j = 0; j < tejado(i) - 1; j++) p(i, j, i % 6 === 0 ? rojo[0] : i === 1 || i === A - 1 ? blanco[i < 2 ? 2 : 1] : rojo[P.clamp(2 + (P.fbm(i * 0.7, j * 0.1, 2, 8) > 0.55) - (i > A * 0.62) - (j > tejado(i) - 6), 0, 3)]);
  const puerta = (i, j) => { const dx = i - M + 0.5; return Math.abs(dx) < R && (j < recto || dx * dx + (j - recto) ** 2 * 1.15 < R * R); };
  for (let i = 0; i < A; i++) for (let j = 0; j < 30; j++) if (puerta(i, j)) b.pset(x + i, y - j, luz ? P.mix([104, 62, 38], [40, 26, 30], P.clamp(j / 22)) : t(P.mix(uno("#3a2628"), uno("#1d161d"), P.clamp(j / 20)))); else if (puerta(i - 1, j) || puerta(i + 1, j) || puerta(i, j - 1)) p(i, j, blanco[i < M ? 2 : 1]);
  for (let i = -V; i < A + V; i++) { const h = tejado(i), g = 4.4 + 1.8 * P.fbm(i * 0.14, 2, 2, 3); for (let j = -1; j < g; j++) p(i, h + j - 1, j < 0 ? rojo[0] : nieve[j < 1 ? 0 : i > M ? (j > g - 1.6 ? 2 : 1) : j > g - 1.8 ? 3 : 2]); if (i % 4 === 1 && P.hash(i, 3) < 0.7) for (let k = 0; k < 1 + P.hash(i, 5) * 3; k++) p(i, h - 3 - k, blanco[k ? 1 : 2]); }
  if (de === "charlotte") ["rg...gr", "rggoggr", "gg.o.gg"].forEach((f, j) => [...f].forEach((k, i) => k !== "." && p(M - 3 + i, 35 - j, uno({ r: "#a63a4c", g: "#842338", o: "#5e1626" }[k]))));
  else [[-4, 1], [-4, -1], [4, 1], [4, -1], [-3, 1], [-3, 0], [-3, -1], [3, 1], [3, 0], [3, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]].forEach(([i, j]) => p(M + i, 34 + j, blanco[j < 0 ? 1 : 2])); // hueso
  return { ancho: A, puerta: (px, py) => py >= y || puerta(px - x, y - py) };
}
module.exports = { uno, sprite, perro, apoyo, tela, toalla, coral, cuadros, cuadrosLila, escoces, pelota, hojarasca, parasol, cesta, farolPiedra, farolillo, canoa, caseta };
