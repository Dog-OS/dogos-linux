// Charlotte y Toby para el menú de arranque: los de invierno (theme/estaciones), con 1,5 veces más celdas.
// No se amplía ningún sprite: es el mismo modelo, con sus mismas semillas, reducido a una celda más fina, así que cada mechón
// cae donde caía. Encima, la cara se pone a mano celda a celda, con las medidas de invierno por 1,5. Uso: node perros.js salida.png
const { P, K, LUZ, hex, cap, ell, reducirA } = require("../../theme/estaciones/perro").taller;
const E = 1.5, M = K * E; // M: píxeles del modelo por unidad de los de invierno; K: píxeles del modelo por celda
const PELO = hex("#111215 #1d1f22 #2b2e31 #3b3e41 #4e5051 #636462 #7b7c78 #94948e #adaca5");
const MIEL = hex("#4a2a1c #6b3f26 #8a5632 #a86f42 #c08a58 #d4a470 #e6bf8c"), BLANCO = hex("#6d6668 #8f8785 #aea59f #cbc3ba #e2dbd0 #f3eee4 #fdfaf3");
const TELA = { r: "#a63a4c", g: "#842338", o: "#5e1626" };
const col = (c) => P.col(typeof c === "string" ? hex(c)[0] : c), lleno = (b, x, y) => b.get(x, y) >>> 24 > 0;
const pon = (b, l) => l.forEach(([x, y, c]) => b.pset(x, y, col(c)));
const sobre = (b, l) => pon(b, l.filter(([x, y]) => lleno(b, x, y))); // solo donde ya hay perro
// Dibujo en letras: (x, y) es la esquina; un punto deja lo que hay y un guion bajo lo borra
const letras = (b, x, y, filas, tinta) => filas.forEach((f, j) => [...f].forEach((k, i) => (k === "_" ? b.pset(x + i, y + j, 0) : tinta[k] && pon(b, [[x + i, y + j, tinta[k]]]))));
const esc = (q) => (q.e ? ell(q.x * M, q.y * M, q.rx * M, q.ry * M, q.rot) : cap(q.ax * M, q.ay * M, q.bx * M, q.by * M, q.ra * M, q.rb * M));
const flecos = (l) => l.map(([x, y, dx, dy, w = 1]) => cap(x, y, x + dx, y + dy, w, 0.25));

// Cómo cae el pelo de cada uno en invierno: pasos de luz, cantidad, contraste y grosor de los mechones
const LACIO = { n: 12, tope: 220, amb: 0.2, cuantos: 1.1, sube: [0.5, 0.13], baja: 0.15, giro: 0.6, medio: 0.21, punta: 0.6, cae: 4 };
const DURO = { n: 9, tope: 160, amb: 0.16, cuantos: 1.5, sube: [0.55, 0.27], baja: 0.24, giro: 0.7, medio: 0.42, punta: 0.5, cae: 3, plus: 0.6 };
const dentro = (m, x, y) => m.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (P.fbm(x * 0.55, y * 0.55, 3, 7) - 0.5) * 0.9 < 1);
// Una parte del cuerpo: volumen iluminado y mechones en la dirección del pelo
function parte(g, formas, [lo, hi], { pal, manchas = [], dir = 0, largo = 3, s = 1, p = LACIO } = {}) {
  const t = new P.Buf(g.w, g.h); P.solid(t, formas.map(esc), Array.from({ length: p.n }, (_, i) => P.rgb(i * 20, 0, 0)), { k: M * 0.7, light: LUZ, ambient: p.amb, cut: 0.4 });
  const v = (x, y) => { const c = t.get(x, y); return c >>> 24 ? (c & 255) / p.tope : -1; }, tono = (x, y, q) => P.ramp(dentro(manchas, x / M, y / M) ? MIEL : pal, P.clamp(lo + (hi - lo) * q)), r = P.rng(s);
  let area = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const q = v(x, y); if (q >= 0) { area++; g.pset(x, y, tono(x, y, q)); } }
  for (let i = 0; i < (area / (M * M)) * p.cuantos; i++) {
    const x = Math.round(r() * g.w), y = Math.round(r() * g.h), q = v(x, y); if (q < 0) { i -= 0.985; continue; }
    const a = dir + (r() - 0.5) * p.giro, l = largo * M * (0.6 + r() * 0.7), c = tono(x, y, q + (r() < p.sube[0] ? p.sube[1] : -p.baja) * ((p.plus ?? 0.5) + r()));
    for (let k = 0; k < l; k++) { const X = Math.round(x + Math.cos(a) * k), Y = Math.round(y + Math.sin(a) * k + (k / l) ** 2 * p.cae * E); if (v(X, Y) < 0) break; const w = M * p.medio * (1 - (k / l) * p.punta); for (let j = -w; j < w; j++) if (v(X, Math.round(Y + j)) >= 0) g.pset(X, Math.round(Y + j), c); }
  }
}
// El modelo se dibuja en un lienzo de las medidas de invierno (así los sorteos coinciden) y se reduce entero a la cuadrícula
function modelo(w, h, pal, dibuja) {
  const g = new P.Buf(w * M, h * M); dibuja(g);
  const o = new P.Buf(Math.ceil(w * E) * K, Math.ceil(h * E) * K); o.sprite(g, 0, 0); return reducirA(pal, o);
}

