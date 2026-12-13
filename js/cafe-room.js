// Kaféet: alla lager som målas EN gång (bakvägg, disk, montern, glaset, bakbänken, möbler) och de små
// verktygen. Flyttat från Pixelcitys kafé (D:\GamesProjects\snabbfilen\js\jobs\jobb-kafe.js, paintBack,
// paintCounter, paintBench …) och utbyggt med lokalstegen: Kaffeluckan (sliten lucka i ett trapphus, en
// bryggrupp, två platser) och Hörnkaféet (Pixelcitys kafé), menyn på tavlan ur spelarens egen meny och
// bakbänkens nya stationer (te, sirapshyllan, vispgrädde, kanel). Ett pixelkorn: heltal, skala 1.
import { Pix, SMALL, ctxText, textW, text, mix, mul, css, hash, bayer } from './core/floor-pix.js';
import { paintOven, paintGrill, paintIceMachine, PASTRY_EXTRA, DOUGH_ICON, glassRows } from './utrustning-art.js';
import { EXTRA } from './cafe-art.js';
Object.assign(EXTRA.pastry, PASTRY_EXTRA);
Object.assign(EXTRA.icon, DOUGH_ICON);
EXTRA.glassRows = glassRows;
import { t, kr } from './i18n.js';

export const FW = 384, FH = 216, HUD_H = 18;
const WHITE = 0xffffff;
// ---------- rummets mått ----------
// disken sedd från vår sida: skivan y 84–91, framsidan (vår sida) 92–113
export const CT = { top: 84, face: 92, base: 114 };
export const CUST_Y = 92;               // gästernas fötter (bakom disken – vi ser dem från midjan och upp)
export const TIP_Y = 55;                // pratbubblornas spets (strax ovanför huvudena)
export const WORK_Y = 120;              // där baristan står vid disken
export const BENCH = { top: 182, face: 198 };  // bakbänken längst fram
export const BENCH_Y = 194;             // där baristan står vid bakbänken
export const SPOTS_BY_STAGE = { 1: [134, 184], 2: [122, 160, 198] };   // gästernas platser vid disken
const LAMPS = [103, 141, 179];          // pendellampor mellan bubblorna
export const TALK_X0 = 89, TALK_X1 = 212; // fönsterremsan mellan tavlorna (dit beställningsropen kläms)
export const STN_Y = 60;                // puffarna vid disken/maskinen
// glasmontern och dess tre fack (ett per bakverk)
export const MON = { x0: 6, x1: 86, top: 52 };
export const MON_COLS = [21, 46, 70];
// espressomaskinen: två bryggrupper, ångrör till höger; kvarnen bredvid
export const MAC = { x0: 214, x1: 318 };
export const GROUPS = [{ x: 244, sx: 257 }, { x: 288, sx: 275 }];
export const WAND = { x: 301, sx: 291 };
export const GRIND = { x: 334, sx: 347 };
export const MANO = [{ x: 258, y: 59 }, { x: 274, y: 59 }];
// bakbänkens stationer
export const DISK_X = 27, TE_X = 84, KAKAO_X = 172, GRADDE_X = 204, KANEL_X = 236, KONST_X = 291;
export const SYRUP_X = { vanilj: 110, karamell: 122, hassel: 134, pepparkaka: 146 };
// köpt utrustning: bakugnen på bakbänken (x..x+26), grillen längst till höger (x..x+22), ismaskinen där mjölkbackarna stod
export const OVEN_X = 248, GRILL_X = 356, ICE = { x: 4, y: 164, sx: 34 };
// möbler på golvet (hinder för gången)
export const RADIO = { x: 331, y: 168 };
export const CRATES = { x: 4, y: 164 }, BUCKET = { x: 356, y: 178 }, RACK = { x: 104, y: 163 };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ======================= små målarverktyg =======================
// Kaffeluckans slitna version av ett lager: grönmålade ytor blir gulnad, nött plywood och allt får lite smuts
export function wornify(cv, seed = 1) {
  const x2 = cv.getContext('2d'), im = x2.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], px = (i >> 2) % cv.width, py = ((i >> 2) / cv.width) | 0;
    let L = 0.3 * r + 0.59 * g + 0.11 * b;
    if (g > r + 6 && g >= b) {
      L = L * 1.45 + 18;
      d[i] = Math.min(255, L * 1.18); d[i + 1] = Math.min(255, L * 1.0); d[i + 2] = Math.min(255, L * 0.72);
    }
    const n = hash(px >> 1, py >> 1, seed) > 0.9 ? 0.86 : 1;
    d[i] *= n; d[i + 1] *= n; d[i + 2] *= n;
  }
  x2.putImageData(im, 0, 0);
  return cv;
}
// färg med lätt brus (hash + bayer) → levande ytor utan platta fält
function jit(c, x, y, s = 0, amt = 0.08) {
  const n = (hash(x, y, s) - 0.5) * amt + (bayer(x, y) - 0.5) * amt * 0.4;
  return n >= 0 ? mix(c, WHITE, n) : mix(c, 0, -n);
}
// kvantiserad gradient med bayer-dither (3–4 toner i stället för mjuk övergång)
function qmix(a, b, f, x, y, steps = 4) {
  const q = Math.floor(clamp(f, 0, 1) * steps + bayer(x, y)) / steps;
  return mix(a, b, clamp(q, 0, 1));
}
function area(P, x, y, w, h, fn) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = fn(x + i, y + j, i, j);
    if (c !== null && c !== undefined) P.px(x + i, y + j, c);
  }
}
function rows(P, x, y, w, cols) { cols.forEach((c, i) => { if (c !== null) P.hl(x, y + i, w, c); }); }
// blankt stål: 12 kolumner från skugga via högdager till skugga
const CHROME = [0x4a525c, 0x6a747e, 0x98a2ae, 0xc4ccd4, 0xeef3f6, 0xffffff, 0xdce4ea, 0xb4bec8, 0x98a2ae, 0x8e98a4, 0x7a848e, 0x5a646e];
const chromeAt = (i, w) => CHROME[clamp(Math.floor((i / w) * CHROME.length), 0, CHROME.length - 1)];
// mässing: ljus uppe till vänster
const BRASS = [0xfff0a8, 0xf0d27a, 0xd4b050, 0xb08a34, 0x7a5c1e];
// lövklump: ljus uppe till vänster, taggig kant
function leaves(P, cx, cy, rx, ry, seed, dark, midc, light, dens = 0.55) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d > 1) continue;
    const h = hash(x, y, seed);
    if (d > 0.72 && h > dens) continue;
    const l = ((cx - x) / rx + (cy - y) / ry) * 0.45 + (h - 0.5) * 0.9;
    P.px(x, y, l > 0.35 ? light : l > -0.25 ? midc : dark);
  }
}
function brickPx(X, Y, base, seed, opt = {}) {
  const bw = opt.bw || 8, bh = opt.bh || 4;
  const row = Math.floor(Y / bh), ry = Y - row * bh;
  const xx = X + (row & 1 ? bw >> 1 : 0) + 64, col = Math.floor(xx / bw), rx = xx - col * bw;
  const mortar = opt.mortar ?? mix(base, 0xcfc4b0, 0.5);
  if (ry === bh - 1 || rx === bw - 1) return jit(mortar, X, Y, seed + 1, 0.1);
  const h = hash(col, row, seed);
  let c = h > 0.66 ? mix(base, 0xc8764e, 0.24) : h < 0.25 ? mix(base, 0x4a2418, 0.28) : base;
  if (hash(col, row, seed + 7) > 0.93) c = mix(c, 0x2a2a2a, 0.3);
  if (ry === 0) c = mix(c, WHITE, 0.12);
  if (rx === bw - 2) c = mul(c, 0.84);
  return jit(c, X, Y, seed, 0.08);
}
// rund skiva (klocka, manometer): fn(x, y, d, dx, dy) per pixel inom radien
function disc(P, cx, cy, r, fn) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d <= r) { const c = fn(x, y, d, dx, dy); if (c !== null && c !== undefined) P.px(x, y, c); }
  }
}
// liten pixelkarta ('#' = tänd) i en färg
function glyph(P, map, x, y, c, a = 1) {
  map.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') P.px(x + i, y + j, c, a); });
}
function glyphCtx(ctx, map, x, y, color) {
  ctx.fillStyle = color;
  map.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i, y + j, 1, 1); });
}
// mässingsskylt med text (och ev. stegikon) – stationernas namnbrickor
function brassPlate(P, cx, y, label, icon) {
  const tw = textW(SMALL, label) + (icon ? 7 : 0), w = tw + 6, x = cx - (w >> 1);
  P.rect(x, y, w, 9, 0x3a2810);
  area(P, x + 1, y + 1, w - 2, 7, (X, Y, i, j) => jit(j === 0 ? 0xfff0a8 : j === 6 ? 0x9a7428 : qmix(0xf0d27a, 0xc49a3c, j / 6, X, Y, 3), X, Y, 91, 0.05));
  P.px(x + 1, y + 1, 0x7a5c1e); P.px(x + w - 2, y + 1, 0x7a5c1e);
  let tx = x + 3;
  if (icon) { glyph(P, ICONS[icon], tx, y + 2, 0x3a2810); tx += 7; }
  text(P, SMALL, label, tx, y + 2, 0x3a2810);
}

// ======================= små ikoner (krita, skyltar) =======================
const ICONS = {
  mala: ['.##..', '#.##.', '##.##', '.##.#', '..##.'],   // kaffeböna
  brygg: ['..#..', '.###.', '#####', '#####', '.###.'],  // droppe
  anga: ['#..#.', '.#..#', '#..#.', '.#..#', '#..#.'],   // ånga
  konst: ['.#.#.', '#####', '#####', '.###.', '..#..'],  // hjärta
  kakao: ['####.', '#####', '####.', '####.', '.##..'],  // mugg
  disk: ['..#..', '..#..', '.#.#.', '#...#', '.###.'],   // droppe i ho
  te: ['..#..', '..#..', '.###.', '.#.#.', '.###.'],     // tepåse
  sirap: ['.#...', '.#...', '###..', '#.#..', '###..'],  // flaska med pump
  gradde: ['..#..', '.###.', '#####', '.###.', '.#.#.'], // gräddtopp
  kanel: ['#....', '.##..', '..##.', '...##', '....#'],  // kanelstång
  ugn: ['#####', '#...#', '#.#.#', '#...#', '#####'],    // ugnslucka
  toast: ['.###.', '#####', '#.#.#', '#####', '#####'],  // brödskiva
  is: ['##.##', '##.##', '.....', '##.##', '##.##'],     // isbitar
};
const ICON_CHALK = { mala: 0xe8b888, brygg: 0xd8a070, anga: 0xd8ecf4, konst: 0xf6a0c0, kakao: 0xd09a70, te: 0x8ad8c0, gradde: 0xfffaf0, kanel: 0xd88a4a };
const NOTE = ['.##', '.#.', '.#.', '##.', '##.'];     // noten från radion

function needle(ctx, cx, cy, p) {
  const a = (-135 + 270 * clamp(p, 0, 1)) * Math.PI / 180;
  ctx.fillStyle = '#1e1a1c';
  for (let r = 1; r <= 3; r++) ctx.fillRect(cx + Math.round(Math.sin(a) * r), cy - Math.round(Math.cos(a) * r), 1, 1);
  ctx.fillStyle = '#d9433b'; ctx.fillRect(cx, cy, 1, 1);
}
// mjölkkanna i stål (7×7); tilt 1 = lutad för att hälla
function drawPitcher(ctx, x, y, tilt) {
  const m = tilt
    ? ['...hhh.', '..hSSSs', '.hSSSSs', 'hSSSSs.', 'SSSSs..', '.sss...', '.......']
    : ['hhhhhS.', 'hSSSSsS', 'hSSSSs.', 'hSSSSs.', 'hSSSSs.', 'SSSSSs.', '.sssss.'];
  const pal = { h: '#ffffff', S: '#c4ccd4', s: '#6a747e' };
  m.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x + i, y + j, 1, 1); } } });
}

