// Letreros «DogOS» del menú de arranque para invierno, primavera y otoño. El de verano vive en verano.js.
// Cada función recibe (b, x0, base, noche): el paisaje de 384x216, el borde izquierdo de la D, la fila donde
// apoya la jardinera o el zócalo, y si es de noche. El conjunto ocupa de x0 - 1 a x0 + 101.
// Todo sale de semillas fijas: dos ejecuciones dan la misma imagen.
const TEMA = "../../theme/estaciones/";
const { P, W, H, LUZ, hex, rampa, nocturno, escala, sombra, resplandor } = require(TEMA + "comun");
const jardin = require(TEMA + "flores");
const TAU = 2 * Math.PI, opaco = (c) => c >>> 24 > 0;

// ---- Letras: 28 celdas de alto las mayúsculas, 19 la «o», trazo de unas 6
const ovalo = (x, y, cx, cy, rx, ry, n = 2.3) => Math.abs((x - cx) / rx) ** n + Math.abs((y - cy) / ry) ** n <= 1;
const arco = (cx, cy, rx, ry, a, z, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const g = ((a + ((z - a) * i) / n) * Math.PI) / 180; return [cx + Math.cos(g) * rx, cy + Math.sin(g) * ry]; });
const ESE = [...arco(8.4, 8.1, 5.4, 5.1, -38, -270), ...arco(8.4, 19.9, 5.4, 5.1, -90, 142)];
// Ancho, alto, cuánto baja del renglón, forma y eje del trazo (por donde van las luces y las flores)
const LETRAS = {
  D: { w: 17, h: 28, baja: 0, en: (x, y) => (x < 7 ? x >= 0 : ovalo(x, y, 7, 14, 10, 14)) && !(x > 6 && ovalo(x, y, 5.6, 14, 5.7, 8.4)), eje: [[3, 25], [3, 3], ...arco(6.6, 14, 7.6, 11.2, -90, 90), [3, 25]] },
  o: { w: 16, h: 19, baja: 0, en: (x, y) => ovalo(x, y, 8, 9.5, 8, 9.5) && !ovalo(x, y, 8, 9.5, 2.7, 4.2), eje: arco(8, 9.5, 5.3, 6.8, -200, 160) },
  g: { w: 16, h: 28, baja: 8, en: (x, y) => (ovalo(x, y, 7.6, 9, 7.6, 9) && !ovalo(x, y, 7.4, 9, 2.7, 4)) || (x > 10.6 && y > 0.5 && y < 21) || ((y > 22 || (x > 10 && y >= 20)) && ovalo(x, y, 8, 20, 8, 8, 2.7)), eje: [...arco(7.6, 9, 5, 6.4, -30, -330), [13, 6], [13.2, 20], [11.4, 24], [8, 25], [2.6, 24.8]] },
  O: { w: 18, h: 28, baja: 0, en: (x, y) => ovalo(x, y, 9, 14, 9, 14) && !ovalo(x, y, 9, 14, 3.4, 8.4), eje: arco(9, 14, 6.2, 11.2, -200, 160, 36) },
  S: { w: 17, h: 28, baja: 0, en: (x, y) => ESE.some(([a, c]) => Math.hypot(x - a, y - c) < 3), eje: ESE },
};
const HUECO = 4, GRUESO = 3, ALTO = 10, ANCHO = [..."DogOS"].reduce((s, l) => s + LETRAS[l].w + HUECO, -HUECO);

