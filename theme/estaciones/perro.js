// Toby, el perro de DogOs: mestizo de schnauzer, sal y pimienta, en cuatro posturas de descanso y una despierto.
// Se modela a 8x con volúmenes y mechones, y se reduce a su tamaño real en la escena
// (unos 43 píxeles por metro). Los colores se midieron en fotos del perro de verdad.
const P = require(process.env.CODIXEL || process.env.HOME + "/.claude/skills/codixel/core/pixel.js");
const hex = (s) => s.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const K = 8, LUZ = [-0.6, -0.6, 0.5];
const PELO = hex("#111215 #1d1f22 #2b2e31 #3b3e41 #4e5051 #636462 #7b7c78 #94948e #adaca5"), PARDO = hex("#2a251f #40382d #594f40");
const LANA = hex("#4a1c26 #6e2831 #933a3c #b55248 #cf7159"), CREMA = hex("#7d6650 #a98d6c #cfb48c #ead7b2");
const { cap, ell } = P, esc = (q) => (q.e ? ell(q.x * K, q.y * K, q.rx * K, q.ry * K, q.rot) : cap(q.ax * K, q.ay * K, q.bx * K, q.by * K, q.ra * K, q.rb * K));

// Una parte del cuerpo: volumen iluminado entre dos tonos y mechones en la dirección del pelo
function parte(g, formas, [lo, hi], { pal = PELO, dir = 0, largo = 2.6, pelos = 1, s = 1, dibujo } = {}) {
  const t = new P.Buf(g.w, g.h), n = 9, tono = (v) => P.ramp(pal, P.clamp(lo + (hi - lo) * v) );
  P.solid(t, formas.map(esc), Array.from({ length: n }, (_, i) => P.rgb(i * 20, 0, 0)), { k: K * 0.7, light: LUZ, ambient: 0.16, cut: 0.4 });
  const r = P.rng(s), v = (x, y) => { const c = t.get(x, y); return c >>> 24 ? (c & 255) / 160 : -1; };
  let area = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const q = v(x, y); if (q < 0) continue; area++; g.pset(x, y, dibujo ? dibujo(x / K, y / K, q) : tono(q)); }
  if (dibujo) return;
  for (let i = 0; i < (area / (K * K)) * 1.5 * pelos; i++) { // sal y pimienta: mechones claros y oscuros mezclados
    const x = r() * g.w, y = r() * g.h, q = v(Math.round(x), Math.round(y)); if (q < 0) { i -= 0.985; continue; }
    const a = dir + (r() - 0.5) * 0.7, l = largo * K * (0.6 + r() * 0.7), c = tono(q + (r() < 0.55 ? 0.27 : -0.24) * (0.6 + r()));
    for (let k = 0; k < l; k++) { const px = Math.round(x + Math.cos(a) * k), py = Math.round(y + Math.sin(a) * k + (k / l) ** 2 * 3); if (v(px, py) < 0) break; const w = K * 0.42 * (1 - k / l * 0.5); for (let d = -w; d <= w; d++) if (v(px, Math.round(py + d)) >= 0) g.pset(px, Math.round(py + d), c); }
  }
}
function reducirA(pal, g) { // cada píxel final: color medio de su celda, llevado a la paleta
  const w = g.w / K, h = g.h / K, b = new P.Buf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, s = [0, 0, 0]; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const c = g.get(x * K + i, y * K + j); if (c >>> 24) { n++; P.unpack(c).forEach((q, k) => (s[k] += q)); } }
    if (n < K * K * 0.5) continue; s = s.map((q) => q / n);
    b.pset(x, y, pal.reduce((m, p) => { const d = (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2; return d < m[0] ? [d, p] : m; }, [1e9])[1]);
  }
  return b;
}
const reducir = (g, extra = []) => reducirA([...PELO, ...extra], g);
const pon = (b, lista) => lista.forEach(([x, y, c]) => b.pset(x, y, typeof c === "string" ? hex(c)[0] : PELO[c]));
const lomo = [0.06, 0.74], claro = [0.36, 1], cara = [0.26, 0.9], negro = [0, 0.32];

