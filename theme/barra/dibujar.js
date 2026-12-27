// Dibuja los iconos de la barra y los guarda como plantillas SVG en theme/plantillas/barra/;
// los dos avisos de privacidad, de color fijo, van a home/iconos/ porque Waybar los pide por nombre.
// Uso: node dibujar.js        (solo al cambiar un dibujo; dogos-tema los colorea)
//
// 1. Color por papel: aquí no hay colores del tema, sino mezclas como "superficie*0.75+texto*0.25",
//    que dogos-tema calcula con la paleta de cada estación.
// 2. Nitidez a escala 1,25: GTK dibuja la barra al doble y Hyprland la reduce. Cada 5 píxeles de
//    pantalla se guardan como 8, y al reducir vuelven a quedar limpios. Por eso los tamaños y las
//    posiciones van en múltiplos de 4 píxeles lógicos.
const fs = require("fs"), path = require("path");
const SALIDA = path.join(__dirname, "../plantillas/barra");

// ---- Colores: suma ponderada de papeles y de colores fijos
const col = (n) => ({ [n]: 1 });
const mez = (a, b, t) => { const r = {}; for (const k in a) r[k] = a[k] * (1 - t); for (const k in b) r[k] = (r[k] || 0) + b[k] * t; return r; };
const [FONDO, SUP, APA, TEX, ACE, ALE] = ["fondo", "superficie", "apagado", "texto", "acento", "alerta"].map(col);
const NEGRO = col("#000000"), BLANCO = col("#ffffff");
const escrito = (c) => { const p = Object.entries(c).filter(([, v]) => v > 0.004); return p.length === 1 && p[0][0][0] === "#" ? p[0][0] : "#@" + p.map(([k, v]) => k + (p.length > 1 ? "*" + v.toFixed(3) : "")).join("+") + "@"; };

// ---- Lienzo: una celda = 2x2 píxeles de pantalla
const lienzo = (w, h) => ({ w, h, px: Array(w * h).fill(null) });
const pon = (b, x, y, c) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.px[y * b.w + x] = c && (typeof c === "string" ? c : escrito(c)); };
const mapa = (filas, pal) => { const f = filas.trim().split("\n").map((l) => l.trim()), b = lienzo(Math.max(...f.map((l) => l.length)), f.length); f.forEach((l, y) => [...l].forEach((ch, x) => pal[ch] && pon(b, x, y, pal[ch]))); return b; };
const pega = (b, s, x0, y0) => { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.px[y * s.w + x]) pon(b, x + x0, y + y0, s.px[y * s.w + x]); return b; };
const azar = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// Guarda centrado en un hueco de ancho x alto píxeles lógicos (múltiplos de 4)
const CINCO_A_OCHO = [0, 0, 1, 2, 2, 3, 4, 4];
function guardar(nombre, b, ancho, alto) {
  const pw = ancho * 1.25, ph = alto * 1.25, ox = Math.floor((pw - b.w * 2) / 2), oy = Math.floor((ph - b.h * 2) / 2), W = ancho * 2, H = alto * 2;
  const real = (x, y) => { const i = Math.floor((x - ox) / 2), j = Math.floor((y - oy) / 2); return x < ox || y < oy || i >= b.w || j >= b.h ? null : b.px[j * b.w + i]; };
  const t = (x, y) => real((x >> 3) * 5 + CINCO_A_OCHO[x & 7], (y >> 3) * 5 + CINCO_A_OCHO[y & 7]);
  const usado = new Uint8Array(W * H), trazos = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = t(x, y); if (!c || usado[y * W + x]) continue;
    let n = 1, m = 1; while (x + n < W && !usado[y * W + x + n] && t(x + n, y) === c) n++;
    baja: while (y + m < H) { for (let i = 0; i < n; i++) if (usado[(y + m) * W + x + i] || t(x + i, y + m) !== c) break baja; m++; }
    for (let j = 0; j < m; j++) usado.fill(1, (y + j) * W + x, (y + j) * W + x + n);
    trazos[c] = (trazos[c] || "") + `M${x} ${y}h${n}v${m}h-${n}z`;
  }
  const f = path.join(SALIDA, nombre + ".svg"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" shape-rendering="crispEdges">\n${Object.entries(trazos).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("\n")}\n</svg>\n`);
}

