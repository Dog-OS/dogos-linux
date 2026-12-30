// Logo de arranque de DogOS Linux: dibuja las piezas que coloca Plymouth, y con ellas mismas
// monta la pantalla, la hoja de fotogramas y la animación de muestra.
// Uso: node logo.js        (escribe junto a este archivo: piezas/, montaje.json, pantalla.png, hoja.png y animacion.gif)
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const P = require("../../theme/nucleo/pixel.js");
const PIEZAS = path.join(__dirname, "piezas");

// ---- Medidas y colores
const PX = 6;                 // píxeles reales por celda: la pantalla es una cuadrícula de 320x180
const PX_FIRMA = 2;           // la firma, a un tercio justo de celda
const ANCHO = 320, ALTO = 180, EJE = ANCHO / 2; // en celdas
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const C = {
  fondo: hex("#141a26"), filo: hex("#232c3d") /* superficie: el contorno de la huella */, apagado: hex("#8b97ad"), texto: hex("#f1ede4"), acento: hex("#1793d1") /* el azul de Arch */,
  luz: hex("#74cef0"), sombra: hex("#1a5c9c"), // sacados del acento
  carril: hex("#313d53"), // la parte de la barra que falta por llenar
};
const VECINAS = [[1, 0], [-1, 0], [0, 1], [0, -1]], OCHO = [...VECINAS, [1, 1], [-1, -1], [1, -1], [-1, 1]];
const buf = (w, h) => new P.Buf(w, h);