// Cabeza de perfil; (x, y) es el centro del cráneo, d = 1 mira a la izquierda y -1 a la derecha
function cabeza(g, x, y, { baja = 0, s = 1, d = 1, tono = cara } = {}) {
  const c = (ax, ay, bx, by, ra, rb) => cap(x + d * ax, y + ay, x + d * bx, y + by, ra, rb), a = (q) => (d > 0 ? q : Math.PI - q);
  parte(g, [ell(x, y, 4.9, 4.4), c(-2, 1, -3.4, 1.5 + baja * 0.6, 3.3, 3)], tono, { dir: a(2.7), s });
  parte(g, [c(-3.6, 1.4 + baja, -6.2, 1.8 + baja, 2.8, 2.4)], [0.3, 0.86], { dir: a(2.7), s: s + 1 });
  parte(g, [c(-6.3, 3.6 + baja, -5.6, 6 + baja, 2.1, 1.4), c(-3.8, 3.6 + baja, -3, 5.6 + baja, 2, 1.2)], [0.46, 0.98], { dir: a(1.75), largo: 2, s: s + 2 }); // barba
  parte(g, [c(1.6, -2.3, 3, 0.8, 1.7, 2), c(3, 0.8, 2.2, 3, 1.9, 1)], negro, { dir: a(1.4), s: s + 3 }); // oreja doblada, cae hacia la mejilla
}
function rasgos(b, x, y, baja = 0, d = 1, despierto = false) { // ceja tupida, ojo, trufa y boca
  x = Math.round(x); y = Math.round(y); const p = (l) => pon(b, l.map(([i, j, c]) => [x + d * i, y + j, c]));
  p(despierto ? [[-2, 0, "#e8eef4"], [-1, 0, 0], [-2, 1, 0], [-1, 1, "#3b2618"], [-3, 0, 6], [0, 0, 6], [0, 1, 5], [-1, -1, 4], [0, -1, 4]] : [[-3, 0, 0], [-2, 1, 0], [-1, 1, 0], [0, 0, 0], [-2, 0, 3], [-1, 0, 3], [-1, -1, 4], [0, -1, 4]]);
  p([[-5, 0, 8], [-4, -1, 8], [-3, -2, 7], [-2, -2, 8], [-1, -2, 6], [-5, -1, 7], [-4, -2, 6], [-6, 1, 7], [-4, 0, 6]]);
  const n = 1 + baja; p([[-9, n - 1, 1], [-8, n - 1, 2], [-9, n, 0], [-8, n, 0], [-9, n + 1, 0], [-8, n + 1, 1], [-7, n + 2, 1], [-6, n + 3, 1], [-5, n + 3, 2]]);
  p([[-7, n, "#594f40"], [-6, n - 1, "#594f40"], [-6, n + 1, "#6b6152"], [-5, n + 1, "#594f40"]]);
}