// ======================= lagren (målas en gång) =======================
// Bakväggen: tak, tegel, fönster mot gatan, pendellampor, griffeltavlor, klocka
// och gästernas golv. Allt som ligger bakom gästerna.
function paintBackCafe(menu, pastries) {
  const P = new Pix(FW, FH);
  // ---- taket: mörka brädor och bjälkar (syns svagt under HUD:en) ----
  area(P, 0, 0, FW, 19, (X, Y) => {
    let c = qmix(0x221409, 0x3a2515, Y / 19, X, Y, 3);
    if (Y % 6 === 5) c = mul(c, 0.7);
    const b = (X + 24) % 64;
    if (b < 6) c = b === 0 ? 0x5e3d25 : b === 5 ? 0x160c06 : mix(0x4e311d, 0x2e1c10, b / 5);
    return jit(c, X, Y, 1, 0.1);
  });
  rows(P, 0, 19, FW, [0xf6ead0, 0xb8a47e]);
  // ---- tegelväggen ----
  area(P, 0, 21, FW, 29, (X, Y) => brickPx(X, Y, 0x9a4834, 5, { mortar: 0x5c3c2e }));
  P.darken(0, 21, FW, 1, 0.55); P.darken(0, 22, FW, 1, 0.8);
  // ---- mässingslist och grönmålad bröstpanel med speglar ----
  rows(P, 0, 50, FW, [0xf0d27a, 0xa8842e]);
  area(P, 0, 52, FW, 12, (X, Y, i, j) => {
    const k = X % 32;
    let c = jit(0x2f5b46, X, Y, 7, 0.06);
    if (k === 0) c = 0x1c3a2c; else if (k === 1) c = 0x4f8468;
    else if (k >= 4 && k <= 28 && j >= 2 && j <= 9) {
      if (j === 2 || k === 4) c = 0x1c3a2c; else if (j === 9 || k === 28) c = 0x5a9474;
      else c = jit(0x2a5240, X, Y, 8, 0.05);
    }
    if (j === 0) c = mul(c, 0.7);
    return c;
  });
  rows(P, 0, 64, FW, [0x14281e, 0x0e1c14]);
  // ---- gästgolvet: svartvita rutor, i skugga bakom disken ----
  area(P, 0, 66, FW, 18, (X, Y, i, j) => {
    const q = ((X / 6) | 0) + ((j / 3) | 0);
    let c = q & 1 ? 0x2c2622 : 0xd6cab2;
    c = mul(c, 0.66 + j * 0.014);
    return jit(c, X, Y, 9, 0.06);
  });
  P.darken(0, 66, FW, 1, 0.5); P.darken(0, 67, FW, 1, 0.75);
  // ---- fönstren mot gatan ----
  paintWindow(P, 92, 24, 56, 24, 3);
  paintWindow(P, 154, 24, 56, 24, 11);
  // ---- griffeltavlorna ----
  paintFikaBoard(P, 5, 21, 81, 27, pastries, false);
  paintCoffeeBoard(P, 216, 21, 137, 27, menu, false);
  // hängande pothos i en ampel mellan fönstret och tavlan (rankorna följer
  // tavlans ram ner mot mässingslisten – de skymmer aldrig kritan)
  P.vl(214, 19, 3, 0x2a1e14);
  area(P, 210, 22, 9, 4, (X, Y, i, j) => (j === 0 ? 0xe8a070 : i === 0 ? 0xd88a5c : i === 8 ? 0x6a3418 : j === 3 ? 0x7a3a22 : jit(0xb86a44, X, Y, 301, 0.08)));
  leaves(P, 214, 22, 6, 3, 299, 0x2a5a26, 0x4a8a3a, 0x7cc05a, 0.6);
  for (let i = 0; i < 12; i++) {
    const vx = 213 + [0, 1, -1, 1, 0, 2, 1, -1, 0, 1, 2, 0][i], vy = 27 + i * 2 + (i % 2);
    leaves(P, vx, vy, 2.2, 1.6, 300 + i, 0x2a5a26, 0x4a8a3a, 0x7cc05a, 0.7);
  }
  for (let i = 0; i < 5; i++) leaves(P, 209 - (i >> 1), 28 + i * 3, 1.8, 1.4, 320 + i, 0x2a5a26, 0x4a8a3a, 0x7cc05a, 0.7);
  // ---- klockan och hyllan med koppar till höger ----
  paintClock(P, 367, 30);
  paintCupShelf(P, 355, 45);
  // ---- pendellampor med varmt ljus ----
  for (const lx of LAMPS) paintLamp(P, lx);
  for (const lx of LAMPS) P.ell(lx + 0.5, 42, 24, 17, 0xffd48a, 0.2);
  P.ell(46, 44, 40, 14, 0xffd48a, 0.1);
  P.ell(290, 44, 70, 14, 0xffd48a, 0.1);
  // ---- baristans golv: ekplank med gummimatta framför maskinen ----
  area(P, 0, CT.base, FW, FH - CT.base, (X, Y, i, j) => {
    const row = (j / 6) | 0, off = (row * 37) % 60, seam = (X + off) % 60 === 0;
    const plank = hash(((X + off) / 60) | 0, row, 71);
    let c = plank > 0.66 ? 0xb07a48 : plank > 0.33 ? 0xa06c3c : 0xba8450;
    if (j % 6 === 5) c = mul(c, 0.72);
    else if (j % 6 === 0) c = mix(c, WHITE, 0.1);
    if (seam) c = mul(c, 0.7);
    const grain = Math.sin((X + row * 13) * 0.35 + Math.sin(X * 0.07 + row) * 3);
    if (grain > 0.9) c = mul(c, 0.9);
    return jit(c, X, Y, 72, 0.06);
  });
  P.darken(0, CT.base, FW, 1, 0.45); P.darken(0, CT.base + 1, FW, 2, 0.7); P.darken(0, CT.base + 3, FW, 2, 0.86);
  // gummimattan (svart med hål i bikupemönster)
  area(P, 222, 124, 112, 16, (X, Y, i, j) => {
    const edge = i === 0 || j === 0 || i === 111 || j === 15;
    if (edge) return j === 0 || i === 0 ? 0x4a4a50 : 0x141416;
    const hole = ((i + (((j / 2) | 0) & 1 ? 2 : 0)) % 4 === 1) && j % 2 === 1;
    return hole ? 0x6a4a30 : jit(0x2a2a30, X, Y, 73, 0.1);
  });
  P.darken(222, 140, 112, 1, 0.7);
  // golvbrunn
  P.rect(186, 150, 8, 4, 0x6a747e); P.box(186, 150, 8, 4, 0x3a4048);
  for (let i = 1; i < 7; i += 2) P.vl(186 + i, 151, 2, 0x22262c);
  // varma ljuspölar från taket
  for (const lx of [60, 170, 280]) P.ell(lx, 158, 58, 24, 0xffe0a0, 0.1);
  return P.flush();
}

// Kaffeluckan: en trång lucka i ett gammalt trapphus. Flagnande puts, en naken glödlampa, rör i taket,
// kartongskyltar med tusch, ett galler för ett litet fönster och slitet linoleum. Samma mått som kaféet
// (disken, bänken och golvet ligger där de ligger), så att köket fungerar likadant.
function paintBackKiosk(menu, pastries) {
  const P = new Pix(FW, FH);
  // taket: betong med ett rostigt rör och en kabel
  area(P, 0, 0, FW, 19, (X, Y) => jit(qmix(0x2a2622, 0x3e3832, Y / 19, X, Y, 3), X, Y, 2, 0.12));
  rows(P, 0, 11, FW, [0x8a5a3a, 0xb07a52, 0x6a3e26, 0x3a2216]);
  for (let x = 40; x < FW; x += 90) P.rect(x, 10, 3, 6, 0x5a3a26);
  rows(P, 0, 19, FW, [0x9a9488, 0x5a564e]);
  // väggen: gulgrå puts med sprickor, flagor och fuktfläckar
  area(P, 0, 21, FW, 43, (X, Y, i, j) => {
    let c = jit(qmix(0xc8bc96, 0xa89c78, j / 43, X, Y, 3), X, Y, 3, 0.1);
    const flake = hash(X >> 3, Y >> 2, 4);
    if (flake > 0.9) c = mix(c, 0x8a8a7a, 0.45);                      // där färgen flagnat
    if (flake > 0.9 && hash(X, Y, 5) > 0.7) c = mix(c, 0x6a6a5e, 0.4);
    const damp = Math.hypot((X - 300) / 50, (Y - 64) / 26);
    if (damp < 1 && bayer(X, Y) < (1 - damp) * 0.7) c = mix(c, 0x7a6a48, 0.35);   // fuktfläck nere i hörnet
    return c;
  });
  // sprickor
  for (const [x0, y0, len, sd] of [[58, 24, 18, 1], [250, 30, 14, 2], [352, 22, 20, 3]]) {
    let x = x0;
    for (let k = 0; k < len; k++) { P.px(x, y0 + k, 0x6a604a); if (hash(k, sd, 6) > 0.6) x += hash(k, sd, 7) > 0.5 ? 1 : -1; }
  }
  // brun bröstpanel med skavda kanter
  rows(P, 0, 50, FW, [0x6a4a2e, 0x3a2414]);
  area(P, 0, 52, FW, 12, (X, Y, i, j) => {
    let c = jit(0x7a5434, X, Y, 8, 0.08);
    if (hash(X >> 2, Y >> 1, 9) > 0.85) c = mix(c, 0xb8a888, 0.5);
    if (j === 0) c = mul(c, 0.75);
    return c;
  });
  rows(P, 0, 64, FW, [0x2a1a10, 0x1a100a]);
  // gästernas golv: grått linoleum med slitna fläckar
  area(P, 0, 66, FW, 18, (X, Y, i, j) => {
    let c = mul(jit(0x8a8878, X, Y, 10, 0.08), 0.66 + j * 0.014);
    if (Math.hypot((X - 160) / 70, (j - 10) / 8) < 1 && bayer(X, Y) > 0.5) c = mul(c, 0.9);
    return c;
  });
  P.darken(0, 66, FW, 1, 0.5); P.darken(0, 67, FW, 1, 0.75);
  // ett litet fönster högt upp med galler (gatan utanför)
  const wx = 150, wy = 26, ww = 30, wh = 16;
  P.rect(wx - 2, wy - 2, ww + 4, wh + 4, 0x3a3630);
  area(P, wx, wy, ww, wh, (X, Y, i, j) => (j < 6 ? qmix(0xb8c8d0, 0x8aa0ac, j / 6, X, Y, 3) : j < 12 ? jit(0x9a9080, X, Y, 11, 0.1) : jit(0x6a6660, X, Y, 12, 0.1)));
  for (let x = wx + 3; x < wx + ww; x += 5) P.vl(x, wy, wh, 0x2a2622);
  P.hl(wx, wy + 8, ww, 0x2a2622);
  for (let j = 0; j < wh; j++) if ((j + wx) % 7 === 0) P.px(wx + 1 + j, wy + j, 0xf4fbff, 0.35);
  // tavlorna: kartong med tusch
  paintFikaBoard(P, 6, 24, 70, 24, pastries, true);
  paintCoffeeBoard(P, 220, 22, 132, 27, menu, true);
  // anslagstavla med lappar mellan fönstret och tavlan
  area(P, 92, 28, 46, 18, (X, Y, i, j) => (i === 0 || j === 0 || i === 45 || j === 17 ? 0x6a4a2a : jit(0xb88a56, X, Y, 13, 0.14)));
  for (const [nx, ny, nc, nw, nh] of [[95, 30, 0xfaf6ee, 12, 10], [110, 31, 0xf6e88a, 10, 9], [123, 29, 0xb8e0f0, 12, 12], [99, 39, 0xf4c0c8, 11, 6]]) {
    P.rect(nx, ny, nw, nh, nc); P.hl(nx, ny + nh - 1, nw, mul(nc, 0.85));
    for (let k = 2; k < nh - 2; k += 2) P.hl(nx + 2, ny + k, nw - 4 - (k % 3), 0x6a6a7a, 0.6);
    P.px(nx + (nw >> 1), ny + 1, 0xd9433b);
  }
  // klockan (billig plastklocka) och en hylla med pappmuggar
  paintClock(P, 367, 30);
  rows(P, 355, 45, 27, [0x8a8478, 0x5a564e, 0x3a3630]);
  for (let k = 0; k < 3; k++) for (let m = 0; m < 4; m++) { P.hl(357 + k * 8, 44 - m, 6, m % 2 ? 0xc89a6a : 0xb8864e); P.px(362 + k * 8, 44 - m, 0x8a5a30); }
  // en naken glödlampa på sladd mitt i taket, och ett lysrör som surrar över maskinen
  P.vl(160, 19, 9, 0x1e1e22);
  P.rect(158, 28, 5, 2, 0x5a5048); P.rect(158, 30, 5, 4, 0xfff4c0); P.px(159, 31, 0xffffff); P.hl(159, 34, 3, 0xf0d890);
  P.ell(160, 40, 40, 20, 0xffe8a0, 0.14);
  P.rect(236, 19, 64, 3, 0x6a6a72); P.hl(238, 21, 60, 0xdce8f0);
  // baristans golv: nött plastmatta med fläckar
  area(P, 0, CT.base, FW, FH - CT.base, (X, Y, i, j) => {
    let c = (((X >> 3) + (j >> 3)) & 1) ? 0x8a7a62 : 0x9a8a70;
    if (hash(X >> 2, Y >> 2, 14) > 0.92) c = mul(c, 0.82);
    const st = Math.hypot((X - 250) / 30, (Y - 150) / 10);
    if (st < 1 && bayer(X, Y) < (1 - st)) c = mix(c, 0x5a3a20, 0.3);      // kaffefläck
    return jit(c, X, Y, 15, 0.07);
  });
  P.darken(0, CT.base, FW, 1, 0.45); P.darken(0, CT.base + 1, FW, 2, 0.7); P.darken(0, CT.base + 3, FW, 2, 0.86);
  P.ell(160, 156, 80, 26, 0xffe0a0, 0.08);
  return P.flush();
}
export function paintBack(stage, menu, pastries) { return stage === 1 ? paintBackKiosk(menu, pastries) : paintBackCafe(menu, pastries); }

