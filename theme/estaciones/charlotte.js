// Charlotte: criolla, muy parecida a un pastor Chiribaya. Cuerpo largo, patas cortas y pelo largo, miel y blanco.
// Se modela como Toby (perro.js) y a su misma escala: es un poco más grande que él. Lleva siempre sus moños.
const { P, K, LUZ, hex, cap, ell, esc, reducirA } = require("./perro").taller;
const MIEL = hex("#4a2a1c #6b3f26 #8a5632 #a86f42 #c08a58 #d4a470 #e6bf8c"), BLANCO = hex("#6d6668 #8f8785 #aea59f #cbc3ba #e2dbd0 #f3eee4 #fdfaf3");
const TRUFA = "#5a3433", TRUFA2 = "#7c4d49", OJO = "#1d1412", BOCA = "#6a4038", LENGUA = "#c4637a", PIEL = ["#e3b9ae", "#dba79c"];
const reducir = (g) => reducirA([...MIEL, ...BLANCO], g);
const pon = (b, l) => l.forEach(([x, y, c]) => b.pset(x, y, hex(c)[0]));
const sobre = (b, l) => pon(b, l.filter(([x, y]) => b.get(x, y) >>> 24)); // solo donde ya hay perro
const [M, B] = [MIEL, BLANCO].map((r) => (i) => "#" + r[i].map((v) => v.toString(16).padStart(2, "0")).join(""));
// Una mancha es una elipse [x, y, rx, ry, giro] con el borde deshecho en mechones
const dentro = (m, x, y) => m.some(([cx, cy, rx, ry, r = 0]) => { const c = Math.cos(r), s = Math.sin(r), u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c; return (u / rx) ** 2 + (v / ry) ** 2 + (P.fbm(x * 0.55, y * 0.55, 3, 7) - 0.5) * 0.9 < 1; });
// Mechones que salen del contorno: x, y, hacia dónde caen (dx, dy) y grosor
const flecos = (l) => l.map(([x, y, dx, dy, w = 1]) => cap(x, y, x + dx, y + dy, w, 0.25));

// manchas: elipses miel sobre blanco; el borde se deshace en mechones siguiendo el pelo
function parte(g, formas, { base = BLANCO, manchas = [], huecos = [], sobre = MIEL, tono = [0.25, 0.95], dir = 0, largo = 3, pelos = 1, s = 1 } = {}) {
  const t = new P.Buf(g.w, g.h), n = 12, [lo, hi] = tono;
  P.solid(t, formas.map(esc), Array.from({ length: n }, (_, i) => P.rgb(i * 20, 0, 0)), { k: K * 0.7, light: LUZ, ambient: 0.2, cut: 0.4 });
  const v = (x, y) => { const c = t.get(x, y); return c >>> 24 ? (c & 255) / 220 : -1; };
  const pal = (x, y) => (dentro(manchas, x / K, y / K) && !dentro(huecos, x / K, y / K) ? sobre : base), col = (p, q) => P.ramp(p, P.clamp(lo + (hi - lo) * q));
  let area = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const q = v(x, y); if (q < 0) continue; area++; g.pset(x, y, col(pal(x, y), q)); }
  const r = P.rng(s);
  for (let i = 0; i < (area / (K * K)) * 1.1 * pelos; i++) {
    const x = Math.round(r() * g.w), y = Math.round(r() * g.h), q = v(x, y); if (q < 0) { i -= 0.985; continue; }
    const p = pal(x, y), a = dir + (r() - 0.5) * 0.6, l = largo * K * (0.6 + r() * 0.7), c = col(p, q + (r() < 0.5 ? 0.13 : -0.15) * (0.5 + r()));
    for (let k = 0; k < l; k++) { const px = Math.round(x + Math.cos(a) * k), py = Math.round(y + Math.sin(a) * k + (k / l) ** 2 * 4); if (v(px, py) < 0) break; const w = K * 0.42 * (1 - (k / l) * 0.6); for (let j = -w / 2; j < w / 2; j++) if (v(px, Math.round(py + j)) >= 0) g.pset(px, Math.round(py + j), c); }
  }
}
// Tapa los huecos de un píxel que quedan entre mechones
function tapar(b) { for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) if (!(b.get(x, y) >>> 24) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([u, v]) => b.get(x + u, y + v) >>> 24).length >= 3) pon(b, [[x, y, B(2)]]); }
// Moños burdeos: de frente y, en la oreja que se ve, de lado. (x, y) es el nudo
const TELA = { r: "#a63a4c", g: "#842338", o: "#5e1626" };
const lazada = (dibujo) => (b, x, y) => dibujo.forEach((f, j) => [...f].forEach((k, i) => TELA[k] && pon(b, [[x - (f.length >> 1) + i, y - 1 + j, TELA[k]]])));
const mono = lazada(["rg...gr", "rggoggr", "gg.o.gg"]), monoLado = lazada(["rg.gr", "rgogg", "g.o.g"]);

