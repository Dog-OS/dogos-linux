// Toby, el perro de DogOS: mestizo de schnauzer, sal y pimienta, recién peluqueado, en varias posturas
// de descanso y una despierto. Está pintado celda a celda: cada letra de los mapas es un color de la tabla C.
// Los colores se midieron en fotos del perro de verdad. La luz viene de arriba a la izquierda.
const P = require("../nucleo/pixel.js");
const hex = (s) => s.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const C = {
  k: "#121318", n: "#22252d", m: "#343841", r: "#4d535f", R: "#646b78", // negro: lomo, cola, orejas y antifaz; r y R, borde con luz
  d: "#46484d", s: "#5f6064", g: "#7f7f7e", l: "#a5a29b", w: "#c8c4ba", W: "#dcd9cf", // del hocico oscuro a la plata; W, pecho
  o: "#16151a", O: "#53555e", "*": "#e6e9e4", D: "#1d1412", e: "#54321f", // trufa y su brillo; ojo: brillo, oscuro y castaño
  t: "#c4637a", T: "#a94f66", q: "#3a1518", c: "#3a5c98", C: "#263e70", // lengua, boca y collar
  p: "#6d5257", P: "#8d6a6d", // rosa apagado del vientre
  1: "#6e2831", 2: "#933a3c", 3: "#b55248", 4: "#cf7159", 5: "#a98d6c", 6: "#cfb48c", 7: "#ead7b2", // lana roja y crema
};
const mapa = (s) => s.replace(/^\n|\n$/g, "").split("\n").map((f) => [...f]);
const pon = (m, l) => { const c = m.map((f) => [...f]); for (const [x, y, s] of l) [...s].forEach((v, i) => (c[y][x + i] = v)); return c; }; // copia con letras cambiadas
function pinta(w, h, ...capas) { // [mapa, x, y]; la última, delante. El punto es transparente
  const b = new P.Buf(w, h);
  for (const [m, x0, y0] of capas) m.forEach((f, y) => f.forEach((c, x) => { if (c !== ".") b.pset(x0 + x, y0 + y, hex(C[c])[0]); }));
  return b;
}