// ---- Letras: las celdas exactas de Jersey 10 (mayúsculas de 10 celdas, trazo de 2)
const LETRAS = {
  D: ["######", "#######", "##..###", "##...##", "##...##", "##...##", "##...##", "##..###", "#######", "######"],
  O: [".#####", "#######", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "#######", ".#####"], // ojo abierto: la de la fuente parece un cero
  S: [".#####", "#######", "##...##", "##", "######", ".######", ".....##", "##...##", "#######", ".#####"],
  L: ["##", "##", "##", "##", "##", "##", "##", "##", "#####", "#####"],
  F: ["######", "######", "##", "##", "#####", "#####", "##", "##", "##", "##"],
  P: ["######", "#######", "##...##", "##...##", "##...##", "#######", "######", "##", "##", "##"],
  a: ["", "", ".#####", "#######", ".....##", ".######", "#######", "##...##", "#######", ".###.##"],
  e: ["", "", ".#####", "#######", "##...##", "#######", "#######", "##", "#######", ".#####"],
  g: ["", "", ".######", "#######", "##...##", "##...##", "##...##", "##...##", "#######", ".###.##", ".....##", "#######", ".#####"],
  i: ["##", "##", "", "##", "##", "##", "##", "##", "##", "##"],
  l: ["##", "##", "##", "##", "##", "##", "##", "##", "##", "##"],
  m: ["", "", "##.##..##", "##########", "##..##..##", "##..##..##", "##..##..##", "##..##..##", "##..##..##", "##..##..##"],
  n: ["", "", "##.###", "#######", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##"],
  o: ["", "", ".#####", "#######", "##...##", "##...##", "##...##", "##...##", "#######", ".#####"],
  r: ["", "", "##.##", "######", "###.#", "##", "##", "##", "##", "##"],
  u: ["", "", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "#######", ".###.##"],
  x: ["", "", "##...##", "###.###", ".#####", "..###", ".#####", "###.###", "##...##", "##...##"],
};
const ESPACIO = 4; // el de la fuente
function rotulo(frase, color) {
  const ancho = (l) => Math.max(...LETRAS[l].map((f) => f.length));
  const w = [...frase].reduce((s, l) => s + (l === " " ? ESPACIO : ancho(l) + 1), -1);
  const b = buf(w, Math.max(...[...frase].map((l) => (LETRAS[l] || []).length)));
  let x = 0;
  for (const l of frase) {
    if (l === " ") { x += ESPACIO; continue; }
    LETRAS[l].forEach((f, j) => [...f].forEach((c, i) => c === "#" && b.pset(x + i, j, color)));
    x += ancho(l) + 1;
  }
  return b;
}

// ---- Huella. En reposo ocupa 62x57 celdas, simétrica en la silueta y con la luz arriba a la izquierda.
// Cada parte es una fórmula de `e`, lo estirada que está: 0 en reposo y 1 con la palma abierta. Se calcula con decimales
// y solo al final se pasa a la rejilla, así los bordes avanzan celda a celda en vez de saltar todos a la vez.
const HW = 90, HH = 76, OX = HW / 2, OY = 12; // lienzo con sitio para estirarse; (OX, OY) es el centro de la fila de arriba en reposo
const MUNECA = [0, 44];                       // de aquí salen los dedos: el abanico se abre girando alrededor
// Por parejas, los dedos de dentro y los de fuera. abre: grados que gira hacia fuera; aleja: celdas que se separa; estira: cuánto crece a lo largo.
// Crece casi tanto como se separa: la base se queda junto a la almohadilla y es la punta la que llega lejos. Si no, los dedos flotan
const GESTOS = {
  suave: { abre: [3, 6], aleja: [1.3, 1.8], estira: [0.14, 0.12], ancho: 0.06, chato: 0.03 },
  medio: { abre: [4, 10], aleja: [2.2, 3], estira: [0.26, 0.22], ancho: 0.1, chato: 0.05 },
  amplio: { abre: [7, 15], aleja: [3.2, 4.4], estira: [0.38, 0.32], ancho: 0.14, chato: 0.07 },
};
const GESTO = GESTOS[process.env.GESTO || "medio"];
const DEDOS = [[-23.8, 21.6, 6.9, 8.6, -22], [-8.9, 9.6, 7.1, 9.4, -7], [8.9, 9.6, 7.1, 9.4, 7], [23.8, 21.6, 6.9, 8.6, 22]]; // centro, radios y giro en reposo
function dedo([cx, cy, rx, ry, grados], e) {
  const lado = Math.sign(cx), fuera = Math.abs(cx) > 15 ? 1 : 0, gira = lado * GESTO.abre[fuera] * e;
  const rumbo = Math.atan2(cx - MUNECA[0], MUNECA[1] - cy) + (gira * Math.PI) / 180, largo = Math.hypot(cx - MUNECA[0], cy - MUNECA[1]) + GESTO.aleja[fuera] * e;
  const x0 = MUNECA[0] + Math.sin(rumbo) * largo, y0 = MUNECA[1] - Math.cos(rumbo) * largo;
  const a = ((grados + gira * 1.4) * Math.PI) / 180, k = 1 + GESTO.estira[fuera] * e, [mx, my] = [rx / Math.sqrt(1 + (k - 1) * 0.6), ry * k]; // al alargarse adelgaza un poco
  return (x, y) => Math.hypot(((x - x0) * Math.cos(a) + (y - y0) * Math.sin(a)) / mx, (-(x - x0) * Math.sin(a) + (y - y0) * Math.cos(a)) / my) <= 1;
}
// Almohadilla a mano: media anchura de cada fila, con escalones que se alargan parejos; las tres últimas dejan los dos lóbulos
const MEDIA = [4, 7, 8, 9, 10, 11, 12, 12, 13, 14, 14, 15, 15, 16, 16, 17, 17, 17, 18, 18, 18, 18, 18, 17, 17, 16, 14, 12];
const ENTRE = MEDIA.map((_, f) => ({ 25: 3, 26: 6, 27: 8 })[f] || 0), ALMOHADILLA_Y = 28, ALMOHADILLA_H = MEDIA.length;
function fila(tabla, f, e) { // el valor de la tabla a la altura f, con decimales; en reposo, los escalones tal cual se dibujaron
  if (!e) return tabla[Math.round(f)];
  const i = Math.floor(f), j = Math.min(i + 1, tabla.length - 1);
  return P.lerp(tabla[i], tabla[j], f - i);
}
function almohadilla(e) { // al apoyar la palma se aplana por arriba y se ensancha, más cuanto más abajo
  const alto = ALMOHADILLA_H * (1 - GESTO.chato * e), fondo = ALMOHADILLA_Y + ALMOHADILLA_H;
  return (x, y) => {
    const t = (y - (fondo - alto)) / alto;
    if (t < 0 || t >= 1) return false;
    const f = Math.max(0, t * ALMOHADILLA_H - 0.5), k = 1 + GESTO.ancho * e * (0.4 + 0.6 * t);
    return Math.abs(x) < fila(MEDIA, f, e) * k && Math.abs(x) >= fila(ENTRE, f, e) * k;
  };
}
const PARTES = [...DEDOS.map((d) => (e) => dedo(d, e)), almohadilla];
// Volumen de cojín: la forma se hincha (ecuación de Poisson, a 4 muestras por celda) y se ilumina su pendiente
function luces(dentro, alto, [cx0, cy0, w0, h0]) { // caja: las celdas que ocupa la parte, con una de margen
  const S = 4, w = w0 * S, h = h0 * S, m = new Uint8Array(w * h), z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = dentro((x + 0.5) / S + cx0 - OX, (y + 0.5) / S + cy0 - OY) ? 1 : 0;
  for (let n = 0; n < 900; n++)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (m[i]) z[i] += 1.85 * ((z[i - 1] + z[i + 1] + z[i - w] + z[i + w] + 1) / 4 - z[i]);
    }
  for (let i = 0; i < z.length; i++) z[i] = Math.sqrt(Math.max(0, z[i])) * alto;
  const [lx, ly, lz] = [-0.5, -0.68, 0.62], largo = Math.hypot(lx, ly, lz), v = new Array(w0 * h0).fill(null);
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
    let suma = 0, n = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const q = (y * S + j) * w + x * S + i;
      if (![q, q - 2, q + 2, q - 2 * w, q + 2 * w].every((k) => m[k])) continue;
      const nx = (z[q - 2] - z[q + 2]) / 4, ny = (z[q - 2 * w] - z[q + 2 * w]) / 4;
      suma += (nx * lx + ny * ly + lz) / Math.hypot(nx, ny, 1) / largo;
      n++;
    }
    if (n) v[y * w0 + x] = suma / n;
  }
  // Media con las vecinas: las tres zonas de luz salen de una pieza, sin celdas sueltas
  const media = (v) => v.map((q, i) => {
    if (q === null) return null;
    const c = [q, q, ...OCHO.map(([a, b]) => v[i + b * w0 + a])].filter((n) => n != null);
    return c.reduce((a, b) => a + b, 0) / c.length;
  });
  return media(media(v));
}
// Una parte en una postura: su dibujo en el lienzo de 90x76, con el contorno de una celda
function dibuja(k, e) {
  const dentro = PARTES[k](e), m0 = new Uint8Array(HW * HH);
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) m0[y * HW + x] = dentro(x + 0.5 - OX, y + 0.5 - OY) ? 1 : 0;
  const m = P.smoothMask(m0, HW, HH), en = (x, y) => x >= 0 && y >= 0 && x < HW && y < HH && m[y * HW + x] === 1;
  let x0 = HW, y0 = HH, x1 = 0, y1 = 0;
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) if (en(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const caja = [x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5], v = luces(dentro, k === 4 ? 1 : 1.25, caja), luz = (x, y) => v[(y - caja[1]) * caja[2] + x - caja[0]];
  const b = buf(HW, HH);
  for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
    if (!en(x, y)) { if (VECINAS.some(([i, j]) => en(x + i, y + j))) b.pset(x, y, C.filo); continue; }
    let q = luz(x, y);
    if (q == null) { // celda del borde: la luz de sus vecinas
      const c = OCHO.map(([i, j]) => (en(x + i, y + j) ? luz(x + i, y + j) : null)).filter((n) => n != null);
      q = c.reduce((a, b) => a + b, 0) / c.length;
    }
    b.pset(x, y, q < 0.36 ? C.sombra : q < 0.88 ? C.acento : C.luz);
  }
  return b;
}

