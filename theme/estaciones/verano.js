// Verano: la bahía de Santa Marta (Colombia), con El Morro al fondo y una canoa de pescadores.
// Toby: dormido en una toalla, bajo un parasol de colores. Charlotte: tendida de lado en la suya.
const { P, W, H, LUZ, hex, nocturno, momento, luz, FASES, luna, cieloEstrellado, cielos, monte, terreno, astro, cumulo, mov, copia, detras, oleaje, fino, sombra, resplandor } = require("./comun");
const o = require("./objetos");

// Perfil de El Morro tomado de fotografías: cresta larga a la izquierda y pared a la derecha
const PERFIL = [[0, 0], [0.03, 0.12], [0.07, 0.36], [0.11, 0.45], [0.17, 0.4], [0.25, 0.5], [0.36, 0.56], [0.47, 0.68], [0.57, 0.82], [0.65, 0.95], [0.73, 1], [0.78, 0.94], [0.83, 0.72], [0.89, 0.52], [0.95, 0.36], [0.985, 0.16], [1, 0]];
const perfil = (u) => { if (u <= 0 || u >= 1) return 0; const i = PERFIL.findIndex((p) => p[0] >= u), [a, h] = PERFIL[i - 1], [c, k] = PERFIL[i]; return h + (k - h) * (u - a) / (c - a); };

function palmera(b, x0, base, alto, inc, L, s, c) {
  const hoja = c(hex("#1d3d33 #2c5a3f #3f7a47 #629a50 #94bd63")), tronco = c(hex("#4f3b30 #74594a #987860 #b99a78")), r = P.rng(s);
  let px = x0, py = base;
  for (let k = 1; k <= 40; k++) { // tronco curvo, con los anillos de las hojas caídas
    const u = k / 40, x = x0 + inc * u ** 1.6, y = base - alto * u;
    P.limb(b, px, py, x, y, 3.3 - u * 1.4 + (k < 4 ? 1.4 - k * 0.35 : 0), 3.3 - u * 1.45, tronco.map(P.col)); if (k % 2) b.line(x - 2, y + 1, x + 2, y, tronco[0]); px = x; py = y;
  }
  const M = Math.ceil(L * 1.35);
  fino(b, Math.round(px) - M, Math.round(py) - M, M * 2, M * 2, (g, k) => {
    const fronda = (ang, l, cae, frente) => { // nervio en arco; los folíolos cuelgan a ambos lados
      const pt = (u) => [M + Math.cos(ang) * l * u * (1 - 0.1 * u), M + Math.sin(ang) * l * u + cae * l * u * u];
      for (let i = 2; i < l * 1.05; i += 2.3) {
        const u = i / (l * 1.05), [x, y] = pt(u), [x2, y2] = pt(u + 0.02), tl = Math.hypot(x2 - x, y2 - y), tx = (x2 - x) / tl, ty = (y2 - y) / tl;
        const largo = l * 0.33 * Math.sin(Math.PI * Math.min(1, u * 0.82 + 0.16)) * (0.85 + r() * 0.3);
        for (const lado of [-1, 1]) {
          const nx = -ty * lado, ny = tx * lado, dx = tx * 0.72 + nx * 0.62, dy = ty * 0.72 + ny * 0.62 + 0.42, d = Math.hypot(dx, dy);
          const arriba = ny < 0, tono = P.clamp((frente ? 2 : 0.8) + (arriba ? 1.1 : 0) + (tx < 0 ? 0.6 : -0.3) - u * 0.4 + (r() - 0.5) * 0.9, 0, 3);
          g.line(x * k, y * k, (x + dx / d * largo) * k, (y + dy / d * largo) * k, hoja[Math.round(tono)], 4);
        }
      }
      for (let i = 0; i < 60; i++) { const [x, y] = pt(i / 60), [q, w] = pt((i + 1) / 60); g.line(x * k, y * k, q * k, w * k, hoja[frente ? 4 : 2], 3); }
    };
    [[-2.5, 0.86, 0.5], [-0.62, 0.9, 0.52], [-1.95, 0.72, 0.34], [-1.2, 0.74, 0.36]].forEach(([a, l, q]) => fronda(a, L * l, q, false));
    [[3.02, 0.94, 0.52], [0.12, 0.96, 0.5], [-2.86, 1.05, 0.62], [-0.3, 1.04, 0.62], [-2.2, 0.9, 0.5], [-0.92, 0.9, 0.52], [2.55, 0.66, 0.42], [0.62, 0.64, 0.42]].forEach(([a, l, q]) => fronda(a, L * l, q, true));
  }, { lleno: 0.4 });
  const coco = c(hex("#4a3423 #76522f #a37a45")); [[-3, 2], [2, 3], [-1, 4], [4, 1]].forEach(([i, j]) => { for (let a = 0; a < 3; a++) for (let d = 0; d < 3; d++) b.pset(px + i + a, py + j + d, coco[a + d < 2 ? 2 : a + d < 4 ? 1 : 0]); });
}