// ---- Toby de frente: orejas casi negras, cejas y barba claras, hocico pardo
const PELO = { k: "#111215", d: "#26292c", g: "#3b3e41", m: "#5b5d5e", n: "#7b7c78", l: "#9c9c95", c: "#c4c3ba", p: "#6b5a48", q: "#8a7560", o: "#0a0a0c", w: "#e8eef4", r: "#3a1518", t: "#e58a94" };
const ATENTO = `
.....gmmmmg.....
..kdgmnnnnmgdk..
.kkdmnnmmnnmdkk.
kkkdmccmmccmdkkk
kkkdnwonnwondkkk
kkkdnoonnoondkkk
.kkdnnnqqnnndkk.
..kdnlqooqlndk..
....llqooqll....
....lclpplcl....
....lccllccl....
.....lccccl.....`;
const DUERME = ATENTO.replace("kkkdnwonnwondkkk", "kkkdnnnnnnnndkkk");
const BOSTEZA = DUERME.replace("....llqooqll....", "....lqrrrrql....").replace("....lclpplcl....", "....lqrttrql....").replace("....lccllccl....", "....lcqttqcl....");
// Gesto: [dibujo, celdas a la derecha, celdas hacia abajo]
const GESTOS = { toby: [ATENTO, 0, 0], "toby-duerme": [DUERME, 0, 1], "toby-izquierda": [ATENTO, -1, 0], "toby-derecha": [ATENTO, 1, 0], "toby-bosteza": [BOSTEZA, 0, 0] };

// ---- Casetas: con luz (hay ventanas), vacía, con aviso, y la actual con Toby dentro
const TEJADO = { invierno: ["#fafcff", "#cedcf0"], primavera: ["#f5bed0", "#de96b0"], otono: ["#e88a42", "#be4e34"], verano: ["#eccc80", "#c49c58"] };
function caseta(estacion, { luz, aviso, toby }) {
  const w = toby ? 24 : 20, b = lienzo(w, 20), c = (w - 1) / 2, pared = mez(FONDO, SUP, 0.95);
  const teja = aviso ? ALE : toby ? mez(ACE, FONDO, 0.12) : mez(SUP, APA, 0.75), top = (x) => Math.round(Math.abs(x - c) - 0.5) + (toby ? 0 : 1);
  for (let x = toby ? 2 : 3; x < w - (toby ? 2 : 3); x++) for (let y = top(x) + 2; y < 20; y++) pon(b, x, y, mez(pared, x < 5 ? TEX : NEGRO, x < 5 ? 0.12 : x > w - 6 ? 0.28 : x % 3 ? 0 : 0.14));
  if (toby) {
    for (let y = 3; y < 20; y++) for (let x = 3; x < 21; x++) if (y >= top(x) + 3) pon(b, x, y, x === 3 || x === 20 ? mez(ACE, FONDO, 0.5) : mez(ACE, BLANCO, y < 11 ? 0.32 : 0.12));
    const [cara, dx, dy] = GESTOS[toby]; pega(b, mapa(cara, PELO), 4 + dx, 7 + dy);
    for (let x = 3; x < 21; x++) pon(b, x, 19, mez(SUP, APA, x < 12 ? 0.7 : 0.45));
    for (const x of [7, 8, 9, 14, 15, 16]) { pon(b, x, 18, x === 8 || x === 15 ? PELO.l : PELO.n); pon(b, x, 19, PELO.m); } // patas en el umbral
  } else for (let y = 8; y < 20; y++) for (let x = 6; x < 14; x++) {
    if (y === 8 && (x < 8 || x > 11)) continue; const marco = x === 6 || x === 13 || y === 8 || (y === 9 && (x < 8 || x > 11));
    pon(b, x, y, luz ? (marco ? mez(ACE, FONDO, 0.45) : mez(ACE, BLANCO, y < 13 ? 0.28 : 0.08)) : marco ? mez(SUP, APA, 0.45) : mez(FONDO, NEGRO, 0.3));
  }
  for (let x = 1; x < w - 1; x++) {
    const lado = x < w / 2, h = azar(x + 3), capa = estacion === "invierno" ? (h > 0.6 ? 2 : 1) : estacion === "verano" || h > 0.5 ? 1 : 0;
    for (let k = 0; k < 3; k++) pon(b, x, top(x) + k, k < capa ? TEJADO[estacion][lado && k === 0 ? 0 : 1] : mez(teja, lado ? TEX : NEGRO, lado ? 0.12 : 0.22));
  }
  return b;
}
for (const e in TEJADO) {
  guardar(`${e}/caseta-luz`, caseta(e, { luz: true }), 32, 32); guardar(`${e}/caseta-vacia`, caseta(e, {}), 32, 32); guardar(`${e}/caseta-aviso`, caseta(e, { luz: true, aviso: true }), 32, 32);
  for (const g in GESTOS) guardar(`${e}/caseta-${g}`, caseta(e, { toby: g }), 40, 32);
}