// Antes de la cara: tapa los huecos de una celda y quita las motas sueltas de una familia de tonos dentro de la otra
const VECINAS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function limpia(b, [de, a] = [[], 0], desde = 0) {
  const o = new P.Buf(b.w, b.h); o.px.set(b.px); const T = de.map(col), luz = (c) => P.unpack(c).slice(0, 3).reduce((s, v) => s + v, 0);
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) {
    const v = VECINAS.map(([i, j]) => o.get(x + i, y + j)).filter((c) => c >>> 24);
    if (!lleno(o, x, y)) { if (v.length >= 3) b.pset(x, y, v.sort((p, q) => luz(p) - luz(q))[1]); }
    else if (v.length < 2) b.pset(x, y, 0);
    else if (x >= desde && T.includes(o.get(x, y)) && v.filter((c) => T.includes(c)).length < 2) b.pset(x, y, col(a));
  }
  return b;
}

// ---- Charlotte: la pose «contenta» de charlotte.js
function charlotte(conCara = true) {
  const B = { pal: BLANCO }, C = { pal: MIEL }, X = 16, Y = 9.4;
  const b = modelo(37, 29, [...MIEL, ...BLANCO], (g) => {
    parte(g, [cap(28.6, 12, 31.4, 8.8, 2.1, 1.8), ...flecos([[31, 8.6, 1.8, 2.4], [30, 10.4, 2.2, 2.2], [31.4, 7.8, 0.8, -1.8]])], [0.4, 1], { ...B, dir: 1, s: 60 }); // cola
    parte(g, [ell(22.8, 14.6, 8.6, 8.4)], [0.26, 0.9], { ...B, manchas: [[24.4, 9, 7.6, 5.6], [31, 16, 3, 4]], dir: 0.7, largo: 3.2, s: 61 }); // cuerpo, detrás
    parte(g, [ell(27.8, 20, 5.2, 5.2)], [0.3, 0.92], { ...B, manchas: [[28.6, 16, 5.4, 4.2]], dir: 1.3, largo: 3, s: 66 }); // anca, apoyada
    parte(g, [cap(25.6, 25.2, 29.6, 25.4, 1.8, 1.9), ell(30.4, 25.3, 2, 1.7)], [0.4, 0.98], { ...B, dir: 0.1, largo: 2, s: 67 }); // pata trasera, recogida
    parte(g, [ell(16, 18.8, 9, 7.6), ...flecos([[8.4, 15, -1.6, 2.6], [23.6, 15, 1.6, 2.6]])], [0.34, 1.02], { ...B, dir: 1.57, largo: 3.6, s: 62 }); // pecho en el suelo
    parte(g, [cap(9.8, 20.4, 8.4, 24, 2.7, 2.3), cap(8.2, 25, 8, 25.8, 2.5, 2.2)], [0.54, 1.08], { ...B, dir: 1.7, s: 63 });
    parte(g, [cap(22.2, 20.4, 23.6, 24, 2.7, 2.3), cap(23.8, 25, 24, 25.8, 2.5, 2.2)], [0.42, 1.02], { ...B, dir: 1.4, s: 64 });
    parte(g, [ell(16, 16, 5.6, 5), ...flecos([[12.6, 18.6, -0.2, 3], [15, 19.8, 0, 3], [17.4, 19.8, 0, 3], [19.6, 18.6, 0.2, 3]])], [0.52, 1.06], { ...B, dir: 1.57, largo: 3.4, s: 65 }); // pechera
    parte(g, [ell(X, Y, 6.4, 5.4), cap(X - 3.4, Y + 2.6, X + 3.4, Y + 2.6, 3.4, 3.4)], [0.42, 0.92], { ...C, dir: 1.57, largo: 2, s: 70 }); // cabeza
    parte(g, [cap(X, Y - 5, X, Y - 1, 2.1, 1.1), cap(X, Y - 1, X, Y + 3, 1.1, 2)], [0.62, 1.05], { ...B, dir: 1.57, largo: 1.6, s: 71 }); // franja
    parte(g, [ell(X, Y + 4.6, 3.2, 2.7)], [0.55, 1.05], { ...B, dir: 1.57, largo: 1.4, s: 72 }); // hocico
    for (const d of [-1, 1]) parte(g, [cap(X + d * 4.4, Y - 4.2, X + d * 7.6, Y - 2, 1.7, 1.9), cap(X + d * 7.6, Y - 1.4, X + d * 8.2, Y + 1.8, 1.9, 1), ...flecos([[X + d * 8.6, Y - 0.6, d, 2.8], [X + d * 7.2, Y + 1, d * 0.2, 2.8]])], d < 0 ? [0.16, 0.66] : [0.08, 0.56], { ...C, dir: 1.57 - d * 0.2, largo: 2.2, s: 74 + d }); // orejas
  });
  limpia(b, [MIEL, BLANCO[3]], 36); limpia(b);
  for (let x = 19; x < 31; x++) for (let y = 40; y < b.h; y++) b.pset(x, y, 0); // la barriga acaba recta en el suelo
  if (!conCara) return b;
  const A = 24, [m, w] = [MIEL, BLANCO]; // A: columna del eje; ojos, trufa y lengua se centran en ella
  // Ojos de 3x3 (2x2 en invierno), con el brillo arriba a la izquierda y la ceja suave encima
  for (const x of [A - 6, A + 4]) letras(b, x, 11, [x < A ? "hii" : "iih", "...", "...", "Boo", "ooo", "occ"], { B: "#fdfaf3", o: "#1d1412", c: "#33201a", i: m[2], h: m[3] });
  // Trufa 5x3, boca de una sola línea que sube en las comisuras y lengua 5x4
  letras(b, A - 5, 18, [
    "...tHNNn...",
    "...nnnnk...",
    "...wkKkv...",
    "...wwbwv...",
    ".b.wwbwv.b.",
    "..bbbrbbb..",
    "...lLrLd...",
    "...lLmLd...",
    "...LLmLd...",
    "....LLd....",
  ], { t: "#7c4d49", H: "#a0706a", N: "#7c4d49", n: "#6a4038", k: m[0], K: "#5a3433", b: "#6a4038", r: "#9c4458", L: "#c4637a", l: "#cf7288", d: "#b2566d", m: "#a94f66", w: w[5], v: w[4] });
  pon(b, [[21, 17, m[5]], [27, 18, m[5]], [26, 15, m[6]]]); // pecas de la cara
  sobre(b, [[17, 24, w[5]], [18, 24, w[5]], [19, 24, w[4]], [20, 24, w[3]], [21, 24, w[2]], [27, 24, w[1]], [28, 24, w[2]], [29, 24, w[2]], [30, 24, w[2]], [31, 23, w[2]], [21, 25, w[3]], [27, 25, w[2]], [28, 25, w[3]]]); // sombra de la barbilla
  pon(b, [[13, 6, m[4]], [12, 7, m[4]], [13, 7, m[3]], [15, 7, m[3]], [16, 7, m[2]], [11, 8, m[4]], [10, 8, m[4]], [37, 8, m[1]], [20, 6, m[5]], [27, 6, m[4]], [34, 6, m[2]], [33, 7, m[2]], [34, 7, m[2]], [36, 6, m[2]], [36, 7, m[2]], [37, 7, m[1]], [31, 36, w[2]]]); // la oreja asoma bajo el lazo
  // Anca: la miel baja en punta por el muslo, más clara arriba a la izquierda y en sombra junto a la pata
  letras(b, 37, 23, [
    "llighhgggi___",
    "llighhhggii__",
    "flgghhhgggi__",
    "flgghhhgggii_",
    "fflgghhgggii_",
    "fflggggggiii_",
    "ffflmggggiii_",
    "fffffmgggiii_",
    "llffffmggiip_",
    "llffffllmip__",
    "lffffflllpp__",
    "lllfffllllp__",
  ], { f: w[4], l: w[3], p: w[2], h: m[5], g: m[4], i: m[3], m: m[6] });
  pon(b, [[46, 38, w[1]], [46, 39, w[1]], [47, 39, w[3]], [44, 39, w[2]]]); // dedos de la pata trasera
  for (const x of [14, 35]) letras(b, x - 5, 3, ["rrg.....grr", "rrgg...ggrr", "rrggoooggrr", "gggg.o.gggg", "ggg..o..ggg"], TELA); // lazos
  // Patas: el borde de dentro un tono más oscuro, los dedos y sus pecas
  sobre(b, [[17, 31, 3], [17, 32, 3], [17, 33, 3], [16, 34, 3], [16, 35, 2], [16, 36, 2], [31, 30, 3], [31, 31, 2], [31, 32, 2], [31, 33, 2], [31, 34, 2], [31, 35, 2], [31, 36, 2], [11, 40, 3], [11, 41, 1], [14, 40, 3], [14, 41, 1], [34, 40, 2], [34, 41, 1], [37, 40, 2], [37, 41, 1]].map(([x, y, k]) => [x, y, w[k]]));
  sobre(b, [[12, 35, m[6]], [14, 38, m[6]], [36, 34, m[6]]]);
  return b;
}