// ---- Barra: un carril liso, tan ancho como el nombre, que se llena seguido de celda en celda
const BW = 76, BH = 4;
function tira(largo, filas) { // filas: el color de cada una, de arriba abajo; sin las cuatro celdas de las esquinas
  const b = buf(BW, BH);
  for (let y = 0; y < BH; y++) {
    const m = largo > 2 && (y === 0 || y === BH - 1) ? 1 : 0;
    if (largo > 2 || (y > 0 && y < BH - 1)) b.rect(m, y, largo - m, y + 1, filas[y]);
  }
  return b;
}

// ---- Movimiento: la palma se abre, aguanta un momento, se relaja más despacio y descansa
const REFRESCO = 20, BUCLE = 3500;                             // milisegundos
const ABRE = [300, 1200], RELAJA = [1480, 2560];                // el resto del bucle está quieta: abierta entre las dos, en reposo después
const RETRASO = [120, 50, 80, 150, 0], POSTURAS = 28;            // empuja la almohadilla y los dedos la siguen, cada uno a su aire
const suave = (u) => 0.5 - 0.5 * Math.cos(Math.PI * P.clamp(u)); // arranca y frena despacio, sin rebote
function postura(ms, k) { // de 0 a 1
  const t = ms - RETRASO[k];
  return suave((t - ABRE[0]) / (ABRE[1] - ABRE[0])) - suave((t - RELAJA[0]) / (RELAJA[1] - RELAJA[0]));
}
// Las manchas de luz o de sombra de menos de cuatro celdas toman el color que las rodea
function sinMotas(b) {
  const tonos = [C.luz, C.acento, C.sombra].map((c) => P.rgb(...c)), visto = new Uint8Array(b.px.length);
  for (let i = 0; i < b.px.length; i++) {
    if (visto[i] || !tonos.includes(b.px[i])) continue;
    const mancha = [i], cerca = []; visto[i] = 1;
    for (let q = 0; q < mancha.length; q++) for (const [u, v] of VECINAS) {
      const j = mancha[q] + v * b.w + u;
      if (b.px[j] === b.px[i]) { if (!visto[j]) { visto[j] = 1; mancha.push(j); } } else if (tonos.includes(b.px[j])) cerca.push(b.px[j]);
    }
    if (mancha.length < 4 && cerca.length) { const c = tonos.map((t) => cerca.filter((q) => q === t).length); mancha.forEach((j) => (b.px[j] = tonos[c.indexOf(Math.max(...c))])); }
  }
}
// Los extremos redondos tienen al menos tres celdas: si por un lado asoman una o dos, son una punta y pasan a ser contorno.
// El contorno que ya no toca la forma desaparece
function sinPuntas(b) {
  const filo = P.rgb(...C.filo), forma = (x, y) => { const c = b.get(x, y); return c >>> 24 > 0 && c !== filo; }, vecinas = (x, y) => VECINAS.filter(([i, j]) => forma(x + i, y + j)).length;
  const celdas = []; for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) if (forma(x, y)) celdas.push([x, y]);
  for (const eje of [0, 1]) for (const extremo of [Math.min, Math.max]) {
    const borde = celdas.reduce((m, c) => extremo(m, c[eje]), celdas[0][eje]), punta = celdas.filter((c) => c[eje] === borde);
    if (punta.length < 3) punta.forEach(([x, y]) => b.pset(x, y, filo));
  }
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) if (b.get(x, y) === filo && !vecinas(x, y)) b.pset(x, y, 0);
}
function posturas(k) { // los dibujos de una parte, de reposo a abierta
  const d = Array.from({ length: POSTURAS + 1 }, (_, n) => dibuja(k, n / POSTURAS));
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (let i = 0; i < HW * HH; i++) for (let n = 1; n < POSTURAS; n++) if (d[n - 1].px[i] === d[n + 1].px[i]) d[n].px[i] = d[n - 1].px[i]; // sin celdas que parpadeen una sola postura
    d.forEach((b) => { sinPuntas(b); sinMotas(b); });
  }
  return d;
}
// La barra persigue al progreso: cada refresco recorre una décima parte de lo que le falta, y como mucho una celda y media
const PERSIGUE = 0.1, TOPE = 1.5, LLENA_DESDE = 0.97;
const RELLENO = [C.luz, C.acento, C.acento, C.sombra];
const avanza = (v, progreso) => v + P.clamp(((progreso >= LLENA_DESDE ? 1 : progreso) * BW - v) * PERSIGUE, 0, TOPE);

