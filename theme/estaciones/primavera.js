// Primavera: parque japonés con cerezos y un prado lleno de flores distintas.
// Toby: hecho una rosca en la manta de picnic, junto a la cesta. Charlotte: también en rosca, en su mantita
// lila; sola, con la pelota, y si están los dos, entre las flores, al lado de él.
const { P, W, H, LUZ, hex, rampa, nocturno, momento, luz, luna, cieloEstrellado, bruma, cielos, loma, terreno, astro, cumulo, escala, mov, sombra, resplandor } = require("./comun");
const o = require("./objetos"), jardin = require("./flores");

const HORA = {
  amanecer: { cielo: "#fdf0d8 #f8e4dc #e9d9e8 #d2d3ec #b8cce9 #a0c0e3", sol: [255, 250, 232], halo: [255, 242, 220], nube: "#c6c4dc #dcd5e6 #f0e3ea #fff4ec", tono: { claro: [0.98, 0.94, 0.95], oscuro: [0.96, 1, 1.12], velo: [226, 220, 236], k: 0.13 } },
  dia: { cielo: "#f8e6dc #efe3dd #d8dfe4 #b9d5e4 #9bc8e2 #83badc", sol: [255, 248, 224], halo: [255, 244, 220], nube: "#d3cfdc #e6e1e6 #f4eeec #fffaf4" },
  atardecer: { cielo: "#f7cba2 #eeb3a4 #d59eb0 #b192b8 #8d87b4 #6f76a2", sol: [255, 238, 200], halo: [255, 208, 170], nube: "#8a7da6 #ad8fae #d3a5b0 #f3c6b0", tono: { claro: [0.93, 0.78, 0.77], oscuro: [0.68, 0.6, 0.86], velo: [128, 100, 146], k: 0.08 } },
  noche: { cielo: "#5a5f88 #454f78 #334065 #263253 #1c2545 #151b36", nube: "#39446a #455178 #536089 #66739b" },
};