// Lo que cambia con la hora, además del tono general de `luz`
const HORA = {
  amanecer: { cielo: "#f8dcbc #f4cdbd #e8c5cc #cbc6dc #a9c1df #8fb6dc", sol: [255, 247, 226], halo: [255, 236, 208], nube: "#bdb6cf #dcc6d2 #f3d9d4 #fff0e0", destello: [255, 236, 218], espuma: [255, 247, 240], reflejo: 0.7 },
  dia: { cielo: "#f3ead2 #d9e8e2 #b3dbe6 #8cc8e0 #6bb1d8 #549bcb", sol: [255, 250, 226], halo: [255, 248, 224], nube: "#b7cddd #d6e3ea #eef3f4 #fffefa", destello: [244, 252, 244], espuma: [255, 255, 250], reflejo: 0.62 },
  atardecer: { cielo: "#f0ab74 #e58f78 #c97c88 #9f6d95 #776292 #575582", sol: [255, 232, 178], halo: [255, 190, 134], nube: "#6f5a86 #9a6b8c #cf8688 #f2b08c", destello: [255, 200, 148], espuma: [250, 220, 208], reflejo: 0.85 },
  noche: { cielo: "#4a6a8f #375379 #274165 #1b3152 #142442 #0f1a34", nube: "#2f4a6e #3b587d #4a688d #5f7ea2", destello: [150, 178, 206], espuma: [190, 206, 224], reflejo: 0 },
};

