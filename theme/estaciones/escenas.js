// Las cuatro estaciones de DogOs, dibujadas con el núcleo de codixel (mankidev, MIT).
// Uso: node escenas.js CARPETA [estacion-momento ...]     p. ej. invierno-noche
// Solo hace falta para volver a dibujar: el escritorio usa los PNG ya hechos.
const P = require(process.env.CODIXEL || process.env.HOME + "/.claude/skills/codixel/core/pixel.js");
const fs = require("fs"), path = require("path");
const W = 384, H = 216, ESCALA = 5;
const LUZ = [-0.6, -0.6, 0.5]; // una sola luz para todo: arriba a la izquierda

const hex = (s) => s.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const rampa = (n, o) => P.hueRamp(n, o).map(P.unpack);

// La noche usa el mismo dibujo. Lo claro sigue claro (luz de luna) y lo oscuro se hunde;
// cada color conserva parte de su tono y vira al azul.
const nocturno = (c, k = 1, frio = 0.55) => {
  const l = Math.max(0.02, (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255), g = (0.055 + 0.56 * l ** 1.45) * k;
  return P.mix(c.map((v) => v * (g / l)), [0.64, 0.9, 1.22].map((v) => v * g * 255), frio).map((v) => Math.min(255, Math.round(v)));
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

function astro(b, x0, y0, r, col, halo, luna) {
  for (let y = y0 - r * 4; y <= y0 + r * 4; y++) for (let x = x0 - r * 4; x <= x0 + r * 4; x++) {
    const d = Math.hypot(x - x0, y - y0);
    if (d <= r + 0.2) {
      const mancha = luna && P.fbm(x * 0.2, y * 0.2, 2, 8) > 0.56;
      b.pset(x, y, mancha ? P.mix(col, halo, 0.28) : col);
    } else P.blend(b, x, y, halo, [0, 0.07, 0.16, 0.28][P.band(P.clamp(1 - (d - r) / (r * 3)) ** 1.6, 4, x, y)]);
  }
}
function estrellas(b, s, n, hasta) {
  const r = P.rng(s);
  for (let i = 0; i < n; i++) { const x = r() * W, y = r() ** 1.4 * hasta, v = r(); P.blend(b, x, y, [226, 234, 248], v < 0.7 ? 0.3 : v < 0.93 ? 0.6 : 1); }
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
function rio(b, { y0, centro, ancho, cols, orilla, t = 0, T = 60 }) {
  const m = (x, y) => Math.abs(x - centro(y)) <= ancho(y);
  P.reflect(b, { y0, y1: H, t, T, cols, keep: 0.4, falloff: 0.004, squash: 3, mask: m });
  for (let y = y0; y < H; y++) { b.pset(centro(y) - ancho(y) - 1, y, orilla); if (ancho(y) > 3) b.pset(centro(y) + ancho(y) + 1, y, orilla); }
}

// ---------------------------------------------------------------- estaciones

function invierno(n) {
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.28, 0.62)) : l);
  const cielo = n ? hex("#4c668c #3a5279 #2b4066 #1f3054 #172443 #111a34") : hex("#e9e4de #d3dfe6 #b9d0e1 #9ebfd9 #86adce #749dc3");
  cielos(b, cielo, 128);
  if (n) estrellas(b, 5, 150, 100);
  astro(b, 92, 46, 10, n ? [238, 243, 250] : [255, 249, 228], n ? [120, 150, 196] : [255, 246, 222], n);
  const aire = cielo[1], nieve = c(hex("#8499bd #a2b6d3 #bfd0e4 #d8e4f0 #edf3f8 #fcfdfd")), roca = c(hex("#4e6080 #62769a #7a8fb0 #93a7c3"));
  const leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  monte(b, cordillera(136, 84, 104, 47), 170, leja(roca, 0.34), { nieve: leja(nieve, 0.24), cota: 92, s: 3 });
  monte(b, cordillera(146, 40, 74, 12), 175, leja(roca, 0.12), { nieve: leja(nieve, 0.1), cota: 80, s: 9 });
  const pino = c(hex("#1b3145 #274457 #365868 #4a6d7b")), corteza = c(hex("#2d2a33 #4a4147 #6a5b58"));
  const campo = [loma(150, 5, 90, 4), loma(163, 6, 120, 6), loma(181, 6, 140, 8), loma(201, 5, 110, 11)];
  const r = P.rng(8);
  [[0, 16, 26, 7, 0.42], [1, 26, 42, 12, 0.2]].forEach(([i, a, z, paso, haze]) => {
    terreno(b, campo[i], leja(nieve, haze * 0.7), { s: 20 + i, relieve: 3 });
    for (let x = -6; x < W + 6; x += paso * (0.6 + r() * 0.8)) {
      if (i && x > 168 && x < 330) continue;
      const h = a + r() * (z - a);
      pinoNevado(b, { x: Math.round(x), base: Math.round(campo[i](x)) + 2, h, rx: h * 0.3, cols: pino, bark: corteza, haze, hazeCol: aire, seed: Math.round(x * 7 + 900), light: LUZ, bare: 2, gain: 1.25 }, [nieve[2], nieve[4]]);
    }
  });
  terreno(b, campo[2], nieve, { s: 31, sx: 0.012, sy: 0.05, relieve: 4 });
  terreno(b, campo[3], nieve, { s: 37, sx: 0.01, sy: 0.045, relieve: 4, gain: 1.18 });
  [[12, 222, 126, 1], [54, 226, 76, 2], [368, 224, 142, 3], [329, 227, 74, 4]].forEach(([x, base, h, s]) =>
    pinoNevado(b, { x, base, h, rx: h * 0.3, cols: pino, bark: corteza, width: 3, seed: s * 31, light: LUZ, gain: 1.2 }, [nieve[2], nieve[5]]));
  for (let i = 0; i < 90; i++) P.blend(b, r() * W, r() * 190, [250, 252, 255], n ? 0.8 : 0.95);
  return b;
}

