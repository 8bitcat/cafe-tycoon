// Kopparna, muggarna, bakverken, faten, pratbubblorna och råvarornas ikoner.
// Kopparna och bakverken kommer från Pixelcitys kafé (D:\GamesProjects\snabbfilen\js\jobs\jobb-kafe.js:
// CUP_ROWS, MUG_ROWS, PASTRY_SPR, bubble, checkMark …). Här byggs varje dryck ur sitt recept
// (bas, mjölk, sirap, topping), så att en egen dryck från designern ser likadan ut i designern, i
// handen, i pratbubblan och på disken.
import { mix, mul, css } from './core/floor-pix.js';

export const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const SPR = new Map();
export function cached(key, make) { let c = SPR.get(key); if (!c) { c = make(); SPR.set(key, c); } return c; }

// ---------- pixelrutnät (används av ui.js för ikonerna) ----------
export const grid = (w, h) => ({ w, h, d: new Array(w * h).fill(-1) });
export function gset(G, x, y, c) { if (x >= 0 && y >= 0 && x < G.w && y < G.h) G.d[y * G.w + x] = c; }
export function gblit(G, S, ox, oy) { for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { const v = S.d[y * S.w + x]; if (v !== -1) gset(G, x + ox, y + oy, v); } }
// 1 px "sel-out"-kontur: mörkare ton av grannpixeln
export function outlined(G) {
  const O = grid(G.w + 2, G.h + 2);
  gblit(O, G, 1, 1);
  const src = O.d.slice();
  for (let y = 0; y < O.h; y++) for (let x = 0; x < O.w; x++) {
    if (src[y * O.w + x] !== -1) continue;
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= O.w || yy >= O.h || src[yy * O.w + xx] === -1 || typeof src[yy * O.w + xx] === 'string') continue;
      O.d[y * O.w + x] = mix(mul(src[yy * O.w + xx], 0.42), 0x1c1418, 0.4);
      break;
    }
  }
  return O;
}
export function gCanvas(G) {
  const c = newCanvas(G.w, G.h), x2 = c.getContext('2d');
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const v = G.d[y * G.w + x];
    if (v === -1) continue;
    x2.fillStyle = typeof v === 'string' ? v : css(v);
    x2.fillRect(x, y, 1, 1);
  }
  return c;
}
// pixelkarta → canvas med kontur; tomma rader överst tas bort så att alla sprites står på sin nedersta rad
export function mapSprite(map, pal) {
  const rs = map.slice();
  while (rs.length && ![...rs[0]].some((ch) => pal[ch] !== undefined)) rs.shift();
  const w = Math.max(...rs.map((r) => r.length)), G = grid(w, rs.length);
  rs.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (pal[row[x]] !== undefined) gset(G, x, y, pal[row[x]]); });
  return gCanvas(outlined(G));
}