// Cara de frente. (x, y): entrecejo. ojos: "abiertos" o "cerrados"
function deFrente(g, x, y, { s = 1 } = {}) {
  parte(g, [ell(x, y, 6.4, 5.4), cap(x - 3.4, y + 2.6, x + 3.4, y + 2.6, 3.4, 3.4)], { base: MIEL, tono: [0.42, 0.92], dir: 1.57, largo: 2, s });
  parte(g, [cap(x, y - 5, x, y - 1, 2.1, 1.1), cap(x, y - 1, x, y + 3, 1.1, 2)], { tono: [0.62, 1.05], dir: 1.57, largo: 1.6, s: s + 1 }); // franja de la frente
  parte(g, [ell(x, y + 4.6, 3.2, 2.7)], { tono: [0.55, 1.05], dir: 1.57, largo: 1.4, s: s + 2 }); // hocico
  for (const d of [-1, 1]) parte(g, [cap(x + d * 4.4, y - 4.2, x + d * 7.6, y - 2, 1.7, 1.9), cap(x + d * 7.6, y - 1.4, x + d * 8.2, y + 1.8, 1.9, 1), ...flecos([[x + d * 8.6, y - 0.6, d * 1, 2.8], [x + d * 7.2, y + 1, d * 0.2, 2.8]])], { base: MIEL, tono: d < 0 ? [0.16, 0.66] : [0.08, 0.56], dir: 1.57 - d * 0.2, largo: 2.2, s: s + 4 + d }); // orejas dobladas
}
function rasgosFrente(b, x, y, { ojos = "abiertos", lengua = false } = {}) {
  const p = (l) => pon(b, l.map(([i, j, c]) => [x + i, y + j, c]));
  if (ojos === "abiertos") p([[-3, 0, OJO], [-4, 0, OJO], [-3, 1, OJO], [-4, 1, OJO], [3, 0, OJO], [4, 0, OJO], [3, 1, OJO], [4, 1, OJO], [-4, 0, "#f3eee4"], [3, 0, "#f3eee4"], [-3, -2, M(2)], [3, -2, M(2)], [-4, -2, M(3)], [4, -2, M(3)]]);
  else p([[-5, 1, M(2)], [-4, 1, M(0)], [-3, 1, M(0)], [-2, 1, M(2)], [2, 1, M(2)], [3, 1, M(0)], [4, 1, M(0)], [5, 1, M(2)]]);
  p([[-1, 3, TRUFA2], [0, 3, TRUFA2], [1, 3, TRUFA2], [-1, 4, TRUFA], [0, 4, TRUFA], [1, 4, TRUFA], [0, 5, BOCA], [-1, 6, BOCA], [1, 6, BOCA], [-2, 6, B(1)], [2, 6, B(1)]]);
  p([[-2, 2, M(5)], [2, 3, M(5)], [-2, 4, B(2)], [1, 1, M(6)]]); // pecas
  if (lengua) p([[-1, 7, LENGUA], [0, 7, LENGUA], [1, 7, LENGUA], [0, 6, "#9c4458"], [-1, 8, LENGUA], [0, 8, "#a94f66"], [1, 8, LENGUA], [0, 9, LENGUA]]);
}
// Cabeza de perfil mirando a la izquierda. (x, y): centro del cráneo
function perfil(g, x, y, { baja = 0, s = 1 } = {}) {
  parte(g, [cap(x - 3.6, y + 1.7 + baja, x - 7.6, y + 2.5 + baja, 2.5, 1.7)], { tono: [0.5, 1.02], dir: 2.9, largo: 1.6, s: s + 1 }); // hocico blanco
  parte(g, [ell(x, y, 5, 4.4), cap(x - 1.6, y + 1, x - 3.6, y + 0.9 + baja * 0.7, 3.2, 2.1)], { base: MIEL, tono: [0.42, 0.96], dir: 2.8, largo: 2, s }); // máscara: el ojo queda dentro
  parte(g, [cap(x - 2.2, y - 3.9, x - 4.8, y - 1.2 + baja * 0.6, 0.8, 0.7)], { tono: [0.75, 1.05], dir: 2.5, largo: 1, s: s + 2 }); // franja, casi de canto
  parte(g, [cap(x + 1.2, y - 3, x + 3.8, y - 0.8, 1.8, 2.1), cap(x + 3.8, y - 0.6, x + 2.6, y + 3, 2.1, 1), ...flecos([[x + 4.6, y + 0.6, 0.8, 2.6], [x + 3, y + 2, -0.4, 2.6]])], { base: MIEL, tono: [0.08, 0.6], dir: 1.4, largo: 2.2, s: s + 3 });
}
function rasgosPerfil(b, x, y, baja = 0, dormida = false) {
  const n = y + 1 + baja;
  pon(b, [[x - 9, n, TRUFA2], [x - 8, n, TRUFA], [x - 9, n + 1, TRUFA], [x - 8, n + 1, TRUFA]]);
  sobre(b, [[x - 8, n + 2, B(1)], [x - 7, n + 3, BOCA], [x - 6, n + 3, BOCA], [x - 5, n + 2, BOCA], [x - 6, n, M(5)], [x - 7, n + 1, B(2)], [x - 5, n + 1, M(6)], [x - 7, n - 1, B(2)]]);
  pon(b, dormida ? [[x - 4, y + 1, M(1)], [x - 3, y + 1, OJO], [x - 2, y + 1, OJO], [x - 1, y, M(1)]] : [[x - 3, y, OJO], [x - 2, y, OJO], [x - 3, y + 1, OJO], [x - 2, y + 1, M(0)], [x - 3, y - 1, M(6)], [x - 2, y - 1, M(6)], [x - 1, y, M(2)]]);
}