// Recorta cada letra en la cuadrícula. `hondo` dice a cuántas celdas del borde está un punto
function letras(x0, base) {
  let x = x0;
  return [..."DogOS"].map((l) => {
    const { w, h, baja, en, eje } = LETRAS[l], X = x, Y = base - ALTO + 1 + baja - h;
    const m = Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => en(i + 0.5, j + 0.5)));
    const es = (i, j) => !!(m[j] && m[j][i]);
    const hondo = (i, j) => { let d = 5; for (let q = -4; q <= 4; q++) for (let p = -4; p <= 4; p++) if (!es(i + p, j + q)) d = Math.min(d, Math.hypot(p, q)); return d; };
    const dentro = (i, j) => [[-1, 0], [1, 0]].every(([p]) => [1, 2, 3, 4, 5, 6, 7].some((k) => es(i + p * k, j))); // hueco de la letra
    const tapado = (i, j) => { for (let q = 1; q < h; q++) if (es(i, j - q)) return true; return false; }; // tiene otro trazo encima
    x += w + HUECO;
    return { l, tapado, X, Y, w, h, es, hondo, dentro, eje, libre: (i, j) => l === "g" && j > 17 && i < 11 }; // `libre`: entre la panza y la cola de la g
  });
}
// Grosor hacia arriba y a la derecha, como en el de verano. Llama a pinta(x, y, "arriba" o "lado", k, interior).
// Entre dos trazos (huecos de la D, la O, la S...) es más fino, para que la letra no se cierre
function canto(g, base, pinta) {
  const mira = (i, j) => { let u = 0, v = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (!g.es(i + p, j + q)) { u += p; v += q; } return Math.atan2(-v, u); };
  for (let j = -GRUESO; j < g.h; j++) for (let i = 0; i < g.w + GRUESO; i++) {
    if (g.es(i, j) || g.libre(i, j)) continue;
    for (let k = 1; k <= GRUESO; k++) if (g.es(i - k, j + k)) {
      const y = g.Y + j, interior = g.tapado(i, j), cara = y > base - ALTO + 1 ? "zocalo" : mira(i - k, j + k) > 0.75 ? "arriba" : "lado";
      if (!interior || k <= (cara === "arriba" ? 1 : 2)) pinta(g.X + i, y, cara, k, interior);
      break;
    }
  }
}
// Reparte puntos a unas `paso` celdas a lo largo del eje, con su perpendicular. En las letras cerradas la vuelta sale justa
function recorrido(g, paso) {
  const l = [], e = g.eje, largo = e.reduce((v, p, i) => v + (i ? Math.hypot(p[0] - e[i - 1][0], p[1] - e[i - 1][1]) : 0), 0); let falta = 0;
  paso = largo / Math.round(largo / paso);
  for (let i = 1; i < e.length; i++) {
    const [ax, ay] = e[i - 1], [bx, by] = e[i], d = Math.hypot(bx - ax, by - ay); if (!d) continue;
    for (; falta <= d; falta += paso) l.push({ x: g.X + ax + ((bx - ax) * falta) / d, y: g.Y + ay + ((by - ay) * falta) / d, nx: -(by - ay) / d, ny: (bx - ax) / d });
    falta -= d;
  }
  if (Math.hypot(l.at(-1).x - l[0].x, l.at(-1).y - l[0].y) < paso * 0.6) l.pop();
  return l;
}
// Caja de tres caras: `arriba`, `frente` y `lado` devuelven el color de cada celda
function caja(b, x0, base, { arriba, frente, lado }) {
  const izq = x0 - 1, der = x0 + ANCHO + 1, y0 = base - ALTO + 1;
  for (let k = 0; k <= GRUESO; k++) for (let x = izq + k; x < der + k; x++) b.pset(x, y0 - k, arriba(x - izq - k, k));
  for (let k = 1; k <= GRUESO; k++) for (let j = 1; j < ALTO; j++) b.pset(der - 1 + k, y0 + j - k, lado(k, j));
  for (let j = 1; j < ALTO; j++) for (let x = izq; x < der; x++) b.pset(x, y0 + j, frente(x - izq, j));
}

