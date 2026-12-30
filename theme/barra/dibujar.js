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
function guardar(nombre, b, ancho, alto, celda = 2) {   // celda: cuántos píxeles de pantalla mide cada una
  const pw = ancho * 1.25, ph = alto * 1.25, ox = Math.floor((pw - b.w * celda) / 2), oy = Math.floor((ph - b.h * celda) / 2), W = ancho * 2, H = alto * 2;
  const real = (x, y) => { const i = Math.floor((x - ox) / celda), j = Math.floor((y - oy) / celda); return x < ox || y < oy || i >= b.w || j >= b.h ? null : b.px[j * b.w + i]; };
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
// Charlotte: franja blanca, orejas dobladas color miel y sus moños
const MIEL = { h: "#c98f58", H: "#dcab78", d: "#9a6238", D: "#6b3f26", w: "#e9e2d8", W: "#fdfaf3", s: "#bdb3aa", o: "#1d1412", e: "#ffffff", n: "#5a3433", N: "#8a5a55", b: "#7a4a42", t: "#d0708a", r: "#a63a4c", R: "#5e1626" };
const ATENTA = `
.....hhWWhh.....
..rRhHhWWhHhRr..
.rRdhhhWWhhhdRr.
DddhhhhWWhhhhddD
DddheohWWheohddD
DddhoohWWhoohddD
.DdhhhWWWWhhhdD.
..dhhWWNNWWhhd..
....WWWnnWWW....
....sWWbbWWs....
....ssbWWbss....
.....swwwws.....`;
const DORMIDA = ATENTA.replace("DddheohWWheohddD", "DddhhhhWWhhhhddD").replace("DddhoohWWhoohddD", "DddhDDhWWhDDhddD");
const SONRIE = ATENTA.replace("....sWWbbWWs....", "....sWbttbWs....").replace("....ssbWWbss....", "....sswttwss....").replace(".....swwwws.....", ".....swttws.....");
// Gesto: [dibujo, celdas a la derecha, celdas hacia abajo]. El último es el suyo: Toby bosteza y Charlotte saca la lengua
const gestos = (despierto, dormido, suyo) => ({ "": [despierto, 0, 0], "-duerme": [dormido, 0, 1], "-izquierda": [despierto, -1, 0], "-derecha": [despierto, 1, 0], "-gesto": [suyo, 0, 0] });
const PERROS = {
  toby: { pelo: PELO, patas: [PELO.l, PELO.n, PELO.m], gestos: gestos(ATENTO, DUERME, BOSTEZA) },
  charlotte: { pelo: MIEL, patas: [MIEL.W, MIEL.w, MIEL.s], gestos: gestos(ATENTA, DORMIDA, SONRIE) },
};

// ---- Casetas: con luz (hay ventanas), vacía, con aviso, y la actual con su perro dentro
const TEJADO = { invierno: ["#fafcff", "#cedcf0"], primavera: ["#f5bed0", "#de96b0"], otono: ["#e88a42", "#be4e34"], verano: ["#eccc80", "#c49c58"] };
function caseta(estacion, { luz, aviso, perro, gesto }) {
  const w = perro ? 24 : 20, b = lienzo(w, 20), c = (w - 1) / 2, pared = mez(FONDO, SUP, 0.95);
  const teja = aviso ? ALE : perro ? mez(ACE, FONDO, 0.12) : mez(SUP, APA, 0.75), top = (x) => Math.round(Math.abs(x - c) - 0.5) + (perro ? 0 : 1);
  for (let x = perro ? 2 : 3; x < w - (perro ? 2 : 3); x++) for (let y = top(x) + 2; y < 20; y++) pon(b, x, y, mez(pared, x < 5 ? TEX : NEGRO, x < 5 ? 0.12 : x > w - 6 ? 0.28 : x % 3 ? 0 : 0.14));
  if (perro) {
    for (let y = 3; y < 20; y++) for (let x = 3; x < 21; x++) if (y >= top(x) + 3) pon(b, x, y, x === 3 || x === 20 ? mez(ACE, FONDO, 0.5) : mez(ACE, BLANCO, y < 11 ? 0.32 : 0.12));
    const { pelo, patas, gestos } = PERROS[perro], [cara, dx, dy] = gestos[gesto]; pega(b, mapa(cara, pelo), 4 + dx, 7 + dy);
    for (let x = 3; x < 21; x++) pon(b, x, 19, mez(SUP, APA, x < 12 ? 0.7 : 0.45));
    for (const x of [7, 8, 9, 14, 15, 16]) { pon(b, x, 18, x === 8 || x === 15 ? patas[0] : patas[1]); pon(b, x, 19, patas[2]); } // patas en el umbral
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
  for (const perro in PERROS) for (const gesto in PERROS[perro].gestos) guardar(`${e}/caseta-${perro}${gesto}`, caseta(e, { perro, gesto }), 40, 32);
}

for (const perro in PERROS) for (const [gesto, [cara, dx]] of Object.entries(PERROS[perro].gestos)) guardar(perro + gesto, pega(lienzo(18, 12), mapa(cara, PERROS[perro].pelo), 1 + dx, 0), 32, 24); // sin caseta, para la barra mínima

// Los iconos que se pueden elegir van en plantillas/piezas/<pieza>/<opción>/<estado>.svg (ajustes/catalogo.toml).
// Esta los guarda en el hueco ancho, de 32x24 (20x15 celdas); "icono", en el cuadrado de 24x24 (15x15)
const pieza = (cual, opcion, estado, b) => guardar(`../piezas/${cual}/${opcion}/${estado}`, b, 32, 24);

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
// Diez niveles: hasta 8, 20, 30... y 100 %, sueltos y con "-carga" (enchufada). La chuleta tiene seis mordiscos y repite alguno
const deBateria = (opcion, ancho, hacer) => { for (let n = 0; n < 10; n++) for (const carga of [false, true]) guardar(`../piezas/bateria/${opcion}/bateria-${n}${carga ? "-carga" : ""}`, hacer(n, carga), ancho, 24); };
deBateria("chuleta", 32, (n, carga) => carne([0, 1, 2, 2, 3, 3, 4, 4, 5, 5][n] / 5, carga));
// Señales de los otros dos: el rayo, siempre amarillo (en primavera el acento es rosa), y "!" si queda poca, que se nota también sin color
const ENERGIA = "#ffd25e", ACERO = { l: "#eef3f8", c: "#c3ccd8", m: "#9aa6b6", s: "#6d7a8c" }, TINTE = col("#1c1626");
const RAYO = "...##\n..##.\n.##..\n.####\n..##.\n.##..\n.#...\n#....", POCA = "##\n##\n##\n##\n..\n##\n##";
const metal = (grave) => (grave ? { l: mez(ALE, BLANCO, 0.65), c: ALE, m: ACERO.m, s: mez(ALE, TINTE, 0.35) } : ACERO);
// Un plato de perro: la base es más ancha que la boca, y el frente queda liso porque ahí escribe la barra el número.
// El aro claro (o) va cerrado: con la boca solo oscura, vacío parecía una pesa. Con el montón en pico sobra: parecía un alero.
// Mide 25 de ancho: las cinco últimas son para la señal. Vacías, dejan a la derecha el mismo borde que tiene la barra a la izquierda
const CUENCO = `
.....oooooooooo.....
...ooddddddddddoo...
..oeeeeeeeeeeeeeeo..
..oeeeeeeeeeeeeeeo..
..rrrrrrrrrrrrrrrr..
..lccccccccccccccs..
..lccccccccccccccs..
..lccccccccccccccs..
..lccccccccccccccs..
.lccccccccccccccccs.
.lccccccccccccccccs.
.lccccccccccccccccs.
pppppppppppppppppppp`;
// Croquetas sueltas de 2x2, [x, y], en el orden en que se sirven. Ninguna queda a la altura de su vecina y entre ellas se ve la
// sombra del montón (JUNTA): en hileras iguales parecían tejas. La última rebosa por el borde
const CROQUETAS = [[9, 4], [3, 4], [15, 4], [6, 3], [12, 3], [10, 1], [7, 0], [4, 1], [13, 0], [16, 2], [10, -1], [1, 5]], SERVIDAS = [0, 1, 3, 4, 5, 6, 7, 8, 10, 12];
const COMIDA = [["#eab071", "#c67d3f"], ["#dd9a58", "#b06a35"]], JUNTA = "#6e3c20";
deBateria("tazon", 40, (n, carga) => {
  const grave = !n && !carga, leve = n === 1 && !carga, m = metal(grave), aro = "#dfe6ee"; // con poca, el labio (r) y el pie (p) también avisan
  const b = pega(lienzo(25, 15), mapa(CUENCO, { ...m, d: "#2a2130", e: "#3d3142", o: n > 5 ? null : grave ? mez(col(aro), ALE, 0.55) : aro, r: leve ? ACE : m.l, p: leve ? ACE : mez(grave ? ALE : col(ACERO.c), TINTE, 0.45) }), 0, 2);
  const plato = CROQUETAS.slice(0, SERVIDAS[n]), cerca = (x, y) => plato.filter(([i, j]) => x > i - 2 && x < i + 3 && y > j - 2 && y < j + 3).length;
  for (let y = 0; y < 6; y++) for (let x = 3; x < 17; x++) if (cerca(x, y) > (y < 5 ? 1 : 0)) pon(b, x, y, JUNTA);   // entre dos croquetas, o en el fondo del plato
  plato.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) pon(b, x + k % 2, y + (k >> 1), COMIDA[i % 2][k >> 1]); });
  if (carga) pega(b, mapa(RAYO, { "#": ENERGIA }), 20, 2); else if (n < 2) pega(b, mapa(POCA, { "#": n ? ACE : ALE }), 21, 3);
  return b;
});
// La pila de siempre, tumbada. Un solo verde: el paso de rojo a verde es del sonido. El rayo va dentro y el número, al lado, en la
// letra del escritorio: encima taparía la carga
const VERDE = ["#a6e08a", "#6cbf5f", "#3f8a4c"], CARGA = [1, 3, 4, 6, 7, 9, 10, 12, 14, 16];
deBateria("pila", 32, (n, carga) => {
  const grave = !n && !carga, aviso = grave ? ALE : ACE, m = metal(grave), b = lienzo(20, 15), hueco = mez(FONDO, NEGRO, 0.3);
  const [luz, base, sombra] = n < 2 && !carga ? [mez(aviso, BLANCO, 0.45), aviso, mez(aviso, NEGRO, 0.35)] : VERDE;
  for (let x = 1; x < 17; x++) { pon(b, x, 2, m.l); pon(b, x, 12, m.s); }
  for (let y = 3; y < 12; y++) {
    pon(b, 0, y, m.l); pon(b, 17, y, m.s); if (y > 4 && y < 10) { pon(b, 18, y, m.l); pon(b, 19, y, m.s); }
    for (let x = 1; x < 17; x++) pon(b, x, y, x > CARGA[n] ? hueco : y < 5 ? luz : y > 9 ? sombra : base);
  }
  if (carga) { // el borde del rayo, verde oscuro sobre la carga y del color del hueco fuera: así no tapa dónde acaba
    const r = mapa(RAYO, { "#": ENERGIA });
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) if (r.px[y * 5 + x] && y + j >= 0) pon(b, 7 + x + i, 3 + y + j, 7 + x + i > CARGA[n] ? hueco : "#24603a");
    pega(b, r, 7, 3);
  }
  else if (n < 2) pega(b, mapa(POCA, { "#": aviso }), 9, 4);
  return b;
});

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
icono("../piezas/menu/huella/huella", `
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

// Aspa roja centrada en (cx, cy): "no hay" o "apagado"
const aspa = (b, cx, cy, r) => { for (let i = -r; i <= r; i++) for (const d of [0, 1]) { pon(b, cx + i + d, cy + i, ALE); pon(b, cx - i + d, cy + i, ALE); } return b; };

// Barras que crecen: volumen y brillo, en los avisos grandes
const NIVEL = ["#d9573f", "#e8b84a", "#6fbf73"];   // el volumen, igual en los avisos y en los iconos de la barra
const TINTA = { volumen: NIVEL, brillo: ["#b9793a", "#e0a03f", "#ffd25e", "#fff0a8"] };
const tono = (lista, q) => { const k = q * (lista.length - 1), i = Math.min(lista.length - 2, Math.floor(k)); return mez(col(lista[i]), col(lista[i + 1]), k - i); };
const barras = ({ cuantas, ancho, hueco, base, paso, nivel, tinta }) => {
  const h = base + paso * (cuantas - 1), b = lienzo(cuantas * (ancho + hueco) - hueco, h);
  for (let k = 0; k < cuantas; k++) {
    const c = tono(TINTA[tinta], k / (cuantas - 1)), alto = base + paso * k;
    const vacia = tinta === "volumen" && nivel >= 0 ? mez(c, FONDO, 0.55) : OFF;   // en el volumen se ve el camino hasta el verde
    const T = k < nivel ? [mez(c, BLANCO, 0.4), c, mez(c, FONDO, 0.3)] : [vacia, vacia, vacia];
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) pon(b, k * (ancho + hueco) + x, h - 1 - y, T[y === alto - 1 || !x ? 0 : x === ancho - 1 ? 2 : 1]);
  }
  return b;
};
// Wifi: solo las ondas, cada una de un color, con un punto en la base. Curvas de dos celdas de
// grosor y dos de hueco, con escalones que bajan parejos (7-3-2-1) y luz por el lado de fuera
const ONDAS = `
......3333333......
...3333333333333...
.33333.......33333.
3333...........3333
33...............33
......2222222......
....22222222222....
...2222.....2222...
...22.........22...
.......11111.......
......1111111......
......11...11......
...................
........000........
........000........`.trim().split("\n");
const ondas = (nivel) => {
  const b = lienzo(19, 15), C = ["#ffd25e", "#7fd6a4", "#55b7ea", "#a99bf0"];
  ONDAS.forEach((f, y) => [...f].forEach((k, x) => {
    if (k === ".") return;
    const c = nivel < 0 || k > nivel ? OFF : col(C[k]), fuera = y === 0 || (ONDAS[y - 1][x] !== k);   // celda que mira arriba
    pon(b, x, y, c === OFF ? OFF : fuera ? mez(c, BLANCO, 0.35) : c);
  }));
  return b;
};
[1, 2, 3].forEach((n) => guardar(`../piezas/wifi/arcoiris/wifi-${n}`, ondas(n), 32, 24)); guardar("../piezas/wifi/arcoiris/wifi-no", aspa(ondas(-1), 9, 7, 4), 32, 24);
icono("../piezas/cable/conector/cable", `
...............
......aab......
......aab......
......aab......
....llllllll...
....lwwwwwws...
....lwwwwwws...
....lwwwwwws...
....lsssssss...
....yoyoyoyo...
....yoyoyoyo...
....yoyoyoyo...
...............`, { a: "#8fe0f5", b: "#3c86dc", l: "#fff6e6", w: "#f4e6c6", s: "#c9b48c", y: "#ffd25e", o: "#8a6a2c" });

// ---- Wifi y sonido, en varias versiones con los mismos nombres de estado
const tres = (c, claro = 0.35, oscuro = 0.28) => [mez(c, BLANCO, claro), c, mez(c, FONDO, oscuro)];   // luz, base y sombra de un color
// Pinta un mapa de números con un color: 0 siempre encendido, 1 a 3 según el nivel. El filo de arriba, más claro
const porNivel = (b, f, nivel, [claro, base], x0 = 0, y0 = 0) => {
  f.forEach((l, y) => [...l].forEach((k, x) => {
    if (k === ".") return;
    const filo = y === 0 || (f[y - 1][x] || ".") !== k;
    pon(b, x + x0, y + y0, nivel < 0 || +k > nivel ? OFF : filo ? claro : base);
  }));
  return b;
};
const despeja = (b, cx, cy, r) => { for (let i = -r; i <= r; i++) for (const d of [-1, 0, 1, 2]) { pon(b, cx + i + d, cy + i, null); pon(b, cx - i + d, cy + i, null); } return b; };   // un filo vacío para el aspa
const deWifi = (opcion, hacer, x, y, r = 3) => { [1, 2, 3].forEach((n) => pieza("wifi", opcion, `wifi-${n}`, hacer(n))); pieza("wifi", opcion, "wifi-no", aspa(despeja(hacer(-1), x, y, r), x, y, r)); };
// Las mismas ondas en un solo color: azul cielo, o el del texto de la estación. Un azul por onda no servía:
// el más oscuro, justo el de la mejor señal, casi no se distinguía de una onda apagada
const CLARO = [TEX, mez(TEX, FONDO, 0.15), mez(TEX, FONDO, 0.42)];
for (const [opcion, tonos] of [["cielo", tres(col("#7fd3f3"))], ["claro", CLARO]]) deWifi(opcion, (n) => porNivel(lienzo(20, 15), ONDAS, n, tonos), 15, 11);

// Sonido: algo que suena, con una, dos o tres ondas. En silencio no hay ondas, solo el aspa
const GRUESAS = `
......33...
.......33..
...22...33.
....22..33.
11...22..33
.11..22..33
.11..22..33
.11..22..33
11...22..33
....22..33.
...22...33.
.......33..
......33...`.trim().split("\n");
const deSonido = (opcion, quien, tonos, x, ondas, aparte = 3) => {
  for (let n = 0; n <= 10; n++) pieza("sonido", opcion, `volumen-${n}`, pega(porNivel(lienzo(20, 15), ondas, Math.ceil(n / 4), tonos, x, 1), quien(false), 0, 0));
  pieza("sonido", opcion, "volumen-no", aspa(pega(lienzo(20, 15), quien(true), 0, 0), x + aparte, 7, 3));
};
const ALTAVOZ = `
.......
.......
......l
.....lm
....lmm
lllllmm
lmmmmmm
lmmmmmm
mmmmmms
msssmms
....sms
.....ss
......s`;
deSonido("altavoz", (calla) => { const [l, m, s] = calla ? tres(APA) : CLARO; return mapa(ALTAVOZ, { l, m, s }); }, CLARO, 8, GRUESAS, 4);
// El volumen con todos sus pasos: un dibujo cada diez por ciento y otro en silencio, sin escala ni raya. El color es de cada
// sitio, no del nivel: lo vacío se ve apagado en vez de desaparecer, y el nivel se lee también por la longitud y la raya clara
const paso = (q, lleno, resto) => (lleno ? tono(NIVEL, q) : mez(tono(NIVEL, q), FONDO, 1 - resto));
const deVolumen = (opcion, hacer) => { for (let n = 0; n <= 10; n++) pieza("sonido", opcion, `volumen-${n}`, hacer(n)); pieza("sonido", opcion, "volumen-no", hacer(-1)); };
// Un picó, el equipo de sonido de las fiestas del Caribe colombiano: marcos plateados, costados de color, marquesina con dos
// medallones y, abajo, un panel de neón con su tira de luces. El número lo escribe la barra sobre el panel, que por eso solo
// lleva tres franjas oscuras (h, i, j). En silencio se apaga: cada color pasa a un gris de la estación
const NEON = { p: "#eef3fa", q: "#b9c4d6", r: "#7f8ca6", c: "#f59a4e", d: "#e27a34", e: "#a94f28", f: "#b8602f", z: "#5fd6d0", w: "#b4f3ec", m: "#ff7ac0", a: "#8a7bff", b: "#4a3a9c", h: "#2b1f52", i: "#46256a", j: "#6d2c75" };
const CALLA = { p: 0.85, q: 0.6, r: 0.35, c: 0.45, d: 0.35, e: 0.2, f: 0.3, z: 0.7, w: 0.7 };   // cuánto se acerca a "apagado"; lo demás es panel sin luz
const conNeon = (mudo, filas) => mapa(filas, Object.fromEntries(Object.entries(NEON).map(([k, c]) => [k, !mudo ? c : CALLA[k] ? mez(SUP, APA, CALLA[k]) : mez(SUP, FONDO, 0.5)])));
const PICO = `
...pppppppppppppp...
.fzfphhhhhhhhhhqfzf.
.zwzphhhhhhhhhhqzwz.
.fzfphhhhhhhhhhqfzf.
.rrrrrrrrrrrrrrrrrr.
.ppppppppppppppppqq.
cphhhhhhhhhhhhhhhhqe
cpiiiiiiiiiiiiiiiiqe
cpiiiiiiiiiiiiiiiiqe
cpjjjjjjjjjjjjjjjjqe
cpjjjjjjjjjjjjjjjjqe
cpjjjjjjjjjjjjjjjjqe
cpababababababababre
.dqqqqqqqqqqqqqqqre.
..eee..........eee..`;
const TURBO = `
..pppppppppp..
.fzfhhmmhhfzf.
.zwzhmmmmhzwz.
.fzfzzzzzzfzf.
.rrrrrrrrrrrr.
.ppppppppppqq.
cphhhhhhhhhhqe
cpiiiiiiiiiiqe
cpiiiiiiiiiiqe
cpjjjjjjjjjjqe
cpjjjjjjjjjjqe
cpjjjjjjjjjjqe
cpabababababre
.dqqqqqqqqqre.
.eee......eee.`;
deVolumen("pico", (n) => {
  const b = conNeon(n < 0, PICO);
  for (let x = 0; x < 10 && n >= 0; x++) for (let y = 1; y < 4; y++) pon(b, 5 + x, y, paso(x / 9, x < n, 0.35));
  return n < 0 ? aspa(b, 9, 9, 2) : b;
});
deVolumen("turbo", (n) => {
  const b = pega(lienzo(20, 15), conNeon(n < 0, TURBO), 0, 0), lleno = Math.round(n * 1.1);
  for (let y = 0; y < 11; y++) for (let x = 16; x < 19; x++) pon(b, x, 13 - y, n < 0 ? OFF : paso(y / 10, y < lleno, 0.45));
  for (let x = 15; x < 20 && n >= 0; x++) pon(b, x, 13 - lleno, TEX);
  return n < 0 ? aspa(b, 6, 9, 2) : b;
});
// Un triángulo que crece hacia la derecha; la raya marca por dónde va
deVolumen("triangulo", (n) => {
  const b = lienzo(20, 15), raya = n < 0 ? -9 : Math.round(n * 1.9);
  for (let x = 0; x < 20; x++) if (Math.abs(x - raya) > 1) for (let y = 11 - Math.floor(x / 2); y < 13; y++) pon(b, x, y, n < 0 ? OFF : paso(x / 19, x < raya, 0.45));
  for (let y = 0; y < 15; y++) pon(b, raya, y, TEX);
  return n < 0 ? aspa(b, 4, 4, 3) : b;
});
// Avisos grandes, al pulsar las teclas de volumen y brillo
const AVISO = { cuantas: 10, ancho: 6, hueco: 2, base: 4, paso: 2 };
for (let n = 0; n <= 10; n++) for (const tinta of ["volumen", "brillo"]) guardar(`../avisos/${tinta}-${n}`, barras({ ...AVISO, nivel: n, tinta }), 128, 40);
guardar("../avisos/volumen-no", aspa(barras({ ...AVISO, nivel: -1, tinta: "volumen" }), 38, 11, 7), 128, 40);

// Campana de las notificaciones: vacía, con avisos y en "no molestar"
const CAMPANA = `
......kk.......
......ll.......
....llmmmm.....
...lmmmmmms....
...lmmmmmms....
...lmmmmmms....
...lmmmmmms....
...lmmmmmms....
..llmmmmmmss...
.llmmmmmmmmss..
.ssssssssssss..
...............
.....kkkk......
......kk.......`;
const campana = (viva) => mapa(CAMPANA, viva ? { l: "#fff0a8", m: "#ffd25e", s: "#d99a35", k: "#b9793a" } : { l: APA, m: mez(SUP, APA, 0.6), s: mez(SUP, APA, 0.4), k: OFF });
for (const [estado, b] of [["", campana(false)], ["-avisos", campana(true)], ["-callada", aspa(campana(false), 6, 6, 4)]]) icono("../piezas/campana/clasica/campana" + estado, b);

// Con número: va dentro del dibujo, en una chapa encima de la campana. Del 1 al 9 y, a partir de ahí, un +
const CIFRAS = { 1: ".#.##..#..#.###", 2: "##...#.#.#..###", 3: "##...#.#...###.", 4: "#.##.####..#..#", 5: "####..##...###.", 6: ".###..####.####", 7: "###..#.#..#..#.", 8: "####.#####.####", 9: "####.####..###.", mas: "....#.###.#...." };
const chapa = (campana, cifra, tinta) => {
  const b = pega(lienzo(17, 14), campana, 0, 0), dentro = (x, y, g) => x >= 10 - g && y <= 6 + g && !((x === 10 - g || x === 16) && (y === 6 + g || (y === 0 && !g)));
  for (let y = 0; y < 8; y++) for (let x = 9; x < 17; x++) if (dentro(x, y, 1)) pon(b, x, y, dentro(x, y, 0) ? tinta : null);   // el borde vacío la separa de la campana
  [...CIFRAS[cifra]].forEach((c, i) => { if (c === "#") pon(b, 12 + i % 3, 1 + Math.floor(i / 3), FONDO); });
  return b;
};
for (const cifra in CIFRAS) {
  guardar(`../piezas/campana/clasica/campana-avisos-${cifra}`, chapa(campana(true), cifra, TEX), 28, 24);
  guardar(`../piezas/campana/clasica/campana-callada-${cifra}`, chapa(aspa(campana(false), 4, 7, 3), cifra, APA), 28, 24);
}

// Se está grabando la pantalla
guardar("grabando", mapa("...####...\n.########.\n.########.\n###....###\n###....###\n###....###\n###....###\n.########.\n.########.\n...####...", { "#": ALE }), 24, 24);

// Teclado: va debajo de las letras del idioma, que las escribe Waybar
const TECLADO = { k: mez(SUP, APA, 0.45), l: APA, m: mez(SUP, APA, 0.75) };
guardar("teclado", mapa(`
.kkkkkkkkkkkkkkk.
klllllllllllllllk
kl.l.l.l.l.l.l.lk
klllllllllllllllk
kl.l.l.....l.l.lk
kmmmmmmmmmmmmmmmk
.kkkkkkkkkkkkkkk.`, TECLADO), 28, 12);
// En la barra mínima va al lado de las letras y le cabe una fila más
guardar("teclado-minima", mapa(`
.kkkkkkkkkkkkkkk.
klllllllllllllllk
kl.l.l.l.l.l.l.lk
klllllllllllllllk
kl.l.l.l.l.l.l.lk
klllllllllllllllk
kl.l.l.....l.l.lk
kmmmmmmmmmmmmmmmk
.kkkkkkkkkkkkkkk.`, TECLADO), 28, 16);

// Música, micrófono y pantalla compartida
const NOTA = `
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
...............`;
icono("../piezas/musica/nota/musica", NOTA, { l: "#ffc2e2", m: "#e483bd", s: "#a8508c" });
icono("../piezas/musica/nota/musica-pausa", NOTA, { l: mez(SUP, APA, 0.9), m: mez(SUP, APA, 0.65), s: mez(SUP, APA, 0.35) });   // todo en pausa
// Pegar en theme/barra/dibujar.js, justo después de las dos líneas de "../piezas/musica/nota/".
// Cámara de fotos, para el apartado de capturas de la app: cuerpo coral, tapa crema, objetivo azul y flash amarillo.
// Colores fijos, como la campana y la nota.
const CAMARA = `
....hhhhh......
...hccccck.yyY.
.hhcccccck.yYY.
hccccccccccccck
llllllwwwllllls
lmmmmwaabvmmmms
lmmmwaWabbvmmms
lmmmwaabbnvmmms
lmmmwabbnnvmmms
mmmmmwbnnvmmmms
mmmmmmvvvmmmmss
.sssssssssssss.`;
icono("capturas", CAMARA, {
  h: "#fffbee", c: "#efe2c6", k: "#bfa98a",                  // tapa: luz, base y sombra
  l: "#ff9f80", m: "#ee7558", s: "#b54a42",                  // cuerpo
  w: "#fffbee", v: "#bfa98a",                                // aro del objetivo
  W: "#ffffff", a: "#8fdcff", b: "#3f9fe6", n: "#245fa8",    // cristal
  y: "#fff0a8", Y: "#ffd25e",                                // flash
});
const MICRO = `
.....kkkkk.....
....klrrrsk....
....klrrrsk....
....kccccck....
....klrrrsk....
..k.kccccck.k..
..k.klrrrsk.k..
..k.kccccck.k..
..k.klrrrsk.k..
..kk.kkkkk.kk..
...kk.....kk...
....kkkkkkk....
.......k.......
.......k.......
....kkkkkkk....`;
const doble = (b) => { const g = lienzo(b.w * 2, b.h * 2); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) pon(g, x, y, b.px[(y >> 1) * b.w + (x >> 1)]); return g; };
icono("../../../home/iconos/.local/share/icons/hicolor/scalable/status/dogos-microfono", MICRO, { k: "#d9dde8", l: "#ffb3a0", r: "#ec6a55", s: "#b33c38", c: "#7d2a30" });
guardar("../avisos/microfono", doble(mapa(MICRO, { k: "#d9dde8", l: "#ffb3a0", r: "#ec6a55", s: "#b33c38", c: "#7d2a30" })), 48, 48);
guardar("../avisos/microfono-no", aspa(doble(mapa(MICRO, { k: APA, l: OFF, r: OFF, s: OFF, c: SUP })), 14, 14, 10), 48, 48);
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
const cielo = (n, ...capas) => { const b = lienzo(15, 15); for (const f of capas) f(b); icono("../piezas/clima/clasico/cielo-" + n, b); };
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

// Los mismos cielos en movimiento, para el panel del clima: una tira por icono, con los fotogramas en fila y a 200 ms cada
// uno. El primero es el dibujo fijo y el último enlaza con él. Todo avanza de celda en celda y solo se mueve lo que se movería.
const vivo = (n, cuantos, capas) => {
  const tira = lienzo(15 * cuantos, 15);
  for (let f = 0; f < cuantos; f++) { const b = lienzo(15, 15); for (const capa of capas(f)) capa(b); pega(tira, b, 15 * f, 0); }
  guardar("../piezas/clima/clasico/vivo-" + n, tira, 24 * cuantos, 24);
};
// La nube se mece una celda sin dar un salto: asoma por delante, se mueve la luz y recoge por detrás
const mecida = (dx, dy, f, t = NUBET) => (b) => mancha(b, varios(...[[0], [0, 1], [1, 0], [1]][Math.max(0, Math.min(3, f - 4, 15 - f))].map((i) => formaNube(dx + i, dy))), t);
// Los rayos encogen una celda por turnos: primero los inclinados (1) y luego los rectos (0)
const encoge = (cx, cy, r, f) => (b) => { if (f & 4) for (let k = f < 8 ? 1 : 0; k < 8; k += 2) { const a = k * Math.PI / 4; pon(b, Math.floor(cx + Math.cos(a) * (r + 1)), Math.floor(cy + Math.sin(a) * (r + 1)), null); } };
const titila = (x, y, f) => gotas(f === 0 || f === 3 ? LUNAT[2] : LUNAT[1], f >= 0 && f < 4 ? [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] : []);   // la estrella se abre en cruz
const cae = (l, f) => l.map(([x, y]) => [x, 9 + (y - 9 + f) % 6]);   // de la nube (fila 9) al borde (14); lo que sale por abajo entra por arriba
const resbala = (f) => Math.min(f % 16, 15 - f % 16) >> 1;   // la niebla: tres celdas de ida y tres de vuelta
vivo("sol", 16, (f) => [(b) => rayos(b, 7.5, 7.5, 5.6), encoge(7.5, 7.5, 5.6, f), (b) => mancha(b, disco(7.5, 7.5, 4.1), SOLT)]);
vivo("luna", 16, (f) => [(b) => mancha(b, luna(7, 7.5, 6), LUNAT), titila(12, 3, f - 3), titila(13, 9, f - 10), gotas("#fff6d8", [[12, 3], [13, 9]])]);
vivo("sol-nube", 16, (f) => [(b) => rayos(b, 10, 4.5, 4.4), encoge(10, 4.5, 4.4, f), (b) => mancha(b, disco(10, 4.5, 3.3), SOLT), mecida(-0.6, 4.6, f)]);
vivo("luna-nube", 16, (f) => [(b) => mancha(b, (x, y) => { const v = disco(9.5, 5, 4.9)(x, y); return v && !disco(6.8, 3.4, 4.2)(x, y) ? v : null; }, LUNAT), titila(5, 2, f - 9), gotas("#fff6d8", [[5, 2]]), mecida(-0.8, 5.2, f, GRIS)]);
vivo("nube", 16, (f) => [mecida(0, 2.4, f)]);
vivo("niebla", 16, (f) => [nube(0, -0.4, GRIS), ...[["#d3dbe8", 1, 11, 10, resbala(f)], ["#a9b5c9", 3, 11, 12, -resbala(f + 1)], ["#7c8aa5", 1, 9, 14, resbala(f)]].map(([c, x, n, y, s]) => gotas(c, [...Array(n).keys()].map((i) => [x + i + s, y])))]);
vivo("lluvia", 6, (f) => [nube(0, 0, GRIS), gotas("#55b7ea", cae([[3, 10], [3, 11], [7, 10], [7, 11], [11, 10], [11, 11], [1, 13], [5, 13], [5, 14], [9, 13], [9, 14]], f))]);
// Los copos bajan a mitad de paso, unos en los fotogramas pares y otros en los impares, y la brisa los desvía una celda
vivo("nieve", 12, (f) => [nube(0, 0), gotas("#ffffff", [[3, 10], [7, 11], [11, 10], [5, 13], [2, 13], [9, 13], [12, 13]].map(([x, y], i) => {
  const p = f + i % 2 >> 1; return [x + (p % 6 > 1 && p % 6 < 5), cae([[0, y]], p)[0][1]];
}).filter(([, y]) => y > 9))]);   // en la fila 9, blanco con blanco, parecerían un bulto de la nube
// El relámpago: 1,2 s encendido, se apaga en ámbar, falta 0,4 s y vuelve a bajar de la nube. Uno cada 2,4 s
const RELAMPAGO = [[8, 9], [7, 9], [7, 10], [6, 10], [6, 11], [7, 11], [8, 11], [7, 12], [6, 13], [6, 12], [5, 14]];
vivo("tormenta", 12, (f) => [nube(0, -0.4, GRIS), gotas(f === 6 || f === 7 ? SOLT[2] : SOLT[1], RELAMPAGO.slice(0, f < 8 ? 11 : [0, 0, 4, 8][f - 8])), gotas("#55b7ea", cae([[2, 10], [2, 11], [11, 10], [11, 11]], f))]);

// El sol que sale y el que se pone son el mismo dibujo, para que hagan pareja: igual sol, igual horizonte (fila 9) e igual
// peso. Cambian el color y el triángulo de debajo, que dice hacia dónde va
const PONIENTE = ["#ffc56b", "#f58f45", "#d95f45"];
const tramo = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const horizonte = (t, rayo, triangulo) => [
  gotas(rayo, [[7, 1], [7, 2], [1, 3], [2, 4], [13, 3], [12, 4], [0, 7], [1, 7], [13, 7], [14, 7]]),
  (b) => mancha(b, (x, y) => y < 9 && disco(7.5, 9, 5.1)(x, y), t), gotas(NUBET[2], tramo(9, 0, 14)),
  gotas(t[1], triangulo.flatMap((ancho, i) => tramo(11 + i, 7 - (ancho >> 1), 7 + (ancho >> 1))))];
cielo("amanecer", ...horizonte(SOLT, SOLT[2], [1, 3, 5, 7]));
cielo("atardecer", ...horizonte(PONIENTE, PONIENTE[1], [7, 5, 3, 1]));


// ---- Signos de los paneles: botones y adornos del menú, el wifi, la música y las capturas. Pintados celda a celda con codixel:
// piezas macizas, con la luz arriba a la izquierda y el canto abajo. 15x15 celdas en 24x24; los dos "medio-", 25x25 en 40x40.
// Letras: l luz, t cara, c y d canto; en la lupa, b aro, s sombra, v cristal y w brillo; x, el hueco del "!".
// El segundo mapa, de "#", es el botón encendido: silueta lisa, pintada aparte para no perder los huecos.
// El engranaje pequeño lleva seis dientes porque ocho, a ese tamaño, se funden
const PIEZA = { l: mez(TEX, BLANCO, 0.75), t: TEX, c: mez(APA, TEX, 0.05), d: mez(SUP, APA, 0.7) };
const ADORNO = { l: mez(APA, TEX, 0.45), t: APA, c: mez(APA, FONDO, 0.35) };   // sin botón: no compite con el texto
const pintado = (nombre, filas, colores, silueta) => {
  const lado = filas.trim().split("\n").length * 1.6;
  guardar(nombre, mapa(filas, colores), lado, lado);
  if (silueta) guardar(`${nombre}-si`, mapa(silueta, { "#": FONDO }), lado, lado);
};
pintado("medio-engranaje", `
..........lllll..........
..........ltttt..........
.....ll...ltttt...ll.....
....lttl..ltttt..lttl....
...lttttlltttttllttttl...
...ltttttttttttttttttt...
...ctttttttttttttttttc...
...dctttttccccctttttcd...
....dltttcdddddcttttd....
.lllltttcd.....dctttllll.
.lttttttd.......dltttttt.
.ltttttt.........ltttttt.
.ltttttt.........ltttttt.
.ltttttt.........ltttttt.
.cccctttl.......ltttcccc.
.ddddltttl.....lttttdddd.
....ltttttllllltttttl....
...ltttttttttttttttttl...
...ltttttttttttttttttt...
...cttttcctttttccttttc...
...dcttcddlttttddcttcd...
....dccd..ltttt..dccd....
.....dd...ltttt...dd.....
..........ccccc..........
..........ddddd..........`, PIEZA, `
.........................
..........#####..........
..........#####..........
.....##...#####...##.....
....####..#####..####....
...###################...
...###################...
....#################....
.....#####.....#####.....
.....####.......####.....
.#######.........#######.
.#######.........#######.
.#######.........#######.
.#######.........#######.
.#######.........#######.
.....####.......####.....
.....#####.....#####.....
....#################....
...###################...
...###################...
....####..#####..####....
.....##...#####...##.....
..........#####..........
..........#####..........
.........................`);
pintado("medio-encender", `
..........lllll..........
..........ltttt..........
..........ltttt..........
......ll..ltttt..ll......
....lltt..ltttt..ltll....
...ltttt..ltttt..ltttl...
...ltttc..ltttt..ctttt...
..ltttcd..ltttt..dctttt..
..ltttd...ltttt...dlttt..
.ltttt....ltttt....ltttt.
.ltttc....ltttt....ctttt.
.ltttd....ltttt....dlttt.
.lttt.....ccccc.....lttt.
.ltttt....ddddd....ltttt.
.ctttt.............ltttc.
.dtttt.............ltttd.
..ctttl...........ltttc..
..dttttl.........lttttd..
...cttttll.....llttttc...
...dctttttllllltttttcd...
....dctttttttttttttcd....
.....dcctttttttttccd.....
......ddcctttttccdd......
........ddcccccdd........
..........ddddd..........`, PIEZA, `
.........................
..........#####..........
..........#####..........
..........#####..........
......##..#####..##......
....####..#####..####....
...#####..#####..#####...
...####...#####...####...
..####....#####....####..
..####....#####....####..
.#####....#####....#####.
.####.....#####.....####.
.####.....#####.....####.
.####...............####.
.#####.............#####.
..####.............####..
..####.............####..
...####...........####...
...#####.........#####...
....######.....######....
.....###############.....
......#############......
........#########........
..........#####..........
.........................`);
pintado("signo-engranaje", `
.....lllll.....
.....ltttt.....
.ll..ltttt..ll.
lttlltttttllttl
ltttttccctttttt
cttttc...cttttc
.cttt.....lttc.
..ltt.....ltt..
.lttt.....lttl.
lttttl...lttttl
ltttttllltttttt
cttcctttttccttc
.cc..ltttt..cc.
.....ltttt.....
.....ccccc.....`, PIEZA, `
.....#####.....
.....#####.....
.##..#####..##.
###############
###############
.#####...#####.
..###.....###..
..###.....###..
..###.....###..
.#####...#####.
###############
###############
.##..#####..##.
.....#####.....
.....#####.....`);
pintado("signo-encender", `
......lll......
......ltt......
..ll..ltt..ll..
.ltt..ltt..ltl.
.ltt..ltt..ltt.
lttc..ltt..cttt
ltt...ltt...ltt
ltt...ccc...ltt
ltt.........ltt
cttl.......lttc
.tttl.....lttt.
.ctttllllltttc.
..ctttttttttc..
...cctttttcc...
.....ccccc.....`, PIEZA, `
......###......
......###......
..##..###..##..
.###..###..###.
.###..###..###.
###...###...###
###...###...###
###...###...###
###.........###
###.........###
.###.......###.
.####.....####.
..###########..
...#########...
.....#####.....`);
pintado("signo-lupa", `
....lllll......
...lbbbbbb.....
..lbvvvvvsb....
.lbvwwvvvvsb...
.lbvwvvvvvsb...
.lbvvvvvvvsb...
.lbvvvvvvvsb...
.bbvvvvvvvsb...
..bsvvvvvsb....
...bsssssbb....
....bbbbbsbb...
.........sbbb..
..........sbbb.
...........sbb.
...............`, { l: mez(APA, TEX, 0.45), b: APA, s: mez(APA, FONDO, 0.35), v: mez(mez(FONDO, SUP, 0.45), APA, 0.2), w: mez(APA, TEX, 0.8) });
const TECLAS = {};   // los de la música salen también en un aviso, más abajo
TECLAS["anterior"] = `
.lll.......lll.
.ltt......lttt.
.ltt.....ltttt.
.ltt....lttttt.
.ltt...ltttttt.
.ltt..lttttttt.
.ltt..lttttttt.
.ltt..lttttttt.
.ltt..cttttttt.
.ltt...ctttttt.
.ltt....cttttt.
.ltt.....ctttt.
.ltt......cttt.
.ccc.......ccc.
...............`;
pintado("signo-anterior", TECLAS["anterior"], PIEZA, `
...............
.###.......###.
.###......####.
.###.....#####.
.###....######.
.###...#######.
.###..########.
.###..########.
.###..########.
.###...#######.
.###....######.
.###.....#####.
.###......####.
.###.......###.
...............`);
TECLAS["pausa"] = `
..llll...llll..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..lttt...lttt..
..cccc...cccc..
...............`;
pintado("signo-pausa", TECLAS["pausa"], PIEZA, `
...............
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
..####...####..
...............`);
TECLAS["reproducir"] = `
...ll..........
...ltll........
...ltttll......
...ltttttll....
...ltttttttll..
...ltttttttttl.
...ltttttttttt.
...ltttttttttt.
...ltttttttttc.
...ltttttttcc..
...ltttttcc....
...ltttcc......
...ltcc........
...cc..........
...............`;
pintado("signo-reproducir", TECLAS["reproducir"], PIEZA, `
...............
...##..........
...####........
...######......
...########....
...##########..
...###########.
...###########.
...###########.
...##########..
...########....
...######......
...####........
...##..........
...............`);
TECLAS["siguiente"] = `
.lll.......lll.
.lttl......ltt.
.ltttl.....ltt.
.lttttl....ltt.
.ltttttl...ltt.
.lttttttl..ltt.
.lttttttt..ltt.
.lttttttt..ltt.
.lttttttc..ltt.
.ltttttc...ltt.
.lttttc....ltt.
.ltttc.....ltt.
.lttc......ltt.
.ccc.......ccc.
...............`;
pintado("signo-siguiente", TECLAS["siguiente"], PIEZA, `
...............
.###.......###.
.####......###.
.#####.....###.
.######....###.
.#######...###.
.########..###.
.########..###.
.########..###.
.#######...###.
.######....###.
.#####.....###.
.####......###.
.###.......###.
...............`);
const PUNTOS = `
...............
...............
...............
...............
...............
.lll..lll..lll.
.ltt..ltt..ltt.
.ltt..ltt..ltt.
.ccc..ccc..ccc.
...............
...............
...............
...............
...............
...............`;
pintado("signo-puntos", PUNTOS, PIEZA, `
...............
...............
...............
...............
...............
...............
.###..###..###.
.###..###..###.
.###..###..###.
...............
...............
...............
...............
...............
...............`);
pintado("signo-puntos-suave", PUNTOS, ADORNO);   // en las filas, sin recuadro
pintado("signo-ojo", `
...............
...............
.....lllll.....
...lltttttll...
..ltt.....ttt..
.lt...lll...tt.
lt...ltttt...lt
lt...ltttt...lt
ct...ctttc...tc
.ct...ccc...tc.
..ctt.....ttc..
...cctttttcc...
.....ccccc.....
...............
...............`, PIEZA, `
...............
...............
.....#####.....
...#########...
..###.....###..
.##...###...##.
##...#####...##
##...#####...##
##...#####...##
.##...###...##.
..###.....###..
...#########...
.....#####.....
...............
...............`);
pintado("signo-ojo-no", `
..............l
.............ll
.....lllll..ll.
...llttttt.ll..
..ltt.....llt..
.lt...ll.ll.tt.
lt...lt.ll...lt
lt...l.llc...lt
ct....llcc...tc
.cc..llcc...tc.
....ll....ttc..
...lltttttcc...
..ll.ccccc.....
.ll............
ll.............`, PIEZA, `
..............#
.............##
.....#####..##.
...#######.##..
..###.....###..
.##...##.##.##.
##...##.##...##
##...#.###...##
##....####...##
.##..####...##.
....##....###..
...#########...
..##.#####.....
.##............
##.............`);
pintado("signo-candado", `
...............
.....lllll.....
....ltttttl....
....ltccctt....
....lt...lt....
....lt...lt....
..llttlllttll..
..ltttttttttt..
..lttt...tttt..
..lttt...lttt..
..ltttt.ltttt..
..ltttt.ltttt..
..lttttlttttt..
..ccccccccccc..
...............`, ADORNO);
pintado("signo-aviso", `
......lll......
.....ltttt.....
.....ltttt.....
....ltxxxtt....
....ltxxxtt....
...lttxxxttt...
...lttxxxttt...
..ltttxxxtttt..
..ltttttttttt..
.lttttxxxttttt.
.lttttxxxttttt.
ltttttttttttttt
ltttttttttttttt
ccccccccccccccc
...............`, { l: mez(ALE, BLANCO, 0.4), t: ALE, c: mez(ALE, FONDO, 0.4), x: FONDO });
pintado("signo-flecha", `
......llllllll.
......lttttttt.
......cttttttt.
.......ctttttt.
.......ltttttt.
......lttttttt.
.....lttttcttt.
....lttttc.ctt.
...lttttc...cc.
..lttttc.......
.lttttc........
.ltttc.........
.cttc..........
..cc...........
...............`, PIEZA, `
...............
......########.
......########.
.......#######.
........######.
.......#######.
......########.
.....#####.###.
....#####...##.
...#####.......
..#####........
.#####.........
.####..........
..##...........
...............`);
pintado("signo-lapiz", `
..........ll...
.........lttl..
........ddtttl.
.......ltddttt.
......ltttddtc.
.....ltttttdc..
....lttttttc...
...cctttttc....
...lcctttc.....
..lttcctc......
..ltttcc.......
.ltttcc........
.ltcc..........
.cc............
...............`, PIEZA, `
...............
..........##...
.........####..
........######.
.......#.#####.
......###.###..
.....#####.#...
....#######....
...#.#####.....
...##.###......
..####.#.......
..#####........
.####..........
.##............
...............`);
pintado("signo-marco", `
...............
.lllllllllllll.
.ltttttttttttt.
.ltccccccccctt.
.lt.........lt.
.lt.........lt.
.lt.........lt.
.lt.........lt.
.lt.........lt.
.lt.........lt.
.ltllllllllltt.
.ltttttttttttt.
.ccccccccccccc.
...............
...............`, PIEZA, `
...............
...............
.#############.
.#############.
.##.........##.
.##.........##.
.##.........##.
.##.........##.
.##.........##.
.##.........##.
.##.........##.
.#############.
.#############.
...............
...............`);
pintado("signo-letra", `
.lllllllllllll.
.ltttttttttttt.
.ltttttttttttt.
.ltccctttccctt.
.lt...ltt...tt.
.cc...ltt...cc.
......ltt......
......ltt......
......ltt......
......ltt......
......ltt......
....lltttll....
....ltttttt....
....ccccccc....
...............`, PIEZA, `
...............
.#############.
.#############.
.#############.
.##...###...##.
.##...###...##.
......###......
......###......
......###......
......###......
......###......
......###......
....#######....
....#######....
...............`);
pintado("signo-pixelar", `
.lllccclllddd..
.lttccctttddd..
.lttccctttddd..
.ccctttdddttt..
.ccctttdddttt..
.ccctttdddttt..
.lttdddtttccc..
.lttdddtttccc..
.lttdddtttccc..
.dddtttcccttt..
.dddtttcccttt..
.dddtttcccttt..
.dddcccdddccc..
.cccccccccccc..
...............`, PIEZA, `
...............
.###...###.....
.###...###.....
.###...###.....
....###...###..
....###...###..
....###...###..
.###...###.....
.###...###.....
.###...###.....
....###...###..
....###...###..
....###...###..
...............
...............`);
pintado("signo-pegatina", `
.....lllll.....
...lltttttll...
..ltttttttttl..
..lt..ttt..tt..
.ltt..ltt..ltt.
.ltt..ltt..ltt.
.lttlltttllttt.
.ltttttttttttt.
.lt..ttttt..tt.
.ctl.......ltc.
..ltll...lltt..
..ctttllltttc..
...cctttttcc...
.....ccccc.....
...............`, PIEZA, `
...............
.....#####.....
...#########...
..###########..
..##..###..##..
.###..###..###.
.###..###..###.
.#############.
.#############.
.##..#####..##.
..##.......##..
..####...####..
...#########...
.....#####.....
...............`);
pintado("signo-deshacer", `
....ll.........
...ltt.........
..lttt.........
.lttttllllll...
ltttttttttttl..
cttttttttttttl.
.cttttcccctttt.
..cttt....cttt.
...ctt.....ltt.
....cc.....ltt.
.....llllllttt.
.....ltttttttc.
.....lttttttc..
.....ccccccc...
...............`, PIEZA, `
...............
....##.........
...###.........
..####.........
.###########...
#############..
.#############.
..####....####.
...###.....###.
....##.....###.
...........###.
.....#########.
.....########..
.....#######...
...............`);
pintado("signo-guardar", `
.....lllll.....
.....ltttt.....
.....ltttt.....
..llltttttlll..
..ctttttttttc..
...ctttttttc...
....ctttttc....
.....ctttc.....
.ll...ccc...ll.
.lt.........lt.
.ltllllllllltt.
.ltttttttttttt.
.ltttttttttttt.
.ccccccccccccc.
...............`, PIEZA, `
...............
.....#####.....
.....#####.....
.....#####.....
..###########..
...#########...
....#######....
.....#####.....
......###......
.##.........##.
.##.........##.
.#############.
.#############.
.#############.
...............`);
pintado("signo-copiar", `
.lllllllll.....
.ltttttttt.....
.ltttttttt.....
.lttcccccc.....
.ltt.lllllllll.
.ltt.ltttttttt.
.ltt.ltttttttt.
.ltt.ltccccctt.
.ltt.ltttttttt.
.ccc.ltccccctt.
.....ltttttttt.
.....ltttttttt.
.....ltttttttt.
.....ccccccccc.
...............`, PIEZA, `
...............
.#########.....
.#########.....
.##............
.##............
.##..#########.
.##..#########.
.##..#########.
.##..##.....##.
.##..#########.
.....##.....##.
.....#########.
.....#########.
.....#########.
...............`);
pintado("signo-cerrar", `
.lll.......lll.
.lttl.....lttt.
.ltttl...ltttt.
.cttttl.lttttc.
..cttttlttttc..
...ctttttttc...
....ctttttc....
....ltttttl....
...ltttttttl...
..lttttcttttl..
.lttttc.cttttl.
.ltttc...ctttt.
.lttc.....cttt.
.ccc.......ccc.
...............`, PIEZA, `
...............
.###.......###.
.####.....####.
.#####...#####.
..#####.#####..
...#########...
....#######....
.....#####.....
....#######....
...#########...
..#####.#####..
.#####...#####.
.####.....####.
.###.......###.
...............`);

// Los de las teclas de música, al doble y en el color del foco, para el aviso que dice a quién han obedecido
for (const [n, filas] of Object.entries(TECLAS)) guardar(`../avisos/${n}`, doble(mapa(filas, { l: mez(ACE, BLANCO, 0.5), t: ACE, c: mez(ACE, FONDO, 0.4) })), 48, 48);
guardar("../avisos/musica-pausa", doble(mapa(NOTA, { l: mez(SUP, APA, 0.9), m: mez(SUP, APA, 0.65), s: mez(SUP, APA, 0.35) })), 48, 48);   // no suena nada

// ---- Botones grandes (apagar, bloquear, capturar...): 24x24 celdas de 3 píxeles en 60x60, sin perros y con la forma de siempre.
// Dos tonos: la forma y, abajo a la derecha, su sombra. "-si" es el botón elegido o bajo el ratón
const anillo = (cx, cy, r, g) => (x, y) => { const d = Math.hypot(x + .5 - cx, y + .5 - cy); return d <= r && d > r - g; };
const caja = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const deMapa = (t) => { const f = t.trim().split("\n"); return (x, y) => f[y]?.[x] === "#"; };
const GRANDES = {
  bloquear: deMapa(`
........................
........................
.........######.........
........########........
.......##########.......
......####....####......
......###......###......
......###......###......
......###......###......
......###......###......
......###......###......
.....##############.....
....################....
....######....######....
....######....######....
....######....######....
....#######..#######....
....#######..#######....
....#######..#######....
....################....
....################....
.....##############.....
........................
........................`),
  suspender: deMapa(`
........................
........................
........####............
......#####.............
.....#####..............
....######..............
....#####...............
...######...............
...######...............
..#######...............
..#######...............
..########..............
..########..............
..#########.............
..###########......##...
..##################....
...#################....
...#################....
....###############.....
.....#############......
......###########.......
........#######.........
........................
........................`),
  salir: (x, y) => (caja(2, 2, 12, 21)(x, y) && !caja(5, 5, 12, 18)(x, y)) || caja(9, 10, 17, 13)(x, y) || (x >= 15 && x <= 21 && Math.abs(y + .5 - 12) <= 21.6 - x),
  reiniciar: deMapa(`
........................
........................
.........######......#..
.......#########....##..
......###########..###..
.....#####...#########..
....####.......#######..
....###........#######..
...####.......########..
...###.......#########..
..####..................
..###...................
..###..............###..
..###..............###..
..####............####..
...###............###...
...####..........####...
....####........####....
....#####......#####....
.....##############.....
......############......
........########........
........................
........................`),
  apagar: (x, y) => (anillo(12, 13, 9.4, 3)(x, y) && !(y < 9 && x >= 8 && x <= 15)) || caja(10, 1, 13, 11)(x, y),
  zona: deMapa(`
........................
........................
........................
.######..######..######.
.######..######..######.
.######..######..######.
.###................###.
.###................###.
........................
........................
.###................###.
.###................###.
.###................###.
.###................###.
........................
........................
.###................###.
.###................###.
.######..######..######.
.######..######..######.
.######..######..######.
........................
........................
........................`),
  pantalla: (x, y) => (caja(1, 2, 22, 17)(x, y) && !caja(3, 4, 20, 13)(x, y) && !((x === 1 || x === 22) && (y === 2 || y === 17))) || caja(10, 18, 13, 19)(x, y) || caja(6, 20, 17, 21)(x, y),
  grabar: deMapa(`
........................
........................
........................
........................
........................
........................
..############..........
.##############......##.
.##############....####.
.##############....####.
.##############..######.
.##############..######.
.##############..######.
.##############..######.
.##############....####.
.##############....####.
.##############......##.
..############..........
........................
........................
........................
........................
........................
........................`),
};
for (const [n, dentro] of Object.entries(GRANDES)) for (const [cola, luz, sombra] of [["", TEX, mez(APA, TEX, 0.35)], ["-si", FONDO, FONDO]]) {
  const b = lienzo(24, 24);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (dentro(x, y)) pon(b, x, y, dentro(x + 1, y + 1) ? luz : sombra);
  if (n === "grabar") for (let y = 9; y < 15; y++) for (let x = 5; x < 11; x++) if (Math.hypot(x - 7.5, y - 11.5) < 3) pon(b, x, y, cola ? ACE : ALE);
  guardar(`grande-${n}${cola}`, b, 60, 60, 3);
  if (n === "apagar" && !cola) guardar("../iconos/encendido", b, 48, 48);   // el botón del menú de programas
}

// ---- Pegatinas para las capturas (dogos-captura dibujar), de colores fijos: 8 píxeles por celda y un borde blanco
const UN_HUESO = ".hh.....hh.\nhhhh...hhhh\nhhhhhhhhhhh\n.hhhhhhhhh.\nssshhhhhsss\nssss...ssss\n.ss.....ss.";
const CORAZON = "..rr...rr..\n.rllr.rrrr.\nrlrrrrrrrrr\nrlrrrrrrrrs\nrrrrrrrrrrs\n.rrrrrrrrs.\n..rrrrrrs..\n...rrrrs...\n....rrs....\n.....s.....";
const PISADA = "...mm...mm...\n..mmmm.mmmm..\n..mmmm.mmmm..\nmm.mm...mm.mm\nmmm.......mmm\nmmm..mmm..mmm\n.m..mmmmm..m.\n...mmmmmmm...\n..mmmmmmmmm..\n..mmmmmmmmm..\n..mmm...mmm..";
const PELOTA = "...4333...\n..433333w.\n.4333333w.\nww333333w2\n3ww33333w2\n333w33332w\n333w333222\n.33w33222.\n..3w2222..\n...w222...";
const pegatina = (nombre, filas, pal) => {
  const d = typeof filas === "string" ? mapa(filas, pal) : filas, b = lienzo(d.w + 2, d.h + 2), lleno = (x, y) => x >= 0 && y >= 0 && x < d.w && y < d.h && d.px[y * d.w + x];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => lleno(x - 1 + i, y - 1 + j))) pon(b, x, y, "#ffffff");
  pega(b, d, 1, 1);
  const trazos = b.px.map((c, i) => c && `<path fill="${c}" d="M${i % b.w} ${Math.floor(i / b.w)}h1v1h-1z"/>`).filter(Boolean).join("");
  const donde = path.join(__dirname, "../pegatinas"); fs.mkdirSync(donde, { recursive: true });
  fs.writeFileSync(path.join(donde, nombre + ".svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="${b.w * 8}" height="${b.h * 8}" viewBox="0 0 ${b.w} ${b.h}" shape-rendering="crispEdges">${trazos}</svg>\n`);
};
pegatina("1-toby", ATENTO, PELO);
pegatina("2-toby-bosteza", BOSTEZA, PELO);
pegatina("3-charlotte", ATENTA, MIEL);
pegatina("4-huella", PISADA, { m: "#c98f58" });
pegatina("5-hueso", UN_HUESO, { h: "#f6ecd2", s: "#cdbd94" });
pegatina("6-pelota", PELOTA, { 2: "#93b32c", 3: "#c3dc46", 4: "#e4f27c", w: "#fffdf0" });
pegatina("7-corazon", CORAZON, { r: "#e5484d", l: "#ffc2c2", s: "#a82f3a" });
