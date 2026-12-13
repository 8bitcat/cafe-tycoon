// Cafe Tycoon – servern (Cloudflare Worker + en SQLite-Durable Object + en cron, gratisnivån).
// Den gör en sak: kommer-tillbaka-push. Spelet (js/notify.js) skickar telefonens pushkod hit vid start och varje
// gång appen kommer fram. Har en telefon inte hörts av på 6 dagar skickas «Gästerna saknar ditt kaffe» – högst
// var 4:e dag, bara 17–19 i telefonens egen tid (aldrig 21–08), och inget alls efter 3 veckor. Inget konto, inget
// namn: bara pushkoden, språket, tidszonen och när appen senast öppnades.
//
//   POST /token {token, lang, tz, on}      → sparar/uppdaterar koden (tz = getTimezoneOffset i minuter), sedd = nu;
//                                            on: false (notiserna avstängda i spelet) → koden tas bort
//   POST /av {token}                       → tar bort koden (spelaren stängde av notiserna)
//   POST /test/plan {nyckel, nu?}          → vilka koder cronen skulle skicka till vid tiden `nu` (skickar inget)
//   POST /test/skicka {nyckel, token}      → skickar en push till en kod och svarar med Apples svar
//   POST /test/stada {nyckel, tokens:[]}   → tar bort testkoder
//   GET  /                                 → {ok, tjanst, koder}
// Hemligheter: APNS_KEY (Apples .p8), TEST_NYCKEL. Variabler: TEAM_ID, APNS_KEY_ID, TOPIC, SPELNAMN.
//
// Vänner och rum («Spela ihop», från D:\GamesProjects\tycoon-samspel): POST /van/… → Durable Object Vanner
// (src/vanner.js, kontraktet står där) och WebSocket GET /rum/<vardkod>?kod=…&hemlig=… → Durable Object Rum per värd
// (src/rum.js). Skicka ALDRIG /intern/… vidare till Vanner: den adressen litar på att anropet kommer från rum.js.
import { Vanner } from './demo.js';   // DEMO (Vanner med demovännen; utan DEMO = "1" beter den sig som vanner.js)
import { Rum, tillRum } from './rum.js';
export { Vanner, Rum };
import { DurableObject } from 'cloudflare:workers';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const TOKEN_RE = /^[0-9a-f]{64,200}$/i;
const H = 3600e3, DAG = 24 * H;
const TYST = 6 * DAG, MELLAN = 4 * DAG, SLUTA = 21 * DAG;

const TEXT = {
  sv: 'Gästerna saknar ditt kaffe. Öppna kaféet en dag till! ☕',
  en: 'The guests miss your coffee. Open the café for another day! ☕',
};
// telefonens lokala timme: tz = Date.getTimezoneOffset() (minuter, UTC − lokal)
const lokalTimme = (nu, tz) => new Date(nu - (tz || 0) * 60000).getUTCHours();

// ---------- APNs (samma upplägg som Santa Surfer, Knuffrakan och Earn Your Time) ----------
let jwt = null, jwtT = 0;
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function apnsJwt(env) {
  const s = Math.floor(Date.now() / 1000);
  if (jwt && s - jwtT < 50 * 60) return jwt;
  const pem = String(env.APNS_KEY || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const h = enc({ alg: 'ES256', kid: env.APNS_KEY_ID }), k = enc({ iss: env.TEAM_ID, iat: s });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${h}.${k}`));
  jwt = `${h}.${k}.${b64u(sig)}`; jwtT = s;
  return jwt;
}
async function skickaPush(env, token, body) {
  if (!env.APNS_KEY) return { status: 0, reason: 'ingen APNS_KEY' };
  const r = await fetch(`https://api.push.apple.com/3/device/${token}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await apnsJwt(env)}`, 'apns-topic': env.TOPIC, 'apns-push-type': 'alert', 'apns-priority': '5',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 6 * 3600), 'apns-collapse-id': 'tillbaka', 'content-type': 'application/json',
    },
    body: JSON.stringify({ aps: { alert: { title: 'Cafe Tycoon', body }, sound: 'default' }, typ: 'tillbaka' }),
  });
  if (r.status === 200) return { status: 200 };
  const f = await r.json().catch(() => ({}));
  return { status: r.status, reason: f.reason || '' };
}
const borta = (r) => r.status === 410 || /BadDeviceToken|DeviceTokenNotForTopic|Unregistered/.test(r.reason || '');

