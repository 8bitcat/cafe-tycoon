// Den nya utrustningens bilder: fler bakverk (kringla, croissant, toast, chokladtårta), degarnas små
// ikoner, iskaffet i högt glas, bakugnen och grillen på bakbänken med levande lager (glöd, ånga, rök),
// ismaskinen på golvet, plåten i händerna och ikonerna på butikens och anställningens kort.
// Samma stil som cafe-art.js och cafe-room.js: heltalspixlar, ljus uppe till vänster, blankt stål i
// kolumner, varm ek, mässing, krämvitt och 1 px mörk kontur. Inga DOM-anrop förrän något ritas.
import { Pix, mix, mul, css, hash, bayer } from './core/floor-pix.js';
import { mapSprite, cached, SYRUP_COL, grid, outlined, gCanvas } from './cafe-art.js';

const WHITE = 0xffffff;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// ---------- hjälpare kopierade från cafe-room.js (inte exporterade där) ----------
function jit(c, x, y, s = 0, amt = 0.08) {
  const n = (hash(x, y, s) - 0.5) * amt + (bayer(x, y) - 0.5) * amt * 0.4;
  return n >= 0 ? mix(c, WHITE, n) : mix(c, 0, -n);
}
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
function disc(P, cx, cy, r, fn) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d <= r) { const c = fn(x, y, d, dx, dy); if (c !== null && c !== undefined) P.px(x, y, c); }
  }
}
const CHROME = [0x4a525c, 0x6a747e, 0x98a2ae, 0xc4ccd4, 0xeef3f6, 0xffffff, 0xdce4ea, 0xb4bec8, 0x98a2ae, 0x8e98a4, 0x7a848e, 0x5a646e];
const chromeAt = (i, w) => CHROME[clamp(Math.floor((i / w) * CHROME.length), 0, CHROME.length - 1)];
const BRASS = [0xfff0a8, 0xf0d27a, 0xd4b050, 0xb08a34, 0x7a5c1e];
// pixelkarta direkt i en Pix (för små detaljer i lagren och ikonerna)
function pmap(P, x, y, map, pal) {
  map.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = pal[row[i]]; if (c !== undefined) P.px(x + i, y + j, c); } });
}
// målad Pix → sprite med samma 1 px kontur som mapSprite (ikonerna på korten)
function pixSprite(w, h, paint) {
  const P = new Pix(w, h);
  paint(P);
  const G = grid(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (P.d[i + 3] >= 128) G.d[y * w + x] = (P.d[i] << 16) | (P.d[i + 1] << 8) | P.d[i + 2];
  }
  return gCanvas(outlined(G));
}
const rgba = (c, a) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
function fill(ctx, c, x, y, w = 1, h = 1) { ctx.fillStyle = typeof c === 'string' ? c : css(c); ctx.fillRect(x, y, w, h); }
// ånga: en slinga på tre pixlar som stiger från (x, y0) och bleknar; ph 0..1 är var i livet den är
function wisp(ctx, x, y0, ph, seed = 0, rise = 10) {
  const y = y0 - Math.round(ph * rise), a = ph < 0.45 ? 1 : (1 - ph) / 0.55;
  for (let k = 0; k < 4; k++) {
    const dx = Math.round(Math.sin(ph * 5 + seed + k * 1.1) * 1.3);
    fill(ctx, rgba(k < 2 ? WHITE : 0xe8f0f4, a * (1 - k * 0.18)), x + dx, y - k);
  }
}
// rökpuff: rund klump som växer och ljusnar medan den stiger
function puff(ctx, cx, cy, ph) {
  const r = 1 + Math.round(ph * 2.4), a = ph < 0.4 ? 0.95 : 0.95 * (1 - ph) / 0.6, c = mix(0x242022, 0x5a5658, ph);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) fill(ctx, rgba(c, a), cx + x, cy + y);
  fill(ctx, rgba(mix(c, WHITE, 0.35), a), cx - (r >> 1), cy - (r >> 1));
}

// ======================= bakverken =======================
// Samma form som PASTRY_SPR i cafe-art.js: { pal, map }, ungefär 11×8, ljus uppe till vänster.
export const PASTRY_EXTRA = {
  // kringla: blank brun knut med pärlsocker
  kringla: {
    pal: { h: 0xf2b866, B: 0xc8742e, b: 0x96501e, d: 0x5e2c10, w: 0xfffaf0, s: 0xffe2a8 },
    map: [
      '.hBb...hBb.',
      'hswBb.hBwBb',
      'Bb.hBhBb.bb',
      'Bb..wBb..bd',
      'bB.hBbBb.bd',
      '.bBb...bBd.',
      '..bBwBBwd..',
      '...ddddd...',
    ],
  },
  // croissant: gyllene halvmåne med lager
  croissant: {
    pal: { h: 0xfcd88a, H: 0xf6c470, B: 0xe0963e, b: 0xb06a28, d: 0x7a4018, s: 0xfff0c0 },
    map: [
      '....hsH....',
      '...hHHHb...',
      '.hdHHHHHdb.',
      'hHdBHHHBdBb',
      'BBdBBBBBdbb',
      'bb.dbbbd.bd',
      '.d.......d.',
    ],
  },
  // toast: grillad smörgås skuren på diagonalen, grillränder och smält ost
  toast: {
    pal: { c: 0x8a4a1a, T: 0xd8984a, t: 0xf0bc6a, g: 0x5a2c10, k: 0xb8742e, C: 0xfaf0d4, Y: 0xffc830, y: 0xfff09a, o: 0xd89a10 },
    // sedd framifrån mot snittet: grillad ovansida, ljust bröd, smält ost som rinner
    map: [
      '..ccccccc..',
      '.ctgTTgTtc.',
      'ctgTTgTTgTc',
      'kCCCCCCCCCk',
      'yYYyYYYYyYo',
      'kYoCCYCCoCk',
      'kCCCCoCCCCk',
      '.kkkkkkkkk.',
    ],
  },
  // chokladtårta: bit med blank glasyr, gräddtopp, körsbär och gräddlager mellan bottnarna
  chokladtarta: {
    pal: { r: 0xd8304a, R: 0xff7a8a, l: 0x3a7a2a, W: 0xfffaf0, S: 0xe0d4c4, G: 0x7a4428, g: 0x4a2414, k: 0x2e140a, M: 0x6a3418, m: 0x4e2412, C: 0xf4e6d0, c: 0xd8c4a8 },
    map: [
      '.......l...',
      '......rRr..',
      '.....WWrrS.',
      '.GGGGGgGGGg',
      'GgggggggggK',
      'MmMmmmMmmmk',
      'CcCCCCCcCCk',
      'mMmmMmmmMmk',
      'kkkkkkkkkkk',
    ].map((r) => r.replace(/K/g, 'k')),
  },
};
export function pastryExtraSprite(id) { return cached('pX|' + id, () => mapSprite(PASTRY_EXTRA[id].map, PASTRY_EXTRA[id].pal)); }

