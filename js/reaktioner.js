// Pratbubblor och reaktioner över huvudena (Carl 13 dec: «gubbarna ska ha pratbubblor ovanför huvudet … de som
// jobbar och när kön är lång ska det bli olika reaktioner och när någon ger dricks hjärta»).
// Två sorter: en ikonbubbla (hjärta, ilska, svett, klocka, prick-prick, not, stjärna) och en pratbubbla med kort text.
// Samma formspråk som beställningsbubblan i cafe-art.js: svart kant, krämvit insida, spets ner mot huvudet.
import { SMALL, ctxText, textW } from './core/floor-pix.js';

// 7×6 pixelkartor ('.' = genomskinligt)
const MAPS = {
  hjarta: [['.aa.aa.', 'abbabba', 'abbbbba', '.abbba.', '..aba..', '...a...'], { a: '#8a1830', b: '#e0506a' }],
  hjarta2: [['.aa.aa.', 'abcabba', 'acbbbba', '.abbba.', '..aba..', '...a...'], { a: '#8a1830', b: '#ff6a8a', c: '#ffd0dc' }],
  arg: [['a.a.a.a', '.aa.aa.', 'aa...aa', '.......', 'aa...aa', '.aa.aa.'], { a: '#d9433b' }],
  svett: [['...a...', '..aba..', '.abbba.', 'abbcbba', 'abbbbba', '.aaaaa.'], { a: '#2c6fb7', b: '#7ec4f4', c: '#e8f6ff' }],
  klocka: [['.aaaaa.', 'abbcbba', 'abbcbba', 'abbccba', 'abbbbba', '.aaaaa.'], { a: '#3e434b', b: '#fdfaf2', c: '#17151a' }],
  prickar: [['.......', '.......', '.......', 'a.a.a..', 'a.a.a..', '.......'], { a: '#3a2810' }],
  not: [['...aaaa', '...a..a', '...a..a', '.aaa.aa', 'aaaa.aa', '.aa....'], { a: '#3a2810' }],
  stjarna: [['...a...', '..aba..', 'aabbbaa', '.abbba.', '.ab.ba.', '.a...a.'], { a: '#b8801c', b: '#ffe060' }],
  utrop: [['...a...', '..aba..', '..aba..', '..aba..', '...a...', '..aba..'], { a: '#17151a', b: '#d9433b' }],
  zzz: [['aaaa...', '..a....', '.a.....', 'aaaa.aa', '......a', '.....aa'], { a: '#5a6a8a' }],
};
const cache = {};
function icon(id) {
  if (cache[id]) return cache[id];
  const [rows, pal] = MAPS[id] || MAPS.prickar;
  const c = document.createElement('canvas');
  c.width = 7; c.height = 6;
  const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < 7; i++) if (r[i] !== '.') { x.fillStyle = pal[r[i]]; x.fillRect(i, j, 1, 1); } });
  return (cache[id] = c);
}

// liten bubbla med spets: (cx, tip) = spetsens pixel; w×h = insidan
function frame(ctx, cx, tip, w, h, edge = '#17151a', fill = '#f4f1ea') {
  const x0 = cx - (w >> 1) - 1, y0 = tip - 3 - h;
  ctx.fillStyle = edge;
  ctx.fillRect(x0 + 1, y0, w, h + 2); ctx.fillRect(x0, y0 + 1, w + 2, h);
  ctx.fillRect(cx - 1, tip - 2, 3, 1); ctx.fillRect(cx, tip - 1, 1, 1);
  ctx.fillStyle = fill;
  ctx.fillRect(x0 + 1, y0 + 1, w, h);
  ctx.fillRect(cx, tip - 2, 1, 1);
  return [x0 + 1, y0 + 1];
}

// En samling reaktioner. at(tg) ger [x, spetsens y] för målet just nu (null = målet är borta).
export function makeReactions(at) {
  const list = [];
  const cool = new Map();          // tg → tid kvar innan samma mål får prata igen
  return {
    list,
    // ikon över huvudet; rise = svävar uppåt (hjärtan)
    emote(tg, id, { life = 1.6, rise = false, force = false } = {}) {
      if (!force && list.some((e) => e.tg === tg && e.id === id && e.age < e.life * 0.7)) return;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].tg === tg && !list[i].text && !force) list.splice(i, 1);
      list.push({ tg, id, age: 0, life, rise });
    },
    // pratbubbla; cd = sekunder innan samma mål får säga något nytt
    say(tg, text, { life = 1.7, cd = 4, col = '#3a2810' } = {}) {
      if ((cool.get(tg) || 0) > 0) return false;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].tg === tg && list[i].text) list.splice(i, 1);
      list.push({ tg, text, col, age: 0, life });
      cool.set(tg, cd);
      return true;
    },
    update(dt) {
      for (const e of list) e.age += dt;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].age > list[i].life) list.splice(i, 1);
      for (const [k, v] of cool) cool.set(k, v - dt);
    },
    draw(ctx, FW) {
      for (const e of list) {
        const p = at(e.tg, !!e.text);
        if (!p) continue;
        let [cx, tip] = p;
        const a = e.age < e.life - 0.3 ? 1 : Math.max(0, (e.life - e.age) / 0.3);
        const pop = e.age < 0.12 ? 1 : 0;                       // liten studs när den dyker upp
        ctx.globalAlpha = a;
        if (e.text) {
          const w = textW(SMALL, e.text) + 4;
          cx = Math.max((w >> 1) + 2, Math.min(FW - (w >> 1) - 3, Math.round(cx)));
          const [x0, y0] = frame(ctx, Math.round(cx), Math.round(tip) + pop, w, 7);
          ctxText(ctx, SMALL, e.text, x0 + 2, y0 + 1, e.col);
        } else if (e.rise) {
          // hjärtat svävar upp utan ram
          const y = Math.round(tip - 6 - e.age * 10), x = Math.round(cx + Math.sin(e.age * 7) * 1.5) - 3;
          ctx.drawImage(icon(e.id), x, y);
        } else {
          const [x0, y0] = frame(ctx, Math.round(cx), Math.round(tip) + pop, 9, 8);
          ctx.drawImage(icon(e.id), x0 + 1, y0 + 1);
        }
        ctx.globalAlpha = 1;
      }
    },
  };
}
export { icon as reactionIcon };