// `fase`, solo de noche: nueva, creciente, llena, menguante o null (sin luna)
module.exports = function verano(m, { toby, charlotte } = {}, fase = "llena") {
  m = momento(m); const n = m === "noche", enc = n || m === "atardecer", q = HORA[m], tono = luz(m), bajo = m === "amanecer" || m === "atardecer"; // enc: luces encendidas
  const t1 = (v) => (n ? nocturno(v, 1.12, 0.5) : tono(v, 0.55)), b = new P.Buf(W, H), c = (l) => l.map((v) => tono(v)), hor = 104;
  const cielo = hex(q.cielo);
  cielos(b, cielo, hor); if (n) cieloEstrellado(b, 21, 170, 88, fase);
  const sx = 74;
  const lx = 243, ly = 44; // la luna, entre El Morro y la palmera; de noche la nube se aparta
  if (!n) astro(b, sx, 46, 10, q.sol, q.halo);
  else if (fase) luna(b, lx, ly, 10, fase, (y) => P.ramp(cielo, 1 - y / hor));
  const nube = hex(q.nube);
  [[n ? 150 : 214, 58, 84, 5], [20, 84, 52, 8]].forEach(([x, y, a, s]) => cumulo(b, x, y, a, nube, s));
  const aire = cielo[1], leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  // Cerros secos de la bahía, a la derecha
  monte(b, (x) => 110 - Math.max(0, x - 246) * 0.2 * (0.8 + 0.4 * P.fbm(x * 0.05, 8, 3, 9)), hor, leja(c(hex("#4c6b66 #648279 #83998a #a4b19b")), 0.5), { s: 14 });
  monte(b, (x) => 110 - Math.max(0, x - 296) * 0.42 * (0.72 + 0.56 * P.fbm(x * 0.055, 2, 3, 6)), hor, leja(c(hex("#36543c #4f7047 #728c58 #9ba770")), 0.2), { s: 17 });
  // El Morro
  const mx = 118, mw = 106, mh = 30, cima = (x) => { const u = (x - mx) / mw; return u <= 0 || u >= 1 ? H : hor + 1 - mh * perfil(u) - (P.fbm(x * 0.4, 3, 2, 5) - 0.5) * 2.4; };
  const roca = P.rockHeight({ sx: 9, sy: 13, seed: 12, crack: 0.12, tilt: 1.6 });
  P.surface(b, { height: roca, cols: leja(c(hex("#5d5750 #7d7466 #a0957f #c0b498 #dacfb2")), 0.16), light: LUZ, relief: 3.4, ambient: 0.36, gain: 1.35, y1: hor + 1, x0: mx, x1: mx + mw, mask: (x, y) => y >= cima(x) });
  const mata = leja(c(hex("#2f4a35 #46653f #67834c #8c9f60")), 0.14), rr = P.rng(4), matas = [];
  for (let i = 0; i < 46; i++) { const u = 0.05 + rr() * 0.9, x = mx + u * mw, y = cima(x) + (rr() ** 1.6) * (hor - cima(x)) * (u > 0.68 ? 0.3 : 0.8); matas.push({ x, y: Math.min(y, hor - 3), r: 1.4 + rr() * 1.8, z: rr() * 3 }); }
  P.foliage(b, matas, { cols: mata, cell: 1.5, edge: 0.6, light: LUZ, gain: 1.25, seed: 3 });
  const cal = leja(c(hex("#a9a396 #d8d2c2 #f7f3e6")), 0.08); // faro y restos del fuerte
  { const x = Math.round(mx + mw * 0.71), y = Math.round(cima(x)); for (let j = 0; j < 11; j++) for (let i = 0; i < 3; i++) b.pset(x + i, y - j, j > 7 && j < 10 ? (enc ? [255, 226, 150] : leja(c(hex("#c94f43")), 0.1)[0]) : cal[2 - i]); b.pset(x + 1, y - 11, cal[0]); b.rect(x - 11, y - 1, x - 3, y + 2, cal[1]); b.rect(x - 11, y - 1, x - 3, y, cal[2]); for (const i of [-9, -6]) b.pset(x + i, y + 1, cal[0]); }
  { const x = mx + 26, y = Math.round(cima(x)) + 1; b.rect(x, y - 1, x + 13, y + 3, cal[1]); b.rect(x, y - 1, x + 13, y, cal[2]); for (let i = 2; i < 13; i += 3) b.rect(x + i, y + 1, x + i + 1, y + 3, cal[0]); }
  if (enc) resplandor(b, mx + mw * 0.71 + 1, cima(mx + mw * 0.71) - 8, 9, [255, 214, 140], 0.9);

  if (m === "amanecer") for (let y = hor - 26; y <= hor; y++) for (let x = 0; x < W; x++) P.blend(b, x, y, [247, 220, 208], [0, 0.12, 0.24, 0.38, 0.5][P.band(P.clamp((y - hor + 26) / 26 + (P.fbm(x * 0.015, y * 0.09, 2, 61) - 0.5) * 0.5), 5, x, y, 0.3)]); // bruma sobre el agua

  // Mar en calma: ondas bajas en perspectiva, del azul profundo al turquesa transparente
  const orilla = (x) => 190 - 30 * P.clamp(x / 384) ** 1.1 - 13 * P.clamp((x - 170) / 214) ** 1.6 + (P.fbm(x * 0.022, 4, 2, 7) - 0.5) * 9;
  const destello = q.destello, mar = c(hex("#286a90 #3581a1 #4599ae #60b1b6 #8bcabe #bce2cb")).map((v, i) => (bajo ? P.mix(v, m === "amanecer" ? cielo[2] : [122, 88, 142], 0.36 - i * 0.03) : v)); // con el sol bajo, el agua devuelve el cielo
  const arenoso = (l) => (n ? l.map((v) => nocturno(v, 1.02, 0.74)) : c(l)), arena = arenoso(hex("#c4954f #d9ad60 #e9c477 #f2d58d #f9e4a8 #fdf0c6")), mojada = arenoso(hex("#a57c47 #bd935a #d2aa6d"));
  terreno(b, orilla, arena, { s: 80, sx: 0.034, sy: 0.11, relieve: 1.5, gain: 1.14, dither: 0.3 });
  // El mar completo en el instante t; con t = 0 es el fondo fijo. La orilla avanza y retrocede cada
  // 6 s, y las ondas nacen lejos, crecen y se deshacen en la arena
  const borde = new Float32Array(W), mareas = (t, T) => { for (let x = 0; x < W; x++) { const fase = P.fbm(x * 0.012, 6, 2, 50) * 9; borde[x] = orilla(x) + 1.4 * (Math.sin(2 * Math.PI * 4 * t / T + fase) - Math.sin(fase)); } };
  const mareando = (b, t, T) => {
  mareas(t, T);
  for (let y = hor; y < 200; y++) for (let x = 0; x < W; x++) {
    if (y > borde[x]) continue;
    const d = y - hor + 1, u = Math.min(1, d / (orilla(x) - hor)), z = 46 / (d + 5), kx = 0.022 + z * 0.01;
    const pend = (oleaje(x * kx, z * 9, t, T, 0.2, 3, 3, 71) - 0.5) * 0.36 + (oleaje(x * kx * 2.2 + 40, z * 21, t, T, 0.25, 4, 2, 73) - 0.5) * 0.36;
    const fondo = (P.fbm(x * 0.02, y * 0.07, 2, 90) - 0.5) * 0.3 * u; // bajíos de arena y manchas de algas
    b.pset(x, y, mar[P.band(P.clamp(u ** 1.7 * 0.92 + 0.05 + pend * 0.36 + fondo), 6, x, y, 0.2)]);
    const cam = Math.exp(-(((x - sx) / (8 + d * 0.3)) ** 2)), br = pend * 2.4 + cam * q.reflejo, op = (v) => (v > 0.86 ? 0.8 : v > 0.62 ? 0.4 : 0);
    P.blend(b, x, y, destello, op(br));
    if (n && fase) { // reflejo de la luna: solo lo que añade al brillo que el agua ya tenía. Acaba antes de la espuma
      const cl = Math.exp(-(((x - lx) / (7 + d * 0.18)) ** 2)) * P.clamp((orilla(x) - 22 - y) / 10), mas = 1 - (1 - op(pend * 2.4 + cl * FASES[fase].brillo)) / (1 - op(br));
      P.blend(b, x, y, destello, mas);
    }
  }
  for (let j = 1; j < 9; j++) for (let x = mx - 2; x < mx + mw + 2; x++) { const w = Math.round((P.fbm(x * 0.09, j, 2, 44) - 0.5) * (2 + j)), q = b.get(x + w, hor - Math.round(j * 1.5)); if (x + w > mx && cima(x + w) < hor - j * 1.5) P.blend(b, x, hor + j, P.unpack(q), 0.5 - j * 0.045); } // reflejo del Morro
  const bote = 121 + Math.round(Math.sin(2 * Math.PI * 6 * t / T) * 0.8); // la canoa sube y baja un píxel
  o.canoa(b, 46, bote, t1, { farol: enc }); if (enc) resplandor(b, 72, bote - 7, 24, [255, 196, 112], 0.8);

  const paso = (4 * t / T) % 1, NUDOS = [[-26, 0.5, 0], [-17, 0.7, 0.4], [-8, 1, 0.62], [0, 1.4, 0.8]], mez = (a, b) => a + (b - a) * paso;
  const lineas = [[0, 1.9, 1, 0, 0], ...[2, 1, 0].map((i) => [...NUDOS[i].map((v, k) => mez(v, NUDOS[i + 1][k])), NUDOS[i][0], NUDOS[i + 1][0]])];
  for (let x = 0; x < W; x++) {
    const q = borde[x], fin = orilla(x) + 7 + 4 * P.fbm(x * 0.03, 9, 2, 5), ancho = fin - orilla(x);
    for (let y = Math.floor(q); y < fin; y++) b.pset(x, y, mojada[P.band(P.clamp((y - orilla(x)) / ancho), 3, x, y, 0.3)]);
    for (const [des, gr, k, de, a] of lineas) { if (k < 0.05) continue; // ondas mansas: poca espuma y fina
      // Lejos avanzan parejas; solo al llegar siguen el vaivén de la orilla. La forma pasa poco a poco de una a la siguiente
      const forma = mez(P.fbm(x * 0.05, de, 3, 15), P.fbm(x * 0.05, a, 3, 15)), grosor = mez(P.fbm(x * 0.09, de + 3, 2, 19), P.fbm(x * 0.09, a + 3, 2, 19));
      const yc = orilla(x) + (q - orilla(x)) * P.clamp(1 + des / 9) + des + (forma - 0.5) * 5, g = gr * (0.6 + grosor * 0.9);
      for (let y = Math.floor(yc - g); y <= yc + g; y++) { const v = (1 - Math.abs(y - yc) / g) * k + (P.fbm(x * 0.3, y * 0.5, 2, 23) - 0.5) * 0.6; if (v > 0.14) P.blend(b, x, y, HORA[m].espuma, v > 0.5 ? 0.92 : v > 0.3 ? 0.6 : 0.3); }
    }
  }
  };
  const seco = copia(b); mareando(b, 0, 240); const mojado = copia(b);
  const sombraArena = c(hex("#8f6a45"))[0], r = P.rng(17);
  // Palmera al borde, con su sombra
  // a 160 px de alto la escala es 23 px/m: una palmera de 5,5 m
  sombra(b, 376, 163, 26, 3, sombraArena, 0.35);
  palmera(b, 362, 162, 124, -30, 50, 9, c);
  P.grass(b, { x0: 344, x1: W, count: 46, ground: (x) => 162 + P.hash(Math.round(x * 5), 3) * 4, hmin: 2, hmax: 6, cols: c(hex("#4b6a3f #6d8f4e #97b061 #c2c983")), seed: 22 });
  P.grass(b, { x0: 338, x1: W, count: 120, ground: (x) => 214 - (x - 338) * 0.18 + P.hash(Math.round(x * 5), 8) * 9, hmin: 5, hmax: 14, cols: c(hex("#4b6a3f #6d8f4e #97b061 #c2c983")), seed: 12, density: (x) => (x - 338) / 26 });
  // Detalles de la arena: conchas, estrella de mar y huellas
  const concha = c(hex("#fff6ea #f0b7a0 #d98973"));
  [[52, 206], [118, 203], [176, 208], [214, 190]].forEach(([x, y]) => { b.pset(x, y, concha[0]); b.pset(x + 1, y, concha[1]); b.pset(x, y + 1, concha[1]); b.pset(x + 1, y + 1, concha[2]); });
  { const e = c(hex("#d8643f #f08a58 #ffb27c")), x = 148, y = 204; [[0, -3, 2], [0, -2, 1], [0, -1, 1], [-3, -1, 2], [-2, -1, 1], [-1, 0, 1], [0, 0, 2], [1, 0, 1], [2, -1, 1], [3, -1, 0], [-1, 1, 1], [-2, 2, 1], [1, 1, 0], [2, 2, 0], [-1, -1, 1], [1, -1, 1]].forEach(([i, j, k]) => b.pset(x + i, y + j, e[k])); sombra(b, x + 2, y + 3, 4, 1.5, sombraArena, 0.35); }

  const parasol = () => o.parasol(b, 300, 123, 316, 192, t1, { rx: 38, ry: 22 }), suSombra = () => sombra(b, 322, 201, 38, 7, n ? [16, 24, 46] : [92, 62, 74], 0.32);
  if (charlotte) { // tendida en su toalla; si está sola, el parasol es para ella
    const x = toby ? 0 : 84, [pose, cx, cy, desde] = mov.ojos ? ["charlotte/panza", 160 + x, 180, 197] : ["charlotte/tendida", 164 + x, 185]; // al bloquear, panza arriba
    o.tela(b, [[168 + x, 191], [225 + x, 189], [232 + x, 211], [157 + x, 213]], o.coral, t1, { fleco: o.uno("#fbe9d0"), s: 6 }); if (!toby) suSombra();
    o.apoyo(b, pose, cx, cy, n ? [12, 18, 34] : [120, 52, 48], 0.9, desde);
    if (!toby) { parasol(); if (enc) resplandor(b, 238, 202, 50); }
    o.perro(b, pose, cx, cy, t1); if (enc && !toby) { resplandor(b, 250, 202, 20, [255, 190, 104], 0.7); o.farolillo(b, 234, 208, true, t1); }
  }
  if (toby) { // en esta fila hay unos 42 px por metro: toalla de 1,7 m y parasol de 2 m
    const [pose, tx, ty, desde] = mov.ojos ? ["toby/panza", 249, 178, 197] : ["toby/estirado", 256, 187];
    o.tela(b, [[244, 195], [316, 193], [326, 208], [236, 210]], o.toalla, t1, { fleco: o.uno("#f7ecd2"), s: 3 });
    suSombra();
    o.apoyo(b, pose, tx, ty, n ? [12, 18, 34] : [70, 48, 52], 0.9, desde);
    parasol();
    if (enc) resplandor(b, 238, 202, 50);
    o.perro(b, pose, tx, ty, t1); if (enc) { resplandor(b, 250, 202, 20, [255, 190, 104], 0.7); o.farolillo(b, 234, 208, true, t1); }
  }
  if (mov.activo) b.vivo = (f, t, T) => { if (t % 2 === 0 || !b.agua) { b.agua = copia(seco); mareando(b.agua, t - t % 2, T); } detras(f, b.agua, mojado, b, hor, H); };
  return b;
};