function primavera(n) {
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v)) : l);
  const cielo = n ? hex("#4f5a80 #3e4a70 #303b60 #252f50 #1c2442 #161c36") : hex("#f3e4d8 #dfe3dc #c5dbde #abcfde #93c0d8 #80b1cf");
  cielos(b, cielo, 126);
  if (n) estrellas(b, 11, 110, 90);
  astro(b, 176, 42, 9, n ? [243, 240, 230] : [255, 248, 224], n ? [128, 142, 190] : [255, 244, 220], n);
  const nube = n ? hex("#39446a #455178 #536089 #66739b") : hex("#b9c6d6 #d3dbe4 #e9ebec #fbf8f2");
  [[250, 66, 62, 3], [338, 92, 54, 7], [214, 98, 40, 9]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  monte(b, cordillera(128, 44, 130, 5), 150, leja(c(hex("#5c7590 #7189a2 #89a0b5 #a5b8c7")), 0.45), { nieve: leja(c(hex("#a9bacb #cbd8e2 #eef3f5")), 0.35), cota: 62, s: 5 });
  const verde = c(rampa(6, { hue: 104, shift: 38, sat: 0.36, light: [0.2, 0.62] })), flor = c(hex("#8a5670 #b0728b #cf93a8 #e6b3c2 #f4d2da #fcecec"));
  const corteza = c(hex("#33252b #503b3d #6f5551 #8d7267")), r = P.rng(4);
  const campo = [loma(131, 7, 90, 2), loma(144, 8, 110, 5), loma(163, 7, 130, 9), (x) => 197 - 9 * P.clamp((x - 225) / 90) - 7 * P.clamp((120 - x) / 80)];
  [[0, 0.5, 9, 7], [1, 0.24, 14, 5]].forEach(([i, haze, h, cuantos]) => {
    terreno(b, campo[i], leja(verde, haze), { s: 50 + i, relieve: 4 });
    for (let k = 0; k < cuantos * 2; k++) {
      const x = Math.round(k % 2 ? 300 + r() * 84 : 150 + r() * 74), flores = r() < 0.7;
      P.branchTree(b, { x, base: campo[i](x) + 1, trunk: h * 0.36, width: 0.8, depth: 2, spread: 0.6, clumpR: [h * 0.14, h * 0.26], cols: flores ? flor : verde, bark: corteza, haze, hazeCol: aire, seed: k * 13 + i * 100 + 3, light: LUZ, cell: 1.5, gain: 1.2 });
    }
  });
  terreno(b, campo[2], verde, { s: 60, sx: 0.016, relieve: 4 });
  const curso = { y0: 165, centro: (y) => 236 + Math.sin((y - 165) / 9.5) * (3 + (y - 165) * 0.42) - (y - 165) * 0.75, ancho: (y) => 0.8 + ((y - 165) / 10) ** 1.7 * 1.5, cols: c(hex("#b4d4dc #8ab9c9 #6399b0")), orilla: verde[1] };
  P.branchTree(b, { x: 318, base: 184, trunk: 15, width: 2, depth: 4, spread: 0.55, up: 0.15, clumpR: [4, 7], cols: flor, bark: corteza, seed: 21, light: LUZ, gain: 1.2 });
  terreno(b, campo[3], verde.slice(0, 5), { s: 66, relieve: 5, gain: 0.95 });
  rio(b, curso);
  const seco = (x, y) => y < 165 || Math.abs(x - curso.centro(y)) > curso.ancho(y) + 3;
  P.branchTree(b, { x: 44, base: 206, trunk: 46, width: 6, depth: 5, spread: 0.6, up: 0.14, decay: 0.7, clumpR: [7, 12], tipClumps: 4, cols: flor, bark: corteza, seed: 6, light: LUZ, cell: 2.6, gain: 1.2 });
  P.grass(b, { x0: 0, x1: W, count: 900, ground: (x) => campo[3](x) + 2 + P.hash(Math.round(x * 9), 3) * 24, hmin: 3, hmax: 9, cols: verde.slice(0, 5), seed: 9, density: (x) => +[4, 14, 24].every((d) => seco(x, Math.min(H - 1, campo[3](x) + d))) });
  const petalos = c(hex("#f2b7c8 #fbf4e6 #f2d27e #b7a2dc #e88f9c"));
  for (let k = 0; k < 34; k++) {
    const mx = r() < 0.45 ? r() * 130 : 240 + r() * 144, col = petalos[(r() * 5) | 0];
    for (let i = 0; i < 4 + r() * 6; i++) {
      const x = Math.round(mx + (r() - 0.5) * 20), y = Math.round(campo[3](x) + 5 + r() * 18);
      if (!seco(x, y)) continue;
      b.pset(x, y + 1, verde[1]); b.pset(x, y + 2, verde[1]);
      const luz = P.mix(col, n ? [170, 190, 230] : [255, 255, 255], 0.35);
      if (y < campo[3](x) + 11) { b.pset(x, y, luz); b.pset(x + 1, y, col); continue; } // lejos: dos puntos
      b.pset(x, y - 1, luz); b.pset(x - 1, y, luz); b.pset(x + 1, y, col); b.pset(x, y + 1, col); // cerca: cuatro pétalos
      b.pset(x, y, n ? [150, 140, 120] : [240, 200, 96]);
    }
  }
  for (let k = 0; k < 40; k++) b.pset(40 + r() * 230, 80 + r() * 115, flor[4]);
  return b;
}

