// Kollar att stats8 skickar händelserna (TRE-REGLER-BRIEF): öppnar spelet med ?stats8=1, fångar /p och spelar en bit.
//   node tools/stats-test.mjs
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const PORT = 8987, fanga = [];
const srv = await startServer(PORT); const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1152, height: 648 } });
await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
await page.route('https://stats.8bitcat.io/**', (r) => { try { fanga.push(JSON.parse(r.request().postData() || '{}')); } catch { fanga.push(r.request().url()); } r.fulfill({ status: 204, body: '' }); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?stats8=1`);
await page.waitForFunction(() => window.__pp?.scene);
await page.evaluate(() => window.__pp.G.newGame());
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__pp.speed = 40; window.__pp.scene._debug.finishNow(); });
await page.waitForTimeout(4000);
await page.evaluate(() => { try { window.stats8?.flush?.(); } catch { /* */ } });
await page.goto('about:blank'); await page.waitForTimeout(500);
const namn = fanga.flatMap((x) => x?.h || []).map((e) => (Array.isArray(e) ? e[0] : e?.n || JSON.stringify(e)));
console.log('anrop:', fanga.length); console.log('händelser:', [...new Set(namn)].join(', '));
await b.close(); srv.close();
