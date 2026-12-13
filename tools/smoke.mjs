// Röktest: laddar spelet, går igenom alla scener och rutor, fångar konsolfel och tar skärmbilder i shots/smoke-*.png.
// node tools/smoke.mjs [--en]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
const PORT = +process.env.PORT || 8975;
const en = process.argv.includes('--en');
fs.mkdirSync('shots', { recursive: true });
const srv = await startServer(PORT);
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: 1152, height: 648 } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://127.0.0.1:${PORT}/index.html?testnotis=1${en ? '&lang=en' : ''}`);
await page.evaluate(() => localStorage.clear());
await page.reload();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
await wait(500);
const L = en ? 'en-' : '';
const shot = async (n) => { await wait(250); await page.screenshot({ path: `shots/smoke-${L}${n}.png` }); };
await shot('start');
const ev = (f, a) => page.evaluate(f, a);
await ev(() => window.__pp.G.menus.show('gift')); await shot('gava');
await ev(() => { window.__pp.G.menus.click({ id: 'm:claim' }); }); await wait(600); await shot('belonad');
await ev(() => window.__pp.G.menus.hide());
await ev(() => window.__pp.G.butik.show('start', 'gourmet')); await shot('butik'); await ev(() => window.__pp.G.butik.hide());
await ev(() => window.__pp.G.menus.show('settings')); await shot('installningar'); await ev(() => window.__pp.G.menus.hide());
await ev(() => window.__pp.G.menus.show('more')); await wait(400); await shot('flerspel'); await ev(() => window.__pp.G.menus.hide());
await ev(() => window.__pp.G.startGame()); await wait(2500); await shot('dag1');
await ev(() => { const d = window.__pp.scene._debug; d.forceCustomer(1, 0); d.makeDrink(1); }); await wait(800); await shot('dag1b');
await ev(() => window.__pp.G.menus.show('pause')); await shot('paus'); await ev(() => window.__pp.G.menus.hide());
await ev(() => window.__pp.scene._debug.finishNow()); await wait(3500);
console.log('scen efter dagen:', await ev(() => window.__pp.scene.name));
await shot('kvall');
if (await ev(() => window.__pp.G.menus.open)) { await shot('notisfraga'); await ev(() => window.__pp.G.menus.click({ id: 'm:notis:nej' })); }
for (const tb of ['grossist', 'meny', 'lokal']) { await ev((x) => window.__pp.scene._debug.setTab(x), tb); await shot('kvall-' + tb); }
await ev(() => window.__pp.scene._debug.openHire()); await shot('anstall'); await ev(() => window.__pp.scene._debug.close());
await ev(() => window.__pp.G.goto('designer', { slot: 1 })); await shot('designer');
await ev(() => window.__pp.scene._debug.runPanel()); await shot('designer-panel');
// Hörnkaféet
await ev(async () => { const G = window.__pp.G; G.save.stage = 2; G.save.cash = 5000; G.save.happyTotal = 80; for (const k of Object.keys(G.save.stock)) G.save.stock[k] = 30; G.save.history = [1,2,3].map(() => ({ guests: 20 })); G.goto('day'); });
await wait(2500); await shot('dag-horn');
await ev(() => { const d = window.__pp.scene._debug; d.forceCustomer(0, 1); d.forceCustomer(2, 2); }); await wait(1500); await shot('dag-horn2');
await ev(() => { window.__pp.G.goto('evening', { tab: 'lokal' }); }); await shot('kvall-horn');
await ev(() => window.__pp.scene._debug.openHire()); await shot('anstall-horn');
console.log('FEL:', errs.length ? '\n' + errs.join('\n') : 'inga');
await br.close(); srv.close();
