// Escribe el tema de Plymouth a partir de montaje.json. Uso: node tema.js   (deja tema/dogos.plymouth y tema/dogos.script)
//
// Plymouth (escrito en C) enseña una animación mientras arranca Linux. Su complemento «script» llama a una función nuestra
// 50 veces por segundo; aquí se genera ese guion, con las mismas piezas, posiciones y tiempos que la muestra aprobada.
"use strict";
const fs = require("fs"), path = require("path"), m = JSON.parse(fs.readFileSync(path.join(__dirname, "montaje.json"), "utf8"));
const DESTINO = path.join(__dirname, "tema"), { refresco_ms: MS, partes } = m.huella, b = m.barra, dos = (n) => String(n).padStart(2, "0");
// Medio punto de más: Plymouth recorta los decimales y el fondo saldría un tono más oscuro que el de la imagen fija
const rgb = [1, 3, 5].map((i) => ((parseInt(m.pantalla.fondo.slice(i, i + 2), 16) + 0.5) / 255).toFixed(4)).join(", ");
const de = (nombre) => { const f = m.fijas.find((p) => p.pieza === nombre + ".png"); return `"${f.pieza}", ${f.x}, ${f.y}`; };

// Cada parte: sus dibujos y, en orden, en qué refresco cambia a cuál
const huella = partes.map((p, k) => {
  const dibujos = [...new Set(p.estados.map((e) => e.pieza))].sort();
  let t = 0;
  const cambios = p.estados.map((e) => { const c = [t / MS, dibujos.indexOf(e.pieza)]; t += e.ms; return c; });
  // El final: si la parte se está abriendo, salta al momento en que se cierra con ese mismo dibujo, y desde ahí se relaja
  const tope = cambios.findIndex(([, d]) => d === Math.max(...cambios.map((c) => c[1])));
  const vuelta = cambios.map(([, d], i) => {
    if (i === 0 || i > tope) return i;
    let mejor = tope;
    for (let j = tope; j < cambios.length; j++) if (Math.abs(cambios[j][1] - d) < Math.abs(cambios[mejor][1] - d)) mejor = j;
    return mejor;
  });
  return `# ${p.parte}
for (n = 0; n < ${dibujos.length}; n++) dibujo[${k}][n] = pieza("${p.parte}-", n);
${cambios.map(([cuando, cual], i) => `cuando[${k}][${i}] = ${cuando}; cual[${k}][${i}] = ${cual}; vuelta[${k}][${i}] = ${vuelta[i]};`).join("\n")}
cuando[${k}][${cambios.length}] = -1;
parte[${k}] = Sprite(dibujo[${k}][0]); parte[${k}].SetPosition(x0 + ${p.x}, y0 + ${p.y}, 2); paso[${k}] = 0; reloj[${k}] = 0;`;
}).join("\n\n");