// ---- Colocación, en celdas: todo centrado en el mismo eje
const HUELLA = [EJE - OX, 37 - OY], TITULO_Y = 105, BARRA = [EJE - BW / 2, 129], FIRMA_Y = 165;

// PNG de 32 bits normal, pero cada fila igual a la de arriba se guarda como «igual que la de arriba»: ampliado a 6, pesa menos de la mitad
function png(b) {
  const w = b.w * 4, rgba = Buffer.from(b.rgba().buffer), filas = Buffer.alloc((w + 1) * b.h), cabeza = Buffer.alloc(13);
  for (let y = 0; y < b.h; y++) {
    const f = rgba.subarray(y * w, (y + 1) * w);
    if (y && f.equals(rgba.subarray((y - 1) * w, y * w))) filas[y * (w + 1)] = 2; // filtro «arriba»: todo ceros
    else f.copy(filas, y * (w + 1) + 1);
  }
  cabeza.writeUInt32BE(b.w, 0); cabeza.writeUInt32BE(b.h, 4); cabeza[8] = 8; cabeza[9] = 6;
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]), t = Buffer.alloc(cuerpo.length + 8);
    t.writeUInt32BE(datos.length, 0); cuerpo.copy(t, 4); t.writeUInt32BE(P.crc(cuerpo), cuerpo.length + 4);
    return t;
  };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cabeza), trozo("IDAT", zlib.deflateSync(filas, { level: 9 })), trozo("IEND", Buffer.alloc(0))]);
}

