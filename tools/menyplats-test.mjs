// Prov för menyplatserna (Carl 13 dec): köp för kassan upp till 12 platser, de två första 2 500 kr styck.
// Köper platser i kvällens menyflik med riktiga klick på rutan, bläddrar till sida 2 och tar skärmbilder.
// node tools/menyplats-test.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
const PORT = 8977;
fs.mkdirSync('shots', { recursive: true });
const srv = await startServer(PORT);
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: 1152, height: 648 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
// 404 på ljudfilerna räknas inte (audio/ är tom tills AI-ljudet är gjort; spelet har synt-reserv)
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errs.push(m.text()); });
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://127.0.0.1:${PORT}/index.html`);
await page.evaluate(() => localStorage.clear());
await page.reload();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
const ev = (f, a) => page.evaluate(f, a);
await ev(() => window.__pp.G.startGame()); await wait(1500);
await ev(() => { const G = window.__pp.G; G.save.cash = 4000; G.save.phase = 'evening'; G.goto('evening', { tab: 'meny' }); });
await wait(400);
const st = () => ev(() => { const s = window.__pp.G.save; return { cash: s.cash, extra: s.extraSlots, stage: s.stage }; });
// klick i spelpixlar: canvasen är 384×216 och fyller 1152×648 (skala 3)
const klick = async (x, y) => { await page.mouse.click(x * 3 + 1, y * 3 + 1); await wait(150); };
const X0 = 96, Y0 = 30, cell = (i) => [X0 + 4 + (i % 3) * 92 + 40, Y0 + 17 + (((i % 6) / 3) | 0) * 72 + 30];
let fel = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fel++; };
// Kaffeluckan: 3 platser, rutan «Ny menyplats» är cell 3
await page.screenshot({ path: 'shots/menyplats-1-start.png' });
await klick(...cell(3));
let s = await st(); ok(s.extra === 1 && s.cash === 1500, `första platsen kostar 2 500 kr (kassa ${s.cash}, extra ${s.extra})`);
await klick(...cell(4));
s = await st(); ok(s.extra === 1 && s.cash === 1500, `andra platsen nekas när kassan inte räcker (kassa ${s.cash})`);
await ev(() => { window.__pp.G.save.cash = 2500; }); await klick(...cell(4));
s = await st(); ok(s.extra === 2 && s.cash === 0, `andra platsen kostar också 2 500 kr (kassa ${s.cash})`);
await ev(() => { window.__pp.G.save.cash = 5000; }); await wait(100);
await page.screenshot({ path: 'shots/menyplats-2-fem.png' });
await klick(...cell(5));
s = await st(); ok(s.extra === 3 && s.cash === 0, `tredje platsen kostar 5 000 kr (kassa ${s.cash})`);
// nu 6 platser + köprutan = 7 celler → två sidor
await klick(X0 + 270, Y0 + 172);
await wait(150);
await page.screenshot({ path: 'shots/menyplats-3-sida2.png' });
await klick(...cell(6));
s = await st(); ok(s.extra === 3, `nekad utan pengar på sida 2 (extra ${s.extra})`);
await ev(() => { window.__pp.G.save.cash = 1e6; }); await wait(100);
for (let i = 6; i < 12; i++) await klick(...cell(i));
s = await st();
const n = await ev(() => window.__pp.G.save.extraSlots + 3);
ok(n === 12, `Kaffeluckan når 12 platser (extra ${s.extra})`);
ok(s.cash === 1e6 - (5000 + 7500 * 2 + 10000 * 2 + 12500), `priserna 5 000, 7 500 ×2, 10 000 ×2, 12 500 (betalt ${1e6 - s.cash})`);
await page.screenshot({ path: 'shots/menyplats-4-tolv.png' });
await ev(() => window.__pp.scene.click({ id: 'slot' })); await wait(100);
ok((await st()).extra === 9, 'ingen trettonde plats');
// Hörnkaféet: 5 + 9 köpta → taket 12, platserna följer med
await ev(() => { const G = window.__pp.G; G.save.stage = 2; G.goto('evening', { tab: 'lokal' }); }); await wait(300);
await page.screenshot({ path: 'shots/menyplats-5-lokal.png' });
ok(await ev(() => window.__pp.G.save.extraSlots) === 9, 'köpta platser följer med till Hörnkaféet');
console.log('FEL I KONSOLEN:', errs.length ? '\n' + errs.join('\n') : 'inga');
await br.close(); srv.close();
process.exit(fel || errs.length ? 1 : 0);
