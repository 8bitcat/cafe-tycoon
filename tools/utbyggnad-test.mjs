// Prov för utbyggnaden 13 dec: utrustning, bakugnen, grillen, isen, montern och personaltrappan.
// Riktiga klick där det går; skärmbilder i shots/utb-*.png. node tools/utbyggnad-test.mjs [--en]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
const PORT = 8979, en = process.argv.includes('--en'), L = en ? '-en' : '';
fs.mkdirSync('shots', { recursive: true });
const srv = await startServer(PORT);
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: 1152, height: 648 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errs.push(m.text()); });
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://127.0.0.1:${PORT}/index.html${en ? '?lang=en' : ''}`);
await page.evaluate(() => localStorage.clear());
await page.reload();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
const ev = (f, a) => page.evaluate(f, a);
const klick = async (x, y) => { await page.mouse.click(x * 3 + 1, y * 3 + 1); await wait(120); };
const shot = async (n) => { await wait(200); await page.screenshot({ path: `shots/utb-${n}${L}.png` }); };
let fel = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fel++; };
const S = () => ev(() => { const s = window.__pp.G.save; return { cash: s.cash, equip: { ...s.equip }, monter: [...s.monter], stock: { ...s.stock }, staff: s.staff.map((e) => e.role), stage: s.stage }; });