const hubOf = (env) => env.HUB.get(env.HUB.idFromName('hub'));
async function tillbaka(env, nu = Date.now()) {
  const hub = hubOf(env);
  const lista = await hub.plan(nu);
  const res = await Promise.all(lista.map((p) => skickaPush(env, p.token, TEXT[p.lang] || TEXT.en).catch((e) => ({ status: 0, reason: String(e) }))));
  await hub.skickat(lista.filter((p, i) => res[i].status === 200).map((p) => p.token), nu);
  const bort = lista.filter((p, i) => borta(res[i])).map((p) => p.token);
  if (bort.length) await hub.glom(bort);
  return { skickade: res.filter((r) => r.status === 200).length, borttagna: bort.length, fel: res.filter((r) => r.status !== 200 && !borta(r)).length };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname.startsWith('/van/')) return env.VANNER.get(env.VANNER.idFromName('alla')).fetch(req);
    if (url.pathname.startsWith('/rum/')) return tillRum(req, env);
    if (req.method === 'GET' && url.pathname === '/') return svar({ ok: true, tjanst: 'Cafe Tycoon', koder: await hubOf(env).antal() });
    if (req.method !== 'POST') return svar({ ok: false, fel: 'bara POST' }, 405);
    let d;
    try { d = await req.json(); } catch { return svar({ ok: false, fel: 'trasig JSON' }, 400); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return svar({ ok: false, fel: 'trasig JSON' }, 400);
    const hub = hubOf(env);
    if (url.pathname.startsWith('/test/')) {
      if (!env.TEST_NYCKEL || String(d.nyckel || '') !== env.TEST_NYCKEL) return svar({ ok: false, fel: 'fel nyckel' }, 403);
      if (url.pathname === '/test/plan') return svar({ ok: true, plan: (await hub.plan(+d.nu || Date.now())).map((p) => p.token) });
      if (url.pathname === '/test/skicka') {
        const tok = String(d.token || '');
        if (!TOKEN_RE.test(tok)) return svar({ ok: false, fel: 'token' }, 400);
        return svar({ ok: true, apple: await skickaPush(env, tok, TEXT.sv) });
      }
      if (url.pathname === '/test/stada') return svar({ ok: true, borttagna: await hub.glom((Array.isArray(d.tokens) ? d.tokens : []).map(String).filter((t) => TOKEN_RE.test(t))) });
      return svar({ ok: false, fel: 'okänd adress' }, 404);
    }
    const token = String(d.token || '');
    if (!TOKEN_RE.test(token)) return svar({ ok: false, fel: 'token' }, 400);
    if (url.pathname === '/token') {
      if (d.on === false) { await hub.glom([token]); return svar({ ok: true, av: true }); }
      const lang = d.lang === 'sv' ? 'sv' : 'en';
      const tz = Math.max(-840, Math.min(720, Math.round(+d.tz || 0)));
      await hub.spara(token, lang, tz, Date.now());
      return svar({ ok: true });
    }
    if (url.pathname === '/av') { await hub.glom([token]); return svar({ ok: true }); }
    return svar({ ok: false, fel: 'okänd adress' }, 404);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(tillbaka(env, ev.scheduledTime || Date.now())); },
};

// ---------- Hubben: pushkoderna i SQLite ----------
// koder  token, lang, tz (minuter), sedd (ms, senast appen öppnades), skickat (ms, senaste kom-tillbaka-push)
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS koder (token TEXT PRIMARY KEY, lang TEXT NOT NULL, tz INTEGER NOT NULL, sedd INTEGER NOT NULL, skickat INTEGER);
      CREATE INDEX IF NOT EXISTS koder_sedd ON koder (sedd);`);
  }
  antal() { return this.sql.exec('SELECT COUNT(*) AS n FROM koder').one().n; }
  spara(token, lang, tz, nu) {
    this.sql.exec(`INSERT INTO koder (token, lang, tz, sedd) VALUES (?, ?, ?, ?)
      ON CONFLICT(token) DO UPDATE SET lang = excluded.lang, tz = excluded.tz, sedd = excluded.sedd`, token, lang, tz, nu);
  }
  glom(tokens) { let n = 0; for (const t of tokens) n += this.sql.exec('DELETE FROM koder WHERE token = ?', t).rowsWritten; return n; }
  skickat(tokens, nu) { for (const t of tokens) this.sql.exec('UPDATE koder SET skickat = ? WHERE token = ?', nu, t); }
  // vilka som ska få en kom-tillbaka-push nu: tysta i 6–21 dagar, ingen push på 4 dagar, klockan 17–19 hos dem
  plan(nu) {
    // koder som varit tysta i mer än 3 veckor glöms helt (vi sparar inte mer än funktionen kräver)
    this.sql.exec('DELETE FROM koder WHERE sedd < ?', nu - SLUTA - 7 * DAG);
    return this.sql.exec('SELECT token, lang, tz FROM koder WHERE sedd < ? AND sedd > ? AND (skickat IS NULL OR skickat < ?) LIMIT 500',
      nu - TYST, nu - SLUTA, nu - MELLAN).toArray()
      .filter((r) => { const h = lokalTimme(nu, r.tz); return h >= 17 && h < 20; });
  }
}
