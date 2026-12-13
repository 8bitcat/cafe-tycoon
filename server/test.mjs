// Test mot den driftsatta servern (cafetycoon.8bitcat.io): sparar en påhittad pushkod, kollar cronens plan vid olika
// tider, skickar en push till den påhittade koden (Apple ska svara BadDeviceToken = nyckeln och JWT:n godtas, kod okänd)
// och städar bort koden. Nyckeln läses ur C:/Users/palss/.secrets/cafetycoon-test.txt och skrivs aldrig ut.
//   node server/test.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';

const URL = process.env.PP_SERVER || 'https://cafetycoon.8bitcat.io';
const nyckel = fs.readFileSync('C:/Users/palss/.secrets/cafetycoon-test.txt', 'utf8').trim();
const post = async (p, body) => { const r = await fetch(URL + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
let fel = 0;
const check = (ok, what) => { console.log((ok ? 'OK   ' : 'FEL  ') + what); if (!ok) fel++; };

const tok = crypto.randomBytes(32).toString('hex');
check((await post('/token', { token: 'xyz', lang: 'sv', tz: 0 })).status === 400, 'trasig kod nekas');
check((await post('/token', { token: tok, lang: 'sv', tz: 0 })).ok, 'koden sparas');
const g = await (await fetch(URL + '/')).json();
check(g.ok && g.koder >= 1, `GET / svarar (${g.koder} koder)`);
const dag = new Date(); dag.setUTCDate(dag.getUTCDate() + 7);
const vid = (h) => Date.UTC(dag.getUTCFullYear(), dag.getUTCMonth(), dag.getUTCDate(), h, 30);
check((await post('/test/plan', { nyckel, nu: Date.now() })).plan.includes(tok) === false, 'nyss sedd: ingen push');
check((await post('/test/plan', { nyckel, nu: vid(17) })).plan.includes(tok), 'tyst i 7 dagar, 17:30 hos telefonen: push');
check(!(await post('/test/plan', { nyckel, nu: vid(22) })).plan.includes(tok), 'tyst i 7 dagar, 22:30: ingen push (natt)');
check(!(await post('/test/plan', { nyckel, nu: vid(17) + 20 * 864e5 })).plan.includes(tok), 'tyst i 27 dagar: ingen push');
check((await post('/test/plan', { nyckel: 'fel', nu: vid(17) })).status === 403, 'fel testnyckel nekas');
const a = (await post('/test/skicka', { nyckel, token: tok })).apple;
check(a.status === 400 && a.reason === 'BadDeviceToken', `Apple godtar JWT:n (svar ${a.status} ${a.reason})`);
check((await post('/test/stada', { nyckel, tokens: [tok] })).borttagna === 1, 'testkoden städad');
console.log(fel ? `SERVERTEST UNDERKÄNT (${fel})` : 'SERVERTEST GODKÄNT');
process.exit(fel ? 1 : 0);