// ---------- kärlen ----------
// Vit porslinskopp på fat (espresso). Rad 0 = plats för skumtopp, rad 2–5 = ytan (1 ljus mitt, 2 mellan,
// 3 mörk kant), rad 6 = bandet (sirapens färg), rad 10–11 = fatet.
const CUP_ROWS = [
  '.............',
  '..WWWWWWWW...',
  '.W33333333W..',
  'W3222222223W.',
  'W2211111122W.',
  '.W22222222W..',
  '.wRRRRRRRRwgg',
  '.WRWWWWWWvw.g',
  '..WWWWWWvwgg.',
  '...wwwwwww...',
  'PPPPPPPPPPPPp',
  '.ppppppppppp.',
];
const CUP_PAL = { W: 0xf4f1ea, w: 0xc6bdac, v: 0xdcd4c6, R: 0xffffff, g: 0xb6ad9c, P: 0xeae4da, p: 0xaea493 };
// Emaljmugg med vit kant och vita prickar (kakao: röd, te: mintgrön)
const MUG_ROWS = [
  '..............',
  '..EEEEEEEE....',
  '.E33333333E...',
  'E3222222223E..',
  'E2211111122E..',
  '.E22222222E...',
  '.MRRRRRRRRmkk.',
  '.LMMMMMMMMmm.k',
  '.LMdMMMMMdmm.k',
  '.LMMMMdMMMmmkk',
  '.MMMMMMMMMmm..',
  '..mmmmmmmmm...',
];
const MUG_PAL = {
  kakao: { E: 0xf4f1ea, R: 0xf4f1ea, M: 0xcf3a3a, L: 0xf07a6e, m: 0x8e1c22, d: 0xfff4ea, k: 0xa8262c },
  te: { E: 0xf4f1ea, R: 0xf4f1ea, M: 0x3aa890, L: 0x7ad8c0, m: 0x1e6a58, d: 0xfff4ea, k: 0x2a8070 },
};
// ytan i koppen (rad 2–5)
const SURF = {
  bonor: { pal: { 1: 0xd99c5c, 2: 0xae682c, 3: 0x5a2a12, 4: 0xf2c486 }, rows: { 3: '#3221442223#.', 4: '#2214111122#.' } },
  kakao: { pal: { 1: 0x9a6040, 2: 0x7a4426, 3: 0x4a2414, 4: 0xb88060 }, rows: { 3: '#3224222423#.', 4: '#2211141122#.' } },
  te: { pal: { 1: 0xe8a848, 2: 0xc8822a, 3: 0x7a4a14, 4: 0xf6d080 }, rows: { 3: '#3222242223#.', 4: '#2241111422#.' } },
};
const FOAM = { pal: { F: 0xfffcf4, f: 0xe6d8c2 }, rows: { 0: '....fFFf.....', 1: '..#fFFFFf#...', 2: '.#fFFFFFFf#..', 3: '#fFFFFFFFFf#.', 4: '#fFFFFFFFFf#.', 5: '.#ffFFFFff#..' } };
const KONST = { pal: { 1: 0xd49a60, 2: 0xb87a40, 3: 0x7e4e28, h: 0xfffaf0 }, rows: { 2: '.#333h3h33#..', 3: '#322hhhhh23#.', 4: '#2211hhh122#.', 5: '.#2222h222#..' } };
const CREAM = { pal: { F: 0xfffcf4, f: 0xe6d8c2, s: 0xf2e8d8 }, rows: { 0: '...fFFFf.....', 1: '..#FsFFsF#...', 2: '.#fFFsFFFf#..', 3: '#fFsFFFFsFf#.', 4: '#fFFFFsFFFf#.', 5: '.#ffFFFFff#..' } };
// sirapens färg i bandet runt koppen
export const SYRUP_COL = { vanilj: 0xf0dc8a, karamell: 0xd08a2a, hassel: 0x8a5a2a, pepparkaka: 0xb04a2a };
const KANEL_DOTS = [[4, 1], [7, 2], [3, 3], [8, 3], [5, 4], [9, 4], [6, 5]];

