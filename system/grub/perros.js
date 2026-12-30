// Toby y Charlotte para el menú de arranque: sentados de frente y felices, con la cara de invierno.
// Están pintados celda a celda: cada letra de los mapas es un color. La luz viene de arriba a la izquierda.
// Los buffers no llevan sombra en el suelo: la pone el paisaje. Uso: node perros.js salida.png
const P = require("../../theme/nucleo/pixel.js");
const hex = (h) => P.rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const TOBY = {
  k: "#121318", n: "#22252d", m: "#343841", r: "#4d535f", R: "#646b78", // negro: orejas, antifaz y lomo; r y R, borde con luz
  d: "#46484d", s: "#5f6064", g: "#7f7f7e", l: "#a5a29b", w: "#c8c4ba", W: "#dcd9cf", // del hocico oscuro a la plata
  o: "#16151a", O: "#53555e", "*": "#e6e9e4", D: "#1d1412", e: "#54321f", // trufa y ojos
  t: "#c4637a", T: "#a94f66", q: "#3a1518", c: "#3a5c98", C: "#263e70", // lengua, boca y collar
};
const CHARLOTTE = {
  0: "#4a2a1c", 1: "#6b3f26", 2: "#8a5632", 3: "#a86f42", 4: "#c08a58", 5: "#d4a470", 6: "#e6bf8c", // miel
  a: "#6d6668", b: "#8f8785", c: "#aea59f", d: "#cbc3ba", e: "#e2dbd0", f: "#f3eee4", g: "#fdfaf3",  // blanco
  r: "#a63a4c", R: "#842338", o: "#5e1626", H: "#a0706a", N: "#7c4d49", n: "#5a3433", // lazos y trufa
  A: "#544c52", // sombra de la barriga
  x: "#1d1412", y: "#33201a", m: "#6a4038", u: "#cf7288", t: "#c4637a", T: "#a94f66", v: "#b2566d", // ojos, boca y lengua
};
// En las piezas centradas cada fila es «izquierda|eje|derecha», desde el eje hacia fuera; en las demás, la fila tal cual
const mapa = (s) => s.replace(/^\n|\n$/g, "").split("\n");
function pinta(tabla, w, h, eje, ...capas) { // [mapa, y] centrada o [mapa, y, x] suelta, con x medida desde el eje; la última, delante
  const b = new P.Buf(w, h);
  for (const [m, y0, x0] of capas) m.forEach((f, y) => {
    const [izq, c, der] = f.split("|"), t = c === undefined ? f : izq + c + der, x1 = eje + (c === undefined ? x0 : -izq.length);
    [...t].forEach((k, x) => { if (k === ".") return; if (!tabla[k]) throw Error(`letra ${k} en ${f}`); b.pset(x1 + x, y0 + y, hex(tabla[k])); });
  });
  return b;
}