function paintWindow(P, x, y, w, h, seed) {
  // ram: mörkgrön med guldlist
  P.rect(x - 3, y - 3, w + 6, h + 5, 0x1c3a2c);
  P.rect(x - 2, y - 2, w + 4, h + 3, 0x2f5b46);
  P.hl(x - 2, y - 2, w + 4, 0x4f8468);
  P.box(x - 1, y - 1, w + 2, h + 2, 0xc9a44a);
  // utsikten: markisen, himlen, huset mittemot, trottoaren
  area(P, x, y, w, h, (X, Y, i, j) => {
    const stripe = ((X + 1) >> 2) & 1;
    if (j < 3) return mul(stripe ? 0xf4efe4 : 0xc8323a, j === 0 ? 0.8 : 1);
    if (j === 3) return (X & 3) === 1 || (X & 3) === 2 ? mul(stripe ? 0xd8d0c0 : 0x9a2028, 1) : qmix(0xcfe8f4, 0xa4d0ea, 0.1, X, Y, 3);
    if (j < 6) return qmix(0xcfe8f4, 0xa4d0ea, (j - 3) / 3, X, Y, 3);
    // huset mittemot: gul puts med fönster
    let c = jit(0xe4cc9e, X, Y, 21 + seed, 0.07);
    const wx = (X + seed * 3) % 14, wy = j - 8;
    if (wx >= 3 && wx < 9 && wy >= 0 && wy < 7) {
      c = wx === 3 || wx === 8 || wy === 0 || wy === 6 ? 0xfaf4e8 : qmix(0x5a7a98, 0x2c3a4c, wy / 6, X, Y, 2);
      if (wx === 6 && wy > 0 && wy < 6) c = 0xfaf4e8;
    }
    if (j === 6) c = 0xb8a482;
    if (j >= 16) c = j === 16 ? 0x8a8478 : jit(0xb4aea4, X, Y, 22, 0.1);
    return c;
  });
  // ett träd på gatan i ena fönstret
  if (seed > 5) { leaves(P, x + 10, y + 9, 9, 6, 40 + seed, 0x2e6a2a, 0x4f9a3a, 0x7fc85a, 0.6); P.rect(x + 9, y + 14, 2, 6, 0x5a3a24); }
  else { P.rect(x + 44, y + 6, 1, 12, 0x2a3036); P.rect(x + 42, y + 5, 5, 2, 0x2a3036); P.px(x + 44, y + 7, 0xfff2b0); }
  // spröjs
  P.vl(x + (w >> 1), y, h, 0x1c3a2c); P.vl(x + (w >> 1) + 1, y, h, 0x4f8468);
  // glasreflex
  for (let j = 0; j < 14; j++) for (let i = 0; i < w; i++) {
    const s = ((((x + i + seed) * 2 - (y + j) * 3) % 44) + 44) % 44;
    const a = s < 3 ? 0.28 : s === 8 ? 0.14 : 0;
    if (a) P.px(x + i, y + j, 0xf4fbff, a);
  }
  // spetsgardin på mässingsstång (nedre halvan)
  const cy = y + 13;
  P.hl(x - 2, cy, w + 4, 0xf0d27a); P.hl(x - 2, cy + 1, w + 4, 0x8a6a28);
  P.px(x - 3, cy, 0xfff0a8); P.px(x + w + 2, cy, 0xfff0a8);
  area(P, x, cy + 2, w, h - 15, (X, Y, i, j) => {
    const fold = i % 5;
    let c = fold === 4 ? 0xd8cfbe : fold === 0 ? 0xfffcf4 : 0xf2ecde;
    if ((i + j) % 4 === 0 && j > 1 && j < h - 17) c = mix(c, 0xb8ad98, 0.35);   // spetsmönster
    if (j === 0 && i % 3 === 1) c = 0xd8cfbe;
    return c;
  });
  // fönsterbänk med små suckulenter
  rows(P, x - 3, y + h, w + 6, [0xf2e6cc, 0xa89878]);
  for (const [px, pc] of [[x + 6, 0xb86a44], [x + w - 12, 0xe8e2d6]]) {
    P.rect(px, y + h - 4, 5, 4, pc); P.hl(px, y + h - 4, 5, mix(pc, WHITE, 0.3)); P.vl(px + 4, y + h - 3, 3, mul(pc, 0.7));
    leaves(P, px + 2.5, y + h - 6, 3.2, 2.4, px, 0x3a7a4a, 0x5aa86a, 0x9ad89a, 0.8);
  }
}

function paintLamp(P, lx) {
  P.vl(lx, 19, 7, 0x2a1e14);
  P.rect(lx - 1, 25, 3, 1, 0x8a6a28);
  const shade = [[26, 2], [27, 3], [28, 4], [29, 4]];
  for (const [yy, hw] of shade) for (let x = lx - hw; x <= lx + hw; x++) {
    const tt = (x - (lx - hw)) / (hw * 2);
    P.px(x, yy, yy === 26 ? 0xfff0a8 : BRASS[clamp(Math.floor(tt * 4.2 + (yy - 27) * 0.3), 0, 4)]);
  }
  P.hl(lx - 4, 30, 9, 0x5a4214);
  P.hl(lx - 2, 31, 5, 0xffe89a); P.px(lx, 31, 0xffffff); P.px(lx, 32, 0xfff4c0);
}