function verano(n) {
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.05)) : l), hor = 110;
  const cielo = n ? hex("#4a6a8f #375379 #274165 #1b3152 #142442 #0f1a34") : hex("#efe8d6 #d6e4e0 #b7d8e1 #97c8de #7ab5d6 #64a3ca");
  cielos(b, cielo, hor);
  if (n) estrellas(b, 21, 170, 92);
  const sx = 118;
  astro(b, sx, 44, 10, n ? [245, 241, 226] : [255, 250, 226], n ? [124, 156, 200] : [255, 248, 224], n);
  const nube = n ? hex("#2f4a6e #3b587d #4a688d #5f7ea2") : hex("#b4c8d6 #d2dee6 #ebeff0 #fdfcf8");
  [[214, 86, 86, 5], [48, 94, 62, 8], [300, 100, 58, 14]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  const tierra = c(hex("#3f5a50 #57745f #748d6f #97a884"));
  monte(b, (x) => 112 - 15 * Math.exp(-(((x - 214) / 36) ** 2)) * (0.75 + 0.5 * P.fbm(x * 0.08, 1, 3, 5)), hor, leja(tierra, 0.55), { s: 14 });
  monte(b, (x) => 114 - Math.max(0, x - 272) * 0.34 * (0.75 + 0.5 * P.fbm(x * 0.05, 2, 3, 6)), hor, leja(tierra, 0.28), { s: 17 });
  // Mar: ondas en perspectiva; brilla la cara que mira al cielo
  const orilla = (x) => 168 + 11 * Math.sin(x / 66 + 0.6) - x * 0.035 + (P.fbm(x * 0.05, 4, 3, 7) - 0.5) * 9;
  const mar = c(hex("#2c6f8d #3a859d #4e9cab #6cb3b6 #93c9c0 #bcdfd0")), destello = n ? [150, 178, 206] : [240, 248, 240];
  for (let y = hor; y < 190; y++) for (let x = 0; x < W; x++) {
    if (y > orilla(x)) continue;
    const d = y - hor + 1, u = d / (orilla(x) - hor), z = 46 / (d + 5), kx = 0.03 + z * 0.012;
    const o1 = P.fbm(x * kx, z * 9, 3, 71) - 0.5, o2 = P.fbm(x * kx * 2.2 + 40, z * 21, 2, 73) - 0.5;
    const pend = o1 * 0.5 + o2 * 0.42;
    b.pset(x, y, mar[P.band(P.clamp(u ** 1.5 * 0.86 + 0.06 + pend * 0.42), 6, x, y, 0.2)]);
    const cam = Math.exp(-(((x - sx) / (9 + d * 0.34)) ** 2));
    const br = pend * 2.2 + cam * 0.6;
    if (br > 0.66) P.blend(b, x, y, destello, br > 0.92 ? 0.75 : 0.38);
  }
  const arena = c(hex("#a98a62 #c0a176 #d3b88b #e2cb9f #eedcb4 #f7ebcb")), mojada = c(hex("#8a7258 #a08767 #b59d7b"));
  terreno(b, orilla, arena, { s: 80, sx: 0.022, sy: 0.12, relieve: 2.2, gain: 1.12 });
  for (let x = 0; x < W; x++) {
    const o = orilla(x), ancho = 8 + 5 * P.fbm(x * 0.03, 9, 2, 5);
    for (let y = Math.floor(o); y < o + ancho; y++) b.pset(x, y, mojada[P.band(P.clamp((y - o) / ancho), 3, x, y, 0.3)]);
    // Espuma: masa de burbujas, transparente en los bordes
    for (const [des, gr, k] of [[-1, 3.4, 1], [-11, 2.2, 0.8], [-21, 1.4, 0.5]]) {
      const yc = o + des + (P.fbm(x * 0.06, des, 3, 15) - 0.5) * 6, g = gr * (0.5 + P.fbm(x * 0.11, des + 3, 2, 19));
      for (let y = Math.floor(yc - g); y <= yc + g; y++) {
        const v = (1 - Math.abs(y - yc) / g) * k + (P.fbm(x * 0.35, y * 0.5, 2, 23) - 0.5) * 0.7;
        if (v > 0.12) P.blend(b, x, y, n ? [190, 206, 224] : [253, 253, 248], v > 0.5 ? 0.95 : v > 0.28 ? 0.62 : 0.3);
      }
    }
  }
  // Rocas y palmeras
  const roca = P.rockHeight({ sx: 13, sy: 9, seed: 6, crack: 0.12 }), gris = c(hex("#3f3f48 #595860 #787479 #9b948f #b9b0a4"));
  [[286, 166, 15, 9], [304, 170, 10, 6], [268, 171, 6, 4]].forEach(([x0, y0, rx, ry]) => P.surface(b, { height: roca, cols: gris, light: LUZ, relief: 3, gain: 1.3, mask: (x, y) => y <= y0 + ry * 0.45 && ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2 < 0.82 + P.fbm(x * 0.2, y * 0.2, 2, 31) * 0.4 }));
  const palma = c(hex("#1f3b33 #2f5540 #45704a #638d58 #8dab6c")), corteza = c(hex("#4b382f #6b5242 #8c6f57 #ab8d6f"));
  const duna = (x) => 214 - Math.max(0, x - 270) * 0.17 - 3 * P.fbm(x * 0.05, 3, 2, 8);
  const palmera = (x0, base, alto, inc, L, s) => {
    const r = P.rng(s); let px = x0, py = base;
    for (let k = 1; k <= 24; k++) { // el tronco se curva hacia el mar
      const u = k / 24, x = x0 + inc * u ** 1.7, y = base - alto * u;
      P.limb(b, px, py, x, y, 2.9 - u * 1.1, 2.9 - u * 1.2, corteza.map(P.col)); if (k % 2) b.line(x - 2, y, x + 1, y, corteza[0]); px = x; py = y;
    }
    const hojas = 11;
    for (let i = 0; i < hojas; i++) {
      const lado = i % 2 ? 1 : -1, el = -1.2 + (i / hojas) * 1.45 + (r() - 0.5) * 0.12, l = L * (0.85 + r() * 0.3);
      let fx = px, fy = py;
      for (let k = 1; k <= l; k++) {
        const u = k / l, x = px + lado * Math.cos(el) * l * u * (1 - u * 0.12), y = py + Math.sin(el) * l * u * 0.8 + u * u * l * 0.46;
        const largo = Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.13)) * l * 0.2, atras = i < 4 ? 1 : 0;
        if (k % 2) for (const v of [-0.35, 1]) for (let q = 0; q < largo * Math.abs(v); q++)
          b.pset(x + lado * q * 0.55, y + (v > 0 ? q : -q * 0.5), palma[P.clamp(Math.round(3 - atras - (v > 0 ? q / largo * 2 : 0) - (lado > 0 ? 1 : 0) + r() * 0.8), 0, 3)]);
        b.line(fx, fy, x, y, palma[atras ? 2 : 4]); fx = x; fy = y;
      }
    }
  };
  palmera(330, 206, 88, -20, 31, 5);
  palmera(362, 204, 134, -30, 47, 9);
  terreno(b, duna, arena, { s: 88, sx: 0.03, relieve: 2.6, x0: 262 });
  P.grass(b, { x0: 286, x1: W, count: 170, ground: (x) => duna(x) + 1 + P.hash(Math.round(x * 5), 8) * 9, hmin: 5, hmax: 15, cols: c(hex("#4b5f45 #6d8056 #93a06c #b9bd87")), seed: 12 });
  return b;
}