for (const g in GESTOS) { const [cara, dx] = GESTOS[g]; guardar(g, pega(lienzo(18, 12), mapa(cara, PELO), 1 + dx, 0), 32, 24); } // sin caseta, para la barra mínima

// ---- Batería: hueso con carne que se come a mordiscos
const CARNE = ["#5a2a22", "#7d3c2b", "#a5573a", "#c67d50", "#e3a873"], HUESO = ["#fbf4e2", "#e2d6bd", "#ab9c86"];
function carne(nivel, cargando) {
  const b = lienzo(20, 12);
  for (let x = 2; x < 18; x++) HUESO.forEach((c, i) => pon(b, x, 5 + i, c));
  for (const dx of [0, 1, 2]) for (let y = 3; y < 9; y++) { if ((dx === 2 && (y === 3 || y === 8)) || (dx === 0 && y === 5)) continue; const c = HUESO[y < 5 && dx < 2 ? 0 : y === 8 || (dx === 2 && y === 7) ? 2 : 1]; pon(b, dx, y, c); pon(b, 19 - dx, y, c); }
  if (nivel > 0) {
    const mordisco = (y) => 3.5 + 13 * nivel - (nivel < 1 ? 1.9 * Math.abs(Math.sin((y + 0.5) * Math.PI / 4)) - 0.6 : -9);
    for (let y = 0; y < 12; y++) for (let x = 3; x < 17; x++) {
      const u = (x - 9.5) / 7, v = (y - 5.5) / 5.7; if (u ** 4 + v * v > 1 || x > mordisco(y)) continue;
      pon(b, x, y, x + 1 > mordisco(y) ? "#e9b98a" : CARNE[Math.max(0, Math.min(4, Math.floor((0.62 - v * 0.42 - u * 0.16) * 5)))]);
    }
    if (nivel > 0.35) for (const [x, y] of [[6, 2], [7, 2], [5, 3]]) pon(b, x, y, "#f6d3a4");
  }
  if (cargando) { // rayo con un borde del color de la barra
    const rayo = [[17, 2], [16, 3], [17, 3], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5], [17, 5], [16, 6], [17, 6], [15, 7], [16, 7], [14, 8], [15, 8], [14, 9]];
    for (const [x, y] of rayo) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pon(b, x + i, y + j, FONDO);
    for (const [x, y] of rayo) pon(b, x, y, ACE);
  }
  return b;
}
[0, 0.2, 0.4, 0.6, 0.8, 1].forEach((n, i) => { guardar(`carne-${i}`, carne(n), 32, 24); guardar(`carne-${i}-carga`, carne(n, true), 32, 24); });

// ---- Iconos de 15x15 celdas (24x24 px lógicos), en color
const OFF = mez(SUP, APA, 0.3);
const icono = (nombre, filas, pal) => guardar(nombre, typeof filas === "string" ? mapa(filas.replace(/ /g, ""), pal) : filas, 24, 24);
const mancha = (b, dentro, tonos, luz = [-0.6, -0.8]) => { // rellena una forma con tres tonos, luz arriba a la izquierda
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const v = dentro(x + 0.5, y + 0.5); if (v) { const q = v[0] * luz[0] + v[1] * luz[1]; pon(b, x, y, tonos[q > 0.42 ? 0 : q < -0.38 ? 2 : 1]); } }
  return b;
};
const disco = (cx, cy, r, ry = r) => (x, y) => { const u = (x - cx) / r, v = (y - cy) / ry; return u * u + v * v <= 1 ? [u, v] : null; };
const varios = (...f) => (x, y) => { for (const g of f) { const v = g(x, y); if (v) return v; } return null; };

// Huella girada un cuarto: la almohadilla es el palo de la D y los dedos, redondos, su curva
icono("huella", `
.......12......
......1222.....
.1122.2223.....
112222.23..12..
1222222...1222.
12222222..2223.
122222222..23..
122222222......
122222223..12..
12222223..1222.
1222223...2223.
122233.12..23..
.2333.1222.....
......2223.....
.......23......`, { 1: mez(ACE, BLANCO, 0.42), 2: ACE, 3: mez(ACE, FONDO, 0.34) });

// La misma huella en 10x10 celdas (16x16 px lógicos), para la barra mínima
guardar("huella-mini", mapa(`
....12....
.11.22.12.
12222..22.
122222....
1222222.12
1222222.22
122222....
12222..12.
.23.12.23.
....23....`, { 1: mez(ACE, BLANCO, 0.42), 2: ACE, 3: mez(ACE, FONDO, 0.34) }), 16, 16);

