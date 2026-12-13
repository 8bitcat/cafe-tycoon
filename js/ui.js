// Gränssnittet ritat i canvas, i kaféets eget formspråk: en filttavla med vita plastbokstäver i
// ekram (letterboard), lappar av brunt omslagspapper med stämpelkant, espressobruna och mintgröna
// knappar och en randig markis överst. Allt i spelpixlar (384×216), pixeltypsnitten från
// floor-pix.js. Knapparna registrerar en träffyta per bildruta (begin → btn → hit).
import { Pix, SMALL, BIG, textW, ctxText, mix, mul, css, hash, bayer } from './core/floor-pix.js';
import { grid, gset, outlined, gCanvas, cached } from './cafe-art.js';

export const INK = '#1a1412', PAPER = '#efe4cf', PAPER2 = '#dccbab';
export const ESPRESSO = '#6b3e26', ESPRESSO_DK = '#3a2014', MINT = '#3fa88a', MINT_HI = '#5fd0ac', GOLD = '#ffd66b';
export const FELT = '#f4f0e6', FELT_DIM = '#a49c90';      // plastbokstäverna på filttavlan
export const CREAM = '#fff4dc', RED = '#c8463a';

// ---------- text ----------
export function txt(ctx, s, x, y, color, { font = SMALL, align = 'left', shadow = null, bold = false } = {}) {
  s = String(s);
  const w = textW(font, s) + (bold ? 1 : 0);
  let x0 = align === 'center' ? x - (w >> 1) : align === 'right' ? x - w : x;
  x0 = Math.round(x0); y = Math.round(y);
  if (shadow) { ctxText(ctx, font, s, x0 + 1, y + 1, shadow); if (bold) ctxText(ctx, font, s, x0 + 2, y + 1, shadow); }
  ctxText(ctx, font, s, x0, y, color);
  if (bold) ctxText(ctx, font, s, x0 + 1, y, color);
  return w;
}
export const tw = (s, font = SMALL) => textW(font, String(s));
export function wrap(s, maxW, font = SMALL) {
  const out = [];
  let line = '';
  for (const w of String(s).split(/\s+/)) {
    const cand = line ? line + ' ' + w : w;
    if (textW(font, cand) <= maxW || !line) line = cand; else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
export function fit(s, maxW, font = SMALL) {
  s = String(s);
  if (textW(font, s) <= maxW) return s;
  while (s.length > 1 && textW(font, s + '..') > maxW) s = s.slice(0, -1);
  return s + '..';
}

// ---------- träffytor ----------
let regions = [], pressed = null;
export const ui = {
  begin() { regions = []; },
  add(id, x, y, w, h, data) { regions.push({ id, x, y, w, h, data }); },
  hit(px, py) {
    for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return r; }
    return null;
  },
  press(id) { pressed = id; },
  release() { pressed = null; },
  get pressed() { return pressed; },
  get list() { return regions; },
  all() { return regions.slice(); },   // testerna letar upp knappar med id (tools/samspel-test.mjs)
};

// ---------- ikoner ----------
function mapIcon(key, rows, pal, outline = true) {
  return cached('ui|' + key, () => {
    const G = grid(rows[0].length, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') gset(G, x, y, pal[r[x]]); });
    return gCanvas(outline ? outlined(G) : G);
  });
}
export const ICONS = {
  get coin() { return mapIcon('coin', ['.aab.', 'abbbc', 'abdbc', 'abbbc', '.bcc.'], { a: 0xfff0a0, b: 0xf0c040, c: 0xb8801c, d: 0xa8701a }); },
  get cup() { return mapIcon('cup', ['.a.a..', 'bbbbb.', 'bcccbd', 'bcccbd', 'bbbbb.', '.bbb..'], { a: 0xd8d0c4, b: 0xf4f0e6, c: 0x7a4a2a, d: 0xf4f0e6 }); },
  get smile() { return mapIcon('smile', ['.aaa.', 'abaca', 'aaaaa', 'daaad', '.ddd.'], { a: 0xffd040, b: 0x3a2414, d: 0x3a2414 }); },
  get star() { return mapIcon('star', ['..a..', '..a..', 'aabaa', '.bbb.', '.b.b.'], { a: 0xffe060, b: 0xf0b020 }); },
  get starOff() { return mapIcon('star0', ['..a..', '..a..', 'aaaaa', '.aaa.', '.a.a.'], { a: 0x6a6458 }, false); },
  get lock() { return mapIcon('lock', ['.aaa.', 'a...a', 'a...a', 'bbbbb', 'bbcbb', 'bbcbb', 'bbbbb'], { a: 0xaeb6c2, b: 0xe8b230, c: 0x6a4a10 }); },
  get clock() { return mapIcon('clock', ['.aaa.', 'abcba', 'abcca', 'abbba', '.aaa.'], { a: 0x3e434b, b: 0xfdfaf2, c: 0x17151a }); },
  get check() { return mapIcon('check', ['....a', '...a.', 'a.a..', '.a...'], { a: 0x45b964 }); },
  get cross() { return mapIcon('cross', ['a...a', '.a.a.', '..a..', '.a.a.', 'a...a'], { a: 0xd9433b }); },
  get person() { return mapIcon('person', ['.aa.', '.aa.', 'bbbb', 'bbbb', '.cc.', '.cc.'], { a: 0xeec3a0, b: 0x3fa88a, c: 0x2d3a5c }); },
  get dice() { return mapIcon('dice', ['aaaaa', 'abaaa', 'aabaa', 'aaaba', 'aaaaa'], { a: 0xfdfaf2, b: 0x17151a }); },
  get pen() { return mapIcon('pen', ['....ab', '...ab.', '..ab..', '.ab...', 'cb....'], { a: 0xe8b230, b: 0x8a6010, c: 0x17151a }); },
  get plus() { return mapIcon('plus', ['.a.', 'aaa', '.a.'], { a: 0xffffff }, false); },
  get minus() { return mapIcon('minus', ['aaa'], { a: 0xffffff }, false); },
  get arrow() { return mapIcon('arrow', ['a...', 'aa..', 'aaa.', 'aaaa', 'aaa.', 'aa..', 'a...'], { a: 0xffffff }, false); },
  get back() { return mapIcon('back', ['...a', '..aa', '.aaa', 'aaaa', '.aaa', '..aa', '...a'], { a: 0xffffff }, false); },
  get sound() { return mapIcon('snd', ['...a.....', '..aa..b..', 'aaaa.b..b', 'aaaa.b..b', '..aa..b..', '...a.....'], { a: 0x3a2414, b: 0x3fa88a }, false); },
  get soundOff() { return mapIcon('sndoff', ['...a.....', '..aa.c.c.', 'aaaa..c..', 'aaaa..c..', '..aa.c.c.', '...a.....'], { a: 0x3a2414, c: 0xd9433b }, false); },
  get note() { return mapIcon('note', ['..aaa', '..a.a', '..a.a', 'aaa.a', 'aaa..'], { a: 0x3a2414 }, false); },
  get noteOff() { return mapIcon('note0', ['c.aac', '..ac.', '..c.a', 'acaaa', 'caa..'], { a: 0x3a2414, c: 0xd9433b }, false); },
  get gear() { return mapIcon('gear', ['..a..', '.aaa.', 'aa.aa', '.aaa.', '..a..'], { a: 0x3a2414 }, false); },
  get pause() { return mapIcon('pause', ['aa.aa', 'aa.aa', 'aa.aa', 'aa.aa', 'aa.aa'], { a: 0xffffff }, false); },
  get bag() { return mapIcon('bag', ['..aa..', '.a..a.', 'bbbbbb', 'bccccb', 'bccccb', 'bbbbbb'], { a: 0x6b3e26, b: 0xa86a3a, c: 0xd8a060 }); },
  get gift() { return mapIcon('gift', ['.a.a.', '..a..', 'bbabb', 'bbabb', 'bbabb'], { a: 0xffd66b, b: 0x3fa88a }); },
  get bell() { return mapIcon('bell', ['..a..', '.aaa.', '.aaa.', 'aaaaa', '..b..'], { a: 0xf0c040, b: 0x8a6010 }); },
  get heart() { return mapIcon('heart', ['aa.aa', 'aaaaa', '.aaa.', '..a..'], { a: 0xe0506a }); },
  get pastry() { return mapIcon('pastry', ['.aaa.', 'abcba', 'acbca', '.aaa.'], { a: 0xc8843a, b: 0xe8b86a, c: 0x8a4a1a }); },
};
// Kundgrupperna: små figurer
export function groupIcon(gid) {
  const maps = {
    studenter: [['.dd..', '.aa..', 'bbbe.', 'bbbe.', '.cc..', '.cc..'], { a: 0xe0a97f, b: 0x8e5bd1, c: 0x2b2b30, d: 0x3b2619, e: 0x46a35a }],
    kontor: [['.dd..', '.aa..', 'beb..', 'bebf.', '.cc.f', '.cc..'], { a: 0xeec3a0, b: 0x3a4a5c, c: 0x2a2a30, d: 0x5a3a22, e: 0xc8463a, f: 0x6b3e26 }],
    familjer: [['.a...a.', '.a..aaa', 'bbb.bbb', 'bbb.bbb', '.c...c.', '.c.....'], { a: 0xeec3a0, b: 0xd9433b, c: 0x2d3a5c }],
    pensionarer: [['.dd..', '.aa..', 'bbb..', 'bbbe.', '.cc.e', '.cc.e'], { a: 0xf6d7bf, b: 0x5f7f99, c: 0x6f7c8a, d: 0xe6e2da, e: 0x8a6a40 }],
  };
  const [rows, pal] = maps[gid] || maps.studenter;
  return mapIcon('grp-' + gid, rows, pal);
}
export function stars(ctx, x, y, n, max = 5) {
  for (let i = 0; i < max; i++) ctx.drawImage(i < n ? ICONS.star : ICONS.starOff, x + i * 7, y);
  return max * 7;
}

// ---------- ytor ----------
// Filttavlan (letterboard): mörkgrå filt med fina spår, ekram
export function board(w, h) {
  return cached(`filt|${w}x${h}`, () => {
    const P = new Pix(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fr = Math.min(x, y, w - 1 - x, h - 1 - y);
      let c;
      if (fr < 5) {
        const v = mix(0xc8925a, 0xa87440, hash(x >> 3, y >> 1, 3) * 0.7);
        c = fr === 0 ? 0x3a2414 : fr === 4 ? 0x4a2e1a : v;
        if (fr === 1 && (x === 1 || y === 1)) c = 0xe8b880;
        if (fr === 1 && (x === w - 2 || y === h - 2)) c = 0x7a4a26;
      } else {
        c = mix(0x2a2826, 0x302e2c, hash(x, y, 5) * 0.7);
        if ((y - 5) % 4 === 3) c = mul(c, 0.78);              // filtens spår där bokstäverna sitter
        if (fr === 5) c = mul(c, 0.7);
      }
      P.px(x, y, c);
    }
    return P.flush();
  });
}
// Lapp av omslagspapper: brunt kraftpapper, prickad stämpelkant, tejp
export function card(ctx, x, y, w, h, { tape = true, tint = 0xe8d4b0, line = true } = {}) {
  const img = cached(`kraft|${w}x${h}|${tint}|${line}`, () => {
    const P = new Pix(w, h);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let c = mix(tint, mul(tint, 0.88), hash(xx >> 1, yy, 41) * 0.6);
      if (hash(xx, yy, 43) < 0.03) c = mul(tint, 0.8);
      if (line && (xx === 2 || yy === 2 || xx === w - 3 || yy === h - 3) && ((xx + yy) & 1)) c = mul(tint, 0.72);
      if (xx === 0 || yy === 0) c = mix(c, 0xffffff, 0.35);
      if (xx === w - 1 || yy === h - 1) c = mul(c, 0.78);
      P.px(xx, yy, c);
    }
    return P.flush();
  });
  ctx.fillStyle = 'rgba(20,12,8,.32)'; ctx.fillRect(x + 2, y + 2, w, h);
  ctx.drawImage(img, x, y);
  if (tape) { ctx.fillStyle = 'rgba(200,232,220,.8)'; ctx.fillRect(x + (w >> 1) - 7, y - 2, 14, 5); ctx.fillStyle = 'rgba(150,190,176,.6)'; ctx.fillRect(x + (w >> 1) - 7, y + 2, 14, 1); }
}
// Kakel (vita tunnelbaneplattor) – bakgrunden i kvällsmenyn och designern
export function tiles(w, h, dim = 1) {
  return cached(`kakel|${w}x${h}|${dim}`, () => {
    const P = new Pix(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const row = (y / 8) | 0, ly = y % 8, off = row & 1 ? 8 : 0, lx = (x + off) % 16;
      let c;
      if (ly === 7 || lx === 15) c = 0x9a948a;
      else { c = mix(0xeae6dc, 0xdcd6ca, hash(((x + off) / 16) | 0, row, 81) * 0.8); if (ly === 0 || lx === 0) c = mix(c, 0xffffff, 0.5); if (ly === 6) c = mul(c, 0.92); }
      c = mul(c, dim * (0.96 + hash(x, y, 3) * 0.05));
      P.px(x, y, c);
    }
    return P.flush();
  });
}
// Bänkskivan av ek med marmorbit (designern)
export function oak(w, h) {
  return cached(`ek|${w}x${h}`, () => {
    const P = new Pix(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const plank = (y / 14) | 0;
      let c = [0xc89a64, 0xd2a46c, 0xc4945c, 0xd8ac76][plank % 4];
      const grain = Math.sin(x * 0.07 + plank * 5 + Math.sin(x * 0.02 + plank) * 3);
      if (grain > 0.9) c = mul(c, 0.9);
      if (hash(x >> 3, y, 7 + plank) < 0.1) c = mul(c, 0.95);
      if (y % 14 === 13) c = mul(c, 0.74); else if (y % 14 === 0) c = mix(c, 0xfff0d0, 0.22);
      P.px(x, y, c);
    }
    return P.flush();
  });
}
// Randig markis (mint och kräm) med bågad kant – överst i kvällsmenyn och på startskärmen
export function awning(ctx, x, y, w, h = 8, a = '#3fa88a', b = '#f4ecd8') {
  for (let xx = 0; xx < w; xx++) {
    const stripe = ((xx / 8) | 0) & 1, sc = (xx % 8) < 4 ? 2 : 0;
    ctx.fillStyle = stripe ? b : a; ctx.fillRect(x + xx, y, 1, h + sc);
  }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, y + h - 2, w, 1);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, w, 1);
}

