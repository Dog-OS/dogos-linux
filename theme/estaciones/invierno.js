// Invierno: montañas nevadas. Con perro: dormido en la puerta de su caseta.
const { P, W, H, LUZ, hex, nocturno, cielos, cordillera, loma, monte, terreno, astro, estrellas, pinoNevado, sombra, resplandor } = require("./comun");
const o = require("./objetos");

function invierno(n, conPerro) {
  const b = new P.Buf(W, H), c = (l) => (n ? l.map((v) => nocturno(v, 1.28, 0.62)) : l);
  const cielo = n ? hex("#4c668c #3a5279 #2b4066 #1f3054 #172443 #111a34") : hex("#e9e4de #d3dfe6 #b9d0e1 #9ebfd9 #86adce #749dc3");
  cielos(b, cielo, 128);
  if (n) estrellas(b, 5, 150, 100);
  astro(b, 92, 46, 10, n ? [238, 243, 250] : [255, 249, 228], n ? [120, 150, 196] : [255, 246, 222], n);
  const aire = cielo[1], nieve = c(hex("#8499bd #a2b6d3 #bfd0e4 #d8e4f0 #edf3f8 #fcfdfd")), roca = c(hex("#4e6080 #62769a #7a8fb0 #93a7c3"));
  const leja = (l, k) => l.map((v) => P.mix(v, aire, k));
  monte(b, cordillera(136, 84, 104, 47), 170, leja(roca, 0.34), { nieve: leja(nieve, 0.24), cota: 92, s: 3 });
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
  let techo = () => false; // dentro de la caseta no nieva
  if (conPerro) {
    const t1 = (v) => (n ? nocturno(v, 1.22, 0.5) : v), hx = 214, hy = 203;
    sombra(b, hx + 46, hy - 1, 38, 5, nieve[0], 0.6);
    const { puerta } = o.caseta(b, hx, hy, t1, { luz: n });
    techo = (x, y) => y < hy && puerta(Math.round(x), Math.round(y));
    const dentro = (x, y) => P.clamp(0.62 + (y - (hy - 18)) / 26, 0.6, 1);
    o.apoyo(b, "asomado", hx + 10, hy - 17, nieve[0], 0.9, hy); o.perro(b, "asomado", hx + 10, hy - 17, t1, { ver: puerta, luz: dentro });
    for (let i = 0; i < 9; i++) { const x = 204 - i * 10 + (i % 2) * 3, y = 207 - i * 3.4 + (i % 2) * 2; (i < 5 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]]).forEach(([a, d]) => P.blend(b, x + a, y + d, nieve[0], 0.75)); } // huellas
    if (n) { resplandor(b, hx - 9, hy - 4, 50); o.farolillo(b, hx - 9, hy + 2, true, t1); resplandor(b, hx + 23, hy - 8, 30, [255, 186, 110], 0.7); }
  }
  [[12, 222, 126, 1], [54, 226, 76, 2], [368, 224, 142, 3], [329, 227, 74, 4]].forEach(([x, base, h, s]) =>
    pinoNevado(b, { x, base, h, rx: h * 0.3, cols: pino, bark: corteza, width: 3, seed: s * 31, light: LUZ, gain: 1.2 }, [nieve[2], nieve[5]]));
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * 190; if (!techo(x, y)) P.blend(b, x, y, [250, 252, 255], n ? 0.8 : 0.95); }
  return b;
}
module.exports = invierno;