// ======================= degarna och isen (råvaror) =======================
// Samma form som ING_ICON i cafe-art.js: [rader, palett], 5–6 px.
export const DOUGH_ICON = {
  bulldeg: [['.aab.', 'abbbc', 'abdbc', 'bbbcc', '.ccc.'], { a: 0xfff6e4, b: 0xf0d8a8, c: 0xc8a878, d: 0xfffcf4 }],
  kringeldeg: [['ab..ab', 'ab..bc', 'ab..bc', '.abbc.', '..cc..'], { a: 0xfff2d8, b: 0xe8cc98, c: 0xb8986a }],
  croissantdeg: [['aaaaab', 'bbbbbc', 'yyyyyz', 'bbbbbc', 'cccccc'], { a: 0xfff6e4, b: 0xf0d8a8, c: 0xc8a878, y: 0xfff0a0, z: 0xe0c060 }],
  kladdsmet: [['.kKKk.', 'wkKkkv', 'wwwwwv', '.wwwv.', '..vv..'], { k: 0x4a2414, K: 0x7a4428, w: 0xf4f1ea, v: 0xb6ad9c }],
  toastpaket: [['.cccc.', 'cbbbbc', 'cbYYYy', 'cbYYYy', 'cbbbyc', 'cccccc'], { c: 0xb8742e, b: 0xf4e0b0, Y: 0xffc830, y: 0xd89a10 }],
  is: [['.aab.', 'abbbc', 'abwbc', 'bbbcc', '.ccc.'], { a: 0xffffff, b: 0xc8ecf8, w: 0xffffff, c: 0x7ab8d8 }],
};
export function doughIcon(id) { const d = DOUGH_ICON[id]; return cached('dI|' + id, () => mapSprite(d[0], d[1])); }

// ======================= iskaffet i högt glas =======================
// Samma format som cupRows(d) i cafe-art.js: { rows, pal } → mapSprite. 9×14 före konturen (11×16 efter):
// det böjda sugröret rad 0–2 uppe till höger, glasets väggar x 0 och 7, insidan x 1–6, kanten rad 2, luft rad 3,
// drycken rad 4–11, den tjocka glasbotten rad 12–13. Bas, mjölk, sirap och topping som i koppen.
const LIQ = {
  bonor: [0x9a5226, 0x6e3618, 0x4a200e],
  kakao: [0x9a5a3a, 0x744028, 0x502816],
  te: [0xeaa848, 0xc8822a, 0x9a5a18],
};
const ICE_AT = [[1, 3], [4, 5], [2, 8]];       // isbitarnas övre vänstra hörn (2×2); den första sticker upp ur ytan
const STRAW = [[8, 0], [7, 0], [6, 0], [6, 1], [6, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7]];   // böjt sugrör
const CREAM_G = { 0: '..fFFf....', 1: '.fFqFFf...', 2: 'fFFFFqFf..', 3: 'GfqFFFFg..' };
const KANEL_CREAM = [[3, 0], [2, 1], [5, 1], [1, 2], [4, 2], [6, 2], [3, 3], [5, 3]];
export function glassRows(d = {}) {
  const W = 9, H = 14;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const pal = { G: 0xeaf8fc, g: 0x8ab0bc, r: 0xf4fcff, e: 0xdcf0f6, b: 0xd0eaf2, u: 0xa8ccd8, h: WHITE, T: 0xd9433b, t: 0xfaf6ee };
  const set = (x, y, ch) => { if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = ch; };
  // glaset
  for (let y = 2; y <= 11; y++) { set(0, y, 'G'); set(7, y, 'g'); for (let x = 1; x <= 6; x++) set(x, y, y === 2 ? 'r' : 'e'); }
  for (let x = 0; x <= 7; x++) set(x, 12, x === 0 ? 'G' : x === 7 ? 'g' : x === 1 ? 'h' : 'b');
  for (let x = 1; x <= 6; x++) set(x, 13, 'u');
  const base = d.base && LIQ[d.base];
  let body = 0xdcf0f6;
  if (base) {
    pal[1] = base[0]; pal[2] = base[1]; pal[3] = base[2];
    body = base[1];
    const milk = d.milk || d.top === 'konst';
    if (milk) {
      body = mix(base[1], 0xf4e8d4, 0.55);
      pal.m = 0xfaf2e4; pal.L = body; pal.l = mix(base[1], 0xf4e8d4, 0.3);
    }
    for (let y = 4; y <= 11; y++) for (let x = 1; x <= 6; x++) {
      set(x, y, milk ? (y === 4 ? 'm' : y <= 8 ? 'L' : y === 9 ? 'l' : '2') : (y === 4 ? '1' : y <= 9 ? '2' : '3'));
    }
    if (d.syrup) {
      const S = SYRUP_COL[d.syrup] || 0xf0dc8a;
      pal.S = S; pal.s = mix(S, base[2], 0.35);
      for (let x = 1; x <= 6; x++) { set(x, 11, 'S'); if (x & 1) set(x, 10, 's'); }
    }
  }
  // isbitarna, färgade av drycken (i ett tomt glas ligger de på botten)
  pal.I = mix(body, WHITE, 0.62); pal.i = mix(body, WHITE, 0.34); pal.w = WHITE;
  for (const [ix, iy0] of base ? ICE_AT : [[1, 10], [4, 10], [2, 8]]) {
    const iy = iy0;
    set(ix, iy, 'w'); set(ix + 1, iy, 'I'); set(ix, iy + 1, 'I'); set(ix + 1, iy + 1, 'i');
  }
  // gräddtopp över kanten
  if (base && d.top === 'gradde') {
    Object.assign(pal, { F: 0xfffcf4, f: 0xe6d8c2, q: 0xf2e8d8 });
    for (const [y, r] of Object.entries(CREAM_G)) for (let x = 0; x < W; x++) if (r[x] !== '.') set(x, +y, r[x]);
  }
  // sugröret (röd-vitt); under ytan syns det svagt genom drycken
  pal.k = mix(0xd9433b, body, 0.5);
  STRAW.forEach(([x, y], n) => {
    if (base && y >= 4) { if (!/[wIi]/.test(g[y][x])) set(x, y, 'k'); }
    else if (base || y <= 3) set(x, y, n & 1 ? 't' : 'T');
  });
  if (base && d.top === 'kanel') {
    pal.c = 0x8a4a22;
    for (const [x, y] of KANEL_CREAM) if (/[Ffq]/.test(g[y][x])) set(x, y, 'c');
    for (const x of [2, 4, 6]) if (/[m1]/.test(g[4][x])) set(x, 4, 'c');
  }
  return { rows: g.map((r) => r.join('')), pal };
}
const glassKey = (d) => (d ? `${d.base || '-'}|${d.milk ? 1 : 0}|${d.syrup || '-'}|${d.top || '-'}` : 'tom');
export function glassSprite(d) { return cached('gl|' + glassKey(d), () => { const { rows, pal } = glassRows(d || {}); return mapSprite(rows, pal); }); }