// ---- Topiaria: la letra recortada en seto. Las matas se agrupan en montones iluminados uno a uno, como en
// los árboles del paisaje; el borde suelta alguna hoja, pero nunca dentro de los huecos
function seto(b, g, base, cols, s) {
  const N = cols.length, t = new P.Buf(W, H), q = P.rng(s), matas = [];
  for (let j = 0; j < g.h; j += 2.7) for (let i = 0; i < g.w; i += 2.7) {
    const x = i + q() * 1.8, y = j + q() * 1.8, r = 2.3 + q() * 1.1, z = q() * 2.6; if (!g.es(Math.floor(x), Math.floor(y))) continue;
    matas.push({ x: g.X + x, y: g.Y + y, r, z: z + g.hondo(Math.floor(x), Math.floor(y)) * 0.7 });
  }
  P.foliage(t, matas, { cols: cols.map((_, i) => [i, 0, 0]), cell: 1.6, edge: 0.9, light: LUZ, ambient: 0.3, shadowDist: 2.2, seed: s, gain: 1.5 });
  canto(g, base, (x, y, cara, k) => {
    if (cara === "zocalo") { if (k === 1) P.blend(b, x, y, cols[0], 0.5); return; }
    const v = P.hash(x, y, s + 3); b.pset(x, y, cols[cara === "arriba" ? N - 1 - (v < 0.45 ? 1 : 0) - (k === 3 && v > 0.7 ? 1 : 0) : v < 0.2 ? 1 : 0]);
  });
  for (let j = -1; j <= g.h; j++) for (let i = -1; i <= g.w; i++) {
    const x = g.X + i, y = g.Y + j, c = t.get(x, y), es = g.es(i, j);
    if (!es) { // hojas sueltas en el contorno
      const toca = g.es(i + 1, j) || g.es(i, j - 1); if (!toca || g.dentro(i, j) || g.libre(i, j) || P.noise(x * 0.8, y * 0.8, s + 5) < 0.58) continue;
      b.pset(x, y, cols[g.es(i + 1, j) ? 2 : 0]); continue;
    }
    let n = opaco(c) ? P.unpack(c)[0] : 1;
    if (!g.es(i + 1, j) || !g.es(i, j + 1)) n = Math.min(n, 1); else if (!g.es(i + 2, j) || !g.es(i, j + 2)) n -= 1;
    if (!g.es(i - 1, j) || !g.es(i, j - 1)) n = Math.max(n, 2) + (P.hash(x, y, s) < 0.5 ? 1 : 0);
    b.pset(x, y, cols[P.clamp(n, 0, N - 1)]);
  }
}