// ---------- knappar ----------
// style: 'main' (espressobrun, huvudval), 'ok' (mintgrön, bekräfta), 'paper' (lapp), 'felt' (vit
// ram på filttavlan), 'dark' (flik). Returnerar true om knappen ritades nedtryckt.
export function btn(ctx, id, x, y, w, h, label, { style = 'main', font = BIG, disabled = false, icon = null, data = null, sel = false, sub = null } = {}) {
  const down = ui.pressed === id && !disabled;
  if (!disabled) ui.add(id, x, y, w, h, data);
  else ui.add('__disabled', x, y, w, h, { id, data });
  const o = down ? 1 : 0;
  let face, edge, text, tshadow;
  if (style === 'main') { face = disabled ? '#8a7a70' : ESPRESSO; edge = disabled ? '#5a4e48' : ESPRESSO_DK; text = CREAM; tshadow = disabled ? '#3a3230' : '#2a140a'; }
  else if (style === 'ok') { face = disabled ? '#7a8a84' : MINT; edge = disabled ? '#4a5650' : '#1f6a54'; text = '#ffffff'; tshadow = '#14443a'; }
  else if (style === 'paper') { face = sel ? '#ffe6a0' : disabled ? '#cfc4b0' : PAPER; edge = sel ? '#c8962a' : '#b0a088'; text = disabled ? '#8a8070' : INK; tshadow = null; }
  else if (style === 'dark') { face = sel ? '#4a443e' : '#2e2a26'; edge = '#14100e'; text = sel ? GOLD : FELT; tshadow = null; }
  if (style === 'felt') {
    const col = disabled ? FELT_DIM : sel ? GOLD : FELT;
    ctx.fillStyle = col;
    for (let i = 0; i < w; i += 2) { ctx.fillRect(x + i + o, y + o, 1, 1); ctx.fillRect(x + i + o, y + h - 1 + o, 1, 1); }
    for (let j = 0; j < h; j += 2) { ctx.fillRect(x + o, y + j + o, 1, 1); ctx.fillRect(x + w - 1 + o, y + j + o, 1, 1); }
    if (sel) { ctx.fillStyle = 'rgba(255,214,107,.12)'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); }
    drawLabel(ctx, x + o, y + o, w, h, label, col, null, font, icon, sub);
    return down;
  }
  if (!down) { ctx.fillStyle = INK; ctx.fillRect(x + 2, y + 2, w, h); }
  ctx.fillStyle = INK; ctx.fillRect(x + o, y + o, w, h);
  ctx.fillStyle = edge; ctx.fillRect(x + 1 + o, y + 1 + o, w - 2, h - 2);
  ctx.fillStyle = face; ctx.fillRect(x + 1 + o, y + 1 + o, w - 2, h - 3);
  if (style === 'main' || style === 'ok') {
    ctx.fillStyle = 'rgba(255,255,255,.26)'; ctx.fillRect(x + 1 + o, y + 1 + o, w - 2, 1); ctx.fillRect(x + 1 + o, y + 1 + o, 1, h - 3);
  }
  if (disabled && style !== 'paper' && w > 30) ctx.drawImage(ICONS.lock, x + w - 9 + o, y + 1 + o);
  drawLabel(ctx, x + o, y + o - 1, w, h, label, text, tshadow, font, icon, sub);
  return down;
}
function drawLabel(ctx, x, y, w, h, label, color, shadow, font, icon, sub) {
  const iw = icon ? icon.width + (label ? 3 : 0) : 0;
  const lw = label ? tw(label, font) : 0;
  const fh = font === BIG ? 7 : 5;
  const totH = sub ? fh + 7 : fh;
  const ty = y + ((h - totH) >> 1);
  let x0 = x + ((w - iw - lw) >> 1);
  if (icon) { ctx.drawImage(icon, x0, y + ((h - icon.height) >> 1) + (sub ? -3 : 0)); x0 += iw; }
  if (label) txt(ctx, label, x0, ty, color, { font, shadow });
  if (sub) txt(ctx, sub, x + (w >> 1), ty + fh + 2, color, { font: SMALL, align: 'center' });
}
export function meter(ctx, x, y, w, h, frac, { col = '#3fa88a', bg = '#2a2420', full = '#ffd66b' } = {}) {
  frac = Math.max(0, Math.min(1, frac || 0));
  ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  const fw = Math.round(w * frac);
  ctx.fillStyle = frac >= 1 ? full : col; ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, fw, 1);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  for (let q = 1; q < 4; q++) ctx.fillRect(x + Math.round(w * q / 4), y, 1, h);
}
// Av/på-reglage (inställningarna)
export function toggle(ctx, id, x, y, on) {
  ui.add(id, x - 2, y - 2, 30, 14);
  ctx.fillStyle = INK; ctx.fillRect(x, y, 26, 10);
  ctx.fillStyle = on ? MINT : '#6a625a'; ctx.fillRect(x + 1, y + 1, 24, 8);
  ctx.fillStyle = CREAM; ctx.fillRect(on ? x + 15 : x + 2, y + 2, 9, 6);
  ctx.fillStyle = INK; ctx.fillRect(on ? x + 14 : x + 11, y + 2, 1, 6);
}
export function dim(ctx, a = 0.55) { ctx.fillStyle = `rgba(16,10,8,${a})`; ctx.fillRect(0, 0, 384, 216); }
// Kort meddelande (en rad) mitt på en yta
export function toast(ctx, s, cx, y) { const w = tw(s) + 10; ctx.fillStyle = INK; ctx.fillRect(cx - (w >> 1), y, w, 11); txt(ctx, s, cx, y + 3, GOLD, { align: 'center' }); }
export { css, SMALL, BIG, Pix, mix, mul, hash, bayer };
