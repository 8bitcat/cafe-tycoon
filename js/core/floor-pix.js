// Kopierad från D:\GamesProjects\snabbfilen\js\core\floor-pix.js (Pixelcity) 2026-12-13, oförändrad.
// Pixelmålare för butiksgolvet: färgverktyg, en ImageData-baserad penna med
// alfablandning och dithering, samt två pixeltypsnitt (3×5 och 5×7).

export const hex = (s, fb = 0x888888) => (typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : fb);
export const css = (c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
export function mul(c, f) {
  const r = Math.min(255, ((c >> 16) & 255) * f) | 0, g = Math.min(255, ((c >> 8) & 255) * f) | 0, b = Math.min(255, (c & 255) * f) | 0;
  return (r << 16) | (g << 8) | b;
}
export function mix(a, b, t) {
  t = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  return (((ar + (((b >> 16) & 255) - ar) * t) | 0) << 16) | (((ag + (((b >> 8) & 255) - ag) * t) | 0) << 8) | ((ab + ((b & 255) - ab) * t) | 0);
}
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return ((f(0) * 255 | 0) << 16) | ((f(8) * 255 | 0) << 8) | (f(4) * 255 | 0);
}
export function hash(x, y, s = 0) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

export class Pix {
  constructor(w, h, ox = 0, oy = 0) {
    this.w = w; this.h = h; this.ox = ox; this.oy = oy;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(w, h);
    this.d = this.img.data;
    this.cl = null;
  }
  clip(x0, y0, x1, y1) { this.cl = x0 === undefined ? null : [x0, y0, x1, y1]; }
  px(x, y, c, a = 1) {
    x = Math.floor(x); y = Math.floor(y);
    const cl = this.cl;
    if (cl && (x < cl[0] || y < cl[1] || x >= cl[2] || y >= cl[3])) return;
    x -= this.ox; y -= this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const d = this.d, i = (y * this.w + x) * 4;
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    if (a >= 1 || d[i + 3] === 0) {
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a >= 1 ? 255 : a * 255;
      return;
    }
    const da = d[i + 3] / 255, oa = a + da * (1 - a), k = da * (1 - a);
    d[i] = (r * a + d[i] * k) / oa; d[i + 1] = (g * a + d[i + 1] * k) / oa; d[i + 2] = (b * a + d[i + 2] * k) / oa;
    d[i + 3] = oa * 255;
  }
  get(x, y) {
    x = Math.floor(x) - this.ox; y = Math.floor(y) - this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    const i = (y * this.w + x) * 4, d = this.d;
    return (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
  }
  rect(x, y, w, h, c, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a); }
  hl(x, y, w, c, a = 1) { this.rect(x, y, w, 1, c, a); }
  vl(x, y, h, c, a = 1) { this.rect(x, y, 1, h, c, a); }
  box(x, y, w, h, c, a = 1) { this.hl(x, y, w, c, a); this.hl(x, y + h - 1, w, c, a); this.vl(x, y + 1, h - 2, c, a); this.vl(x + w - 1, y + 1, h - 2, c, a); }
  // bevel: ljus kant uppe/vänster, mörk nere/höger
  bevel(x, y, w, h, hi, lo) { this.hl(x, y, w, hi); this.vl(x, y + 1, h - 1, hi); this.hl(x + 1, y + h - 1, w - 1, lo); this.vl(x + w - 1, y + 1, h - 2, lo); }
  erase(x, y, w, h) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const xx = x + i - this.ox, yy = y + j - this.oy;
      if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
      this.d[(yy * this.w + xx) * 4 + 3] = 0;
    }
  }
  // multiplicera befintliga färger (skuggor)
  darken(x, y, w, h, f) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const xx = Math.floor(x + i) - this.ox, yy = Math.floor(y + j) - this.oy;
      if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
      const k = (yy * this.w + xx) * 4, d = this.d;
      d[k] *= f; d[k + 1] *= f; d[k + 2] *= f;
    }
  }
  // dithrad rektangel: pixel sätts där bayer < nivå
  dith(x, y, w, h, c, level, a = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (bayer(x + i, y + j) < level) this.px(x + i, y + j, c, a);
  }
  // mjuk ellips (ljus eller skugga) med kvantiserad, dithrad avtoning
  ell(cx, cy, rx, ry, c, amax, steps = 5) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const t = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (t >= 1) continue;
      const v = (1 - t) * steps + bayer(x, y) - 0.5;
      const q = Math.max(0, Math.min(steps, Math.round(v))) / steps;
      if (q > 0) this.px(x, y, c, amax * q);
    }
  }
  line(x0, y0, x1, y1, c, a = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.px(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  flush() { this.ctx.putImageData(this.img, 0, 0); return this.canvas; }
}

// ---------- Typsnitt ----------
// Glyfer: rader uppifrån, '#' = tänd. Rader före versalhöjden (prickar/ring) anges med 'up',
// rader under baslinjen (cedilj, ogonek) med 'down'.
const g = (rows, up = [], down = []) => ({ rows, up, down, w: Math.max(rows[0].length, ...up.map((r) => r.length), ...down.map((r) => r.length)) });

export const SMALL = {
  h: 5,
  A: g(['.#.', '#.#', '###', '#.#', '#.#']), B: g(['##.', '#.#', '##.', '#.#', '##.']), C: g(['.##', '#..', '#..', '#..', '.##']),
  D: g(['##.', '#.#', '#.#', '#.#', '##.']), E: g(['###', '#..', '##.', '#..', '###']), F: g(['###', '#..', '##.', '#..', '#..']),
  G: g(['.##', '#..', '#.#', '#.#', '.##']), H: g(['#.#', '#.#', '###', '#.#', '#.#']), I: g(['###', '.#.', '.#.', '.#.', '###']),
  J: g(['..#', '..#', '..#', '#.#', '.#.']), K: g(['#.#', '#.#', '##.', '#.#', '#.#']), L: g(['#..', '#..', '#..', '#..', '###']),
  M: g(['#...#', '##.##', '#.#.#', '#...#', '#...#']), N: g(['#..#', '##.#', '#.##', '#..#', '#..#']), O: g(['.#.', '#.#', '#.#', '#.#', '.#.']),
  P: g(['##.', '#.#', '##.', '#..', '#..']), Q: g(['.#.', '#.#', '#.#', '##.', '.##']), R: g(['##.', '#.#', '##.', '#.#', '#.#']),
  S: g(['.##', '#..', '.#.', '..#', '##.']), T: g(['###', '.#.', '.#.', '.#.', '.#.']), U: g(['#.#', '#.#', '#.#', '#.#', '###']),
  V: g(['#.#', '#.#', '#.#', '#.#', '.#.']), W: g(['#...#', '#...#', '#.#.#', '##.##', '#...#']), X: g(['#.#', '#.#', '.#.', '#.#', '#.#']),
  Y: g(['#.#', '#.#', '.#.', '.#.', '.#.']), Z: g(['###', '..#', '.#.', '#..', '###']),
  'É': g(['###', '#..', '##.', '#..', '###'], ['..#']), 'Å': g(['.#.', '#.#', '###', '#.#', '#.#'], ['.#.']), 'Ä': g(['.#.', '#.#', '###', '#.#', '#.#'], ['#.#']), 'Ö': g(['.#.', '#.#', '#.#', '#.#', '.#.'], ['#.#']),
  0: g(['###', '#.#', '#.#', '#.#', '###']), 1: g(['.#.', '##.', '.#.', '.#.', '###']), 2: g(['##.', '..#', '.#.', '#..', '###']),
  3: g(['##.', '..#', '.#.', '..#', '##.']), 4: g(['#.#', '#.#', '###', '..#', '..#']), 5: g(['###', '#..', '##.', '..#', '##.']),
  6: g(['.##', '#..', '###', '#.#', '###']), 7: g(['###', '..#', '.#.', '.#.', '.#.']), 8: g(['###', '#.#', '###', '#.#', '###']),
  9: g(['###', '#.#', '###', '..#', '##.']),
  ' ': g(['..', '..', '..', '..', '..']), '-': g(['...', '...', '###', '...', '...']), '+': g(['...', '.#.', '###', '.#.', '...']),
  '!': g(['#', '#', '#', '.', '#']), '.': g(['.', '.', '.', '.', '#']), ':': g(['.', '#', '.', '#', '.']), ',': g(['..', '..', '..', '.#', '#.']),
  '?': g(['##.', '..#', '.#.', '...', '.#.']), '·': g(['...', '...', '.#.', '...', '...']), '/': g(['..#', '..#', '.#.', '#..', '#..']), '×': g(['...', '#.#', '.#.', '#.#', '...']),
  '%': g(['#.#', '..#', '.#.', '#..', '#.#']), "'": g(['#', '#', '.', '.', '.']), '=': g(['...', '###', '...', '###', '...']),
  '&': g(['.#...', '#.#..', '.#...', '#.#.#', '.#.#.']),
};

export const BIG = {
  h: 7,
  A: g(['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#']), B: g(['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.']),
  C: g(['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.']), D: g(['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.']),
  E: g(['#####', '#....', '#....', '####.', '#....', '#....', '#####']), F: g(['#####', '#....', '#....', '####.', '#....', '#....', '#....']),
  G: g(['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####']), H: g(['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#']),
  I: g(['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###']), J: g(['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..']),
  K: g(['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#']), L: g(['#....', '#....', '#....', '#....', '#....', '#....', '#####']),
  M: g(['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#']), N: g(['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#']),
  O: g(['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.']), P: g(['####.', '#...#', '#...#', '####.', '#....', '#....', '#....']),
  Q: g(['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#']), R: g(['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#']),
  S: g(['.####', '#....', '#....', '.###.', '....#', '....#', '####.']), T: g(['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..']),
  U: g(['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.']), V: g(['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..']),
  W: g(['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#']), X: g(['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#']),
  Y: g(['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..']), Z: g(['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####']),
  'É': g(['#####', '#....', '#....', '####.', '#....', '#....', '#####'], ['...#.', '..#..']),
  'Å': g(['..#..', '.#.#.', '#...#', '#####', '#...#', '#...#', '#...#'], ['..#..', '.#.#.']),
  'Ä': g(['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], ['.#.#.', '.....']),
  'Ö': g(['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], ['.#.#.', '.....']),
  0: g(['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.']), 1: g(['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.']),
  2: g(['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####']), 3: g(['####.', '....#', '....#', '.###.', '....#', '....#', '####.']),
  4: g(['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.']), 5: g(['#####', '#....', '####.', '....#', '....#', '#...#', '.###.']),
  6: g(['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.']), 7: g(['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...']),
  8: g(['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.']), 9: g(['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.']),
  ' ': g(['...', '...', '...', '...', '...', '...', '...']), '-': g(['....', '....', '....', '####', '....', '....', '....']),
  '!': g(['#', '#', '#', '#', '#', '.', '#']), '.': g(['.', '.', '.', '.', '.', '.', '#']), ':': g(['.', '.', '#', '.', '.', '#', '.']),
  '?': g(['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..']), '·': g(['.....', '.....', '.....', '..#..', '.....', '.....', '.....']), '+': g(['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....']),
  '/': g(['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....']), '%': g(['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##']),
  "'": g(['#', '#', '.', '.', '.', '.', '.']), ',': g(['..', '..', '..', '..', '..', '.#', '#.']), '=': g(['.....', '.....', '#####', '.....', '#####', '.....', '.....']),
  '&': g(['.##..', '#..#.', '.##..', '.#...', '#.#.#', '#..#.', '.##.#']),
};

// ---------- accenter för de andra språken (2026-10-07: engelska, spanska, tyska, franska, polska,
// italienska, portugisiska) ----------
// Versalerna byggs av grundbokstaven + ett märke ovanför (akut, grav, cirkumflex, trema, tilde, prick)
// eller under (cedilj, ogonek). Märket ritas för bokstavens bredd (3, 4 eller 5 pixlar).
export const MARKS = {
  small: {
    acute: { 3: ['..#'], 4: ['..#.'], 5: ['...#.'] }, grave: { 3: ['#..'], 4: ['.#..'], 5: ['.#...'] },
    circ: { 3: ['.#.', '#.#'], 4: ['.##.', '#..#'], 5: ['..#..', '.#.#.'] }, uml: { 3: ['#.#'], 4: ['#..#'], 5: ['.#.#.'] },
    tilde: { 3: ['.##', '##.'], 4: ['.#.#', '#.#.'], 5: ['.#..#', '#.##.'] }, dot: { 3: ['.#.'], 4: ['.#..'], 5: ['..#..'] },
    cedil: { 3: ['.#.'], 4: ['.#..'], 5: ['..#..'] }, ogonek: { 3: ['..#'], 4: ['...#'], 5: ['....#'] },
    // v0.177: breve (Ă Ğ), krok ovanför (Ở) och prick under (Ạ) för turkiskan och vietnamesiskan
    breve: { 3: ['#.#', '.#.'], 4: ['#..#', '.##.'], 5: ['#...#', '.###.'] }, hook: { 3: ['.##', '.#.'], 4: ['.##.', '..#.'], 5: ['..##.', '...#.'] },
    dotbelow: { 3: ['.#.'], 4: ['.#..'], 5: ['..#..'] },
  },
  big: {
    acute: { 3: ['..#', '.#.'], 4: ['..#.', '.#..'], 5: ['...#.', '..#..'] }, grave: { 3: ['#..', '.#.'], 4: ['.#..', '..#.'], 5: ['.#...', '..#..'] },
    circ: { 3: ['.#.', '#.#'], 4: ['.##.', '#..#'], 5: ['..#..', '.#.#.'] }, uml: { 3: ['#.#', '...'], 4: ['#..#', '....'], 5: ['.#.#.', '.....'] },
    tilde: { 3: ['.##', '##.'], 4: ['.#.#', '#.#.'], 5: ['.##.#', '#.##.'] }, dot: { 3: ['.#.', '...'], 4: ['.#..', '....'], 5: ['..#..', '.....'] },
    cedil: { 3: ['.#.', '##.'], 4: ['.#..', '##..'], 5: ['..#..', '.##..'] }, ogonek: { 3: ['.#.', '..#'], 4: ['..#.', '...#'], 5: ['...#.', '....#'] },
    breve: { 3: ['#.#', '.#.'], 4: ['#..#', '.##.'], 5: ['#...#', '.###.'] }, hook: { 3: ['.##', '..#', '.#.'], 4: ['.##.', '...#', '..#.'], 5: ['..##.', '....#', '...#.'] },
    dotbelow: { 3: ['.#.'], 4: ['.#..'], 5: ['..#..'] },
  },
};
export const ACCENTED = {
  acute: 'ÁÉÍÓÚĆŃŚŹÝ', grave: 'ÀÈÌÒÙ', circ: 'ÂÊÎÔÛ', uml: 'ËÏÜŸ', tilde: 'ÃÕÑ', dot: 'Ż', cedil: 'Ç', ogonek: 'ĄĘ',
};
const BASE = (ch) => ch.normalize('NFD')[0];
function addAccents(F, marks) {
  for (const [kind, chars] of Object.entries(ACCENTED)) for (const ch of chars) {
    if (F[ch]) continue;                                                    // finns redan (É, Å, Ä, Ö)
    const b = F[BASE(ch)];
    if (!b) continue;
    const m = marks[kind][Math.min(5, Math.max(3, b.rows[0].length))];
    F[ch] = kind === 'cedil' || kind === 'ogonek' ? g(b.rows, b.up || [], m) : g(b.rows, m, b.down || []);
  }
}
addAccents(SMALL, MARKS.small);
addAccents(BIG, MARKS.big);
// bokstäver som inte är grundbokstav + märke, och skiljetecken som behövs i översättningarna
// (Ø för norskan och danskan, v0.176)
Object.assign(SMALL, {
  'Ł': g(['.#..', '.#..', '.##.', '##..', '.###']), 'Œ': g(['.####', '#.#..', '#.##.', '#.#..', '.####']), 'Æ': g(['.####', '#.#..', '####.', '#.#..', '#.###']),
  'Ø': g(['.##', '#.#', '#.#', '#.#', '##.']),
  // vietnamesiskans horn (Ơ Ư) och streck (Đ), v0.177 – tonmärkena staplas på dem nedan
  'Ơ': g(['.#.#', '#.#.', '#.#.', '#.#.', '.#..']), 'Ư': g(['#.##', '#.#.', '#.#.', '#.#.', '###.']), 'Đ': g(['##.', '#.#', '###', '#.#', '##.']),
  '¡': g(['#', '.', '#', '#', '#']), '¿': g(['.#.', '...', '.#.', '#..', '.##']), '"': g(['#.#', '#.#', '...', '...', '...']),
  '(': g(['.#', '#.', '#.', '#.', '.#']), ')': g(['#.', '.#', '.#', '.#', '#.']), '€': g(['.##', '#..', '##.', '#..', '.##']),
  '$': g(['.##', '##.', '.#.', '.##', '##.']),
});
Object.assign(BIG, {
  'Ł': g(['.#...', '.#...', '.#.#.', '.##..', '##...', '.#...', '.####']),
  'Œ': g(['.####', '#.#..', '#.#..', '#.###', '#.#..', '#.#..', '.####']), 'Æ': g(['.####', '#.#..', '#.#..', '#####', '#.#..', '#.#..', '#.###']),
  'Ø': g(['.###.', '#..##', '#.#.#', '#.#.#', '#.#.#', '##..#', '.###.']),
  'Ơ': g(['.###.#', '#...##', '#...#.', '#...#.', '#...#.', '#...#.', '.###..']), 'Ư': g(['#...##', '#...#.', '#...#.', '#...#.', '#...#.', '#...#.', '.###..']),
  'Đ': g(['####.', '#...#', '#...#', '###.#', '#...#', '#...#', '####.']),
  '¡': g(['#', '.', '#', '#', '#', '#', '#']), '¿': g(['..#..', '.....', '..#..', '.#...', '#....', '#...#', '.###.']),
  '"': g(['#.#', '#.#', '...', '...', '...', '...', '...']), '(': g(['..#', '.#.', '#..', '#..', '#..', '.#.', '..#']), ')': g(['#..', '.#.', '..#', '..#', '..#', '.#.', '#..']),
  '€': g(['..###', '.#...', '####.', '.#...', '####.', '.#...', '..###']), '$': g(['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..']),
});
// v0.177: turkiskans Ş Ğ İ och vietnamesiskans Ă Â Ê Ô Ơ Ư + fem tonmärken (akut, grav, krok, tilde, prick
// under) byggs av tecknets NFD-delar: grundglyfen är det längsta förledet som redan finns (Â, Ơ …), och
// varje märke ovanför läggs ovanpå det förra (Ấ = Â + akut), märken under läggs under. Gemenerna behöver
// inget eget: norm() gör texten versal.
const KIND = { '́': 'acute', '̀': 'grave', '̂': 'circ', '̈': 'uml', '̃': 'tilde', '̇': 'dot', '̧': 'cedil', '̨': 'ogonek', '̆': 'breve', '̉': 'hook', '̣': 'dotbelow' };
const BELOW = new Set(['cedil', 'ogonek', 'dotbelow']);
function compose(F, marks, ch) {
  if (F[ch]) return F[ch];
  const nfd = ch.normalize('NFD');
  if (nfd.length < 2) return null;
  let base = null, rest = '';
  for (let k = nfd.length - 1; k >= 1 && !base; k--) {
    const pre = nfd.slice(0, k).normalize('NFC');
    if (pre.length === 1 && F[pre]) { base = F[pre]; rest = nfd.slice(k); }
  }
  if (!base) return null;
  let up = [...base.up], down = [...(base.down || [])];
  const w = Math.min(5, Math.max(3, base.rows[0].length));
  for (const c of rest) {
    const m = KIND[c] && marks[KIND[c]]?.[w];
    if (!m) return null;
    if (BELOW.has(KIND[c])) down = [...down, ...m]; else up = [...m, ...up];
  }
  return g(base.rows, up, down);
}
const VIET = 'AĂÂEÊIOÔƠUƯY'.split('').flatMap((v) => ['', '́', '̀', '̉', '̃', '̣'].map((t) => (v + t).normalize('NFC')));
export const EXTRA_LETTERS = ['Ş', 'Ğ', 'İ', ...VIET];
for (const [F, marks] of [[SMALL, MARKS.small], [BIG, MARKS.big]]) for (const ch of EXTRA_LETTERS) { const G = compose(F, marks, ch); if (G) F[ch] = G; }
// typografiska tecken → de som finns i pixeltypsnitten
const ALIAS = { '’': "'", '‘': "'", '´': "'", '“': '"', '”': '"', '„': '"', '«': '"', '»': '"', '–': '-', '—': '-', ' ': ' ', ' ': ' ' };
const norm = (s) => String(s).replace(/…/g, '...').toUpperCase().replace(/[’‘´“”„«»–—  ]/g, (c) => ALIAS[c]);

const glyph = (F, ch) => F[ch] || F[ch.toUpperCase()] || F['?'];
export function textW(F, s, scale = 1) {
  let w = 0;
  for (const ch of norm(s)) w += glyph(F, ch).w + 1;
  return Math.max(0, w - 1) * scale;
}
// Ritar text med övre vänstra hörnet av versalhöjden i (x, y). fn(x, y) anropas per tänd pixel.
export function eachTextPixel(F, s, x, y, scale, fn) {
  let cx = Math.round(x);
  for (const ch of norm(s)) {
    const G = glyph(F, ch);
    const rows = [...G.up, ...G.rows, ...(G.down || [])], y0 = Math.round(y) - G.up.length * scale;
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#')
        for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) fn(cx + i * scale + sx, y0 + j * scale + sy);
    });
    cx += (G.w + 1) * scale;
  }
}
export function text(P, F, s, x, y, c, a = 1, scale = 1) { eachTextPixel(F, s, x, y, scale, (px, py) => P.px(px, py, c, a)); }
export function ctxText(ctx, F, s, x, y, color, scale = 1) {
  ctx.fillStyle = color;
  eachTextPixel(F, s, x, y, scale, (px, py) => ctx.fillRect(px, py, 1, 1));
}