const POSES = {
  // Verano: tendido boca abajo, patas estiradas y barbilla en la toalla
  estirado(despierto) {
    const g = new P.Buf(48 * K, 20 * K);
    parte(g, [cap(37, 14, 45, 17, 2, 1.3)], claro, { dir: 0.3, s: 3 });
    parte(g, [cap(39, 8.5, 42.6, 5.4, 1.3, 0.9)], [0.1, 0.7], { dir: -0.8, s: 4 });
    parte(g, [ell(27, 11.5, 12, 5.9), ell(19, 11.4, 6, 5.6), ell(36, 12.2, 5.6, 5.3)], lomo, { dir: 0.15, s: 5 });
    parte(g, [cap(22, 15.6, 34, 16.2, 1.7, 1.7)], [0.28, 0.8], { dir: 0.1, s: 6 });
    parte(g, [cap(34.5, 13.8, 39, 16.6, 3, 1.7), cap(38, 17, 43.5, 17.8, 1.4, 1.1)], claro, { dir: 0.4, s: 7 });
    parte(g, [cap(18, 14.6, 12, 17.3, 2.4, 1.5), cap(12, 17.4, 2.6, 18, 1.4, 1.3)], claro, { dir: 2.9, s: 8 });
    parte(g, [cap(18, 9.6, 13.5, 9.6, 4.6, 4)], [0.08, 0.7], { dir: 2.9, s: 9 });
    parte(g, [cap(16, 13, 9.5, 15.6, 2.6, 1.6)], [0, 0.4], { dir: 2.9, s: 10 });
    cabeza(g, 12, 9, { baja: 2, s: 11 });
    const b = reducir(g); rasgos(b, 12, 9, 2, 1, despierto); pon(b, [[19, 6, "#3a5c98"], [19, 7, "#3a5c98"], [20, 8, "#263e70"], [20, 9, "#263e70"], [20, 10, "#3a5c98"], [21, 11, "#263e70"], [21, 12, "#263e70"]]); return b;
  },
  // Primavera: hecho una rosca, con el hocico sobre las patas traseras (como en su foto)
  rosca(despierto, jersey) {
    const g = new P.Buf(41 * K, 24 * K);
    parte(g, [ell(20, 11.6, 15, 8.8), ell(11.5, 13.4, 8.6, 8)], [0.03, 0.64], { dir: 0.25, s: 61 });
    if (jersey) { // las franjas del punto giran con el lomo, desde el centro de la rosca
      const punto = (x, y, q) => { const a = Math.atan2(20 - y, x - 20) * 9.4, f = ((a % 4.6) + 4.6) % 4.6; return P.ramp(f < 1.2 ? CREMA : LANA, P.clamp(q * 1.12 + ((Math.floor(x) + Math.floor(y)) % 2 ? 0.04 : -0.04))); };
      parte(g, [ell(20, 11.6, 15.2, 9), ell(11.5, 13.4, 8.8, 8.2)], lomo, { dibujo: punto });
    }
    parte(g, [cap(8, 19.6, 12, 21.2, 2.2, 1.6)], [0.2, 0.75], { dir: 0.3, s: 62 });
    parte(g, [ell(29, 14.6, 8, 7.2)], [0.16, 0.86], { dir: 1, largo: 3.2, s: 63 }); // muslo, más claro
    parte(g, [cap(35, 17.6, 30, 21, 1.8, 1.4)], [0.08, 0.6], { dir: 2.4, s: 64 }); // rabo recogido
    parte(g, [cap(29, 20.2, 19, 21.2, 1.9, 1.6)], claro, { dir: 3, s: 65 });
    parte(g, [ell(10.6, 13, 5.6, 5.4)], [0.06, 0.6], { dir: 0.9, s: 66 });
    cabeza(g, 13.4, 13.6, { baja: 1.6, s: 67, d: -1, tono: [0.34, 0.96] });
    const b = reducir(g, jersey ? [...LANA, ...CREMA] : []); rasgos(b, 13, 14, 1, -1, despierto); if (!jersey) pon(b, [[11, 5, "#3a5c98"], [10, 6, "#3a5c98"], [9, 7, "#3a5c98"], [8, 8, "#263e70"], [7, 9, "#3a5c98"], [6, 10, "#263e70"], [6, 11, "#263e70"], [5, 12, "#263e70"]]); return b;
  },
  // Otoño: también en rosca, con su jersey de lana
  abrigado(despierto) { return POSES.rosca(despierto, true); },
  // De frente, asomado con la barbilla sobre las patas
  asomado(despierto) {
    const g = new P.Buf(25 * K, 20 * K);
    parte(g, [ell(12.5, 8.5, 9.4, 7.6)], [0, 0.42], { dir: 1.5, s: 51 });
    parte(g, [ell(12.5, 7.6, 5.6, 5)], cara, { dir: 1.57, s: 54 });
    parte(g, [cap(8.2, 4, 5.6, 7.4, 1.8, 1.9), cap(5.6, 7, 6, 9.4, 1.7, 1)], negro, { dir: 1.9, s: 55 }); parte(g, [cap(16.8, 4, 19.4, 7.4, 1.8, 1.9), cap(19.4, 7, 19, 9.4, 1.7, 1)], negro, { dir: 1.2, s: 56 });
    parte(g, [ell(12.5, 12.4, 4, 3.3), cap(10, 14, 9.4, 16.4, 1.7, 1.1), cap(15, 14, 15.6, 16.4, 1.7, 1.1), cap(12.5, 14, 12.5, 17, 2, 1.3)], [0.36, 0.94], { dir: 1.57, s: 57 });
    parte(g, [cap(7, 17.4, 6, 18, 2.3, 2)], claro, { dir: 1.6, s: 52 }); parte(g, [cap(18, 17.4, 19, 18, 2.3, 2)], [0.28, 0.9], { dir: 1.5, s: 53 });
    const b = reducir(g); pon(b, [[5, 19, 1], [7, 19, 1], [18, 19, 1], [20, 19, 1]]);
    pon(b, [[8, 6, 7], [9, 5, 8], [10, 6, 8], [9, 6, 8], [8, 7, 8], [15, 5, 8], [15, 6, 8], [14, 6, 8], [16, 6, 7], [16, 7, 7], [12, 4, 3], [12, 5, 3], [12, 6, 4], [12, 7, 5]]); // cejas y entrecejo
    pon(b, despierto ? [[9, 8, 0], [10, 8, "#b9c2c8"], [9, 9, "#3b2618"], [10, 9, 0], [14, 8, 0], [15, 8, "#b9c2c8"], [14, 9, "#3b2618"], [15, 9, 0], ...[[8, 8, 5], [16, 8, 5], [8, 9, 6], [16, 9, 6], [9, 10, 6], [10, 10, 6], [14, 10, 6], [15, 10, 6], [11, 8, 6], [13, 8, 6]]] // ojos marrones, con el pelo más claro alrededor
      : [[8, 8, 0], [9, 9, 0], [10, 9, 0], [11, 8, 0], [9, 8, 3], [10, 8, 3], [13, 8, 0], [14, 9, 0], [15, 9, 0], [16, 8, 0], [14, 8, 3], [15, 8, 3]]);
    pon(b, [[11, 11, 0], [12, 11, 0], [13, 11, 0], [11, 12, 1], [12, 12, 0], [13, 12, 1], [12, 13, 1], [11, 14, 2], [13, 14, 2], [12, 11, 3], [11, 10, "#594f40"], [12, 10, "#594f40"], [13, 10, "#594f40"]]);
    if (despierto) pon(b, [[11, 14, 1], [12, 14, "#3a1518"], [13, 14, 1], [11, 15, "#c4637a"], [12, 15, "#a94f66"], [13, 15, "#c4637a"], [11, 16, "#c4637a"], [12, 16, "#c4637a"], [13, 16, "#c4637a"], [12, 17, "#c4637a"]]);
    return b;
  },
  // Invierno: igual, pero despierto y con la lengua fuera
  contento() { return POSES.asomado(true); },
};
// Al respirar, el lomo sube un píxel (se repite una fila de pelo); despierto, mueve la lengua
const LOMO = { rosca: [11, 33, 8], abrigado: [11, 33, 8], estirado: [20, 35, 9] };
function inspirar(s, nombre) {
  const [x0, x1, fila] = LOMO[nombre] || [0, 0, 0], b = new P.Buf(s.w, s.h); b.px.set(s.px);
  for (let x = x0; x < x1; x++) for (let y = 1; y <= fila; y++) b.pset(x, y - 1, s.get(x, y));
  if (nombre === "contento") pon(b, [[11, 16, 7], [12, 17, 7], [13, 16, 7]]); // recoge un poco la lengua
  return b;
}
const hecho = {};
// "rosca" duerme; "rosca-despierto" es la misma postura con los ojos abiertos
module.exports = (nombre, aire = false) => { const [pose, ojos] = nombre.split("-"), s = (hecho[nombre] ??= POSES[pose](!!ojos)); return aire ? (hecho[nombre + "+"] ??= inspirar(s, pose)) : s; };
module.exports.POSES = Object.keys(POSES);
module.exports.taller = { P, K, LUZ, hex, cap, ell, esc, reducirA }; // para dibujar otros perros igual: charlotte.js
