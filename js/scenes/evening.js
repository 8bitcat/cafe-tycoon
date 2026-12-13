// KVÄLLSMENYN: filttavlan på kakelväggen under markisen. Flikar till vänster: dagens resultat, grossisten,
// menyn och lokalen (progressionen: Kaffeluckan → Hörnkaféet → Rosteriet → Kafékedjan). Under dem anställ-lappen
// med sina två mätare och den stora knappen «Nästa dag». Butiken och inställningarna uppe till höger.
import { personSprite } from '../core/people.js';
import { BIG, SMALL } from '../core/floor-pix.js';
import { ui, btn, txt, tw, fit, wrap, card, board, tiles, awning, meter, stars, groupIcon, ICONS, dim, toast, FELT, FELT_DIM, GOLD, INK, ESPRESSO, MINT } from '../ui.js';
import { drinkSpriteBig, ingIcon, pastrySprite } from '../cafe-art.js';
import { INGREDIENTS, ING, PASTRIES, GROUPS, STAGES, LATER_STAGES, HIRE_RULE, MENU_MAX, costOf, PACK, PASTRY_PACK } from '../data.js';
import { stageOf, nextStage, stageReady, upgradeStage, buy, packPrice, packSize, restockAll, menuIngredients, menuSlots, slotsAt, nextSlotPrice, buyMenuSlot, removeMenuDrink, applicants, hireMeters, hire, weekWage, hireUnlockStage, pastriesHere } from '../state.js';
import { ratingsOf } from '../taste.js';
import { drawHud, hudButtons, hudClick } from '../hud.js';
import { staffLook, nameOf } from './day.js';
import { owns } from '../kop.js';
import { play, music } from '../sound.js';
import { t, kr } from '../i18n.js';

const TABS = [['dagen', 'Dagen'], ['grossist', 'Grossisten'], ['meny', 'Menyn'], ['lokal', 'Lokalen']];
const X0 = 96, Y0 = 30;
const STAGE_LINE = [
  ...STAGES.map((s) => ({ name: s.name, n: s.n })),
  ...LATER_STAGES.map((s, i) => ({ name: s.name, n: STAGES.length + 1 + i, later: true, text: s.text })),
];