// Asomado de frente: antifaz unido al hocico, cejas y barba corta, con el lomo negro a los lados
const FRENTE = mapa(`
.........................
.........gglgsgs.........
...rrmm.gglgsgggs.mmrr...
..rrmmnggglgsggggsnmmrr..
..rmmnnwwlggsggwwlnnmmr..
..mmnnwwwwlgsglwwwlnnmm..
..mmn.wlwnngsgnnwll.nmm..
..mn...gn*Dgsg*Dng...nm..
..n....gnDesdsDeng....n..
.......gssdddddssg.......
......wllgmoOomgllg......
......wwllgooogllgg......
...Rmnwwwlddkddllllnmr...
...Rmnwwwllqqqllllgnmr...
..Rmmnnwwlltttlllgnnmmr..
..rmmnnlwwltTtllggnnmmr..
..rmnnnnwllgllglgnnnnmr..
..llgnnnnlgnlgngnnnngll..
..wwllgnnnnWWWnnnnnglgs..
..lslsgnnnnnWnnnnnngsgs..`);
const BOCA = [[11, 13, "dld"], [11, 14, "wll"], [11, 15, "lll"]]; // cerrada
// Echado a la puerta, como Charlotte. La cabeza es la del menú de arranque (system/grub/perros.js), a la celda del escritorio:
// cada rasgo está donde allí. El cuerpo va aparte y detrás: pecho casi en el suelo, manos separadas y el lomo negro a la derecha
const FELIZ = mapa(`
.........llgsgsg.........
...rrm.ggllgsgsggs.mmr...
.rrmmmnggllgsgsgggnmmmrr.
.rmmmnlwwwlgsglwwwlnmmmr.
rmmmnwwwwwlgsglwwwwlsnmmr
rmmnnwwnnnggsggnnnlwnnmmr
rmmn..gn*Dggsgg*Dnd..nmmr
rmn...dnDDgdddgDDnd...nmr
.n....gsDesdddsDesg....n.
.....wwlgsnoOonsgllg.....
....wwwwlgnooongglllg....
.....wwslgdokodglslg.....
.....wwwmllgkgllmlgs.....
.....wwwwdqqqqqdllgs.....
.....wwwwlgttTglllgs.....
.....lwwwwgtTTglllg......
......lwwwwgTgllggs......
......l.wlwlllglg.s......
.........wwlwlg..........`);
const ECHADO = mapa(`
...........................
......................rrr..
...rnnnnnnnnnnnnnnnnnnmmmr.
...rmnnnnnnnnnnnnnnnnnnmmmr
..rmmnnnnnnnnnnnnnnnnnnnmmm
..rmnnnnnnnnnnnnnnnnnnnnnmm
..rmnnnnnnnnnnnnnnnnngsnnmm
..rnlnnnnnnnnnnnnnnnglgsnnm
..rnlnccnnnnnnnnnCCnglgsnnm
..rglncccccccCCCCCCnglgsnnm
..glwwlccccccCCCCCglllgsnnm
..glwwWlggWWWWWsggllggsnnm.
.glwwwlggsdWWWdssggllggsnn.
.glwwlggsdddWdddsggllggsn..
.glwwlgsn.......nsggllggs..
.lwwwlg...........sglllg...
.gsgsg.............sdgds...`);
// Recostado: la barbilla y las patas en la misma fila, las orejas vencidas y el lomo, a un lado y detrás
const RECOSTADO = mapa(`
.................................
...................rrrrrr........
................rrrmmmmmmrr......
..............rrmmmnnnnnnmmr.....
...........ngglgsgsgnnnnnnnmmr...
.......rrrngglgsgggsgnrrnnnnmr...
......rmmmnwwlggsggwwlnmmrnnnmr..
.....rmmmnwwwwlgsglwwwlnmmrnnmr..
.....rmmnnwwlnngsgnnwwlnnmmrnnmr.
....rmmnsgggn*Dgsg*Dngggsnmmrnmr.
....rmmnsdgggDesdsDegggdsnmmrnmr.
....rmnsdlwlggsdddsgglggdsnmmnmr.
....mnsgdlwwlgmoOomgllgdsgsnmnmr.
...sgnggdlwwwlgooogllwlgdggsnnnm.
.gglllgsdlwwwlddkddllwwldsgglnnn.
gwwllwgslwwlwwlllllwlwwlgsglllwwg
gwgwwlgsglwwlwwllwwlwwlgsglgwwgwg
.s.sgs....glwwglwlwlgg....sgs.s..`);
// Cabeza a tres cuartos, hacia la izquierda y con la barbilla en el suelo
const APOYADA = mapa(`
......gglgs.......
.rrmgglgsggg.rrr..
rmmnwlggsggggnmmr.
rmnnwwlgsgwwwgnmmr
mn..lwngsgwwwwnnmm
.n..gnngsgnnnwgnmm
....n*Dgsn*Dnggnm.
....gDesdnDengsnm.
...lsddddddssggnn.
..wwdoOodsglllgsn.
.wwwgoooddgllllgs.
.wwwldkdsgllllggs.
.wlwlgggllllgllgs.
..lwllgllgllglgs..`);
// Hecho una rosca, sin la cabeza: lomo, cuello con su collar, muslo, pie de plata que vuelve a la barbilla y cola
// que cierra por fuera. La cabeza va en un extremo y delante de todo, como en las roscas de verdad
const ROSCA = mapa(`
..................RRRRRRRR.............
...............RRRmmmmmmmmRRr..........
.............RRmmmnnnnnnnnmmmRr........
............RmcccccnnnnnnnnnmmmrR......
...........RccssssdcCnnnnnnnnnnmmr.....
...........rssddddddsCnnnnnggssdnmr....
...........rsddddddsssCnnngggssssdnmr..
...........sddddddddssCnngggsssssdnmr..
...........sdddddddddssCnggsssssssdnmr.
...........sdddddddddssCngggssssssdnmr.
...........nnnnnnnnnnssCnggsssssssddnmr
...........nnnnnnnnnnnnnnggssssssssdnmr
...........nnnnnnnnnnnndnnggsssssssdnmr
...........nnnnnnnnnnnsgdnngsssssssdnmr
...........nnnnnnnnnnnsggdnngssssssdnmm
............nnnnnnnnnnnsggdnnsssssddnmm
.............nnnnnnnnnnnsssdnnnssdddnmm
.............nnnnnnnnnnnnnnnnnnnllggnmm
...............lllwwwwwwwwwlllgggsnnmm.
................llwwwllllllggggssnnmm..
.................ssmmmmmmmmnnnnnnnmm...
........................nnnnnnnn.......`);
// Cabeza de la rosca a tres cuartos: el hocico baja en diagonal y la trufa descansa sobre el pie
const DIAGONAL = mapa(`
...............rRRr......
.........glsggnrmmmn.....
....rrR.glgsgggnrmmmn....
...rmmmnglggsgglnmmmn....
..rmmmnnglggsggwwnmmmn...
..rmmnnlwllggsggwnnmmn...
..rmmnlwwwwlgssgn*Dnmmn..
.rmmnngwwwnnngsdgDenlnmn.
.rmmnnsllgn*Dnsddggllgnm.
.rmmn..glggDelggdddglwln.
.rmn...gwllggllgdmoOowwl.
..n....gwwwlllllldooolwwg
.......glwwwwwlwlldkdlwlg
........glwwwwwwlwllwlwls
.........gllwwwlwwwwlllg.
..........glwglwllwlwlg..`);
// Cabeza de la rosca casi de frente, ladeada: es la de recostado, con la barbilla sobre el pie.
// Las cinco celdas grises de la derecha son pecho: separan la punta de la oreja del hueco entre la cabeza y el muslo
const LADEADA = mapa(`
...............rrRr.......
.........glsggnrmmmn......
....rrR.glgsggwlnrmmn.....
...rmmmnglgsglwwwlnmmn....
..rmmmnnglggsglwwwgnmmn...
..rmmnnlwlggsggwnnlsnmn...
..rmmnlwwwlgssgn*Dnggnmn..
.rmmnngwwnngsssgDegggsns..
.rmmnnsgn*Dnsdsggllllgnss.
.rmmn.sdgDegsddddglllwgdss
.rmn.sdwlgggdmoOogllwwgd..
..n..sdwwlggdooooglwwwld..
.....slwwwwlgdkkddlwwwlg..
.....glwwwwwllllllwlwwls..
......lwwlwwwlwwlwwlwwgd..
......sglwllwllwlgwlggd...`);
const TENDIDO = mapa(`
...........................................rr...
......................rrrrrrrrrrrr........rmm...
...................rrrmmmmmmmmmmmmrrr.....rmn...
...................cmmmmnnmmmmmnnmmmmrr..rmn....
...................mcnnnnnnmmnnnnnnmmmmrrmn.....
..................nmCnnnnnnnnmmnnnnnnnnmmnn.....
..................mlCsnnnnnnnnnnnnnnnsnnnmmr....
.................mlwlgnnnnnnnnnnnsgsggsnnnmr....
.................mlwllgnnnnnnnnnsgllgggsnnmm....
................mlwwllgsnnnnnnnsglllggggsnnm....
................mlwlllggsnnnsnnsglllgggggsnm....
................mlllgllggssnsssssgllgggggssg....
................glllgllgggsmmmsssgglllggglllgg..
...............glwllswlggs......mgsglllwwlslwgs.`);