// kritbokstäver: lätt ojämna (en pixel i taget med lite alfa)
function chalk(P, s, x, y, c, seed = 0) {
  let n = 0;
  const pts = [];
  text({ px: (px, py) => pts.push([px, py]) }, SMALL, s, x, y, c);
  for (const [px, py] of pts) P.px(px, py, c, 0.78 + hash(px, py, seed + n++) * 0.22);
}
function boardFrame(P, x, y, w, h) {
  P.darken(x + 2, y + h, w, 2, 0.7); P.darken(x + w, y + 2, 2, h - 1, 0.72);
  area(P, x, y, w, h, (X, Y, i, j) => {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j);
    if (e === 0) return 0x2e1a0c;
    if (e === 1) return jit(i === 1 || j === 1 ? 0xa0703e : 0x5e3a1e, X, Y, 41, 0.08);
    let c = jit(0x283029, X, Y, 42, 0.12);
    if (hash(X >> 1, Y, 43) > 0.9) c = mix(c, 0x9aa89e, 0.16);
    if ((X + Y * 2) % 23 === 0 && hash(X, Y, 44) > 0.5) c = mix(c, 0x9aa89e, 0.1);   // gamla kritsvep
    return c;
  });
}
// stegets tecken på tavlan: bas, mjölk, sirap, topping
const STEP_GLYPH = { bonor: 'mala', kakao: 'kakao', te: 'te', milk: 'anga', konst: 'konst', gradde: 'gradde', kanel: 'kanel' };
function paintFikaBoard(P, x, y, w, h, pastries, kiosk) {
  if (kiosk) cardboard(P, x, y, w, h); else boardFrame(P, x, y, w, h);
  const ink = kiosk ? 0x2a1a10 : 0xf2eee4, gold = kiosk ? 0xb8281e : 0xf6d86a;
  const title = t('FIKA');
  chalk(P, title, x + (w >> 1) - (textW(SMALL, title) >> 1), y + 2, gold, 1);
  glyph(P, ['#.#', '###', '.#.'], x + (w >> 1) - 16, y + 3, 0xf6a0c0, 0.9);
  glyph(P, ['#.#', '###', '.#.'], x + (w >> 1) + 13, y + 3, 0xf6a0c0, 0.9);
  pastries.slice(0, kiosk ? 2 : 3).forEach((p, i) => {
    const ry = y + 9 + i * (kiosk ? 7 : 6), price = kr(p.price);
    const maxW = w - 9 - textW(SMALL, price);
    let nm = t(p.name).toUpperCase(); while (nm.length > 1 && textW(SMALL, nm) > maxW) nm = nm.slice(0, -1);
    chalk(P, nm, x + 3, ry, ink, 10 + i);
    chalk(P, price, x + w - 3 - textW(SMALL, price), ry, gold, 20 + i);
  });
}
// Menyn på tavlan: spelarens egna drycker med nummer, recept i stationernas tecken och pris
function paintCoffeeBoard(P, x, y, w, h, menu, kiosk) {
  if (kiosk) cardboard(P, x, y, w, h); else boardFrame(P, x, y, w, h);
  const ink = kiosk ? 0x2a1a10 : 0xf2eee4, gold = kiosk ? 0xb8281e : 0xf6d86a, dots = kiosk ? 0x8a7050 : 0x8a948c;
  const lines = Math.max(1, Math.floor((h - 3) / 6)), list = menu.slice(0, lines);
  list.forEach((d, i) => {
    const ry = y + 2 + i * (list.length <= 3 ? 8 : 6) + (list.length <= 3 ? 2 : 0), price = kr(d.price);
    chalk(P, String(i + 1), x + 3, ry, gold, 29 + i);
    const nm = d.name.toUpperCase(), maxW = w - 54 - textW(SMALL, price);
    let n2 = nm; while (n2.length > 1 && textW(SMALL, n2) > maxW) n2 = n2.slice(0, -1);
    chalk(P, n2, x + 9, ry, ink, 30 + i);
    // receptet med stationernas tecken (högerjusterat före priset)
    const steps = [STEP_GLYPH[d.base], d.milk && 'anga', d.syrup && 'sirap', d.top && STEP_GLYPH[d.top]].filter(Boolean);
    let sx = x + w - 5 - textW(SMALL, price) - steps.length * 7;
    for (let px = x + 10 + textW(SMALL, n2) + 1; px < sx - 1; px += 2) P.px(px, ry + 4, dots, 0.8);
    steps.forEach((st) => { glyph(P, ICONS[st], sx, ry, st === 'sirap' ? 0xf0c060 : ICON_CHALK[st] ?? ink, 0.95); sx += 7; });
    chalk(P, price, x + w - 3 - textW(SMALL, price), ry, gold, 40 + i);
  });
}
// Kaffeluckans tavlor: brun kartong med tejp, texten i tusch
function cardboard(P, x, y, w, h) {
  P.darken(x + 2, y + h, w, 1, 0.7); P.darken(x + w, y + 2, 1, h - 1, 0.72);
  area(P, x, y, w, h, (X, Y, i, j) => {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j);
    if (e === 0) return 0x7a5428;
    let c = jit(0xc89a62, X, Y, 45, 0.1);
    if ((j % 3) === 1 && hash(X >> 3, Y, 46) > 0.4) c = mul(c, 0.95);   // wellpappens ränder
    if (hash(X >> 2, Y >> 2, 47) > 0.93) c = mix(c, 0x8a6a40, 0.3);   // fläckar
    return c;
  });
  for (const tx of [x + 3, x + w - 9]) { P.rect(tx, y - 1, 6, 3, 0xe8e0c8, 0.85); P.hl(tx, y + 1, 6, 0xc8c0a8, 0.8); }
}
function paintClock(P, cx, cy) {
  P.ell(cx + 2, cy + 2, 10, 10, 0x1a0e08, 0.4);
  disc(P, cx, cy, 9.2, (X, Y, d, dx, dy) => {
    if (d > 8.2) return 0x2a1a0c;
    if (d > 6.9) return dx + dy < -2 ? 0xfff0a8 : dx + dy > 3 ? 0x8a6a28 : 0xd4b050;
    return jit(dx + dy > 5 ? 0xe8dfcc : 0xf6efe0, X, Y, 61, 0.03);
  });
  for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) P.px(cx + dx, cy + dy, 0x2a2018);
  for (const [dx, dy] of [[3, -5], [5, -3], [5, 3], [3, 5], [-3, 5], [-5, 3], [-5, -3], [-3, -5]]) P.px(cx + dx, cy + dy, 0xa89878);
}
function paintCupShelf(P, x, y) {
  // hylla med konsoler och fyra koppar på rad
  rows(P, x, y, 27, [0xa0703e, 0x6a4424, 0x3a2010]);
  P.darken(x, y + 3, 27, 1, 0.7);
  for (const bx of [x + 3, x + 22]) { P.vl(bx, y + 3, 3, 0x2a1a10); P.px(bx + 1, y + 3, 0x2a1a10); }
  const cols = [0xf4f1ea, 0x4f8468, 0xcf3a3a, 0xf0d27a];
  cols.forEach((c, i) => {
    const cx = x + 2 + i * 6;
    P.rect(cx, y - 4, 4, 4, c); P.hl(cx, y - 4, 4, mix(c, WHITE, 0.4)); P.vl(cx + 3, y - 3, 3, mul(c, 0.72));
    P.px(cx + 4, y - 3, mul(c, 0.8)); P.px(cx + 4, y - 2, mul(c, 0.65));
    P.hl(cx, y - 5, 4, mul(c, 0.6));
  });
}