// ---- Invierno: seto de abeto con nieve en lo alto y una tira de luces de Navidad, en una jardinera de madera
const LUCES = ["#ff5a4a #d8232b", "#ffd36b #f59a1b", "#7df08a #1fae54", "#8fc8ff #2f74ea", "#fffbe6 #ffd99a"].map(hex);
function invierno(b, x0, base, noche) {
  const c = (l) => (noche ? l.map((v) => nocturno(v, 1.22, 0.5)) : l);
  const abeto = c(hex("#0b2024 #14393a #20553f #2f6f4a #4a8c5c")), nieve = c(hex("#8499bd #a2b6d3 #bfd0e4 #d8e4f0 #edf3f8 #fcfdfd")), madera = c(hex("#38262a #573c38 #7a5548 #9a7159 #b8906f"));
  sombra(b, x0 + ANCHO / 2 + 9, base + 1, ANCHO / 2 + 6, 4, nieve[0], 0.5);
  // Jardinera de tablas con la nieve colgando del borde
  const cae = (i) => 1 + Math.round(P.fbm(i * 0.17, 3, 2, 21) * 4.4 - 0.6);
  caja(b, x0, base, {
    arriba: (i, k) => nieve[k === 3 ? 3 : P.hash(i, k, 4) < 0.15 ? 4 : 5],
    frente: (i, j) => { const n = cae(i); if (j <= n) return nieve[j === n ? 2 : j === n - 1 ? 4 : 5];
      const poste = i < 4 || i > ANCHO - 3, veta = P.fbm(i * 0.09, j * 0.9, 2, 31);
      if (j === n + 1) return madera[0]; if (!poste && j === 6) return madera[0]; if (i === 4 || i === ANCHO - 3) return madera[0];
      return madera[P.clamp((poste ? 3 : 2) + (veta > 0.6 ? 1 : veta < 0.4 ? -1 : 0) - (j === ALTO - 1 ? 1 : 0), 0, 4)]; },
    lado: (k, j) => (j < 3 ? nieve[1] : madera[j === 6 ? 0 : 1]),
  });
  const bombillas = [], cable = c(hex("#050f14"))[0];
  letras(x0, base).forEach((g, k) => {
    seto(b, g, base, abeto, 40 + k * 7);
    // La nieve se posa solo en lo que mira hacia arriba: tapa el canto y resbala un poco por delante
    canto(g, base, (x, y, cara, n, interior) => { if (cara === "arriba") b.pset(x, y, nieve[interior ? 2 : P.hash(x, y, 8) < 0.2 ? 4 : 5]); });
    for (let i = 0; i < g.w; i++) for (let j = 0; j < g.h; j++) if (g.es(i, j) && !g.es(i, j - 1)) {
      const n = g.tapado(i, j) ? 0 : Math.round(P.fbm((g.X + i) * 0.3, g.Y + j, 2, 14) * 4 - 0.7);
      for (let q = 0; q < n && g.es(i, j + q); q++) b.pset(g.X + i, g.Y + j + q, nieve[q === n - 1 ? 2 : 5]);
    }
    // Cable: sube y baja por el trazo, y en cada vuelta cuelga una bombilla
    const vuelta = 14, pts = recorrido(g, 0.5); let antes;
    pts.forEach((p, i) => {
      const a = Math.sin((TAU * i * 0.5) / vuelta) * 1.4, x = Math.floor(p.x + p.nx * a), y = Math.floor(p.y + p.ny * a);
      if (antes !== x * 999 + y) b.pset(x, y, cable); antes = x * 999 + y;
      if (i % 14 === 7 && bombillas.every(([u, v]) => Math.hypot(u - x, v - y) > 4.5)) bombillas.push([x, y, (bombillas.length * 2 + (k % 2)) % 5]);
    });
  });
  // Brillo primero y bombillas encima
  for (const [x, y, k] of bombillas) { const r = noche ? 4.2 : 2.6; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i - 0.5, j - 0.5); if (d < r) P.blend(b, x + i, y + j, LUCES[k][1], (noche ? 0.5 : 0.42) * (1 - d / r)); } }
  for (const [x, y, k] of bombillas) { const [luz, col] = LUCES[k]; b.pset(x, y, luz); b.pset(x + 1, y, col); b.pset(x, y + 1, col); b.pset(x + 1, y + 1, col); }
  // Nieve amontonada al pie: tapa el borde de abajo y se funde con el suelo
  for (let x = x0 - 5; x < x0 + ANCHO + 3; x++) { const n = Math.round(P.fbm(x * 0.11, 6, 2, 9) * 6 - 1.2); for (let j = -2; j < n; j++) if (j > -2 || P.hash(x >> 2, 5) < 0.7) b.pset(x, base + 1 - j, nieve[j === n - 1 ? 5 : j > 0 ? 4 : 3]); }
  // De noche, las luces tiñen la nieve de alrededor
  if (noche) for (const i of [16, 50, 84]) resplandor(b, x0 + i, base - 3, 26, [255, 196, 120], 0.55);
}