// Jersey: tapa el lomo y el pecho. Las franjas salen del pliegue de la cadera (27, 10) y el collar es ahora el cuello vuelto
function jersey(m) {
  const c = m.map((f) => [...f]), nada = (x, y) => (m[y]?.[x] ?? ".") === ".";
  m.forEach((f, y) => f.forEach((l, x) => {
    const a = (Math.atan2(10 - y, x - 27) * 180) / Math.PI, s = x < 21 ? -1 : 1; // ángulo de la franja y lado del lomo
    if ("cC".includes(l)) c[y][x] = l === "c" ? 7 : 6;
    else if ("sd".includes(l) && y < 10 && x < 24 && ("cC".includes(m[y - 1][x]) || "cC".includes(f[x + 1]))) c[y][x] = 5;
    else if (l === "n" && x > 20 && x < 27 && y > 6 && y < 15 && (a > 150 || a < 0)) c[y][x] = 1; // el pecho, en sombra
    else if ("rRmn".includes(l) && y < 9 && a > 50 && a < 158) {
      const b = nada(x, y - 1) || nada(x + s, y) ? 0 : nada(x, y - 2) || nada(x + s, y - 1) ? 1 : y < 5 ? 2 : 3; // del borde con luz al fondo
      c[y][x] = (a < 61 || Math.abs(a - 106) < 7 ? [7, 6, 5, 5] : [4, 3, 2, 1])[b];
    }
  }));
  return c;
}
// Panza arriba: la boca y la trufa al cielo y los ojos debajo, el pecho en arco, las manos dobladas por la muñeca, una pata
// de atrás en alto (rodilla, caña y pie) y la otra en el suelo, ancha en el muslo y estrecha en el talón; la cola, detrás
const PANZA = mapa(`
..................................................lwwl........
.................................................lwwgwg.......
......................lwwwl......................wWwgwlg......
.....................lwwwwwwll...................wwwwwlg......
....................lwwwwwwwwwllg................lwwwlgs......
....................wwwllwwlgwlggd.....lwwl.......wwlgs.......
....................wwlgsllgdlgdgd....lwwwwll...lwwgs.........
....................lwlgsddddddd.....dlwwwwllglwwwlgs.........
....................wwlgggglllggsrRRrddglwwwllggwwlgs.........
............lw.l...wwwwllwwwwwwlsrRrrrdgglwwwlllwwlgs.........
.........wdwwwdwl..cCwwlwWWWWWwwwlsrrrddgglwwwllwwlgg.........
........lwwdndwwwwlccCswWWwwwwlwlwlmrrrmddgglwwwlwlgs.........
......lwwwwlslwwwwwlccCwwwlllgwsgsmmmrrrrmddggllwllgs.........
.....lwwwllrrollwwwwlcCswwwlgssdsdmmmmmrrrmmddggllgs..........
.....lwwwlooooolwWwwlccCdwwwlgdnnmmmmmmpprrmmmgsgss...........
....glwwllooooolwwwlgscCsdwwwlgnnmmmmmpPPpmmmmdsnmRRRRR.......
....gllllldooodllllgsscCgsdwwwlgnmmmmpPlwwwlmmdrrrRrrrrRRr....
....sggggggsssg*DklgsscCggsdwwwlgmmmmdlwwwwwwlrrmmmmmrrrrRR...
....sg*DkggssgnDegwwlscCllggsdwwwlgmmlwwWWwwwwlgmmmnnlwwwlrR..
....dgDegggsssgggwwwlgcCgllggsdwwwlgmlwWWwwwwwwwlgsnlwrwrwlmrR
...RrnlggsggsgglwWwlgscClglllgsdwwlgrlwwwwwwwwwwwwlgwrwwwrlnmr
..RRrlwwlgggssgllrRRrdcCglgllggsllgsrglwwwwwwwwwwwlgwwrrrwgnmr
.RRrrlwWwlgsssgsrRRrrrddsglgllggggssmdglwwwwwllgglgslwrRrwg.nm
.Rrrrmlwwlgsggsrmrrmmmnnndssgsdssdsnnmdsgglllggssdsslwwwggs...
.rmmmnnlggsssgsmmmmmmnn.nnnnnnnnnnnnnnnnnnnnnnn......gsss.....
..nnnn..ssggsssnmmmmnn........................................`);
// Ojos cerrados: solo cambian las celdas de cada ojo; (x, y) es la de arriba a la izquierda y n, su ancho
const ojos = (m, abiertos, ...l) => (abiertos ? m : pon(m, l.flatMap(([x, y, n = 2]) => [[x, y, "k".repeat(n)], [x, y + 1, "g".repeat(n)]])));