// ---- Toby: la cara de «contento» de perro.js, con las orejas dobladas y las cejas del menú, sobre la pose de Charlotte
// Media cara en letras, de fuera hacia el eje; la otra mitad es su espejo, un tono más oscura porque la luz viene de la izquierda
const espejo = { l: "L", L: "d" };
const media = (b, eje, y, filas, tinta) => filas.forEach((f, j) => [...f].forEach((k, i) => { if (!tinta[k]) return; const d = f.length - 1 - i, o = /[2-9]/.test(k) ? String(k - 1) : espejo[k] ?? k; pon(b, [[eje - d, y + j, tinta[k]]]); if (d) pon(b, [[eje + d, y + j, tinta[o]]]); }));
function toby(conCara = true) {
  const D = { pal: PELO, p: DURO }, X = 14;
  const cabeza = new P.Buf(27 * M, 20 * M);
  for (const d of [-1, 1]) parte(cabeza, [cap(12.5 + d * 4.8, 4.9, 12.5 + d * 7.8, 6, 1.7, 2), cap(12.5 + d * 8.1, 6.4, 12.5 + d * 8.4, 10.6, 2, 1.2)], d < 0 ? [0.08, 0.5] : [0.02, 0.36], { ...D, dir: 1.57 + d * 0.2, s: 55 + d }); // orejas: nacen altas, doblan y cuelgan
  parte(cabeza, [ell(12.5, 7.4, 6, 5.2), ...flecos([[8.6, 4.2, -0.8, -0.8, 1.2], [10.6, 3.2, -0.4, -0.8, 1.3], [12.8, 3, 0.2, -0.7, 1.5], [15, 3.4, 0.6, -0.8, 1.2]])], [0.26, 0.9], { ...D, dir: 1.57, s: 54 });
  parte(cabeza, [ell(12.5, 12, 4.6, 3.6), ...flecos([[9, 13, -0.8, 2.4, 1.2], [10.8, 14, -0.3, 2.8, 1.3], [12.5, 14.4, 0, 3, 1.3], [14.2, 14, 0.3, 2.8, 1.3], [16, 13, 0.8, 2.4, 1.2]])], [0.4, 0.98], { ...D, dir: 1.57, s: 57 }); // hocico y barba
  const b = modelo(35, 27, PELO, (g) => {
    parte(g, [cap(26.6, 13, 29, 10.4, 1.7, 1.5), cap(29, 10.4, 29.8, 7.6, 1.4, 0.7)], [0.16, 0.68], { ...D, dir: -1, largo: 2.4, s: 8 }); // cola
    parte(g, [ell(21, 14.6, 8.8, 7.4)], [0.1, 0.62], { ...D, p: { ...DURO, sube: [0.55, 0.16], baja: 0.15 }, dir: 0.7, largo: 3.2, s: 5 }); // cuerpo, detrás
    parte(g, [ell(26, 18.8, 4.8, 5.2)], [0.2, 0.74], { ...D, p: { ...DURO, sube: [0.55, 0.18], baja: 0.16 }, dir: 1.3, largo: 3, s: 6 }); // anca, apoyada
    parte(g, [cap(23.6, 24.2, 27.4, 24.4, 1.8, 1.8), ell(28.2, 24.3, 2, 1.6)], [0.34, 0.92], { ...D, dir: 0.1, largo: 2, s: 7 }); // pata trasera, recogida
    parte(g, [ell(X, 18, 8, 6.8)], [0.02, 0.46], { ...D, dir: 1.5, s: 51 }); // pecho en el suelo
    parte(g, [cap(X - 5.8, 18.6, X - 7, 22, 2.5, 2.2), cap(X - 7.2, 23, X - 7.4, 23.8, 2.3, 2), ell(X - 7.5, 24.2, 2.9, 1.7)], [0.36, 1], { ...D, dir: 1.6, s: 52 });
    parte(g, [cap(X + 5.8, 18.6, X + 7, 22, 2.5, 2.2), cap(X + 7.2, 23, X + 7.4, 23.8, 2.3, 2), ell(X + 7.5, 24.2, 2.9, 1.7)], [0.28, 0.9], { ...D, dir: 1.5, s: 53 });
    parte(g, [ell(X - 0.4, 15.2, 6.4, 4.2), ...flecos([[X - 4, 17.6, -0.6, 2.2, 1.2], [X + 4, 17.6, 0.6, 2.2, 1.2]])], [0, 0.22], { ...D, dir: 1.57, s: 50 }); // sombra bajo la barba
    g.sprite(cabeza, 1 * M, 0);
  });
  limpia(b);
  if (!conCara) return b;
  const tinta = { 9: "#c4c3bb", B: "#e4eaee", c: "#4a3020", C: "#33211a", p: "#594f40", q: "#6b6152", R: "#3a1518", l: "#cf7288", L: "#c4637a", m: "#a94f66", d: "#b2566d" };
  PELO.forEach((c, k) => (tinta[k] = c));
  media(b, 20, 4, [ // de x = 10 al eje, x = 20
    ".......5674",
    "......46753",
    "....4456753",
    "....5678754", // cejas largas y claras, que caen hacia fuera
    "...57899865",
    "..478998765",
    "..589987666",
    "..478323566",
    "..354000566",
    "..344000567",
    "..3450cC6qq",
    "...456677qp",
    "...56788111", // trufa de 5 celdas, como la de Charlotte
    "..568998000",
    "..678919800",
    "..679991870", // sonrisa corta, que sube en las comisuras
    "..578887114",
    "...78899lLm",
    "..568788lLm",
    "...578887LL",
    "...46788788",
    "....5678787",
    ".....567876",
    "......55767",
    ".......4.65",
  ], tinta);
  // El hocico, un tono por debajo de las cejas, como en invierno; dos en lo más claro del lado en sombra
  const tonos = [...PELO, tinta[9]].map(col);
  for (let y = 16; y < 29; y++) for (let x = 11; x < 30; x++) { const k = tonos.indexOf(b.get(x, y)); if (k > 5) b.pset(x, y, tonos[k - (x > 20 && k > 7 ? 2 : 1)]); }
  pon(b, [[16, 18, PELO[3]], [24, 18, PELO[3]]]); // comisuras suaves
  pon(b, [[16, 12, tinta.B], [24, 12, tinta.B], [18, 16, "#59616c"], [19, 16, "#59616c"], [18, 17, "#39404a"], [20, 20, tinta.R]]); // brillos
  // Juntas: separan la mejilla de la oreja y el lomo, y la pata del anca. En el pecho, sin motas
  for (let y = 13; y < 20; y++) [2, 1, 1, 2].forEach((k, i) => pon(b, [[28 + i, y, PELO[k]]]));
  for (let y = 23; y < 35; y++) pon(b, [[33, y, PELO[1]], [34, y, PELO[y < 33 ? 3 : 2]]]);
  for (let y = 28; y < 37; y++) for (let x = 16; x < 27; x++) if (b.get(x, y) === col(PELO[0])) b.pset(x, y, col(PELO[1]));
  sobre(b, [[8, 37, 3], [8, 38, 1], [11, 37, 3], [11, 38, 1], [30, 37, 2], [30, 38, 0], [33, 37, 1], [33, 38, 0]].map(([x, y, k]) => [x, y, PELO[k]])); // dedos
  return b;
}
module.exports = { toby, charlotte, E };
if (require.main === module) P.save(P.sheet([{ buf: charlotte(), label: "charlotte", scale: 14 }, { buf: toby(), label: "toby", scale: 14 }]), process.argv[2]);
