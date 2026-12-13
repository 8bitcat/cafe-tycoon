// Skärmbilder av Pixel Pizza i två storlekar: iPhone 13 mini liggande (812×375, 3×) och dator
// (1280×720). node tools/shot.mjs [--only namn]  →  shots/<storlek>-<namn>.png
// Scenerna ställs upp via sparfiler och spelets testkrokar (window.__pp), inte via en egen ritning.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8971;
const URL = `http://127.0.0.1:${PORT}/index.html`;
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const lang = process.argv.includes('--en') ? 'en' : 'sv';

const SIZES = [
  { id: 'iphone', viewport: { width: 812, height: 375 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { id: 'dator', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
];

// sparfil byggd i sidan med spelets egna funktioner
async function setSave(page, mod) {
  await page.evaluate(async (src) => {
    if (window.__pp) window.__pp.G.persist = () => {};   // annars skriver sidan över sparfilen när den laddas om
    const m = await import('/js/state.js');
    const s = m.newGame();
    // eslint-disable-next-line no-new-func
    new Function('s', 'm', src)(s, m);
    m.save(s);
  }, mod);
  await page.reload();
  await page.waitForFunction(() => window.__pp && window.__pp.scene);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function goto(page, scene, opts = {}) {
  await page.evaluate(([sc, o]) => window.__pp.G.goto(sc, o), [scene, opts]);
  await wait(150);
}

const SCENES = {
  async start(page) {
    await page.evaluate(() => { window.__pp.G.persist = () => {}; localStorage.removeItem('pixelpizza.save'); });
    await page.reload(); await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
    await wait(400);
  },
  async dag(page) {
    await setSave(page, 's.day = 2; s.phase = "day";');
    await goto(page, 'day');
    await page.evaluate(() => {
      const d = window.__pp.scene._debug;
      d.calm(); d.setTime(64);
      d.forceCustomer(2, true);
      d.forceCustomer(1, false);
      d.forceBench(2, 1);
      d.place(150, 121, 'down');
    });
    await wait(1200);
  },
  async ugn(page) {
    await setSave(page, 's.day = 2; s.phase = "day";');
    await goto(page, 'day');
    await page.evaluate(() => { const d = window.__pp.scene._debug; d.calm(); d.setTime(30); d.forceOven(2, 5.4); d.place(86, 100, 'right'); });
    await wait(500);
  },
  async kvall(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.cash = 1240; s.happyTotal = 17; s.stock.ananas = 2; s.stock.deg = 4; s.history = [{day:1,guests:9,happy:7,left:2,wrong:1,revenue:540,tips:38,used:230,rent:200,wages:0,profit:148},{day:2,guests:11,happy:10,left:0,wrong:0,revenue:655,tips:61,used:262,rent:200,wages:0,profit:254,stars:5}]; s.last = s.history[1];');
    await goto(page, 'evening');
  },
  async start_sparad(page) {
    await setSave(page, 's.day = 6; s.phase = "evening";');
    await goto(page, 'start');
    await wait(300);
  },
  async fler_spel(page) {
    await page.evaluate(() => window.__pp.scene._debug?.openMore());
    await wait(900);
  },
  async grossist(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.cash = 1240; s.stock.ananas = 2;');
    await goto(page, 'evening', { tab: 'grossist' });
  },
  async meny(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.cash = 1240;');
    await goto(page, 'evening', { tab: 'meny' });
  },
  async designer(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.stage = 2; s.cash = 900;');
    await goto(page, 'designer', { slot: 3 });
    await page.evaluate(() => { const sc = window.__pp.scene; for (const id of ['salami', 'champinjoner', 'paprika']) sc.click({ id: 'top:' + id, data: id }); });
    await wait(150);
  },
  async provpanel(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.stage = 2;');
    await goto(page, 'designer', { slot: 3 });
    await page.evaluate(() => { const sc = window.__pp.scene; for (const id of ['kebab', 'ananas']) sc.click({ id: 'top:' + id, data: id }); sc._debug.runPanel(); });
    await wait(150);
  },
  async anstall_last(page) {
    await setSave(page, 's.day = 4; s.phase = "evening"; s.cash = 1300; s.history = [{day:1,guests:8,happy:6,left:2,wrong:0,revenue:500,tips:30,used:200,rent:200,wages:0,profit:130},{day:2,guests:10,happy:9,left:1,wrong:0,revenue:600,tips:50,used:240,rent:200,wages:0,profit:210},{day:3,guests:11,happy:10,left:1,wrong:0,revenue:660,tips:60,used:262,rent:200,wages:0,profit:258}]; s.last = s.history[2];');
    await goto(page, 'evening');
    await page.evaluate(() => window.__pp.scene._debug.openHire());
    await wait(150);
  },
  async anstall_kvarter(page) {
    await setSave(page, 's.day = 9; s.phase = "evening"; s.stage = 2; s.cash = 2100; s.happyTotal = 70; s.history = [6,7,8].map((d, i) => ({day:d,stage:i ? 2 : 1,guests:[9,11,12][i],happy:[8,10,11][i],left:1,wrong:0,revenue:700,tips:60,used:300,rent:350,wages:0,profit:110,stars:4})); s.last = s.history[2];');
    await goto(page, 'evening');
    await page.evaluate(() => window.__pp.scene._debug.openHire());
    await wait(150);
  },
  async anstall_oppen(page) {
    await setSave(page, 's.day = 12; s.phase = "evening"; s.stage = 2; s.cash = 5200; s.happyTotal = 120; s.history = [11,12,13].map((d) => ({day:d,guests:14,happy:12,left:2,wrong:0,revenue:1000,tips:90,used:380,rent:350,wages:0,profit:360})); s.last = s.history[2];');
    await goto(page, 'evening');
    await page.evaluate(() => window.__pp.scene._debug.openHire());
    await wait(150);
  },
  async kvarter(page) {
    await setSave(page, 's.day = 14; s.phase = "day"; s.stage = 2; s.cash = 3100; s.happyTotal = 140; s.menu.push({id:"x4",name:"Diavola",sauce:"tomat",cheese:"mozzarella",tops:["salami","paprika","lok"],price:65},{id:"x5",name:"Kebabpizza",sauce:"tomat",cheese:"mozzarella",tops:["kebab","lok"],price:75}); for (const k in s.stock) s.stock[k] = 30; s.staff.push({id:"st1",role:"servitor",nameIx:5,lookSeed:991,speed:4,friendly:3,wage:170,hiredDay:12});');
    await goto(page, 'day');
    await page.evaluate(() => {
      const d = window.__pp.scene._debug;
      d.calm(); d.setTime(80);
      d.forceCustomer(3, false); d.forceCustomer(4, false); d.forceCustomer(0, true); d.forceCustomer(1, false);
      d.forceOven(3, 5); d.forceBench(4); d.place(170, 121);
    });
    await wait(900);
  },
};

const errors = [];
const srv = await startServer(PORT);
const browser = await chromium.launch();
try {
  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: size.viewport, deviceScaleFactor: size.deviceScaleFactor, isMobile: size.isMobile, hasTouch: size.hasTouch });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${size.id}] ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[${size.id}] ${e.message}`));
    await page.addInitScript((l) => { try { localStorage.setItem('pixelpizza.lang', l); } catch { /* */ } }, lang);
    await page.goto(URL);
    await page.waitForFunction(() => window.__pp && window.__pp.scene);
    for (const [name, fn] of Object.entries(SCENES)) {
      if (only && name !== only) continue;
      await fn(page);
      const file = path.join(OUT, `${size.id}-${name}${lang === 'en' ? '-en' : ''}.png`);
      await page.screenshot({ path: file });
      console.log('bild:', path.relative(ROOT, file));
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  srv.close();
}
if (errors.length) { console.log('KONSOLFEL:\n' + errors.join('\n')); process.exitCode = 1; } else console.log('Inga konsolfel.');