// ======================= bakugnen på bakbänken =======================
// paintOven(P, x, T): 26×18, x..x+25, rader T-17..T (fötterna på T, står på bänkens bakkant som
// vattenkokaren och sirapsflaskorna). Fönstret och lamporna fylls av drawOvenLive varje bildruta.
export const OVEN = { w: 26, h: 18, win: { dx: 4, dy: -12, w: 12, h: 6 }, bar: { dx: 4, dy: -5, w: 12 }, lamp: { dx: 21, dy: -4 } };
export function paintOven(P, x, T) {
  const y0 = T - 17;
  // skugga på bänkskivan
  P.darken(x + 1, T + 1, 26, 1, 0.62); P.darken(x + 2, T + 2, 24, 1, 0.82);
  // kontur och kropp i krämvit emalj
  P.rect(x, y0, 26, 17, 0x17151a);
  area(P, x + 1, y0 + 1, 24, 15, (X, Y, i, j) => {
    let c = i < 2 ? 0xfffcf4 : i > 21 ? 0xc6bdac : 0xf0ebe0;
    if (j === 0) c = 0xffffff;
    if (j === 14) c = 0xb6ad9c;
    return jit(c, X, Y, 401, 0.05);
  });
  // ventilationsspringor uppe
  for (let k = 0; k < 4; k++) P.hl(x + 4 + k * 4, y0 + 2, 2, 0x8e857a);
  // luckan: kromram, handtag, mörkt glas
  area(P, x + 2, y0 + 3, 16, 13, (X, Y, i, j) => (j === 0 ? 0xffffff : j === 12 ? 0x5a646e : chromeAt(i, 16)));
  P.hl(x + 4, y0 + 4, 12, 0x2a2e34);                                  // handtagets skugga
  area(P, x + 4, y0 + 3, 12, 1, (X, Y, i) => chromeAt(i + 2, 16));     // handtaget
  P.px(x + 3, y0 + 3, 0x4a525c); P.px(x + 16, y0 + 3, 0x4a525c);
  const W = OVEN.win, wx = x + W.dx, wy = T + W.dy;
  P.rect(wx - 1, wy - 1, W.w + 2, W.h + 2, 0x1a1618);
  area(P, wx, wy, W.w, W.h, (X, Y, i, j) => qmix(0x3a3236, 0x1e1a1c, j / (W.h - 1), X, Y, 3));
  P.hl(wx, wy + W.h - 2, W.w, 0x5a646e);                               // gallret
  for (let i = 0; i < W.w; i += 3) P.px(wx + i, wy + W.h - 2, 0x8e98a4);
  // glasreflex snett över fönstret
  for (let j = 0; j < W.h; j++) { const rx = wx + 7 - j; if (rx >= wx) P.px(rx, wy + j, 0xffffff, 0.18); if (rx + 1 >= wx) P.px(rx + 1, wy + j, 0xffffff, 0.1); }
  // timerlisten under fönstret (fylls av drawOvenLive)
  P.hl(x + OVEN.bar.dx, T + OVEN.bar.dy, OVEN.bar.w, 0x2a2e34);
  // reglagepanelen: två vred och en lampa
  area(P, x + 19, y0 + 3, 5, 13, (X, Y, i, j) => (i === 0 ? 0xc6bdac : jit(0xe6dfd2, X, Y, 402, 0.04)));
  for (const ky of [y0 + 5, y0 + 9]) {
    disc(P, x + 21.5, ky + 0.5, 1.7, (X, Y, d, dx, dy) => (dx + dy < -0.5 ? 0x6a6a74 : 0x1e1e22));
    P.px(x + 21, ky - 1, 0xf2ece0);
  }
  P.px(x + OVEN.lamp.dx, T + OVEN.lamp.dy, 0x5a1a18);
  P.px(x + OVEN.lamp.dx + 1, T + OVEN.lamp.dy, 0x1e3a1e);
  // fötterna
  P.rect(x + 2, T, 3, 1, 0x1e1e22); P.rect(x + 21, T, 3, 1, 0x1e1e22);
  P.px(x + 3, T, 0x4a4a52); P.px(x + 22, T, 0x4a4a52);
}
// små bullar på plåten i ugnen (färgen följer gräddningen)
const DOUGH_C = [0xf4dcae, 0xfff0d0, 0xc8a070];
const GOLD_C = [0xd88e3e, 0xf4bc6a, 0xa8602a];
const BURNT_C = [0x3a1e10, 0x5a3420, 0x1e0e08];
export function drawOvenLive(ctx, x, T, state = 'idle', f = 0, tm = 0) {
  const W = OVEN.win, wx = x + W.dx, wy = T + W.dy;
  const lamp = (c) => fill(ctx, c, x + OVEN.lamp.dx, T + OVEN.lamp.dy);
  const glamp = (c) => fill(ctx, c, x + OVEN.lamp.dx + 1, T + OVEN.lamp.dy);
  if (state === 'idle') return;
  const pulse = 0.5 + 0.5 * Math.sin(tm * 5);
  // glöden i fönstret
  if (state === 'burnt') {
    for (let j = 0; j < W.h - 1; j++) fill(ctx, mix(0x5a1a10, 0x2a1210, j / (W.h - 1)), wx, wy + j, W.w, 1);
    fill(ctx, 0x2a2a30, wx, wy, W.w, 1);
  } else {
    const hot = state === 'ready' ? 0.6 : 0.75 + pulse * 0.25;
    for (let j = 0; j < W.h - 1; j++) fill(ctx, mix(0x6a2a10, 0xff8a30, hot * (0.55 + 0.45 * (1 - j / (W.h - 2)))), wx, wy + j, W.w, 1);
    fill(ctx, mix(0xffa040, 0xfff0a0, hot), wx, wy, W.w, 1);                       // värmeslingan
    for (let i = 1; i < W.w; i += 3) fill(ctx, mix(0xd06020, 0xffd080, pulse), wx + i, wy + 1, 1, 1);
  }
  // tre bullar på gallret
  const by = wy + W.h - 4;
  const cols = state === 'burnt' ? BURNT_C : DOUGH_C.map((c, k) => mix(c, GOLD_C[k], state === 'ready' ? 1 : clamp(f, 0, 1)));
  for (let k = 0; k < 3; k++) {
    const bx = wx + 1 + k * 4;
    fill(ctx, cols[0], bx, by + 1, 3, 1); fill(ctx, cols[1], bx, by, 2, 1); fill(ctx, cols[0], bx + 2, by, 1, 1);
    fill(ctx, cols[2], bx, by + 1, 1, 1); fill(ctx, cols[2], bx + 2, by + 1, 1, 1);
    if (state !== 'burnt' && (state === 'ready' || f > 0.6)) fill(ctx, 0x7a3814, bx + 1, by + 1, 1, 1);
  }
  // reflexen ovanpå glöden
  for (let j = 0; j < W.h - 1; j++) { const rx = wx + 7 - j; if (rx >= wx) fill(ctx, 'rgba(255,255,255,0.16)', rx, wy + j); }
  // timerlisten
  const bw = OVEN.bar.w, bxx = x + OVEN.bar.dx, byy = T + OVEN.bar.dy;
  if (state === 'baking') {
    const n = Math.round(clamp(f, 0, 1) * bw);
    fill(ctx, 0xf0a030, bxx, byy, n, 1);
    if (n < bw && pulse > 0.5) fill(ctx, 0xffe08a, bxx + n, byy, 1, 1);
    lamp(pulse > 0.5 ? 0xffb030 : 0xa85a10);
  } else if (state === 'ready') {
    fill(ctx, 0x6ef06a, bxx, byy, bw, 1);
    glamp(Math.sin(tm * 8) > 0 ? 0x8aff7a : 0x2a7a2a);
    // ånga ur springorna
    for (let k = 0; k < 3; k++) wisp(ctx, x + 5 + k * 5, T - 18, (tm * 0.7 + k * 0.37) % 1, k * 2);
  } else if (state === 'burnt') {
    fill(ctx, 0xd9433b, bxx, byy, bw, 1);
    lamp(Math.sin(tm * 10) > 0 ? 0xff4a3a : 0x7a1a18);
    // rökpuffar
    for (let k = 0; k < 4; k++) {
      const ph = (tm * 0.5 + k * 0.25) % 1;
      puff(ctx, x + 5 + k * 5 + Math.round(Math.sin(tm * 2 + k) * 1.5 + ph * 3), T - 19 - Math.round(ph * 14), ph);
    }
  }
}

