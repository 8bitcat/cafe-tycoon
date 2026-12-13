// DRYCKESDESIGNERN («Ny dryck»): bänkskivan av ek. Välj bas (kaffe, kakao, te), mjölk, sirap och topping,
// döp drycken och sätt priset. Förhandsvisningen är samma kopp som i spelet (cafe-art.js), stor och i
// gästens pratbubbla. Smakprofilen ger betyg per kundgrupp, och en provpanel på tre gäster säger vad de tycker.
import { personSprite, makeLook } from '../core/people.js';
import { BIG, SMALL } from '../core/floor-pix.js';
import { ui, btn, txt, tw, fit, card, oak, stars, groupIcon, toast, ICONS, GOLD, INK, ESPRESSO, MINT } from '../ui.js';
import { drinkSprite, drinkSpriteBig, ingIcon, bubble } from '../cafe-art.js';
import { BASES, SYRUPS, TOPPINGS, TOP_NAME, TOP_EQ, GROUPS, ING, EQ, TASTE_AXES, TASTE_NAME, costOf, suggestPrice, validRecipe } from '../data.js';
import { setMenuDrink, hasEq } from '../state.js';
import { profileOf, ratingsOf, starsFor, commentFor, nameIdeas, COMMENT, fairPrice } from '../taste.js';
import { drawHud, hudButtons, hudClick } from '../hud.js';
import { owns } from '../kop.js';
import { play } from '../sound.js';
import { t, kr } from '../i18n.js';

const BASE_NAME = { bonor: 'Espresso', kakao: 'Kakao', te: 'Te' };

