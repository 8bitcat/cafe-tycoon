// Samspelet mot den riktiga servern (cafetycoon.8bitcat.io): två spelare i var sin webbläsare (förlagan är Pixel Pizzas).
// A och B skaffar vänkoder, B lägger till A:s kod, A öppnar sin dag, B ser A under «Öppna ställen» och går in.
// B:s tryck på kvarnen och bryggruppen ska få B:s barista i A:s kafé att mala och brygga (syns hos båda). När A:s dag tar
// slut ska B komma tillbaka till flerspelarsidan. Till sist tas båda testspelarna bort (/van/glom).
//   node tools/samspel-test.mjs  →  shots/samspel-*.png
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const PORT = +process.env.PORT || 8974;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = await startServer(PORT);
const browser = await chromium.launch();
const errs = [];
const pages = [];
let ok = false;
async function open(tag) {
  const ctx = await browser.newContext({ viewport: { width: 1152, height: 648 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(tag + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|stats8|ERR_|404/.test(m.text())) errs.push(tag + ': ' + m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?ingenguide=1`);
  await page.waitForFunction(() => window.__pp?.scene?.name === 'start');
  pages.push(page);
  return page;
}
const ev = (p, f, a) => p.evaluate(f, a);
async function tap(p, x, y) { const [cx, cy] = await ev(p, ([a, b]) => window.__pp.toClient(a, b), [x, y]); await p.mouse.click(cx, cy); }
async function clickId(p, id) {
  const r = await ev(p, (i) => { const g = window.__pp; return (g.ui?.all?.() || []).find((q) => q.id === i) || null; }, id);
  if (!r) throw new Error('ingen knapp ' + id);
  await tap(p, r.x + r.w / 2, r.y + r.h / 2);
}
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `samspel-${n}.png`) });
try {
  const A = await open('A'), B = await open('B');
  // knapparna nås via ui.all() (main.js lägger ui på __pp i testerna)
  await ev(A, () => { window.__pp.G.goto('flerspelare'); });
  await ev(B, () => { window.__pp.G.goto('flerspelare'); });
  await sleep(300);
  await shot(A, '1-namn');
  for (const p of [A, B]) { await clickId(p, 'kom'); await p.waitForFunction(() => !!window.__pp.G.V.me(), null, { timeout: 15000 }); }
  const kodA = await ev(A, () => window.__pp.G.V.me().kod), kodB = await ev(B, () => window.__pp.G.V.me().kod);
  const namnA = await ev(A, () => window.__pp.G.V.me().namn);
  console.log(`A ${namnA} (${kodA}), B ${kodB}`);
  if (!/^\S+ \S+ \d\d$/.test(namnA)) throw new Error('namnet är inte genererat: ' + namnA);
  const j = await ev(B, (k) => window.__pp.G.V.lagg(k), kodA);
  if (!j.ok) throw new Error('lagg: ' + JSON.stringify(j));
  await ev(A, () => window.__pp.G.V.nu());
  await sleep(400); await shot(A, '2-sidan');
  // A öppnar sin dag → rummet öppnas
  await ev(A, () => window.__pp.G.startGame());
  await A.waitForFunction(() => window.__pp.scene?.name === 'day' && window.__pp.scene._debug.net().host, null, { timeout: 15000 });
  await ev(A, () => window.__pp.scene._debug.calm());
  // B ser A bland öppna ställen
  await ev(B, () => window.__pp.G.V.nu());
  await B.waitForFunction((k) => window.__pp.G.V.state.oppna.some((o) => o.kod === k && o.van), kodA, { timeout: 15000 });
  await sleep(300); await shot(B, '3-oppna');
  await clickId(B, 'besok:' + kodA);
  await B.waitForFunction(() => window.__pp.scene?.name === 'day' && window.__pp.scene.besok && window.__pp.scene._debug.net().visit?.got, null, { timeout: 15000 });
  await A.waitForFunction(() => window.__pp.scene._debug.others().length === 1, null, { timeout: 10000 });
  console.log('B är inne hos A:', JSON.stringify(await ev(A, () => window.__pp.scene._debug.others())));
  await sleep(800);
  // B trycker på kvarnen → B:s barista (i A:s kafé) mal en dos
  const SP = await ev(A, () => window.__pp.scene._debug.spots);
  const deg = SP.mala;
  await tap(B, SP.mala[0], SP.mala[1]);
  await A.waitForFunction(() => window.__pp.scene._debug.carrying().dose, null, { timeout: 10000 });
  await B.waitForFunction(() => window.__pp.scene._debug.carrying().dose, null, { timeout: 5000 });
  console.log('dosen är malen hos båda');
  // B brygger: B:s barista bär koppen hos A, och hos B syns koppen i hennes hand
  await sleep(300);
  await tap(B, SP.brygg[0], SP.brygg[1]);
  await A.waitForFunction(() => window.__pp.scene._debug.others()[0]?.cup?.base === 'bonor', null, { timeout: 10000 });
  await B.waitForFunction(() => window.__pp.scene._debug.others().some((o) => o.cup?.base === 'bonor'), null, { timeout: 5000 });
  if (await ev(A, () => !!window.__pp.scene._debug.carrying().cup)) throw new Error('värdens barista fick koppen');
  console.log('vännens barista bär espresson hos A (och hos B)');
  await sleep(600);
  await shot(A, '4-vard'); await shot(B, '5-besok');
  // C är ingen vän: tittar in som gäst (rollen gast) – syns hos A vid dörren, och C:s tryck bakar ingenting
  if (!process.argv.includes('--utan-gast')) {
    const C = await open('C');
    await ev(C, () => window.__pp.G.goto('flerspelare'));
    await sleep(200); await clickId(C, 'kom');
    await C.waitForFunction(() => !!window.__pp.G.V.me(), null, { timeout: 15000 });
    await ev(C, () => window.__pp.G.V.nu());
    console.log('A oppet:', JSON.stringify(await ev(A, () => window.__pp.G.V._oppet?.())), 'A scen:', await ev(A, () => window.__pp.scene?.name + ' besok=' + window.__pp.scene?.besok));
    await ev(A, () => window.__pp.G.V.nu()); await ev(C, () => window.__pp.G.V.nu());
    console.log('C oppna:', JSON.stringify(await ev(C, () => window.__pp.G.V.state.oppna)));
    await C.waitForFunction((k) => window.__pp.G.V.state.oppna.some((o) => o.kod === k && !o.van), kodA, { timeout: 15000 });
    await sleep(300); await shot(C, '7-framling-lista');
    await clickId(C, 'besok:' + kodA);
    await C.waitForFunction(() => window.__pp.scene?.name === 'day' && window.__pp.scene._debug.net().visit?.got, null, { timeout: 15000 });
    await A.waitForFunction(() => window.__pp.scene._debug.tittare().length === 1, null, { timeout: 10000 });
    const fore = await ev(A, () => window.__pp.scene._debug.others().length);
    await tap(C, deg[0], deg[1]); await sleep(1500);
    if ((await ev(A, () => window.__pp.scene._debug.others().length)) !== fore) throw new Error('främlingen fick en barista');
    await shot(C, '8-framling-inne'); await shot(A, '9-vard-med-tittare');
    console.log('C tittar in som gäst och kan inte brygga');
  }
  // A:s dag slutar → B tillbaka till flerspelarsidan
  await ev(A, () => window.__pp.scene._debug.finishNow());
  await A.waitForFunction(() => window.__pp.scene?.name === 'evening', null, { timeout: 15000 });
  await B.waitForFunction(() => window.__pp.scene?.name === 'flerspelare', null, { timeout: 15000 });
  await sleep(300); await shot(B, '6-slut');
  console.log('B kom tillbaka till flerspelarsidan när dagen tog slut');
  // demovännen: körs lokalt, botten (värden) brygger efter guidens steg och serverar
  await ev(B, async () => { const { newGame } = await import('/js/state.js'); const save = newGame(); Object.assign(save, { day: 7 }); window.__pp.G.goto('day', { demo: { kod: 'CAFEDEMA', namn: 'Demo', save } }); });
  await ev(B, () => { window.__pp.speed = 3; });
  await B.waitForFunction(() => window.__pp.scene._debug.res.guests >= 2, null, { timeout: 90000 });
  await ev(B, () => { window.__pp.speed = 1; });
  await tap(B, deg[0], deg[1]); await sleep(1500);
  await shot(B, '10-demo');
  console.log('demo: botten serverade', await ev(B, () => window.__pp.scene._debug.res.guests), 'gäster');
  if ((await ev(B, () => window.__pp.G.save?.day ?? 1)) > 1) throw new Error('demot rörde B:s sparfil');
  ok = true;
} catch (e) {
  console.error('FEL:', e.message);
  for (const [i, p] of pages.entries()) await p.screenshot({ path: path.join(OUT, `samspel-fel-${i}.png`) }).catch(() => {});
} finally {
  for (const p of pages) await p.evaluate(() => window.__pp.G.V.glom()).catch(() => {});
  await browser.close(); srv.close();
}
if (errs.length) { console.error('FEL I SIDAN:\n' + errs.join('\n')); ok = false; }
console.log(ok ? 'SAMSPELSTEST GODKÄNT' : 'SAMSPELSTEST UNDERKÄNT');
process.exit(ok ? 0 : 1);
