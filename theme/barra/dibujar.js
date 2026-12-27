// Dibuja los iconos de la barra y los guarda como plantillas SVG en theme/plantillas/barra/.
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
const PELO = { k: "#111215", d: "#26292c", g: "#3b3e41", m: "#5b5d5e", n: "#7b7c78", l: "#9c9c95", c: "#c4c3ba", p: "#6b5a48", q: "#8a7560", o: "#0a0a0c", w: "#e8eef4" };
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

// ---- Casetas: con luz (hay ventanas), vacía, con aviso, y la actual con Toby dentro
const TEJADO = { invierno: ["#fafcff", "#cedcf0"], primavera: ["#f5bed0", "#de96b0"], otono: ["#e88a42", "#be4e34"], verano: ["#eccc80", "#c49c58"] };
function caseta(estacion, { luz, aviso, toby }) {
  const w = toby ? 24 : 20, b = lienzo(w, 20), c = (w - 1) / 2, pared = mez(FONDO, SUP, 0.95);
  const teja = aviso ? ALE : toby ? mez(ACE, FONDO, 0.12) : mez(SUP, APA, 0.75), top = (x) => Math.round(Math.abs(x - c) - 0.5) + (toby ? 0 : 1);
  for (let x = toby ? 2 : 3; x < w - (toby ? 2 : 3); x++) for (let y = top(x) + 2; y < 20; y++) pon(b, x, y, mez(pared, x < 5 ? TEX : NEGRO, x < 5 ? 0.12 : x > w - 6 ? 0.28 : x % 3 ? 0 : 0.14));
  if (toby) {
    for (let y = 3; y < 20; y++) for (let x = 3; x < 21; x++) if (y >= top(x) + 3) pon(b, x, y, x === 3 || x === 20 ? mez(ACE, FONDO, 0.5) : mez(ACE, BLANCO, y < 11 ? 0.32 : 0.12));
    pega(b, mapa(toby === "duerme" ? DUERME : ATENTO, PELO), 4, toby === "duerme" ? 8 : 7);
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
  guardar(`${e}/caseta-toby`, caseta(e, { toby: "atento" }), 40, 32); guardar(`${e}/caseta-toby-duerme`, caseta(e, { toby: "duerme" }), 40, 32);
}

guardar("toby", mapa(ATENTO, PELO), 32, 24); guardar("toby-duerme", mapa(DUERME, PELO), 32, 24); // para la barra mínima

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

// ---- Iconos de 10x10 celdas. "#" encendido, "o" apagado, "a" acento, "s" sombra
const PAL = { "#": TEX, o: mez(SUP, APA, 0.35), a: ACE, s: mez(APA, TEX, 0.35), g: col("grupo"), x: ALE };
const icono = (nombre, filas) => guardar(nombre, mapa(filas, PAL), 16, 16);
icono("huella", "...a..a...\n..aa..aa..\na.aa..aa.a\naa......aa\naa.aaaa.aa\n..aaaaaa..\n.aaaaaaaa.\n.aaaaaaaa.\n..aa..aa..");
const wifi = (a, m) => `..${a.repeat(6)}..\n.${a}${a}....${a}${a}.\n${a}...${m}${m}...${a}\n..${m.repeat(6)}..\n..${m}....${m}..\n....##....\n...####...\n....##....`;
icono("wifi-1", wifi("o", "o")); icono("wifi-2", wifi("o", "#")); icono("wifi-3", wifi("#", "#"));
icono("wifi-no", "..oooooo.x\n.oo....oxo\no...oo.x.o\n..ooooxo..\n..o..x.o..\n....xo....\n...xooo...\n..x.oo....");
icono("cable", "...####...\n...#..#...\n...####...\n....##....\n.########.\n.#..##..#.\n###.##.###\n#.#.##.#.#\n###.##.###");
const vol = (a, b) => `....#.....\n...##..${b}..\n####.${a}..${b}.\n####..${a}.${b}.\n####..${a}.${b}.\n####.${a}..${b}.\n...##..${b}..\n....#.....`;
icono("volumen-1", vol("o", "o")); icono("volumen-2", vol("#", "o")); icono("volumen-3", vol("#", "#"));
icono("volumen-no", "....o.....\n...oo.....\noooo.x...x\noooo..x.x.\noooo...x..\noooo..x.x.\n...oo.x..x\n....o.....");
const brillo = (r) => `....${r}${r}....\n.${r}......${r}.\n...####...\n..######..\n${r}.######.${r}\n${r}.######.${r}\n..######..\n...####...\n.${r}......${r}.\n....${r}${r}....`;
icono("brillo-1", brillo("o").replace(/#/g, "s")); icono("brillo-2", brillo("o")); icono("brillo-3", brillo("#"));
// Cielo
icono("cielo-sol", brillo("a").replace(/#/g, "a"));
icono("cielo-luna", "...###....\n..###.....\n.###......\n.###......\n.###......\n.####...#.\n..#######.\n...#####..");
const nube = "...###....\n..#####...\n.######s..\n.######ss.\n######ssss\n#####sssss\n.ssssssss.";
icono("cielo-nube", nube);
icono("cielo-sol-nube", "......aa..\n..##.aaaa.\n.####aaaaa\n######aaaa\n#######aa.\n######sss.\n#####sssss\n.ssssssss.");
icono("cielo-luna-nube", "......##..\n..ss.##...\n.ssss##...\nssssss##.#\nsssssss##.\nssssssooo.\nsssssooooo\n.oooooooo.");
icono("cielo-niebla", "..######..\n..........\n#########.\n..........\n.sssssssss\n..........\nssssssss..\n..........\n..oooooo..");
icono("cielo-lluvia", nube + "\n.g..g..g..\ng..g..g...");
icono("cielo-nieve", nube + "\n.#..#..#..\n...#..#...");
icono("cielo-tormenta", nube + "\n...aa..g..\n..aa..g...\n...a......");