// ---- Primavera: seto de boj con ramilletes, en una jardinera encalada y con un claro de hierba segada alrededor
const RAMO = { // a = luz, b = color, c = sombra, y = centro. De mayor a menor
  cerezo: ["#fff0f3 #f7bccf #d9809f #b03a63", [[".ab.", "aaybb", "bybyc", ".bbc."], ["ab.", "byb", ".bc"], ["ab", "bc"]]],
  margarita: ["#ffffff #f3f0ea #bfc6d2 #f2b92c", [[".a.a.", "aaybb", ".yyy.", "abybc", ".b.c."], [".a.", "ayb", ".c."], ["ab", "bc"]]],
  aciano: ["#b9c2ff #7d86ea #4a4db4 #2a2560", [["a.b.", "abyb", "byyc", ".bcc"], ["a.b", "byb", ".c."], ["ab", "bc"]]],
  tulipan: ["#ff9d80 #ee5a48 #b32c38 #7a1c2c", [["a.b.c", "abbbc", "abbcc", ".bcc."], ["a.b", "abc", ".c."], ["ab", "bc"]]],
  diente: ["#fff0a0 #f8cf3c #cf8f1e #a8661a", [[".aab.", "aabbc", "abybc", ".bcc."], [".a.", "abc", ".c."], ["ab", "bc"]]],
};
const PLANTADAS = ["cerezo", "margarita", "aciano", "tulipan", "diente"];
function primavera(b, x0, base, noche) {
  const c = (l) => (noche ? l.map((v) => nocturno(v, 1.25, 0.45)) : l), HOR = 116, VX = 170, m = escala(HOR, 1.5), cx = x0 + ANCHO / 2;
  const boj = c(hex("#0b241e #154029 #205a2f #2e7236 #4a9044")), cal = c(hex("#a39a92 #d6ccbd #f3ebdc #fffaf0")), verde = c(rampa(6, { hue: 100, shift: 34, sat: 0.36, light: [0.2, 0.6] })), tierra = c(hex("#5a3d30 #7a5640 #96705a")), sakura = c(hex("#eebccb #f8d8df #fff0f0"));
  // Claro de hierba segada: la misma del paisaje, sin flores, desde detrás de las letras hasta el borde de abajo
  const hueco = (x, y) => 1 - Math.abs((x - cx) / 62) ** 4 - (y < base ? ((base - y) / 41) ** 4 : 0) + (P.fbm(x * 0.13, y * 0.2, 2, 6) - 0.5) * 0.5, q = P.rng(23);
  for (let y = base - 48; y < H; y++) for (let x = x0 - 24; x < x0 + ANCHO + 26; x++) if (hueco(x, y) > 0) {
    const d = 60 / (y - HOR), X = (x - VX) / (y - HOR), v = P.fbm(X * 3 + 9, d * 2.2, 3, 5), w = P.fbm(X * 11, d * 9, 2, 8);
    b.pset(x, y, verde[P.band(P.clamp(0.42 + v * 0.62 + (w - 0.5) * 0.24), 6, x, y, 0.3)]);
  }
  for (let i = 0; i < 260; i++) { const x = Math.round(x0 - 20 + q() * (ANCHO + 34)), y = Math.round(base - 30 + q() * 60), t = 3 + (q() * 2 | 0), l = 1 + q() * 2 * escala(HOR, 40)(y); if (hueco(x, y) > 0.1) for (let j = 0; j < l; j++) b.pset(x + (j > 1 ? 1 : 0), y - j, verde[t]); }
  for (let i = 0; i < 46; i++) { const x = Math.round(x0 - 8 + q() * (ANCHO + 20)), y = Math.round(base - 24 + q() * 54); b.pset(x, y, sakura[(q() * 3) | 0]); if (q() < 0.4) b.pset(x + 1, y, sakura[0]); } // pétalos caídos
  // El borde del claro vuelve a llenarse de flores enteras, de lejos a cerca
  const f = jardin(b, c, noche), planta = (tipo, x, y, k, tam = 1) => f.planta(tipo, x, y, m(y) * tam, P.hash(k, 3), P.hash(k, 5), 0, verde[5], k)?.pinta(), borde = [];
  for (let i = 0; i < 1900; i++) { const x = Math.round(x0 - 26 + q() * (ANCHO + 50)), y = Math.round(base - 46 + q() * 84), v = hueco(x, y); const frente = y > base + 15 + P.fbm(x * 0.07, 3, 2, 51) * 16 && q() < 0.5 && x < x0 + ANCHO; if (y < H + 6 && ((v < 0.12 && v > -0.35) || frente)) borde.push([y, x]); }
  const brota = ([y, x], i) => { // las de delante se quedan cortas para no tapar las letras ni la cola de la g
    const derecha = x > x0 + ANCHO && y > base - 14; if (derecha && i % 5) return; // junto a los perros, casi nada
    if (i % 3 || derecha) { for (let j = 0; j < m(y) * 0.12; j++) b.pset(x, y - j, verde[1 + (j > 2)]); return; }
    const tope = Math.abs(x - x0 - 45) < 16 ? base + 3 : base - 3, tam = y < base ? 1 : Math.min(1, (y - tope) / (m(y) * 0.5)); if (tam < 0.35) return;
    planta(["tulipan", "margarita", "amapola", "margarita", y < base ? "lavanda" : "aciano", "diente"][Math.floor(P.fbm(x * 0.06, y * 0.05, 2, 44) * 17) % 6], x, y, i, tam);
  };
  borde.sort((p, r) => p[0] - r[0]); const detras = borde.findIndex(([y]) => y > base + 3);
  borde.slice(0, detras).forEach(brota);
  sombra(b, cx + 6, base + 1, ANCHO / 2 + 6, 4, verde[0], 0.6);
  // Jardinera encalada con una moldura
  caja(b, x0, base, {
    arriba: (i, k) => (k === 0 ? cal[3] : tierra[P.clamp((k === 3 ? 0 : 1) + (P.hash(i, k, 3) < 0.25 ? 1 : 0), 0, 2)]),
    frente: (i, j) => cal[j === ALTO - 1 ? 0 : j === 1 ? 2 : j === 2 ? 0 : i < 1 ? 2 : P.fbm(i * 0.13, j * 0.3, 2, 12) > 0.6 ? 2 : 1],
    lado: (k, j) => cal[0].map((v) => v * (j === 2 ? 0.62 : 0.84)),
  });
  letras(x0, base).forEach((g, k) => {
    seto(b, g, base, boj, 70 + k * 9);
    const [tinta, formas] = RAMO[PLANTADAS[k]], col = c(hex(tinta));
    const flor = (f, x, y) => f.forEach((fila, j) => [...fila].forEach((v, i) => { if (v !== ".") b.pset(x - (fila.length >> 1) + i, y - (f.length >> 1) + j, col["abcy".indexOf(v)]); }));
    // Las flores van en fila por el centro del trazo, para que ellas mismas dibujen la letra: abierta, capullo, mediana, capullo
    recorrido(g, 5.4).forEach((p, i) => { const lado = [0, 0.9, 0, -0.9][i % 4]; flor(formas[[0, 2, 1, 2][(i + k) % 4]], Math.floor(p.x + p.nx * lado), Math.floor(p.y + p.ny * lado)); });
  });
  // Dos matas de flores al pie, una a cada lado, para no tapar la cola de la g
  [[1, 3, "diente"], [92, 3, "diente"], [-2, 4, "margarita"], [12, 4, "margarita"], [84, 4, "margarita"], [99, 4, "margarita"], [5, 5, "tulipan"], [88, 5, "tulipan"], [17, 6, "diente"], [95, 6, "tulipan"], [79, 6, "diente"], [0, 7, "tulipan"], [9, 7, "margarita"], [91, 8, "margarita"], [101, 7, "diente"]]
    .forEach(([dx, dy, tipo], i) => planta(tipo, x0 + dx, base + dy + 2, i + 7, 0.56));
  borde.slice(detras).forEach(brota);
}