// Altavoz de estantería con ondas según el volumen
const MUEBLE = { k: "#1f4a52", l: "#7cc9ba", m: "#46958f", s: "#2f6f72", c: "#22242f", d: "#4d5268", e: "#f4e6c6", f: "#c9b48c" };
const altavoz = (nivel) => {
  const b = lienzo(15, 15), gris = nivel < 0, P = gris ? { k: OFF, l: APA, m: mez(SUP, APA, 0.6), s: mez(SUP, APA, 0.4), c: FONDO, d: SUP, e: APA, f: APA } : MUEBLE;
  pega(b, mapa("kkkkkkkkk\nklllllllk\nklmmmmmsk\nklmcccmsk\nklmcecmsk\nklmcccmsk\nklmmmmmsk\nklcccccsk\nklcdddcsk\nklcdefcsk\nklcdffcsk\nklcccccsk\nklmmmmmsk\nkssssssssk\nkkkkkkkkk".replace("kssssssssk", "ksssssssk"), P), 0, 0);
  const ONDA = [[[10, 6], [10, 7], [10, 8]], [[11, 4], [12, 5], [12, 6], [12, 7], [12, 8], [12, 9], [11, 10]], [[12, 1], [13, 2], [14, 3], [14, 4], [14, 5], [14, 6], [14, 7], [14, 8], [14, 9], [14, 10], [14, 11], [13, 12], [12, 13]]];
  const C = ["#ffe08a", "#f9b95c", "#f08a4b"];
  if (gris) for (let i = 0; i < 5; i++) { pon(b, 10 + i, 5 + i, ALE); pon(b, 14 - i, 5 + i, ALE); }
  else ONDA.forEach((o, i) => o.forEach(([x, y]) => pon(b, x, y, i < nivel ? C[i] : OFF)));
  return b;
};
[1, 2, 3].forEach((n) => icono(`volumen-${n}`, altavoz(n))); icono("volumen-no", altavoz(-1));

// Router con antenas: ondas según la señal; las luces dicen si hay conexión
const router = (nivel, cable) => {
  const b = lienzo(15, 15), LUZ = nivel < 0 ? ALE : "#7ed67a", C = ["#3c86dc", "#55b7ea", "#8fe0f5"];
  const ONDA = [[[6, 5], [7, 5], [8, 5]], [[4, 4], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 4]], [[2, 3], [3, 2], [4, 1], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 1], [11, 2], [12, 3]]];
  if (cable) { for (const [x, y] of [[7, 8], [7, 7], [7, 6], [8, 5], [9, 4], [9, 3], [9, 2]]) { pon(b, x, y, C[1]); pon(b, x + 1, y, C[0]); } for (let y = 0; y < 2; y++) for (let x = 8; x < 12; x++) pon(b, x, y, y ? "#c9b48c" : "#f4e6c6"); }
  else ONDA.forEach((o, i) => o.forEach(([x, y]) => pon(b, x, y, i < nivel ? C[i] : OFF)));
  if (nivel < 0) for (let i = 0; i < 5; i++) { pon(b, 5 + i, 1 + i, ALE); pon(b, 9 - i, 1 + i, ALE); }
  const PR = { k: "#4d5268", a: "#8088a0", w: "#e2d6bd", m: "#c9b48c", s: "#8c7c62", c: "#34384a", v: LUZ };
  return pega(b, mapa("a.............a\nk.............k\nk.............k\nkwwwwwwwwwwwwwk\nwmmmmmmmmmmmmms\nwmvmvmmccccccms\nwmmmmmmmmmmmmms\nssssssssssssss s\n.kk.........kk.".replace(/ /g, ""), PR), 0, 6);
};
[1, 2, 3].forEach((n) => icono(`wifi-${n}`, router(n))); icono("wifi-no", router(-1)); icono("cable", router(0, true));

// Música, micrófono y pantalla compartida
icono("musica", `
...............
.....llllllll..
.....mmmmmmmm..
.....mmmmmmmm..
.....m......m..
.....m......m..
.....m......m..
.....m......m..
.....m......m..
.....m....llm..
..lllm...lmmmm.
.lmmmm...mmmms.
.mmmms...mmss..
.mmss..........
...............`, { l: "#ffc2e2", m: "#e483bd", s: "#a8508c" });
icono("../../../home/iconos/.local/share/icons/hicolor/scalable/status/dogos-microfono", `
.....kkkkk.....
....klrrrsk....
....klrrrsk....
....kcccccк....
....klrrrsk....
..k.kcccccк.k..
..k.klrrrsk.k..
..k.kcccccк.k..
..k.klrrrsk.k..
..kk.kkkkk.kk..
...kk.....kk...
....kkkkkkk....
.......k.......
.......k.......
....kkkkkkk....`.replace(/к/g, "k"), { k: "#d9dde8", l: "#ffb3a0", r: "#ec6a55", s: "#b33c38", c: "#7d2a30" });
icono("../../../home/iconos/.local/share/icons/hicolor/scalable/status/dogos-pantalla", `
...............
kkkkkkkkkkkkkkk
kaaaaaaaaaaaaak
kaaaaaawaaaaabk
kaaaaawwwaaaabk
kaaaawwwwwaaabk
kaaaaaawaaaaabk
kaaaaaawaaaaabk
kaaaaaawaaaaabk
kabbbbbbbbbbbbk
kkkkkkkrrkkkkkk
......kkk......
......kkk......
...kkkkkkkkk...
...............`, { k: "#d9dde8", a: "#ec6a55", b: "#b33c38", w: "#fff6e6", r: "#ffe08a" });

