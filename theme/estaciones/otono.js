// Otoño: un claro de la Selva Negra (Alemania) con prado, lago y bosque mixto.
// Toby: descansa abrigado con un jersey de lana sobre su manta. Charlotte: en rosca, en una cama de hojas.
const { P, W, H, LUZ, hex, nocturno, momento, luz, FASES, luna, cieloEstrellado, bruma, cielos, cordillera, loma, monte, terreno, astro, cumulo, mov, copia, detras, oleaje, sombra, resplandor } = require("./comun");
const o = require("./objetos");

const HORA = {
  amanecer: { cielo: "#ffdf9c #fbd8a6 #edd0b6 #d2c8c8 #b1bbce #97abc8", aire: "#f2d6b2", sol: [255, 248, 222], halo: [255, 232, 180], nube: "#b9aebc #d6c2bc #f0d8bc #ffeccb", destello: [255, 236, 190], reflejo: 0.24, tono: { claro: [1, 0.93, 0.82], oscuro: [0.92, 0.92, 1.06], velo: [244, 222, 190], k: 0.12 } },
  dia: { cielo: "#f8e3bd #f0dfc6 #dcdccd #c2d1d1 #a6c4d0 #8fb5c9", sol: [255, 246, 218], halo: [255, 240, 204], nube: "#cdbfb4 #e0d4c6 #f0e7d8 #fcf6e9", destello: [255, 243, 212], reflejo: 0.22 },
  // El horizonte es amarillo y lo alto, ciruela: las copas naranjas caen sobre el malva y no se confunden
  atardecer: { cielo: "#fbd67c #f0c484 #d0a88f #a08c9f #747699 #565d84", aire: "#bd9a8e", sol: [255, 238, 186], halo: [255, 212, 140], nube: "#6b6384 #8d7a90 #bb9a92 #eac592", destello: [255, 214, 142], reflejo: 0.27, tono: { claro: [0.93, 0.71, 0.55], oscuro: [0.62, 0.52, 0.7], velo: [96, 66, 100], k: 0.07 } },
  noche: { cielo: "#5d5470 #4b4767 #393b5b #2a2f4d #1f2440 #171a30", nube: "#3a3a56 #474761 #585871 #6f6f86", destello: [204, 190, 190], reflejo: 0.22 },
};

