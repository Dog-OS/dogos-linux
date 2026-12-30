// Invierno: montañas nevadas. Cada perro tiene su caseta: los dos salen a la puerta, despiertos y contentos.
const { P, W, H, LUZ, hex, nocturno, momento, luz, luna, cieloEstrellado, cielos, cordillera, loma, monte, terreno, astro, pinoNevado, mov, copia, sombra, resplandor } = require("./comun");
const o = require("./objetos");

// `cumbre`: el color con que el sol bajo enciende la nieve de las montañas; el valle queda en sombra azul
const HORA = {
  amanecer: { cielo: "#f8ddd4 #ecd0da #d3c8e0 #b2bfdf #90aed8 #769ccc", sol: [255, 246, 232], halo: [255, 228, 218], cumbre: [255, 205, 198], tono: { claro: [0.93, 0.93, 0.98], oscuro: [0.84, 0.9, 1.04], velo: [190, 206, 236], k: 0.12 } },
  dia: { cielo: "#e9e4de #d3dfe6 #b9d0e1 #9ebfd9 #86adce #749dc3", sol: [255, 249, 228], halo: [255, 246, 222] },
  atardecer: { cielo: "#efb6aa #d99eb0 #b38cb8 #897db4 #646ca4 #4a588e", sol: [255, 230, 204], halo: [255, 184, 172], cumbre: [240, 168, 160], tono: { claro: [0.7, 0.71, 0.86], oscuro: [0.56, 0.58, 0.78], velo: [84, 92, 150], k: 0.08 } },
  noche: { cielo: "#4c668c #3a5279 #2b4066 #1f3054 #172443 #111a34" },
};