// Recept → kärlets rader och palett. d = { base, milk, syrup, top }; base = null → tom kopp.
function cupRows(d) {
  if (d.ice && d.base && EXTRA.glassRows) return EXTRA.glassRows(d);   // isdrycker i högt glas
  const mug = d.base === 'kakao' || d.base === 'te';
  const rim = mug ? 'E' : 'W';
  let rows = (mug ? MUG_ROWS : CUP_ROWS).slice();
  let pal = { ...(mug ? MUG_PAL[d.base] : CUP_PAL) };
  const put = (part) => {
    Object.assign(pal, part.pal);
    for (const [i, r] of Object.entries(part.rows)) {
      const base = rows[i];
      rows[i] = (r.replace(/#/g, rim) + base.slice(r.length)).slice(0, base.length);
    }
  };
  if (!d.base) Object.assign(pal, { 1: 0xe8e2d6, 2: 0xd8d0c2, 3: 0xb4ab9a });
  else if (d.top === 'konst') put(KONST);
  else if (d.top === 'gradde') put(CREAM);
  else if (d.milk) put(FOAM);
  else put(SURF[d.base]);
  if (d.top === 'kanel') {
    pal.c = 0x8a4a22;
    rows = rows.map((r, y) => { let s = r; for (const [x, yy] of KANEL_DOTS) if (yy === y && /[1-4Ff]/.test(s[x])) s = s.slice(0, x) + 'c' + s.slice(x + 1); return s; });
  }
  if (d.syrup) { pal.S = SYRUP_COL[d.syrup] || 0xf0dc8a; rows[6] = rows[6].replace(/R/g, 'S'); }
  return { rows, pal };
}
export const drinkKey = (d) => (d ? `${d.base || '-'}|${d.milk ? 1 : 0}|${d.syrup || '-'}|${d.top || '-'}${d.ice ? '|is' : ''}` : 'tom');
export function drinkSprite(d) { return cached('dr|' + drinkKey(d), () => { const { rows, pal } = cupRows(d || {}); return mapSprite(rows, pal); }); }
// i designern: samma kopp i dubbel storlek (heltalsskala)
export function drinkSpriteBig(d, k = 3) {
  return cached(`drB${k}|` + drinkKey(d), () => {
    const s = drinkSprite(d), c = newCanvas(s.width * k, s.height * k), x2 = c.getContext('2d');
    x2.imageSmoothingEnabled = false; x2.drawImage(s, 0, 0, s.width * k, s.height * k);
    return c;
  });
}

// ---------- bakverken ----------
const PASTRY_SPR = {
  // kanelbulle: gyllene snurr med kanelstrimma och pärlsocker
  bulle: {
    pal: { h: 0xf6c476, B: 0xda8e3e, b: 0xa8602a, c: 0x7a3814, w: 0xfffaf0, d: 0x5e2c10 },
    map: ['...hhhBb...', '.hhBBcBBBb.', 'hBcccBBwcBb', 'hBcBwBcBBcb', 'BcBcBBcBwcb', 'bBcBcccBcbd', '.bBwBBBcbd.', '..dbbbbbd..'],
  },
  // kladdkaka: bit med florsocker, vispgrädde och ett hallon
  kladd: {
    pal: { W: 0xfffaf0, S: 0xe0d4c4, r: 0xd8304a, R: 0xff6a7a, t: 0x5a2e1c, T: 0xefe6e0, k: 0x7c4226, K: 0x2e140a, m: 0x42200f, M: 0x6a3418 },
    map: ['.......rR..', '......WWrr.', '..tTtTSWWSt', '.tTtTtTtTtk', 'kkkkkkkkkkK', 'KmMmmmMmmmK', 'KmmmMmmmMmK', 'KKKKKKKKKKK'],
  },
  // prinsessbakelse: grön marsipankupa med rosa ros och florsocker
  prinsess: {
    pal: { G: 0xa6d886, H: 0xd8f2c0, g: 0x6ea85a, e: 0x4a8440, r: 0xc8407a, R: 0xf890c0, l: 0x2e6e30, s: 0xffffff, d: 0xf4ecde, D: 0xcfc2ac },
    map: ['....rRr....', '...lrRRl...', '..GHGrGGG..', '.HGsGGGsGg.', 'GHGGGsGGGGg', 'GGsGGGGGsgg', 'gGGGGGGGGge', '.eggggggge.', 'DddddddddD.'],
  },
};
// Det nya från 13 dec (kringla, croissant, toast, chokladtårta, degar, isglaset) ligger i utrustning-art.js och
// registreras här av cafe-room.js – så slipper modulerna importera varandra i en ring.
export const EXTRA = { pastry: {}, icon: {}, glassRows: null };
export function pastrySprite(id) { const d = PASTRY_SPR[id] || EXTRA.pastry[id] || PASTRY_SPR.bulle; return cached('pa|' + id, () => mapSprite(d.map, d.pal)); }
// litet assiettfat till bakverken (sista raden = skugga)
const PLATE_S = ['.ooooooooooo.', 'orwwwwwwwwwro', '.ouuuuuuuuuo.', '..sssssssss..'];
const PLATE_PAL = { o: 0x6e7684, r: 0xd6dce4, w: 0xfdfcf8, u: 0xaeb6c2, s: 'rgba(30,18,34,0.32)' };
export function platedPastry(id) {
  return cached('pl|' + id, () => {
    const f = pastrySprite(id), pw = PLATE_S[0].length, W = Math.max(pw, f.width), py = f.height - 3;
    const c = newCanvas(W, py + PLATE_S.length), x2 = c.getContext('2d');
    PLATE_S.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const v = PLATE_PAL[row[x]]; if (v === undefined) continue; x2.fillStyle = typeof v === 'string' ? v : css(v); x2.fillRect(((W - pw) >> 1) + x, py + y, 1, 1); } });
    x2.drawImage(f, (W - f.width) >> 1, 0);
    return c;
  });
}
// rita en sprite med nederkanten i by och mitten i cx
export const drawAt = (ctx, s, cx, by) => ctx.drawImage(s, Math.round(cx - (s.width >> 1)), Math.round(by - s.height + 1));

