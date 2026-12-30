// Piezas que comparten las cuatro estaciones: luz, noche, cielo, relieve, nubes y pinos.
const P = require("../nucleo/pixel.js");
const W = 384, H = 216;
const LUZ = [-0.6, -0.6, 0.5]; // una sola luz para todo: arriba a la izquierda

const hex = (s) => s.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const rampa = (n, o) => P.hueRamp(n, o).map(P.unpack);

// La noche usa el mismo dibujo. Lo claro sigue claro (luz de luna) y lo oscuro se hunde;
// cada color conserva parte de su tono y vira al azul.
const nocturno = (c, k = 1, frio = 0.55) => {
  const l = Math.max(0.02, (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255), g = (0.055 + 0.56 * l ** 1.45) * k;
  return P.mix(c.map((v) => v * (g / l)), [0.64, 0.9, 1.22].map((v) => v * g * 255), frio).map((v) => Math.min(255, Math.round(v)));
};
// Momentos del día. Las escenas aceptan también true (noche) y false (día), como antes.
const momento = (m) => (m === true ? "noche" : m || "dia");
// Los siete dibujos de cada escena. La noche a secas es la de luna llena; leerMomento("noche_nueva") da ["noche", "nueva"]
const NOMBRES = ["amanecer", "dia", "atardecer", "noche", "noche_nueva", "noche_creciente", "noche_menguante"];
const leerMomento = (nombre) => { const [m, fase = "llena"] = nombre.split("_"); return [m, fase]; };
// Sol bajo: lo claro toma el color del sol y lo oscuro el del cielo; `velo` es la bruma que lo aclara todo
const SOL = {
  amanecer: { claro: [1.0, 0.9, 0.87], oscuro: [0.92, 0.9, 1.06], velo: [240, 214, 216], k: 0.1 },
  atardecer: { claro: [0.94, 0.72, 0.65], oscuro: [0.68, 0.5, 0.74], velo: [120, 70, 110], k: 0.07 },
};
// luz(momento)(color, fuerza): el tono de la hora. De día no toca nada; con fuerza 0.5, para perros y objetos, solo tiñe
const luz = (m, propia) => { // `propia`: el sol bajo de cada estación, si no es el de la playa
  const q = SOL[m] && (propia || SOL[m]); if (m === "noche") return (c) => nocturno(c, 1.08); if (!q) return (c) => c;
  return (c, f = 1) => { const l = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; return P.mix(c, P.mix(c.map((v, i) => v * (q.oscuro[i] + (q.claro[i] - q.oscuro[i]) * l)), q.velo, q.k), f).map((v) => Math.min(255, Math.round(v))); };
};
// Más pasos de color en el cielo: las franjas dejan de verse duras
const cielos = (b, cols, y1) => P.sky(b, { cols: Array.from({ length: 13 }, (_, i) => P.ramp(cols, i / 12)), y1, dither: 0.6 });

const cordillera = (base, alto, paso, s) => (x) => {
  let v = 0, a = 0.6, f = 1 / paso;
  for (let i = 0; i < 4; i++) { v += (1 - Math.abs(2 * P.noise(x * f, 3.3, s + i * 9) - 1)) * a; a *= 0.42; f *= 2.1; }
  return base - alto * v;
};
const loma = (base, alto, paso, s) => (x) => base - alto * (P.fbm(x / paso, 1.7, 2, s) - 0.5) * 2;

function monte(b, cresta, hasta, cols, { nieve, cota = 0, s = 1, relieve = 5 } = {}) {
  // Aristas que bajan desde la cresta: el relieve, no el color, separa luz y sombra
  const h = (x, y) => {
    const d = y - cresta(x), w = (P.fbm(x * 0.03, y * 0.03, 2, s + 40) - 0.5) * 16;
    const r = 1 - Math.abs(2 * P.fbm((x + w) * 0.045 + d * 0.008, y * 0.018, 3, s + 20) - 1);
    return r * 2.4 + P.fbm(x * 0.14, y * 0.12, 2, s + 30) * 0.4 - d * 0.004;
  };
  const dentro = (x, y) => y >= cresta(x) && y < hasta;
  const o = { height: h, relief: relieve, light: LUZ, ambient: 0.34, y0: 0, y1: hasta, gain: 1.12 };
  P.surface(b, { ...o, cols, mask: dentro });
  if (nieve) P.surface(b, { ...o, cols: nieve, gain: 1.25, mask: (x, y) => dentro(x, y) && y - cresta(x) * 0.35 < cota + (P.fbm(x * 0.09, y * 0.05, 3, s + 50) - 0.5) * 34 });
}

function terreno(b, borde, cols, { s = 1, sx = 0.02, sy = 0.07, relieve = 5, x0 = 0, x1 = W, gain = 1.1, dither = 0.15 } = {}) {
  const h = (x, y) => P.fbm(x * sx, y * sy, 3, s) * 2 + P.fbm(x * sx * 4, y * sy * 3, 2, s + 7) * 0.25;
  P.surface(b, { height: h, cols, relief: relieve, light: LUZ, ambient: 0.4, gain, dither, mask: (x, y) => x >= x0 && x < x1 && y >= borde(x) });
}

function astro(b, x0, y0, r, col, halo) {
  for (let y = y0 - r * 4; y <= y0 + r * 4; y++) for (let x = x0 - r * 4; x <= x0 + r * 4; x++) {
    const d = Math.hypot(x - x0, y - y0);
    if (d <= r + 0.2) b.pset(x, y, col);
    else P.blend(b, x, y, halo, [0, 0.07, 0.16, 0.28][P.band(P.clamp(1 - (d - r) / (r * 3)) ** 1.6, 4, x, y)]);
  }
}
function estrellas(b, s, n, hasta) {
  const r = P.rng(s);
  for (let i = 0; i < n; i++) { const x = r() * W, y = r() ** 1.4 * hasta, v = r(); P.blend(b, x, y, [226, 234, 248], v < 0.7 ? 0.3 : v < 0.93 ? 0.6 : 1); }
}
// Las cuatro lunas del hemisferio norte. `lado`: 1 iluminada a la derecha, -1 a la izquierda, 0 entera; `corte`: dónde
// cae el límite de la sombra, de 0 (cuarto) a 1 (nada); `halo` y `brillo`, su luz en el cielo y en el agua
const FASES = {
  nueva: { lado: 1, corte: 1, halo: 0, brillo: 0.12, estrellas: 110 },
  creciente: { lado: 1, corte: 0.36, halo: 0.6, brillo: 0.52 },
  llena: { lado: 0, halo: 1, brillo: 0.76 },
  menguante: { lado: -1, corte: 0.36, halo: 0.6, brillo: 0.52 },
};
// `ceniza`: el tono de la parte en sombra. `fondo(y)` es el color del cielo: la parte en sombra es ese color algo aclarado, y es opaca
function luna(b, x0, y0, r, fase, fondo, col = [245, 241, 226], halo = [124, 156, 200], ceniza = [138, 160, 196]) {
  const q = FASES[fase], R = r * (q.halo < 1 ? 2.8 : 4), giro = q.lado * 0.3;
  for (let y = y0 - r * 4; y <= y0 + r * 4; y++) for (let x = x0 - r * 4; x <= x0 + r * 4; x++) {
    const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy);
    if (d > r + 0.2) { // el halo sale de la parte iluminada
      const e = Math.hypot(dx - q.lado * r * 0.35, dy); if (q.halo) P.blend(b, x, y, halo, [0, 0.07, 0.16, 0.28][P.band(P.clamp(1 - (e - r) / (R - r)) ** 1.6, 4, x, y)] * q.halo);
      continue;
    }
    const mancha = P.fbm((dx + 74) * 0.2, (dy + 46) * 0.2, 2, 8) > 0.56, sombra = P.mix(fondo(y), ceniza, mancha ? 0.1 : 0.16);
    // Coordenadas inclinadas: la luz viene un poco de abajo, de donde está el sol
    const u = (dx * Math.cos(giro) + dy * Math.sin(giro)) * q.lado, v = -dx * Math.sin(giro) + dy * Math.cos(giro);
    const clara = !q.lado || (q.corte < 1 && u > q.corte * Math.sqrt(Math.max(0, (r + 0.2) ** 2 - v * v)));
    const filo = q.corte === 1 && d > r - 0.75;
    b.pset(x, y, clara ? (mancha ? P.mix(col, halo, q.lado ? 0.12 : 0.28) : col) : filo ? P.mix(sombra, [168, 188, 218], u > 0 ? 0.38 : 0.08) : sombra);
  }
}
// Cielo de noche: con luna nueva se ven más estrellas
const cieloEstrellado = (b, s, n, hasta, fase) => { estrellas(b, s, n, hasta); if (FASES[fase]?.estrellas) estrellas(b, 33, FASES[fase].estrellas, 56); };
// Bruma en bandas alrededor de la fila `y`, más densa a trozos
function bruma(b, y, arriba, abajo, col, fuerza, s) {
  for (let j = y - arriba; j <= y + abajo; j++) for (let x = 0; x < W; x++) {
    const v = 1 - (j < y ? (y - j) / arriba : (j - y) / abajo);
    P.blend(b, x, j, col, [0, 0.25, 0.5, 0.75, 1][P.band(P.clamp(v + (P.fbm(x * 0.015, j * 0.09, 2, s) - 0.5) * 0.6 * Math.min(1, v * 3)), 5, x, j, 0.3)] * fuerza);
  }
}
// Cúmulo: burbujas de aire con base plana, iluminadas como un cuerpo
function cumulo(b, x, base, ancho, cols, s, haze = 0, hazeCol) {
  const r = P.rng(s), cl = [], n = Math.round(ancho / 3.2);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, k = Math.sqrt(1 - u * u), rad = 2.5 + k * ancho * 0.1 * (0.6 + r() * 0.6);
    cl.push({ x: x + u * ancho / 2, y: base - r() * k * ancho * 0.17 - rad * 0.3, r: rad, z: r() * 4 });
  }
  const t = new P.Buf(W, H);
  P.foliage(t, cl, { cols, haze, hazeCol, cell: 7, edge: 2, ambient: 0.5, light: LUZ, shadowDist: 3, seed: s, gain: 1.25 });
  for (let y = 0; y < base; y++) for (let i = 0; i < W; i++) { const c = t.get(i, y); if (c >>> 24) b.pset(i, y, c); }
}
// Pino con nieve en montones: ramas macizas y, encima, manchas grandes en la cara iluminada
function pinoNevado(b, o, nieve) {
  const t = new P.Buf(W, H), g = o.h > 60;
  P.conifer(t, { edge: 0.94, cell: g ? 2.6 : 1.9, ...o });
  const claro = o.cols.slice(2).map((c) => P.col(o.haze ? P.mix(c, o.hazeCol, o.haze) : c));
  const manto = nieve.map((c) => (o.haze ? P.mix(c, o.hazeCol, o.haze * 0.7) : c)), f = g ? 1 : 1.35, punta = o.base - o.h;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = t.get(x, y);
    if (!(c >>> 24) || Math.abs(x - o.x) > (y - punta) * 0.4 + 0.4) continue; // copa en punta
    const caida = Math.abs(x - o.x) * 0.4, v = P.fbm(x * 0.12 * f, (y - caida) * 0.3 * f, 2, o.seed) + (claro.includes(c) ? 0.1 : -0.06) - (x - o.x) / (o.rx * 9);
    b.pset(x, y, v > (g ? 0.66 : 0.7) ? manto[1] : v > (g ? 0.57 : 0.6) ? manto[0] : c);
  }
}
// Escala de una escena: con el horizonte en `hor` y la cámara a `ojo` metros del suelo, algo apoyado
// en la fila y mide (y - hor) / ojo píxeles por metro. Todos los tamaños salen de aquí.
const escala = (hor, ojo) => (y) => (y - hor) / ojo;
// Movimiento. Sin animar vale lo de aquí y las escenas salen fijas. animar.js lo cambia:
// `luz` hace temblar los faroles, `aire` dice qué perros están inspirando y `ojos`, para la pantalla de bloqueo, los pone a todos dormidos o despiertos y `activo` pide a la escena que
// no pinte lo que se mueve y devuelva en `b.vivo` cómo pintarlo en cada fotograma.
const mov = { activo: false, luz: 1, aire: {}, ojos: null };
const perros = (quien) => ({ toby: quien === "toby" || quien === "dos", charlotte: quien === "charlotte" || quien === "dos" }); // del nombre de la escena
const copia = (b) => { const c = new P.Buf(b.w, b.h); c.px.set(b.px); return c; };
// Pasa a `b` los píxeles de `nuevo` que nada tapaba: los que siguen igual en `final` que en `antes`
const detras = (b, nuevo, antes, final, y0, y1) => { for (let i = y0 * W; i < y1 * W; i++) if (final.px[i] === antes.px[i]) b.px[i] = nuevo.px[i]; };
// Agua: cada punto recorre un círculo pequeño a velocidad constante, como en una ola real, y las ondas
// cortas giran más rápido que las largas (raíz de 2 por octava). `vueltas` es entero: el bucle cierra.
// Con t = 0 vale lo mismo que P.fbm, así que el fondo fijo no cambia.
const oleaje = (x, y, t, T, radio, vueltas, oct, s) => {
  let v = 0, amp = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++, amp *= 0.5, f *= 2) {
    const X = x * f, Y = y * f, fase = 2 * Math.PI * (Y * 0.5 + P.noise(X * 0.5, Y * 0.5, s + i * 17 + 5) * 1.5), a = fase + 2 * Math.PI * Math.round(vueltas * 2 ** (i / 2)) * t / T;
    v += P.noise(X + radio * (Math.cos(a) - Math.cos(fase)), Y + radio * (Math.sin(a) - Math.sin(fase)), s + i * 17) * amp; sum += amp;
  }
  return v / sum;
};
// Dibuja a 4x y reduce quedándose con el color dominante de cada celda: bordes limpios en cosas pequeñas
function fino(b, x0, y0, w, h, pinta, { k = 4, lleno = 0.45 } = {}) {
  const g = new P.Buf(w * k, h * k); pinta(g, k);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = new Map(); let n = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const c = g.get(x * k + i, y * k + j); if (c >>> 24) { n++; m.set(c, (m.get(c) || 0) + 1); } }
    if (n >= k * k * lleno) b.pset(x0 + x, y0 + y, [...m].sort((p, q) => q[1] - p[1])[0][0]);
  }
}
// Sombra plana sobre el suelo: oscurece lo que hay debajo sin taparlo
function sombra(b, x0, y0, rx, ry, col, a = 0.4) {
  for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) {
    const d = ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2;
    if (d < 1) P.blend(b, x, y, col, d < 0.72 ? a : (x + y) % 2 ? a * 0.6 : 0);
  }
}
// Luz cálida de un farol: aclara y calienta lo que ya está pintado, en tres escalones
function resplandor(b, x0, y0, r, col = [255, 190, 104], fuerza = 1) {
  for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
    const v = 1 - Math.hypot(x - x0, (y - y0) * 1.25) / r; if (v <= 0 || x < 0 || y < 0 || x >= W || y >= H) continue;
    const a = [0, 0.04, 0.09, 0.15, 0.22, 0.3, 0.4][P.band(P.clamp(v), 7, x, y, 0.7)] * fuerza * mov.luz, c = P.unpack(b.get(x, y));
    const l = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; // lo claro se enciende más que lo oscuro
    b.pset(x, y, P.mix(c, col.map((q) => Math.min(255, q * (0.3 + l * 1.15))), Math.min(1, a * 1.75)));
  }
}
module.exports = { P, W, H, LUZ, hex, rampa, nocturno, momento, NOMBRES, leerMomento, luz, FASES, luna, cieloEstrellado, bruma, cielos, cordillera, loma, monte, terreno, astro, estrellas, cumulo, pinoNevado, escala, mov, perros, copia, detras, oleaje, fino, sombra, resplandor };