function otono(n) {
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.08, 0.36)) : l), agua = 134;
  const cielo = n ? hex("#6a5468 #524462 #3f3656 #302a48 #241f3a #1a172e") : hex("#f6dfb4 #ecdcc0 #d6d7c9 #bccdcd #a2bfcb #8db0c2");
  cielos(b, cielo, 120);
  if (n) estrellas(b, 31, 120, 84);
  const nube = n ? hex("#40364f #4f4360 #605270 #77657f") : hex("#c9b8ac #ddd0c2 #eee4d5 #fbf4e6");
  [[56, 72, 58, 4], [222, 82, 66, 12]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  monte(b, cordillera(120, 48, 120, 44), agua, leja(c(hex("#5b5a6c #74707e #908a90 #b0a7a4")), 0.4), { s: 21 });
  const hojas = ["#5c2f2b #86432f #ad5c36 #cd7d43 #e5a35c #f3c886", "#5f3a26 #8a5a2c #b17d36 #cf9f48 #e4be69 #f3dc9a", "#4d2429 #75322f #9c4537 #bd5f45 #d58160 #ebab86", "#3d4430 #58603a #788049 #9a9c5b #bcb876 #d9d49b"].map((h) => c(hex(h)));
  const corteza = c(hex("#2c2224 #46342f #63493d #836451")), r = P.rng(14);
  [[loma(120, 6, 80, 3), 0.42, 13, 8], [loma(129, 5, 70, 8), 0.16, 21, 13]].forEach(([l, haze, h, paso], i) => {
    terreno(b, l, leja(hojas[1].slice(0, 4), haze), { s: 90 + i });
    for (let x = -8; x < W + 8; x += paso * (0.55 + r() * 0.7)) {
      if (i && x > 164 && x < 262 && r() < 0.75) continue;
      const g = h * (0.75 + r() * 0.5), base = Math.min(agua - 1, l(x) + 2);
      if (r() < 0.16) P.conifer(b, { x: Math.round(x), base, h: g * 1.25, rx: g * 0.32, cols: c(hex("#22372f #33503f #4a6a50 #6c8763")), bark: corteza, haze, hazeCol: aire, seed: Math.round(x + 700), bare: 1, light: LUZ, gain: 1.15 });
      else P.branchTree(b, { x, base, trunk: g * 0.32, width: 1, depth: 3, spread: 0.5, clumpR: [g * 0.12, g * 0.22], cols: hojas[(r() * r() * 4) | 0], bark: corteza, haze, hazeCol: aire, seed: Math.round(x * 3 + 800), light: LUZ, cell: 1.8, gain: 1.2 });
    }
  });
  for (let x = 0; x < W; x++) b.rect(x, agua - 1 - (P.fbm(x * 0.1, 5, 2, 3) > 0.5), x + 1, agua, corteza[1]);
  P.reflect(b, { y0: agua, y1: H, t: 0, T: 60, cols: c(hex("#b9b3a4 #8f9296 #6b7580")), keep: 0.74, falloff: 0.0045, squash: 1.35 });
  astro(b, 138, 48, 10, n ? [248, 232, 204] : [255, 245, 214], n ? [176, 140, 150] : [255, 238, 200], n);
  for (let y = agua + 1; y < H; y++) for (let x = 0; x < W; x++) { // brillos finos y camino del sol
    const d = y - agua, v = P.fbm(x * 0.035, d * 0.85, 2, 77) - 0.5 + Math.exp(-(((x - 138) / (6 + d * 0.13)) ** 2)) * 0.2;
    if (v > (n ? 0.25 : 0.22)) P.blend(b, x, y, n ? [214, 180, 160] : [255, 240, 204], v > 0.32 ? 0.6 : 0.26);
  }
  const frente = (x) => 203 - 20 * P.clamp((x - 190) / 190) ** 1.3 - 9 * P.clamp((70 - x) / 70) + 4 * (P.fbm(x * 0.04, 6, 2, 4) - 0.5);
  terreno(b, frente, c(hex("#33241f #4c352a #694a36 #876445 #a58258")), { s: 99, sx: 0.04, sy: 0.09, relieve: 4 });
  P.branchTree(b, { x: 338, base: 196, trunk: 44, width: 6.5, depth: 5, spread: 0.58, up: 0.14, decay: 0.71, lean: -0.05, clumpR: [7, 12], tipClumps: 4, cols: hojas[0], bark: corteza, seed: 11, light: LUZ, cell: 2.6, gain: 1.2 });
  P.grass(b, { x0: 0, x1: W, count: 620, ground: (x) => frente(x) + 2 + P.hash(Math.round(x * 7), 5) * 18, hmin: 4, hmax: 13, cols: c(hex("#3a2a22 #5e4530 #876741 #b08f5b")), seed: 15 });
  for (let i = 0; i < 260; i++) { // hojas en el suelo, y otras que se lleva el viento
    const x = Math.round(r() * W), y = Math.round(frente(x) + 4 + r() * 32), t = hojas[(r() * 3) | 0][3 + ((r() * 3) | 0)];
    b.pset(x, y, t); b.pset(x + 1, y, t);
  }
  for (let i = 0; i < 34; i++) {
    const u = r(), x = Math.round(296 - u * 250), y = Math.round(96 + u * 62 + Math.sin(u * 9) * 12 + (r() - 0.5) * 36), t = hojas[(r() * 3) | 0][4];
    b.pset(x, y, t); b.pset(x + 1, y + (r() < 0.5 ? 0 : 1), t);
  }
  return b;
}

const ESTACIONES = { primavera, verano, otono, invierno };
const TODAS = Object.keys(ESTACIONES).flatMap((e) => [`${e}-dia`, `${e}-noche`]);
module.exports = { P, ESTACIONES };

if (require.main === module) {
  const [carpeta, ...pedidas] = process.argv.slice(2);
  if (!carpeta || pedidas.some((p) => !TODAS.includes(p))) { console.error("Uso: node escenas.js CARPETA [" + TODAS.join(" ") + "]"); process.exit(1); }
  fs.mkdirSync(carpeta, { recursive: true });
  for (const p of pedidas.length ? pedidas : TODAS) {
    const [e, m] = p.split("-");
    P.save(ESTACIONES[e](m === "noche").scaled(ESCALA), path.join(carpeta, p + ".png"));
  }
}
