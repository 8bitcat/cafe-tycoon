// Demovännen (src/demo.js) i Node, utan nät: samma lagring och låtsade push som test-vanner.mjs.
//   node server/test-demo.mjs
import { KOD_RE } from './src/vanner.js';
import { DemoLogik, demoKod } from './src/demo.js';
import { minneslager } from './src/minne.js';
import crypto from 'node:crypto';

let fel = 0;
const check = (ok, what) => { console.log((ok ? 'OK   ' : 'FEL  ') + what); if (!ok) fel++; };
let tid = Date.UTC(2026, 11, 13, 12);
const pushar = [];
const skicka = async (env, token, m) => { pushar.push({ token, ...m }); return { status: 200, glom: false }; };
const hem = () => crypto.randomBytes(16).toString('hex');
const tok = (c) => c.repeat(64);

function server(env) {
  const lager = minneslager();
  const logik = new DemoLogik(lager, { SPELNAMN: 'Pixel Pizza', STANDARDNAMN: 'Pizzaiolo', ...env }, () => tid, skicka);
  const post = async (vag, d, ip = '1.2.3.4') => {
    const r = await logik.svara(new Request('https://x' + vag, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify(d) }));
    return { status: r.status, ...(await r.json()) };
  };
  const spelare = async (namn) => { const h = hem(), r = await post('/van/ny', { hemlig: h, namn, sprak: 'sv' }, 'ip-' + namn); return { kod: r.kod, hemlig: h }; };
  return { lager, logik, post, spelare };
}
const som = (s, d = {}) => ({ kod: s.kod, hemlig: s.hemlig, ...d });
const DEMO = 'PZZADEMA';

// ---------- av: beter sig som vanner.js
check(demoKod({ DEMO: '1', DEMO_KOD: 'PZZADEMA' }) === DEMO && demoKod({ DEMO: '0', DEMO_KOD: DEMO }) === null && demoKod({ DEMO: '1', DEMO_KOD: 'DEMO0001' }) === null,
  'demoKod: bara med DEMO = "1" och en giltig kod (utan I, O, 0, 1)');
check(KOD_RE.test('BRGRDEMA') && KOD_RE.test('CAFEDEMA'), 'förslagen BRGRDEMA och CAFEDEMA är giltiga koder');
{
  const s = server({});
  const a = await s.spelare('Anna');
  const l = await s.post('/van/lage', som(a));
  check(l.ok && l.oppna.length === 0 && !(await s.lager.get('s:' + DEMO)), 'utan DEMO: ingen demovän, inget konto');
}

// ---------- på
const s = server({ DEMO: '1', DEMO_KOD: DEMO, DEMO_NAMN: 'Demo Pizza', DEMO_STALLE: 'Demopizzerian' });
const anna = await s.spelare('Anna'), bo = await s.spelare('Bo');
await s.post('/van/token', som(anna, { token: tok('a') }));
await s.post('/van/token', som(bo, { token: tok('b') }));
// Bo har sitt ställe öppet och är senast inne – demovännen ska ändå stå först
await s.post('/van/lage', som(bo, { oppet: { stalle: 'Bos pizzeria', steg: 2, dag: 9 } }));
tid += 1000;
let l = await s.post('/van/lage', som(anna));
check(l.ok && l.oppna.length === 2 && l.oppna[0].kod === DEMO && l.oppna[0].stalle === 'Demopizzerian' && l.oppna[0].dag === 7 && l.oppna[0].namn === 'Demo Pizza' && l.oppna[0].van === false,
  `demovännen står först i öppna ställen (${JSON.stringify(l.oppna[0])})`);
const r0 = await s.lager.get('s:' + DEMO);
check(r0 && r0.tok === null && r0.n === 'Demo Pizza' && r0.h === 'ingen-inloggning', 'kontot finns, utan pushkod');
check((await s.post('/van/lage', { kod: DEMO, hemlig: hem() })).status === 403, 'ingen kan logga in på demokontot (403)');