function piezas() {
  fs.rmSync(PIEZAS, { recursive: true, force: true });
  fs.mkdirSync(PIEZAS, { recursive: true });
  const guarda = (nombre, b, px = PX) => {
    const g = b.scaled(px);
    fs.writeFileSync(path.join(PIEZAS, nombre), png(g));
    return { pieza: nombre, ancho: g.w, alto: g.h };
  };
  const en = (x, y, p) => ({ pieza: p.pieza, x: Math.round(x * PX), y: Math.round(y * PX), ancho: p.ancho, alto: p.alto });
  const dos = (n) => String(n).padStart(2, "0");
  const titulo = rotulo("DogOS Linux", C.texto), firma = rotulo("Freire Palomino", C.apagado);
  const fijas = [
    en(EJE - titulo.w / 2, TITULO_Y, guarda("texto-dogos-linux.png", titulo)),
    en(...BARRA, guarda("barra-carril.png", tira(BW, Array(BH).fill(C.carril)))),
    en(EJE - (firma.w * PX_FIRMA) / PX / 2, FIRMA_Y, guarda("texto-freire-palomino.png", firma, PX_FIRMA)),
  ];
  const partes = PARTES.map((_, k) => {
    const nombre = k < 4 ? `dedo-${k + 1}` : "almohadilla", dibujos = [], indice = []; // indice: qué dibujo toca en cada postura
    for (const b of posturas(k)) {
      const igual = dibujos.findIndex((o) => o.px.every((c, i) => c === b.px[i]));
      indice.push(igual < 0 ? dibujos.push(b) - 1 : igual);
    }
    // Todas las posturas comparten caja: al cambiar de imagen no hay que mover nada
    const cajas = dibujos.map((b) => P.bounds(b)), x0 = Math.min(...cajas.map((c) => c.x)), y0 = Math.min(...cajas.map((c) => c.y));
    const x1 = Math.max(...cajas.map((c) => c.x + c.w)), y1 = Math.max(...cajas.map((c) => c.y + c.h));
    const hechas = dibujos.map((b, n) => guarda(`${nombre}-${dos(n)}.png`, P.crop(b, x0, y0, x1 - x0, y1 - y0)));
    const estados = [];
    for (let ms = 0; ms < BUCLE; ms += REFRESCO) {
      const { pieza } = hechas[indice[Math.round(postura(ms, k) * POSTURAS)]], ultimo = estados[estados.length - 1];
      if (ultimo && ultimo.pieza === pieza) ultimo.ms += REFRESCO;
      else estados.push({ pieza, ms: REFRESCO });
    }
    const { pieza, ...sitio } = en(HUELLA[0] + x0, HUELLA[1] + y0, hechas[0]);
    return { parte: nombre, ...sitio, reposo: pieza, estados };
  });
  for (let n = 1; n <= BW; n++) guarda(`barra-${dos(n)}.png`, tira(n, RELLENO));
  return {
    pantalla: { ancho: ANCHO * PX, alto: ALTO * PX, fondo: "#141a26", pixeles_por_celda: PX, pixeles_por_celda_firma: PX_FIRMA },
    orden: ["fondo", "fijas", "huella", "barra"],
    fijas,
    huella: {
      nota: "Las cinco partes llevan el mismo reloj y nunca cambian de sitio: solo de imagen. En 0 ms están todas en reposo, que es la imagen fija de entrada, y el bucle acaba también en reposo.",
      bucle_ms: BUCLE, refresco_ms: REFRESCO, partes,
    },
    barra: {
      nota: "Una sola imagen encima del carril: con v celdas llenas (v empieza en 0) se pone la pieza número redondeo(v); con 0, ninguna. En cada refresco: meta = celdas x progreso (celdas enteras si progreso >= llena_desde); v += min(tope, (meta - v) x persigue), y nunca menos de 0: así no retrocede.",
      celdas: BW, x: BARRA[0] * PX, y: BARRA[1] * PX, ancho: BW * PX, alto: BH * PX, piezas: "barra-NN.png, de 01 a " + BW,
      refresco_ms: REFRESCO, persigue: PERSIGUE, tope: TOPE, llena_desde: LLENA_DESDE,
    },
  };
}