const guion = `# DogOS Linux · logo animado. Lo escribe system/logo/tema.js: no lo cambies a mano.
# Lenguaje: el de guiones de Plymouth, parecido a JavaScript. Los tiempos van en refrescos de ${MS} ms.

Window.SetBackgroundTopColor(${rgb});
Window.SetBackgroundBottomColor(${rgb});
x0 = Math.Int((Window.GetWidth() - ${m.pantalla.ancho}) / 2);      # el dibujo mide ${m.pantalla.ancho}x${m.pantalla.alto} y va centrado
y0 = Math.Int((Window.GetHeight() - ${m.pantalla.alto}) / 2);

fun pieza(nombre, n) { if (n < 10) nombre = nombre + "0"; return Image(nombre + n + ".png"); }
fun pon(archivo, x, y) { local.s = Sprite(Image(archivo)); s.SetPosition(x0 + x, y0 + y, 1); return s; }

# ---- Lo que no se mueve
titulo = pon(${de("texto-dogos-linux")});
firma = pon(${de("texto-freire-palomino")});

# ---- La huella: cinco partes con el mismo reloj, que empieza en reposo, igual que la imagen fija
${huella}

# ---- La barra, solo al encender: al apagar no hay nada que medir
arranca = Plymouth.GetMode() == "boot";
if (arranca) {
  carril = pon(${de("barra-carril")});
  carril.SetOpacity(0);
  for (n = 1; n <= ${b.celdas}; n++) trozo[n] = pieza("barra-", n);
  relleno = Sprite(); relleno.SetPosition(x0 + ${b.x}, y0 + ${b.y}, 2);
}
meta = 0; lleno = 0; puesto = 0;
# Plymouth calcula la parte hecha con lo que tardó el arranque anterior, que no conoce hasta poder leer el disco (y la primera vez, nunca).
# Mientras tanto la barra sigue al reloj, como si el arranque durase 6,5 segundos, y espera en el 85 %
fun progreso(segundos, parte) {
  local.p = segundos / 6.5;
  if (p > 0.85) p = 0.85;
  if (parte > p) p = parte;
  if (p >= ${b.llena_desde}) p = 1;
  if (p * ${b.celdas} > meta) global.meta = p * ${b.celdas};      # nunca retrocede
}
Plymouth.SetBootProgressFunction(progreso);

# ---- El final: justo antes de cerrar, plymouth-quit.service avisa con «dogos-fin» y espera a que esto acabe (1,6 segundos):
# la huella se relaja y la barra se completa, y en los últimos 0,3 segundos todo se funde con el fondo
fin = 0; ultimos = 0;
fun aviso(texto) {
  if (texto != "dogos-fin" || fin) return;
  global.fin = 1; global.meta = ${b.celdas};
  for (k = 0; k < ${partes.length}; k++) {
    local.i = paso[k] - 1;
    if (i < 0) i = 0;
    if (vuelta[k][i] != i) { reloj[k] = cuando[k][vuelta[k][i]]; paso[k] = vuelta[k][i]; }
  }
}
Plymouth.SetUpdateStatusFunction(aviso);

# ---- 50 veces por segundo
total = 0;
fun refresco() {
  for (k = 0; k < ${partes.length}; k++) {
    if (cuando[k][paso[k]] == reloj[k] && (!fin || paso[k] != 1)) { parte[k].SetImage(dibujo[k][cual[k][paso[k]]]); paso[k]++; }
    if (!fin || paso[k] > 1) reloj[k]++;                                   # en el final, la que ya está en reposo no vuelve a empezar
    if (reloj[k] == ${m.huella.bucle_ms / MS}) { reloj[k] = 0; paso[k] = 0; }
  }
  if (!arranca) return;
  if (total < 25) { global.total++; carril.SetOpacity(total / 25); }      # aparece en medio segundo: la imagen fija no la lleva
  local.va = (meta - lleno) * ${b.persigue};
  if (va > ${b.tope}) va = ${b.tope};
  if (fin && va < 0.3) va = Math.Min(0.3, meta - lleno);                   # sin la cola lenta del final
  global.lleno += va;
  local.n = Math.Int(lleno + 0.5);
  if (n != puesto) { relleno.SetImage(trozo[n]); global.puesto = n; }
  if (!fin || ultimos == 80) return;
  global.ultimos++;
  if (ultimos <= 65) return;
  local.o = (80 - ultimos) / 15;
  titulo.SetOpacity(o); firma.SetOpacity(o); carril.SetOpacity(o); relleno.SetOpacity(o);
  for (k = 0; k < ${partes.length}; k++) parte[k].SetOpacity(o);
}
Plymouth.SetRefreshFunction(refresco);
`;
fs.mkdirSync(DESTINO, { recursive: true });
fs.writeFileSync(path.join(DESTINO, "dogos.script"), guion);
fs.writeFileSync(path.join(DESTINO, "dogos.plymouth"), `[Plymouth Theme]
Name=DogOS Linux
Description=La huella de DogOS estira la palma mientras arranca el equipo
ModuleName=script

[script]
ImageDir=/usr/share/plymouth/themes/dogos
ScriptFile=/usr/share/plymouth/themes/dogos/dogos.script
`);
