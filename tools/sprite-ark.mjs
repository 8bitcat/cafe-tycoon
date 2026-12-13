// Spriteark för den nya utrustningen (js/utrustning-art.js): ritar varje export på ett stort ark i 4×
// och sparar shots/sprite-ark.png. Ugnen och grillen står på en riktig bit bakbänk (paintBench(2)),
// ismaskinen på golvet där mjölkbackarna står, de levande lagren i alla lägen bredvid varandra, glasen
// bredvid kopparna ur drinkSprite. node tools/sprite-ark.mjs [utmapp för förstorade utsnitt]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './serve.mjs';
const PORT = 8993, K = 4;
const cropDir = process.argv[2];
fs.mkdirSync('shots', { recursive: true });
const srv = await startServer(PORT);
const br = await chromium.launch();
const page = await br.newPage({ viewport: { width: 1152, height: 648 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errs.push(m.text()); });
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await page.goto(`http://127.0.0.1:${PORT}/index.html`);
await page.waitForFunction(() => window.__pp?.scene?.name === 'start', null, { timeout: 15000 }).catch(() => errs.push('startscenen kom aldrig (ritar ändå)'));

const out = await page.evaluate(async (K) => {
  const A = await import('/js/utrustning-art.js');
  const R = await import('/js/cafe-room.js');
  const C = await import('/js/cafe-art.js');
  const { Pix, SMALL, ctxText } = await import('/js/core/floor-pix.js');
  const { PASTRIES } = await import('/js/data.js');
  const W = 384, H = 330;
  const big = document.createElement('canvas'); big.width = W; big.height = H;
  const g = big.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2226'; g.fillRect(0, 0, W, H);
  const label = (s, x, y, c = '#f6d86a') => ctxText(g, SMALL, s, x, y, c);
  const sections = {};

  // ---- 1. rummet: bakväggen/golvet, ismaskinen i stället för backarna, bänken med ugn och grill ----
  const T = R.BENCH.top;
  const menu = [{ name: 'Espresso', price: 25, base: 'bonor' }, { name: 'Latte', price: 32, base: 'bonor', milk: true }];
  const back = R.paintBack(2, menu, PASTRIES.slice(0, 3));
  // alla stationer utom ugnen och grillen (de målas nedan på sina platser); paintBench(stage, eq)
  const bench = R.paintBench(2, { vattenkokare: true, siraphylla: true, graddsifon: true, kryddhylla: true, lattekannor: true });
  const BP = new Pix(W, 216);
  BP.d.set(bench.getContext('2d').getImageData(0, 0, W, 216).data);
  // ta bort bakplåten (248–274) och papperspåsarna (354–380): kopiera ren skiva från x 110 och töm ovanför
  const clearSpot = (x0, w) => {
    BP.erase(x0, T - 22, w, 22);
    for (let y = T; y < R.BENCH.face; y++) for (let i = 0; i < w; i++) {
      const s = ((y * W) + 104 + (i % 26)) * 4, d = ((y * W) + x0 + i) * 4;
      for (let k = 0; k < 4; k++) BP.d[d + k] = BP.d[s + k];
    }
  };
  clearSpot(248, 27); clearSpot(352, 30);
  A.paintOven(BP, 248, T);
  A.paintGrill(BP, 356, T);
  const benchC = BP.flush();
  const IP = new Pix(W, 216);
  A.paintIceMachine(IP, R.CRATES.x, R.CRATES.y);
  const iceC = IP.flush();
  const Y0 = 0, CROP = 130;                       // rummet från y 130 till 216
  const scene = (ox, oy, sx, sw, sy = CROP, sh = 216 - CROP) => {
    g.drawImage(back, sx, sy, sw, sh, ox, oy, sw, sh);
    g.drawImage(iceC, sx, sy, sw, sh, ox, oy, sw, sh);
    g.drawImage(benchC, sx, sy, sw, sh, ox, oy, sw, sh);
  };
  scene(0, Y0, 0, W);
  // levande lager i rummet: ugnen bakar, grillen grillar, ismaskinen arbetar
  g.save(); g.translate(0, Y0 - CROP);
  A.drawOvenLive(g, 248, T, 'baking', 0.55, 0.1);
  A.drawGrillLive(g, 356, T, 'grilling', 0.4, 0.1);
  A.drawIceLive(g, R.CRATES.x, R.CRATES.y, true, 0.2);
  g.restore();
  sections.rum = [0, Y0, W, 216 - CROP];

  // ---- 2. levande lager i alla lägen ----
  let y = Y0 + 216 - CROP + 4;
  label('UGN', 2, y); y += 7;
  const ovenStates = [['idle', 0], ['baking', 0.1], ['baking', 0.5], ['baking', 0.9], ['ready', 1], ['burnt', 1]];
  ovenStates.forEach(([st, f], k) => {
    const ox = 2 + k * 42, sx = 240;
    scene(ox, y, sx, 40, T - 30, 34);
    g.save(); g.translate(ox - sx, y - (T - 30));
    A.drawOvenLive(g, 248, T, st, f, 0.7 + k * 0.13);
    g.restore();
  });
  sections.ugn = [0, y, 260, 34];
  // grillen
  label('GRILL', 262, y - 7);
  [['idle', 0], ['grilling', 0.5], ['ready', 1], ['burnt', 1]].forEach(([st, f], k) => {
    const ox = 262 + (k % 2) * 60, oy = y + (k >> 1) * 0, sx = 344;
    if (k >= 2) return;
    scene(ox, oy, sx, 40, T - 26, 34);
    g.save(); g.translate(ox - sx, oy - (T - 26)); A.drawGrillLive(g, 356, T, st, f, 0.4); g.restore();
  });
  y += 36;
  [['ready', 1], ['burnt', 1]].forEach(([st, f], k) => {
    const ox = 262 + k * 60, sx = 344;
    scene(ox, y, sx, 40, T - 26, 34);
    g.save(); g.translate(ox - sx, y - (T - 26)); A.drawGrillLive(g, 356, T, st, f, 0.4); g.restore();
  });
  sections.grill = [260, y - 36, 124, 70];
  // ismaskinen: vilar, arbetar
  label('IS', 2, y);
  [[false, 0.3], [true, 0.15], [true, 0.4], [true, 0.65]].forEach(([busy, tm], k) => {
    const ox = 14 + k * 34, sx = 0;
    scene(ox, y, sx, 32, R.CRATES.y - 34, 37);
    g.save(); g.translate(ox - sx, y - (R.CRATES.y - 34)); A.drawIceLive(g, R.CRATES.x, R.CRATES.y, busy, tm); g.restore();
  });
  sections.is = [0, y, 160, 38];
  y += 40;

  // ---- 3. glasen bredvid kopparna ----
  const recipes = [
    { base: 'bonor' }, { base: 'bonor', milk: true }, { base: 'bonor', milk: true, syrup: 'karamell' },
    { base: 'bonor', milk: true, top: 'gradde' }, { base: 'bonor', top: 'kanel' }, { base: 'bonor', milk: true, top: 'kanel' },
    { base: 'kakao', milk: true, syrup: 'pepparkaka', top: 'gradde' }, { base: 'kakao' }, { base: 'te' }, { base: 'te', milk: true, syrup: 'vanilj' }, null,
  ];
  g.fillStyle = '#e8dcc0'; g.fillRect(0, y, W, 22);
  recipes.forEach((d, k) => {
    const cx = 4 + k * 34;
    g.drawImage(C.drinkSprite(d), cx, y + 21 - C.drinkSprite(d).height);
    const gs = A.glassSprite(d); g.drawImage(gs, cx + 16, y + 21 - gs.height);
  });
  sections.glas = [0, y, W, 22];
  y += 24;

  // ---- 4. bakverken (gamla + nya), degarna och isen bredvid de gamla råvarorna ----
  g.fillStyle = '#e8dcc0'; g.fillRect(0, y, W, 16);
  let x = 4;
  for (const id of ['bulle', 'kladd', 'prinsess']) { const s = C.pastrySprite(id); g.drawImage(s, x, y + 14 - s.height); x += s.width + 3; }
  x += 4;
  for (const id of Object.keys(A.PASTRY_EXTRA)) { const s = A.pastryExtraSprite(id); g.drawImage(s, x, y + 14 - s.height); x += s.width + 3; }
  x += 6;
  for (const id of ['bonor', 'kakao', 'mjolk', 'kanel', 'vanilj']) { const s = C.ingIcon(id); g.drawImage(s, x, y + 14 - s.height); x += s.width + 2; }
  x += 4;
  for (const id of Object.keys(A.DOUGH_ICON)) { const s = A.doughIcon(id); g.drawImage(s, x, y + 14 - s.height); x += s.width + 2; }
  sections.bakverk = [0, y, W, 16];
  y += 18;
  // samma på bakbänkens ek (för kontrasten)
  g.drawImage(benchC, 0, T + 1, W, 14, 0, y, W, 14);
  x = 4;
  for (const id of Object.keys(A.PASTRY_EXTRA)) { const p = A.pastryExtraSprite(id); g.drawImage(p, x, y + 13 - p.height); x += p.width + 3; }
  x += 6;
  for (const id of ['bulle', 'kringla', 'croissant', 'kladd', 'prinsess', 'chokladtarta', 'toast']) { const s = A.trayCanvas(id); g.drawImage(s, x, y + 12 - s.height); x += s.width + 3; }
  sections.plat = [0, y, W, 14];
  y += 16;

  // ---- 5. ikonerna på korten ----
  g.fillStyle = '#e8dcc0'; g.fillRect(0, y, W, 22);
  x = 4;
  for (const id of ['vattenkokare', 'kryddhylla', 'lattekannor', 'bakugn', 'grill', 'siraphylla', 'graddsifon', 'ismaskin']) { const s = A.equipIcon(id); g.drawImage(s, x, y + 2); x += s.width + 4; }
  x += 6;
  for (const id of ['kassor', 'bagare', 'konditor', 'barista', 'servitor']) { const s = A.staffIcon(id); g.drawImage(s, x, y + 4); x += s.width + 4; }
  sections.ikoner = [0, y, 320, 22];
  y += 24;
  // samma på mörkt
  x = 4;
  for (const id of ['vattenkokare', 'kryddhylla', 'lattekannor', 'bakugn', 'grill', 'siraphylla', 'graddsifon', 'ismaskin']) { const s = A.equipIcon(id); g.drawImage(s, x, y); x += s.width + 4; }
  x += 6;
  for (const id of ['kassor', 'bagare', 'konditor', 'barista', 'servitor']) { const s = A.staffIcon(id); g.drawImage(s, x, y + 2); x += s.width + 4; }
  y += 20;

  // storlekar (för rapporten)
  const sizes = {};
  for (const id of Object.keys(A.PASTRY_EXTRA)) sizes['pastry:' + id] = [A.pastryExtraSprite(id).width, A.pastryExtraSprite(id).height];
  for (const id of Object.keys(A.DOUGH_ICON)) sizes['dough:' + id] = [A.doughIcon(id).width, A.doughIcon(id).height];
  for (const d of recipes) { const s = A.glassSprite(d); sizes['glass:' + JSON.stringify(d)] = [s.width, s.height]; }
  for (const id of ['bulle', 'kringla', 'croissant', 'kladd']) sizes['tray:' + id] = [A.trayCanvas(id).width, A.trayCanvas(id).height];
  for (const id of ['vattenkokare', 'kryddhylla', 'lattekannor', 'bakugn', 'grill', 'siraphylla', 'graddsifon', 'ismaskin']) sizes['equip:' + id] = [A.equipIcon(id).width, A.equipIcon(id).height];
  for (const id of ['kassor', 'bagare', 'konditor', 'barista', 'servitor']) sizes['staff:' + id] = [A.staffIcon(id).width, A.staffIcon(id).height];

  const usedH = Math.min(H, y + 2);
  const up = document.createElement('canvas'); up.width = W * K; up.height = usedH * K;
  const u = up.getContext('2d'); u.imageSmoothingEnabled = false;
  u.drawImage(big, 0, 0, W, usedH, 0, 0, W * K, usedH * K);
  const crops = {};
  // förstorade utsnitt (högst 128 px breda, 10×) för att granska detaljerna
  for (const [n, [sx0, sy, sw0, sh]] of Object.entries(sections)) {
    for (let p = 0; p * 128 < sw0; p++) {
      const sx = sx0 + p * 128, sw = Math.min(128, sw0 - p * 128), k2 = 10;
      const c = document.createElement('canvas'); c.width = sw * k2; c.height = sh * k2;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(big, sx, sy, sw, sh, 0, 0, sw * k2, sh * k2);
      crops[n + (sw0 > 128 ? '-' + p : '')] = c.toDataURL('image/png');
    }
  }
  return { png: up.toDataURL('image/png'), sizes, crops };
}, K);

fs.writeFileSync('shots/sprite-ark.png', Buffer.from(out.png.split(',')[1], 'base64'));
console.log('shots/sprite-ark.png');
if (cropDir) {
  fs.mkdirSync(cropDir, { recursive: true });
  for (const [n, d] of Object.entries(out.crops)) fs.writeFileSync(path.join(cropDir, `ark-${n}.png`), Buffer.from(d.split(',')[1], 'base64'));
}
for (const [k, v] of Object.entries(out.sizes)) console.log(k.padEnd(60), v.join('×'));
console.log('FEL:', errs.length ? '\n' + errs.join('\n') : 'inga');
await br.close(); srv.close();
