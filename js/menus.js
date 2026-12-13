// Rutorna som ligger ovanpå scenerna (main.js ritar dem sist och skickar klicken hit medan en är öppen):
// inställningar, dagens belöning, «Fler spel från 8bitcat», kaféets egen notisfråga och belöningsrutan.
// Allt i kaféets formspråk: filttavla, omslagspapper, mint och espresso.
import { ui, btn, txt, tw, wrap, fit, card, dim, board, toggle, stars, ICONS, GOLD, INK, FELT, FELT_DIM, ESPRESSO, MINT, BIG, SMALL } from './ui.js';
import { drinkSprite, pastrySprite } from './cafe-art.js';
import { play, isMuted, setMuted, isMusicOff, setMusicOff } from './sound.js';
import { t, kr, LANG, setLang } from './i18n.js';
import { CARDS, preview, giftReady, claim, gv, streakNow } from './gavor.js';
import { notisOn, setNotis, askOnce, declineAsk } from './notify.js';
import { restore } from './shop.js';
import { APP_STORE_ID, VERSION, WEB } from './config.js';

// «Fler spel från 8bitcat»: allt som är ute i App Store (samma lista som Pixel Pizza och Santa Surfer, 2026-12-13),
// namnen i App Store på svenska och engelska och ikonerna i img/more/<id>.jpg (ligger i appen, fungerar utan nät).
// Appen själv står aldrig här. bara = visas bara på det språket.
export const MORE = [
  { id: '6818844405', sv: 'Pixelcity: Familj & husdjur', en: 'Pixelcity: Life Sim' },
  { id: '6844266864', sv: 'Add & Conquer', en: 'Add & Conquer' },
  { id: '6845627013', sv: 'Kurvkungen', en: 'Kurvkungen' },
  { id: '6845551031', sv: 'Survive the Sea', en: 'Survive the Sea' },
  { id: '6843474604', sv: 'Moon Dust Inc', en: 'Moon Dust Inc' },
  { id: '6843512242', sv: 'Last Fire: Survive the Night', en: 'Last Fire: Survive the Night' },
  { id: '6839119728', sv: 'Mobilfabriken: Tycoon', en: 'Smartphone Empire: Tycoon' },
  { id: '6840295031', sv: 'Imperium: Lagar & Nationer', en: 'Imperium: Laws & Nations' },
  { id: '6843678986', sv: '2011 Jupiter Incident Lite', en: '2011 Jupiter Incident Lite' },
  { id: '6841989640', sv: 'Momiji: Lär dig japanska', en: 'Momiji: Learn Japanese' },
  { id: '6840662887', sv: 'Strength Stretching', en: 'Strength Stretching' },
  { id: '6821125548', sv: 'Pixelskolan: Matte & läxor', bara: 'sv' },
  { id: '6842198520', sv: 'Elprisprognos: Elpris idag', bara: 'sv' },
].filter((g) => g.id !== APP_STORE_ID);
const ICON_PX = 24, iconCache = {};
function moreIcon(id) {
  if (iconCache[id] !== undefined) return iconCache[id];
  iconCache[id] = null;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = ICON_PX; c.height = ICON_PX;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, ICON_PX, ICON_PX);
    iconCache[id] = c;
  };
  img.onerror = () => { iconCache[id] = false; };
  img.src = `img/more/${id}.jpg`;
  return null;
}
export const storeUrl = (id) => `https://apps.apple.com/app/id${id}?pt=129555837&ct=cafetycoon-flerspel&mt=8`;
const reviewUrl = () => `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;
const open = (u) => { try { window.open(u, '_blank'); } catch { /* ok */ } };

// ånga + kopp (sviten), ritas i startskärmen och belöningsrutan
export function streakBadge(ctx, x, y, n, tm = 0) {
  const w = tw(String(n), BIG) + 20;
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = '#3a2a22'; ctx.fillRect(x + 1, y + 1, w - 2, 11);
  ctx.drawImage(ICONS.cup, x + 3, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  for (let i = 0; i < 2; i++) ctx.fillRect(x + 5 + i * 2, y + 1 + (((tm * 4 + i) | 0) % 2), 1, 2);
  txt(ctx, String(n), x + 13, y + 3, n > 0 ? GOLD : FELT_DIM, { font: BIG });
  return w;
}

export function makeMenus(G) {
  let kind = null, tm = 0, data = null, flash = '', flashT = 0, confetti = [], confirmNew = 0;
  const say = (m) => { flash = m; flashT = 2.5; };
  const M = {
    get open() { return kind; },
    show(k, d = null) {
      kind = k; data = d; flashT = 0; play('open');
      if (k === 'more') G.st8?.('fler_spel');
      if (k === 'reward') { confetti = Array.from({ length: 36 }, (_, i) => ({ x: 192 + (Math.random() - 0.5) * 40, y: 80, vx: (Math.random() - 0.5) * 140, vy: -60 - Math.random() * 90, c: ['#3fa88a', '#ffd66b', '#e0506a', '#f4f0e6', '#6b3e26'][i % 5] })); }
    },
    hide() { const k = kind; kind = null; play('click'); if (k === 'reward') data?.after?.(); },
    update(dt) {
      tm += dt; if (flashT > 0) flashT -= dt; if (confirmNew > 0) confirmNew -= dt;
      for (const c of confetti) { c.vy += 160 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
      confetti = confetti.filter((c) => c.y < 230);
    },
    draw(ctx) {
      if (!kind) return;
      ui.add('m:block', 0, 0, 384, 216);
      if (kind === 'settings') drawSettings(ctx);
      else if (kind === 'gift') drawGift(ctx);
      else if (kind === 'more') drawMore(ctx);
      else if (kind === 'notis') drawNotis(ctx);
      else if (kind === 'reward') drawReward(ctx);
      else if (kind === 'pause') drawPause(ctx);
      if (flash && flashT > 0) { const w = tw(flash) + 10; ctx.fillStyle = INK; ctx.fillRect(192 - (w >> 1), 196, w, 11); txt(ctx, flash, 192, 199, GOLD, { align: 'center' }); }
    },
    async click(r) {
      const id = r.id;
      if (id === 'm:close') { M.hide(); return; }
      if (kind === 'settings') {
        if (id === 'm:musik') { setMusicOff(!isMusicOff()); play('tap'); }
        else if (id === 'm:ljud') { setMuted(!isMuted()); play('tap'); }
        else if (id === 'm:notis') { setNotis(!notisOn()); play('tap'); }
        else if (id.startsWith('m:lang:')) { const l = id.slice(7); if (l !== LANG) { G.persist(); setLang(l); } }
        else if (id === 'm:restore') {
          play('click');
          const n = await restore(false);
          if (n === 'web') say(t('Köpen finns i appen i App Store'));
          else if (n === 'error') say(t('Något gick fel. Försök igen.'));
          else if (n > 0) { say(t('{0} köp återställda', n)); G.onPurchase?.(null); }
          else say(t('Inga köp att återställa'));
        } else if (id === 'm:rate') { play('click'); G.st8?.('betyg_knapp'); open(reviewUrl()); }
        else if (id === 'm:privacy') { play('click'); open(WEB + 'privacy.html'); }
        else if (id === 'm:more') { kind = 'more'; play('open'); G.st8?.('fler_spel'); }
        else if (id === 'm:home') { M.hide(); G.persist(); G.goto('start'); }
        else if (id === 'm:new') { if (confirmNew > 0) { kind = null; play('click'); G.newGame(); } else { confirmNew = 2.5; play('tap'); } }
      } else if (kind === 'gift') {
        if (id === 'm:claim') {
          const p = claim(G.ensureSave());
          if (p) {
            G.persist(); play('gift'); G.st8?.('gava_' + (p.ix + 1));
            M.show('reward', { title: t('Dagens belöning'), p, after: data?.after });
          }
        }
      } else if (kind === 'more') {
        if (id.startsWith('m:app:')) { play('click'); G.st8?.('fler_spel_oppnad'); open(storeUrl(r.data)); }
      } else if (kind === 'notis') {
        if (id === 'm:notis:ja') { kind = null; play('click'); askOnce(); }
        else if (id === 'm:notis:nej') { kind = null; play('click'); declineAsk(); }
      } else if (kind === 'reward') { if (id === 'm:ok' || id === 'm:block') M.hide(); }
      else if (kind === 'pause') {
        if (id === 'm:resume') M.hide();
        else if (id === 'm:settings') { kind = 'settings'; play('open'); }
        else if (id === 'm:home') { kind = null; play('click'); G.goto('start'); }
      }
    },
    key(code) { if (code === 'Escape' && kind !== 'notis') M.hide(); },
  };

  function frame(ctx, w, h, title) {
    dim(ctx, 0.6);
    const x = (384 - w) >> 1, y = (216 - h) >> 1;
    ctx.drawImage(board(w, h), x, y);
    txt(ctx, title, x + 10, y + 9, GOLD, { font: BIG });
    btn(ctx, 'm:close', x + w - 22, y + 6, 14, 13, '', { style: 'paper', icon: ICONS.cross });
    return [x, y];
  }
  function drawSettings(ctx) {
    const [x, y] = frame(ctx, 300, 186, t('Inställningar'));
    const row = (i, label, id, on) => { const yy = y + 28 + i * 17; txt(ctx, label, x + 14, yy + 2, FELT); toggle(ctx, id, x + 130, yy, on); };
    row(0, t('Musik'), 'm:musik', !isMusicOff());
    row(1, t('Ljud'), 'm:ljud', !isMuted());
    row(2, t('Påminnelser'), 'm:notis', notisOn());
    txt(ctx, t('Språk'), x + 14, y + 81, FELT);
    btn(ctx, 'm:lang:sv', x + 130, y + 78, 52, 13, 'SVENSKA', { style: 'paper', font: SMALL, sel: LANG === 'sv' });
    btn(ctx, 'm:lang:en', x + 186, y + 78, 52, 13, 'ENGLISH', { style: 'paper', font: SMALL, sel: LANG === 'en' });
    btn(ctx, 'm:restore', x + 14, y + 102, 132, 16, t('Återställ köp'), { style: 'paper', font: SMALL });
    btn(ctx, 'm:rate', x + 154, y + 102, 132, 16, t('Betygsätt'), { style: 'paper', font: SMALL, icon: ICONS.star });
    btn(ctx, 'm:more', x + 14, y + 122, 132, 16, t('Fler spel'), { style: 'paper', font: SMALL });
    btn(ctx, 'm:privacy', x + 154, y + 122, 132, 16, t('Integritet och support'), { style: 'paper', font: SMALL });
    if (G.scene?.name !== 'start') btn(ctx, 'm:home', x + 14, y + 146, 132, 18, t('Till start'), { style: 'main', font: SMALL, icon: ICONS.back });
    else if (G.hasSave()) btn(ctx, 'm:new', x + 14, y + 146, 132, 18, confirmNew > 0 ? t('Säker? Tryck igen') : t('Börja om'), { style: 'paper', font: SMALL });
    txt(ctx, 'Cafe Tycoon ' + VERSION + ' · 8bitcat', x + 286, y + 172, FELT_DIM, { align: 'right' });
  }
  function giftCard(ctx, i, cx, cy, cw, ch, cur, ready) {
    const c = CARDS[i], done = i < cur || (i === cur && !ready), now = i === cur && ready;
    card(ctx, cx, cy, cw, ch, { tape: now, line: false, tint: now ? 0xfff0c0 : done ? 0xc8b898 : 0xe8d4b0 });
    txt(ctx, t('Dag {0}', i + 1), cx + (cw >> 1), cy + 4, ESPRESSO, { align: 'center' });
    const mid = cy + 22;
    if (c.kind === 'mystery') {
      ctx.fillStyle = INK; ctx.fillRect(cx + (cw >> 1) - 8, mid - 8, 16, 14); ctx.fillStyle = MINT; ctx.fillRect(cx + (cw >> 1) - 7, mid - 7, 14, 12);
      txt(ctx, '?', cx + (cw >> 1), mid - 4, '#ffffff', { font: BIG, align: 'center' });
      txt(ctx, t('Mysterium'), cx + (cw >> 1), cy + ch - 10, INK, { align: 'center' });
    } else {
      if (c.kind === 'big') { ctx.drawImage(pastrySprite('bulle'), cx + (cw >> 1) - 12, mid - 6); ctx.drawImage(ICONS.bag, cx + (cw >> 1) + 2, mid - 6); }
      else ctx.drawImage(ICONS.coin, cx + (cw >> 1) - 2, mid - 4);
      txt(ctx, kr(c.kr), cx + (cw >> 1), cy + ch - 10, INK, { align: 'center' });
    }
    if (done) { ctx.fillStyle = 'rgba(40,30,20,.35)'; ctx.fillRect(cx, cy, cw, ch); ctx.drawImage(ICONS.check, cx + cw - 9, cy + 3); }
    if (now && ((tm * 2) | 0) % 2) { ctx.fillStyle = GOLD; ctx.fillRect(cx - 1, cy - 1, cw + 2, 1); ctx.fillRect(cx - 1, cy + ch, cw + 2, 1); }
  }
  function drawGift(ctx) {
    const [x, y] = frame(ctx, 340, 176, t('Dagens belöning'));
    const ready = giftReady(), cur = ready ? gv.ix % 7 : (gv.ix + 6) % 7;
    for (let i = 0; i < 7; i++) giftCard(ctx, i, x + 10 + i * 46, y + 28, 42, 50, cur, ready);
    const st = ready ? streakNow() + 1 : gv.streak;
    streakBadge(ctx, x + 12, y + 88, st, tm);
    txt(ctx, t('{0} dagar i rad', st), x + 50, y + 91, FELT);
    const bonus = Math.min(100, Math.max(0, st - 1) * 10);
    wrap(t('Varje dag i rad ger +10 % (högst +100 %). En missad dag nollar bara bonusen - korten fortsätter där du var.'), 300).forEach((l, i) => txt(ctx, l, x + 12, y + 108 + i * 8, FELT_DIM));
    if (bonus) txt(ctx, t('Bonus i dag: +{0} %', bonus), x + 328, y + 91, GOLD, { align: 'right' });
    if (ready) { const p = preview(); btn(ctx, 'm:claim', x + 90, y + 136, 160, 26, t('Ta emot'), { style: 'ok', font: BIG, icon: ICONS.gift, sub: p.mystery ? t('Mysterielådan!') : kr(p.kr) }); }
    else txt(ctx, t('Kom tillbaka i morgon för nästa kort!'), x + 170, y + 146, GOLD, { align: 'center' });
  }
  function drawMore(ctx) {
    const [x, y] = frame(ctx, 360, 198, t('Fler spel från 8bitcat'));
    txt(ctx, t('Tryck på ett spel för att öppna App Store'), x + 10, y + 20, FELT_DIM);
    const list = MORE.filter((g) => !g.bara || g.bara === LANG);
    list.forEach((g, i) => {
      const col = i % 4, rw = (i / 4) | 0, cx = x + 10 + col * 86, cy = y + 32 + rw * 40;
      const id = 'm:app:' + g.id;
      ui.add(id, cx, cy, 82, 36, g.id);
      const d = ui.pressed === id ? 1 : 0;
      ctx.fillStyle = 'rgba(244,240,230,.07)'; ctx.fillRect(cx + d, cy + d, 82, 36);
      const ic = moreIcon(g.id);
      ctx.fillStyle = INK; ctx.fillRect(cx + 2 + d, cy + 5 + d, ICON_PX + 2, ICON_PX + 2);
      if (ic) ctx.drawImage(ic, cx + 3 + d, cy + 6 + d);
      wrap(g[LANG] || g.en, 50).slice(0, 3).forEach((l, j) => txt(ctx, l, cx + 30 + d, cy + 6 + j * 8 + d, FELT));
    });
  }
  function drawPause(ctx) {
    dim(ctx, 0.55);
    const w = 160, h = 120, x = (384 - w) >> 1, y = (216 - h) >> 1;
    ctx.drawImage(board(w, h), x, y);
    txt(ctx, t('Paus'), x + w / 2, y + 10, GOLD, { font: BIG, align: 'center' });
    btn(ctx, 'm:resume', x + 16, y + 26, w - 32, 24, t('Fortsätt'), { style: 'ok', font: BIG, icon: ICONS.arrow });
    btn(ctx, 'm:settings', x + 16, y + 56, w - 32, 20, t('Inställningar'), { style: 'paper', font: SMALL, icon: ICONS.gear });
    btn(ctx, 'm:home', x + 16, y + 82, w - 32, 20, t('Till start'), { style: 'paper', font: SMALL, icon: ICONS.back });
  }
  function drawNotis(ctx) {
    dim(ctx, 0.6);
    const x = 72, y = 46, w = 240, h = 120;
    card(ctx, x, y, w, h, { tape: true, tint: 0xf4e4c4 });
    ctx.drawImage(ICONS.bell, x + 12, y + 12);
    txt(ctx, t('Vill du få en påminnelse?'), x + 24, y + 12, ESPRESSO, { font: BIG });
    wrap(t('Vi säger till när dagens belöning väntar och när du har råd med nästa lokal. Högst två gånger om dagen, aldrig på natten.'), w - 24).forEach((l, i) => txt(ctx, l, x + 12, y + 30 + i * 8, INK));
    btn(ctx, 'm:notis:nej', x + 12, y + h - 30, 90, 20, t('Inte nu'), { style: 'paper', font: SMALL });
    btn(ctx, 'm:notis:ja', x + w - 122, y + h - 30, 110, 20, t('Ja, gärna'), { style: 'ok', font: BIG });
  }
  function drawReward(ctx) {
    dim(ctx, 0.65);
    const x = 92, y = 44, w = 200, h = 128, p = data.p;
    card(ctx, x, y, w, h, { tape: true, tint: 0xfff0d0 });
    txt(ctx, data.title || t('Belöning'), x + w / 2, y + 10, ESPRESSO, { font: BIG, align: 'center' });
    if (data.icon) ctx.drawImage(data.icon, x + w / 2 - (data.icon.width >> 1), y + 28);
    const lines = data.lines || [];
    if (p) {
      lines.push(t('+{0} i kassan', kr(p.kr)));
      if (p.bulle) lines.push(t('+{0} kanelbullar i montern', p.bulle));
      if (p.happy) lines.push(t('+{0} nöjda gäster', p.happy));
      if (p.streak > 1) lines.push(t('{0} dagar i rad: +{1} %', p.streak, Math.round(p.bonus * 100)));
      data.lines = lines; data.p = null; data.icon = drinkSprite({ base: 'kakao', milk: true, syrup: null, top: 'gradde' });
    }
    lines.forEach((l, i) => txt(ctx, l, x + w / 2, y + 52 + i * 10, INK, { align: 'center' }));
    for (const c of confetti) { ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 2); }
    btn(ctx, 'm:ok', x + w / 2 - 40, y + h - 26, 80, 18, t('Härligt!'), { style: 'ok', font: BIG });
  }
  return M;
}
export { stars };
