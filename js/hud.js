// Remsan överst (18 px): lokalens namn, dagen, nästa mål med mätare, kassan. Under den en smal
// randig markis. Progressionen syns alltid – i serveringen, i kvällsmenyn och i designern.
import { txt, meter, btn, ICONS, INK, GOLD, FELT, BIG, SMALL, fit, awning } from './ui.js';
import { stageOf, stageReady, hireMeters } from './state.js';
import { LATER_STAGES } from './data.js';
import { t, kr } from './i18n.js';
import { HUD_H } from './cafe-room.js';

// Nästa mål: { title, a: {icon, have, need, txt}, b: {...} }
export function nextGoal(s) {
  const st = stageReady(s);
  if (st) return {
    title: t('Nästa: {0}', t(st.stage.name)),
    a: { icon: 'smile', have: s.happyTotal, need: st.stage.needHappy, txt: `${s.happyTotal}/${st.stage.needHappy}` },
    b: { icon: 'coin', have: s.cash, need: st.stage.cost, txt: `${Math.max(0, Math.round(s.cash))}/${st.stage.cost}` },
  };
  const m = hireMeters(s);
  if (!m.full) return {
    title: t('Nästa: anställ en kassör'),
    a: { icon: 'coin', have: m.cash, need: m.needCash, txt: `${Math.max(0, Math.round(m.cash))}/${m.needCash}` },
    b: { icon: 'cup', have: m.avg, need: m.needAvg, txt: `${m.avg.toFixed(1)}/${m.needAvg}` },
  };
  return { title: t('Nästa: {0} (i en uppdatering)', t(LATER_STAGES[0].name)), a: null, b: null };
}
export function drawHud(ctx, s, { clock = null, right = 380 } = {}) {
  ctx.fillStyle = '#241a16'; ctx.fillRect(0, 0, 384, HUD_H);
  ctx.fillStyle = '#3a2a22'; ctx.fillRect(0, HUD_H - 3, 384, 1);
  awning(ctx, 0, HUD_H - 2, 384, 1);
  const st = stageOf(s);
  txt(ctx, t(st.name), 4, 2, GOLD, { font: BIG, shadow: '#5a3a10' });
  txt(ctx, t('Dag {0}', s.day) + (clock ? '  ' + clock : ''), 4, 10, FELT);
  const g = nextGoal(s), mx = 112;
  txt(ctx, fit(g.title, 170), mx, 2, '#f4dca0');
  let x = mx;
  for (const part of [g.a, g.b]) {
    if (!part) continue;
    const ic = ICONS[part.icon];
    ctx.drawImage(ic, x, 9);
    x += ic.width + 2;
    meter(ctx, x, 11, 30, 3, part.need ? part.have / part.need : 1);
    x += 33;
    txt(ctx, part.txt, x, 10, part.have >= part.need ? '#8ee0b0' : FELT);
    x += 50;
  }
  const w = txt(ctx, kr(s.cash), right, 4, s.cash < 0 ? '#ff6a6a' : '#fff4c0', { font: BIG, align: 'right', shadow: '#3a2a10' });
  ctx.drawImage(ICONS.coin, right - w - 8, 4);
}
// HUD-knapparna (butiken och inställningarna) uppe till höger – samma i kvällen och designern
export function hudButtons(ctx, G, { pause = false } = {}) {
  btn(ctx, 'hud:shop', 346, 2, 17, 14, '', { style: 'paper', icon: ICONS.bag });
  btn(ctx, pause ? 'hud:pause' : 'hud:gear', 366, 2, 16, 14, '', { style: pause ? 'main' : 'paper', icon: pause ? ICONS.pause : ICONS.gear });
}
export function hudClick(G, id) {
  if (id === 'hud:shop') { G.butik.show('hud'); return true; }
  if (id === 'hud:gear') { G.menus.show('settings'); return true; }
  if (id === 'hud:pause') { G.menus.show('pause'); return true; }
  return false;
}
export { SMALL, INK };