// Las roscas 2 y 3 y la panza están pintadas celda a celda, como Toby: 0 a 6, miel de oscuro a claro; a a g, blanco de la sombra
// a la luz; R, G y O, lazos; T y t, trufa; q, boca; k y v, ojo y su brillo; p y P, rosa de la barriga. El punto es transparente
const LETRA = { R: TELA.r, G: TELA.g, O: TELA.o, T: TRUFA, t: TRUFA2, q: BOCA, k: OJO, v: B(5), p: PIEL[0], P: PIEL[1] };
for (let i = 0; i < 7; i++) { LETRA[i] = M(i); LETRA["abcdefg"[i]] = B(i); }
const calca = (b, mapa, x0, y0) => mapa.trim().split("\n").forEach((f, y) => [...f].forEach((c, x) => { if (c !== ".") pon(b, [[x0 + x, y0 + y, LETRA[c]]]); }));
// Cuerpo sin cabeza: cuello blanco, silla miel, franja blanca, grupa miel, muslo blanco y la cola que vuelve a la barbilla
const ROSCA = `
....................66655555..................
.................666555555555fg6..............
...............gg65555544455ffe5555...........
..............gff655444444445fee55444.........
.............gffe655444444443eee6544433.......
............fddccd4444444433eedf5544333.......
...........eddccdd4544443333eeeggff5443332....
...........ddddddde444433e33eegggfff644332....
...........eddddddd4333eeedegggfffff6544332...
...........ddddddddde3eeeddgggffffee6654332...
...........dddddddddddddccggffffeeff6f544332..
...........dddddddddddccccgfffffeeffff654332..
...........ddddddddddccccggfffeefffff6e543332.
...........ddddddddddcccccggffffffffeefe54332.
...........ddddddddddccccbgffffffffeefee43366.
...........dddddddddddcbbcffffffffeeffed465ed.
............ddddddddddcbbcfffffffffeeddcg665ed
.............dddddddddcbbcefffffffeeddcgg6feed
..............ddddddddcbbcdeefffeeddcggf6fefed
...............dddddddccccddeeeddccggffeffeed.
.................ddddddccccddccgggfffeffeeedd.
.................dddeggcgggggfffeffffeeffedd..
................efffffcffffffeefffffeeeeddc...
...............ddddddfffffeeffffeeeeedddcc....
..................dedddeedddddddddcccc........`;
// Cabeza ladeada: el hocico baja en diagonal y la trufa queda sobre la cola
const LADEADA = `
................RG...GR..
................RGGOGGR..
....RG...GR.ggf.GG3O2GG..
....RGGOGGR6ggff5432221..
....GG3O2GG6ggff55432221.
...432221566gggf55543221.
..43222155666ggff5553221.
..43221555556ggff65543221
.4322215555566ggf6vk43221
.3322255555556ggffkk43221
.3222145555vk6gggf6553221
.3222144555kk6ggggff64321
.3221.445555566gggfff6ee1
.32.1.44455566fggggfttted
.2....e444556ffggggfTTTed
......eff556ffggfffeeqfd.
.......effffgffgfffefeed.
........eeffffgffeeffed..
..........eeffefffeeed...`;
// Cabeza casi de frente, algo inclinada, con la barbilla en la cola
const FRONTAL = `
.................RG...GR.
.................RGGOGGR.
....RG...GR..ggf.GG3O2GG.
....RGGOGGR6gggf5543221..
....GG3O2GG6ggfe555432221
...432221566ggfe555532221
..4322215556ggff555543221
..4322155556ggff655543221
.43222155556ggff65vk53221
.33222155556ggfff5kk43221
.32221455vk6gggff55543221
.32221455kk6gggff6554321.
.3221.455556ggffff655321.
.32.1.4445566gftttff6e21d
.2....4344566ffTTTefee1dd
......e4456gfffeqeff6ed..
......ef6ffgfefefefffed..
.......efffefffeefffeed..
........eefeeffefeeedd...`;
const enrosca = (cabeza, cerrados, despierta) => { const b = new P.Buf(46, 27); calca(b, ROSCA, 0, 2); calca(b, cabeza, 0, 6); if (!despierta) for (const [x, y, l] of cerrados) calca(b, l, x, 6 + y); return b; };