// Disken med allt som står på den: glasmontern, kassaapparaten, espressomaskinen,
// kvarnen och tårtkupan. Transparent ovanför skivan – gästerna syns igenom.
export function paintCounter(stage, pastries) {
  const P = new Pix(FW, FH);
  const kiosk = stage === 1;
  // ---- skivan (y 84–91): valnöt med ådring ----
  area(P, 0, CT.top, FW, 8, (X, Y, i, j) => {
    if (j === 0) return kiosk ? 0x3a3630 : 0x2e1a0e;
    if (kiosk) {   // gammalt laminat med kantlist i aluminium och skavda fläckar
      let c = qmix(0xb8b0a0, 0xd0c8b8, j / 6, X, Y, 3);
      if (hash(X >> 1, j, 30) > 0.93) c = mul(c, 0.8);
      if (j === 6) c = 0xe8eef0; if (j === 7) c = 0x8a9098;
      return jit(c, X, Y, 31, 0.05);
    }
    let c = qmix(0x54301a, 0x7a4a2a, j / 6, X, Y, 3);
    const g = Math.sin(X * 0.19 + Math.sin(X * 0.041 + j * 0.8) * 2.4 + j * 1.3);
    if (g > 0.86) c = mix(c, 0xa06e40, 0.35); else if (g < -0.9) c = mul(c, 0.84);
    if (j === 6) c = 0xc8966a;
    if (j === 7) c = 0x7a4a26;
    return jit(c, X, Y, 31, 0.06);
  });
  // ---- framsidan mot oss (y 92–113): grönmålade skåp och öppna hyllor ----
  rows(P, 0, CT.face, FW, [0x120a06]);
  area(P, 0, CT.face + 1, FW, 17, (X, Y) => jit(0x2f5b46, X, Y, 32, 0.05));
  rows(P, 0, 110, FW, [0x5a9474, 0x1c3a2c, 0x12261c, 0x0a140e]);
  // skåpdörrar under montern
  for (const dx of [2, 44]) cabinetDoor(P, dx, 94, 40, 15, dx === 2 ? 'r' : 'l');
  // öppna hyllor under beställningsdisken
  shelves(P, 88, 212);
  // under maskinen: sumplåda, vattenfilter och lådor
  area(P, 214, 93, 104, 16, (X, Y) => jit(0x14241c, X, Y, 33, 0.08));
  P.box(213, 93, 106, 16, 0x1c3a2c);
  // sumplådan: svart låda med knackstång och gamla kaffekakor
  P.rect(222, 97, 16, 11, 0x1e1e22); P.hl(222, 97, 16, 0x4a4a52); P.vl(237, 98, 10, 0x0e0e10);
  P.hl(223, 99, 14, 0xc4ccd4); P.hl(223, 100, 14, 0x6a747e);
  for (let i = 0; i < 4; i++) { P.rect(224 + i * 3, 102, 3, 2, i % 2 ? 0x4a2c18 : 0x5a3620); P.px(224 + i * 3, 102, 0x7a5030); }
  // vattenfilter (blå behållare med slang)
  P.rect(244, 95, 7, 13, 0x2c6fb7); P.vl(244, 95, 13, 0x5a9ae0); P.vl(250, 96, 12, 0x1a4a80); P.hl(244, 95, 7, 0xd8e8f8);
  P.rect(245, 100, 5, 3, 0xf4f1ea); P.hl(245, 101, 5, 0x9ab0c8);
  P.vl(247, 93, 2, 0x2a3036);
  // kaffesäckar
  for (const [bx, lab] of [[256, 0xcf3a3a], [270, 0x2f8f46]]) {
    area(P, bx, 96, 12, 12, (X, Y, i, j) => (j === 0 ? 0x8a6a40 : jit(i < 2 ? 0xd8b080 : i > 9 ? 0x9a7448 : 0xc49a68, X, Y, 34, 0.1)));
    P.hl(bx + 2, 96, 8, 0x6a4a28); P.px(bx + 5, 95, 0x6a4a28); P.px(bx + 6, 95, 0x6a4a28);
    P.rect(bx + 2, 100, 8, 4, lab); P.hl(bx + 3, 101, 6, 0xf4f1ea);
  }
  // lådor med mässingshandtag
  for (const dy of [94, 101]) {
    P.rect(285, dy, 31, 6, 0x2f5b46); P.bevel(285, dy, 31, 6, 0x4f8468, 0x1c3a2c);
    P.hl(297, dy + 2, 7, 0xf0d27a); P.hl(297, dy + 3, 7, 0x8a6a28);
  }
  // skåp under kvarnen och tårtkupan
  cabinetDoor(P, 320, 94, 30, 15, 'r');
  cabinetDoor(P, 352, 94, 30, 15, 'l');
  // stationernas mässingsbrickor
  brassPlate(P, stage === 1 ? GROUPS[0].x : 257, 93, t('BRYGG'), 'brygg');
  brassPlate(P, 301, 102, t('ÅNGA'), 'anga');
  brassPlate(P, 335, 102, t('MALA'), 'mala');
  // ---- glasmontern (baksidan av den, glaset ritas i eget lager) ----
  paintMonter(P, stage, pastries);
  // ---- kassaapparaten i mässing + kortterminal ----
  paintKassa(P, 89);
  P.rect(110, 82, 6, 8, 0x1e1e22); P.hl(110, 82, 6, 0x4a4a52); P.rect(111, 83, 4, 2, 0x6ef06a); P.px(111, 83, 0xc8ffc0);
  for (let i = 0; i < 3; i++) P.px(111 + i, 86, 0x8a8a92), P.px(111 + i, 88, 0x8a8a92);
  if (!kiosk) {
  // ---- mellan gästerna: en tulpan i vas och en sockerskål ----
  P.rect(140, 83, 3, 6, 0xbfe4ec); P.vl(140, 83, 6, 0xe8f8fc); P.hl(140, 88, 3, 0x7aa4b0);
  P.vl(141, 76, 7, 0x3a8a3a); P.px(142, 79, 0x5aaa4a); P.px(143, 78, 0x5aaa4a);
  P.rect(140, 73, 3, 3, 0xe8303a); P.px(140, 72, 0xe8303a); P.px(142, 72, 0xe8303a); P.px(140, 73, 0xff7a6a);
  P.rect(176, 85, 7, 4, 0xf4f1ea); P.hl(176, 85, 7, 0xffffff); P.hl(177, 88, 5, 0xbcb4a4); P.rect(178, 83, 3, 2, 0xf4f1ea); P.px(179, 82, 0xc9a44a);
  } else {
    // luckan: en sockerbit-burk och en kopp med plastskedar
    P.rect(158, 84, 6, 5, 0xd8eef4); P.vl(158, 84, 5, 0xffffff); P.rect(159, 86, 4, 2, 0xfaf6ee);
    P.rect(108, 83, 5, 6, 0xf4f1ea); for (let k = 0; k < 3; k++) P.vl(109 + k, 79 + k, 4, [0xf0d27a, 0xd9433b, 0x3a7bd5][k]);
  }
  // ---- espressomaskinen och kvarnen ----
  paintMachine(P, stage);
  paintGrinder(P);
  // ---- tårtkupa med en hel prinsesstårta (kaféet), och dricksburken ----
  if (!kiosk) paintCakeDome(P, 362);
  P.rect(374, 78, 8, 11, 0xd8eef4); P.vl(374, 78, 11, 0xffffff); P.vl(381, 79, 10, 0x8ab0bc); P.hl(374, 78, 8, 0xeef8fc);
  for (const [cx2, cy2, c] of [[376, 86, 0xf0d27a], [378, 87, 0xc4ccd4], [377, 84, 0xe8c050], [379, 85, 0xf0d27a], [376, 88, 0xc4ccd4]]) P.px(cx2, cy2, c);
  P.rect(375, 81, 6, 2, 0xf4f1ea); P.px(377, 81, 0xd9433b); P.px(378, 81, 0xd9433b);
  return kiosk ? wornify(P.flush(), 31) : P.flush();
}
function cabinetDoor(P, x, y, w, h, knob) {
  P.bevel(x, y, w, h, 0x4f8468, 0x14281e);
  P.bevel(x + 3, y + 3, w - 6, h - 6, 0x1c3a2c, 0x5a9474);
  area(P, x + 4, y + 4, w - 8, h - 8, (X, Y) => jit(0x2a5240, X, Y, 35, 0.05));
  const kx = knob === 'r' ? x + w - 3 : x + 2;
  P.px(kx, y + 6, 0xfff0a8); P.px(kx, y + 7, 0xc9a44a); P.px(kx, y + 8, 0x7a5c1e);
}
// Öppna hyllor på vår sida av disken: koppar, glas, mjölk, pappmuggar, servetter.
function shelves(P, x0, x1) {
  area(P, x0, 93, x1 - x0, 16, (X, Y, i, j) => jit(j < 2 ? 0x0e1a14 : 0x16281f, X, Y, 36, 0.08));
  const cells = [];
  for (let x = x0; x < x1; x += 31) cells.push(x);
  for (const cx of cells) { P.vl(cx, 93, 16, 0x4f8468); P.vl(cx + 1, 93, 16, 0x1c3a2c); }
  P.vl(x1 - 1, 93, 16, 0x1c3a2c);
  P.hl(x0, 100, x1 - x0, 0x5a9474); P.hl(x0, 101, x1 - x0, 0x1c3a2c);
  const top = 99, bot = 108;   // hyllplanens översidor (föremålen står på dem)
  cells.forEach((cx, ci) => {
    const a = cx + 3;
    if (ci === 0) {
      // koppstaplar och fatstapel
      for (let s = 0; s < 3; s++) for (let k = 0; k < 3; k++) { const yy = top - 1 - k * 2; P.hl(a + s * 7, yy, 5, 0xf4f1ea); P.hl(a + s * 7, yy - 1, 5, k === 2 ? 0xffffff : 0xcac2b2); P.px(a + s * 7 + 4, yy, 0xb6ad9c); }
      for (let k = 0; k < 4; k++) { P.hl(a + 1, bot - k, 11, k % 2 ? 0xdcd6ca : 0xf4f1ea); }
      P.hl(a + 14, bot - 3, 9, 0xf0d27a); P.hl(a + 14, bot - 2, 9, 0xc9a44a); P.hl(a + 14, bot - 1, 9, 0x8a6a28);   // bricka
    } else if (ci === 1) {
      // glas och mjölkpaket
      for (let s = 0; s < 4; s++) { P.rect(a + s * 6, top - 5, 4, 5, 0x9ac8d8); P.vl(a + s * 6, top - 5, 5, 0xe0f4fa); P.hl(a + s * 6, top - 5, 4, 0xd0eef6); P.vl(a + s * 6 + 3, top - 4, 4, 0x6a98a8); }
      for (let s = 0; s < 3; s++) {
        const mx = a + s * 8;
        P.rect(mx, bot - 7, 6, 7, 0xf4f1ea); P.rect(mx, bot - 4, 6, 3, s === 2 ? 0x2f8f46 : 0x2c6fb7); P.vl(mx + 5, bot - 7, 7, 0xbcb4a4);
        P.hl(mx + 1, bot - 8, 4, 0xdcd6ca); P.px(mx + 2, bot - 9, 0xdcd6ca);
      }
    } else if (ci === 2) {
      // pappmuggar med lock och servetter
      for (let s = 0; s < 2; s++) for (let k = 0; k < 5; k++) { const yy = top - 1 - k; P.hl(a + s * 9, yy, 6, k % 2 ? 0xc89a6a : 0xb8864e); P.px(a + s * 9 + 5, yy, 0x8a5a30); }
      P.rect(a + 19, top - 3, 7, 3, 0x2a2a30); P.hl(a + 19, top - 3, 7, 0x4a4a52);
      for (let k = 0; k < 3; k++) { P.rect(a + k * 8, bot - 5, 7, 5, 0xfaf6ee); P.hl(a + k * 8, bot - 5, 7, 0xffffff); P.vl(a + k * 8 + 6, bot - 4, 4, 0xd8d0c0); P.hl(a + k * 8, bot - 3, 7, 0xd9433b); }
    } else {
      // kaffebönor i burkar och havremjölk
      for (let s = 0; s < 3; s++) {
        const jx = a + s * 8;
        P.rect(jx, top - 7, 6, 7, 0xd8eef4); P.rect(jx + 1, top - 5, 4, 5, 0x5a3020);
        for (let k = 0; k < 4; k++) P.px(jx + 1 + (k * 3) % 4, top - 5 + k, 0x8a5a38);
        P.hl(jx, top - 8, 6, 0xc9a44a); P.vl(jx, top - 7, 7, 0xffffff);
      }
      for (let s = 0; s < 3; s++) { const mx = a + s * 8; P.rect(mx, bot - 7, 6, 7, 0xe8dcc0); P.rect(mx, bot - 5, 6, 3, 0x6a8a3a); P.vl(mx + 5, bot - 7, 7, 0xb8ac90); P.hl(mx + 1, bot - 8, 4, 0xd8ccb0); }
    }
  });
}
// glasmontern: mässingsstolpar, varm belysning, två glashyllor, prislappar
function paintMonter(P, stage, pastries) {
  const { x0, x1, top } = MON, w = x1 - x0;
  // insidan (spegelbaksida med varmt ljus)
  area(P, x0 + 2, top + 4, w - 4, 26, (X, Y, i, j) => {
    let c = qmix(0xfff0d0, 0xd8b884, j / 25, X, Y, 4);
    if (i % 25 === 0) c = mul(c, 0.94);
    return jit(c, X, Y, 37, 0.03);
  });
  // LED-list i taket
  P.hl(x0 + 2, top + 3, w - 4, 0xfffae8);
  for (let x = x0 + 3; x < x1 - 3; x += 3) P.px(x, top + 3, 0xffffff);
  // glashyllan (övre) och botten med spetsunderlägg
  P.hl(x0 + 2, 68, w - 4, 0xeafcff); P.hl(x0 + 2, 69, w - 4, 0x9ac0c8); P.darken(x0 + 2, 70, w - 4, 1, 0.9);
  P.hl(x0 + 2, 81, w - 4, 0xf4f0e8);
  for (const cx of MON_COLS) for (const dx of [-6, 6]) for (const yy of [67, 80]) {
    for (let i = -5; i <= 5; i++) P.px(cx + dx + i, yy + 1, (i + yy) % 2 ? 0xffffff : 0xe8e0d0);
  }
  // facklister mellan sorterna
  for (const sx of [33, 58]) { P.vl(sx, top + 4, 26, 0xe8d8b8, 0.6); }
  // mässingsstolpar och topp i trä
  for (const [px, cs] of [[x0, [0xfff0a8, 0xb08a34]], [x1 - 2, [0xd4b050, 0x7a5c1e]]]) { P.vl(px, top, 31, cs[0]); P.vl(px + 1, top, 31, cs[1]); }
  area(P, x0 - 1, top - 1, w + 2, 4, (X, Y, i, j) => jit([0xb07a4a, 0x8a5a32, 0x6a4024, 0xc9a44a][j], X, Y, 38, 0.05));
  // sockeln med prislappar
  area(P, x0 - 1, 82, w + 2, 8, (X, Y, i, j) => (j === 0 ? 0xf0d27a : j === 1 ? 0x8a6a28 : jit(0x4a2a16, X, Y, 39, 0.08)));
  // ett fack per bakverk som spelaren ställt i montern (pastries[c] står i facket c)
  MON_COLS.forEach((cx, c) => {
    const p = pastries[c];
    if (!p) {   // facket står tomt
      P.rect(cx - 9, 84, 18, 7, 0x3a2a1e); text(P, SMALL, '- -', cx - 5, 85, 0x8a7a6a);
      return;
    }
    const s = kr(p.price), tw = textW(SMALL, s), tx = cx - (tw >> 1);
    P.rect(tx - 2, 84, tw + 4, 7, 0xfaf6ee); P.hl(tx - 2, 90, tw + 4, 0xb8b0a0);
    text(P, SMALL, s, tx, 85, 0x3a2810);
  });
}
// montern: glasets reflexer, skjutdörrarna och deras handtag (ovanpå bakverken)
function paintGlass() {
  const P = new Pix(FW, FH);
  const { x0, x1, top } = MON;
  for (let y = top + 3; y < 82; y++) for (let x = x0 + 2; x < x1 - 2; x++) {
    const s = (((x * 2 - y * 3) % 40) + 40) % 40;
    const a = s < 3 ? 0.34 : s === 6 ? 0.18 : 0;
    if (a) P.px(x, y, 0xffffff, a);
  }
  P.hl(x0 + 2, top + 4, x1 - x0 - 4, 0xffffff, 0.35);
  // skjutdörrarnas skarv och handtag
  P.vl(46, top + 4, 27, 0xc9a44a, 0.8); P.vl(47, top + 4, 27, 0x7a5c1e, 0.5);
  for (const hx of [42, 50]) { P.rect(hx, 72, 2, 4, 0xf0d27a); P.vl(hx + 1, 73, 3, 0x8a6a28); }
  return P.flush();
}
function paintKassa(P, x) {
  // en gammal kassaapparat i mässing: sifferflaggor, tangenter, låda och vev
  const w = 18;
  area(P, x + 3, 70, w - 6, 6, (X, Y, i, j) => (i === 0 || j === 0 || i === w - 7 ? 0x7a5c1e : 0x2a1e14));
  P.rect(x + 5, 71, 4, 4, 0xfaf6ee); P.rect(x + 10, 71, 4, 4, 0xfaf6ee);
  text(P, SMALL, '3', x + 5, 71, 0xd9433b); text(P, SMALL, '5', x + 10, 71, 0xd9433b);
  P.rect(x + 5, 70, 4, 1, 0xfaf6ee); P.rect(x + 10, 70, 4, 1, 0xfaf6ee);
  area(P, x, 76, w, 9, (X, Y, i, j) => {
    const c = BRASS[clamp(Math.floor(i / w * 4 + j * 0.12), 0, 4)];
    return (i + j) % 5 === 0 && j > 5 ? mul(c, 0.82) : c;
  });
  P.hl(x, 76, w, 0xfff0a8); P.vl(x, 77, 8, 0xfff0a8);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
    const kx = x + 2 + k * 3 + (r & 1), ky = 77 + r * 2;
    P.px(kx, ky, r === 2 && k === 4 ? 0xd9433b : 0xf4f1ea); P.px(kx + 1, ky, 0x3a2810);
  }
  area(P, x - 1, 85, w + 2, 5, (X, Y, i, j) => (j === 0 ? 0xfff0a8 : j === 4 ? 0x5a4214 : BRASS[clamp(2 + (j >> 1), 0, 4)]));
  P.px(x + 9, 87, 0x2a1e14);
  // veven
  P.vl(x + w, 78, 5, 0x8a6a28); P.hl(x + w, 78, 3, 0xd4b050); P.px(x + w + 2, 77, 0x2a1e14); P.px(x + w + 2, 76, 0x2a1e14);
}
function paintMachine(P, stage) {
  const X0 = MAC.x0, X1 = MAC.x1, SP = 12, IN0 = X0 + SP, IN1 = X1 - SP;
  // mörk kontur runt hela maskinen
  P.rect(X0 - 1, 51, X1 - X0 + 2, 39, 0x1a1618);
  // ---- sidopaneler i blankt stål (med rummets varma spegling) ----
  for (const sx of [X0, IN1]) area(P, sx, 54, SP, 34, (X, Y, i, j) => {
    let c = CHROME[i];
    if (j === 0) c = mix(c, WHITE, 0.5);
    if (j >= 12 && j <= 15) c = mix(c, j === 12 || j === 15 ? 0x9a5a3a : 0xd89a58, 0.3);
    if (j > 29) c = mul(c, 0.82);
    return c;
  });
  // ---- överdelen i grön emalj med guldlinje ----
  area(P, IN0, 54, IN1 - IN0, 11, (X, Y, i, j) => {
    let c = qmix(0x437e62, 0x24483a, j / 10, X, Y, 3);
    if (j === 0) c = 0x7ab494;
    else if (j === 1) c = mix(c, WHITE, 0.14);
    return jit(c, X, Y, 51, 0.04);
  });
  P.hl(IN0 + 2, 56, IN1 - IN0 - 4, 0xc9a44a); P.hl(IN0 + 2, 64, IN1 - IN0 - 4, 0x8a6a28);
  P.hl(IN0, 65, IN1 - IN0, 0x121c16);
  for (const m of MANO) gauge(P, m.x, m.y);
  // emblem mellan manometrarna: en gyllene böna
  glyph(P, ['.##.', '#.##', '##.#', '.##.'], 264, 57, 0xf0d27a);
  P.px(265, 58, 0x8a6a28); P.px(266, 59, 0x8a6a28);
  // ---- topplattan med koppvärmare: räcke och uppochnedvända koppar ----
  P.hl(X0 + 1, 52, X1 - X0 - 2, 0xf6fafc); P.hl(X0, 53, X1 - X0, 0x6a747e);
  P.hl(X0 + 2, 47, X1 - X0 - 4, 0xeef3f6); P.hl(X0 + 2, 48, X1 - X0 - 4, 0x8e98a4);
  for (const px of [X0 + 2, X0 + 36, X0 + 70, X1 - 3]) { P.vl(px, 47, 5, 0xb4bec8); P.px(px, 47, 0xffffff); }
  for (let i = 0; i < 8; i++) {
    const cx = X0 + 9 + i * 12 + (i > 2 ? 2 : 0) - (i > 5 ? 2 : 0);
    if (cx > X1 - 8) break;
    const c = i % 3 === 1 ? 0x4f8468 : 0xf4f1ea, sh = mul(c, 0.75);
    P.hl(cx - 1, 49, 3, mix(c, WHITE, 0.3)); P.hl(cx - 2, 50, 5, c); P.hl(cx - 3, 51, 7, c);
    P.px(cx + 1, 49, sh); P.px(cx + 2, 50, sh); P.px(cx + 3, 51, sh); P.px(cx - 3, 51, mix(c, WHITE, 0.4));
  }
  // ångkranarnas vred
  for (const kx of [229, WAND.x + 1]) { P.rect(kx - 1, 49, 3, 3, 0x1e1a1c); P.px(kx - 1, 49, 0x5a5058); P.hl(kx - 1, 52, 3, 0x8e98a4); }
  // ---- nischen där kopparna står (mörk borstad stålvägg) ----
  area(P, IN0, 66, IN1 - IN0, 19, (X, Y, i, j) => {
    let c = qmix(0x4a525c, 0x22262c, j / 18, X, Y, 3);
    if (hash(X, 0, 52) > 0.8) c = mix(c, 0x8e98a4, 0.2);
    return c;
  });
  // bryggrupperna med portafilter
  for (const g of GROUPS) {
    const gx = g.x;
    P.hl(gx - 4, 66, 9, 0x2a2e34);
    area(P, gx - 6, 67, 13, 2, (X, Y, i) => chromeAt(i, 13));
    P.hl(gx - 5, 69, 11, 0x1a1618);
    area(P, gx - 4, 70, 9, 2, (X, Y, i) => chromeAt(i, 9));
    P.rect(gx - 1, 71, 3, 3, 0x1a1414); P.px(gx - 1, 71, 0x5a4e52); P.px(gx, 72, 0x3a3034);
    P.px(gx - 3, 72, 0xb4bec8); P.px(gx + 3, 72, 0xb4bec8);
    // portafiltrets handtag i svart bakelit, snett ut mot oss (utåt från mitten)
    const s = gx < (MAC.x0 + MAC.x1) / 2 ? -1 : 1;
    P.px(gx + s * 5, 70, 0xdce4ea); P.px(gx + s * 5, 71, 0x6a747e);          // krage
    for (let i = 0; i < 6; i++) {
      const hx = gx + s * (6 + i), hy = 71 + (i >> 1);
      P.px(hx, hy, i < 1 ? 0x4a525c : 0x2a2226);
      P.px(hx, hy + 1, 0x0e0a0c);
      if (i > 0 && i < 5) P.px(hx, hy, i === 2 ? 0x6a5e64 : 0x3a3034);     // glans på ovansidan
    }
    P.px(gx + s * 12, 74, 0x3a3034); P.px(gx + s * 12, 75, 0x0e0a0c);
  }
  // ångröret (höger) och hetvattenpipen (vänster)
  P.rect(WAND.x - 1, 65, 3, 2, 0x4a525c);
  for (let y = 67; y <= 80; y++) { const ox = y > 74 ? 1 : 0; P.px(WAND.x + ox, y, 0xeef3f6); P.px(WAND.x + ox + 1, y, 0x7a848e); }
  P.px(WAND.x + 1, 81, 0x4a525c);
  P.rect(228, 66, 3, 2, 0x4a525c); P.vl(229, 68, 4, 0xdce4ea); P.px(230, 69, 0x7a848e); P.px(229, 72, 0x4a525c);
  // ---- droppbrickan med galler ----
  P.hl(IN0, 85, IN1 - IN0, 0xeef3f6);
  for (let x = IN0; x < IN1; x++) P.px(x, 86, x % 2 ? 0x2a2e34 : 0xb4bec8);
  P.hl(IN0, 87, IN1 - IN0, 0x6a747e);
  // ---- sockeln ----
  area(P, X0, 88, X1 - X0, 2, (X, Y, i, j) => (j === 0 ? 0x4a4e56 : 0x22262c));
  for (const fx of [X0 + 3, X1 - 6]) P.rect(fx, 89, 3, 1, 0x0e0c0e);
  // Kaffeluckan: gamla maskinen har bara en grupp som fungerar – den andra är tejpad
  if (stage === 1) {
    const g = GROUPS[1];
    P.rect(g.x - 12, 64, 25, 12, 0xf4ecd0); P.box(g.x - 12, 64, 25, 12, 0xb8a888);
    P.rect(g.x - 14, 63, 6, 3, 0xe8e0c8); P.rect(g.x + 9, 63, 6, 3, 0xe8e0c8);
    text(P, SMALL, t('TRASIG'), g.x - 11, 66, 0xb8281e);
    P.hl(g.x - 10, 72, 21, 0x6a6a7a);
  }
}
function gauge(P, cx, cy) {
  disc(P, cx, cy, 4.6, (X, Y, d, dx, dy) => {
    if (d > 3.6) return dx + dy < 0 ? 0xfff0a8 : dx + dy > 2 ? 0x8a6a28 : 0xd4b050;
    return dx + dy < -2 ? 0xffffff : 0xf2ece0;
  });
  P.px(cx + 2, cy - 2, 0xd9433b); P.px(cx + 3, cy - 1, 0xd9433b);
  for (const [dx, dy] of [[-2, 2], [-3, 0], [-2, -2], [0, -3]]) P.px(cx + dx, cy + dy, 0x6a6258);
}
function paintGrinder(P) {
  const cx = GRIND.x;
  // lock
  P.hl(cx - 4, 47, 9, 0x2a2a30); P.hl(cx - 5, 48, 11, 0x1e1e22); P.px(cx, 46, 0x1e1e22);
  P.hl(cx - 3, 47, 3, 0x6a6a74); P.px(cx - 4, 48, 0x4a4a52);
  // behållaren: rökfärgat glas fullt av bönor, smalnar av nedåt
  for (let y = 49; y <= 62; y++) {
    const hw = 8 - Math.floor(((y - 49) * 4) / 13);
    for (let x = cx - hw; x < cx + hw; x++) {
      const i = x - (cx - hw);
      let c;
      if (y === 49) c = 0x8a8078;
      else if (y < 52) c = 0x6a5a50;   // luft ovanför bönorna
      else {
        const bean = hash(x >> 1, y, 53), crease = (x + y) % 3 === 0;
        c = bean > 0.6 ? 0x7a4a26 : bean > 0.3 ? 0x5a3018 : 0x3a1e10;
        if (crease && bean > 0.3) c = mul(c, 0.6);
      }
      if (i === 0 || i === 1) c = mix(c, 0xffffff, i === 0 ? 0.45 : 0.25);
      if (i === hw * 2 - 1) c = mul(c, 0.6);
      P.px(x, y, c);
    }
  }
  // krage och kropp i svart lack med kromfront
  area(P, cx - 5, 63, 11, 2, (X, Y, i) => chromeAt(i, 11));
  area(P, cx - 6, 65, 13, 17, (X, Y, i, j) => {
    let c = i < 2 ? 0x4a4a52 : i > 10 ? 0x141416 : 0x26262c;
    if (i === 2 && j < 14) c = 0x6a6a74;
    return jit(c, X, Y, 54, 0.05);
  });
  area(P, cx - 3, 66, 7, 5, (X, Y, i) => chromeAt(i, 7));
  P.rect(cx - 2, 67, 3, 3, 0xf2ece0); P.px(cx - 1, 68, 0x2a2018); P.px(cx, 67, 0x2a2018);   // ratten
  // pipen, gaffeln och portafiltret (dosen ritas ovanpå när det är malet)
  P.rect(cx - 1, 71, 3, 2, 0x4a525c);
  P.rect(cx - 5, 74, 11, 1, 0x8e98a4);
  area(P, cx - 4, 76, 9, 2, (X, Y, i) => chromeAt(i, 9));
  P.rect(cx + 5, 76, 4, 2, 0x1a1414); P.px(cx + 5, 76, 0x5a4e52);
  // spilltråg och fot
  P.rect(cx - 5, 79, 11, 2, 0x1e1e22); P.hl(cx - 5, 79, 11, 0x4a4a52);
  area(P, cx - 7, 81, 15, 9, (X, Y, i, j) => (j === 0 ? 0xc4ccd4 : j === 1 ? 0x6a747e : jit(i < 2 ? 0x3a3a42 : 0x22222a, X, Y, 55, 0.05)));
  // kontur
  P.vl(cx - 8, 81, 9, 0x0e0c0e); P.vl(cx + 8, 81, 9, 0x0e0c0e);
}
function paintCakeDome(P, cx) {
  // fot, stam och tårtfat
  P.rect(cx - 6, 88, 13, 2, 0xe8e2d6); P.hl(cx - 6, 89, 13, 0xaea493);
  P.rect(cx - 1, 84, 3, 4, 0xdcd6ca); P.vl(cx + 1, 84, 4, 0xaea493);
  P.hl(cx - 9, 82, 19, 0xffffff); P.hl(cx - 9, 83, 19, 0xcac2b2);
  // prinsesstårtan: grön kupa med florsocker och en rosa ros
  for (let y = 72; y <= 81; y++) {
    const dy = (81 - y) / 9.5, hw = Math.round(8 * Math.sqrt(Math.max(0, 1 - dy * dy)));
    for (let x = cx - hw; x <= cx + hw; x++) {
      const l = (cx - x) / 8 + (78 - y) / 6;
      let c = l > 0.7 ? 0xd8f2c0 : l > -0.2 ? 0xa6d886 : 0x6ea85a;
      if (hash(x, y, 56) > 0.86) c = 0xffffff;
      if (y === 81) c = 0xf4ecde;
      P.px(x, y, c);
    }
  }
  P.rect(cx - 1, 69, 3, 3, 0xf890c0); P.px(cx, 70, 0xc8407a); P.px(cx - 1, 69, 0xffb8d8); P.px(cx - 2, 71, 0x2e6e30); P.px(cx + 2, 71, 0x2e6e30);
  // glaskupan
  for (let y = 60; y <= 81; y++) {
    const dy = (81 - y) / 21, hw = Math.round(10 * Math.sqrt(Math.max(0, 1 - dy * dy * dy * dy)));
    P.px(cx - hw, y, 0xe8f6fa, 0.75); P.px(cx + hw, y, 0x9ab8c4, 0.75);
    if (y < 66) for (let x = cx - hw + 1; x < cx + hw; x++) P.px(x, y, 0xeaf8fc, y === 60 ? 0.8 : 0.18);
    if (y > 62 && y < 74) P.px(cx - hw + 2, y, 0xffffff, 0.55);
  }
  P.rect(cx - 1, 57, 3, 3, 0xf0d27a); P.px(cx - 1, 57, 0xfff0a8); P.px(cx + 1, 59, 0x8a6a28);
}