// ======================= grillen (kontaktgrill) på bakbänken =======================
// paintGrill(P, x, T): 22×12, x..x+21, rader T-11..T (fötterna på T; handtaget når x och x+21).
export const GRILL = { w: 22, h: 12, gap: -5, lamps: [{ dx: 16, dy: -2 }, { dx: 18, dy: -2 }] };
export function paintGrill(P, x, T) {
  P.darken(x + 1, T + 1, 22, 1, 0.62); P.darken(x + 2, T + 2, 20, 1, 0.82);
  // underdelen: krom med mörk kontur
  P.rect(x, T - 5, 22, 5, 0x17151a);
  area(P, x + 1, T - 4, 20, 4, (X, Y, i, j) => (j === 0 ? 0xeef3f6 : j === 3 ? 0x4a525c : chromeAt(i, 20)));
  // grillplattan (springan mellan plattorna)
  P.hl(x + 2, T + GRILL.gap, 18, 0x2a2226);
  for (let i = 0; i < 18; i += 2) P.px(x + 2 + i, T + GRILL.gap, 0x4a3e3a);
  // locket: svart lack med kromlist och handtag
  // välvt lock: kontur, blank överkant, mörk lack
  P.hl(x + 4, T - 11, 14, 0x17151a);
  P.rect(x + 2, T - 10, 18, 4, 0x17151a);
  P.rect(x + 1, T - 9, 20, 3, 0x17151a);
  area(P, x + 3, T - 10, 16, 1, (X, Y, i) => (i < 3 ? 0x8a929c : i > 12 ? 0x3a3a42 : 0x5a5e68));
  area(P, x + 2, T - 9, 18, 2, (X, Y, i, j) => {
    let c = i < 2 ? 0x4a4a52 : i > 15 ? 0x141416 : 0x26262c;
    if (j === 0 && i > 2 && i < 7) c = 0x6a6e78;                       // glans uppe till vänster
    return jit(c, X, Y, 411, 0.05);
  });
  // handtaget: en kromstång tvärs över fronten, bredare än locket
  P.hl(x, T - 7, 22, 0x17151a);
  area(P, x + 1, T - 7, 20, 1, (X, Y, i) => chromeAt(i, 20));
  P.hl(x + 1, T - 6, 20, 0x0e0c0e);
  P.px(x + 3, T - 6, 0x4a525c); P.px(x + 18, T - 6, 0x4a525c);
  // lampor (fylls av drawGrillLive) och fötter
  for (const L of GRILL.lamps) P.px(x + L.dx, T + L.dy, 0x2a2a30);
  P.px(x + 3, T - 2, 0x2a2a30); P.px(x + 4, T - 2, 0x2a2a30);         // vred
  P.rect(x + 2, T, 3, 1, 0x1e1e22); P.rect(x + 17, T, 3, 1, 0x1e1e22);
}
export function drawGrillLive(ctx, x, T, state = 'idle', f = 0, tm = 0) {
  if (state === 'idle') return;
  const gy = T + GRILL.gap, l0 = GRILL.lamps[0], l1 = GRILL.lamps[1];
  const pulse = 0.5 + 0.5 * Math.sin(tm * 6);
  if (state === 'grilling') {
    // glöd ur springan, fräs och ånga
    for (let i = 0; i < 18; i++) fill(ctx, mix(0xc05a18, 0xffb040, (Math.sin(tm * 7 + i * 1.3) + 1) / 2), x + 2 + i, gy, 1, 1);
    fill(ctx, pulse > 0.5 ? 0xffb030 : 0xa85a10, x + l0.dx, T + l0.dy);
    for (let k = 0; k < 4; k++) {
      const ph = (tm * 1.6 + k * 0.29) % 1;
      if (hash(k, Math.floor(tm * 1.6 + k * 0.29), 7) > 0.5) {           // gnistor/fett som fräser
        fill(ctx, rgba(0xfff0a0, 1 - ph), x + 3 + k * 5 + Math.round(ph * 2), gy - 1 - Math.round(ph * 2));
      }
      if (k < 3) wisp(ctx, x + 5 + k * 6, T - 13, (tm * 0.8 + k * 0.33) % 1, k * 3, 8);
    }
    // liten timer: fyllnad i handtaget
    const n = Math.round(clamp(f, 0, 1) * 16);
    fill(ctx, 'rgba(255,176,48,0.55)', x + 3, T - 7, n, 1);
  } else if (state === 'ready') {
    // toasten sticker ut mellan plattorna: gyllene, grillränder och ost som rinner
    fill(ctx, 0xa85e22, x + 1, gy - 1, 20, 1);
    fill(ctx, 0xe0a050, x + 1, gy, 20, 1);
    for (let i = 2; i < 20; i += 4) fill(ctx, 0x6a3414, x + 1 + i, gy, 1, 1);
    fill(ctx, 0xffc830, x + 2, gy + 1, 18, 1);
    for (const dx of [4, 11, 16]) { fill(ctx, 0xffc830, x + dx, gy + 2, 1, 1 + ((Math.floor(tm * 2) + dx) % 2)); }
    fill(ctx, 0xffe680, x + 3, gy + 1, 3, 1);
    fill(ctx, Math.sin(tm * 8) > 0 ? 0x8aff7a : 0x2a7a2a, x + l1.dx, T + l1.dy);
    for (let k = 0; k < 2; k++) wisp(ctx, x + 7 + k * 7, T - 13, (tm * 0.7 + k * 0.5) % 1, k * 2, 8);
  } else if (state === 'burnt') {
    fill(ctx, 0x2a1a10, x + 2, gy, 18, 1);
    fill(ctx, 0x1e0e08, x + 1, gy - 1, 20, 1);
    fill(ctx, Math.sin(tm * 10) > 0 ? 0xff4a3a : 0x7a1a18, x + l0.dx, T + l0.dy);
    for (let k = 0; k < 3; k++) {
      const ph = (tm * 0.5 + k * 0.33) % 1;
      puff(ctx, x + 5 + k * 6 + Math.round(Math.sin(tm * 2 + k) * 1.5 + ph * 3), T - 14 - Math.round(ph * 13), ph);
    }
  }
}

