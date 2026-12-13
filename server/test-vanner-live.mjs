// Vänner och rum mot den driftsatta servern (cafetycoon.8bitcat.io): två (tre) testspelare, lagg, lage med oppet,
// en riktig WebSocket till /rum/<värd> (värd + vän ansluter, meddelanden går fram åt båda hållen, en främling får 403)
// och till sist /van/glom på alla testspelare. Inga pushkoder sätts, så ingen push går ut.
//   node server/test-vanner-live.mjs
import crypto from 'node:crypto';
import https from 'node:https';
import fs from 'node:fs';

const BAS = process.env.CT_SERVER || 'https://cafetycoon.8bitcat.io';
const NYCKEL = fs.readFileSync('C:/Users/palss/.secrets/cafetycoon-test.txt', 'utf8').trim();   // skrivs aldrig ut
const DEMO = 'CAFEDEMA';
const WSBAS = BAS.replace(/^http/, 'ws');
const post = async (p, body) => { const r = await fetch(BAS + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
let fel = 0;
const check = (ok, what) => { console.log((ok ? 'OK   ' : 'FEL  ') + what); if (!ok) fel++; };
const ny = async (namn) => { const hemlig = crypto.randomBytes(16).toString('hex'); const r = await post('/van/ny', { hemlig, namn, sprak: 'sv' }); return { kod: r.kod, hemlig, namn }; };
const som = (s, d = {}) => ({ kod: s.kod, hemlig: s.hemlig, ...d });
const rumUrl = (vard, s) => `${WSBAS}/rum/${vard}?kod=${s.kod}&hemlig=${s.hemlig}`;

// öppnar en WebSocket och samlar meddelandena
function ansluta(url) {
  return new Promise((ok, nej) => {
    const ws = new WebSocket(url), m = [];
    ws.m = m; ws.vanta = (fn, ms = 5000) => new Promise((klar, inte) => {
      const t0 = Date.now(), titta = () => { const x = m.find(fn); if (x) return klar(x); if (Date.now() - t0 > ms) return inte(new Error('väntade förgäves')); setTimeout(titta, 50); };
      titta();
    });
    ws.onmessage = (e) => m.push(JSON.parse(e.data));
    ws.onopen = () => ok(ws);
    ws.onerror = () => nej(new Error('ws-fel'));
  });
}
// statuskoden för ett WebSocket-handslag (WebSocket i Node visar den inte)
function handslag(url) {
  return new Promise((ok) => {
    const u = new URL(url.replace(/^ws/, 'http'));
    const req = https.request(u, { headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64') } });
    req.on('response', (r) => { r.resume(); ok(r.statusCode); });
    req.on('upgrade', (r, s) => { s.destroy(); ok(101); });
    req.on('error', () => ok(0));
    req.end();
  });
}

const a = await ny('TestAnna'), b = await ny('TestBo'), c = await ny('TestCia'), e = await ny('TestEd');
const alla = [a, b, c, e];
const anmIds = [];
try {
  check(/^[A-HJ-NP-Z2-9]{8}$/.test(a.kod) && /^[A-HJ-NP-Z2-9]{8}$/.test(b.kod), `/van/ny två gånger (${a.kod}, ${b.kod})`);
  const l0 = await post('/van/lagg', som(a, { van: b.kod }));
  check(l0.ok && l0.van.kod === b.kod, '/van/lagg');
  await post('/van/lage', som(b, { oppet: { stalle: 'Bos Pizza', steg: 2, dag: 7 } }));
  const l = await post('/van/lage', som(a, { oppet: { stalle: 'Annas Pizza', steg: 1, dag: 3 } }));
  const bo = l.oppna?.find((o) => o.kod === b.kod);
  check(l.ok && l.vanner[0]?.inne === true && l.vanner[0]?.oppet?.stalle === 'Bos Pizza' && bo?.van === true && bo.stalle === 'Bos Pizza' && bo.dag === 7,
    '/van/lage med oppet: Bo inne, öppen och först i oppna');
  check(!l.oppna.some((o) => o.kod === a.kod), 'oppna: inte sig själv');
  check(l.oppna[0]?.kod === DEMO && l.dold === false && Array.isArray(l.blockerade), `demovännen ${DEMO} först i oppna; dold och blockerade finns i svaret`);
  check((await handslag(rumUrl(DEMO, a))) === 409, 'rum hos demovännen → 409 (demo)');
  check((await handslag(rumUrl(a.kod, b))) === 409, 'rum: vän före värden → 409 (stangt)');
  const vard = await ansluta(rumUrl(a.kod, a));
  const hej = await vard.vanta((x) => x.t === 'hej');
  check(hej.vard === a.kod, 'rum: värden ansluter och får hej');
  const van = await ansluta(rumUrl(a.kod, b));
  const inn = await vard.vanta((x) => x.t === 'in');
  check(inn.kod === b.kod && inn.namn === 'TestBo' && inn.roll === 'van', 'rum: vännen ansluter, värden får {t:in, roll:van}');
  vard.send(JSON.stringify({ t: 'bord', n: 4 }));
  check((await van.vanta((x) => x.t === 'bord')).n === 4, 'rum: värd → vän går fram');
  van.send(JSON.stringify({ t: 'bestall', pizza: 'margherita' }));
  const best = await vard.vanta((x) => x.t === 'bestall');
  check(best.pizza === 'margherita' && best.fran === b.kod && best.roll === 'van', 'rum: vän → värd med fran och roll');
  // främlingen Cia kommer in som gast medan Anna är inne och har öppet
  const gast = await ansluta(rumUrl(a.kod, c));
  const ghej = await gast.vanta((x) => x.t === 'hej');
  const gin = await vard.vanta((x) => x.t === 'in' && x.kod === c.kod);
  check(gin.roll === 'gast' && ghej.alla.some((x) => x.kod === c.kod && x.roll === 'gast'), 'rum: främling kommer in som gast när värden har öppet');
  gast.send(JSON.stringify({ t: 'titta', roll: 'van' }));
  check((await vard.vanta((x) => x.t === 'titta')).roll === 'gast', 'rum: gästens meddelande får roll gast (går inte att förfalska)');
  gast.close();
  // dold: främlingen ser inte stället och kommer inte in, vännen gör det
  check((await post('/van/dold', som(a, { dold: true }))).dold === true, '/van/dold');
  check(!(await post('/van/lage', som(c))).oppna.some((o) => o.kod === a.kod) && (await post('/van/lage', som(b))).oppna.some((o) => o.kod === a.kod), 'dold: syns inte för främling, syns för vän');
  check((await handslag(rumUrl(a.kod, c))) === 403, 'rum: främling hos dold värd → 403');
  check((await post('/van/lage', som(a, { oppet: { stalle: 'Annas Pizza', steg: 1, dag: 3 } }))).dold === true, 'lage: dold true');
  await post('/van/dold', som(a, { dold: false }));
  // blockera: Cia blockeras och ser inte Anna, kommer inte in, får okand
  check((await post('/van/blockera', som(a, { van: c.kod }))).ok, '/van/blockera');
  check(!(await post('/van/lage', som(c))).oppna.some((o) => o.kod === a.kod) && (await post('/van/fraga', som(c, { van: a.kod }))).fel === 'okand', 'blockerad: ser inte stället, fraga → okand');
  check((await handslag(rumUrl(a.kod, c))) === 403, 'rum: blockerad → 403');
  check((await post('/van/lage', som(a, { oppet: { stalle: 'Annas Pizza', steg: 1, dag: 3 } }))).blockerade.some((x) => x.kod === c.kod), 'lage: blockerade');
  check((await post('/van/avblockera', som(a, { van: c.kod }))).ok && (await handslag(rumUrl(a.kod, c))) === 101, '/van/avblockera: in som gast igen');
  // anmäl: Ed anmäler Cia
  check((await post('/van/anmal', som(e, { van: c.kod, varfor: 'livetest – städas direkt' }))).ok, '/van/anmal');
  const lista = await (await fetch(`${BAS}/van/anmalningar?nyckel=${NYCKEL}`)).json();
  const min = lista.anmalningar?.find((x) => x.av === e.kod && x.van === c.kod);
  if (min) anmIds.push(min.id);
  check(!!min && min.vanNamn === 'TestCia' && min.varfor === 'livetest – städas direkt', 'GET /van/anmalningar visar anmälan');
  check((await fetch(`${BAS}/van/anmalningar?nyckel=fel`)).status === 403, 'GET /van/anmalningar med fel nyckel → 403');
  check((await post('/van/lage', som(e))).blockerade.some((x) => x.kod === c.kod), 'anmälan blockerar');
  check((await post('/van/token', som(e, { tz: -60 }))).ok && (await post('/van/token', som(e, { tz: 'x' }))).fel === 'tz', '/van/token med tz');
  check((await handslag(`${WSBAS}/rum/${a.kod}?kod=${b.kod}&hemlig=${'0'.repeat(32)}`)) === 403, 'rum: fel hemlighet → 403');
  vard.close(1000);
  await van.vanta((x) => x.t === 'stangt');
  check(true, 'rum: värden går → vännen får {t:stangt}');
  van.close();
} catch (e) { check(false, 'undantag: ' + e.message); }
if (anmIds.length) check((await post('/van/anmalningar/stada', { nyckel: NYCKEL, id: anmIds })).borttagna === anmIds.length, 'testanmälan städad');
for (const s of alla) check((await post('/van/glom', som(s))).ok, `städat ${s.namn}`);
check((await post('/van/lage', som(a))).status === 403, 'testspelarna är borta');
console.log(fel ? `LIVETEST UNDERKÄNT (${fel})` : 'LIVETEST GODKÄNT');
process.exit(fel ? 1 : 0);