// Bakbänken längst fram: diskho, radio, sirapsflaskor, kakaostationen,
// nybakade bullar, mjölkkannor för lattekonst. Ritas ovanpå baristan.
// eq = köpt utrustning: det som inte är köpt syns inte (Carl 13 dec)
export function paintBench(stage, eq = {}) {
  const P = new Pix(FW, FH);
  const kiosk = stage === 1;
  const T = BENCH.top, F = BENCH.face;
  // ---- skivan i ljus ek (stavlimmad) ----
  area(P, 0, T, FW, F - T, (X, Y, i, j) => {
    if (j === 0) return 0x4a2c12;
    const s = (X / 4) | 0;
    let c = [0xc8904e, 0xb87e40, 0xd49c5a, 0xbe8646][(hash(s, 0, 81) * 4) | 0];
    if (X % 4 === 0) c = mul(c, 0.86);
    c = mix(c, 0x6a4020, (1 - j / (F - T)) * 0.18);
    if (j === F - T - 2) c = 0xf0c888;
    if (j === F - T - 1) c = 0x8a5628;
    return jit(c, X, Y, 82, 0.06);
  });
  // ---- fronten: grönmålade paneler med mässingsknoppar ----
  rows(P, 0, F, FW, [0x120a06]);
  area(P, 0, F + 1, FW, 13, (X, Y) => jit(0x2f5b46, X, Y, 83, 0.05));
  for (let x = 2; x < FW - 20; x += 48) cabinetDoor(P, x, F + 2, 44, 11, (x / 48) % 2 ? 'l' : 'r');
  rows(P, 0, 212, FW, [0x5a9474, 0x1c3a2c, 0x12261c, 0x0a140e]);
  // ---- diskhon med svanhalskran ----
  area(P, 14, T + 3, 40, 11, (X, Y, i, j) => {
    if (i === 0 || j === 0) return 0x6a747e;
    if (i === 39 || j === 10) return 0xeef3f6;
    let c = qmix(0x5a646e, 0xaab4be, j / 9, X, Y, 3);
    if ((i === 19 || i === 20) && j === 8) c = 0x22262c;
    return c;
  });
  P.hl(15, T + 4, 38, 0x3a4048);
  for (let y = 166; y < T + 4; y++) { P.px(46, y, 0xeef3f6); P.px(47, y, 0x7a848e); }
  for (let x = 38; x <= 47; x++) { const yy = 165 - (x > 41 && x < 45 ? 1 : 0); P.px(x, yy, 0xeef3f6); P.px(x, yy + 1, 0x8e98a4); }
  P.vl(38, 166, 3, 0xdce4ea); P.px(38, 169, 0x4a525c);
  P.rect(49, T + 1, 2, 3, 0xc4ccd4); P.hl(49, T - 1, 5, 0xeef3f6); P.hl(49, T, 5, 0x6a747e);
  // disktrasa
  P.rect(8, T + 6, 5, 4, 0x6ab0e0); P.hl(8, T + 6, 5, 0x9ad0f4); P.px(9, T + 8, 0xffffff);
  // diskställ med koppar och ett fat
  for (let x = 58; x < 78; x += 3) P.vl(x, T - 2, 8, 0xb4bec8);
  P.hl(57, T + 5, 22, 0x8e98a4);
  P.rect(60, T - 4, 6, 5, 0xf4f1ea); P.vl(65, T - 3, 4, 0xc6bdac); P.hl(60, T - 4, 6, 0xffffff);
  P.rect(68, T - 3, 6, 4, 0x4f8468); P.vl(73, T - 2, 3, 0x2f5b46);
  P.rect(75, T - 8, 2, 11, 0xf4f1ea); P.vl(76, T - 7, 10, 0xc6bdac);
  // ---- testationen: vattenkokare och teburkar ----
  if (eq.vattenkokare) {
  P.rect(TE_X - 12, T - 13, 11, 14, 0xc4ccd4); area(P, TE_X - 12, T - 13, 11, 14, (X, Y, i) => chromeAt(i, 11));
  P.hl(TE_X - 11, T - 14, 9, 0x1e1e22); P.rect(TE_X - 8, T - 16, 3, 2, 0x1e1e22);
  P.vl(TE_X - 1, T - 10, 6, 0x2a2a30); P.hl(TE_X - 1, T - 10, 2, 0x2a2a30);           // handtaget
  P.px(TE_X - 13, T - 9, 0x8e98a4); P.px(TE_X - 14, T - 10, 0x8e98a4);               // pipen
  P.px(TE_X - 7, T - 4, 0xd9433b);                                                    // lampan
  for (const [tx, c] of [[TE_X + 3, 0x3aa890], [TE_X + 10, 0xc9a44a]]) {
    P.rect(tx, T - 8, 6, 9, c); P.vl(tx, T - 8, 9, mix(c, WHITE, 0.4)); P.vl(tx + 5, T - 7, 8, mul(c, 0.65));
    P.hl(tx, T - 9, 6, 0x2a2a30); P.rect(tx + 1, T - 5, 4, 3, 0xfaf6ee);
  }
  }
  // ---- sirapshyllan (Hörnkaféet): fyra flaskor med pumpar ----
  if (!kiosk && eq.siraphylla) {
    P.hl(SYRUP_X.vanilj - 6, T - 1, SYRUP_X.pepparkaka - SYRUP_X.vanilj + 12, 0x6a4424);
    for (const [id, bx] of Object.entries(SYRUP_X)) {
      const c = { vanilj: 0xf0d890, karamell: 0xd08a2a, hassel: 0x8a4a1a, pepparkaka: 0xb04a2a }[id], x0 = bx - 3;
      P.rect(x0, T - 11, 7, 12, c); P.vl(x0, T - 11, 12, mix(c, WHITE, 0.45)); P.vl(x0 + 6, T - 10, 11, mul(c, 0.65));
      P.rect(x0, T - 7, 7, 4, 0xfaf6ee); P.px(x0 + 3, T - 6, { vanilj: 0xc9a44a, karamell: 0xd9433b, hassel: 0x6a3a1e, pepparkaka: 0x2f8f46 }[id]);
      P.rect(x0 + 2, T - 13, 3, 2, c); P.vl(x0 + 3, T - 17, 4, 0x1e1e22); P.hl(x0 + 3, T - 17, 3, 0x1e1e22); P.px(x0 + 5, T - 16, 0x1e1e22);
    }
  } else if (kiosk) {
    // luckan: en tom konsolhylla med en lapp om sirapen
    P.hl(104, T - 12, 46, 0x8a8478); P.hl(104, T - 11, 46, 0x5a564e);
    P.rect(112, T - 9, 30, 8, 0xf6e88a); P.hl(112, T - 2, 30, 0xc8b860);
    text(P, SMALL, t('SIRAP?'), 115, T - 8, 0x6a5a20);
  }
  // ---- kakaostationen: kakaoburk med skopa och visp till vänster om baristan,
  // stapeln med röda muggar till höger – hen står mitt emellan ----
  P.rect(150, T - 11, 9, 13, 0x6a3a1e); P.vl(150, T - 11, 13, 0x9a5a34); P.vl(158, T - 10, 12, 0x3a1e0e);
  P.rect(150, T - 7, 9, 5, 0xf0d27a); P.hl(150, T - 7, 9, 0xfff0a8); P.hl(150, T - 3, 9, 0x8a6a28);
  P.px(152, T - 5, 0x6a3a1e); P.px(154, T - 5, 0x6a3a1e); P.px(156, T - 5, 0x6a3a1e);
  P.hl(149, T - 12, 11, 0xc9a44a); P.hl(149, T - 11, 11, 0x8a6a28);
  P.vl(156, T - 17, 5, 0xc4ccd4); P.rect(155, T - 18, 3, 2, 0xeef3f6);
  P.vl(162, T - 10, 10, 0x8e98a4); for (let k = 0; k < 4; k++) P.px(161 + (k % 3), T - 13 + k, 0xdce4ea);
  for (let k = 0; k < 3; k++) {
    const my = T - 1 - k * 5;
    P.rect(181, my - 4, 8, 5, 0xcf3a3a); P.vl(181, my - 4, 5, 0xf07a6e); P.vl(188, my - 3, 4, 0x8e1c22);
    P.hl(181, my - 4, 8, 0xf4f1ea); P.px(189, my - 3, 0xa8262c); P.px(190, my - 2, 0xa8262c); P.px(189, my - 1, 0xa8262c);
    P.px(183 + k, my - 2, 0xfff4ea); P.px(186 - k, my - 1, 0xfff4ea);
  }
  // ---- gräddsifonen (Hörnkaféet, köpt) – annars en krukväxt ----
  if (!kiosk && eq.graddsifon) {
    const gx = GRADDE_X;
    area(P, gx - 4, T - 15, 9, 16, (X, Y, i) => chromeAt(i, 9));
    P.hl(gx - 4, T - 15, 9, 0xffffff); P.rect(gx - 3, T - 18, 7, 3, 0x2a2a30); P.hl(gx - 3, T - 18, 7, 0x5a5a62);
    P.rect(gx + 4, T - 19, 4, 2, 0x2a2a30); P.vl(gx + 7, T - 21, 3, 0x2a2a30);            // munstycket
    P.rect(gx - 3, T - 8, 7, 3, 0xd9433b); P.hl(gx - 3, T - 8, 7, 0xff7a6a);
  } else {
    P.rect(199, T - 6, 11, 8, 0xb86a44); P.hl(199, T - 6, 11, 0xd88a5c); P.vl(209, T - 5, 7, 0x7a3a22); P.hl(198, T - 7, 13, 0xe8a070);
    leaves(P, 204, T - 11, 5, 4, 91, 0x5a4a1e, 0x8a7a3a, 0xb0a05a, 0.5);
  }
  // ---- kanelstationen (kryddhyllan): strödosa och en burk med kanelstänger ----
  if (eq.kryddhylla) {
    P.rect(KANEL_X - 9, T - 9, 7, 10, 0xc4ccd4); area(P, KANEL_X - 9, T - 9, 7, 10, (X, Y, i) => chromeAt(i, 7));
    P.hl(KANEL_X - 9, T - 10, 7, 0x8e98a4); for (let k = 0; k < 3; k++) P.px(KANEL_X - 8 + k * 2, T - 10, 0x2a2a30);
    P.rect(KANEL_X - 8, T - 6, 5, 3, 0xb86a34);
    P.rect(KANEL_X + 1, T - 7, 7, 8, 0xdcf0f6); P.vl(KANEL_X + 1, T - 7, 8, 0xffffff); P.vl(KANEL_X + 7, T - 6, 7, 0x8ab0bc);
    for (let k = 0; k < 3; k++) { P.vl(KANEL_X + 2 + k * 2, T - 12 + k, 9 - k, 0xb86a34); P.px(KANEL_X + 2 + k * 2, T - 12 + k, 0x7a3a18); }
  }
  // ---- bakugnen (köpt) – annars en bakplåt med kanelbullar från bageriet ----
  if (eq.bakugn) paintOven(P, OVEN_X, T);
  else {
    P.rect(248, T + 1, 26, 12, 0x6a6a72); P.hl(248, T + 1, 26, 0xb4b4bc); P.hl(248, T + 12, 26, 0x2a2a30);
    P.rect(250, T + 2, 22, 10, 0xf4ecd8); P.hl(250, T + 2, 22, 0xfffaf0);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) {
      const bx = 252 + k * 9 + (r ? 3 : 0), by = T + 3 + r * 4;
      P.rect(bx, by, 7, 4, 0xd88e3e); P.hl(bx + 1, by, 5, 0xf4bc6a); P.hl(bx, by + 3, 7, 0xa8602a);
      P.px(bx + 2, by + 1, 0x7a3814); P.px(bx + 4, by + 2, 0x7a3814); P.px(bx + 3, by + 1, 0xfffaf0); P.px(bx + 5, by + 1, 0xfffaf0);
    }
  }
  // ---- lattekonst-stationen (lattekannorna): mjölkkannor och termometer ----
  if (eq.lattekannor) {
    for (const [kx, tall] of [[278, 9], [300, 7]]) {
      area(P, kx, T + 1 - tall, 7, tall, (X, Y, i) => chromeAt(i, 7));
      P.hl(kx, T + 1 - tall, 7, 0xffffff); P.px(kx + 7, T + 2 - tall, 0x8e98a4); P.px(kx + 7, T + 3 - tall, 0x6a747e);
      P.px(kx - 1, T + 3 - tall, 0xc4ccd4); P.px(kx - 1, T + 4 - tall, 0xc4ccd4);
    }
    P.vl(283, T - 14, 7, 0xdce4ea);
    disc(P, 283, T - 15, 1.6, () => 0xf2ece0);
    P.px(283, T - 15, 0xd9433b);
  }
  P.rect(306, T + 2, 9, 5, 0xf4f1ea); P.hl(306, T + 2, 9, 0xffffff); P.hl(306, T + 6, 9, 0xd8d0c0);   // vikt handduk
  P.hl(306, T + 4, 9, 0x6ab0e0);
  // ---- radion ----
  const rx = RADIO.x - 9, ry = RADIO.y + 1;
  P.line(rx + 15, ry, rx + 21, ry - 10, 0xc4ccd4); P.px(rx + 21, ry - 11, 0x1e1e22);
  area(P, rx, ry, 19, 12, (X, Y, i, j) => {
    if (i === 0 || j === 0) return 0xfff4dc;
    if (i === 18 || j === 11) return 0xa8987a;
    return jit(j < 2 ? 0xd9433b : 0xefe2c6, X, Y, 84, 0.04);
  });
  disc(P, rx + 6, ry + 7, 3.3, (X, Y, d) => ((X + Y) % 2 ? 0x3a2a20 : 0x7a6a58));
  P.rect(rx + 11, ry + 4, 6, 3, 0xfff0b0); P.box(rx + 11, ry + 4, 6, 3, 0x8a6a28); P.vl(rx + 13, ry + 4, 3, 0xd9433b);
  P.px(rx + 12, ry + 9, 0x2a2018); P.px(rx + 15, ry + 9, 0x2a2018);
  // ---- smörgåsgrillen (köpt) – annars papperspåsar ----
  if (eq.grill) paintGrill(P, GRILL_X, T);
  else for (let k = 0; k < 3; k++) {
    const bx = 354 + k * 9;
    P.rect(bx, T - 8 + k, 8, 11 - k, 0xc89a6a); P.vl(bx, T - 8 + k, 11 - k, 0xe0b888); P.vl(bx + 7, T - 7 + k, 10 - k, 0x8a5a30);
    P.hl(bx, T - 8 + k, 8, 0xa87a48); P.rect(bx + 2, T - 4 + k, 4, 3, 0x2f5b46); P.px(bx + 3, T - 3 + k, 0xf0d27a);
  }
  // ---- stationernas mässingsbrickor (bara det som finns) ----
  brassPlate(P, DISK_X, F + 3, t('DISK'), 'disk');
  if (eq.vattenkokare) brassPlate(P, TE_X + 2, F + 3, t('TE'), 'te');
  if (!kiosk && eq.siraphylla) brassPlate(P, 128, F + 3, t('SIRAP'), 'sirap');
  brassPlate(P, KAKAO_X, F + 3, t('KAKAO'), 'kakao');
  if (!kiosk && eq.graddsifon) brassPlate(P, 210, F + 3, t('GRÄDDE'), 'gradde');
  if (eq.kryddhylla) brassPlate(P, 246, F + 3, t('KANEL'), 'kanel');   // (ugnen har ingen bricka: den syns och det är trångt)
  if (eq.lattekannor) brassPlate(P, KONST_X, F + 3, t('KONST'), 'konst');
  if (eq.grill) brassPlate(P, GRILL_X + 12, F + 3, t('TOAST'), 'toast');
  return kiosk ? wornify(P.flush(), 83) : P.flush();
}
// mjölkbackar med paket (hinder uppe till vänster)
function paintCrates() {
  const P = new Pix(24, 26);
  for (const [oy, c] of [[14, 0x2c6fb7], [3, 0x2f8f46]]) {
    area(P, 0, oy, 24, 11, (X, Y, i, j) => {
      if (j === 0) return mix(c, WHITE, 0.35);
      if (i === 0 || i === 23 || j === 10) return mul(c, 0.55);
      if (j > 2 && j < 9 && i % 4 === 2 && j % 3 !== 0) return mul(c, 0.4);
      return jit(c, X, Y, 92, 0.06);
    });
  }
  for (let k = 0; k < 4; k++) { const mx = 2 + k * 5; P.rect(mx, 0, 4, 4, 0xf4f1ea); P.hl(mx, 0, 4, 0xffffff); P.rect(mx, 2, 4, 1, 0x2c6fb7); P.px(mx + 1, 0, 0xdcd6ca); }
  return P.flush();
}
// bagarens rullvagn med plåtar: bullar, kladdkakor, prinsessbakelser och en
// tom plåt (hinder mitt på golvet – härifrån fylls montern på)
function paintRack() {
  const W = 26, H = 44, P = new Pix(W, H);
  P.ell(13, H - 3, 13, 3, 0x1a0e06, 0.45);                    // skugga på golvet
  const post = (x) => area(P, x, 2, 2, 36, (X, Y, i, j) => (i === 0 ? (j % 7 === 0 ? 0xffffff : 0xdce4ea) : 0x6a747e));
  post(1); post(23);
  area(P, 0, 0, W, 3, (X, Y, i, j) => (j === 0 ? 0xffffff : j === 1 ? chromeAt(i, W) : 0x4a525c));
  const shelf = (y, goods) => {
    // plåten: mörk kant fram, bakplåtspapper, varorna ovanpå
    P.hl(3, y - 1, 20, 0xf4ecd8); P.hl(3, y - 2, 20, 0xfffaf0, 0.6);
    area(P, 2, y, 22, 2, (X, Y, i, j) => (j === 0 ? chromeAt(i, 22) : 0x2a2a30));
    goods(y - 1);
  };
  shelf(10, (b) => { for (let k = 0; k < 3; k++) { const x = 4 + k * 6; P.rect(x, b - 3, 5, 3, 0xd88e3e); P.hl(x + 1, b - 3, 3, 0xf4bc6a); P.px(x + 2, b - 2, 0x7a3814); P.px(x + 3, b - 2, 0xfffaf0); P.hl(x, b - 1, 5, 0xa8602a); } });
  shelf(19, (b) => { for (let k = 0; k < 3; k++) { const x = 4 + k * 6; P.rect(x, b - 3, 5, 3, 0x5a2e1a); P.hl(x, b - 3, 5, 0xefe6e0); P.px(x + 1, b - 3, 0xd0c4bc); P.px(x + 3, b - 4, 0xd8304a); P.hl(x, b - 1, 5, 0x3a1a0c); } });
  shelf(28, (b) => { for (let k = 0; k < 3; k++) { const x = 4 + k * 6; P.hl(x + 1, b - 4, 3, 0xd8f2c0); P.rect(x, b - 3, 5, 2, 0xa6d886); P.px(x, b - 3, 0xd8f2c0); P.px(x + 4, b - 2, 0x6ea85a); P.px(x + 2, b - 5, 0xf890c0); P.hl(x, b - 1, 5, 0xf4ecde); } });
  shelf(37, () => { P.px(8, 35, 0xd8a868); P.px(15, 35, 0xd8a868); P.px(16, 35, 0xa8602a); });   // bara smulor kvar
  // hjulen
  for (const wx of [1, 21]) { P.rect(wx, 39, 4, 1, 0x8e98a4); P.rect(wx, 40, 4, 3, 0x1e1e22); P.px(wx + 1, 41, 0x6a6a74); P.px(wx + 2, 40, 0x4a4a52); }
  return P.flush();
}
// moppen i sin gula hink (hinder nere till höger)
function paintBucket() {
  const P = new Pix(22, 40);
  P.line(15, 0, 9, 25, 0xb07a48); P.line(16, 0, 10, 25, 0x7a4a26);
  area(P, 1, 26, 20, 11, (X, Y, i, j) => {
    if (j === 0) return 0xfff08a;
    if (j === 1) return 0x6a5a10;
    const c = i < 3 ? 0xfff08a : i > 16 ? 0xc0a020 : 0xf0d030;
    return jit(c, X, Y, 93, 0.05);
  });
  for (let x = 3; x < 19; x++) P.px(x, 27, (x % 3) ? 0xd8e8f0 : 0x9ab8c8);
  P.rect(8, 24, 6, 3, 0xe8e0d0); P.px(9, 25, 0xc8c0b0);
  P.rect(2, 37, 3, 3, 0x1e1e22); P.rect(17, 37, 3, 3, 0x1e1e22); P.px(3, 38, 0x6a6a74); P.px(18, 38, 0x6a6a74);
  text(P, SMALL, t('OBS'), 6, 30, 0x3a2e08);
  return P.flush();
}

// förhandsvisning av alla sprites (för utvecklingen: _debug.sheet())

// Alla lager för en dag (målas en gång när dagen börjar; menyn på tavlan är dagens meny)
// pastries = bakverken i montern (fack för fack); eq = köpt utrustning; board = det som står på fikatavlan
export function paintLayers(stage, menu, pastries, eq = {}, board = pastries) {
  const kiosk = stage === 1;
  let crates;
  if (eq.ismaskin) { const P = new Pix(28, 34); paintIceMachine(P, 2, 33); crates = P.flush(); }
  else crates = kiosk ? wornify(paintCrates(), 92) : paintCrates();
  return {
    back: paintBack(stage, menu, board),
    counter: paintCounter(stage, pastries),
    glass: paintGlass(),
    bench: paintBench(stage, eq),
    crates,
    ice: !!eq.ismaskin,
    bucket: paintBucket(),
    rack: kiosk ? null : paintRack(),
  };
}
export { needle, drawPitcher, glyphCtx, NOTE, ICONS, ICON_CHALK, glyph, LAMPS };
