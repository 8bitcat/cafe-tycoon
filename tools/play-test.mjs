// Speltest: en skicklig ensam barista spelar hela dagar i Cafe Tycoon med riktiga klick (musen på stationerna och
// gästerna), i realtid. Den gör alltid nästa steg för gästen som väntat längst (samma steg som nybörjarpilen visar:
// mala → brygga → ånga → sirap → topping → servera, och bakverket ur montern). Mellan dagarna fyller den på lagret.
//   node tools/play-test.mjs [--lokal 1|2] [--dagar N] [--fart 1] [--kassor]
// Skriver gäster, nöjda, gick, fel och vinst per dag. Används för att sätta HIRE_RULE.guestsAvg (data.js).
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';

const arg = (k, d) => (process.argv.includes('--' + k) ? process.argv[process.argv.indexOf('--' + k) + 1] : d);
const STAGE = +arg('lokal', 1), DAYS = +arg('dagar', 3), SPEED = +arg('fart', 1), CLERK = process.argv.includes('--kassor');
const PORT = 8976 + STAGE + (CLERK ? 2 : 0);
const log = (...a) => console.log(`[lokal ${STAGE}${CLERK ? '+kassör' : ''}]`, ...a);

const srv = await startServer(PORT);
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: 1152, height: 648 } });
page.on('pageerror', (e) => log('SIDFEL', e.message));
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://127.0.0.1:${PORT}/index.html?lang=sv`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
await page.evaluate(([st, clerk]) => {
  const G = window.__pp.G;
  G.ensureSave();
  const s = G.save;
  s.stage = st; s.day = 3; s.cash = 4000;
  if (st >= 2) {
    s.menu = [
      { id: 'a', name: 'Espresso', base: 'bonor', milk: false, syrup: null, top: null, price: 25 },
      { id: 'b', name: 'Cappuccino', base: 'bonor', milk: true, syrup: null, top: null, price: 32 },
      { id: 'c', name: 'Varm choklad', base: 'kakao', milk: true, syrup: null, top: 'gradde', price: 36 },
      { id: 'd', name: 'Vaniljlatte', base: 'bonor', milk: true, syrup: 'vanilj', top: 'konst', price: 40 },
      { id: 'e', name: 'Chai latte', base: 'te', milk: true, syrup: null, top: 'kanel', price: 30 },
    ];
  }
  if (clerk) s.staff = [{ id: 'x', role: 'kassor', nameIx: 3, lookSeed: 7, speed: 3, friendly: 3, wage: 110, hiredDay: 1 }];
  G.persist();
}, [STAGE, CLERK]);
await page.evaluate((v) => { window.__pp.speed = v; }, SPEED);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function click(x, y) {
  const [cx, cy] = await page.evaluate(([a, b]) => window.__pp.toClient(a, b), [x, y]);
  await page.mouse.click(cx, cy);
}
const rows = [];
for (let day = 0; day < DAYS; day++) {
  await page.evaluate(async () => {
    const m = await import('/js/state.js');
    m.restockAll(window.__pp.G.save, 30);
    window.__pp.G.persist();
    window.__pp.G.goto('day');
  });
  await wait(300);
  let clicks = 0;
  for (;;) {
    const st = await page.evaluate(() => {
      const sc = window.__pp.scene;
      if (sc.name !== 'day') return { done: true };
      const d = sc._debug;
      return { idle: d.idle(), next: d.nextStep(), t: d.time() };
    });
    if (st.done) break;
    if (st.idle && st.next) { await click(st.next.x, st.next.y); clicks++; await wait(60 / SPEED); }
    else await wait(50);
  }
  const row = await page.evaluate(() => window.__pp.G.save.last);
  rows.push(row);
  log(`dag ${day + 1}: gäster ${row.guests}, nöjda ${row.happy}, gick ${row.left}, fel ${row.wrong}, kvar vid stängning ${row.closed}, intäkt ${row.revenue}+${row.tips}, råvaror ${row.used}, vinst ${row.profit}, ${row.stars}★ (${clicks} klick)`);
}
const avg = rows.reduce((a, r) => a + r.guests, 0) / rows.length;
log(`SNITT gäster/dag: ${avg.toFixed(1)} · vinst/dag ${(rows.reduce((a, r) => a + r.profit, 0) / rows.length).toFixed(0)}`);
await br.close(); srv.close();