module.exports = function primavera(m0, { toby, charlotte, despejado } = {}, fase = "llena") {
  const m1 = momento(m0), n = m1 === "noche", enc = n || m1 === "atardecer", hora = HORA[m1], tono = luz(m1, hora.tono); // enc: luces encendidas
  const t1 = (v) => (n ? nocturno(v, 1.14, 0.5) : tono(v, 0.55)), b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.08, 0.5)) : l.map((v) => tono(v))), VX = 170, HOR = 116, m = escala(HOR, 1.5);
  const cielo = hex(hora.cielo);
  cielos(b, cielo, 122); if (n) cieloEstrellado(b, 11, 130, 80, fase);
  if (!n) astro(b, ...(despejado ? [262, 30] : [62, 42]), 10, hora.sol, hora.halo);
  else if (fase) luna(b, ...(despejado ? [262, 30] : [250, 38]), 10, fase, (y) => P.ramp(cielo, 1 - y / 122), [243, 240, 230], [128, 142, 190], [146, 156, 198]); // de noche las nubes le dejan sitio
  const nube = hex(hora.nube);
  (n && !despejado ? [[124, 50, 78, 3], [16, 86, 46, 7], [196, 80, 42, 15]] : [[206, 50, 78, 3], [16, 86, 46, 7], [132, 78, 42, 15]]).forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k)), r = P.rng(4);
  const verde = c(rampa(6, { hue: 100, shift: 34, sat: 0.36, light: [0.2, 0.6] })), bosque = c(hex("#2f5244 #42694f #5b835c #7c9f6d")), sakura = c(hex("#9c5877 #c27e9b #dd9fb6 #eebccb #f8d8df #fff0f0")), corteza = c(hex("#33252b #503b3d #6f5551 #8d7267"));
  // Colinas suaves, cada una más cercana y con más color
  [[loma(103, 13, 120, 2), 0.62, 5], [loma(111, 8, 84, 9), 0.42, 7]].forEach(([l, h, alto], i) => {
    for (let x = -4; x < W + 4; x += 3 + r() * 3) { const a = alto * (0.7 + r() * 0.7); P.tree(b, { x: Math.round(x), base: Math.round(l(x)) + 2, h: a, rx: a * 0.42, ry: a * 0.36, clumps: 8, clumpR: [1, 2], trunk: 0.4, cols: r() < 0.3 ? sakura.slice(0, 5) : bosque, bark: corteza, haze: h, hazeCol: aire, seed: Math.round(x * 9 + i * 700), light: LUZ, branches: false }); }
    terreno(b, l, leja(i ? verde : bosque, h - 0.06), { s: 50 + i, relieve: 4 });
  });
  // Arboleda de cerezos al fondo del prado: a 9 px por metro, árboles de 3 a 5 m
  const cerezo = (x, base, h, haze, s, cols = sakura) => P.branchTree(b, { x, base, trunk: h * 0.34, width: Math.max(1, h * 0.05), depth: h > 30 ? 4 : 3, spread: 0.6, up: 0.12, clumpR: [h * 0.11, h * 0.2], cols, bark: corteza, haze, hazeCol: aire, seed: s, light: LUZ, cell: 1.8, gain: 1.22 });
  [[104, 24, 3], [150, 27, 8], [196, 23, 15], [238, 28, 22], [276, 25, 41], [312, 29, 44], [22, 27, 60], [64, 23, 64]].forEach(([x, h, s]) => cerezo(x, 126, h, 0.32, s));
  [[6, 38, 71], [84, 40, 5], [128, 33, 90], [176, 36, 12], [218, 31, 18], [262, 38, 31], [300, 33, 47]].forEach(([x, h, s], i) => cerezo(x, 131, h, 0.12, s, i === 2 || i === 4 ? verde.slice(1) : sakura));

  // Suelo en perspectiva: las manchas se aplastan hacia el horizonte
  const claro = (x, y) => P.clamp(1.25 - Math.hypot((x - 312) / 92, (y - 207) / 21) ** 2.2); // hierba corta bajo el cerezo
  for (let y = 128; y < H; y++) for (let x = 0; x < W; x++) {
    const d = 60 / (y - HOR), X = (x - VX) / (y - HOR), v = P.fbm(X * 3 + 9, d * 2.2, 3, 5), w = P.fbm(X * 11, d * 9, 2, 8);
    if (y < 129 + P.fbm(x * 0.06, 2, 2, 3) * 3) continue;
    b.pset(x, y, P.mix(verde[P.band(P.clamp(0.2 + v * 0.72 + (w - 0.5) * 0.3 + claro(x, y) * 0.1), 6, x, y, 0.3)], aire, 0.3 * P.clamp((150 - y) / 22)));
  }
  // Prado: cada especie crece en manchas, como cuando se siembra sola
  const f = jardin(b, c, n), ESPECIES = ["tulipan", "margarita", "amapola", "aciano", "diente", "lavanda"], PESO = [0.13, 0.03, 0.02, 0.0, 0.03, 0.03];
  const girasoles = [[8, 206, 1], [30, 200, 2], [52, 205, 3], [18, 190, 4], [42, 186, 5], [68, 191, 6], [4, 178, 7], [60, 174, 8], [84, 178, 9], [28, 172, 10], [100, 170, 11]].map(([x, y, s]) => ({ y, dib: () => f.girasol(x, y, m(y), s * 17, 0.82) }));
  const objetos = [...girasoles, ...(m1 === "amanecer" ? [{ y: 146, dib: () => bruma(b, 126, 34, 28, [244, 232, 236], 0.62, 63) }] : []),
    { y: 187, dib: () => { if (despejado) return; sombra(b, 252, 188, 11, 2, verde[0], 0.45); // despejado: para el menú de arranque, sin farol y con el sol fuera del panel
      o.farolPiedra(b, 246, 188, t1, enc); } },
    { y: 186.5, dib: () => despejado || f.jazmin(304, 189, 54, 20, 5, LUZ) }, { y: 188.5, dib: () => f.jazmin(262, 190, 14, 7, 8, LUZ) },
    { y: 185, dib: () => { sombra(b, 366, 189, 44, 4, verde[0], 0.45); P.branchTree(b, { x: 358, base: 188, trunk: 54, width: 7, depth: 5, spread: 0.66, up: 0.1, decay: 0.72, lean: -0.1, clumpR: [8, 13], tipClumps: 4, cols: sakura, bark: corteza, seed: 6, light: LUZ, cell: 2.5, gain: 1.22 }); } },
    { y: 192, dib: () => f.jazmin(378, 196, 28, 15, 12, LUZ) }].sort((p, q) => p.y - q.y);
  for (let y = 131, fila = 0; y < H + 20; y += Math.max(0.9, (y - HOR) * 0.05), fila++) {
    while (objetos.length && objetos[0].y <= y) objetos.shift().dib();
    const px = m(y), paso = Math.max(1.8, px * 0.125), haze = 0.3 * P.clamp((150 - y) / 22);
    for (let x0 = -4; x0 < W + 4; x0 += paso) {
      const h1 = P.hash(fila, Math.round(x0 * 7), 3), h2 = P.hash(fila, Math.round(x0 * 5), 8), h3 = P.hash(fila, Math.round(x0 * 3), 14), x = Math.round(x0 + (h2 - 0.5) * paso), py = Math.round(y + (h3 - 0.5) * 2);
      const X = (x - VX) / (y - HOR), d = 60 / (y - HOR), hierba = claro(x, Math.min(y, 214));
      let mejor = -1, tipo; ESPECIES.forEach((e, k) => { const v = P.fbm(X * 2.6 + k * 17, d * 2.1 + k * 5, 2, 30 + k) + PESO[k]; if (v > mejor) { mejor = v; tipo = e; } });
      if (h1 > P.clamp((mejor - 0.585) * 6.5, 0.05, 0.74) * (1 - hierba)) { if (px > 14 && h3 < 0.75) { const l = Math.round(px * (0.05 + h2 * 0.09) * (1 - hierba * 0.6)); for (let j = 0; j < l; j++) b.pset(x + Math.round((h3 - 0.4) * j * 0.5), py - j, verde[P.clamp(1 + Math.round(j / l * 2 + h2), 1, 4)]); } continue; }
      // Para el menú de arranque: detrás de los perros, hierba corta y solo lavanda, para que no les salgan flores de la cabeza
      if (despejado && x > 262 && x < 354 && py > 152 && py < 206) { if (py > 178 || h2 < 0.55) { if (px > 14) for (let j = 0; j < px * 0.09; j++) b.pset(x, py - j, verde[1 + (j > 2)]); continue; } tipo = "lavanda"; }
      if (tipo === "diente" && h2 < 0.4) tipo = "vilano"; if (h3 > 0.95) tipo = "margarita";
      const tono = Math.floor(P.fbm(X * 4 + 70, d * 3.4, 2, 77) * 23), s = f.planta(tipo, x, py, px, h2 * 5 % 1, h3, haze, aire, tono); if (s) s.pinta();
    }
  }
  objetos.forEach((q) => q.dib());
  for (let i = 0; i < 170; i++) { const x = Math.round(250 + r() * 134), y = Math.round(190 + r() ** 0.8 * 25); if (claro(x, y) < 0.35) continue; b.pset(x, y, sakura[3 + ((r() * 3) | 0)]); if (r() < 0.4) b.pset(x + 1, y, sakura[3]); } // pétalos caídos
  if (charlotte) {
    const [x, y] = toby ? [188, 179] : [280, 180], noche = n ? [12, 18, 34] : [70, 44, 84];
    o.tela(b, toby ? [[184, 191], [239, 189], [247, 208], [173, 210]] : [[272, 191], [346, 189], [358, 207], [260, 209]], o.cuadrosLila, t1, { s: 5 }); if (enc && !toby) resplandor(b, 338, 202, 44);
    o.apoyo(b, "charlotte/rosca2", x, y, noche, 0.9); o.perro(b, "charlotte/rosca2", x, y, t1);
    if (toby) [[178, 211, "margarita"], [185, 213, "margarita"], [243, 211, "margarita"], [250, 209, "diente"]].forEach(([i, j, tipo], k) => f.planta(tipo, i, j, 26, 0.3 + k * 0.1, 0.4, 0, aire, k)?.pinta());
    else { sombra(b, 337, 202, 4, 1.4, noche, 0.45); o.pelota(b, 334, 198, t1); [[268, 203], [326, 204], [330, 193], [312, 207], [278, 193]].forEach(([i, j]) => { b.pset(i, j, sakura[4]); b.pset(i + 1, j, sakura[3]); }); if (enc) { resplandor(b, 316, 198, 24, [255, 190, 104], 0.6); o.farolillo(b, 348, 206, true, t1); } }
  }
  if (enc && !despejado) resplandor(b, 232, 162, 52, [255, 196, 116], 0.9);
  if (toby) { // unos 52 px por metro: manta de 1,6 m
    o.tela(b, [[272, 191], [346, 189], [358, 207], [260, 209]], o.cuadros, t1, { s: 5 });
    sombra(b, 346, 199, 9, 2, n ? [14, 20, 40] : [90, 40, 60], 0.4); o.cesta(b, 322, 187, t1);
    o.apoyo(b, "toby/rosca2", 274, 181, n ? [12, 18, 34] : [84, 36, 48], 0.9); if (enc) resplandor(b, 338, 202, 44);
    o.perro(b, "toby/rosca2", 274, 181, t1); [[268, 203], [318, 204], [330, 202], [300, 206], [302, 185]].forEach(([x, y]) => { b.pset(x, y, sakura[4]); b.pset(x + 1, y, sakura[3]); });
    if (enc) { resplandor(b, 316, 198, 24, [255, 190, 104], 0.6); o.farolillo(b, 344, 207, true, t1); }
  }
  if (mov.activo) { // pétalos que se sueltan de los cerezos y bajan meciéndose
    const q = P.rng(41), petalos = Array.from({ length: 74 }, (_, i) => ({ x: i % 3 ? 262 + q() * 130 : q() * 300, y: i % 3 ? 44 + q() * 62 : 84 + q() * 34, ini: q(), vida: 0.6 + q() * 0.3, cae: 78 + q() * 60, lado: -26 - q() * 74, fase: q() * 7, am: 2 + q() * 4, tono: q() }));
    b.vivo = (f, t, T) => { for (const p of petalos) {
      const u = ((t / T - p.ini + 1) % 1) / p.vida; if (u > 1) continue;
      const giro = 2 * Math.PI * (u * 5) + p.fase, x = Math.round(p.x + p.lado * u + Math.sin(giro) * p.am), y = Math.round(p.y + p.cae * u - Math.cos(giro * 2) * 0.9), a = Math.min(1, u * 9, (1 - u) * 9);
      if (x < 0 || x >= W || y >= H) continue; P.blend(f, x, y, sakura[p.tono < 0.5 ? 4 : 5], a); if (Math.sin(giro) > -0.2 && x + 1 < W) P.blend(f, x + 1, y + (Math.sin(giro) > 0.75 ? 1 : 0), sakura[p.tono < 0.5 ? 3 : 4], a);
    } };
    return b;
  }
  for (let k = 0; k < 40; k++) { const x = 90 + r() * 280, y = 56 + r() * 130; b.pset(x, y, sakura[4 + (k % 2)]); if (k % 3 === 0) b.pset(x + 1, y + (k % 2), sakura[3]); } // pétalos en el aire
  return b;
};