// despejado: para el menú de arranque, sin el abedul que caería entre las cabezas de los perros
module.exports = function otono(m, { toby, charlotte, despejado } = {}, fase = "llena") {
  m = momento(m); const n = m === "noche", enc = n || m === "atardecer", hora = HORA[m], tono = luz(m, hora.tono); // enc: luces encendidas
  const t1 = (v) => (n ? nocturno(v, 1.14, 0.46) : tono(v, 0.55)), b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.1, 0.4)) : l.map((v) => tono(v))), agua = 142;
  const cielo = hex(hora.cielo);
  cielos(b, cielo, 116); if (n) cieloEstrellado(b, 31, 130, 76, fase);
  const nube = hex(hora.nube);
  [[286, 46, 70, 12], [92, 62, 46, 4]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = hora.aire ? o.uno(hora.aire) : cielo[1], r = P.rng(14), corteza = c(hex("#2c2224 #46342f #63493d #836451")), abeto = c(hex("#1b302c #284539 #3a5c47 #527557 #75956a"));
  // Lomas de abetos, una tras otra: cada una más clara y azul que la anterior
  const azul = c(hex("#26424a #355760 #486d72 #5f8583"));
  [[cordillera(104, 40, 150, 44), 0.66, 6, 3.2, 4], [loma(103, 15, 92, 8), 0.46, 9, 3.4, 5], [loma(117, 11, 74, 21), 0.26, 13, 4.2, 6]].forEach(([l, haze, h, paso, s], i) => {
    for (let q = 0; q < 3; q++) for (let x = -4 + q * 1.3; x < W + 4; x += paso * (0.6 + r() * 0.7)) { const y = l(x) + q * h * 0.5, a = h * (0.75 + r() * 0.5); P.conifer(b, { x: Math.round(x), base: Math.round(y) + 4, h: a, rx: a * 0.3, cols: azul, bark: corteza, haze: haze - q * 0.05, hazeCol: aire, seed: Math.round(x * 5 + q * 50 + i * 900), bare: 0, light: LUZ, gain: 1.15 }); }
    terreno(b, (x) => l(x) + h * 1.1, azul.map((v) => P.mix(v, aire, haze - 0.12)), { s: 20 + i, sx: 0.1, sy: 0.16, relieve: 3 });
    for (let y = 60; y < agua; y++) for (let x = 0; x < W; x++) { const d = y - l(x) - h, v = P.fbm(x * 0.018, y * 0.07 + i * 7, 3, 60 + i); if (d > 0 && v > 0.42) P.blend(b, x, y, aire, P.clamp(d / 14) * [0, 0.12, 0.24, 0.36][P.band(P.clamp((v - 0.42) * 3), 4, x, y, 0.4)]); } // niebla en los valles
  });
  // Bosque mixto alrededor del claro: hayas, arces, alerces, abedules y abetos
  const HOJA = { haya: "#6b3322 #96492a #c06a34 #dd8c44 #efb163 #f9d592", arce: "#5a2229 #862f33 #b04439 #cf6446 #e48a62 #f3b48e", alerce: "#6d4a20 #96692a #bf8d36 #dbae4b #eccb74 #f7e6a8", tilo: "#454d2b #636c35 #868a43 #aaa656 #cabf73 #e3d9a0" };
  const cols = Object.fromEntries(Object.entries(HOJA).map(([k, v]) => [k, c(hex(v))])), blanca = c(hex("#6d6660 #a8a198 #d6d0c4 #f3efe6"));
  const arbol = (tipo, x, base, h, haze = 0, s = 1, extra = {}) => {
    const q = { x: Math.round(x), base: Math.round(base), haze, hazeCol: aire, seed: s, light: LUZ, gain: 1.2, bark: corteza };
    if (tipo === "abeto") return P.conifer(b, { ...q, h, rx: h * 0.235, cols: abeto, bare: Math.max(1, h * 0.05), cell: h > 70 ? 2.2 : 1.7, width: Math.max(1, h * 0.02), ...extra });
    if (tipo === "alerce") return P.conifer(b, { ...q, h, rx: h * 0.24, cols: cols.alerce, bare: Math.max(1, h * 0.07), edge: 0.5, ...extra });
    const abedul = tipo === "abedul";
    P.branchTree(b, { ...q, trunk: h * (abedul ? 0.42 : 0.33), width: Math.max(1, h * (abedul ? 0.03 : 0.05)), depth: h > 34 ? 4 : 3, spread: abedul ? 0.34 : 0.54, up: abedul ? 0.4 : 0.18, clumpR: [h * 0.085, h * 0.16], cols: abedul ? cols.alerce : cols[tipo], bark: abedul ? blanca : corteza, cell: h > 34 ? 1.9 : 1.6, ...extra });
    if (abedul) for (let j = 2; j < h * 0.6; j += 3) b.pset(q.x + (P.hash(j, s) < 0.5 ? 0 : -1), q.base - j, corteza[0]);
  };
  const alto = (x) => 26 + 26 * P.clamp(Math.abs(x - 176) / 176) ** 1.2, orden = ["abeto", "haya", "abeto", "alerce", "arce", "abeto", "abedul", "tilo", "haya", "abeto", "arce", "alerce"];
  const ribera = loma(135, 3, 60, 8);
  terreno(b, ribera, c(hex("#5a5a30 #7c7638 #a09547 #c1b260 #dccf8a")), { s: 90, relieve: 4 });
  for (let fila = 0; fila < 2; fila++) { let k = fila * 5; for (let x = -6; x < W + 8; x += (fila ? 10 : 8) * (0.7 + r() * 0.7)) { const tipo = orden[k++ % 12]; arbol(tipo, x, ribera(x) + fila * 3 + 1, alto(x) * (tipo === "abeto" ? 1.28 : 0.84) * (0.8 + r() * 0.35) * (fila ? 0.82 : 1), fila ? 0.05 : 0.2, Math.round(x * 3 + fila * 777 + 40)); } }
  const verdin = c(hex("#3a4a2c #5a6636 #7f8344")); // la orilla lejana es hierba y juncos, sin línea de barro
  P.grass(b, { x0: 0, x1: W, count: 420, ground: (x) => agua - 1 - P.hash(Math.round(x * 3), 7) * 3, hmin: 1, hmax: 4, cols: verdin, seed: 33 });
  if (m === "amanecer") bruma(b, agua - 6, 40, 6, [250, 228, 194], 0.5, 65);
  // El sol va algo a la izquierda y la luna, a la derecha; en el menú de arranque, los dos en el mismo sitio
  const ax = n && !despejado ? 212 : 176, reflejo = n && !despejado ? 0.36 * (fase ? FASES[fase].brillo / FASES.llena.brillo : 0) : hora.reflejo;
  // Lago: refleja el bosque; el sol se pinta después para que no se duplique
  const suave = (v) => { const u = P.clamp(v); return u * u * (3 - 2 * u); };
  const frente = (x) => 206 - 5 * P.clamp((80 - x) / 80) - 46 * suave((x - 126) / 140) - 14 * suave((x - 290) / 80) + 4 * (P.fbm(x * 0.05, 6, 2, 4) - 0.5);
  const prado = c(hex("#3f4a29 #5d6a33 #7f8a41 #a3a553 #c5bd70 #e0d596"));
  const cielos0 = copia(b), lago = (b, t, T) => {
  P.reflect(b, { y0: agua, y1: H, t, T, wob: (x, d) => (oleaje(x * 0.05, d * 0.7, t, T, 0.32, 4, 2, 61) - 0.5) * (1.5 + d * 0.35), cols: c(hex("#a8a896 #7f8d90 #586b78")), keep: 0.76, falloff: 0.005, squash: 1.5 });
  for (let y = agua + 1; y < H; y++) for (let x = 0; x < W; x++) { const d = y - agua, v = oleaje(x * 0.035, d * 0.85, t, T, 0.3, 4, 2, 77) - 0.5 + Math.exp(-(((x - ax) / (5 + d * 0.13)) ** 2)) * reflejo; if (v > 0.23) P.blend(b, x, y, hora.destello, v > 0.33 ? 0.6 : 0.26); }
  for (let x = 0; x < W; x++) if (P.fbm(x * 0.03, 3, 2, 12) > 0.44) P.blend(b, x, agua + 1, aire, 0.4);
  // Prado del claro
  // Orilla cercana: el fondo asoma en el agua baja y la hierba la cubre a trozos, sin borde marcado
  for (let x = 0; x < W; x++) { const q = frente(x), an = 5 + 7 * P.fbm(x * 0.04, 2, 2, 18); for (let y = Math.floor(q - an); y < q + 1; y++) P.blend(b, x, y, prado[1], [0, 0.14, 0.28, 0.44, 0.6][P.band(P.clamp(1 - (q - y) / an), 5, x, y, 0.9)]); }
  };
  lago(b, 0, 240);
  if (!n) astro(b, ax, 44, 10, hora.sol, hora.halo);
  else if (fase) luna(b, ax, 44, 10, fase, (y) => P.ramp(cielo, 1 - y / 116), [246, 234, 212], [150, 136, 168], [160, 150, 184]);
  const orilla0 = copia(b);
  terreno(b, (x) => frente(x) + (P.fbm(x * 0.5, 4, 2, 41) - 0.5) * 3, prado, { s: 99, sx: 0.028, sy: 0.1, relieve: 4 });
  despejado || arbol("abedul", 318, frente(318) + 6, 62, 0.05, 23); arbol("arce", 240, frente(240) + 3, 26, 0.06, 51); arbol("tilo", 334, frente(334) + 2, 17, 0.08, 77, { depth: 2 });
  P.grass(b, { x0: 0, x1: W, count: 1100, ground: (x) => frente(x) + 3 + P.hash(Math.round(x * 7), 5) ** 0.8 * 58, hmin: 2, hmax: 6, cols: prado.slice(1), seed: 15 });
  P.grass(b, { x0: 0, x1: W, count: 620, ground: (x) => frente(x) + 1 + P.hash(Math.round(x * 11), 9) * 2, hmin: 1, hmax: 4, cols: prado.slice(1, 5), seed: 35 });
  P.grass(b, { x0: 96, x1: 236, count: 60, ground: (x) => frente(x) + 2, hmin: 7, hmax: 15, cols: c(hex("#4b4226 #7a6a36 #a8934f #d0bb79")), seed: 25, density: (x) => (P.fbm(x * 0.06, 2, 2, 9) - 0.42) * 6 }); // juncos
  // Primer plano: abeto a la izquierda, haya vieja a la derecha
  // Abeto cercano: pisos de ramas que caen, cada uno con su luz arriba y su sombra debajo
  const grande = (x0, base, h, rx, s) => {
    const q = P.rng(s); P.limb(b, x0, base, x0, base - h, 3, 0.6, corteza.map(P.col));
    for (let y = base - 5, k = 0; y > base - h; k++) {
      const u = (y - base + h) / h, w = rx * u ** 0.85;
      for (let i = 0; i < 9 + w * 0.5; i++) { const v = (i / (8 + w * 0.5)) * 2 - 1 + (q() - 0.5) * 0.14, l = w * (0.86 + q() * 0.3), x1 = x0 + v * l, y1 = y + Math.abs(v) ** 1.4 * l * 0.3 - q() * 2;
        for (let j = 0; j <= l * 0.34 + 2; j++) { const g = j / (l * 0.34 + 2), px = Math.round(x1 - Math.sign(v) * j * 0.9), py = Math.round(y1 - j * 0.42); for (let e = 0; e < 3 + (g > 0.4) * 2; e++) b.pset(px, py + e, abeto[P.clamp(Math.round(2.9 - v * 1.1 - e * 0.8 - g * 1.1 + q() * 0.9), 0, 4)]); } }
      y -= 3.2 + 3.4 * u + q() * 1.2;
    }
    for (let j = 0; j < 6; j++) b.pset(x0, base - h - j + 3, abeto[j % 2 ? 2 : 1]);
  };
  sombra(b, 36, 212, 44, 6, prado[0], 0.5); grande(14, 216, 168, 42, 61); grande(56, 213, 88, 25, 67);
  const caidas = [cols.haya, cols.arce, cols.alerce];
  const hojas = (k, x0, x1, y0, y1) => { for (let i = 0; i < k; i++) { const x = Math.round(x0 + r() * (x1 - x0)), y = Math.round(y0 + r() * (y1 - y0)), p = caidas[(r() * 3) | 0]; if (y < frente(x) + 3) continue; b.pset(x, y, p[4]); b.pset(x + 1, y, p[3]); if (r() < 0.4) b.pset(x, y + 1, p[2]); } };
  hojas(240, 250, W, 160, H); hojas(70, 90, 260, 180, H);
  sombra(b, 376, 199, 50, 9, prado[0], 0.5);
  P.branchTree(b, { x: 364, base: 199, trunk: 50, width: 7, depth: 5, spread: 0.6, up: 0.14, decay: 0.72, lean: -0.08, clumpR: [8, 13], tipClumps: 4, cols: cols.haya, bark: corteza, seed: 11, light: LUZ, cell: 2.6, gain: 1.2 });
  { const s = c(hex("#8f2420 #c93a2e #ea6a50 #fff3e2 #cbbfa9")); [[344, 207], [348, 209], [341, 209]].forEach(([x, y], k) => { b.pset(x, y, s[3]); b.pset(x + 1, y, s[4]); if (!k) { b.pset(x, y - 1, s[3]); y--; } b.pset(x - 1, y - 1, s[2]); b.pset(x, y - 1, s[1]); b.pset(x + 1, y - 1, s[1]); b.pset(x + 2, y - 1, s[0]); b.pset(x, y - 2, s[k ? 1 : 3]); b.pset(x + 1, y - 2, s[1]); }); } // setas
  if (charlotte) {
    const x = toby ? 188 : 264, y = toby ? 183 : 182;
    o.hojarasca(b, x + 23, y + 23, t1); o.apoyo(b, "charlotte/rosca3", x, y, n ? [14, 16, 30] : [74, 32, 22], 0.9); if (enc && !toby) resplandor(b, 252, 202, 50);
    o.perro(b, "charlotte/rosca3", x, y, t1); o.hojarasca(b, x + 23, y + 23, t1, true);
    if (enc && !toby) { resplandor(b, 262, 200, 24, [255, 190, 104], 0.7); o.farolillo(b, 249, 209, true, t1); }
  }
  if (toby) { // unos 52 px por metro: manta de 1,6 m
    o.tela(b, [[254, 194], [318, 192], [328, 208], [246, 210]], o.escoces, t1, { fleco: o.uno("#d9a441"), s: 8 });
    o.apoyo(b, "toby/abrigado", 265, 183, n ? [14, 16, 30] : [40, 40, 34], 0.9); if (enc) resplandor(b, 244, 202, 50);
    o.perro(b, "toby/abrigado", 265, 183, t1); hojas(7, 248, 264, 194, 208); hojas(7, 308, 324, 194, 208);
    if (enc) { resplandor(b, 252, 200, 22, [255, 190, 104], 0.7); o.farolillo(b, 240, 209, true, t1); }
  }
  if (mov.activo) { // hojas que se lleva el viento y agua que apenas se mueve
    const q = P.rng(52), vuelan = Array.from({ length: 34 }, () => ({ x: 292 + q() * 96, y: 62 + q() * 56, ini: q(), vida: 0.42 + q() * 0.2, cae: 62 + q() * 52, lado: -50 - q() * 130, fase: q() * 7, am: 4 + q() * 6, p: caidas[(q() * 3) | 0] }));
    b.vivo = (f, t, T) => {
      if (t % 2 === 0 || !b.agua) { b.agua = copia(cielos0); lago(b.agua, t - t % 2, T); } detras(f, b.agua, orilla0, b, agua, H);
      for (const h of vuelan) {
        const u = ((t / T - h.ini + 1) % 1) / h.vida; if (u > 1.14) continue; const v = Math.min(1, u), giro = 2 * Math.PI * v * 3 + h.fase;
        const x = Math.round(h.x + h.lado * v + Math.sin(giro) * h.am * (1 - v * 0.5)), y = Math.round(h.y + h.cae * v - Math.abs(Math.cos(giro)) * 2.4), a = Math.min(1, u * 12, (1.14 - u) * 9), pl = Math.sin(giro * 1.5); if (x < 0 || x >= W - 1) continue;
        P.blend(f, x, y, h.p[4], a); if (pl > 0.35) P.blend(f, x + 1, y, h.p[3], a); else if (pl < -0.35) P.blend(f, x, y + 1, h.p[3], a); else P.blend(f, x + 1, y + 1, h.p[3], a);
      }
    };
    return b;
  }
  for (let i = 0; i < 30; i++) { const u = r(), x = Math.round(330 - u * 230), y = Math.round(92 + u * 66 + (r() - 0.5) * 50), p = caidas[(r() * 3) | 0]; b.pset(x, y, p[4]); b.pset(x + 1, y + (r() < 0.5 ? 0 : 1), p[3]); }
  return b;
};