const POSES = {
  // Verano: tendido boca abajo, con la barbilla en la toalla
  estirado: (despierto) => pinta(48, 20, [TENDIDO, 0, 5], [ojos(APOYADA, despierto, [5, 6], [10, 6]), 1, 5]),
  // Verano: panza arriba, con una pata de atrás en alto
  panza: (despierto) => pinta(62, 29, [despierto ? PANZA : pon(PANZA, [[15, 17, "gk"], [6, 18, "gk"], [14, 18, "gkg"], [6, 19, "kg"]]), 0, 2]),
  // Primavera: hecho una rosca, con el hocico en diagonal sobre el pie
  rosca: (despierto, cuerpo = ROSCA) => pinta(41, 24, [cuerpo, 0, 2], [ojos(DIAGONAL, despierto, [11, 8], [17, 6]), 0, 7]),
  rosca2: (despierto, cuerpo = ROSCA) => pinta(41, 24, [cuerpo, 0, 2], [ojos(LADEADA, despierto, [9, 8], [16, 6]), 0, 7]),
  // Otoño: también en rosca, con su jersey de lana
  abrigado: (despierto) => POSES.rosca(despierto, jersey(ROSCA)),
  abrigado2: (despierto) => POSES.rosca2(despierto, jersey(ROSCA)),
  // De frente, asomado a la caseta, con la boca cerrada
  asomado: (despierto) => pinta(25, 20, [ojos(pon(FRENTE, BOCA), despierto, [9, 7], [14, 7]), 0, 0]),
  // Invierno: recostado en la puerta, con la cabeza en el suelo
  recostado: (despierto) => pinta(33, 18, [ojos(RECOSTADO, despierto, [13, 9], [18, 9]), 0, 0]),
  // De frente, como asomado, pero despierto y con la lengua fuera
  contento: () => pinta(25, 20, [FRENTE, 0, 0]),
  // Echado en la puerta de la caseta, con las manos en la nieve
  contento2: () => pinta(27, 26, [ECHADO, 0, 9], [FELIZ, 0, 0]),
};
// Al respirar, el lomo sube un píxel (se repite una fila de pelo); despierto, mueve la lengua
const LOMO = { rosca: [13, 31, 4], abrigado: [13, 31, 4], rosca2: [13, 31, 4], abrigado2: [13, 31, 4], recostado: [13, 28, 3], estirado: [21, 37, 9], panza: [19, 36, 10] };
function inspirar(s, nombre) {
  const [x0, x1, fila] = LOMO[nombre] || [0, 0, 0], b = new P.Buf(s.w, s.h); b.px.set(s.px);
  for (let x = x0; x < x1; x++) for (let y = 1; y <= fila; y++) b.pset(x, y - 1, s.get(x, y));
  if (nombre === "contento") for (const x of [11, 12, 13]) b.pset(x, 15, hex(C.l)[0]); // recoge un poco la lengua
  if (nombre === "contento2") b.pset(12, 16, hex(C.l)[0]);
  return b;
}
const hecho = {};
// "rosca" duerme; "rosca-despierto" es la misma postura con los ojos abiertos
module.exports = (nombre, aire = false) => { const [pose, ojos] = nombre.split("-"), s = (hecho[nombre] ??= POSES[pose](!!ojos)); return aire ? (hecho[nombre + "+"] ??= inspirar(s, pose)) : s; };
module.exports.POSES = Object.keys(POSES);

// Taller de volúmenes: Toby ya no lo usa, pero con él se modelan charlotte.js y los perros del menú de arranque
const K = 8, LUZ = [-0.6, -0.6, 0.5];
const { cap, ell } = P, esc = (q) => (q.e ? ell(q.x * K, q.y * K, q.rx * K, q.ry * K, q.rot) : cap(q.ax * K, q.ay * K, q.bx * K, q.by * K, q.ra * K, q.rb * K));
function reducirA(pal, g) { // cada píxel final: color medio de su celda, llevado a la paleta
  const w = g.w / K, h = g.h / K, b = new P.Buf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, s = [0, 0, 0]; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const c = g.get(x * K + i, y * K + j); if (c >>> 24) { n++; P.unpack(c).forEach((q, k) => (s[k] += q)); } }
    if (n < K * K * 0.5) continue; s = s.map((q) => q / n);
    b.pset(x, y, pal.reduce((m, p) => { const d = (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2; return d < m[0] ? [d, p] : m; }, [1e9])[1]);
  }
  return b;
}
module.exports.taller = { P, K, LUZ, hex, cap, ell, esc, reducirA };
