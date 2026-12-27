// Iconos del menú en una caja de 48x48. Arch y Windows: trazado oficial. Núcleo y BIOS: dibujo propio.
const fs = require("fs");
const n = (v) => +v.toFixed(3);
const CLARO = "#d3dae6", MEDIO = "#8b97ad"; // MEDIO es el «apagado» de la paleta
const svg = (dentro, vb = "0 0 48 48") => `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="${vb}">${dentro}</svg>\n`;

// Arch: los trazados del archivo del sistema, sin las letras «TM», que a 48 px serían dos motas
const oficial = fs.readFileSync("/usr/share/pixmaps/archlinux-logo.svg", "utf8").match(/<path d="m127\.98[^>]+>/)[0];
// El dibujo ocupa x 8..248 e y 12..251: 44 px de alto, centrado y apoyado en la misma línea que los demás
const arch = svg(`<g fill="#1793d1" transform="translate(24 24) scale(${n(44 / 239)}) translate(-128 -131.6)">${oficial}</g>`);

// Windows 11: cuatro cuadrados de 2311 con separación de 253 sobre 4875. A 40 px: 19 + 2 + 19, en píxeles enteros
const windows = svg(`<path fill="#0078d4" d="M4 4h19v19H4zM25 4h19v19H25zM4 25h19v19H4zM25 25h19v19H25z"/>`);

// Engranaje de `z` dientes: raíz, punta y agujero en radios enteros; las esquinas se redondean con el trazo
const engranaje = (cx, cy, R, r, hueco, z, giro = 0) => {
  const p = []; for (let i = 0; i < z; i++) { const a = giro + (i * 2 * Math.PI) / z, g = Math.PI / z;
    for (const [k, q] of [[-0.56, r], [-0.34, R], [0.34, R], [0.56, r]]) p.push([cx + Math.sin(a + k * g) * q, cy - Math.cos(a + k * g) * q]); }
  return `M${p.map((q) => q.map(n).join(" ")).join("L")}ZM${cx + hueco} ${cy}A${hueco} ${hueco} 0 1 0 ${cx - hueco} ${cy}A${hueco} ${hueco} 0 1 0 ${cx + hueco} ${cy}Z`;
};
// Destornillador vertical centrado en 0,0 con la punta abajo; `extra` lo engorda para abrir el hueco a su alrededor
const vastago = `M-1.9 -4H1.9V17.2L2.9 19.4V24.6H-2.9V19.4L-1.9 17.2Z`, mango = `M-3.2 -27H3.2A2.2 2.2 0 0 1 5.4 -24.8V-9.6A3 3 0 0 1 4.4 -7.4L2.9 -6V-3.6H-2.9V-6L-4.4 -7.4A3 3 0 0 1 -5.4 -9.6V-24.8A2.2 2.2 0 0 1 -3.2 -27Z`;
const bios = svg(`<defs><mask id="m"><rect width="48" height="48" fill="#fff"/><g transform="translate(24 24) rotate(45)" fill="#000" stroke="#000" stroke-width="4.4" stroke-linejoin="round"><path d="${vastago}"/><path d="${mango}"/></g></mask></defs>
<path mask="url(#m)" fill="${MEDIO}" stroke="${MEDIO}" stroke-width="1.6" stroke-linejoin="round" fill-rule="evenodd" d="${engranaje(24, 24, 19.6, 14.6, 6.6, 8)}"/>
<g transform="translate(24 24) rotate(45)"><path fill="${CLARO}" d="${vastago}"/><path fill="${CLARO}" d="${mango}"/><path stroke="${MEDIO}" stroke-width="1.5" stroke-linecap="round" d="M-1.9 -23.4V-11.6M1.9 -23.4V-11.6"/></g>`);

// Núcleo: un procesador visto desde arriba; el cuadro central, claro, es el núcleo
const pata = [14.5, 22.5, 30.5].flatMap((p) => [`M${p + 1.5} 4.5V9`, `M${p + 1.5} 39V43.5`, `M4.5 ${p + 1.5}H9`, `M39 ${p + 1.5}H43.5`]).join("");
const nucleo = svg(`<path stroke="${MEDIO}" stroke-width="3" stroke-linecap="round" d="${pata}"/>
<path fill="${MEDIO}" fill-rule="evenodd" d="M13.5 8H34.5A5.5 5.5 0 0 1 40 13.5V34.5A5.5 5.5 0 0 1 34.5 40H13.5A5.5 5.5 0 0 1 8 34.5V13.5A5.5 5.5 0 0 1 13.5 8ZM14 12A2 2 0 0 0 12 14V34A2 2 0 0 0 14 36H34A2 2 0 0 0 36 34V14A2 2 0 0 0 34 12Z"/>
<rect x="17" y="17" width="14" height="14" rx="2.5" fill="${CLARO}"/>`);

const ICONOS = { arch, windows, nucleo, bios };
module.exports = { ICONOS };