// ---- nytt spel: inget extra syns ----
await ev(() => window.__pp.G.startGame()); await wait(1500);
await shot('1-luckan-tom');
let s = await S();
ok(Object.keys(s.equip).length === 0, 'nytt spel har ingen extra utrustning');
// ---- kvällen: utrustningsfliken, köp bakugn och grill med riktiga klick ----
await ev(() => { const G = window.__pp.G; G.save.cash = 5000; G.save.phase = 'evening'; G.goto('evening', { tab: 'utrustning' }); }); await wait(300);
await shot('2-utrustning');
// korten: 4 per rad, 69 brett, start X0+4=100, Y0+17=47, 70 högt; köpknappen längst ned
const eqBtn = (i) => [100 + (i % 4) * 69 + 32, 47 + ((i / 4) | 0) * 74 + 62];
await klick(...eqBtn(3));   // bakugn
await klick(...eqBtn(4));   // grill
await klick(...eqBtn(0));   // vattenkokare
s = await S();
ok(s.equip.bakugn && s.equip.grill && s.equip.vattenkokare && s.cash === 5000 - 1500 - 1200 - 400, `köpt bakugn, grill och vattenkokare (kassa ${s.cash})`);
await shot('3-utrustning-kopt');
// ---- montern: ställ kringlor bredvid bullarna ----
await ev(() => window.__pp.G.goto('evening', { tab: 'meny', side: 'monter' })); await wait(250);
await klick(100 + 1 * 69 + 32, 47 + 60);    // kringla (fack 2)
s = await S();
ok(s.monter.includes('kringla'), `kringlor i montern (${s.monter.join(', ')})`);
await shot('4-montern');
// ---- grossisten: degar och toastpaket syns ----
await ev(() => window.__pp.scene._debug.setTab('grossist')); await shot('5-grossist');
// ---- dagen: baka en plåt, bär den till montern ----
await ev(() => { const s = window.__pp.G.save; s.stock.kringeldeg = 6; s.stock.toastpaket = 6; s.stock.kringla = 0; window.__pp.G.goto('day'); }); await wait(1400);
await ev(() => window.__pp.scene._debug.calm());
await shot('6-koket-ugn-grill');
await klick(261, 190);   // ugnen
await wait(1800);
let d = await ev(() => window.__pp.scene._debug.machines());
ok(d.oven === 'baking', `ugnen bakar (${d.oven})`);
await shot('7-ugnen-bakar');
await ev(() => window.__pp.scene._debug.ovenFast()); await wait(400);
await klick(261, 190); await wait(1600);
d = await ev(() => window.__pp.scene._debug.machines());
ok(d.tray === 'kringla', `plåten i händerna (${d.tray})`);
await shot('8-plat-i-handerna');
await klick(46, 70); await wait(4500);
s = await ev(() => window.__pp.scene._debug.stock.kringla);
ok(s === 6, `sex kringlor i montern (${s})`);
await shot('9-kringlor-i-montern');
// ---- grillen: toast ----
await klick(367, 190); await wait(4500);
await ev(() => window.__pp.scene._debug.grillFast()); await wait(300);
await shot('10-grillen');
await klick(367, 190); await wait(2500);
d = await ev(() => window.__pp.scene._debug.carrying());
ok(d.pastry !== null, `toasten i handen (${JSON.stringify(d.pastry)})`);
// ---- bränt: låt ugnen stå ----
await ev(() => { const s = window.__pp.scene._debug; s.stock.kringeldeg = 6; }); await klick(261, 190); await wait(3500);
await ev(() => window.__pp.scene._debug.ovenFast(true)); await wait(400);
d = await ev(() => window.__pp.scene._debug.machines());
ok(d.oven === 'burnt', `ugnen bränner om ingen tar ut plåten (${d.oven})`);
await shot('11-bränt');
// ---- Hörnkaféet med allt och hela personalen ----
await ev(() => {
  const G = window.__pp.G, s = G.save;
  s.stage = 2; s.cash = 99999;
  for (const id of ['siraphylla', 'graddsifon', 'ismaskin', 'kryddhylla', 'lattekannor']) s.equip[id] = true;
  s.monter = ['kringla', 'croissant', 'prinsess'];
  for (const k of Object.keys(s.stock)) s.stock[k] = 30;
  s.stock.croissant = 0; s.stock.prinsess = 0;
  s.history = [1, 2, 3].map(() => ({ guests: 20 }));
  s.menu.push({ id: 'x1', name: 'Islatte', base: 'bonor', milk: true, syrup: 'vanilj', top: null, ice: true, price: 40 });
  G.goto('evening', { tab: 'dagen' });
});
await wait(300);
const hireNext = async () => { await ev(() => window.__pp.scene._debug.openHire()); await wait(200); await ev(() => { const sc = window.__pp.scene; sc.click({ id: 'hireapp:0', data: sc._debug.firstApplicant() }); }); await wait(200); await ev(() => window.__pp.scene._debug.close()); };
for (let i = 0; i < 4; i++) await hireNext();
s = await S();
ok(['kassor', 'bagare', 'konditor', 'barista'].every((r) => s.staff.includes(r)), `personaltrappan: ${s.staff.join(', ')}`);
await ev(() => window.__pp.scene._debug.openHire()); await shot('12-personalen'); await ev(() => window.__pp.scene._debug.close());
await ev(() => window.__pp.G.goto('designer', { slot: 3 })); await shot('13-designer-is');
await ev(() => window.__pp.G.goto('day')); await wait(1500);
await shot('14-horn-allt');
await wait(14000);
await shot('15-personalen-jobbar');
const st2 = await ev(() => { const d = window.__pp.scene._debug; return { croissant: d.stock.croissant, prinsess: d.stock.prinsess, guests: d.res.guests, crew: d.crew() }; });
console.log('   efter 15 s:', JSON.stringify(st2));
ok(st2.crew.length === 3, `bagaren, konditorn och baristan står i köket (${st2.crew.map((c) => c.role).join(', ')})`);
await wait(16000);
const st3 = await ev(() => { const d = window.__pp.scene._debug; return { croissant: d.stock.croissant, prinsess: d.stock.prinsess, guests: d.res.guests }; });
ok(st3.croissant > 0, `bagaren har bakat croissanter (${st3.croissant})`);
ok(st3.guests > 0, `baristan har serverat (${st3.guests} gäster)`);
await shot('16-efter-30s');
console.log('FEL I KONSOLEN:', errs.length ? '\n' + errs.join('\n') : 'inga');
await br.close(); srv.close();
process.exit(fel || errs.length ? 1 : 0);
