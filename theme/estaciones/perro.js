// Convierte la foto de referencia del perro en sprites. Solo se usa al rehacerlos:
// las escenas leen los PNG de sprites/. La foto es privada y no está en el repositorio.
// Uso: node perro.js FOTO.png CARPETA     (foto de 720x1280, RGB)
const P = require(process.env.CODIXEL || process.env.HOME + "/.claude/skills/codixel/core/pixel.js");
const path = require("path");
const Y0 = 80; // la silueta se trazó sobre la foto recortada desde esta fila
const hex = (s) => s.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

const SILUETA = [[52, 232], [62, 200], [98, 158], [125, 136], [160, 116], [197, 88], [245, 58], [300, 47], [360, 38], [425, 27], [482, 27], [522, 42], [552, 50], [582, 64], [607, 84], [626, 108], [636, 136], [652, 156], [652, 185], [645, 245], [636, 282], [618, 330], [606, 372], [596, 404], [572, 398], [548, 362], [520, 340], [462, 336], [462, 358], [500, 382], [530, 408], [538, 440], [512, 452], [492, 480], [482, 520], [490, 560], [484, 606], [470, 632], [464, 656], [432, 669], [392, 665], [356, 650], [326, 634], [288, 620], [262, 606], [244, 580], [234, 552], [222, 534], [204, 560], [182, 562], [184, 590], [197, 622], [194, 652], [170, 690], [140, 704], [110, 700], [92, 672], [79, 642], [82, 612], [106, 590], [114, 560], [104, 520], [98, 488], [82, 470], [42, 412], [6, 372], [2, 330], [22, 306], [50, 294], [48, 262]];
const CABEZA = [[238, 330], [262, 300], [300, 288], [350, 286], [385, 300], [405, 328], [420, 362], [462, 358], [500, 382], [530, 408], [538, 440], [512, 452], [492, 480], [482, 520], [490, 560], [484, 606], [470, 632], [464, 656], [432, 669], [392, 665], [356, 650], [326, 634], [288, 620], [262, 606], [244, 580], [232, 540], [226, 480], [232, 400]];
const OREJAS = [[[200, 350], [240, 330], [236, 400], [228, 480], [224, 534], [204, 560], [170, 560], [130, 520], [100, 480], [84, 440], [92, 390], [130, 352]], [[372, 296], [400, 288], [436, 300], [462, 334], [458, 356], [428, 362], [408, 330]]];
const JERSEY = [[40, 262], [46, 232], [56, 196], [98, 150], [160, 108], [245, 50], [360, 30], [470, 18], [482, 60], [470, 120], [492, 190], [522, 260], [528, 330], [462, 334], [436, 300], [400, 288], [350, 286], [300, 288], [262, 300], [238, 330], [200, 350], [130, 352], [96, 384], [70, 344]];
const FRIO = hex("#15161e #242731 #383d49 #525865 #707681 #9297a0 #b7babf #d9dadb"), CALIDO = hex("#1b191d #322d30 #4e4746 #6f655f #92867b #b5a897 #d5c9b6 #efe7d8");
const LANA = hex("#4a1c26 #6e2831 #933a3c #b55248 #cf7159"), CREMA = hex("#7d6650 #a98d6c #cfb48c #ead7b2 #f6ead0");
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

