// Monta el tema de GRUB de una estación: su paisaje, el panel, los iconos, las letras y theme.txt.
// Uso: node montar.js [estación]   lee fondos/<estación>.js y escribe temas/<estación>/
// Cada estación solo cambia el paisaje. Si es oscuro, conviene revisar la sombra y el tinte del cristal.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), { execFileSync } = require("child_process");
const P = require("../../theme/nucleo/pixel.js"), { ICONOS } = require("./iconos");
const W = 1920, H = 1080, TMP = fs.mkdtempSync(path.join(require("os").tmpdir(), "grub-")), tmp = (f) => path.join(TMP, f);
process.on("exit", () => fs.rmSync(TMP, { recursive: true, force: true }));
const C = { fondo: "#141a26", superficie: "#232c3d", apagado: "#8b97ad", texto: "#f1ede4", acento: "#f0b36a" };
const LETRA = "Adwaita Sans", TTF = "/usr/share/fonts/Adwaita/AdwaitaSans-Regular.ttf", MONO = "/usr/share/fonts/Adwaita/AdwaitaMono-Regular.ttf";

// --- PNG ---------------------------------------------------------------------------------------
const rasteriza = (svg, w, h) => { fs.writeFileSync(tmp("_.svg"), svg); execFileSync("rsvg-convert", ["-w", w, "-h", h, tmp("_.svg"), "-o", tmp("_.png")]); return P.load(tmp("_.png")); };
const doc = (w, h, d) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${d}</svg>`;
// RGB de 8 bits sin transparencia ni entrelazado y con filtro por fila: lo que mejor y más rápido lee GRUB
function guardaRGB(b, archivo) {
  const src = Buffer.from(b.rgba().buffer), n = b.w * 3, filas = []; let ant = Buffer.alloc(n);
  for (let y = 0; y < b.h; y++) {
    const f = Buffer.alloc(n); for (let x = 0; x < b.w; x++) src.copy(f, x * 3, (y * b.w + x) * 4, (y * b.w + x) * 4 + 3);
    let mejor = null, suma = 1e18; for (const t of [0, 1, 2]) { const g = Buffer.alloc(n + 1); g[0] = t; let s = 0; for (let i = 0; i < n; i++) { const v = (f[i] - (t === 1 ? (i > 2 ? f[i - 3] : 0) : t === 2 ? ant[i] : 0)) & 255; g[i + 1] = v; s += v < 128 ? v : 256 - v; } if (s < suma) { suma = s; mejor = g; } }
    filas.push(mejor); ant = f;
  }
  const trozo = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(P.crc(td)); return Buffer.concat([l, td, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(b.w, 0); cab.writeUInt32BE(b.h, 4); cab[8] = 8; cab[9] = 2;
  fs.writeFileSync(archivo, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cab), trozo("IDAT", zlib.deflateSync(Buffer.concat(filas), { level: 9 })), trozo("IEND", Buffer.alloc(0))]));
}
// Recuadro redondeado cortado en 9 trozos; los lados y el centro miden 4 px y GRUB los estira
function recuadro(dir, nombre, r, estilo) {
  const n = r * 2 + 4, b = rasteriza(doc(n, n, estilo(n, r)), n, n), X = [[0, r], [r, 4], [r + 4, r]], pon = { nw: [0, 0], n: [1, 0], ne: [2, 0], w: [0, 1], c: [1, 1], e: [2, 1], sw: [0, 2], s: [1, 2], se: [2, 2] };
  for (const [k, [i, j]] of Object.entries(pon)) P.save(P.crop(b, X[i][0], X[j][0], X[i][1], X[j][1]), path.join(dir, `${nombre}_${k}.png`));
}
// Letra PF2 cuyos signos no miden ni pintan nada: esconde el texto de GRUB cuando el nombre va dibujado
function letraVacia(archivo, nombre) {
  const cod = []; for (const [a, z] of [[0x20, 0x7e], [0xa0, 0x24f], [0x2010, 0x203a], [0x20ac, 0x20ac], [0x2190, 0x2193], [0x2026, 0x2026]].sort((p, q) => p[0] - q[0])) for (let c = a; c <= z; c++) if (!cod.includes(c)) cod.push(c);
  cod.sort((a, b) => a - b);
  const sec = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([Buffer.from(t), l, d]); }, txt = (s) => Buffer.from(s + "\0"), u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
  const cab = Buffer.concat([sec("FILE", Buffer.from("PFF2")), sec("NAME", txt(nombre)), sec("FAMI", txt(nombre.replace(/ Regular.*/, ""))), sec("WEIG", txt("normal")), sec("SLAN", txt("normal")), sec("PTSZ", u16(1)), sec("MAXW", u16(1)), sec("MAXH", u16(1)), sec("ASCE", u16(1)), sec("DESC", u16(1))]);
  const ini = cab.length + 8 + cod.length * 9 + 8, idx = Buffer.alloc(cod.length * 9);
  cod.forEach((c, i) => { idx.writeUInt32BE(c, i * 9); idx[i * 9 + 4] = 0; idx.writeUInt32BE(ini + i * 10, i * 9 + 5); });
  fs.writeFileSync(archivo, Buffer.concat([cab, sec("CHIX", idx), Buffer.from("DATA"), Buffer.from([255, 255, 255, 255]), Buffer.alloc(cod.length * 10)]));
}

// --- Textos y filas ----------------------------------------------------------------------------
const t = (x, y, s, tam, { peso = 400, color = C.texto, ancla = "start", esp = 0 } = {}) => `<text x="${x}" y="${y}" font-family="${LETRA}" font-size="${tam}" font-weight="${peso}" fill="${color}" text-anchor="${ancla}" letter-spacing="${esp}" xml:space="preserve">${s}</text>`;
const icono = (k, x, y, l) => { const d = ICONOS[k].replace(/^<svg[^>]*>|<\/svg>\s*$/g, "").replace(/id="m"/, `id="m${k}"`).replace(/url\(#m\)/, `url(#m${k})`); return `<g transform="translate(${x} ${y}) scale(${l / 48})">${d}</g>`; };
const FILAS = { arch: ["arch", "Arch Linux"], windows: ["windows", "Windows"], nucleo: ["nucleo", "Elegir núcleo", true], bios: ["bios", "Ajustes de la BIOS"], zen: ["arch", "Arch Linux", false, "zen"], lts: ["arch", "Arch Linux", false, "lts"], prueba: ["arch", "Arch Linux", false, "prueba"] };

const FILA = { alto: 76, paso: 84, margen: 14, contenido: 48, aire: 10, sep: 22, letra: 28 };
const nivel = (ancho) => ancho - 2 * FILA.margen - 14; // 14 px libres por si hace falta la barra de desplazamiento

function construir(dir, paisaje, { x, y, ancho, lista, fondo, volver, dibujado = true }) {
  fs.mkdirSync(path.join(dir, "icons"), { recursive: true });
  // 1. Fondo con el cristal, la sombra y los textos fijos ya pintados
  P.save(paisaje.scaled(5), tmp("fondo.png"));
  const base = fs.readFileSync(tmp("fondo.png")).toString("base64");
  guardaRGB(rasteriza(doc(W, H, fondo(`data:image/png;base64,${base}`)), W, H), path.join(dir, "fondo.png"));
  // 2. Filas: elegida (cristal más claro y borde de acento) y normal (nada, pero con los mismos márgenes para que no baile)
  recuadro(dir, "elegida", FILA.margen, (n, r) => `<rect x="1.5" y="1.5" width="${n - 3}" height="${n - 3}" rx="${r - 1.5}" fill="${C.superficie}" stroke="${C.acento}" stroke-width="3"/>`);
  recuadro(dir, "fila", FILA.margen, (n, r) => `<rect width="${n}" height="${n}" rx="${r}" fill="${C.texto}" fill-opacity="0"/>`);
  recuadro(dir, "carril", 3, (n, r) => `<rect width="${n}" height="${n}" rx="${r}" fill="${C.texto}" fill-opacity=".10"/>`);
  recuadro(dir, "pulgar", 3, (n, r) => `<rect width="${n}" height="${n}" rx="${r}" fill="${C.apagado}"/>`);
  // La consola de GRUB sale un momento al arrancar una entrada: a pantalla completa y del color del logo, que es lo siguiente que se ve
  P.save(rasteriza(doc(4, 4, `<rect width="4" height="4" fill="${C.fondo}"/>`), 4, 4), path.join(dir, "consola_c.png"));
  // 3. Imagen de cada fila: logo y nombre con letra suavizada (vía recomendada), o solo el logo (nombres escritos por GRUB)
  const w = nivel(ancho), h = FILA.contenido, yb = h / 2 + 10;
  for (const [k, [ic, nombre, flecha, detalle]] of Object.entries(FILAS)) {
    const xt = FILA.aire + 48 + FILA.sep, an = dibujado ? w : FILA.aire + 48;
    P.save(rasteriza(doc(an, h, icono(ic, FILA.aire, 0, 48) + (dibujado ? `<text x="${xt}" y="${yb}" font-family="${LETRA}" font-size="${FILA.letra}" font-weight="500" fill="${C.texto}" xml:space="preserve">${nombre}${detalle ? `<tspan fill="${C.apagado}">  ·  </tspan>${detalle}` : ""}</text>` : "")
      + (flecha && dibujado ? `<path d="M${w - 10} 16l8 8l-8 8" fill="none" stroke="${C.apagado}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : "")), an, h), path.join(dir, "icons", k + ".png"));
  }
  // 4. Barra de los 5 segundos. El rótulo va dentro de su lado izquierdo: así desaparece con ella al pulsar una tecla
  const rot = lista.rotulo, hb = 28, // GRUB no admite menos de 28 px de alto
     banda = (b0, col, op) => { P.save(rasteriza(doc(4, hb, `<rect y="11" width="4" height="6" fill="${col}" fill-opacity="${op}"/>`), 4, hb), path.join(dir, b0 + "_c.png"));
    P.save(rasteriza(doc(3, hb, `<path d="M0 11A3 3 0 0 1 0 17Z" fill="${col}" fill-opacity="${op}"/>`), 3, hb), path.join(dir, b0 + "_e.png")); };
  banda("espera", C.texto, 0.16); banda("avance", C.acento, 1);
  const cabo = (an, col, op, extra = "") => rasteriza(doc(an, hb, extra + `<path d="M${an} 11A3 3 0 0 0 ${an} 17Z" fill="${col}" fill-opacity="${op}"/>`), an, hb);
  P.save(cabo(rot, C.texto, 0.16, t(0, 20, "Arranque automático", 18, { color: C.apagado })), path.join(dir, "espera_w.png")); P.save(cabo(3, C.acento, 1), path.join(dir, "avance_w.png"));
  // 5. Letras
  if (dibujado) letraVacia(path.join(dir, "vacia.pf2"), "DogOS Vacia Regular 1"); else execFileSync("grub-mkfont", ["-s", "28", "-o", path.join(dir, "adwaita-28.pf2"), TTF]);
  execFileSync("grub-mkfont", ["-s", "18", "-o", path.join(dir, "mono-18.pf2"), MONO]);
  // 6. theme.txt
  const alto = lista.filas * FILA.paso - (FILA.paso - FILA.alto);
  P.save(rasteriza(doc(120, 28, esc(0, 0)), 120, 28), path.join(dir, "esc.png"));
  const tema = `# DogOS Linux · menú de arranque (1920x1080)
# ${dibujado ? "Nombres dibujados: cada icono es una fila con su logo y su nombre, y la letra «Vacia» esconde el texto de GRUB.\n# Toda entrada necesita --class arch, windows, nucleo, bios, zen, lts o prueba. Si falta alguna, montar con --texto." : "Nombres escritos por GRUB: sirve para cualquier sistema, aunque no tenga dibujo."}
title-text: ""
desktop-image: "fondo.png"
desktop-image-scale-method: "stretch"
desktop-color: "${C.fondo}"
terminal-font: "Adwaita Mono Regular 18"
terminal-box: "consola_*.png"
terminal-border: "0"
terminal-left: "0"
terminal-top: "0"
terminal-width: "100%"
terminal-height: "100%"

+ boot_menu {
  left = ${x}
  top = ${y}
  width = ${ancho}
  height = ${alto}
  item_font = "${dibujado ? "DogOS Vacia Regular 1" : "Adwaita Sans Regular 28"}"
  item_color = "${C.texto}"
  selected_item_color = "${C.texto}"
  icon_width = ${dibujado ? w : 58}
  icon_height = ${h}
  item_icon_space = ${dibujado ? 0 : FILA.sep}
  item_height = ${h}
  item_padding = 0
  item_spacing = ${FILA.paso - h}
  item_pixmap_style = "fila_*.png"
  selected_item_pixmap_style = "elegida_*.png"
  scrollbar = true
  scrollbar_width = 6
  scrollbar_slice = "center"
  scrollbar_left_pad = 8
  scrollbar_right_pad = 0
  scrollbar_frame = "carril_*.png"
  scrollbar_thumb = "pulgar_*.png"
  scrollbar_thumb_overlay = true
}

+ progress_bar {
  id = "__timeout__"
  left = ${lista.barra[0]}
  top = ${lista.barra[1]}
  width = ${lista.barra[2]}
  height = ${hb}
  bar_style = "espera_*.png"
  highlight_style = "avance_*.png"
  highlight_overlay = true
}
`;
  fs.writeFileSync(path.join(dir, "theme.txt"), tema);
  fs.writeFileSync(path.join(dir, "nucleos.txt"), tema.slice(0, tema.indexOf("\n+ progress_bar")) + `\n+ image {\n  left = ${volver[0]}\n  top = ${volver[1]}\n  width = 120\n  height = 28\n  file = "esc.png"\n}\n`); // el mismo, con «Esc · Volver» y sin la barra de los 5 segundos: ahí no hay espera, y al salir dejaba un parpadeo negro
}

// --- El panel -----------------------------------------------------------------------
const tecla = (x, y, s, an) => `<rect x="${x + 0.5}" y="${y + 0.5}" width="${an - 1}" height="27" rx="7" fill="${C.texto}" fill-opacity=".07" stroke="${C.texto}" stroke-opacity=".16"/>` + t(x + an / 2, y + 20, s, 16, { ancla: "middle", color: "#c9cfdb", peso: 500 });
const flecha = (x, y, arriba) => `<path d="M${x} ${y + (arriba ? 4 : -4)}V${y + (arriba ? -5 : 5)}M${x - 4} ${y + (arriba ? -1 : 1)}L${x} ${y + (arriba ? -5 : 5)}L${x + 4} ${y + (arriba ? -1 : 1)}" fill="none" stroke="#c9cfdb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const ayuda = (x, y) => tecla(x, y, "", 28) + flecha(x + 14, y + 14, true) + tecla(x + 34, y, "", 28) + flecha(x + 48, y + 14, false) + t(x + 72, y + 20, "Elegir", 18, { color: C.apagado }) + tecla(x + 146, y, "Intro", 58) + t(x + 214, y + 20, "Arrancar", 18, { color: C.apagado });
const esc = (x, y) => tecla(x, y, "Esc", 46) + t(x + 56, y + 20, "Volver", 18, { color: C.apagado }); // solo en «Elegir núcleo»: en la primera pantalla no hay adónde volver
// Sobre una escena clara la sombra es corta y azulada (negra y ancha ensuciaba la arena) y el borde lleva la luz arriba, como un canto de vidrio
const cristal = (img, x, y, w, h, r, tinte) => `<defs><filter id="s" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="30"/></filter><filter id="s2" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="5"/></filter><linearGradient id="canto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient><filter id="b" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="26"/></filter><clipPath id="c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath></defs>
<image href="${img}" width="${W}" height="${H}"/>${[[16, 0.3, "s"], [4, 0.28, "s2"]].map(([baja, op, f]) => `<rect x="${x}" y="${y + baja}" width="${w}" height="${h}" rx="${r}" fill="#16233a" fill-opacity="${op}" filter="url(#${f})"/>`).join("")}
<g clip-path="url(#c)"><image href="${img}" width="${W}" height="${H}" filter="url(#b)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.fondo}" fill-opacity="${tinte}"/></g>
<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="${r - 1}" fill="none" stroke="url(#canto)" stroke-width="2"/>`;

const [estacion = "verano", texto] = process.argv.slice(2);
const w = 600, h = 640, m = 20, r = 34, tinte = 0.9, la = w - 2 * m, borde = FILA.margen + FILA.aire; // 34 de radio menos 20 de margen = 14 de la fila
const x = 120, y = 220, lx = x + m, ly = y + 148, tx = lx + borde;
construir(path.join(__dirname, "temas", estacion + (texto ? "-texto" : "")), require("./fondos/" + estacion)(), {
  x: lx, y: ly, ancho: la, dibujado: texto !== "--texto", lista: { filas: 4, rotulo: 196, barra: [tx, ly + 328 + 30, la - 2 * borde] },
  volver: [tx + 312, y + h - 64],
  fondo: (img) => cristal(img, x, y, w, h, r, tinte) + t(tx, y + 72, "DogOS Linux", 40, { peso: 650, esp: -0.6 }) + t(tx, y + 108, "Elige con qué arrancar", 22, { color: C.apagado }) + ayuda(tx, y + h - 64),
});