// Panza arriba: la trufa al cielo y las orejas abiertas en el suelo con sus lazos, el pecho en arco, las manos dobladas por la
// muñeca, una pata de atrás en alto y la otra en el suelo con la planta hacia nosotros; el lomo miel asoma por debajo
const PANZA = `
..........................................................fggf......
.........................fgggf...........................fgggge.....
........................fgggggff.........................ggtggd.....
........................ggggggggfe.......................ggttfd.....
........................gggffgfgfed......................gggfed.....
........................ggfedefdedd.............fgf......fggfd......
........................gfeddccc..............fggggf.....ggfed......
.....................fgggffffffeeeeeee.......fgggggff...gggfd.......
....................fgggfefeeeeeeeddedd......effgggggfe.ggfed.......
.............dffe..fggfefeeddddddeeeddddd...deeffggggggfeggfd.......
...........dfgggfe.fggggfdfggggggggfecdddd..eddeefggggggfgfed.......
..........dfggfgggddgggfedggggggfgfgfeceeeefedddeeefgggggggfd.......
.........dfgfcqcfggddgggfedggggfdfdfeeddeefffeedddeeefggggfdc..ffe..
........dfggfTTcfgggcdeffecfggfecccccdddeeffeedpppddddeffedcdeffffe.
.......defgfTTTTfgg654defedcfgggedddddeeeeffeeppPPppddddddccdefffffe
.......e6ffftTTtfg65544deeedcfgggedceeeeeeeeedppPPPppdddcccdddeffffe
......3555ffeggfg6555543deeddcfgggedceffffeeedddpppppdddccddcccdeffe
......3555556gg665vk5543dfeeddcfgggedceffeeeeddeeffffffeedceefffceed
.....3255vk66gg665kk5532fffeeddcfgggdceef65edeffggggggfffedcfgggfcdd
...344245kk56gg6655555432ffeffeedfgggfdce554efgggggggggggfffgtgtgd..
..34433345556gg665555433dfeefffeefgggffdc544fgggggggggggggggtgggtd..
.34433223555fggf65554RG4GRfffeefffggfffdc443fgggggggfgggggfggtttgd..
.43RG3GR45efggf555554GGOGG2fffeeffffffedc443efggggffgggfeffggtttgd..
.43GGOGG34efgge545543RG2GR21eeefffeeeddc4433deffffeeffeeddcfggggf...
.32RG1GR23dfgfe332223332221cccc443333333332ccdddeeeedddcc.ddeedd....
.22111000.deffd...1222222110....222221111111bccccdddccbb...dddd.....
..10000.............1111000.........................................`;