// fraga → vänner direkt, ingen push
pushar.length = 0;
let r = await s.post('/van/fraga', som(anna, { van: DEMO.toLowerCase() }));
check(r.ok && r.vanner === true && r.van.kod === DEMO && r.van.inne === true && r.van.oppet?.stalle === 'Demopizzerian', 'fraga demovännen: ja direkt, inne med öppet ställe');
check(pushar.length === 0, 'ingen push vid förfrågan till demovännen');
l = await s.post('/van/lage', som(anna));
check(l.vanner.some((v) => v.kod === DEMO && v.inne) && l.oppna[0].kod === DEMO && l.oppna[0].van === true, 'demovännen i vänlistan (inne) och som vän först i öppna');
check((await s.lager.get('s:' + DEMO)).v.length === 0, 'demokontots egen vänlista växer inte');

// lagg (vänkoden skrivs in) → också direkt
r = await s.post('/van/lagg', som(bo, { van: DEMO }));
check(r.ok && r.van.kod === DEMO, 'lagg demokoden: vänner direkt');

// Annas online-push går till Bo (vän?) men aldrig till demovännen; lägg Anna och Bo som vänner och kom tillbaka
await s.post('/van/lagg', som(anna, { van: bo.kod }));
tid += 60 * 60 * 1000;   // en timme borta
pushar.length = 0;
await s.post('/van/lage', som(anna));
check(pushar.every((p) => p.token !== undefined && p.token !== null) && pushar.length === 1 && pushar[0].token === tok('b'), `online-push bara till Bo, aldrig till demovännen (${pushar.length})`);

// rummet
const rb = await s.logik.rumBehorig({ kod: anna.kod, hemlig: anna.hemlig, vard: DEMO, ip: 'x' });
check(rb.ok === false && rb.fel === 'demo' && rb.status === 409, 'rummet hos demovännen: «demo» (klienten kör demot lokalt)');
const rv = await s.logik.rumBehorig({ kod: anna.kod, hemlig: anna.hemlig, vard: bo.kod, ip: 'x' });
check(rv.ok === true, 'rummet hos en riktig vän fungerar som förut');

// ta bort demovännen
await s.post('/van/ta', som(anna, { van: DEMO }));
l = await s.post('/van/lage', som(anna));
check(!l.vanner.some((v) => v.kod === DEMO) && l.oppna[0].kod === DEMO && l.oppna[0].van === false, 'ta bort: inte vän längre, men står kvar först i öppna');

// blockera och anmäla demovännen: den försvinner ur ens vänlista men blockeras aldrig och syns kvar
await s.post('/van/fraga', som(anna, { van: DEMO }));
check((await s.post('/van/blockera', som(anna, { van: DEMO }))).ok, 'blockera demovännen: ok');
l = await s.post('/van/lage', som(anna));
check(!l.vanner.some((v) => v.kod === DEMO) && l.blockerade.length === 0 && l.oppna[0].kod === DEMO, 'demovännen blockeras aldrig: inte i blockerade, står kvar först i öppna');
check((await s.post('/van/fraga', som(anna, { van: DEMO }))).vanner === true, 'och går att bli vän med igen direkt');
check((await s.post('/van/anmal', som(anna, { van: DEMO, varfor: 'test' }))).ok && ![...s.lager.map.keys()].some((k) => k.startsWith('a:')), 'anmälan av demovännen: ok, men sparas inte och blockerar inte');
check((await s.post('/van/lage', som(anna))).oppna[0].kod === DEMO, 'demovännen står kvar först efter anmälan');
// gäst-rollen och nattspärren rör inte demot
const rg = await s.logik.rumBehorig({ kod: bo.kod, hemlig: bo.hemlig, vard: DEMO, ip: 'y' });
check(rg.fel === 'demo' && rg.status === 409, 'rummet hos demovännen är 409 demo även för icke-vänner');

// av igen (DEMO = "0"): kontot finns men syns inte
{
  const s2 = server({ DEMO: '0', DEMO_KOD: DEMO });
  const c = await s2.spelare('Cia');
  const l2 = await s2.post('/van/lage', som(c));
  check(l2.oppna.every((o) => o.kod !== DEMO), 'DEMO = "0": demovännen syns inte');
}

console.log(fel ? `DEMOTEST: ${fel} FEL` : 'DEMOTEST OK');
process.exit(fel ? 1 : 0);