function dibujar(foto, ancho, { zona = SILUETA, jersey = false, retoque = true } = {}) {
  const xs = zona.map((p) => p[0]), ys = zona.map((p) => p[1]), ax = Math.min(...xs), ay = Math.min(...ys);
  const k = (Math.max(...xs) - ax) / ancho, alto = Math.ceil((Math.max(...ys) - ay) / k), N = 8;
  const L = new Float32Array(ancho * alto).fill(-1), b = new P.Buf(ancho + 4, alto + 4), en = (x, y) => (y >= 0 && y < alto && x >= 0 && x < ancho ? L[y * ancho + x] : -1);
  const centro = (x, y) => [ax + (x + 0.5) * k, ay + (y + 0.5) * k];
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    let n = 0, s = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const px = ax + (x + (i + 0.5) / N) * k, py = ay + (y + (j + 0.5) / N) * k;
      if (P.inPoly(px, py, zona) && P.inPoly(px, py, SILUETA)) { n++; s += lum(P.unpack(foto.get(Math.round(px), Math.round(py) + Y0))); }
    }
    if (n > N * N * 0.45) L[y * ancho + x] = s / n;
  }
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const l = en(x, y); if (l < 0) continue;
    const [px, py] = centro(x, y), cara = P.inPoly(px, py, CABEZA), oreja = OREJAS.some((o) => P.inPoly(px, py, o));
    // Contraste local: realza mechones y párpados frente a la media de alrededor
    let m = 0, c = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const v = en(x + i, y + j); if (v >= 0) { m += v; c++; } } m /= c;
    let t = P.clamp((l - 8) / 165) ** 0.68 + (l - m) / 120;
    if (cara) t = t * 0.92 + 0.03; if (oreja) t = t * 0.75 + 0.04;
    if (jersey && P.inPoly(px, py, JERSEY) && !cara && !oreja) {
      // Punto: franjas que rodean el lomo y se curvan con él; cuello vuelto junto a la cabeza
      const u = px + ((py - 170) / 170) ** 2 * 46, f = ((u % 118) + 118) % 118, cuello = !P.inPoly(px - 14, py + 34, JERSEY) && px < 440 && py > 200;
      const luz = P.clamp(0.98 - (px * 0.35 + py * 0.95 - 120) / 470 + (l - m) / 200 + ((x + y) % 2 ? 0.02 : -0.02), 0.05, 0.99);
      b.pset(x + 2, y + 2, (cuello || f < 26 ? CREMA : LANA)[Math.floor(P.clamp(luz) * 4.99)]);
      continue;
    }
    const azul = px > 150 && px < 330 && py > 120 && py < 250 && l < m - 9 && !P.inPoly(px, py, CABEZA) && py < 60 + px * 0.62; // correa del arnés
    b.pset(x + 2, y + 2, azul ? [[38, 62, 112], [58, 92, 152]][(x + y) % 5 ? 0 : 1] : (cara ? CALIDO : FRIO)[P.band(P.clamp(t), 8, x, y, 0.15)]);
  }
  let r = P.cleanup(b, { tol: 30 });
  if (retoque) { // lo que a este tamaño la foto ya no cuenta: trufa, párpados cerrados y cejas
    const p = (px, py) => [Math.round((px - ax) / k - 0.5) + 2, Math.round((py - ay) / k - 0.5) + 2], q = (x, y, c) => { if (r.get(x, y) >>> 24) r.pset(x, y, c); };
    const [nx, ny] = p(425, 628), negro = [18, 16, 20];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) q(nx + i, ny + j, j === 2 ? [42, 36, 40] : negro);
    q(nx - 1, ny - 1, [128, 126, 134]); q(nx, ny - 1, [84, 82, 90]);
    // Párpado cerrado: una línea curva hacia abajo; ceja clara y tupida encima
    const ojo = (x, y, forma) => forma.forEach((h, i) => { q(x + i, y + h, negro); q(x + i, y + h - 1, CALIDO[3]); q(x + i, y + h + 1, CALIDO[2]); });
    const [ex, ey] = p(280, 512), [fx, fy] = p(408, 492); ojo(ex, ey, [0, 1, 1, 1, 1, 1, 0]); ojo(fx, fy, [0, 1, 1, 0]);
    [[-1, 0], [0, -1], [1, -2], [2, -2], [3, -3], [4, -3], [5, -3], [6, -3]].forEach(([i, h], n) => { q(ex + i, ey - 1 + h, CALIDO[n % 3 ? 6 : 5]); q(ex + i, ey - 2 + h, CALIDO[n % 3 ? 5 : 7]); });
    [[-1, -2], [0, -2], [1, -2], [2, -2], [3, -1], [4, -1]].forEach(([i, h], n) => { q(fx + i, fy - 1 + h, CALIDO[n % 3 ? 6 : 5]); q(fx + i, fy - 2 + h, CALIDO[n % 3 ? 5 : 7]); });
  }
  return P.trim(r, 0);
}
module.exports = { dibujar };

if (require.main === module) {
  const foto = P.load(process.argv[2]), carpeta = process.argv[3];
  const s = { dormido: dibujar(foto, 60), abrigado: dibujar(foto, 60, { jersey: true }) };
  for (const [n, b] of Object.entries(s)) P.save(b, path.join(carpeta, `perro-${n}.png`));
  console.log(Object.entries(s).map(([n, b]) => `${n} ${b.w}x${b.h}`).join(" · "));
}