// ---- Toby
const TOBY_CARA = mapa(`
llg|s|gsg
rrrm...ggllg|s|gsggs...mmmr
rrmmmmnggggllg|s|gsggggsnmmmmrr
rrmmmmngwwwlggs|s|gsglwwwgnmmmmrr
rmmmmnlwwwwwlgs|s|sglwwwwlsnmmmmr
rmmmnnwwwwwwwlg|s|glwwwwwllnnmmmr
rmmnn.wlwnnnngg|s|ggnnnnllw.nnmmr
rmmn...gdn*DDgg|s|gg*DDnds...nmmr
rmn....gdnDDDgd|d|dgDDDnds....nmr
mn....gssDeDsd|d|dsDeDssg....nm
n.....gsssssdd|d|ddsssssg.....n
wwlggsmoO|O|oomsgllgs
wwwwlggmoo|o|oomggllllg
wwwwwlgdoo|o|oodgllllgg
wwwsllddo|k|oddllsllg
wwwlmlllg|k|glllmllgs
wwwwlddqq|q|qqddllggs
wwwwwlgtt|t|tTgllllgs
lwwwwwgtt|T|tTgllllg
wwwwwlgt|T|Tgllllgs
lwwlwwll|l|lgllglgs
wl.wwlw|l|lwlg.gs
l..wlw|l|lg...g
lw|l|g`);
// Cuello en sombra, collar, hombros y pecho de plata con su mancha blanca; las patas, claras y con mechones
const TOBY_CUERPO = mapa(`
nnnnnn|n|nnnnnn
nnnnnn|n|nnnnnn
nnnnnn|n|nnnnnn
cnnnnn|n|nnnnnC
mccCnnn|n|nnnCCCn
rrmgcccCC|C|CCCCCgnnn
rrmlwlgcccc|c|CCCCsggmnnn
rrmlwwllggcc|c|CCsgglggsmnn
rrmlwWwllgggW|W|Wsggglllggsmn
rmmlwWwlggsWW|W|Wwsggglllgsmn
rmnlwWWwlggsWW|W|WWsggglllggsmn
rmnlwWWwwlgssW|W|Wssggglllggsmn
rmnglwWWwlgssg|W|gdsggglllggsmn
rmnglwWWwwlgss|g|sdsgggllllgsmn
rmnsglwWWwlggs|s|ddsgggglllgssn
mnsglwwWWwlgs|d|ddsggglllggsn
mnsglwwWWwlgs|d|dnsggglllggsn
nlgglwwWwwlgd|n|ndsggglllgggs
ngwwlwwWwwlgd|n|nnsgggllggglg
nslwwlwwwwlgn|k|nnsggglllgggs
sglwlwwwlgdnk|k|knnsggllgggs
sglwwwwlgdkk|k|kknsggllggs
slwwwwlgdkk|k|kknsggllggs
slwWwwlgdkk|k|kknsglllggs
slwWwlwgdkk|k|kkdsglllggs
slwWwlwgskk|k|kkdsglllggs
sglwWwlwgskk|k|knnsglllgggs
sglwWwwlgsnn|n|nnnsglllgggs
sglwWwwlgn..|.|..ndsglllggs
sglwwWwwlg...|.|...dsglllgggs
sglwwwWwwlg...|.|...dsggllllggs
glwswwwswlg...|.|...sgdgglgdgls
ggldsgldsg...|.|...dssndssnds`);
const TOBY_ANCA_I = mapa(`
......rrrr
....rrmmmm
...rrmmmmn
..rrmmmmnn
..rmmmmnnn
.rrmmmmnnn
.rmmmmnnnn
.rmmmmnnnn
.rmmmnnnnn
.rmmmnnnnn
..mmmnnnnk
.ggsmmnnnk
glwlgsmnnk
lwwwwlgsnk
gwlgwlgssk
.gsgsgs...`);
const TOBY_ANCA_D = mapa(`
mmmm......
nnmmmm....
nnnmmmr...
nnnnmmmr..
nnnnnmmm..
nnnnnmmmr.
knnnnnmmm.
knnnnnmmm.
knnnnnmmm.
knnnnnmmn.
kknnnnmm..
kknnnsggs.
kknnsglllg
kkndgllllg
kkdsglsglg
...sdsdsd.`);
const TOBY_COLA = mapa(`
......rr
.....rrm
rrrrrmmm
mmmmmmmn
nmmmmnn.
.nnnnn..`);