// ---- Muestras: se montan leyendo montaje.json y los PNG, igual que hará Plymouth
const cache = {};
const pieza = (n) => (cache[n] = cache[n] || P.load(path.join(PIEZAS, n)));
function pantalla(m, ms, llenas) { // llenas: celdas de la barra
  const b = buf(m.pantalla.ancho, m.pantalla.alto);
  b.clear(C.fondo);
  for (const f of m.fijas) b.sprite(pieza(f.pieza), f.x, f.y);
  for (const p of m.huella.partes) {
    let t = ms % m.huella.bucle_ms, i = 0;
    while (t >= p.estados[i].ms) t -= p.estados[i++].ms;
    b.sprite(pieza(p.estados[i].pieza), p.x, p.y);
  }
  if (Math.round(llenas)) b.sprite(pieza(`barra-${String(Math.round(llenas)).padStart(2, "0")}.png`), m.barra.x, m.barra.y);
  return b;
}
const mitad = (b) => { // un píxel de cada dos: todo mide múltiplos de 2, así que no se pierde nada
  const o = buf(b.w / 2, b.h / 2);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.px[y * o.w + x] = b.px[y * 2 * b.w + x * 2];
  return o;
};
// Un arranque verosímil, con parones y tirones: [milisegundos, progreso]
const ARRANQUE = [[300, 0], [900, 0.2], [1700, 0.24], [1800, 0.42], [3000, 0.5], [3500, 0.68], [4600, 0.74], [5300, 0.94], [6000, 1]];
function progreso(ms) {
  const i = ARRANQUE.findIndex(([t]) => ms < t);
  if (i === 0) return 0;
  if (i < 0) return 1;
  const [a, p] = ARRANQUE[i - 1], [b, q] = ARRANQUE[i];
  return P.lerp(p, q, (ms - a) / (b - a));
}
function animacion(m, total) {
  const cuadros = [], tiempos = [];
  let v = 0;
  for (let ms = 0; ms < total; ms += REFRESCO) {
    v = avanza(v, progreso(ms));
    const b = mitad(pantalla(m, ms, v)), previo = cuadros[cuadros.length - 1];
    if (previo && b.px.every((c, i) => c === previo.px[i])) tiempos[tiempos.length - 1] += REFRESCO;
    else { cuadros.push(b); tiempos.push(REFRESCO); }
  }
  return P.gif(cuadros, { delay: tiempos });
}
function hoja(m) {
  const recorte = (b, x0, y0, x1, y1) => P.crop(b, x0, y0, x1 - x0, y1 - y0);
  const zona = [EJE - 40, HUELLA[1] + 4, EJE + 40, HUELLA[1] + OY + 60].map((v) => v * PX);
  const huellas = Array.from({ length: 24 }, (_, i) => { const ms = Math.round((i * BUCLE) / 24 / REFRESCO) * REFRESCO; return { buf: mitad(recorte(pantalla(m, ms, 0), ...zona)), label: `${i + 1} - ${ms} MS` }; });
  const zonaBarra = [BARRA[0] - 2, BARRA[1] - 2, BARRA[0] + BW + 2, BARRA[1] + BH + 2].map((v) => v * PX);
  const barras = [0, 0.02, 0.25, 0.6, 0.9, 1].map((p) => ({ buf: recorte(pantalla(m, 0, p * BW), ...zonaBarra), label: `BARRA ${Math.round(p * 100)}` }));
  const a = P.sheet(huellas, { cols: 6 }), b = P.sheet(barras, { cols: 2 }), o = buf(Math.max(a.w, b.w), a.h + b.h);
  o.clear(a.px[0]);
  o.sprite(a, 0, 0);
  o.sprite(b, 0, a.h);
  return o;
}

if (require.main === module) {
  fs.writeFileSync(path.join(__dirname, "montaje.json"), JSON.stringify(piezas(), null, 1).replace(/\{\s+"pieza": ("[^"]+"),\s+"ms": (\d+)\s+\}/g, '{ "pieza": $1, "ms": $2 }') + "\n");
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, "montaje.json"), "utf8"));
  P.save(pantalla(m, 0, 0.55 * BW), path.join(__dirname, "pantalla.png"));
  P.save(hoja(m), path.join(__dirname, "hoja.png"));
  fs.writeFileSync(path.join(__dirname, "animacion.gif"), animacion(m, 2 * BUCLE));
}
module.exports = { P, C, PARTES, posturas, piezas, pantalla, postura, avanza, BUCLE, REFRESCO, POSTURAS, PIEZAS, HW, HH };