// ======================= ismaskinen på golvet =======================
// paintIceMachine(P, x, y): 24×30, x..x+23, rader y-29..y (nederkanten på y, som mjölkbackarna i CRATES).
export const ICE = { w: 24, h: 30, win: { dx: 5, dy: -22, w: 14, h: 6 }, led: { dx: 19, dy: -12 } };
export function paintIceMachine(P, x, y) {
  const y0 = y - 29;
  P.ell(x + 12, y, 13, 2.2, 0x1a0e06, 0.45);                            // skugga på golvet
  P.rect(x, y0, 24, 29, 0x17151a);
  // stålkroppen: borstat stål i kolumner, ljust uppe till vänster
  area(P, x + 1, y0 + 1, 22, 27, (X, Y, i, j) => {
    let c = CHROME[clamp(Math.floor(i / 22 * 12), 0, 11)];
    c = mix(c, 0xb4bec8, 0.45);
    if (hash(X, 0, 421) > 0.75) c = mix(c, 0xeef3f6, 0.25);
    if (j === 0) c = 0xffffff;
    if (j === 1) c = mix(c, 0x4a525c, 0.4);
    return jit(c, X, Y, 422, 0.03);
  });
  // isluckan: infälld, med handtag och ett fönster mot isen
  const W = ICE.win, wx = x + W.dx, wy = y + W.dy;
  P.bevel(x + 3, y0 + 4, 18, 12, 0x5a646e, 0xeef3f6);
  area(P, x + 4, y0 + 5, 16, 10, (X, Y, i) => mix(chromeAt(i, 16), 0x8e98a4, 0.5));
  area(P, x + 6, y0 + 5, 12, 1, (X, Y, i) => chromeAt(i, 12));          // handtaget
  P.hl(x + 6, y0 + 6, 12, 0x2a2e34);
  P.rect(wx - 1, wy - 1, W.w + 2, W.h + 2, 0x1a2a34);
  area(P, wx, wy, W.w, W.h, (X, Y, i, j) => {
    if (j < 2) return qmix(0x2a4a5a, 0x3a6a80, j / 2, X, Y, 2);
    // högen med isbitar
    const cx = (i + (j & 1 ? 1 : 0)) % 3, top = j === 2 && (i % 4 === 1 || i % 4 === 2) ? null : 1;
    if (top === null) return 0x3a6a80;
    return cx === 0 ? 0xffffff : cx === 1 ? 0xc8ecf8 : 0x7ab8d8;
  });
  for (let j = 0; j < W.h; j++) { const rx = wx + 9 - j; if (rx >= wx && rx < wx + W.w) P.px(rx, wy + j, 0xffffff, 0.3); }
  // panelen: snöflinga och blå lampa
  P.rect(x + 3, y - 13, 18, 3, 0x22262c); P.hl(x + 3, y - 11, 18, 0x4a525c);
  pmap(P, x + 4, y - 13, ['#.#', '.#.', '#.#'].map((r) => r.replace(/#/g, 'a')), { a: 0x9ad8f4 });
  P.px(x + ICE.led.dx, y + ICE.led.dy, 0x1a4a80);
  P.px(x + ICE.led.dx - 2, y + ICE.led.dy, 0x3a4048);
  // galler nedtill och fötter
  for (let k = 0; k < 3; k++) { P.hl(x + 4, y - 8 + k * 2, 16, 0x2a2e34); P.hl(x + 4, y - 7 + k * 2, 16, 0xdce4ea); }
  P.hl(x + 1, y - 1, 22, 0x4a525c);
  P.rect(x + 2, y, 3, 1, 0x1e1e22); P.rect(x + 19, y, 3, 1, 0x1e1e22);
}
export function drawIceLive(ctx, x, y, busy = false, tm = 0) {
  const W = ICE.win, wx = x + W.dx, wy = y + W.dy;
  const blink = Math.sin(tm * (busy ? 9 : 2)) > (busy ? 0 : -0.3);
  fill(ctx, blink ? 0x40b0ff : 0x2a6ab0, x + ICE.led.dx, y + ICE.led.dy);
  if (blink) fill(ctx, 'rgba(160,220,255,0.35)', x + ICE.led.dx - 1, y + ICE.led.dy, 3, 1);
  // frost som glittrar
  for (let k = 0; k < 3; k++) {
    const p = Math.floor(tm * 2 + k * 0.7);
    if (hash(p, k, 431) > 0.55) fill(ctx, 0xffffff, wx + Math.floor(hash(p, k, 432) * W.w), wy + 2 + Math.floor(hash(p, k, 433) * (W.h - 2)));
  }
  if (busy) {
    // isbitar som faller ner i högen
    for (let k = 0; k < 2; k++) {
      const ph = (tm * 2.2 + k * 0.5) % 1, cx = wx + 3 + k * 6, cy = wy + Math.floor(ph * 3);
      fill(ctx, 0xffffff, cx, cy, 1, 1); fill(ctx, 0xc8ecf8, cx + 1, cy, 1, 1); fill(ctx, 0xc8ecf8, cx, cy + 1, 1, 1); fill(ctx, 0x7ab8d8, cx + 1, cy + 1, 1, 1);
    }
    // kall dimma ur luckans kant
    for (let k = 0; k < 3; k++) {
      const ph = (tm * 0.8 + k * 0.33) % 1;
      fill(ctx, rgba(0xe8f6ff, (1 - ph) * 0.5), x + 4 + k * 7 + Math.round(Math.sin(tm * 2 + k) * 1.5), y - 30 - Math.round(ph * 6), 2, 1);
    }
  }
}

// ======================= plåten i händerna =======================
// trayCanvas(id): 14×6 med kontur, tre små bakverk på en bakplåt.
const MINI = {
  bulle: (P, x, y) => { pmap(P, x, y, ['.hB.', 'hcwB', 'BBcb'], { h: 0xf4bc6a, B: 0xd88e3e, b: 0xa8602a, c: 0x7a3814, w: 0xfffaf0 }); },
  kringla: (P, x, y) => { pmap(P, x, y, ['hB.B', 'BwBb', '.bb.'], { h: 0xf2b866, B: 0xc8742e, b: 0x8a4418, w: 0xfffaf0 }); },
  croissant: (P, x, y) => { pmap(P, x, y, ['.hH.', 'hBdB', 'b..b'], { h: 0xfcd88a, H: 0xf6c470, B: 0xe0963e, b: 0xb06a28, d: 0x7a4018 }); },
  kladd: (P, x, y) => { pmap(P, x, y, ['.Wr.', 'tTtk', 'mMmK'], { W: 0xfffaf0, r: 0xd8304a, t: 0x5a2e1c, T: 0xefe6e0, k: 0x7c4226, m: 0x42200f, M: 0x6a3418, K: 0x2e140a }); },
  prinsess: (P, x, y) => { pmap(P, x, y, ['.r..', 'HGGg', 'GGge'], { r: 0xf890c0, H: 0xd8f2c0, G: 0xa6d886, g: 0x6ea85a, e: 0x4a8440 }); },
  chokladtarta: (P, x, y) => { pmap(P, x, y, ['..r.', 'GGGg', 'mCmk'], { r: 0xd8304a, G: 0x7a4428, g: 0x4a2414, m: 0x5a2a14, C: 0xf4e6d0, k: 0x2e140a }); },
  toast: (P, x, y) => { pmap(P, x, y, ['.cT.', 'cTgT', 'YYYo'], { c: 0xa85e22, T: 0xe0a050, g: 0x6a3414, Y: 0xffc830, o: 0xd89a10 }); },
};
export function trayCanvas(id) {
  return cached('tray|' + id, () => pixSprite(12, 4, (P) => {
    const draw = MINI[id] || MINI.bulle;
    for (let k = 0; k < 3; k++) draw(P, k * 4, 0);
    area(P, 0, 3, 12, 1, (X, Y, i) => chromeAt(i, 12));
    P.px(0, 3, 0xeef3f6);
  }));
}

// ======================= ikoner på butikens kort =======================
// equipIcon(id): 22×18 med kontur (målas 20×16).
const EQUIP = {
  vattenkokare(P) {
    // vattenkokare i krom + två teburkar
    area(P, 1, 4, 10, 12, (X, Y, i) => chromeAt(i, 10));
    P.hl(1, 4, 10, 0xffffff);
    P.hl(2, 3, 8, 0x1e1e22); P.rect(4, 1, 3, 2, 0x1e1e22); P.px(4, 1, 0x5a5a62);
    P.vl(11, 6, 7, 0x2a2a30); P.px(11, 6, 0x2a2a30); P.hl(10, 6, 2, 0x2a2a30); P.hl(10, 12, 2, 0x2a2a30);
    P.px(0, 7, 0x8e98a4); P.px(0, 6, 0xc4ccd4);
    P.px(5, 12, 0xd9433b);
    P.hl(1, 15, 10, 0x4a525c);
    for (const [tx, c] of [[13, 0x3aa890], [17, 0xc9a44a]]) {
      P.rect(tx, 7, 3, 9, c); P.vl(tx, 7, 9, mix(c, WHITE, 0.4)); P.vl(tx + 2, 8, 8, mul(c, 0.65));
      P.hl(tx, 6, 3, 0x2a2a30); P.px(tx + 1, 10, 0xfaf6ee); P.px(tx + 1, 11, 0xfaf6ee);
    }
  },
  kryddhylla(P) {
    // hylla i ek med kanelburk, strödosa och en burk med stjärnanis
    P.hl(0, 13, 20, 0xc8904e); P.hl(0, 14, 20, 0x8a5628); P.hl(0, 15, 20, 0x4a2c12);
    P.vl(2, 13, 3, 0x4a2c12); P.vl(17, 13, 3, 0x4a2c12);
    // glasburk med kanelstänger
    P.rect(1, 6, 6, 7, 0xdcf0f6); P.vl(1, 6, 7, 0xffffff); P.vl(6, 7, 6, 0x8ab0bc);
    for (let k = 0; k < 3; k++) { P.vl(2 + k * 2, 2 + k, 10 - k, 0xb86a34); P.px(2 + k * 2, 2 + k, 0x7a3a18); P.px(3 + k * 2, 4 + k, 0xd88a4a); }
    // strödosa i krom
    area(P, 8, 5, 5, 8, (X, Y, i) => chromeAt(i, 5));
    P.hl(8, 4, 5, 0x8e98a4); P.px(9, 4, 0x2a2a30); P.px(11, 4, 0x2a2a30);
    P.rect(8, 8, 5, 2, 0xb86a34);
    // liten burk med kryddnejlika
    P.rect(14, 8, 5, 5, 0xf0d27a); P.hl(14, 8, 5, 0xfff0a8); P.vl(18, 9, 4, 0x8a6a28);
    P.hl(14, 7, 5, 0x6a3a1e); P.px(15, 10, 0x6a3a1e); P.px(17, 11, 0x6a3a1e); P.px(16, 9, 0x6a3a1e);
  },
  lattekannor(P) {
    // två mjölkkannor i stål och ett hjärta i skum
    for (const [kx, tall] of [[1, 11], [9, 9]]) {
      area(P, kx, 16 - tall, 7, tall, (X, Y, i) => chromeAt(i, 7));
      P.hl(kx, 16 - tall, 7, 0xffffff);
      P.px(kx - 1, 17 - tall, 0xc4ccd4); P.px(kx - 1, 18 - tall, 0xdce4ea);    // pipen
      P.vl(kx + 7, 18 - tall, 4, 0x6a747e); P.px(kx + 7, 17 - tall, 0x8e98a4); // handtaget
    }
    pmap(P, 14, 1, ['.r.r.', 'rRrrr', 'rrrrr', '.rrr.', '..r..'], { r: 0xf6a0c0, R: 0xffd8e6 });
  },
  bakugn(P) {
    P.rect(0, 2, 20, 13, 0x17151a);
    area(P, 1, 3, 18, 11, (X, Y, i, j) => (j === 0 ? 0xffffff : i < 1 ? 0xfffcf4 : i > 16 ? 0xc6bdac : 0xf0ebe0));
    area(P, 2, 5, 11, 8, (X, Y, i, j) => (j === 0 ? 0xffffff : chromeAt(i, 11)));
    P.rect(3, 7, 9, 5, 0x1a1618);
    area(P, 4, 8, 7, 3, (X, Y, i, j) => (j === 0 ? 0xffd080 : j === 1 ? 0xff9a3a : 0xd8602a));
    P.hl(4, 10, 7, 0xd88e3e); P.px(5, 10, 0xf4bc6a); P.px(8, 10, 0xf4bc6a);
    P.px(5, 8, 0xffffff); P.px(4, 9, 0xfff0c0);
    for (const ky of [5, 9]) { P.rect(14, ky, 3, 2, 0x1e1e22); P.px(14, ky, 0x6a6a74); }
    P.px(15, 12, 0x6ef06a);
    P.rect(2, 15, 3, 1, 0x1e1e22); P.rect(15, 15, 3, 1, 0x1e1e22);
    // ånga
    P.px(6, 1, 0xffffff); P.px(7, 0, 0xffffff); P.px(11, 1, 0xffffff); P.px(12, 0, 0xffffff);
  },
  grill(P) {
    // locket
    P.rect(1, 3, 18, 5, 0x17151a);
    area(P, 2, 4, 16, 3, (X, Y, i, j) => (j === 0 ? 0x6a6a74 : i < 2 ? 0x4a4a52 : i > 13 ? 0x141416 : 0x26262c));
    area(P, 3, 7, 14, 1, (X, Y, i) => chromeAt(i, 14));
    // toasten mellan plattorna
    P.hl(0, 9, 20, 0xa85e22); P.hl(0, 10, 20, 0xe0a050);
    for (let i = 2; i < 20; i += 4) P.px(i, 10, 0x6a3414);
    P.hl(1, 11, 18, 0xffc830); P.px(5, 12, 0xffc830); P.px(12, 12, 0xffc830); P.hl(2, 11, 3, 0xffe680);
    // underdelen
    area(P, 1, 12, 18, 3, (X, Y, i, j) => (j === 0 ? 0xeef3f6 : j === 2 ? 0x4a525c : chromeAt(i, 18)));
    P.px(5, 12, 0xffc830); P.px(12, 12, 0xffc830);
    P.px(15, 13, 0x6ef06a);
    P.rect(2, 15, 3, 1, 0x1e1e22); P.rect(15, 15, 3, 1, 0x1e1e22);
    P.px(6, 1, 0xffffff); P.px(7, 0, 0xffffff); P.px(12, 1, 0xffffff); P.px(13, 0, 0xffffff);
  },
  siraphylla(P) {
    P.hl(0, 14, 20, 0xa0703e); P.hl(0, 15, 20, 0x4a2c12);
    const cols = [0xf0d890, 0xd08a2a, 0x8a4a1a];
    cols.forEach((c, k) => {
      const x0 = 1 + k * 6;
      P.rect(x0, 5, 5, 9, c); P.vl(x0, 5, 9, mix(c, WHITE, 0.45)); P.vl(x0 + 4, 6, 8, mul(c, 0.65));
      P.rect(x0, 8, 5, 3, 0xfaf6ee); P.px(x0 + 2, 9, [0xc9a44a, 0xd9433b, 0x6a3a1e][k]);
      P.rect(x0 + 1, 4, 3, 1, 0x2a2a30); P.vl(x0 + 2, 2, 2, 0x4a4a52); P.hl(x0 + 1, 1, 3, 0x5a5a62); P.px(x0 + 1, 1, 0x8a8a94); P.px(x0 + 4, 1, 0x2a2a30);
    });
  },
  graddsifon(P) {
    // sifonen i krom med röd rand, svart topp och munstycke; en gräddtopp bredvid
    area(P, 3, 5, 7, 11, (X, Y, i) => chromeAt(i, 7));
    P.hl(3, 5, 7, 0xffffff);
    P.rect(3, 2, 7, 3, 0x2a2a30); P.hl(3, 2, 7, 0x5a5a62);
    P.rect(10, 1, 3, 2, 0x2a2a30); P.vl(12, 0, 2, 0x2a2a30);
    P.rect(3, 10, 7, 2, 0xd9433b); P.hl(3, 10, 7, 0xff7a6a);
    pmap(P, 12, 8, ['...F..', '..fFF.', '.fFsFf', 'fFFFFs', 'wwwwww', '.wwww.'], { F: 0xfffcf4, f: 0xe6d8c2, s: 0xf2e8d8, w: 0x4f8468 });
  },
  ismaskin(P) {
    P.rect(1, 0, 14, 16, 0x17151a);
    area(P, 2, 1, 12, 14, (X, Y, i, j) => (j === 0 ? 0xffffff : mix(chromeAt(i, 12), 0xb4bec8, 0.45)));
    P.bevel(3, 3, 10, 6, 0x5a646e, 0xeef3f6);
    area(P, 4, 5, 8, 3, (X, Y, i, j) => (j === 0 ? 0x3a6a80 : (i + j) % 3 === 0 ? 0xffffff : (i + j) % 3 === 1 ? 0xc8ecf8 : 0x7ab8d8));
    area(P, 4, 4, 8, 1, (X, Y, i) => chromeAt(i, 8));
    P.rect(3, 10, 10, 2, 0x22262c); P.px(11, 10, 0x40b0ff); P.px(4, 10, 0x9ad8f4);
    P.hl(3, 13, 10, 0x2a2e34);
    pmap(P, 15, 10, ['aab.', 'abbc', 'abwc', 'bccc'], { a: 0xffffff, b: 0xc8ecf8, w: 0xffffff, c: 0x7ab8d8 });
  },
};
export function equipIcon(id) {
  return cached('eq|' + id, () => pixSprite(20, 16, (P) => (EQUIP[id] || EQUIP.bakugn)(P)));
}

// ======================= ikoner på anställningens kort =======================
// staffIcon(role): 16×16 med kontur (målas 14×14).
const STAFF = {
  kassor(P) {
    // kassaapparat i mässing: sifferfönster överst, tangenter, låda och vev
    area(P, 3, 0, 8, 5, (X, Y, i, j) => (i === 0 || j === 0 || i === 7 ? 0x7a5c1e : 0x2a1e14));
    P.rect(4, 1, 6, 3, 0xfaf6ee); P.hl(4, 3, 6, 0xd8d0c0);
    pmap(P, 4, 1, ['##.###', '.#..#.'], { '#': 0xd9433b });
    area(P, 1, 5, 12, 6, (X, Y, i, j) => BRASS[clamp(Math.floor(i / 12 * 4 + j * 0.15), 0, 4)]);
    P.hl(1, 5, 12, 0xfff0a8); P.vl(1, 5, 6, 0xfff0a8);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { P.px(2 + k * 2 + r, 6 + r * 2, r && k === 3 ? 0xd9433b : 0xf4f1ea); P.px(3 + k * 2 + r, 6 + r * 2, 0x3a2810); }
    area(P, 0, 11, 14, 3, (X, Y, i, j) => (j === 0 ? 0xfff0a8 : j === 2 ? 0x5a4214 : BRASS[2]));
    P.px(7, 12, 0x2a1e14);
    P.vl(13, 6, 3, 0x8a6a28); P.px(13, 5, 0x2a1e14);
  },
  bagare(P) {
    // vit bagarmössa och en kanelbulle
    pmap(P, 1, 0, [
      '..hWWhWW....',
      '.hWWWWWWWs..',
      'hWWWWWWWWWs.',
      'hWWsWWWsWWs.',
      '.hWWWWWWWs..',
      '..bbbbbbb...',
      '..BBBBBBB...',
    ], { h: 0xffffff, W: 0xf4f1ea, s: 0xc6bdac, b: 0xdcd6ca, B: 0xb6ad9c });
    pmap(P, 3, 8, ['..hhBb..', '.hBcBBb.', 'hBcBwcBb', 'BcBcBBcb', '.bBccBbd', '..dbbbd.'], { h: 0xf6c476, B: 0xda8e3e, b: 0xa8602a, c: 0x7a3814, w: 0xfffaf0, d: 0x5e2c10 });
  },
  konditor(P) {
    // tårta med rosa glasyr, gräddtoppar och ett körsbär
    pmap(P, 0, 0, [
      '......l.......',
      '.....rRr......',
      '.....rrr......',
      '..F.FFFF.F....',
      '.pPPPPPPPPPp..',
      'pPPPPPpPPPPPp.',
      'pPpPPPPPPpPPq.',
      'CCCCCCCCCCCCc.',
      'mMmmMmmmMmmmk.',
      'CcCCCCCcCCCCc.',
      'mmMmmmMmmmMmk.',
      'kkkkkkkkkkkkk.',
      '.ttttttttttt..',
    ], { l: 0x3a7a2a, r: 0xd8304a, R: 0xff7a8a, F: 0xfffcf4, p: 0xf6b0c8, P: 0xf890c0, q: 0xc8407a, C: 0xfff4e0, c: 0xd8c4a8, m: 0xf0d090, M: 0xe0b870, k: 0xa87a40, t: 0xd6dce4 });
  },
  barista(P) {
    // kopp på fat sedd ovanifrån: crema och ett vitt lattehjärta
    disc(P, 6.5, 7.5, 6.6, (X, Y, d, dx, dy) => (d > 5.8 ? (dx + dy < 0 ? 0xf4f1ea : 0xaea493) : d > 5 ? 0xdcd6ca : null));
    disc(P, 6.5, 7.5, 5, (X, Y, d, dx, dy) => (d > 4.2 ? (dx + dy < 0 ? WHITE : 0xc6bdac) : d > 3.3 ? 0x8a4a22 : 0xb87a40));
    P.rect(11, 6, 3, 3, 0xf4f1ea); P.px(13, 7, 0xc6bdac); P.px(12, 7, 0xb6ad9c);       // örat
    pmap(P, 4, 5, ['##.##', '#####', '.###.', '..#..'], { '#': 0xfffaf0 });
    P.px(5, 6, WHITE);
  },
  servitor(P) {
    // bricka i mässing med en kopp och ett block med penna
    pmap(P, 1, 2, ['.WWWW..', 'W2112W.', 'wWWWWwgg', '.wWWw..g', '..ww..g.'], { W: 0xf4f1ea, w: 0xc6bdac, 1: 0xd99c5c, 2: 0xae682c, g: 0xb6ad9c });
    P.rect(9, 1, 4, 6, 0xfaf6ee); P.hl(9, 1, 4, 0xd9433b); P.vl(12, 2, 5, 0xd8d0c0);
    P.hl(10, 3, 2, 0x6a6a7a); P.hl(10, 5, 2, 0x6a6a7a);
    P.vl(13, 0, 6, 0xf0d27a); P.px(13, 6, 0x2a2018); P.px(13, 0, 0xd9433b);
    area(P, 0, 7, 14, 1, (X, Y, i) => BRASS[clamp(Math.floor(i / 14 * 4), 0, 3)]);
    area(P, 0, 8, 14, 2, (X, Y, i, j) => (j === 0 ? 0xb08a34 : 0x7a5c1e));
    P.px(0, 7, 0xfff0a8);
    // handen under brickan
    pmap(P, 4, 10, ['.hhhh.', 'hHHHHs', '.sss..'], { h: 0xf2c49a, H: 0xe0a87a, s: 0xb07850 });
  },
};
export function staffIcon(role) {
  return cached('st|' + role, () => pixSprite(14, 14, (P) => (STAFF[role] || STAFF.barista)(P)));
}