// ---- Charlotte
const LAZO = ["rrR.....Rrr", "rrRR...RRrr", "rrRRoooRRrr", "RRRR.o.RRRR", "RRR..o..RRR"];
const CHARLOTTE_CARA = mapa(`
gg|f|fe
ggg|f|ffe
44ggg|f|fee43
5544fgg|f|fed4322
4454434egg|f|fed4332222
4333225544egg|f|fd45432212222
43332225555egg|f|fe554432112222
433222155556fg|f|fe654432112222
433222155665fg|f|fe566432112222
443222254335fg|f|ee533432112233
443322225gxx5fg|f|ee4gxx43211223
443322225xxx5fg|f|ee4xxx432112233
444322255xyy5fg|f|ee4xyy432112333
443322555556fg|f|fe54443321233
4332255555egg|f|ffe4443322333
43.45555egNH|N|Nnfd44332.33
4555egfnN|N|nnfed4333
455fggfn|n|nffed433
4fgggfe|m|effed43
fbgggf|m|fffebd
ffbmmm|T|mmmbed
fgfut|T|tvfe
feut|T|tvd
eet|T|vd`);
// Cuello y pechera de pelo largo, en capas de mechones; las patas, más finas que las de Toby
const CHARLOTTE_CUERPO = mapa(`
3333cccc|c|ccc2222
f444ddccc|c|ccc33322
ggff4eeccc|c|ccdd433dd
gggffffecc|c|ccdeeeddd
ggggffffdcc|c|cbceeeeddd
gggffffddcc|c|cbcdeeeddd
ggggfffffddc|c|bccdeeeeddd
ggggfffffedc|c|ccdeeeeeddd
gggffffffeed|c|cdeeeeeeddd
gggffffffffe|e|eeeeeeeeddd
gggffggffffee|e|eefeeeeedddcc
ggfffgggffffe|e|eeffeeeeddddc
ggfffgggfffee|e|eeefeeededddc
ggffefggggffee|f|eeeffeeeddeddc
ggfeefgggfffed|f|feeeffeeddeddc
gffeefgggfffde|g|feedeffeedcddc
gfeeffggffede|g|ffedeefeddcdc
gffdeffggffdef|g|ffeedefeedcddc
gfedeffgffedef|g|gfeedeeeddccdc
fedeffgffddef|g|gfeeddeeddccc
edeffgffedcef|g|ffeedcdeeddcb
cffgffedcdef|f|ffeedccdeedc
fggffedccde|f|feeddbcdeed
fggffedbacd|f|eedcabddeed
fgffedbabd|e|edcabbdeed
fgffedbaab|d|cbaabddeed
fgffedbbaa|c|aabbcdeedd
fgffedbaaA|b|Aaabcdeedc
fgffedaaAA|a|AAaacdeedc
fgffedaAAA|A|AAAacdeedc
fg6fedAAAA|A|AAAAcde6dc
fggffedA..|.|..Acdeeddc
fggfffed...|.|...cdeeeddc
fggggffed...|.|...cdeeeeddc
fgbggfbfd...|.|...cdbeedbdc
cdadedac...|.|...bcacdcab`);
const CHARLOTTE_ANCA_I = mapa(`
.....eeed
...effeed
..effeedc
.effeeddc
.effeeddc
.effeddcb
.efeeddcb
.eeeedccb
.eeeddccb
.deedddcb
..eeddccb
dffeedcbA
fggffedbA
efgefgdbA
.dcedcd..`);
const CHARLOTTE_ANCA_D = mapa(`
344......
33445....
233444...
2333444..
22333444.
22333344.
122333443
122233343
c12223333
cd1222332
bcdd2d232
bccdddd22
bbccdddd.
Abcdeeed.
Abdeffeed
Abdfedfed
..cdbdbc.`);
const CHARLOTTE_COLA = mapa(`
...gg.....
..gggg....
..ggff....
.ggggff...
.ggfffe...
gggffeeed.
ggfgffeedd
gfggffeedd
effgffeedc
.effffeddc
..deeeddcc
....dddcc.`);

// El pelo blanco acaba en una celda de sombra suave: así Charlotte se separa de la nieve sin llevar contorno
function bordea(b) {
  const claros = ["e", "f", "g"].map((k) => hex(CHARLOTTE[k])), o = new P.Buf(b.w, b.h); o.px.set(b.px);
  const fuera = (x, y) => x < 0 || y < 0 || x >= b.w || (y < b.h && !(o.get(x, y) >>> 24));
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (claros.includes(o.get(x, y))) {
    if (fuera(x + 1, y) || fuera(x, y + 1)) b.pset(x, y, hex(CHARLOTTE.c)); else if (fuera(x - 1, y) || fuera(x, y - 1)) b.pset(x, y, hex(CHARLOTTE.d));
  }
  return b;
}
const toby = () => pinta(TOBY, 44, 52, 19, [TOBY_COLA, 42, 17], [TOBY_ANCA_I, 34, -19], [TOBY_ANCA_D, 34, 10], [TOBY_CUERPO, 19], [TOBY_CARA, 0]);
const charlotte = () => bordea(pinta(CHARLOTTE, 42, 52, 23, [CHARLOTTE_COLA, 36, -23], [CHARLOTTE_ANCA_I, 35, -18], [CHARLOTTE_ANCA_D, 33, 10], [CHARLOTTE_CUERPO, 16], [CHARLOTTE_CARA, 0], [LAZO, 0, -15], [LAZO, 0, 5]));
module.exports = { toby, charlotte };
if (require.main === module) P.save(P.sheet([{ buf: charlotte(), label: "charlotte", scale: 14 }, { buf: toby(), label: "toby", scale: 14 }], { cols: 2, scale: 1 }), process.argv[2]);
