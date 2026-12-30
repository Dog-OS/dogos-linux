// Pantalla de bloqueo: la misma escena de cerca, con los perros dormidos, y sus ojos abiertos aparte.
// Uso: node bloqueo.js CARPETA [escena ...]      p. ej. node theme/estaciones/bloqueo.js theme/bloqueo
//   <escena>.png   1920x1080, a 10 píxeles por celda, con el cielo oscurecido para leer la hora
//   <escena>.conf  los ojos: campos de contraseña diminutos de hyprlock, que solo se ven al escribir
const { P, mov, perros } = require("./comun"), fs = require("fs"), path = require("path");
const ANCHO = 192, ALTO = 108;
// Primera columna de cada recorte, para que los perros queden centrados
const X = {
  primavera: { toby: 192, charlotte: 192, dos: 170 }, verano: { toby: 178, charlotte: 178, dos: 146 },
  otono: { toby: 188, charlotte: 188, dos: 162 }, invierno: { toby: 150, charlotte: 150, dos: 110 },
};
const fondoDe = (e, m) => fs.readFileSync(path.join(__dirname, `../temas/${e}.toml`), "utf8").split(`[${m === "amanecer" || m === "dia" ? "dia" : "noche"}]`)[1].match(/fondo\s*=\s*"#(\w{6})"/)[1].match(/../g).map((v) => parseInt(v, 16));

function escena(nombre) {
  const [e, m, quien] = nombre.split("-");
  const una = (ojos) => { mov.ojos = ojos; const b = P.crop(require("./" + e)(m, perros(quien)), X[e][quien] ?? X[e].toby, ALTO, ANCHO, ALTO); mov.ojos = null; return b; };
  const dormidos = una("dormidos"), despiertos = una("despiertos"), cambian = new Map();
  for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) if (dormidos.get(x, y) !== despiertos.get(x, y))
    cambian.set(`${x},${y}`, P.unpack(despiertos.get(x, y)).slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""));
  // Oscuro arriba, en bandas con tramado, hasta donde empiezan los perros
  const f = fondoDe(e, m);
  for (let y = 0; y < 66; y++) for (let x = 0; x < ANCHO; x++) {
    const t = [0, .15, .3, .45, .58, .68][P.band(P.clamp(y < 38 ? 1 : 1 - (y - 38) / 28), 6, x, y, 0.35)];
    dormidos.pset(x, y, P.rgb(...P.unpack(dormidos.get(x, y)).slice(0, 3).map((v, i) => Math.round(v + (f[i] - v) * t))));
  }
  return { dormidos, cambian };
}

// Junta en rectángulos las celdas vecinas del mismo color: cada uno es un campo de hyprlock
function rectangulos(celdas) {
  const r = [], hay = (x, y, v) => celdas.get(`${x},${y}`) === v;
  for (const [c, v] of celdas) {
    if (!celdas.has(c)) continue;
    const [x, y] = c.split(",").map(Number); let w = 1, a = 1;
    while (hay(x + w, y, v)) w++;
    while (Array.from({ length: w }).every((_, i) => hay(x + i, y + a, v))) a++;
    for (let j = 0; j < a; j++) for (let i = 0; i < w; i++) celdas.delete(`${x + i},${y + j}`);
    r.push([x, y, w, a, v]);
  }
  return r;
}
const pct = (v, total) => `${+(v / total * 100).toFixed(4)}%`;
const campo = ([x, y, w, a, v]) => `input-field {
    size = ${pct(w, ANCHO)}, ${pct(a, ALTO)}
    position = ${pct(x, ANCHO)}, ${pct(ALTO - y - a, ALTO)}
    halign = left
    valign = bottom
    outline_thickness = 0
    rounding = 0
    inner_color = rgb(${v})
    outer_color = rgb(${v})
    check_color = rgb(${v})
    fail_color = rgb(${v})
    font_color = rgba(00000000)
    placeholder_text =
    check_text =
    fail_text =
    fade_on_empty = true
    fade_timeout = 600
    zindex = 1
}
`;

const MOMENTOS = ["amanecer", "dia", "atardecer", "noche"]; // aquí no se ve la luna: una noche basta
const TODAS = ["primavera", "verano", "otono", "invierno"].flatMap((e) => MOMENTOS.flatMap((m) => ["", "-toby", "-charlotte", "-dos"].map((q) => `${e}-${m}${q}`)));
const [carpeta, ...pedidas] = process.argv.slice(2);
if (!carpeta || pedidas.some((p) => !TODAS.includes(p))) { console.error("Uso: node bloqueo.js CARPETA [" + TODAS.join(" ") + "]"); process.exit(1); }
fs.mkdirSync(carpeta, { recursive: true });
for (const n of pedidas.length ? pedidas : TODAS) {
  const { dormidos, cambian } = escena(n);
  P.save(dormidos.scaled(10), path.join(carpeta, n + ".png"));
  fs.writeFileSync(path.join(carpeta, n + ".conf"), `# Ojos abiertos de ${n}. Lo escribe theme/estaciones/bloqueo.js\n` + rectangulos(cambian).map(campo).join(""));
}
