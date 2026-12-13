// STARTSKÄRMEN: en morgongata utanför kaféet – mintgrön träfasad med stort skyltfönster, randig markis,
// guldmålad skylt, en filttavla på trottoaren och en cykel vid lyktstolpen. Härifrån nås allt med ett tryck:
// Spela/Fortsätt, dagens belöning (med prick), butiken, progressionen, inställningarna och «Fler spel».
import { Pix, BIG, SMALL, ctxText, mix, mul, hash, bayer } from '../core/floor-pix.js';
import { ui, btn, txt, tw, wrap, fit, card, meter, ICONS, GOLD, INK, FELT, FELT_DIM, ESPRESSO, MINT } from '../ui.js';
import { drinkSpriteBig, pastrySprite, cached } from '../cafe-art.js';
import { drawPerson } from '../core/people.js';
import { BARISTA_LOOK } from './day.js';
import { STAGES, LATER_STAGES } from '../data.js';
import { stageOf, stageReady } from '../state.js';
import { giftReady, streakNow, gv } from '../gavor.js';
import { streakBadge } from '../menus.js';
import { play, music } from '../sound.js';
import { t } from '../i18n.js';
import { VERSION } from '../config.js';

function paintStreet() {
  return cached('start-gata', () => {
    const P = new Pix(384, 216);
    // morgonhimmel
    for (let y = 0; y < 110; y++) for (let x = 0; x < 384; x++) P.px(x, y, mix(0x9ad0e8, 0xf8e0c0, y / 110 + (bayer(x, y) - 0.5) * 0.1));
    // husen bredvid (puts i två toner) och kaféets fasad
    for (let y = 20; y < 184; y++) for (let x = 0; x < 384; x++) {
      let c;
      if (x < 40 || x >= 344) {
        c = x < 40 ? 0xe8c8a0 : 0xd8b8c8;
        if (((x & 15) === 4 || (x & 15) === 11) && y > 40 && y < 160 && ((y - 40) % 40) < 26) c = mix(0x4a6a8a, 0x8ab0d0, ((y - 40) % 40) / 26);
        c = mul(c, 0.92 + hash(x >> 1, y >> 1, 9) * 0.06);
      } else {
        // kaféet: mintgröna panelbräder
        c = (x - 40) % 9 === 0 ? 0x3a7a66 : mix(0x6ab89c, 0x5aa88c, hash(x, y >> 2, 4) * 0.5);
        if ((x - 40) % 9 === 1) c = 0x8ad0b8;
      }
      P.px(x, y, c);
    }
    P.rect(36, 16, 312, 6, 0x2a5a4a); P.hl(36, 16, 312, 0x8ad0b8);   // takfoten
    // skylten (mörk bräda där titeln målas i guld)
    P.rect(80, 26, 224, 34, 0x2a2420); P.box(80, 26, 224, 34, 0x14100e); P.box(82, 28, 220, 30, 0xc89a2a);
    // skyltfönstret
    const wx = 52, wy = 86, ww = 172, wh = 76;
    for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) {
      let c = mix(0xfff0c8, 0xf0c890, (y - wy) / wh + (bayer(x, y) - 0.5) * 0.12);
      const g = Math.hypot((x - 120) / 50, (y - 118) / 22);
      if (g < 1) c = mix(c, 0xffe0a0, (1 - g) * 0.4);
      if ((x - wx + y - wy) % 40 < 3) c = mix(c, 0xffffff, 0.35);          // spegling i glaset
      P.px(x, y, c);
    }
    // inne: disk, espressomaskin och pendellampor
    P.rect(wx, wy + 52, ww, 24, 0x6b3e26); P.hl(wx, wy + 52, ww, 0xa86a3a);
    P.rect(150, wy + 30, 34, 22, 0xb8c0c8); P.hl(150, wy + 30, 34, 0xe8eef2); P.rect(156, wy + 40, 6, 6, 0x2a2420); P.rect(170, wy + 40, 6, 6, 0x2a2420);
    for (const lx of [76, 120, 200]) { P.vl(lx, wy, 10, 0x2a2420); P.rect(lx - 4, wy + 10, 9, 4, 0x3fa88a); P.ell(lx, wy + 16, 10, 6, 0xfff0b0, 0.4, 4); }
    P.box(wx - 2, wy - 2, ww + 4, wh + 4, 0x14100e); P.box(wx - 1, wy - 1, ww + 2, wh + 2, 0xf4f0e6);
    P.vl(wx + 86, wy, wh, 0xf4f0e6);
    // dörren
    P.rect(248, 84, 46, 100, 0x2a5a4a); P.rect(253, 90, 36, 50, 0xfff0c8); P.box(253, 90, 36, 50, 0xf4f0e6); P.vl(271, 90, 50, 0xf4f0e6);
    P.rect(283, 146, 3, 7, 0xd8b24a); P.rect(250, 82, 42, 3, 0x14100e);
    // markisen, mint och kräm, med bågad kant
    for (let y = 68; y < 84; y++) for (let x = 44; x < 340; x++) {
      const k = (y - 68) / 16;
      P.px(x, y, mul(((x - 44) / 12 | 0) & 1 ? 0xf4ecd8 : 0x3fa88a, 0.74 + k * 0.28));
    }
    for (let x = 44; x < 340; x++) { const sc = ((x - 44) % 12) < 6 ? 3 : 1; for (let y = 84; y < 84 + sc; y++) P.px(x, y, ((x - 44) / 12 | 0) & 1 ? 0xd8d0bc : 0x2a7a64); }
    // trottoar och gata
    for (let y = 184; y < 216; y++) for (let x = 0; x < 384; x++) {
      let c = y < 198 ? mix(0xb8b0a8, 0xa8a098, (((x >> 4) + (y > 191 ? 1 : 0)) & 1) ? 0.5 : 0) : mix(0x5a5660, 0x524e58, hash(x, y, 5));
      if (y === 184) c = 0xd8d0c8; else if (y === 198) c = 0xe0d8d0;
      P.px(x, y, c);
    }
    // blomlådor under fönstret
    P.rect(52, 162, 172, 6, 0x6b3e26);
    for (let x = 54; x < 222; x += 3) P.px(x, 161 - (hash(x, 1, 3) * 3 | 0), [0xe0506a, 0xffd66b, 0xf4f0e6, 0x3a8a4a][(hash(x, 2, 7) * 4) | 0]);
    // lyktstolpe med cykel
    P.rect(358, 70, 3, 128, 0x2a2e36); P.rect(352, 64, 15, 6, 0x3a3e46); P.rect(354, 70, 11, 3, 0xfff0b0);
    for (const wx0 of [326, 348]) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const r = Math.hypot(x, y); if (r <= 8.6 && r >= 6.8) P.px(wx0 + x, 190 + y, 0x2a2420); else if (r < 1.5 || (r < 6.8 && (x === 0 || y === 0))) P.px(wx0 + x, 190 + y, 0x9a9aa0); }
    for (let i = 0; i < 12; i++) { P.px(330 + i, 184 - (i >> 1), 0x3fa88a); P.px(326 + i, 189 - (i >> 1), 0x3fa88a); }
    P.rect(340, 176, 8, 2, 0x2a2420); P.rect(324, 177, 6, 2, 0x6b3e26);
    return P.flush();
  });
}