// ---- Otoño: letras de piedra labrada sobre un zócalo de sillares, con musgo, líquenes y calabazas
const CALABAZAS = { // de sombra a luz; la rayada lleva dos colores
  naranja: "#6e2a1c #a8431d #d96a1f #f28f33 #ffb765", rojiza: "#5a1c1e #8e2a20 #bf4426 #dd6a3a #f39a66", crema: "#7a6350 #ab9172 #d6c19a #efe0bd #fff6de",
  verde: "#16281f #23412c #35603a #55824a #86a866", mostaza: "#6b4614 #a06f1a #cf9a28 #edbf48 #fbe08a", rayas: "#4d5a34 #7a8450 #b9b277 #e0d3a0 #f7efcb",
};
function calabaza(b, cx, base, w, h, tipo, c, torcido = 1) {
  const col = c(hex(CALABAZAS[tipo])), raya = c(hex("#1d3a28 #2f5a34 #4c7c42 #6d9752 #8fb26a")), rabo = c(hex("#4a3b20 #7a6a35 #a89a55")), rx = w / 2, ry = h / 2, cy = base - ry + 0.5, n = w > 10 ? 7 : w > 6 ? 5 : 3;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = (i + 0.5 - rx) / rx, v = (j + 0.5 - ry) / ry, borde = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.4)); if (Math.abs(u) > borde + 0.02) continue;
    if (w > 8 && j === 0 && Math.abs(i + 0.5 - rx) < 1.6) continue; // hundida arriba, donde nace el rabillo
    const a = (Math.asin(P.clamp(u / Math.max(borde, 0.2), -1, 1)) / Math.PI + 0.5) * n, gajo = Math.floor(a), f = a - gajo; // gajo y posición dentro de él
    let l = 0.62 - u * 0.3 - v * 0.42 - (f - 0.45) * 0.34; if (f < 0.13 || f > 0.87) l -= 0.3; if (v < -0.55 && Math.abs(u) < 0.3) l -= 0.18;
    const p = tipo === "rayas" && gajo % 2 ? raya : col; b.pset(Math.round(cx - rx + i), Math.round(cy - ry + j), p[P.clamp(Math.round(l * 4), 0, 4)]);
  }
  const rt = Math.round(cx), ry0 = base - h + (w > 8 ? 1 : 0), alto = w > 10 ? 3 : 2;
  for (let j = 0; j < alto; j++) { const d = j === alto - 1 ? torcido : 0; b.pset(rt + d, ry0 - j, rabo[j ? 2 : 1]); if (w > 6) b.pset(rt - 1 + d, ry0 - j, rabo[j ? 1 : 0]); }
}
function otono(b, x0, base, noche) {
  const c = (l) => (noche ? l.map((v) => nocturno(v, 1.1, 0.4)) : l), cx = x0 + ANCHO / 2;
  const caliza = c(hex("#4c4847 #6f6963 #958c80 #b8ad9b #d5cab4 #eee5d0")), granito = c(hex("#33343c #4b4d55 #64666c #7f8083 #a09f9c")), musgo = c(hex("#34431f #4d602a #6d7f36 #90a048")), liquen = c(hex("#c99a45 #dfd9b4"));
  const prado = c(hex("#3f4a29 #5d6a33 #7f8a41 #a3a553 #c5bd70"));
  sombra(b, cx + 7, base + 1, ANCHO / 2 + 7, 4, prado[0], 0.65);
  const verdin = (x, y, corte) => P.fbm(x * 0.16, y * 0.2, 2, 45) > corte;
  // Zócalo de sillares: juntas oscuras, canto de arriba gastado y musgo al pie
  const junta = (i, j) => j === 5 || (i + (j < 5 ? 0 : 9)) % 19 === 0;
  caja(b, x0, base, {
    arriba: (i, k) => (verdin(i, k + 40, 0.68) ? musgo[k < 2 ? 3 : 2] : granito[k === 3 ? 3 : 4]),
    frente: (i, j) => { const v = P.fbm(i * 0.22, j * 0.4, 3, 17), pie = j > 6 - P.fbm(i * 0.14, 5, 2, 27) * 5 + 3; if (junta(i, j)) return granito[0]; if (pie && P.hash(i, j, 2) < 0.8) return musgo[P.hash(i, j, 6) < 0.4 ? 1 : 0];
      return granito[P.clamp((v > 0.58 ? 3 : v < 0.4 ? 1 : 2) + (junta(i, j - 1) || junta(i - 1, j) || j === 1 ? 1 : 0), 1, 4)]; },
    lado: (k, j) => granito[j === 5 ? 0 : 1],
  });
  const grietas = { D: [[0, 17], [2, 18], [3, 21], [5, 22]], o: [[12, 2], [11, 4], [13, 6]], g: [[12, 12], [14, 15], [13, 18]], O: [[17, 10], [15, 12], [16, 15], [14, 17]], S: [[4, 19], [5, 15], [8, 13]] };
  letras(x0, base).forEach((g, k) => {
    canto(g, base, (x, y, cara, n, interior) => {
      if (cara === "zocalo") { if (n < 3) P.blend(b, x, y, granito[0], n === 1 ? 0.75 : 0.4); return; }
      const v = P.fbm(x * 0.3, y * 0.3, 2, 60 + k); b.pset(x, y, cara === "lado" ? caliza[v > 0.56 ? 1 : 0] : !interior && verdin(x, y, 0.55) ? musgo[n < 3 ? 2 : 1] : caliza[v > 0.45 ? 5 : 4]);
    });
    // Frente labrado: canto biselado y golpes de cincel suaves
    const alt = (i, j) => Math.min(2, g.hondo(i, j)) * 0.4 + P.fbm((g.X + i) * 0.32, (g.Y + j) * 0.32, 3, 80 + k) * 2.2;
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.es(i, j)) {
      const l = 0.6 + (alt(i + 1, j) - alt(i - 1, j)) * 0.14 + (alt(i, j + 1) - alt(i, j - 1)) * 0.15 - (j / g.h - 0.5) * 0.12; let n = P.band(P.clamp(l), 6, g.X + i, g.Y + j, 0.15);
      if (!g.es(i, j - 1) || !g.es(i - 1, j)) n = 5; else if (!g.es(i, j + 1) || !g.es(i + 1, j)) n = 1; else n = P.clamp(n, 2, 4);
      b.pset(g.X + i, g.Y + j, caliza[n]);
    }
    const gr = grietas[g.l];
    for (let i = 1; i < gr.length; i++) { const [ax, ay] = gr[i - 1], [ex, ey] = gr[i], n = Math.max(Math.abs(ex - ax), Math.abs(ey - ay)); for (let q = 0; q <= n; q++) { const x = Math.round(ax + ((ex - ax) * q) / n), y = Math.round(ay + ((ey - ay) * q) / n); if (g.es(x, y)) { b.pset(g.X + x, g.Y + y, caliza[q % 4 === 3 ? 1 : 0]); if (q % 2 && g.es(x + 1, y) && g.es(x + 2, y)) b.pset(g.X + x + 1, g.Y + y, caliza[5]); } } }
    // Musgo que baja desde lo alto y líquenes en redondeles
    for (let i = 0; i < g.w; i++) for (let j = 0; j < g.h; j++) if (g.es(i, j) && !g.es(i, j - 1) && !g.tapado(i, j) && verdin(g.X + i, g.Y + j, 0.52)) { const n = 1 + Math.round(P.hash(g.X + i, 7) * 2); for (let q = 0; q < n && g.es(i, j + q); q++) b.pset(g.X + i, g.Y + j + q, musgo[q === n - 1 ? 1 : 2]); }
    const r = P.rng(500 + k * 3); for (let q = 0; q < 3; q++) { const i = Math.floor(r() * g.w), j = Math.floor(4 + r() * (g.h - 8)); [[0, 0], [1, 0], [0, 1]].forEach(([u, v], z) => { if (g.hondo(i + u, j + v) > 1) b.pset(g.X + i + u, g.Y + j + v, liquen[q % 2 && z ? 0 : 1]); }); }
  });
  // Calabazas: dos montones al pie, con sitio para la cola de la g, y dos pequeñas sobre el zócalo
  const pon = (dx, dy, w, h, tipo, t) => { sombra(b, x0 + dx + 1.5, base + dy, w / 2 + 1.5, 1.6, prado[0], 0.6); calabaza(b, x0 + dx, base + dy, w, h, tipo, c, t); };
  pon(18, 0, 10, 8, "verde", -1); pon(5, 1, 15, 11, "naranja", 1); pon(26, 3, 8, 6, "mostaza", 1); pon(15, 4, 11, 8, "crema", 1); pon(4, 6, 8, 6, "rojiza", -1);
  pon(77, 1, 10, 7, "crema", -1); pon(94, 1, 15, 11, "rojiza", -1); pon(84, 4, 12, 9, "rayas", 1); pon(97, 6, 9, 7, "naranja", 1); pon(75, 6, 7, 5, "verde", 1);
  calabaza(b, x0 + 19, base - ALTO + 1, 6, 5, "naranja", c, 1); calabaza(b, x0 + 79, base - ALTO + 1, 5, 4, "mostaza", c, -1);
  const hojas = ["#dd8c44 #96492a", "#e48a62 #b04439", "#eccb74 #bf8d36"].map((l) => c(hex(l))), q = P.rng(91);
  for (let i = 0; i < 26; i++) { const x = Math.round(x0 - 4 + q() * (ANCHO + 9)), y = Math.round(base + 2 + q() * 7), p = hojas[(q() * 3) | 0]; b.pset(x, y, p[0]); b.pset(x + 1, y, p[1]); if (q() < 0.4) b.pset(x, y + 1, p[1]); }
}
module.exports = { invierno, primavera, otono, letras, ANCHO };