export function makeEvening(G, opts = {}) {
  const s = G.save;
  let tab = opts.tab || 'dagen';
  let overlay = null;
  let flash = null, flashT = 0, tm = 0;
  let menuPage = 0;
  const say = (m) => { flash = m; flashT = 2.2; };
  music('kvall');
  if (G.notisAsk) { G.notisAsk = false; setTimeout(() => { if (G.scene?.name === 'evening' && !G.menus.open) G.menus.show('notis'); }, 900); }

  function bust(ctx, look, x, y) {
    const spr = personSprite(look, 'down', 0);
    ctx.fillStyle = '#d8c8a8'; ctx.fillRect(x, y, 40, 48);
    for (let yy = 0; yy < 48; yy += 4) for (let xx = 0; xx < 40; xx += 4) if (((xx + yy) / 4) % 2 === 0) { ctx.fillStyle = '#cdbb98'; ctx.fillRect(x + xx, y + yy, 4, 4); }
    ctx.drawImage(spr, 2, 1, 20, 24, x, y, 40, 48);
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 42, 1); ctx.fillRect(x - 1, y + 48, 42, 1); ctx.fillRect(x - 1, y, 1, 48); ctx.fillRect(x + 40, y, 1, 48);
  }
  function blurb(a) {
    if (a.speed >= 4 && a.friendly >= 4) return 'Snabb och alltid glad.';
    if (a.speed >= 4) return 'Snabb som en cykelbud.';
    if (a.friendly >= 4) return 'Ler mot alla gäster.';
    if (a.speed <= 2 && a.friendly <= 2) return 'Ny i branschen.';
    return ['Har jobbat på bageri.', 'Pluggar på dagarna.', 'Älskar kanelbullar.', 'Vill bli barista.'][a.nameIx % 4];
  }
  function pips(ctx, x, y, n, col = ESPRESSO) {
    for (let i = 0; i < 5; i++) { ctx.fillStyle = INK; ctx.fillRect(x + i * 6, y, 5, 5); ctx.fillStyle = i < n ? col : '#d8c8a8'; ctx.fillRect(x + i * 6 + 1, y + 1, 3, 3); }
  }
  function meterRow(ctx, x, y, icon, label, have, need, num) {
    ctx.drawImage(icon, x, y - 1);
    txt(ctx, label, x + 10, y, FELT);
    meter(ctx, x + 84, y, 70, 5, need ? have / need : 1);
    txt(ctx, num, x + 160, y, have >= need ? '#8ee0b0' : FELT);
  }

  // ---------- flikarna ----------
  function drawDagen(ctx) {
    const r = s.last;
    if (!r) {
      txt(ctx, t('Välkommen till Kaffeluckan!'), X0 + 4, Y0 + 4, GOLD, { font: BIG });
      const lines = wrap(t('Du har hyrt en liten kaffelucka i ett trapphus, med en gammal espressomaskin där bara ena gruppen fungerar. Gör varje dryck själv, håll gästerna nöjda och spara till Hörnkaféet.'), 270);
      lines.forEach((l, i) => txt(ctx, l, X0 + 4, Y0 + 18 + i * 8, FELT));
      txt(ctx, t('Tryck på Nästa dag för att öppna!'), X0 + 4, Y0 + 24 + lines.length * 8, '#8ee0b0');
    } else {
      txt(ctx, t('Dag {0} - resultat', r.day), X0 + 4, Y0 + 4, GOLD, { font: BIG });
      const L = [[t('Gäster'), r.guests], [t('Nöjda gäster'), r.happy], [t('Gick'), r.left], [t('Fel dryck'), r.wrong]];
      L.forEach(([a, b], i) => { txt(ctx, a, X0 + 4, Y0 + 20 + i * 10, FELT); txt(ctx, String(b), X0 + 100, Y0 + 20 + i * 10, FELT, { align: 'right' }); });
      if (r.stars) { txt(ctx, t('Dagens betyg'), X0 + 4, Y0 + 64, GOLD); stars(ctx, X0 + 4, Y0 + 73, r.stars); }
      const R = [[t('Intäkt'), r.revenue], [t('Dricks'), r.tips], [t('Råvaror'), -r.used], [t('Hyra'), -r.rent], [t('Löner'), -r.wages]];
      R.forEach(([a, b], i) => { txt(ctx, a, X0 + 140, Y0 + 20 + i * 10, FELT); txt(ctx, (b > 0 ? '+' : '') + kr(b), X0 + 274, Y0 + 20 + i * 10, b < 0 ? '#ffb0a0' : '#b8f0d0', { align: 'right' }); });
      ctx.fillStyle = FELT; ctx.fillRect(X0 + 140, Y0 + 71, 134, 1);
      txt(ctx, t('Vinst'), X0 + 140, Y0 + 75, GOLD, { font: BIG });
      txt(ctx, (r.profit > 0 ? '+' : '') + kr(r.profit), X0 + 274, Y0 + 75, r.profit >= 0 ? '#8ee0b0' : '#ff6a6a', { font: BIG, align: 'right' });
    }
    const low = [...menuIngredients(s), ...pastriesHere(s).map((p) => p.id)].filter((id) => s.stock[id] < 6);
    const yb = Y0 + 94;
    if (low.length) {
      txt(ctx, t('Snart slut:'), X0 + 4, yb, '#ffb0a0');
      let x = X0 + 4 + tw(t('Snart slut:')) + 4;
      for (const id of low.slice(0, 6)) { ctx.drawImage(ingIcon(id), x, yb - 2); x += 14; txt(ctx, String(s.stock[id]), x, yb, s.stock[id] ? GOLD : '#ff6a6a'); x += 12; }
      btn(ctx, 'tab:grossist', X0 + 196, yb - 5, 80, 15, t('Till grossisten'), { style: 'felt', font: SMALL });
    } else txt(ctx, t('Lagret räcker till menyn.'), X0 + 4, yb, '#b8f0d0');
    goalBlock(ctx, X0 + 4, yb + 16);
  }
  function goalBlock(ctx, x, y) {
    const rd = stageReady(s);
    if (rd) {
      txt(ctx, t('Nästa lokal: {0}', t(rd.stage.name)), x, y, GOLD);
      meterRow(ctx, x, y + 10, ICONS.smile, t('Nöjda gäster'), s.happyTotal, rd.stage.needHappy, `${s.happyTotal}/${rd.stage.needHappy}`);
      meterRow(ctx, x, y + 22, ICONS.coin, t('Kassa'), s.cash, rd.stage.cost, `${Math.max(0, Math.round(s.cash))}/${rd.stage.cost}`);
      if (rd.cashOk && rd.happyOk) btn(ctx, 'tab:lokal', x + 196, y + 8, 76, 24, t('Flytta!'), { style: 'ok', font: BIG });
    } else {
      txt(ctx, t('Lokalen: {0}', t(stageOf(s).name)), x, y, GOLD);
      txt(ctx, t('Nästa lokal, {0}, kommer i en uppdatering.', t(LATER_STAGES[0].name)), x, y + 10, FELT_DIM);
    }
  }

  function drawGrossist(ctx) {
    txt(ctx, t('Grossisten och bageriet'), X0 + 4, Y0 + 4, GOLD, { font: BIG });
    const used = menuIngredients(s);
    const items = [...INGREDIENTS, ...PASTRIES];
    items.forEach((ing, i) => {
      const col = i < 7 ? 0 : 1, row = i % 7, x = X0 + 2 + col * 140, y = Y0 + 17 + row * 21;
      const pastry = !ING[ing.id];
      const locked = ing.stage > s.stage, needKop = ing.kop && !owns(ing.kop);
      const on = used.has(ing.id) || (pastry && !locked);
      ctx.drawImage(ingIcon(ing.id), x, y + 1);
      txt(ctx, fit(t(ing.name), 72), x + 15, y + 1, locked ? FELT_DIM : on ? '#fff4c0' : FELT_DIM);
      const n = s.stock[ing.id] || 0;
      if (locked) { ctx.drawImage(ICONS.lock, x + 15, y + 8); txt(ctx, fit(t(STAGES[ing.stage - 1].name), 60), x + 24, y + 9, FELT_DIM); }
      else txt(ctx, t('I lager {0}', n), x + 15, y + 9, n <= 0 && on ? '#ff6a6a' : on && n < 6 ? GOLD : FELT_DIM);
      if (needKop) { btn(ctx, 'kop:' + ing.kop, x + 88, y, 46, 16, t('Butiken'), { style: 'paper', font: SMALL, icon: ICONS.lock, data: ing.kop }); return; }
      if (locked) return;
      const pr = packPrice(ing.id);
      btn(ctx, 'buy:' + ing.id, x + 88, y, 46, 16, '+' + packSize(ing.id) + ' ' + kr(pr), { style: 'paper', font: SMALL, disabled: s.cash < pr, data: ing.id });
    });
    let est = 0;
    for (const id of used) est += Math.max(0, Math.ceil((20 - s.stock[id]) / PACK)) * packPrice(id);
    for (const p of pastriesHere(s)) est += Math.max(0, Math.ceil((6 - s.stock[p.id]) / PASTRY_PACK)) * packPrice(p.id);
    btn(ctx, 'restock', X0 + 4, Y0 + 166, 176, 17, est ? t('Fyll på allt menyn behöver ({0})', kr(est)) : t('Allt är påfyllt'), { style: 'ok', font: SMALL, disabled: !est || s.cash < 10 });
    txt(ctx, t('{0} portioner per påse, {1} bakverk per låda', PACK, PASTRY_PACK), X0 + 186, Y0 + 171, FELT_DIM);
  }

  function drawMeny(ctx) {
    const n = menuSlots(s), slotP = nextSlotPrice(s);
    // 6 kort per sida; efter sista platsen en ruta för att köpa nästa (så länge menyn har färre än MENU_MAX)
    const cells = n + (slotP != null ? 1 : 0), pages = Math.ceil(cells / 6);
    menuPage = Math.max(0, Math.min(menuPage, pages - 1));
    txt(ctx, t('Menyn'), X0 + 4, Y0 + 4, GOLD, { font: BIG });
    txt(ctx, t('{0} av {1} platser', s.menu.length, n), X0 + 44, Y0 + 6, FELT_DIM);
    if (pages > 1) {
      btn(ctx, 'mpage:-1', X0 + 222, Y0 + 2, 16, 12, '', { style: 'dark', icon: ICONS.back, disabled: menuPage === 0 });
      txt(ctx, `${menuPage + 1}/${pages}`, X0 + 249, Y0 + 5, FELT, { align: 'center' });
      btn(ctx, 'mpage:1', X0 + 260, Y0 + 2, 16, 12, '', { style: 'dark', icon: ICONS.arrow, disabled: menuPage === pages - 1 });
    } else txt(ctx, t('Tryck på en dryck för att ändra den'), X0 + 276, Y0 + 6, FELT_DIM, { align: 'right' });
    for (let i = menuPage * 6; i < Math.min(cells, menuPage * 6 + 6); i++) {
      const col = i % 3, row = ((i % 6) / 3) | 0, x = X0 + 4 + col * 92, y = Y0 + 17 + row * 72;
      if (i >= n) {
        btn(ctx, 'slot', x, y, 86, 66, t('+ Ny menyplats'), { style: 'felt', font: SMALL, icon: ICONS.coin, sub: kr(slotP), disabled: s.cash < slotP });
        continue;
      }
      const p = s.menu[i];
      if (!p) { btn(ctx, 'new:' + i, x, y, 86, 66, t('+ Ny dryck'), { style: 'felt', font: SMALL, data: i }); continue; }
      ui.add('edit:' + i, x, y, 86, 66, i);
      const d = ui.pressed === 'edit:' + i ? 1 : 0;
      card(ctx, x + d, y + d, 86, 66, { tape: true, line: false });
      const cx = x + d, cy = y + d;
      txt(ctx, String(i + 1), cx + 4, cy + 4, ESPRESSO, { font: BIG });
      const sp = drinkSpriteBig(p, 2);
      ctx.drawImage(sp, cx + 43 - (sp.width >> 1), cy + 21 - sp.height);
      txt(ctx, fit(p.name, 80), cx + 43, cy + 23, INK, { align: 'center' });
      txt(ctx, kr(p.price), cx + 30, cy + 31, ESPRESSO, { font: BIG, align: 'center' });
      txt(ctx, t('({0})', kr(costOf(p))), cx + 62, cy + 32, '#7a6a50', { align: 'center' });
      const R = ratingsOf(p, p.price);
      GROUPS.forEach((g, gi) => {
        const gx = cx + 4 + (gi & 1) * 41, gy = cy + 43 + (gi >> 1) * 9;
        ctx.drawImage(groupIcon(g.id), gx, gy);
        for (let k = 0; k < 5; k++) { ctx.fillStyle = k < R[g.id] ? '#e8a020' : '#cdbb98'; ctx.fillRect(gx + 10 + k * 5, gy + 2, 4, 4); }
      });
      if (s.menu.length > 1) btn(ctx, 'del:' + i, cx + 74, cy + 2, 10, 10, '', { style: 'paper', icon: ICONS.cross, data: i });
    }
    const full = s.menu.length >= n;
    btn(ctx, 'newdrink', X0 + 4, Y0 + 163, 110, 20, t('Ny dryck'), { style: 'main', font: BIG, icon: ICONS.cup, disabled: full });
    if (full && slotP != null) wrap(t('Köp en ny plats för {0} i rutan ovan', kr(slotP)), 150).forEach((l, i) => txt(ctx, l, X0 + 122, Y0 + 165 + i * 8, FELT_DIM));
    else if (full && !owns('menu') && n + 2 <= MENU_MAX) btn(ctx, 'kop:menu', X0 + 120, Y0 + 163, 156, 20, t('+2 menyplatser i butiken'), { style: 'paper', font: SMALL, icon: ICONS.bag, data: 'menu' });
    else if (full) wrap(t('Menyn är full - tryck på en dryck för att byta ut den'), 150).forEach((l, i) => txt(ctx, l, X0 + 122, Y0 + 165 + i * 8, FELT_DIM));
  }

  function drawLokal(ctx) {
    txt(ctx, t('Lokalen'), X0 + 4, Y0 + 4, GOLD, { font: BIG });
    // vägen framåt: fyra lokaler med pilar emellan
    STAGE_LINE.forEach((st, i) => {
      const x = X0 + 4 + i * 70, y = Y0 + 17, w = 62, h = 30;
      const cur = st.n === s.stage, done = st.n < s.stage, lock = st.n > s.stage;
      card(ctx, x, y, w, h, { tape: cur, line: false, tint: cur ? 0xfff0c0 : done ? 0xc8d8c0 : st.later ? 0xb8ac98 : 0xe8d4b0 });
      txt(ctx, String(st.n), x + 4, y + 3, ESPRESSO, { font: BIG });
      wrap(t(st.name), w - 16).slice(0, 2).forEach((l, j) => txt(ctx, l, x + 14, y + 4 + j * 7, INK));
      if (done) ctx.drawImage(ICONS.check, x + w - 9, y + h - 8);
      if (lock) ctx.drawImage(ICONS.lock, x + w - 9, y + h - 10);
      if (cur) txt(ctx, t('Du är här'), x + 4, y + h - 9, MINT);
      if (i < STAGE_LINE.length - 1) { ctx.fillStyle = FELT; ctx.fillRect(x + w + 1, y + 14, 5, 1); ctx.fillRect(x + w + 4, y + 13, 1, 3); }
    });
    const cur = stageOf(s), nx = nextStage(s);
    const info = (st, x, y, w, head) => {
      card(ctx, x, y, w, 64, { tape: false, line: false });
      txt(ctx, head, x + 5, y + 3, ESPRESSO);
      txt(ctx, fit(t(st.name), w - 8), x + 5, y + 11, INK, { font: BIG });
      [[t('Platser vid disken'), st.spots], [t('Espressogrupper'), st.groups], [t('Menyplatser'), slotsAt(s, st)], [t('Hyra per dag'), kr(st.rent)]]
        .forEach(([a, b], i) => { txt(ctx, a, x + 5, y + 23 + i * 9, '#4a3a28'); txt(ctx, String(b), x + w - 5, y + 23 + i * 9, INK, { align: 'right' }); });
    };
    info(cur, X0 + 4, Y0 + 54, 132, t('Nu'));
    if (nx) {
      info(nx, X0 + 144, Y0 + 54, 132, t('Nästa'));
      const rd = stageReady(s);
      meterRow(ctx, X0 + 4, Y0 + 126, ICONS.smile, t('Nöjda gäster'), s.happyTotal, nx.needHappy, `${s.happyTotal}/${nx.needHappy}`);
      meterRow(ctx, X0 + 4, Y0 + 138, ICONS.coin, t('Kassa'), s.cash, nx.cost, `${Math.max(0, Math.round(s.cash))}/${nx.cost}`);
      wrap(t('Stora fönster, växter, tre platser vid disken, två espressogrupper och en kassör.'), 170).forEach((l, i) => txt(ctx, l, X0 + 4, Y0 + 152 + i * 8, FELT_DIM));
      btn(ctx, 'upgrade', X0 + 180, Y0 + 152, 96, 26, t('Flytta ({0})', kr(nx.cost)), { style: 'ok', font: SMALL, disabled: !(rd.cashOk && rd.happyOk) });
    } else {
      const L = LATER_STAGES[0];
      card(ctx, X0 + 144, Y0 + 54, 132, 64, { tape: false, line: false, tint: 0xc8bca8 });
      ctx.drawImage(ICONS.lock, X0 + 150, Y0 + 60);
      txt(ctx, t(L.name), X0 + 160, Y0 + 61, INK, { font: BIG });
      wrap(t(L.text), 120).forEach((l, i) => txt(ctx, l, X0 + 150, Y0 + 76 + i * 8, '#4a3a28'));
      wrap(t('Du har nått sista lokalen i den här versionen. Sätt fem stjärnor på menyn och samla till Rosteriet!'), 270).forEach((l, i) => txt(ctx, l, X0 + 4, Y0 + 128 + i * 8, FELT));
    }
  }

  // ---------- anställ ----------
  function drawHireCard(ctx, x, y) {
    const m = hireMeters(s);
    ui.add('hire', x, y, 78, 56);
    const d = ui.pressed === 'hire' ? 1 : 0;
    card(ctx, x + d, y + d, 78, 56, { tape: true, line: false, tint: m.open && !m.full ? 0xfff0c0 : 0xe8d4b0 });
    txt(ctx, m.full ? t('Personal') : t('Anställ'), x + 6 + d, y + 5 + d, m.open || m.full ? '#1f6a54' : ESPRESSO, { font: BIG });
    if (!m.open && !m.full) ctx.drawImage(ICONS.lock, x + 68 + d, y + 4 + d);
    if (m.locked) {
      const un = hireUnlockStage(s);
      txt(ctx, t('Här gör du'), x + 6 + d, y + 18 + d, '#4a3a28');
      txt(ctx, t('allt själv.'), x + 6 + d, y + 26 + d, '#4a3a28');
      ctx.fillStyle = ESPRESSO; ctx.fillRect(x + 4 + d, y + 35 + d, 70, 1);
      txt(ctx, t('Låses upp i'), x + 6 + d, y + 38 + d, ESPRESSO);
      txt(ctx, fit(t(un ? un.name : 'Hörnkaféet'), 68), x + 6 + d, y + 46 + d, ESPRESSO);
      return;
    }
    if (m.full) {
      const e = s.staff[0];
      txt(ctx, fit(nameOf(e.nameIx), 64), x + 6 + d, y + 18 + d, INK);
      txt(ctx, t('Kassör'), x + 6 + d, y + 27 + d, '#6a5a40');
      txt(ctx, t('Lön {0}/dag', kr(e.wage)), x + 6 + d, y + 37 + d, '#6a5a40');
      return;
    }
    ctx.drawImage(ICONS.coin, x + 5 + d, y + 18 + d);
    meter(ctx, x + 14 + d, y + 19 + d, 58, 4, m.cash / m.needCash);
    txt(ctx, `${Math.max(0, Math.round(m.cash))}/${m.needCash}`, x + 14 + d, y + 26 + d, m.cashOk ? '#1f6a54' : '#6a5a40');
    ctx.drawImage(ICONS.cup, x + 4 + d, y + 35 + d);
    meter(ctx, x + 14 + d, y + 36 + d, 58, 4, m.avg / m.needAvg);
    txt(ctx, `${m.avg.toFixed(1)}/${m.needAvg} ${t('per dag')}`, x + 14 + d, y + 43 + d, m.avgOk ? '#1f6a54' : '#6a5a40');
  }
  function drawHirePanel(ctx) {
    dim(ctx, 0.6);
    const x = 26, y = 22, w = 332, h = 188;
    ctx.drawImage(board(w, h), x, y);
    const m = hireMeters(s);
    txt(ctx, m.full ? t('Personalen') : m.locked ? t('Anställa?') : t('Anställ en kassör'), x + 10, y + 9, GOLD, { font: BIG });
    btn(ctx, 'closehire', x + w - 22, y + 6, 14, 13, '', { style: 'paper', icon: ICONS.cross });
    if (m.full) {
      const e = s.staff[0];
      card(ctx, x + 10, y + 26, 150, 100, { tape: true, line: false });
      bust(ctx, staffLook(e.lookSeed), x + 16, y + 34);
      txt(ctx, nameOf(e.nameIx), x + 62, y + 34, INK, { font: BIG });
      txt(ctx, t('Kassör'), x + 62, y + 45, '#6a5a40');
      txt(ctx, t('Snabbhet'), x + 62, y + 56, INK); pips(ctx, x + 62, y + 63, e.speed);
      txt(ctx, t('Vänlighet'), x + 62, y + 72, INK); pips(ctx, x + 62, y + 79, e.friendly, MINT);
      txt(ctx, t('Lön {0}/dag', kr(e.wage)), x + 16, y + 88, INK);
      wrap(t('Kassören hämtar bakverken ur montern, serverar dem och tar betalt. Du gör drycker. Fler roller kommer i en uppdatering.'), 150).forEach((l, i) => txt(ctx, l, x + 170, y + 30 + i * 8, FELT));
      return;
    }
    if (m.locked) {
      const un = hireUnlockStage(s);
      const L = wrap(t('I Kaffeluckan gör du allt själv: maler, brygger, ångar, tar betalt och hämtar bullar. Med en ny lokal kommer hjälpen.'), w - 24);
      L.forEach((l, i) => txt(ctx, l, x + 10, y + 26 + i * 8, FELT));
      const yy = y + 34 + L.length * 8;
      card(ctx, x + 10, yy, w - 20, 48, { tape: true, line: false, tint: 0xf4e4c4 });
      ctx.drawImage(ICONS.lock, x + 18, yy + 9);
      txt(ctx, t('Låses upp i {0}', t(un ? un.name : 'Hörnkaféet')), x + 30, yy + 10, ESPRESSO, { font: BIG });
      wrap(t('Där kan du anställa en kassör när kassan räcker till {0} veckolöner och du har i snitt {1} gäster om dagen ({2} dagar).', HIRE_RULE.weeks, HIRE_RULE.guestsAvg, HIRE_RULE.days), w - 44)
        .forEach((l, i) => txt(ctx, l, x + 18, yy + 24 + i * 8, '#4a3a28'));
      const rd = stageReady(s);
      if (rd) {
        const ym2 = yy + 60;
        txt(ctx, t('Nästa lokal: {0}', t(rd.stage.name)), x + 10, ym2, GOLD);
        meterRow(ctx, x + 10, ym2 + 11, ICONS.smile, t('Nöjda gäster'), s.happyTotal, rd.stage.needHappy, `${s.happyTotal}/${rd.stage.needHappy}`);
        meterRow(ctx, x + 10, ym2 + 23, ICONS.coin, t('Kassa'), s.cash, rd.stage.cost, `${Math.max(0, Math.round(s.cash))}/${rd.stage.cost}`);
      }
      return;
    }
    const intro = wrap(t('Man börjar alltid själv. När kassan och gästerna räcker kan du anställa en kassör som tar betalt och sköter montern medan du gör drycker.'), w - 24);
    intro.forEach((l, i) => txt(ctx, l, x + 10, y + 24 + i * 8, FELT));
    const ym = y + 26 + intro.length * 8;
    meterRow(ctx, x + 10, ym, ICONS.coin, t('Kassa'), m.cash, m.needCash, `${Math.max(0, Math.round(m.cash))}/${m.needCash}`);
    txt(ctx, t('= {0} veckolöner', HIRE_RULE.weeks), x + 214, ym, FELT_DIM);
    meterRow(ctx, x + 10, ym + 12, ICONS.cup, t('Gäster/dag'), m.avg, m.needAvg, `${m.avg.toFixed(1)}/${m.needAvg}`);
    txt(ctx, t('snitt {0} dagar', HIRE_RULE.days), x + 214, ym + 12, FELT_DIM);
    const apps = applicants(s), yc = ym + 26;
    apps.forEach((a, i) => {
      const cx = x + 10 + i * 106, cw = 100, chh = y + h - yc - 8;
      card(ctx, cx, yc, cw, chh, { tape: true, line: false, tint: m.open ? 0xf4e4c4 : 0xc8bca8 });
      bust(ctx, staffLook(a.lookSeed), cx + 5, yc + 6);
      txt(ctx, fit(nameOf(a.nameIx), 50), cx + 49, yc + 7, INK, { font: BIG });
      txt(ctx, t('Snabbhet'), cx + 49, yc + 18, '#4a3a28'); pips(ctx, cx + 49, yc + 25, a.speed);
      txt(ctx, t('Vänlighet'), cx + 49, yc + 33, '#4a3a28'); pips(ctx, cx + 49, yc + 40, a.friendly, MINT);
      txt(ctx, t('Lön {0}/dag', kr(a.wage)), cx + 5, yc + 57, INK);
      txt(ctx, fit(t(blurb(a)), cw - 10), cx + 5, yc + 67, '#6a5a40');
      const need = HIRE_RULE.weeks * weekWage(a.wage);
      txt(ctx, fit(t('Kräver {0} i kassan', kr(need)), cw - 10), cx + 5, yc + 76, s.cash >= need ? '#1f6a54' : '#9a3a2a');
      btn(ctx, 'hireapp:' + i, cx + 5, yc + chh - 18, cw - 10, 14, m.open ? t('Anställ') : t('Låst'), { style: 'ok', font: SMALL, disabled: !(m.open && s.cash >= need), data: a });
    });
    if (!m.open) {
      ctx.fillStyle = 'rgba(16,10,8,.35)'; ctx.fillRect(x + 8, yc - 2, w - 16, y + h - yc - 4);
      const s2 = t('Fyll båda mätarna för att låsa upp'), ww = tw(s2) + 12;
      ctx.fillStyle = INK; ctx.fillRect(x + (w >> 1) - (ww >> 1), yc + 36, ww, 12);
      ctx.drawImage(ICONS.lock, x + (w >> 1) - (ww >> 1) - 10, yc + 35);
      txt(ctx, s2, x + (w >> 1), yc + 39, GOLD, { align: 'center' });
    }
  }
  function drawUpgradeOverlay(ctx) {
    dim(ctx, 0.65);
    const x = 56, y = 36, w = 272, h = 148;
    card(ctx, x, y, w, h, { tape: true, tint: 0xfff0d0 });
    txt(ctx, t('Grattis!'), x + w / 2, y + 12, ESPRESSO, { font: BIG, align: 'center' });
    txt(ctx, t(overlay.name), x + w / 2, y + 26, INK, { font: BIG, align: 'center' });
    const L = overlay.kind === 'upgrade'
      ? [t('Stora fönster och växter - gästerna väntar längre.'), t('Tre platser vid disken i stället för två.'), t('Två espressogrupper: brygg två koppar samtidigt.'), t('Sirap, grädde, kladdkaka och prinsesstårta.'), t('Fem platser på menyn och en kassör att anställa.')]
      : [t('{0} börjar i morgon.', overlay.name), t('Kassören sköter montern och tar betalt.')];
    L.forEach((l, i) => txt(ctx, l, x + 16, y + 44 + i * 11, '#3a2a1c'));
    for (let i = 0; i < 18; i++) {
      const a = tm * 2 + i, cx = x + 10 + ((i * 53) % (w - 20)), cy = y + 6 + ((i * 29 + tm * 30) % (h - 12));
      ctx.fillStyle = ['#3fa88a', '#ffd66b', '#e0506a', '#6b3e26'][i % 4]; ctx.fillRect(Math.round(cx + Math.sin(a) * 3), Math.round(cy), 2, 2);
    }
    btn(ctx, 'closeov', x + w / 2 - 40, y + h - 26, 80, 20, t('Härligt!'), { style: 'ok', font: BIG });
  }

  return {
    name: 'evening',
    update(dt) { tm += dt; if (flashT > 0) flashT -= dt; },
    draw(ctx) {
      ctx.drawImage(tiles(384, 216, 0.92), 0, 0);
      awning(ctx, 0, 18, 384, 6);
      ctx.drawImage(board(380, 188), 2, 26);
      TABS.forEach(([id, label], i) => btn(ctx, 'tab:' + id, 10, 34 + i * 20, 78, 17, t(label), { style: 'dark', font: SMALL, sel: tab === id && !overlay }));
      drawHireCard(ctx, 10, 118);
      btn(ctx, 'next', 10, 182, 78, 26, t('Nästa dag'), { style: 'main', font: SMALL, icon: ICONS.arrow });
      ctx.fillStyle = 'rgba(244,240,230,.25)'; for (let y = 32; y < 208; y += 2) ctx.fillRect(92, y, 1, 1);
      if (tab === 'dagen') drawDagen(ctx);
      else if (tab === 'grossist') drawGrossist(ctx);
      else if (tab === 'meny') drawMeny(ctx);
      else if (tab === 'lokal') drawLokal(ctx);
      if (flash && flashT > 0) toast(ctx, flash, 236, 196);
      if (overlay?.kind === 'hire') drawHirePanel(ctx);
      else if (overlay) drawUpgradeOverlay(ctx);
      drawHud(ctx, s, { right: 340 });
      hudButtons(ctx, G);
    },
    click(r) {
      const id = r.id;
      if (hudClick(G, id)) return;
      if (overlay) {
        if (id === 'closehire' || id === 'closeov') { overlay = null; play('click'); }
        else if (id.startsWith('hireapp:')) {
          if (hire(s, r.data)) {
            G.persist(); play('fanfare'); overlay = { kind: 'hired', name: nameOf(r.data.nameIx) };
            if (s.staff.length === 1) { G.st8?.('anstalld_1'); G.happy?.('anstalld'); }
          }
        } else if (id === '__disabled') play('fel');
        return;
      }
      if (id.startsWith('tab:')) { tab = id.slice(4); menuPage = 0; play('tab'); }
      else if (id.startsWith('mpage:')) { menuPage += Number(id.slice(6)); play('tap'); }
      else if (id === 'slot') {
        const p = nextSlotPrice(s);
        if (buyMenuSlot(s)) { G.persist(); play('buy'); say(t('Ny menyplats! {0} platser', menuSlots(s))); G.st8?.('menyplats_' + menuSlots(s)); }
        else if (p != null) { play('fel'); say(t('Du behöver {0} i kassan', kr(p))); }
      }
      else if (id === 'next') { play('click'); G.goto('day'); }
      else if (id === 'hire') { overlay = { kind: 'hire' }; play('open'); }
      else if (id.startsWith('buy:')) { if (buy(s, r.data)) { play('buy'); G.persist(); } else play('fel'); }
      else if (id.startsWith('kop:')) G.butik.show('las', r.data);
      else if (id === 'restock') { const sp = restockAll(s); if (sp) { play('buy'); say(t('Köpt för {0}', kr(sp))); G.persist(); } }
      else if (id.startsWith('edit:')) { play('click'); G.goto('designer', { slot: r.data }); }
      else if (id.startsWith('new:') || id === 'newdrink') { play('click'); G.goto('designer', { slot: s.menu.length }); }
      else if (id.startsWith('del:')) { removeMenuDrink(s, r.data); G.persist(); play('tap'); }
      else if (id === 'upgrade') {
        const nx = nextStage(s);
        if (upgradeStage(s)) { G.persist(); play('fanfare'); overlay = { kind: 'upgrade', name: nx.name }; G.st8?.('lokal_' + s.stage); G.happy?.('lokal'); }
      } else if (id === '__disabled') {
        play('fel');
        const p = nextSlotPrice(s);
        if (r.data?.id === 'slot' && p != null) say(t('Du behöver {0} i kassan', kr(p)));
        else if (r.data?.id === 'newdrink' && p != null) { menuPage = Math.floor(menuSlots(s) / 6); say(t('Köp en ny plats för {0} i rutan ovan', kr(p))); }
        else if (r.data?.id === 'newdrink' && !owns('menu')) G.butik.show('las', 'menu');
      }
    },
    key(code) { if (code === 'Enter' && !overlay) G.goto('day'); if (code === 'Escape' && overlay) overlay = null; },
    _debug: { setTab(v) { tab = v; }, openHire() { overlay = { kind: 'hire' }; }, close() { overlay = null; }, tab: () => tab, overlay: () => overlay },
  };
}
export { STAGES, ING, pastrySprite };