export function makeStart(G) {
  let tm = 0;
  music('start');
  const hero = { base: 'bonor', milk: true, syrup: null, top: 'konst' };
  function progressCard(ctx, x, y) {
    const s = G.save;
    ui.add('prog', x, y, 92, 52);
    const d = ui.pressed === 'prog' ? 1 : 0;
    card(ctx, x + d, y + d, 92, 52, { tape: true, line: false, tint: 0xf4e4c4 });
    const st = s ? stageOf(s) : STAGES[0], n = st.n, total = STAGES.length + LATER_STAGES.length;
    txt(ctx, t('Lokal {0} av {1}', n, total), x + 5 + d, y + 5 + d, ESPRESSO);
    txt(ctx, fit(t(st.name), 84), x + 5 + d, y + 13 + d, INK, { font: BIG });
    for (let i = 0; i < total; i++) { ctx.fillStyle = INK; ctx.fillRect(x + 5 + i * 21 + d, y + 25 + d, 18, 5); ctx.fillStyle = i < n ? MINT : '#cdbb98'; ctx.fillRect(x + 6 + i * 21 + d, y + 26 + d, 16, 3); }
    const rd = s && stageReady(s);
    if (rd) {
      txt(ctx, fit(t('Nästa: {0}', t(rd.stage.name)), 84), x + 5 + d, y + 34 + d, '#4a3a28');
      meter(ctx, x + 5 + d, y + 43 + d, 82, 3, Math.min(s.happyTotal / rd.stage.needHappy, s.cash / rd.stage.cost));
    } else txt(ctx, fit(t('Nästa: {0}', t(LATER_STAGES[0].name)), 84), x + 5 + d, y + 36 + d, '#4a3a28');
  }
  return {
    name: 'start',
    update(dt) { tm += dt; },
    draw(ctx) {
      ctx.drawImage(paintStreet(), 0, 0);
      // titeln, guldmålad på skylten (BIG i 3×, heltalsskala)
      const title = 'CAFE TYCOON', w3 = tw(title, BIG) * 3;
      ctxText(ctx, BIG, title, 192 - (w3 >> 1) + 1, 31, '#3a2a10', 3);
      ctxText(ctx, BIG, title, 192 - (w3 >> 1), 30, '#ffd66b', 3);
      txt(ctx, t('KAFFE · TE · BULLAR'), 192, 52, '#f4f0e6', { align: 'center' });
      // ångande kopp i fönstret och baristan i dörren
      const sp = drinkSpriteBig(hero, 3);
      ctx.drawImage(sp, 120 - (sp.width >> 1), 136 - sp.height);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 3; i++) { const yy = 116 - sp.height + ((tm * 10 + i * 5) % 14); ctx.fillRect(114 + i * 5 + Math.round(Math.sin(tm * 3 + i) * 1.5), Math.round(yy), 1, 3); }
      ctx.drawImage(pastrySprite('bulle'), 180, 128); ctx.drawImage(pastrySprite('bulle'), 192, 129);
      drawPerson(ctx, 271, 183, BARISTA_LOOK, 'down', Math.sin(tm * 2) > 0.9 ? 4 : 0);
      // filttavlan på trottoaren
      ctx.fillStyle = '#6b3e26'; ctx.fillRect(301, 150, 2, 34); ctx.fillRect(313, 150, 2, 34);
      ctx.fillStyle = INK; ctx.fillRect(296, 148, 24, 24); ctx.fillStyle = '#2e2c2a'; ctx.fillRect(297, 149, 22, 22);
      txt(ctx, t('IDAG'), 308, 152, '#f4f0e6', { align: 'center' });
      ctx.drawImage(pastrySprite('bulle'), 302, 160);

      const has = G.hasSave();
      progressCard(ctx, 4, 96);
      // knapparna på trottoaren: Spela störst i mitten, belöningen till vänster, butiken till höger
      btn(ctx, 'play', 126, 186, 132, 26, has ? t('Fortsätt') : t('Spela'), { style: 'main', font: BIG, icon: ICONS.arrow, sub: has ? t('Dag {0}', G.save?.day ?? 1) : null });
      btn(ctx, 'gift', 6, 188, 92, 22, t('Belöning'), { style: 'ok', font: SMALL, icon: ICONS.gift });
      if (giftReady()) { const on = ((tm * 3) | 0) % 2; ctx.fillStyle = INK; ctx.fillRect(92, 185, 9, 9); ctx.fillStyle = on ? '#ff4a3a' : '#d8302a'; ctx.fillRect(93, 186, 7, 7); }
      streakBadge(ctx, 6, 172, giftReady() ? streakNow() : gv.streak, tm);
      btn(ctx, 'shop', 286, 188, 92, 22, t('Butiken'), { style: 'paper', font: SMALL, icon: ICONS.bag });
      btn(ctx, 'more', 4, 4, 58, 14, t('Fler spel'), { style: 'paper', font: SMALL });
      btn(ctx, 'flerspelare', 196, 4, 82, 14, t('Spela ihop'), { style: 'ok', font: SMALL, icon: ICONS.person });
      btn(ctx, 'gear', 362, 4, 18, 14, '', { style: 'paper', icon: ICONS.gear });
      txt(ctx, VERSION, 380, 20, '#5a4a40', { align: 'right' });
    },
    click(r) {
      if (r.id === 'play') { play('click'); G.startGame(); }
      else if (r.id === 'gift') G.menus.show('gift');
      else if (r.id === 'shop') G.butik.show('start');
      else if (r.id === 'more') G.menus.show('more');
      else if (r.id === 'flerspelare') { play('click'); G.st8?.('flerspelare'); G.goto('flerspelare'); }
      else if (r.id === 'gear') G.menus.show('settings');
      else if (r.id === 'prog') { play('click'); if (G.save) G.goto('evening', { tab: 'lokal' }); else G.startGame(); }
    },
    key(code) { if (code === 'Enter' || code === 'Space') G.startGame(); },
    _debug: {},
  };
}
