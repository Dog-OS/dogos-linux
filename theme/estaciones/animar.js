// Versiones animadas: mismas escenas, 10 imágenes por segundo y un bucle de 24 segundos sin saltos.
// Uso: node animar.js CARPETA estacion-momento[-toby|-charlotte|-dos] ...     escribe fotogramas sin comprimir por
// la salida de ffmpeg, que los guarda en un WebP sin pérdida.
const { P, W, H, mov, perros, leerMomento } = require("./comun");
const { spawn } = require("child_process"), path = require("path");
const FPS = 10, T = 240;
// Respiraciones por bucle y desfase: una cada 3,4 s, como un perro dormido; Charlotte, más grande, cada 4 s
const RESPIRA = { toby: [7, 0], charlotte: [6, 0.4] };

function escena(nombre) {
  const [e, m, quien] = nombre.split("-"), hay = perros(quien), [hora, fase] = leerMomento(m), conLuz = hora === "noche" || hora === "atardecer", bases = new Map();
  Object.assign(mov, { activo: true });
  const base = (luz, aire) => { const k = [luz, aire.toby, aire.charlotte].join(); if (!bases.has(k)) { Object.assign(mov, { luz, aire }); bases.set(k, require("./" + e)(hora, hay, fase)); } return bases.get(k); };
  const quieto = base(1, {}); // el agua y las partículas salen siempre de esta
  return (t) => {
    const inspira = (q) => { const u = (t * RESPIRA[q][0] / T + RESPIRA[q][1]) % 1; return hay[q] && u > 0.1 && u < 0.5; }, aire = { toby: inspira("toby"), charlotte: inspira("charlotte") };
    // El farol tiembla despacio: cambia de escalón como mucho cada medio segundo
    const s = t - t % 5, v = P.loopNoise(1.5, s * 0.3, s, T, 0.02, 2, 9), luz = conLuz ? (v < 0.42 ? 0.92 : v > 0.58 ? 1.08 : 1) : 1;
    const f = new P.Buf(W, H), b = base(luz, aire); f.px.set(b.px); (b === quieto ? b : Object.assign(b, { agua: quieto.agua })).vivo?.(f, t, T);
    return f;
  };
}
module.exports = { escena, FPS, T };

if (require.main === module) (async () => {
  const [carpeta, ...pedidas] = process.argv.slice(2);
  if (!pedidas.length) { console.error("Uso: node animar.js CARPETA estacion-momento[-toby|-charlotte|-dos] ..."); process.exit(1); }
  for (const p of pedidas) {
    const pinta = escena(p), ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-c:v", "libwebp_anim", "-lossless", "1", "-compression_level", "4", "-loop", "0", path.join(carpeta, p + ".webp")], { stdio: ["pipe", "inherit", "inherit"] });
    for (let t = 0; t < T; t++) if (!ff.stdin.write(Buffer.from(new Uint8Array(pinta(t).px.buffer.slice(0))))) await new Promise((r) => ff.stdin.once("drain", r));
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
  }
})();