function invierno(m, { toby, charlotte, despejado } = {}, fase = "llena") {
  m = momento(m); const n = m === "noche", enc = n || m === "atardecer", hora = HORA[m], tono = luz(m, hora.tono); // enc: luces encendidas
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.28, 0.62)) : l.map((v) => tono(v)));
  const cielo = hex(hora.cielo);
  cielos(b, cielo, 128);
  if (n) cieloEstrellado(b, 5, 150, 100, fase);
  if (!n) astro(b, ...(despejado ? [212, 40] : [92, 46]), 10, hora.sol, hora.halo);
  else if (fase) luna(b, ...(despejado ? [212, 40] : [266, 42]), 10, fase, (y) => P.ramp(cielo, 1 - y / 128), [238, 243, 250], [120, 150, 196]);
  const aire = cielo[1], nieve = c(hex("#8499bd #a2b6d3 #bfd0e4 #d8e4f0 #edf3f8 #fcfdfd")), roca = c(hex("#4e6080 #62769a #7a8fb0 #93a7c3"));
  const leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  const cima = hora.cumbre ? nieve.map((v, i) => P.mix(v, hora.cumbre, [0, 0.1, 0.35, 0.6, 0.78, 0.9][i])) : nieve;
  monte(b, cordillera(136, 84, 104, 47), 170, leja(roca, 0.34), { nieve: leja(cima, hora.cumbre ? 0.12 : 0.24), cota: 92, s: 3 });
  monte(b, cordillera(146, 40, 74, 12), 175, leja(roca, 0.12), { nieve: leja(nieve, 0.1), cota: 80, s: 9 });
  const pino = c(hex("#1b3145 #274457 #365868 #4a6d7b")), corteza = c(hex("#2d2a33 #4a4147 #6a5b58"));
  const campo = [loma(150, 5, 90, 4), loma(163, 6, 120, 6), loma(181, 6, 140, 8), loma(201, 5, 110, 11)];
  const r = P.rng(8);
  [[0, 16, 26, 7, 0.42], [1, 26, 42, 12, 0.2]].forEach(([i, a, z, paso, haze]) => {
    terreno(b, campo[i], leja(nieve, haze * 0.7), { s: 20 + i, relieve: 3 });
    for (let x = -6; x < W + 6; x += paso * (0.6 + r() * 0.8)) {
      if (i && x > 168 && x < 330) continue;
      const h = a + r() * (z - a);
      pinoNevado(b, { x: Math.round(x), base: Math.round(campo[i](x)) + 2, h, rx: h * 0.3, cols: pino, bark: corteza, haze, hazeCol: aire, seed: Math.round(x * 7 + 900), light: LUZ, bare: 2, gain: 1.25 }, [nieve[2], nieve[4]]);
    }
  });
  terreno(b, campo[2], nieve, { s: 31, sx: 0.012, sy: 0.05, relieve: 4 });
  terreno(b, campo[3], nieve, { s: 37, sx: 0.01, sy: 0.045, relieve: 4, gain: 1.18 });
  const fondo = copia(b);
  const casas = []; // dentro de las casetas no nieva, y en cada puerta hay un hocico que echa vaho
  const techo = (x, y) => casas.some((q) => y < q.y && q.puerta(Math.round(x), Math.round(y)));
  const t1 = (v) => (n ? nocturno(v, 1.22, 0.5) : tono(v, 0.55)), hy = 203;
  const casa = (de, pose, hx, dx, dy, morro) => {
    if (mov.ojos) [dx, dy] = de === "toby" ? [6, -14] : [6, -10]; // en la pantalla de bloqueo, recostados con la cabeza en el suelo
    sombra(b, hx + 46, hy - 1, 38, 5, nieve[0], 0.6);
    const { puerta } = o.caseta(b, hx, hy, t1, { luz: enc, de }), dentro = (x, y) => P.clamp(0.62 + (y - (hy - 18)) / 26, 0.6, 1);
    o.apoyo(b, pose, hx + dx, hy + dy, nieve[0], 0.9, hy);
    const perro = (tono) => o.perro(b, pose, hx + dx, hy + dy, tono, { ver: puerta, luz: dentro }); perro(t1);
    casas.push({ perro, y: hy, puerta, x: hx, medio: hx + morro[0], morro: [hx + morro[0], hy + morro[1]], ...(de === "toby" ? { ciclos: 7, fase: 0 } : { ciclos: 6, fase: 0.4 }) });
  };
  if (charlotte) casa("charlotte", "charlotte/contenta", toby ? 126 : 212, 9, -21, [24, -4]);
  if (toby) casa("toby", "toby/contento2", 214, 10, -18, [22, -6]);
  if (casas.length) {
    const huella = (x, y, cerca) => (cerca ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]]).forEach(([a, d]) => P.blend(b, x + a, y + d, nieve[0], 0.75));
    if (casas.length > 1) for (let i = 0; i < 7; i++) huella(222 - i * 9 + (i % 2) * 2, Math.round(208 + Math.sin(i / 6 * Math.PI) * 3) + (i % 2) * 2, true); // van y vienen de una casa a la otra
    else for (let i = 0; i < 9; i++) huella(204 - i * 10 + (i % 2) * 3, 207 - i * 3.4 + (i % 2) * 2, i < 5);
    if (enc) { const fx = casas.at(-1).x - 9; resplandor(b, fx, hy - 4, 50); o.farolillo(b, fx, hy + 2, true, t1); for (const q of casas) resplandor(b, q.medio + 1, hy - 8, 30, [255, 186, 110], 0.7);
      const lumbre = (v) => P.mix(t1(v), [v[0] * 0.92 + 14, v[1] * 0.7 + 8, v[2] * 0.48 + 6], (n ? 0.55 : 0.3) * mov.luz); for (const q of casas) q.perro(lumbre); } // otra vez, encima de la luz: así no se les borra la cara
  }
  [[12, 222, 126, 1], [54, 226, 76, 2], despejado ? [386, 222, 128, 3] : [368, 224, 142, 3], [329, 227, 74, 4]].slice(0, despejado ? 3 : 4).forEach(([x, base, h, s]) => // despejado: para el menú de arranque, sin el pino de delante y con el sol fuera del panel
    pinoNevado(b, { x, base, h, rx: h * 0.3, cols: pino, bark: corteza, width: 3, seed: s * 31, light: LUZ, gain: 1.2 }, [nieve[2], nieve[5]]));
  if (mov.activo) {
    // Tres profundidades. La lejana queda detrás de los pinos y de la caseta. Cada copo baja un
    // número entero de vueltas por bucle: 10, 5 y 3,3 píxeles por segundo
    const q = P.rng(77), copos = [[26, 1, 240, H, 5], [58, 1, 120, 206, 3.4], [84, 1, 80, 172, 2]].flatMap(([k, v, alto, suelo, vaiven], capa) => Array.from({ length: k * (240 / alto) }, () => ({ x: q() * W, y: q() * alto, v, alto, suelo: suelo - q() * 24 * capa, vaiven: vaiven * (0.5 + q()), fase: q(), ciclos: 2 + Math.floor(q() * 4), capa, banda: q() * (240 / alto) | 0 })));
    b.vivo = (f, t, T) => {
      for (const c of copos) {
        const y = Math.floor(((c.y + (t / T) * c.alto) % c.alto) + c.banda * c.alto) - 8, x = Math.round(c.x + Math.sin(2 * Math.PI * (c.ciclos * t / T + c.fase)) * c.vaiven + W) % W;
        if (y < 0 || y > c.suelo || techo(x, y)) continue; const i = y * W + x;
        if (c.capa === 2 && b.px[i] !== fondo.px[i]) continue;
        P.blend(f, x, y, [250, 252, 255], (n ? 0.85 : 0.96) * [1, 0.8, 0.45][c.capa]);
        if (c.capa === 0) { P.blend(f, x + 1, y, [250, 252, 255], n ? 0.7 : 0.9); P.blend(f, x, y + 1, [226, 234, 248], n ? 0.6 : 0.85); P.blend(f, x + 1, y + 1, [206, 218, 238], n ? 0.5 : 0.8); }
      }
      for (const { morro: nariz, ciclos, fase } of casas) { const u = (t * ciclos / T + fase) % 1; if (u > 0.5 && u < 0.92) { const k = (u - 0.5) / 0.42, a = 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.15)); for (let i = 0; i < 9; i++) { const g = P.hash(i, 3), w = P.hash(i, 5) - 0.5; if (g > 0.35 + k * 0.4) continue; P.blend(f, Math.round(nariz[0] - 1 - k * 5 + w * (3 + k * 5)), Math.round(nariz[1] - k * 7 + (P.hash(i, 9) - 0.5) * 3), enc ? [255, 226, 186] : [255, 255, 255], a * (1 - g * 0.6)); } } } // vaho al soltar el aire
    };
    return b;
  }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * 190; if (!techo(x, y)) P.blend(b, x, y, [250, 252, 255], n ? 0.8 : 0.95); }
  return b;
}
module.exports = invierno;