// Cielo, con la misma luz
const SOLT = ["#fff0a8", "#ffd25e", "#f2a63c"], LUNAT = ["#fffdf0", "#f3e8c2", "#cdbd94"], NUBET = ["#ffffff", "#dfe7f3", "#aebcd4"], GRIS = ["#d3dbe8", "#a9b5c9", "#7c8aa5"];
const rayos = (b, cx, cy, r) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (const q of [r, r + 1]) pon(b, Math.floor(cx + Math.cos(a) * q), Math.floor(cy + Math.sin(a) * q), SOLT[2]); } return b; };
const formaNube = (dx, dy) => varios(disco(6.2 + dx, 5 + dy, 3.6), disco(10 + dx, 6.4 + dy, 2.8), (x, y) => (y >= 5.6 + dy && y <= 9 + dy && x >= 1.2 + dx + (y > 8 + dy ? 0.8 : 0) && x <= 13.6 + dx - (y > 8 + dy ? 0.8 : 0) ? [(x - 7 - dx) / 7, (y - 6.4 - dy) / 2.6] : null), disco(3.4 + dx, 6.8 + dy, 2.3));
const luna = (cx, cy, r) => (x, y) => { const v = disco(cx, cy, r)(x, y); return v && !disco(cx + r * 0.55, cy - r * 0.3, r * 0.85)(x, y) ? v : null; };
const cielo = (n, ...capas) => { const b = lienzo(15, 15); for (const f of capas) f(b); icono("cielo-" + n, b); };
const nube = (dx, dy, t = NUBET) => (b) => mancha(b, formaNube(dx, dy), t);
const gotas = (c, l) => (b) => l.forEach(([x, y]) => pon(b, x, y, c));
cielo("sol", (b) => rayos(b, 7.5, 7.5, 5.6), (b) => mancha(b, disco(7.5, 7.5, 4.1), SOLT));
cielo("luna", (b) => mancha(b, luna(7, 7.5, 6), LUNAT), gotas("#fff6d8", [[12, 3], [13, 9]]));
cielo("sol-nube", (b) => rayos(b, 10, 4.5, 4.4), (b) => mancha(b, disco(10, 4.5, 3.3), SOLT), nube(-0.6, 4.6));
cielo("luna-nube", (b) => mancha(b, (x, y) => { const v = disco(9.5, 5, 4.9)(x, y); return v && !disco(6.8, 3.4, 4.2)(x, y) ? v : null; }, LUNAT), gotas("#fff6d8", [[5, 2]]), nube(-0.8, 5.2, GRIS));
cielo("nube", nube(0, 2.4));
cielo("niebla", nube(0, -0.4, GRIS), gotas("#d3dbe8", [...Array(11).keys()].map((i) => [i + 1, 10])), gotas("#a9b5c9", [...Array(11).keys()].map((i) => [i + 3, 12])), gotas("#7c8aa5", [...Array(9).keys()].map((i) => [i + 1, 14])));
cielo("lluvia", nube(0, 0, GRIS), gotas("#55b7ea", [[3, 10], [3, 11], [7, 10], [7, 11], [11, 10], [11, 11], [1, 13], [5, 13], [5, 14], [9, 13], [9, 14]]));
cielo("nieve", nube(0, 0), gotas("#ffffff", [[3, 10], [7, 11], [11, 10], [2, 13], [5, 13], [9, 13], [12, 13]]));
cielo("tormenta", nube(0, -0.4, GRIS), gotas("#ffd25e", [[8, 9], [7, 9], [7, 10], [6, 10], [6, 11], [7, 11], [8, 11], [7, 12], [6, 13], [6, 12], [5, 14]]), gotas("#55b7ea", [[2, 10], [2, 11], [11, 10], [11, 11]]));