// ---------- pratbubblan ----------
// Rundade hörn och spets nedåt i (cx, tip). Innerytan är iw×ih; ger innerytans övre vänstra hörn.
export function bubble(ctx, cx, tip, iw, ih, hot = false) {
  const w = iw + 2, h = ih + 2, x0 = cx - (w >> 1), y0 = tip - 2 - h;
  const edge = hot ? '#e8b230' : '#17151a';
  ctx.fillStyle = edge;
  ctx.fillRect(x0 + 1, y0, w - 2, h); ctx.fillRect(x0, y0 + 1, w, h - 2);
  ctx.fillRect(cx - 1, tip - 2, 3, 2); ctx.fillRect(cx, tip, 1, 1);
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(x0 + 1, y0 + 1, w - 2, h - 2);
  ctx.fillRect(cx, tip - 2, 1, 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 + 2, y0 + 1, w - 5, 1);
  ctx.fillStyle = '#d9d0bc'; ctx.fillRect(x0 + 1, y0 + h - 2, w - 2, 1);
  if (hot) { ctx.fillStyle = '#ffe07a'; ctx.fillRect(x0 + 1, y0 + 1, 1, h - 3); }
  return [x0 + 1, y0 + 1];
}
// grön bock över det som redan är serverat
export function checkMark(ctx, x, y) {
  const m = ['......##', '.....##.', '##..##..', '.####...', '..##....'];
  ctx.fillStyle = '#1c3a1c';
  m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { ctx.fillRect(x + i - 1, y + j, 1, 1); ctx.fillRect(x + i + 1, y + j, 1, 1); ctx.fillRect(x + i, y + j + 1, 1, 1); } });
  ctx.fillStyle = '#45b964';
  m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1); });
}

// ---------- råvarornas ikoner (grossisten, designern, lagret) ----------
const ING_ICON = {
  bonor: [['.aab.', 'abcbb', 'abcbb', 'abcbb', '.bcb.'], { a: 0x9a5a34, b: 0x6a3a1e, c: 0x2a140a }],
  kakao: [['aaaaa', 'bcccb', 'bdddb', 'bcccb', 'bbbbb'], { a: 0xc9a44a, b: 0x6a3a1e, c: 0x9a5a34, d: 0xf0d27a }],
  te: [['..a..', '..a..', '.bbb.', '.bcb.', '.bbb.'], { a: 0xf4f1ea, b: 0x3aa890, c: 0xf0d27a }],
  mjolk: [['.aa.', 'abba', 'bbbb', 'cccc', 'bbbb', 'bbbb'], { a: 0xdcd6ca, b: 0xf4f1ea, c: 0x2c6fb7 }],
  gradde: [['.a.', 'aaa', 'bbb', 'bcb', 'bbb', 'bbb'], { a: 0xc4ccd4, b: 0xeef3f6, c: 0xd9433b }],
  kanel: [['a....', '.ab..', '..ab.', '...ab', '....b'], { a: 0xb86a34, b: 0x7a3a18 }],
  konst: [['.#.#.', '#####', '#####', '.###.', '..#..'], { '#': 0xf6a0c0 }],
};
for (const [id, col] of Object.entries(SYRUP_COL)) ING_ICON[id] = [['.a.', '.a.', 'bbb', 'bcb', 'bcb', 'bbb'], { a: 0x1e1e22, b: col, c: 0xfaf6ee }];
export function ingIcon(id) {
  if (PASTRY_SPR[id] || EXTRA.pastry[id]) return pastrySprite(id);
  const d = ING_ICON[id] || EXTRA.icon[id];
  if (!d) return cached('ic|?', () => newCanvas(1, 1));
  return cached('ic|' + id, () => mapSprite(d[0], d[1]));
}