const POSES = {
  // Echada de lado, relajada, con las patas recogidas junto al cuerpo
  echada(despierta) {
    const g = new P.Buf(58 * K, 20 * K);
    parte(g, [cap(47, 11, 52, 11.6, 2.6, 2.2), cap(52, 11.8, 56, 14.4, 2.2, 0.9), ...flecos([[50, 13, 2.4, 2.4], [53, 13.4, 2, 2.2]])], { tono: [0.36, 0.98], dir: 0.3, largo: 4, s: 21 });
    parte(g, [cap(27, 11.6, 20, 13.8, 2, 1.4), cap(20, 14, 16, 15, 1.4, 1.2)], { tono: [0.1, 0.66], dir: 2.8, s: 22 }); // patas de abajo
    parte(g, [ell(34, 9.4, 12.6, 6.2), ell(25.4, 9.8, 6.4, 5.8), ell(43.4, 9.8, 5.8, 5.6)], { manchas: [[32, 4.4, 6.4, 3.8], [43.4, 5.6, 5.6, 4]], huecos: [[37.8, 4.6, 1.4, 4]], tono: [0.34, 1.04], dir: 1.2, largo: 3.2, s: 24 });
    parte(g, [cap(42, 13, 48, 15, 2.6, 1.5), cap(48, 15.2, 52.4, 16.2, 1.4, 1.2)], { tono: [0.14, 0.72], dir: 0.4, s: 23 });
    parte(g, [cap(25.6, 13, 18, 16, 2.4, 1.6), cap(18, 16.2, 12.6, 17.4, 1.6, 1.4), ...flecos([[24, 15, 0.8, 2]])], { tono: [0.5, 1.06], dir: 2.7, s: 25 });
    parte(g, [cap(41, 13.4, 46, 16.4, 3.2, 1.8), cap(46, 16.8, 50.6, 17.8, 1.6, 1.4), ...flecos([[40, 15.6, -0.6, 2]])], { tono: [0.5, 1.06], dir: 0.5, s: 26 });
    parte(g, [cap(23, 9.8, 19.4, 11, 5.2, 4.6), ...flecos([[21, 14.4, -0.6, 2], [18.4, 6.8, -1.4, -1.2]])], { tono: [0.46, 1.05], dir: 2, largo: 3.2, s: 27 });
    perfil(g, 14.6, 11.2, { baja: 1.2, s: 28 }); const b = reducir(g); rasgosPerfil(b, 14, 11, 1, !despierta);
    sobre(b, [[31, 12, "#f0d9cf"], [32, 12, "#ecc9bf"], [33, 12, "#ecc9bf"], [34, 12, "#ecc9bf"], [35, 12, "#f0d9cf"], [32, 13, "#ecc9bf"], [33, 13, "#e3b9ae"], [34, 13, "#e3b9ae"], [35, 13, "#ecc9bf"], [33, 14, "#ecc9bf"], [34, 14, "#ecc9bf"], [12, 18, B(1)], [15, 17, M(6)], [51, 18, B(1)], [48, 17, M(6)]]);
    tapar(b); monoLado(b, 18, 6); return b;
  },
  // Tendida: dormida de lado, con las cuatro patas estiradas y la barriga al aire
  tendida(despierta) {
    const g = new P.Buf(56 * K, 25 * K);
    parte(g, [cap(47, 8.6, 52, 7.6, 2.6, 2), cap(52, 7.8, 54.4, 10, 2, 0.9), ...flecos([[49, 9.6, 1.6, 2.8], [51.6, 9.4, 1.6, 2.8]])], { tono: [0.36, 0.98], dir: 0.4, largo: 4, s: 21 });
    parte(g, [cap(27, 14, 22, 20, 2, 1.4), cap(22, 20.4, 20.6, 22.4, 1.4, 1.2)], { tono: [0.12, 0.72], dir: 2, s: 22 }); // patas de abajo
    parte(g, [cap(43, 14, 47, 20, 2.2, 1.4), cap(47, 20.4, 48.6, 22.4, 1.4, 1.2)], { tono: [0.12, 0.72], dir: 1, s: 23 });
    parte(g, [ell(34, 10.4, 12.4, 6.6), ell(25.4, 11, 6.4, 6), ell(43, 10.6, 5.6, 5.8)], { manchas: [[32, 4.8, 6.4, 4.4], [43, 5.4, 5.6, 4]], huecos: [[37.6, 5, 1.4, 4]], tono: [0.34, 1.04], dir: 1.2, largo: 3.2, s: 24 });
    parte(g, [cap(25, 14, 17.6, 18.6, 2.4, 1.6), cap(17.6, 18.8, 14.6, 20.4, 1.6, 1.3), ...flecos([[23.4, 16, 0.6, 2.4], [21, 17.4, 0.6, 2]])], { tono: [0.5, 1.06], dir: 2.4, s: 25 });
    parte(g, [cap(43.4, 13, 40.4, 18.4, 3.2, 1.8), cap(40.4, 19, 38.4, 21.2, 1.6, 1.3), ...flecos([[44.6, 15, 0.4, 2.8], [43, 17, 0.4, 2.2]])], { tono: [0.5, 1.06], dir: 2, s: 26 });
    parte(g, [cap(23, 10.4, 19.4, 11.6, 5.2, 4.4), ...flecos([[20, 15, -0.4, 2.4], [22.4, 15.2, 0.2, 2.2]])], { tono: [0.46, 1.05], dir: 2, largo: 3.2, s: 27 });
    perfil(g, 15.4, 12, { baja: 0.4, s: 28 }); const b = reducir(g); rasgosPerfil(b, 15, 12, 0, !despierta);
    sobre(b, [[33, 14, PIEL[0]], [34, 14, PIEL[0]], [35, 14, PIEL[1]], [34, 15, PIEL[1]], [35, 15, PIEL[1]], [36, 14, PIEL[0]], [15, 21, B(1)], [17, 20, M(6)], [38, 22, B(1)], [21, 23, B(0)], [48, 23, B(0)]]);
    tapar(b); monoLado(b, 19, 7); return b;
  },
  // Hecha una rosca, tapada con su propia cola
  rosca(despierta) {
    const g = new P.Buf(44 * K, 27 * K);
    parte(g, [ell(22, 13, 16.4, 9.6), ell(12.5, 15.2, 9, 8.4), ...flecos([[7, 8.4, -1.8, 1.4], [5, 12, -1.6, 2], [14, 5, -2, -0.4]])], { manchas: [[20, 7, 7.4, 6], [34, 10, 6, 7]], huecos: [[27.4, 5, 1.8, 5, 0.3]], tono: [0.26, 0.98], dir: 0.5, largo: 3.6, s: 41 });
    parte(g, [ell(31.5, 16.4, 8, 7)], { manchas: [[36, 13, 4, 5]], tono: [0.36, 1.02], dir: 1.1, largo: 3.4, s: 42 });
    parte(g, [cap(38.4, 18.6, 32, 22.8, 2.6, 2.9), cap(32, 22.8, 21, 23.6, 2.9, 1.4), ...flecos([[33, 21, -2.6, -1.6], [28, 21.6, -2.6, -1.2], [24, 22.4, -3, -0.6]])], { tono: [0.44, 1.06], dir: 3, largo: 4, s: 43 });
    parte(g, [ell(10.6, 14.4, 6, 5.8)], { tono: [0.4, 1.02], dir: 1, largo: 3.2, s: 44 });
    const h = new P.Buf(g.w, g.h); perfil(h, 30, 15.4, { baja: 1.8, s: 45 }); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = h.get(g.w - 1 - x, y); if (c >>> 24) g.pset(x, y, c); }
    const b = reducir(g), m = new P.Buf(44, 27); for (let y = 0; y < 27; y++) for (let x = 0; x < 44; x++) m.pset(x, y, b.get(43 - x, y)); rasgosPerfil(m, 30, 15, 2, !despierta);
    monoLado(m, 34, 10); for (let y = 0; y < 27; y++) for (let x = 0; x < 44; x++) b.pset(x, y, m.get(43 - x, y)); return b;
  },
  // Hecha una rosca, con la cabeza en un extremo y delante de todo; las dos versiones comparten el cuerpo
  rosca2: (despierta) => enrosca(LADEADA, [[11, 10, "55"], [10, 11, "2002"], [18, 8, "55"], [18, 9, "002"]], despierta),
  rosca3: (despierta) => enrosca(FRONTAL, [[9, 10, "55"], [8, 11, "2002"], [18, 8, "55"], [17, 9, "2002"]], despierta),
  // Verano: panza arriba, con una pata de atrás en alto
  panza(despierta) { const b = new P.Buf(68, 30); calca(b, PANZA, 0, 2); if (!despierta) for (const [x, y, l] of [[18, 19, "00"], [9, 20, "50"], [17, 20, "055"], [8, 21, "005"]]) calca(b, l, x, y); return b; },
  // De frente, echada y sonriendo, con sus lazos
  contenta(_, descansa, despierta) {
    const g = new P.Buf(37 * K, 29 * K);
    parte(g, [cap(30, 13, 33.6, 9.6, 2.2, 1.9), ...flecos([[33, 9.4, 2.2, 2.6], [31.6, 11.4, 2.8, 2.4], [33.6, 8.6, 1.2, -2]])], { tono: [0.4, 1], dir: 1, s: 60 }); // cola
    parte(g, [ell(23.4, 14.6, 9, 8.4)], { manchas: [[24.4, 9, 7.6, 5.6], [31, 16, 3, 4]], tono: [0.26, 0.9], dir: 0.7, largo: 3.2, s: 61 });
    parte(g, [ell(16, 18, 9, 7.4), ...flecos([[8.4, 15, -1.6, 2.6], [23.6, 15, 1.6, 2.6]])], { tono: [0.34, 1.02], dir: 1.57, largo: 3.6, s: 62 }); // pecho en el suelo
    parte(g, [cap(9.8, 20.4, 8.4, 24, 2.7, 2.3), cap(8.2, 25, 8, 25.8, 2.5, 2.2)], { tono: [0.54, 1.08], dir: 1.7, s: 63 });
    parte(g, [cap(22.2, 20.4, 23.6, 24, 2.7, 2.3), cap(23.8, 25, 24, 25.8, 2.5, 2.2)], { tono: [0.42, 1.02], dir: 1.4, s: 64 });
    parte(g, [ell(16, 16, 5.6, 5), ...flecos([[12.6, 18.6, -0.2, 3], [15, 19.8, 0, 3], [17.4, 19.8, 0, 3], [19.6, 18.6, 0.2, 3]])], { tono: [0.52, 1.06], dir: 1.57, largo: 3.4, s: 65 }); // pechera
    deFrente(g, 16, 9.4, { s: 70 }); const b = reducir(g); rasgosFrente(b, 16, 9, descansa ? { ojos: despierta ? "abiertos" : "cerrados" } : { lengua: true }); mono(b, 9, 3); mono(b, 23, 3);
    sobre(b, [[7, 27, B(1)], [9, 27, B(1)], [23, 27, B(1)], [25, 27, B(1)], [8, 23, M(6)], [24, 23, M(6)], [9, 25, M(6)], [23, 25, B(3)]]); return b;
  },
  // La misma, sin la lengua: dormida, para la pantalla de bloqueo
  descansa(despierta) { return POSES.contenta(true, true, despierta); },
  // Recostada en la puerta: la cabeza en el suelo, vencida hacia la pata izquierda, y el lomo como un bulto bajo detrás
  recostada(despierta) {
    const g = new P.Buf(39 * K, 21 * K), h = new P.Buf(g.w, g.h);
    parte(g, [ell(26.6, 10.4, 10.6, 6.8)], { manchas: [[31.4, 6.4, 7, 5.4]], huecos: [[27, 6, 1.6, 6]], tono: [0.22, 0.88], dir: 0.6, largo: 3.2, s: 82 }); // lomo
    parte(g, [ell(19.4, 12.8, 10.6, 5.2), ...flecos([[10, 11.4, -2, 1.8], [28.8, 11, 1.8, 2.4]])], { tono: [0.26, 0.88], dir: 1.57, largo: 3.4, s: 83 }); // cuello y pecho
    parte(g, [cap(10, 14.2, 6, 16.8, 2.6, 2.3), cap(6, 17, 4.2, 17.4, 2.3, 2)], { tono: [0.5, 1.06], dir: 2.6, s: 84 });
    parte(g, [cap(29, 14.6, 32.4, 16.8, 2.5, 2.3), cap(32.4, 17, 34, 17.4, 2.3, 2)], { tono: [0.44, 1.02], dir: 0.5, s: 85 });
    deFrente(h, 19, 12.1, { s: 70 });
    for (const d of [-1, 1]) parte(h, [cap(19 + d * 8.2, 13.2, 19 + d * (d < 0 ? 9 : 8.6), d < 0 ? 16.2 : 17, 1.5, 0.9)], { base: MIEL, tono: d < 0 ? [0.14, 0.6] : [0.06, 0.5], dir: 1.57 - d * 0.2, largo: 2.2, s: 88 + d }); // las orejas llegan al suelo
    const c = Math.cos(0.16), n = Math.sin(0.16), cx = 19 * K, cy = 13 * K; // la cabeza se inclina unos 9 grados
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const q = h.get(Math.round((x - cx) * c - (y - cy) * n + cx), Math.round((x - cx) * n + (y - cy) * c + cy)); if (q >>> 24) g.pset(x, y, q); }
    const b = reducir(g); tapar(b); // el ojo del lado que cae va una celda más abajo
    rasgosFrente({ pset: (x, y, q) => b.pset(x, y + (x < 18 && y < 15 ? 1 : 0), q) }, 19, 12, { ojos: despierta ? "abiertos" : "cerrados" }); mono(b, 11, 7); mono(b, 24, 4);
    sobre(b, [[3, 18, B(1)], [5, 18, B(1)], [33, 18, B(1)], [35, 18, B(1)], [8, 15, M(6)], [30, 15, M(6)]]);
    return P.crop(b, 1, 2, 37, 17);
  },
};
// Al respirar, el lomo sube un píxel, como el de Toby. Despierta, menea la cola y recoge un poco la lengua
const LOMO = { echada: [24, 46, 9], tendida: [24, 46, 9], panza: [20, 41, 11], rosca: [12, 36, 9], rosca2: [15, 35, 4], rosca3: [15, 35, 4], recostada: [27, 36, 8] };
function inspirar(s, nombre) {
  const [x0, x1, fila] = LOMO[nombre] || [0, 0, 0], b = new P.Buf(s.w, s.h); b.px.set(s.px);
  for (let x = x0; x < x1; x++) for (let y = 1; y <= fila; y++) b.pset(x, y - 1, s.get(x, y));
  if (nombre === "contenta") {
    for (let y = 7; y < 14; y++) for (let x = 31; x < s.w; x++) b.pset(x, y, x + 1 < s.w ? s.get(x + 1, y) : 0);
    pon(b, [[16, 18, B(4)]]);
  }
  return b;
}
const hecho = {};
// "rosca" duerme; "rosca-despierto" es la misma postura con los ojos abiertos
module.exports = (nombre, aire = false) => { const [pose, ojos] = nombre.split("-"), s = (hecho[nombre] ??= POSES[pose](!!ojos)); return aire ? (hecho[nombre + "+"] ??= inspirar(s, pose)) : s; };
module.exports.POSES = Object.keys(POSES);