export function makeDesigner(G, { slot = 0 } = {}) {
  const s = G.save;
  const old = s.menu[slot];
  const p = old ? { name: old.name, base: old.base, milk: !!old.milk, syrup: old.syrup || null, top: old.top || null, ice: !!old.ice, price: old.price }
    : { name: '', base: 'bonor', milk: true, syrup: null, top: null, ice: false, price: 0 };
  let ideas = nameIdeas(p), ideaIx = 0, named = !!old, priced = !!old;
  if (!named) p.name = t(ideas[0]);
  if (!priced) p.price = fairPrice(p);
  let panel = null, flash = null, flashT = 0, tm = 0, editing = false;
  const say = (m) => { flash = m; flashT = 2.4; };
  function changed() {
    if (!validRecipe(p)) p.top = null;
    ideas = nameIdeas(p);
    if (!named) { ideaIx = 0; p.name = t(ideas[0]); }
    if (!priced) p.price = fairPrice(p);
    panel = null;
  }
  function tasterLook(gid, seed) {
    let n = seed;
    const L = makeLook(() => { n = (n * 16807) % 2147483647; return n / 2147483647; });
    if (gid === 'familjer') return { ...L, kid: false };
    if (gid === 'pensionarer') return { ...L, kid: false, hair: '#e6e2da', glasses: 'round' };
    if (gid === 'studenter') return { ...L, kid: false, bag: 'backpack' };
    return { ...L, kid: false };
  }
  function runPanel() {
    const gs = [...GROUPS].sort(() => Math.random() - 0.5).slice(0, 3);
    panel = gs.map((g) => ({ gid: g.id, st: starsFor(p, g.id, p.price), c: COMMENT[commentFor(p, g.id, p.price)] || '', look: tasterLook(g.id, 1 + ((Math.random() * 1e6) | 0)) }));
    play('pour'); G.st8?.('provsmak');
  }
  const chip = (ctx, id, x, y, w, h, label, on, o = {}) => btn(ctx, id, x, y, w, h, label, { style: 'paper', font: SMALL, sel: on, ...o });
  // en bas/sirap/topping går att välja? → null, eller varför inte ('stage' | 'eq' | 'kop' | 'konst')
  // (Carl 13 dec: «när de är köpta ska man kunna designa menyval runt dem»)
  const eqFor = (id) => ING[id]?.eq || TOP_EQ[id] || null;
  function why(id) {
    if (ING[id]?.stage > s.stage) return 'stage';
    if (!hasEq(s, eqFor(id))) return 'eq';
    if (ING[id]?.kop && !owns(ING[id].kop)) return 'kop';
    if (id === 'konst' && !(p.base === 'bonor' && p.milk && !p.ice)) return 'konst';
    return null;
  }
  const needEq = (id) => { const e = EQ[eqFor(id)]; play('fel'); say(t('Köp {0} under Utrustning', t(e.name))); };

  return {
    name: 'designer',
    update(dt) { tm += dt; if (flashT > 0) flashT -= dt; },
    draw(ctx) {
      ctx.drawImage(oak(384, 216), 0, 0);
      // ---------- vänster: koppen ----------
      ctx.fillStyle = 'rgba(40,20,10,.28)'; ctx.fillRect(22, 62, 112, 3);
      for (let y = 0; y < 8; y++) { const hw = Math.round(Math.sqrt(1 - ((y - 3.5) / 4) ** 2) * 44); ctx.fillStyle = y < 2 ? '#fbf8f0' : y > 5 ? '#b8b0a0' : '#ece6da'; ctx.fillRect(78 - hw, 56 + y, hw * 2, 1); }
      const big = drinkSpriteBig(p, 3);
      ctx.drawImage(big, 78 - (big.width >> 1), 59 - big.height);
      const [bx, by] = bubble(ctx, 145, 60, 16, 14);
      ctx.drawImage(drinkSprite(p), bx + 1, by);
      // namnet
      ui.add('name', 6, 70, 130, 17);
      card(ctx, 6, 70, 130, 17, { tape: false, line: false, tint: 0xf4e4c4 });
      const caret = editing && (tm * 2 | 0) % 2 ? '_' : '';
      txt(ctx, fit(p.name.toUpperCase(), 112) + caret, 11, 75, INK, { font: BIG });
      ctx.drawImage(ICONS.pen, 125, 75);
      btn(ctx, 'dice', 140, 70, 17, 17, '', { style: 'paper', icon: ICONS.dice });
      // priset
      txt(ctx, t('Pris'), 8, 98, '#3a2414');
      btn(ctx, 'pminus', 30, 92, 16, 16, '', { style: 'main', icon: ICONS.minus });
      card(ctx, 49, 92, 50, 16, { tape: false, line: false, tint: 0xf4e4c4 });
      txt(ctx, kr(p.price), 74, 97, ESPRESSO, { font: BIG, align: 'center' });
      btn(ctx, 'pplus', 102, 92, 16, 16, '', { style: 'main', icon: ICONS.plus });
      const sug = fairPrice(p);
      btn(ctx, 'psug', 122, 92, 36, 16, t('Förslag'), { style: 'paper', font: SMALL, sel: p.price === sug });
      const cost = costOf(p);
      txt(ctx, t('Råvaror {0} · förslag {1}', kr(cost), kr(sug)), 8, 113, '#3a2414');
      txt(ctx, t('Vinst per kopp {0}', kr(p.price - cost)), 8, 121, p.price - cost > 0 ? '#1f6a54' : '#9a2a1a');
      // smakprofilen
      card(ctx, 6, 131, 152, 52, { tape: false, line: false, tint: 0xf4e4c4 });
      txt(ctx, t('Smakprofil'), 11, 134, ESPRESSO);
      const P = profileOf(p), cols = ['#e07ab0', '#6b3e26', '#e8d4a0', '#d0602a', '#3fa88a'];
      TASTE_AXES.forEach((ax, i) => {
        const y = 143 + i * 8;
        txt(ctx, t(TASTE_NAME[ax]), 11, y, INK);
        const w = Math.min(96, Math.round(P[i] / 4 * 96));
        ctx.fillStyle = '#d8c8a8'; ctx.fillRect(56, y, 96, 5);
        ctx.fillStyle = cols[i]; ctx.fillRect(56, y, w, 5);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(56, y, w, 1);
        ctx.fillStyle = INK; ctx.fillRect(56 + w, y, w ? 1 : 0, 5);
      });
      btn(ctx, 'panel', 6, 188, 152, 22, t('Provsmaka (3 gäster)'), { style: 'ok', font: SMALL });

      // ---------- höger: valen ----------
      txt(ctx, t('Bas'), 166, 22, '#3a2414');
      BASES.forEach((id, i) => chip(ctx, 'base:' + id, 166 + i * 72, 29, 69, 14, t(BASE_NAME[id]), p.base === id, { icon: why(id) ? ICONS.lock : ingIcon(id), data: id }));
      txt(ctx, t('Mjölk'), 166, 47, '#3a2414');
      chip(ctx, 'milk:0', 166, 54, 50, 14, t('Utan'), !p.milk, { data: false });
      chip(ctx, 'milk:1', 219, 54, 84, 14, t('Ångad mjölk'), p.milk, { icon: ingIcon('mjolk'), data: true });
      if (s.stage >= ING.is.stage || hasEq(s, 'ismaskin')) chip(ctx, 'ice', 310, 54, 68, 14, t('Is'), !!p.ice, { icon: why('is') ? ICONS.lock : ingIcon('is') });
      txt(ctx, t('Sirap'), 166, 72, '#3a2414');
      [null, ...SYRUPS].forEach((id, i) => {
        const w = id ? 50 : 28, x = id ? 196 + (i - 1) * 46 : 166;
        const no = id && why(id);
        chip(ctx, 'syrup:' + (id || '-'), x, 79, id ? 44 : 28, 14, id ? fit(t(ING[id].short), 26) : t('Ingen'), p.syrup === id, { icon: no ? ICONS.lock : id ? ingIcon(id) : null, data: id });
        void w;
      });
      txt(ctx, t('Topping'), 166, 97, '#3a2414');
      [null, ...TOPPINGS].forEach((id, i) => {
        const x = id ? 196 + (i - 1) * 61 : 166, no = id && why(id);
        chip(ctx, 'top:' + (id || '-'), x, 104, id ? 58 : 28, 14, id ? fit(t(TOP_NAME[id]), 36) : t('Ingen'), p.top === id, { icon: no ? ICONS.lock : id ? ingIcon(id) : null, data: id });
      });
      if (!panel) {
        card(ctx, 164, 123, 214, 66, { tape: false, line: false, tint: 0xf4e4c4 });
        txt(ctx, t('Betyg per kundgrupp'), 170, 126, ESPRESSO);
        const R = ratingsOf(p, p.price);
        GROUPS.forEach((g, i) => {
          const y = 135 + i * 13;
          ctx.drawImage(groupIcon(g.id), 170, y);
          txt(ctx, t(g.name), 182, y + 2, INK);
          stars(ctx, 246, y, R[g.id]);
          txt(ctx, fit(t(COMMENT[commentFor(p, g.id, p.price, () => 0.99)] || ''), 88), 286, y + 2, '#6a5a40');
        });
      } else {
        card(ctx, 164, 123, 214, 66, { tape: false, line: false, tint: 0xdcecE4 });
        panel.forEach((q, i) => {
          const y = 125 + i * 21;
          const spr = personSprite(q.look, 'down', 0);
          ctx.fillStyle = '#f4f0e6'; ctx.fillRect(167, y, 18, 19);
          ctx.drawImage(spr, 3, 1, 18, 19, 167, y, 18, 19);
          ctx.fillStyle = INK; ctx.fillRect(166, y - 1, 20, 1); ctx.fillRect(166, y + 19, 20, 1); ctx.fillRect(166, y, 1, 19); ctx.fillRect(185, y, 1, 19);
          const w = 186;
          ctx.fillStyle = INK; ctx.fillRect(189, y, w, 19); ctx.fillRect(187, y + 8, 2, 3);
          ctx.fillStyle = '#fbf8f0'; ctx.fillRect(190, y + 1, w - 2, 17); ctx.fillRect(188, y + 9, 2, 1);
          ctx.drawImage(groupIcon(q.gid), 193, y + 2);
          stars(ctx, 205, y + 2, q.st);
          txt(ctx, t(GROUPS.find((g) => g.id === q.gid).name), 243, y + 3, '#6a5a40');
          txt(ctx, fit(t(q.c), w - 10), 194, y + 11, INK);
        });
        btn(ctx, 'closepanel', 364, 125, 12, 11, '', { style: 'paper', icon: ICONS.cross });
      }
      btn(ctx, 'cancel', 166, 194, 70, 18, t('Avbryt'), { style: 'paper', font: SMALL });
      btn(ctx, 'save', 252, 194, 126, 18, t('Spara på menyn'), { style: 'main', font: SMALL });
      if (flash && flashT > 0) toast(ctx, flash, 270, 180);
      drawHud(ctx, s, { right: 340 });
      hudButtons(ctx, G);
      txt(ctx, old ? t('Ändra dryck {0}', slot + 1) : t('Ny dryck'), 7, 22, ESPRESSO, { font: BIG, shadow: '#f4e4c4' });
    },
    click(r) {
      const id = r.id;
      if (hudClick(G, id)) return;
      if (id === '__disabled') { play('fel'); return; }
      if (id.startsWith('base:')) { if (why(r.data) === 'eq') { needEq(r.data); return; } p.base = r.data; changed(); play('tap'); }
      else if (id === 'ice') { if (why('is') === 'eq') { needEq('is'); return; } p.ice = !p.ice; changed(); play(p.ice ? 'click' : 'tap'); }
      else if (id.startsWith('milk:')) { p.milk = r.data; changed(); play(p.milk ? 'steam' : 'tap'); }
      else if (id.startsWith('syrup:') || id.startsWith('top:')) {
        const v = r.data, isTop = id.startsWith('top:'), no = v && why(v);
        if (no === 'eq') { needEq(v); return; }
        if (no === 'kop') { play('fel'); G.butik.show('las', ING[v].kop); return; }
        if (no === 'stage') { play('fel'); say(t('Finns i Hörnkaféet')); return; }
        if (no === 'konst') { play('fel'); say(t('Lattekonst kräver espresso med mjölk')); return; }
        if (isTop) { p.top = v; play(v === 'gradde' ? 'spray' : v === 'kanel' ? 'sprinkle' : 'tap'); } else { p.syrup = v; play(v ? 'pump' : 'tap'); }
        changed();
      } else if (id === 'dice') { ideaIx = (ideaIx + 1) % ideas.length; p.name = t(ideas[ideaIx]); named = true; play('tap'); }
      else if (id === 'name') {
        play('tap'); editing = true;
        G.editText(p.name, 14, (v) => { p.name = v; named = true; }, () => { editing = false; if (!p.name.trim()) { named = false; changed(); } });
      } else if (id === 'pminus') { p.price = Math.max(10, p.price - 5); priced = true; panel = null; play('tap'); }
      else if (id === 'pplus') { p.price = Math.min(200, p.price + 5); priced = true; panel = null; play('tap'); }
      else if (id === 'psug') { p.price = fairPrice(p); priced = false; panel = null; play('tap'); }
      else if (id === 'panel') runPanel();
      else if (id === 'closepanel') panel = null;
      else if (id === 'cancel') { play('click'); G.goto('evening', { tab: 'meny' }); }
      else if (id === 'save') {
        if (!p.name.trim()) p.name = t(ideas[0]);
        const ok = setMenuDrink(s, slot, p);
        if (ok === 'dup') { play('fel'); say(t('Den drycken finns redan på menyn')); return; }
        G.persist(); play('buy'); G.st8?.('ny_dryck');
        G.goto('evening', { tab: 'meny' });
      }
    },
    key(code) { if (code === 'Escape') G.goto('evening', { tab: 'meny' }); },
    _debug: { drink: () => ({ ...p }), panel: () => panel, runPanel },
  };
}
