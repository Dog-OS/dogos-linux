// Dibuja las carpetas y el cursor, y los guarda como plantillas en theme/plantillas/iconos/.
// Uso: node dibujar.js      (solo al cambiar un dibujo; dogos-tema los colorea y dogos-iconos los instala)
//   carpeta-<nombre>.svg    20x20 celdas: a escala 1,25 son 1, 2, 3 y 4 píxeles por celda a 16, 32, 48 y 64
//   cursor.json             15x15 celdas: 2 píxeles por celda al tamaño normal (24)
// Los colores son mezclas de papeles, como "#@acento*0.78+fondo*0.22@". Luz arriba a la izquierda.
const fs = require("fs"), path = require("path");
const SALIDA = path.join(__dirname, "../plantillas/iconos");
const mez = (a, b, t) => `#@${a}*${+(1 - t).toFixed(3)}+${b}*${+t.toFixed(3)}@`;
const CREMA = "#fff6dc", CONTORNO = mez("fondo", "#000000", .45);

// ---- Carpetas
const DENTRO = { // el dibujo de cada una: 10 celdas de ancho y 9 de alto como mucho
  carpeta: [],
  documentos: ["#######...", "#.....##..", "#.###.###.", "#.......#.", "#.#####.#.", "#.......#.", "#.#####.#.", "#.......#.", "#########."],
  descargas: ["....##....", "....##....", "....##....", ".########.", "..######..", "...####...", "....##....", "#........#", "##########"],
  imagenes: ["##########", "#........#", "#.##..#..#", "#.##.###.#", "#....#####", "#..#######", "##########", "##########"],
  musica: ["...#######", "...#######", "...#.....#", "...#.....#", "...#.....#", ".###...###", "####..####", "####..####", ".##....##."],
  videos: ["##########", "#.######.#", "###.######", "#.#..###.#", "###...####", "#.#..###.#", "###.######", "#.######.#", "##########"],
  inicio: ["....##....", "...####...", "..######..", ".########.", "##########", ".########.", ".###..###.", ".###..###.", ".###..###."],
  escritorio: ["##########", "#........#", "#........#", "#........#", "#........#", "##########", "....##....", "..######.."],
  git: [".###...###", ".#.#...#.#", ".###...###", "..#.....#.", "..#.....#.", "..######..", ".###......", ".#.#......", ".###......"],
  guiones: ["###.......", ".###......", "..###.....", "...###....", "..###.....", ".###......", "###..#####", ".....#####"],
  gestion: ["....##....", ".########.", ".########.", ".######.#.", ".#####.##.", ".#.##.###.", ".##..####.", ".########.", ".########."],
  huella: ["..##..##..", "..##..##..", "##......##", "##.####.##", "...####...", "..######..", ".########.", ".########.", "..##..##.."],
};
const C = {
  brillo: mez("acento", CREMA, .6), filo: mez("acento", CREMA, .36), luz: mez("acento", CREMA, .2), base: "#@acento@",
  sombra: mez("acento", "fondo", .22), fondo: mez("acento", "fondo", .42), pie: mez("acento", "fondo", .58), dibujo: mez("acento", "fondo", .82),
};
function carpeta(dentro) {
  const b = Array.from({ length: 20 }, () => Array(20).fill(null)), s = (x, y, c) => (b[y][x] = c);
  const tono = (x, y) => (y === 6 ? "brillo" : y === 18 ? "pie" : y > 15 || x === 18 ? "sombra" : y < 9 || x === 1 ? "luz" : "base");
  const sube = { luz: "filo", base: "luz", sombra: "base" }; // el borde de abajo de cada dibujo, un tono más claro: parece grabado
  for (let x = 2; x < 9; x++) s(x, 2, C.sombra);
  for (let y = 3; y < 9; y++) for (let x = 1; x < (y < 4 ? 10 : 19); x++) s(x, y, y === 3 ? C.sombra : C.fondo);
  for (let x = 10; x < 18; x++) s(x, 4, C.sombra);
  for (let y = 6; y < 19; y++) for (let x = 1; x < 19; x++) if (!((y === 18 || y === 6) && (x === 1 || x === 18))) s(x, y, C[tono(x, y)]);
  const y0 = 8 + Math.floor((9 - dentro.length) / 2);
  dentro.forEach((fila, j) => [...fila].forEach((c, i) => {
    if (c !== "#") return;
    s(5 + i, y0 + j, C.dibujo);
    const y = y0 + j + 1;
    if (dentro[j + 1]?.[i] !== "#" && y < 18) s(5 + i, y, C[sube[tono(5 + i, y)]]);
  }));
  // Contorno: sin él, una carpeta seleccionada se pierde, porque la selección es del mismo acento
  const llena = b.map((f) => f.map(Boolean));
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++)
    if (!llena[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => llena[y + j]?.[x + i])) s(x, y, CONTORNO);
  return b;
}
function svg(b) {
  const trazos = {}, usado = b.map((f) => f.map(() => false));
  b.forEach((fila, y) => fila.forEach((c, x) => {
    if (!c || usado[y][x]) return;
    let w = 1, h = 1;
    while (fila[x + w] === c && !usado[y][x + w]) w++;
    while (b[y + h] && Array.from({ length: w }).every((_, i) => b[y + h][x + i] === c && !usado[y + h][x + i])) h++;
    for (let j = 0; j < h; j++) usado[y + j].fill(true, x, x + w);
    trazos[c] = (trazos[c] || "") + `M${x} ${y}h${w}v${h}h-${w}z`;
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" shape-rendering="crispEdges">\n${Object.entries(trazos).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("\n")}\n</svg>\n`;
}

// ---- Cursor: k contorno, w blanco, v verde de copiar, r alerta, 1-4 verdes de la pelota, s su costura
const LETRAS = { k: CONTORNO, w: "#fafafa", v: "#3f9b46", r: "#@alerta@", 1: "#5f7a1c", 2: "#93b32c", 3: "#c3dc46", 4: "#e4f27c", s: "#fffdf0" };
const gira = (m) => m[0].split("").map((_, x) => m.map((f) => f[x]).reverse().join("")); // 90 grados
const espejo = (m) => m.map((f) => [...f].reverse().join(""));
const FLECHA = ["k..............", "kk.............", "kwk............", "kwwk...........", "kwwwk..........", "kwwwwk.........", "kwwwwwk........", "kwwwwwwk.......", "kwwwwwwwk......", "kwwwwwkkkk.....", "kwwkwwk........", "kwk.kwwk.......", "kk..kwwk.......", "k....kwwk......", "......kk......."];
const INDICE = ["....kk.........", "...kwwk........", "...kwwk........", "...kwwk........", "...kwwkkk......", "...kwwkwwkkk...", "...kwwkwwkwwkk.", "kkkkwwkwwkwwkwk", "kwwkwwwwwwwwwwk", "kwwwwwwwwwwwwwk", ".kwwwwwwwwwwwwk", "..kwwwwwwwwwwwk", "..kwwwwwwwwwwk.", "...kwwwwwwwwwk.", "...kkkkkkkkkkk."];
const ABIERTA = ["......kk.......", "...kkkwwkkk....", "..kwwkwwkwwk...", "..kwwkwwkwwkkk.", "..kwwkwwkwwkwwk", "..kwwkwwkwwkwwk", "..kwwkwwkwwkwwk", "kkkwwwwwwwwwwwk", "kwwkwwwwwwwwwwk", "kwwwwwwwwwwwwwk", ".kwwwwwwwwwwwwk", "..kwwwwwwwwwwk.", "...kwwwwwwwwwk.", "....kwwwwwwwk..", "....kkkkkkkkk.."];
const CERRADA = ["...............", "...............", "...............", "...kkkkkkkk....", "..kwwkwwkwwkkk.", "..kwwkwwkwwkwwk", "..kwwkwwkwwkwwk", ".kkwwwwwwwwwwwk", "kwwkwwwwwwwwwwk", "kwwwwwwwwwwwwwk", ".kwwwwwwwwwwwwk", "..kwwwwwwwwwwk.", "...kwwwwwwwwwk.", "....kwwwwwwwk..", "....kkkkkkkkk.."];
const AYUDA = ["...kkkkkkkk....", "..kwwwwwwwwk...", ".kwwwkkkkwwwk..", ".kwwk....kwwk..", ".kkkk....kwwk..", ".......kkwwwk..", "......kwwwwk...", ".....kwwwkk....", ".....kwwk......", ".....kwwk......", ".....kkkk......", ".....kwwk......", ".....kwwk......", ".....kkkk......", "..............."];
const CRUZ = ["......kkk......", "......kwk......", "......kwk......", "......kwk......", "......kwk......", "......kkk......", "kkkkkk...kkkkkk", "kwwwwk...kwwwwk", "kkkkkk...kkkkkk", "......kkk......", "......kwk......", "......kwk......", "......kwk......", "......kwk......", "......kkk......"];
const CELDA = ["...............", "...............", ".....kkkkk.....", ".....kwwwk.....", ".....kwwwk.....", "..kkkkwwwkkkk..", "..kwwwwwwwwwk..", "..kwwwwwwwwwk..", "..kwwwwwwwwwk..", "..kkkkwwwkkkk..", ".....kwwwk.....", ".....kwwwk.....", ".....kkkkk.....", "...............", "..............."];
const ACERCAR = ["....kkkkk......", "..kkwwwwwkk....", ".kwwwwwwwwwk...", ".kwwwwkwwwwk...", "kwwwwwkwwwwwk..", "kwwwwwkwwwwwk..", "kwwkkkkkkkwwk..", "kwwwwwkwwwwwk..", "kwwwwwkwwwwwk..", ".kwwwwkwwwwk...", ".kwwwwwwwwwkk..", "..kkwwwwwkkwwk.", "....kkkkk.kwwwk", "...........kwwk", "............kk."];
const ALEJAR = ACERCAR.map((f, y) => (y === 6 ? f : f.slice(0, 6) + (y > 2 && y < 10 ? "w" : f[6]) + f.slice(7)));
const ACCESO = [".....kkkkkkkkk.", ".....kwwwwwwwk.", "......kwwwwwwk.", ".......kwwwwwk.", "......kwwwwwwk.", ".....kwwwkwwwk.", "....kwwwk.kwwk.", "....kwwk...kwk.", "...kwwwk....kk.", "...kwwk........", "...kwwk........", "...kwwwk.......", "....kwwwkk.....", ".....kwwwk.....", "......kkkk....."];
// Una flecha pequeña con algo debajo: el "+" verde de copiar o la lista del menú
const FLECHITA = ["k......", "kk.....", "kwk....", "kwwk...", "kwwwk..", "kwwwwk.", "kwwkkkk", "kwk....", "kk....."];
const conFlecha = (m) => Array.from({ length: 15 }, (_, y) => Array.from({ length: 15 }, (_, x) => { const s = m[y - 15 + m.length]?.[x - 15 + m[0].length]; return s && s !== "." ? s : FLECHITA[y]?.[x] ?? "."; }).join(""));
const COPIAR = conFlecha(["..kkkkk..", ".kvvvvvk.", "kvvvwvvvk", "kvvvwvvvk", "kvwwwwwvk", "kvvvwvvvk", "kvvvwvvvk", ".kvvvvvk.", "..kkkkk.."]);
const MENU = conFlecha(["kkkkkkkkk", "kwwwwwwwk", "kwkkkkkwk", "kwwwwwwwk", "kwkkkkkwk", "kwwwwwwwk", "kwkkkkkwk", "kwwwwwwwk", "kkkkkkkkk"]);
const TEXTO = ["...kkk.kkk.....", "...kwwkwwk.....", "...kkkwkkk.....", ...Array(9).fill(".....kwk......."), "...kkkwkkk.....", "...kwwkwwk.....", "...kkk.kkk....."].map((f) => "." + f.slice(0, 14));
const MOVER = [".......k.......", "......kwk......", ".....kwwwk.....", "....kwwwwwk....", "...kkkkwkkkk...", "..kwkkkwkkkwk..", ".kwwkkkwkkkwwk.", "kwwwwwwwwwwwwwk", ".kwwkkkwkkkwwk.", "..kwkkkwkkkwk..", "...kkkkwkkkk...", "....kwwwwwk....", ".....kwwwk.....", "......kwk......", ".......k......."];
const ANCHO = ["...............", "...............", "...............", "....kk...kk....", "...kwk...kwk...", "..kwwk...kwwk..", ".kwwwkkkkkwwwk.", "kwwwwwwwwwwwwwk", ".kwwwkkkkkwwwk.", "..kwwk...kwwk..", "...kwk...kwk...", "....kk...kk....", "...............", "...............", "..............."];
const DIAGONAL = ["...............", "..kkkkk........", ".kwwwwwk.......", ".kwwwwk........", ".kwwwk.........", ".kwwkwk........", ".kwk.kwk.......", "..k...kwk...k..", ".......kwk.kwk.", "........kwkwwk.", ".........kwwwk.", "........kwwwwk.", ".......kwwwwwk.", "........kkkkk..", "..............."];
const NO = ["....kkkkkkk....", "..kkrrrrrrrkk..", ".krrrkkkkkrrrk.", ".krrrk...kkrrk.", "krrkrrk....krrk", "krrkkrrk...krrk", "krk..krrk...krk", "krk...krrk..krk", "krk....krrk.krk", "krrk....krrkrrk", "krrk.....krrrrk", ".krrkk....krrk.", ".krrrkkkkkrrrk.", "..kkrrrrrrrkk..", "....kkkkkkk...."];

// Pelota de tenis. Cuatro costuras a mano (0, 22, 45 y 67 grados); las otras doce son giros exactos de 90
const COSTURA = [
  [[7, 13], [7, 12], [7, 11], [7, 10], [8, 9], [9, 8], [10, 7], [11, 7], [12, 7], [13, 7], [6, 1], [6, 2], [5, 3], [4, 4], [3, 5], [2, 6], [1, 6]],
  [[5, 13], [5, 12], [6, 11], [6, 10], [7, 9], [8, 9], [9, 8], [10, 8], [11, 8], [12, 9], [13, 9], [8, 1], [7, 2], [6, 3], [5, 3], [4, 4], [3, 4], [2, 4]],
  [[3, 11], [4, 10], [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [10, 10], [11, 11], [4, 2], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 2]],
];
COSTURA.push(COSTURA[1].map(([x, y]) => [14 - x, y]));
function pelota(f) {
  const b = Array.from({ length: 15 }, () => Array(15).fill(".")), en = (x, y) => (x - 7) ** 2 + (y - 7) ** 2 <= 38;
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const l = (-(x - 7) * .6 - (y - 7) * .75) / 12 + .5;
    if (en(x, y)) b[y][x] = l > .86 ? "4" : l > .42 ? "3" : l > .16 ? "2" : "1";
    else if (en(x + 1, y) || en(x - 1, y) || en(x, y + 1) || en(x, y - 1)) b[y][x] = "k";
  }
  for (let [x, y] of COSTURA[f % 4]) { for (let i = 0; i < f >> 2; i++) [x, y] = [14 - y, x]; b[y][x] = "s"; }
  return b.map((l) => l.join(""));
}
// La misma en 7x7, junto a la flecha: el programa trabaja, pero se puede seguir
const MINI = [["..kkk..", ".k43sk.", "k43s32k", "k33s32k", "k3s322k", ".ks21k.", "..kkk.."], ["..kkk..", ".k433k.", "ks3332k", "k3sss2k", "k3322sk", ".k221k.", "..kkk.."]];
MINI.push(["..kkk..", ".ks33k.", "k4s332k", "k33s32k", "k332s2k", ".k22sk.", "..kkk.."], ["..kkk..", ".k433k.", "k4333sk", "k3sss2k", "ks3222k", ".k221k.", "..kkk.."]);
const trabajando = (m) => FLECHA.map((f, y) => (y < 7 ? f.slice(0, 8) + m[y] : f));

const CENTRO = [7, 7];
const FORMAS = {
  // forma: punto que señala, dibujos, milisegundos de cada uno y nombres con que la piden los programas
  flecha: [[1, 1], [FLECHA], 0, "default left_ptr arrow top_left_arrow dnd-move draft center_ptr wayland-cursor"],
  enlace: [[4, 1], [INDICE], 0, "pointer hand1 hand2 pointing_hand"],
  abierta: [CENTRO, [ABIERTA], 0, "grab openhand"],
  cerrada: [CENTRO, [CERRADA], 0, "grabbing closedhand dnd-grab"],
  copiar: [[1, 1], [COPIAR], 0, "copy dnd-copy"],
  acceso: [[12, 1], [ACCESO], 0, "alias link dnd-link"],
  menu: [[1, 1], [MENU], 0, "context-menu"],
  ayuda: [[5, 8], [AYUDA], 0, "help question_arrow left_ptr_help whats_this"],
  cruz: [CENTRO, [CRUZ], 0, "crosshair cross tcross cross_reverse diamond_cross"],
  celda: [CENTRO, [CELDA], 0, "cell plus"],
  acercar: [[6, 6], [ACERCAR], 0, "zoom-in zoom_in"],
  alejar: [[6, 6], [ALEJAR], 0, "zoom-out zoom_out"],
  texto: [CENTRO, [TEXTO], 0, "text xterm ibeam"],
  "texto-tumbado": [CENTRO, [gira(TEXTO)], 0, "vertical-text"],
  mover: [CENTRO, [MOVER], 0, "move all-scroll fleur size_all"],
  ancho: [CENTRO, [ANCHO], 0, "ew-resize e-resize w-resize col-resize h_double_arrow sb_h_double_arrow left_side right_side size_hor size-hor split_h"],
  alto: [CENTRO, [gira(ANCHO)], 0, "ns-resize n-resize s-resize row-resize v_double_arrow sb_v_double_arrow top_side bottom_side size_ver size-ver split_v"],
  diagonal: [CENTRO, [DIAGONAL], 0, "nwse-resize nw-resize se-resize top_left_corner bottom_right_corner size_fdiag size-fdiag"],
  "otra-diagonal": [CENTRO, [espejo(DIAGONAL)], 0, "nesw-resize ne-resize sw-resize top_right_corner bottom_left_corner size_bdiag size-bdiag"],
  no: [CENTRO, [NO], 0, "not-allowed no-drop forbidden crossed_circle circle dnd-none dnd-no-drop"],
  espera: [CENTRO, Array.from({ length: 16 }, (_, f) => pelota(f)), 100, "wait watch"],
  trabajando: [[1, 1], MINI.map(trabajando), 200, "progress left_ptr_watch half-busy"],
};

fs.mkdirSync(SALIDA, { recursive: true });
for (const [n, m] of Object.entries(DENTRO)) fs.writeFileSync(path.join(SALIDA, `carpeta-${n}.svg`), svg(carpeta(m)));
fs.writeFileSync(path.join(SALIDA, "cursor.json"), `{"colores": ${JSON.stringify(LETRAS)},\n"formas": {\n` + Object.entries(FORMAS).map(([n, [punta, marcos, ms, nombres]]) => `"${n}": ${JSON.stringify({ punta, ms, nombres: nombres.split(" "), marcos })}`).join(",\n") + "\n}}\n");
