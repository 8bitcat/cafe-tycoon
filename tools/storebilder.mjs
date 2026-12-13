// Skärmbilder till App Store ur riktigt spel (aldrig startskärmen, APPLE-FEL B 2.3.3), liggande, utan rubriker:
// exakt så som spelet ser ut på enheten (heltalsskala + spelets egen ram). Upplägget följer santa-surfer/tools/storebilder.mjs.
//   node tools/storebilder.mjs [en|sv] [iphone69|iphone65|ipad]
//   → app/store/skarmbilder/<en|sv>/iphone69-N.png (2868×1320), iphone65-N.png (2688×1242), ipad-N.png (2752×2064)
// Laddas upp med: node app/tools/asc-app.mjs bilder [--om]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +(process.env.PP_PORT || 8984);
const URL = `http://127.0.0.1:${PORT}/index.html`;
const SPRAK = process.argv[2] ? [process.argv[2]] : ['en', 'sv'];
const ENHET = {
  iphone69: { vp: [956, 440], dpr: 3, mobil: true },    // 2868×1320 – iPhone 6,9"
  iphone65: { vp: [896, 414], dpr: 3, mobil: true },    // 2688×1242 – iPhone 6,5"
  ipad: { vp: [1376, 1032], dpr: 2, mobil: true },      // 2752×2064 – iPad 13"
};
const ENHETER = process.argv[3] ? [process.argv[3]] : Object.keys(ENHET);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function setSave(page, mod) {
  await page.evaluate(async (src) => {
    if (window.__pp) window.__pp.G.persist = () => {};
    const m = await import('/js/state.js');
    const s = m.newGame();
    // eslint-disable-next-line no-new-func
    new Function('s', 'm', src)(s, m);
    m.save(s);
  }, mod);
  await page.reload();
  await page.waitForFunction(() => window.__pp && window.__pp.scene);
}
async function goto(page, scene, opts = {}) {
  await page.evaluate(([sc, o]) => window.__pp.G.goto(sc, o), [scene, opts]);
  await wait(150);
}
// två egna drycker på menyn (spelarens namn, därför per språk)
const MENY = (l) => `s.menu.push({id:"x4",name:"${l === 'en' ? 'Caramel Cloud' : 'Karamellmoln'}",base:"bonor",milk:true,syrup:"karamell",top:"gradde",price:40},{id:"x5",name:"${l === 'en' ? 'Cinnamon Chai' : 'Kanelchai'}",base:"te",milk:true,syrup:null,top:"kanel",price:30});`;
const HIST = 's.history = [{day:1,stage:1,guests:20,happy:19,left:1,wrong:0,revenue:780,tips:64,used:210,rent:150,wages:0,profit:484,stars:4},{day:2,stage:1,guests:21,happy:21,left:0,wrong:0,revenue:842,tips:77,used:226,rent:150,wages:0,profit:543,stars:5}]; s.last = s.history[1];';

// i den ordning de visas i App Store: det första som syns ska vara kaféet i full gång
const SCENER = [
  async function kafe(page, l) {
    await setSave(page, `s.day = 14; s.phase = "day"; s.stage = 2; s.cash = 3100; s.happyTotal = 160; ${MENY(l)} for (const k in s.stock) s.stock[k] = 30; s.staff.push({id:"st1",role:"kassor",nameIx:5,lookSeed:991,speed:4,friendly:3,wage:170,hiredDay:12});`);
    await goto(page, 'day');
    await page.evaluate(() => {
      const d = window.__pp.scene._debug;
      d.calm(); d.setTime(80);
      d.forceCustomer(3, -1); d.forceCustomer(1, 0); d.forceCustomer(4, -1);
      d.freeze('anga', 0, 0.5);
    });
    await wait(900);
  },
  async function lucka(page) {
    await setSave(page, 's.day = 2; s.phase = "day";');
    await goto(page, 'day');
    await page.evaluate(() => {
      const d = window.__pp.scene._debug;
      d.calm(); d.setTime(64);
      d.forceCustomer(2, 0); d.freeze('brygg', 0, 0.4);
    });
    await wait(1200);
  },
  async function designer(page) {
    await setSave(page, 's.day = 9; s.phase = "evening"; s.stage = 2; s.cash = 900; for (const k in s.stock) s.stock[k] = 20;');
    await goto(page, 'designer', { slot: 3 });
    await page.evaluate(() => { const sc = window.__pp.scene; sc.click({ id: 'base:bonor', data: 'bonor' }); sc.click({ id: 'milk:1', data: true }); sc.click({ id: 'syrup:hassel', data: 'hassel' }); sc.click({ id: 'top:gradde', data: 'gradde' }); });
    await wait(200);
  },
  async function provpanel(page) {
    await setSave(page, 's.day = 9; s.phase = "evening"; s.stage = 2; for (const k in s.stock) s.stock[k] = 20;');
    await goto(page, 'designer', { slot: 3 });
    await page.evaluate(() => { const sc = window.__pp.scene; sc.click({ id: 'base:kakao', data: 'kakao' }); sc.click({ id: 'milk:1', data: true }); sc.click({ id: 'syrup:vanilj', data: 'vanilj' }); sc.click({ id: 'top:gradde', data: 'gradde' }); sc._debug.runPanel(); });
    await wait(200);
  },
  async function kvall(page) {
    await setSave(page, 's.day = 3; s.phase = "evening"; s.cash = 1240; s.happyTotal = 40; s.stock.bulle = 2; ' + HIST);
    await goto(page, 'evening');
    await wait(200);
  },
  async function anstall(page) {
    await setSave(page, 's.day = 12; s.phase = "evening"; s.stage = 2; s.cash = 5200; s.happyTotal = 160; s.history = [9,10,11].map((d) => ({day:d,stage:2,guests:20,happy:19,left:1,wrong:0,revenue:1100,tips:90,used:380,rent:300,wages:0,profit:510,stars:4})); s.last = s.history[2];');
    await goto(page, 'evening');
    await page.evaluate(() => window.__pp.scene._debug.openHire());
    await wait(200);
  },
];

const fel = [];
const srv = await startServer(PORT);
const browser = await chromium.launch();
try {
  for (const lang of SPRAK) for (const id of ENHETER) {
    const E = ENHET[id];
    const ut = path.join(ROOT, 'app', 'store', 'skarmbilder', lang);
    fs.mkdirSync(ut, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: E.vp[0], height: E.vp[1] }, deviceScaleFactor: E.dpr, isMobile: E.mobil, hasTouch: true, locale: lang === 'en' ? 'en-US' : 'sv-SE' });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') fel.push(`[${lang}/${id}] ${m.text()}`); });
    page.on('pageerror', (e) => fel.push(`[${lang}/${id}] ${e.message}`));
    // stats8 får inte skicka något från bildtagningen
    await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
    await page.addInitScript((l) => { try { localStorage.setItem('cafetycoon.lang', l); } catch { /* */ } }, lang);
    await page.goto(URL);
    await page.waitForFunction(() => window.__pp && window.__pp.scene);
    let n = 0;
    for (const scen of SCENER) {
      await scen(page, lang);
      const fil = path.join(ut, `${id}-${++n}.png`);
      await page.screenshot({ path: fil });
      console.log(`${lang}/${id}-${n} (${scen.name})`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  srv.close();
}
if (fel.length) { console.log('KONSOLFEL:\n' + fel.join('\n')); process.exitCode = 1; } else console.log('Inga konsolfel.');
