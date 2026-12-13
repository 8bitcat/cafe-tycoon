// Vänner, vänförfrågningar, «öppna ställen», blockering, anmälan och push – ett enda Durable Object (Vanner, namnet
// 'alla'). Förlaga: Moon Dust (server/src/vanner.js). Helt utan spelspecifik kod så att andra spel (Café Tycoon,
// Burger …) kan kopiera filen (och apns.js, texter.js, minne.js, rum.js) rakt av: spelets namn kommer från
// env.SPELNAMN, standardnamnet från env.STANDARDNAMN, testnyckeln från env.TEST_NYCKEL.
//
// Allt är POST med JSON till /van/… och svaret är { ok: true, … } eller { ok: false, fel }.
// En spelare är en vänkod (8 tecken ur KOD_TECKEN, servern väljer) och en hemlighet (32 hex, telefonen väljer och
// behåller; servern sparar bara dess SHA-256). Alla adresser utom /van/ny kräver { kod, hemlig }; fel 'nyckel' (403).
//   /van/ny     { hemlig, namn, sprak }            → { kod }
//   /van/lage   { namn?, sprak?, oppet? }          → { namn, dold, vanner, fragor, blockerade, oppna, skickade }
//               oppet = { stalle, steg, dag } när spelarens ställe är öppet för besök, annars null (saknas = null).
//               vanner = [{ kod, namn, inne, oppet }], fragor = inkommande vänförfrågningar [{ kod, namn }],
//               blockerade = de jag har blockerat [{ kod, namn }], dold = mitt val i /van/dold,
//               oppna = alla som är inne och har oppet, utom en själv, vänner först, högst MAX_OPPNA:
//               [{ kod, namn, stalle, steg, dag, van }]. Blockerade (åt något håll) syns aldrig; en dold spelare
//               syns bara för sina vänner. Appen anropar lage var ~60 s; «inne» = senaste lage inom INNE_MS.
//               Sidoeffekt: var spelaren INTE inne de senaste BORTA_MS och blir inne nu → push «{namn} är online i
//               {spel}» till vännerna som inte själva är inne (högst en per ONLINE_MS per vän och mottagare).
//   /van/lagg   { van }   → { van: { kod, namn, inne, oppet } }   vänner åt båda hållen direkt (koden delas med flit).
//               fel: 'kod' (trasig), 'sig', 'okand' (finns inte, eller van har blockerat mig), 'full', 'manga'
//   /van/fraga  { van }   → { van, vanner: true }  om vi redan är vänner eller van redan har frågat mig (då blir vi
//               vänner direkt), annars { skickad: true } och push «{namn} vill bli din vän i {spel}» till van (bara
//               första gången). fel som lagg, plus 'manga' (mer än GRANS_FRAGA per dygn) och 'fulla' (van har
//               MAX_FRAGOR obesvarade). lagg/fraga mot någon jag själv blockerat tar bort min blockering.
//   /van/neka   { van }   tar bort den inkommande förfrågan från van
//   /van/ta     { van }   tar bort vänskapen (och förfrågningar) åt båda hållen
//   /van/blockera   { van }            som ta, och van hamnar i min lista b: van får 'okand' på lagg/fraga mot mig,
//                                      vi ser inte varandra i oppna och kommer inte in i varandras rum. fel 'kod',
//                                      'sig', 'okand'
//   /van/avblockera { van }            tar bort van ur b
//   /van/anmal  { van, varfor }        sparar en anmälan (varfor högst 200 tecken, rensas som namn) och blockerar som
//                                      /van/blockera. fel som blockera, plus 'manga' (mer än GRANS_ANMAL per dygn)
//   /van/dold   { dold: bool }  → { dold }   dold = syns inte i oppna för främlingar och främlingar kommer inte in
//   /van/token  { token?, tz? }        telefonens pushkod (hex från APNs; token: null tar bort den) och tidszonen
//                                      (getTimezoneOffset i minuter). fel 'token', 'tz'
//   /van/glom   {}                     tar bort allt om spelaren
// Pushen har { typ: 'online' | 'fraga', kod: <avsändarens vänkod> } bredvid aps, så att appen kan öppna rätt vy.
// Ingen push 21:00–08:00 i mottagarens lokala tid (tz från /van/token, annars UTC+1): den hoppas över, köas inte.
// Läsa anmälningarna (TEST_NYCKEL):
//   GET  /van/anmalningar?nyckel=…            → { anmalningar: [{ id, av, van, vanNamn, varfor, t }] }  senaste 100
//   POST /van/anmalningar/stada { nyckel, id: [id] } → { borttagna }   (för testerna)
// Internt (bara från rum.js via Workern, aldrig från nätet – index.js skickar bara /van/… hit):
//   /intern/rum { kod, hemlig, vard, ip } → { ok, namn, vard: bool, roll: 'vard'|'van'|'gast' } eller
//               { ok: false, fel: 'nyckel'|'inte-van'|'manga', status }
//
// Lagringen (Durable Objects KV-lagring; SQLite på gratisnivån):
//   s:<kod> = { h, n, sp, tok, tz, v, f, b, d, s, po, fq, aq }
//     h = hemlighetens SHA-256, n = namn, sp = språk, tok = pushkod eller null, tz = tidszon, v = vännernas koder,
//     f = koderna som frågat mig, b = koderna jag blockerat, d = dold, s = senast inne (sparas högst var SEDD_SKRIV
//     ms, så att online-regeln håller även när objektet somnat), po = { mottagare: tid } för online-pushen,
//     fq / aq = { d: dygn, n } förfrågningar / anmälningar i dag.
//   t:<pushkod> = kod (en telefon hör till en kod).
//   a:<tid>:<anmälarens kod> = { av, van, vanNamn, varfor, t }   anmälningarna
// Vem som är inne och vilket ställe hen har öppet ligger bara i minnet.
import { skickaPush } from './apns.js';
import { text, SPRAKEN } from './texter.js';

export const KOD_TECKEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';           // inga I, O, 0, 1
export const KOD_RE = /^[A-HJ-NP-Z2-9]{8}$/;
const HEM_RE = /^[0-9a-f]{32}$/, TOKEN_RE = /^[0-9a-f]{64,200}$/i;
const S = 1000, MIN = 60 * S, TIMME = 60 * MIN, DYGN = 24 * TIMME;
export const MAX_VANNER = 50, MAX_FRAGOR = 50, MAX_OPPNA = 30;
export const INNE_MS = 150 * S;                                        // så länge räknas man som inne efter /van/lage
export const BORTA_MS = 20 * MIN;                                      // borta så här länge → online-push när man kommer
export const ONLINE_MS = 3 * TIMME;                                    // högst en online-push per vän och mottagare
export const SEDD_SKRIV = 5 * MIN;                                     // hur ofta «senast inne» skrivs till lagringen
export const GRANS_FRAGA = 20;                                         // vänförfrågningar per spelare och dygn
export const GRANS_ANMAL = 20;                                         // anmälningar per spelare och dygn
export const MAX_BLOCK = 200;                                          // blockerade per spelare (den äldsta faller bort)
export const TYST = [21, 8];                                           // ingen push 21:00–08:00 i mottagarens tid
const MAXKROPP = 4000;
// [högst, per ms], i minnet: ip = allt från en adress · ny = nya koder · lagg = försök att lägga till · rum = in i rum
export const GRANS = { ip: [3000, TIMME], ny: [10, TIMME], lagg: [20, TIMME], rum: [300, TIMME] };

const STYRTECKEN = /[\u0000-\u001f\u007f-\u009f\u200b\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g;
export function rentNamn(nm, reserv = '', max = 16) {
  const s = typeof nm === 'string' ? nm.replace(STYRTECKEN, '').trim().slice(0, max).replace(/[\ud800-\udbff]$/, '').trim() : '';
  return s || reserv;
}

export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const tvattaKod = (k) => String(k ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const sprakOk = (s) => { const k = String(s ?? '').slice(0, 2).toLowerCase(); return SPRAKEN.includes(k) ? k : null; };
const heltal = (x, max) => { const n = Math.floor(Number(x)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };

export function nyKod() {
  const b = new Uint8Array(8); crypto.getRandomValues(b);
  return [...b].map((x) => KOD_TECKEN[x % 32]).join('');
}

// oppet från appen → { stalle, steg, dag } eller null
function rentOppet(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  return { stalle: rentNamn(o.stalle, '', 24), steg: heltal(o.steg, 9999), dag: heltal(o.dag, 1e7) };
}

/**
 * Logiken, utan Cloudflare: lager = Durable Objects lagring (get, put, delete, list; get och put tar också flera
 * nycklar), env = { SPELNAMN, STANDARDNAMN, TEST_NYCKEL, APNS_KEY, APNS_KEY_ID, TEAM_ID, TOPIC }. Testerna ger en
 * Map-lagring, en egen klocka och en egen push (skicka(env, token, meddelande) → { status, glom }).
 */
export class VanLogik {
  constructor(lager, env = {}, klocka = () => Date.now(), skicka = skickaPush) {
    this.lager = lager; this.env = env; this.nu = klocka; this.skicka = skicka;
    this.inne = new Map();                                             // kod → { t, n, oppet, dold, b }
    this.hinkar = new Map();                                           // gränsens nyckel → { n, slut }
  }
  get spel() { return this.env.SPELNAMN || 'Game'; }
  get reserv() { return this.env.STANDARDNAMN || 'Player'; }

  tillat(nyckel, [max, ms]) {
    const nu = this.nu();
    if (this.hinkar.size > 20000) for (const [k, h] of this.hinkar) if (h.slut <= nu) this.hinkar.delete(k);
    let h = this.hinkar.get(nyckel);
    if (!h || h.slut <= nu) { h = { n: 0, slut: nu + ms }; this.hinkar.set(nyckel, h); }
    if (h.n >= max) return false;
    h.n++;
    return true;
  }
  // räknare per dygn i spelarens post (håller även när objektet startat om): falt = 'fq' | 'aq'
  dygnsgrans(r, falt, max) {
    const dygn = Math.floor(this.nu() / DYGN);
    if (!r[falt] || r[falt].d !== dygn) r[falt] = { d: dygn, n: 0 };
    if (r[falt].n >= max) return false;
    r[falt].n++;
    return true;
  }

  async svara(req) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), vag = url.pathname, ip = req.headers.get('cf-connecting-ip') || 'lokal';
    if (req.method === 'GET' && vag === '/van/anmalningar') {
      if (!this.env.TEST_NYCKEL || url.searchParams.get('nyckel') !== this.env.TEST_NYCKEL) return svar({ ok: false, fel: 'nyckel' }, 403);
      const lista = await this.lager.list({ prefix: 'a:', reverse: true, limit: 100 });
      return svar({ ok: true, anmalningar: [...lista].map(([id, a]) => ({ id, ...a })) });
    }
    if (req.method !== 'POST') return svar({ ok: false, fel: 'post' }, 405);
    if (vag !== '/intern/rum' && !this.tillat('ip:' + ip, GRANS.ip)) return svar({ ok: false, fel: 'manga' }, 429);
    const kropp = await req.text();
    if (kropp.length > MAXKROPP) return svar({ ok: false, fel: 'stor' }, 413);
    let d; try { d = JSON.parse(kropp); } catch { return svar({ ok: false, fel: 'json' }, 400); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return svar({ ok: false, fel: 'json' }, 400);
    if (vag === '/intern/rum') return svar(await this.rumBehorig(d));
    if (vag === '/van/ny') return this.ny(d, ip);
    if (vag === '/van/anmalningar/stada') return this.stadaAnmalningar(d);
    const jag = await this.auth(d);
    if (!jag) return svar({ ok: false, fel: 'nyckel' }, 403);
    switch (vag) {
      case '/van/lage': return this.lage(jag, d);
      case '/van/lagg': return this.lagg(jag, d);
      case '/van/fraga': return this.fraga(jag, d);
      case '/van/neka': return this.neka(jag, d);
      case '/van/ta': return this.ta(jag, d);
      case '/van/blockera': return this.blockera(jag, d);
      case '/van/avblockera': return this.avblockera(jag, d);
      case '/van/anmal': return this.anmal(jag, d);
      case '/van/dold': return this.dold(jag, d);
      case '/van/token': return this.token(jag, d);
      case '/van/glom': return this.glom(jag);
      default: return svar({ ok: false, fel: 'adress' }, 404);
    }
  }

  // kod + hemlighet → { kod, r } eller null
  async auth(d) {
    const kod = tvattaKod(d.kod), hem = String(d.hemlig ?? '');
    if (!KOD_RE.test(kod) || !HEM_RE.test(hem)) return null;
    const r = await this.lager.get('s:' + kod);
    if (!r || r.h !== (await sha(hem))) return null;
    return { kod, r: fyll(r) };
  }

  async ny(d, ip) {
    const hem = String(d.hemlig ?? '');
    if (!HEM_RE.test(hem)) return svar({ ok: false, fel: 'hemlig' }, 400);
    if (!this.tillat('ny:' + ip, GRANS.ny)) return svar({ ok: false, fel: 'manga' }, 429);
    let kod = '';
    for (let i = 0; i < 6 && !kod; i++) { const k = nyKod(); if (!(await this.lager.get('s:' + k))) kod = k; }
    if (!kod) return svar({ ok: false, fel: 'kod' }, 503);
    await this.lager.put('s:' + kod, fyll({ h: await sha(hem), n: rentNamn(d.namn, this.reserv), sp: sprakOk(d.sprak) || 'en', tok: null, s: 0, d: false }));
    return svar({ ok: true, kod });
  }

  // poster för en lista koder; de som försvunnit tas bort ur listan (fält 'v', 'f' eller 'b' i jag.r) → [{ kod, r }]
  async poster(jag, falt) {
    const koder = jag.r[falt], nycklar = koder.map((k) => 's:' + k);
    const p = nycklar.length ? await this.lager.get(nycklar) : new Map();
    const ut = [];
    for (const k of koder) { const r = p.get('s:' + k); if (r) ut.push({ kod: k, r: fyll(r) }); }
    if (ut.length !== koder.length) { jag.r[falt] = ut.map((x) => x.kod); await this.lager.put('s:' + jag.kod, jag.r); }
    return ut;
  }
  arInne(kod) { const p = this.inne.get(kod); return !!p && this.nu() - p.t < INNE_MS; }
  syns(kod, r) {
    const inne = this.arInne(kod);
    return { kod, namn: r.n, inne, oppet: inne ? this.inne.get(kod).oppet || null : null };
  }
  // minnets bild av spelaren (dold och blockeringar) följer posten direkt, inte först vid nästa lage
  minne(kod, r) { const p = this.inne.get(kod); if (p) { p.dold = !!r.d; p.b = [...r.b]; p.n = r.n; } }
  // mottagarens lokala klocka 21–08: ingen push (tz = getTimezoneOffset i minuter; saknas den räknas UTC+1)
  tyst(r) {
    const tz = Number.isFinite(r.tz) ? r.tz : -60;
    const h = new Date(this.nu() - tz * MIN).getUTCHours();
    return h >= TYST[0] || h < TYST[1];
  }

  async lage(jag, d) {
    const nu = this.nu(), r = jag.r;
    const namn = d.namn !== undefined ? rentNamn(d.namn, this.reserv) : null, sp = sprakOk(d.sprak);
    const forra = Math.max(this.inne.get(jag.kod)?.t || 0, r.s || 0);
    const kommer = nu - forra >= BORTA_MS;
    let skriv = false;
    if (namn && namn !== r.n) { r.n = namn; skriv = true; }
    if (sp && sp !== r.sp) { r.sp = sp; skriv = true; }
    if (nu - (r.s || 0) >= SEDD_SKRIV) { r.s = nu; skriv = true; }
    if (this.inne.size > 20000) for (const [k, p] of this.inne) if (nu - p.t >= INNE_MS) this.inne.delete(k);
    this.inne.set(jag.kod, { t: nu, n: r.n, oppet: rentOppet(d.oppet), dold: !!r.d, b: [...r.b] });

    const vanner = await this.vannerAv(jag);
    let skickade = 0;
    if (kommer && vanner.length) {
      // vänner som inte själva är inne, inte har natt och inte fått en online-push om mig de senaste ONLINE_MS
      for (const [k, t] of Object.entries(r.po)) if (nu - t >= ONLINE_MS) delete r.po[k];
      const till = vanner.filter((v) => !this.arInne(v.kod) && v.r.tok && !r.po[v.kod] && !this.tyst(v.r));
      for (const v of till) r.po[v.kod] = nu;
      if (till.length) skriv = true;
      if (skriv) { await this.lager.put('s:' + jag.kod, r); skriv = false; }
      skickade = await this.pusha(jag, till, 'online', 30 * MIN);
    }
    if (skriv) await this.lager.put('s:' + jag.kod, r);

    const fragor = (await this.poster(jag, 'f')).map((x) => ({ kod: x.kod, namn: x.r.n }));
    const blockerade = (await this.poster(jag, 'b')).map((x) => ({ kod: x.kod, namn: x.r.n }));
    const mina = new Set(r.v), sparr = new Set(r.b), oppna = [];
    for (const [k, p] of this.inne) {
      if (k === jag.kod || !p.oppet || nu - p.t >= INNE_MS || sparr.has(k) || (p.b || []).includes(jag.kod)) continue;
      const van = mina.has(k);
      if (p.dold && !van) continue;
      oppna.push({ k, p, van });
    }
    oppna.sort((a, b) => (b.van - a.van) || (b.p.t - a.p.t));
    return svar({
      ok: true, namn: r.n, dold: !!r.d, skickade,
      vanner: vanner.map((v) => this.syns(v.kod, v.r)),
      fragor, blockerade,
      oppna: oppna.slice(0, MAX_OPPNA).map(({ k, p, van }) => ({ kod: k, namn: p.n, ...p.oppet, van })),
    });
  }
  vannerAv(jag) { return this.poster(jag, 'v'); }

  // gemensamt för lagg, fraga, blockera och anmal: kontrollerar koden → { van, r } eller ett felsvar.
  // Har van blockerat mig svarar det 'okand', så att blockeringen inte märks (spar = true: gäller inte blockera/anmal).
  async annan(jag, d, spar = true) {
    const van = tvattaKod(d.van);
    if (!KOD_RE.test(van)) return { fel: svar({ ok: false, fel: 'kod' }, 400) };
    if (van === jag.kod) return { fel: svar({ ok: false, fel: 'sig' }, 400) };
    const r = await this.lager.get('s:' + van);
    if (!r || (spar && (r.b || []).includes(jag.kod))) return { fel: svar({ ok: false, fel: 'okand' }, 404) };
    return { van, r: fyll(r) };
  }
  // lagg/fraga mot någon jag själv har blockerat = jag ångrar blockeringen
  avsparra(jag, van) { if (jag.r.b.includes(van)) { jag.r.b = jag.r.b.filter((k) => k !== van); this.minne(jag.kod, jag.r); } }
  // gör jag och van till vänner (och stryker förfrågningar åt båda hållen). → felsvar eller null
  async blivanner(jag, van, r) {
    if (!jag.r.v.includes(van)) {
      if (jag.r.v.length >= MAX_VANNER || (r.v.length >= MAX_VANNER && !r.v.includes(jag.kod))) return svar({ ok: false, fel: 'full' }, 409);
      jag.r.v.push(van);
    }
    if (!r.v.includes(jag.kod)) r.v.push(jag.kod);
    jag.r.f = jag.r.f.filter((k) => k !== van); r.f = r.f.filter((k) => k !== jag.kod);
    await this.lager.put({ ['s:' + jag.kod]: jag.r, ['s:' + van]: r });
    return null;
  }

  async lagg(jag, d) {
    if (!this.tillat('lagg:' + jag.kod, GRANS.lagg)) return svar({ ok: false, fel: 'manga' }, 429);
    const a = await this.annan(jag, d);
    if (a.fel) return a.fel;
    this.avsparra(jag, a.van);
    const fel = await this.blivanner(jag, a.van, a.r);
    return fel || svar({ ok: true, van: this.syns(a.van, a.r) });
  }

  async fraga(jag, d) {
    const a = await this.annan(jag, d);
    if (a.fel) return a.fel;
    const { van, r } = a;
    this.avsparra(jag, van);
    if (jag.r.v.includes(van) || jag.r.f.includes(van)) {               // redan vänner, eller van har frågat mig
      const fel = await this.blivanner(jag, van, r);
      return fel || svar({ ok: true, van: this.syns(van, r), vanner: true });
    }
    if (r.f.includes(jag.kod)) { await this.lager.put('s:' + jag.kod, jag.r); return svar({ ok: true, skickad: true }); }
    if (r.f.length >= MAX_FRAGOR) return svar({ ok: false, fel: 'fulla' }, 409);
    if (r.v.length >= MAX_VANNER || jag.r.v.length >= MAX_VANNER) return svar({ ok: false, fel: 'full' }, 409);
    if (!this.dygnsgrans(jag.r, 'fq', GRANS_FRAGA)) return svar({ ok: false, fel: 'manga' }, 429);
    r.f.push(jag.kod);
    await this.lager.put({ ['s:' + jag.kod]: jag.r, ['s:' + van]: r });
    await this.pusha(jag, [{ kod: van, r }], 'fraga', 24 * TIMME);    // inte på mottagarens natt (pusha)
    return svar({ ok: true, skickad: true });
  }

  async neka(jag, d) {
    const van = tvattaKod(d.van);
    if (!KOD_RE.test(van)) return svar({ ok: false, fel: 'kod' }, 400);
    if (jag.r.f.includes(van)) { jag.r.f = jag.r.f.filter((k) => k !== van); await this.lager.put('s:' + jag.kod, jag.r); }
    return svar({ ok: true });
  }

  // tar bort vänskap och förfrågningar åt båda hållen; blockera = true lägger också van i min lista b
  async skilj(jag, van, r, blockera) {
    jag.r.v = jag.r.v.filter((k) => k !== van); jag.r.f = jag.r.f.filter((k) => k !== van);
    if (blockera && !jag.r.b.includes(van)) { jag.r.b.push(van); if (jag.r.b.length > MAX_BLOCK) jag.r.b.shift(); }
    const ut = { ['s:' + jag.kod]: jag.r };
    if (r) { r.v = r.v.filter((k) => k !== jag.kod); r.f = r.f.filter((k) => k !== jag.kod); ut['s:' + van] = r; }
    await this.lager.put(ut);
    this.minne(jag.kod, jag.r);
  }

  async ta(jag, d) {
    const van = tvattaKod(d.van);
    if (!KOD_RE.test(van)) return svar({ ok: false, fel: 'kod' }, 400);
    const r = await this.lager.get('s:' + van);
    await this.skilj(jag, van, r ? fyll(r) : null, false);
    return svar({ ok: true });
  }

  async blockera(jag, d) {
    const a = await this.annan(jag, d, false);
    if (a.fel) return a.fel;
    await this.skilj(jag, a.van, a.r, true);
    return svar({ ok: true });
  }

  async avblockera(jag, d) {
    const van = tvattaKod(d.van);
    if (!KOD_RE.test(van)) return svar({ ok: false, fel: 'kod' }, 400);
    if (jag.r.b.includes(van)) { this.avsparra(jag, van); await this.lager.put('s:' + jag.kod, jag.r); }
    return svar({ ok: true });
  }

  // anmälan: sparas under a:<tid>:<min kod> (läses med GET /van/anmalningar) och blockerar sedan som /van/blockera
  async anmal(jag, d) {
    const a = await this.annan(jag, d, false);
    if (a.fel) return a.fel;
    if (!this.dygnsgrans(jag.r, 'aq', GRANS_ANMAL)) return svar({ ok: false, fel: 'manga' }, 429);
    const nu = this.nu();
    await this.lager.put('a:' + nu + ':' + jag.kod, { av: jag.kod, van: a.van, vanNamn: a.r.n, varfor: rentNamn(d.varfor, '', 200), t: nu });
    await this.skilj(jag, a.van, a.r, true);
    return svar({ ok: true });
  }
  // POST /van/anmalningar/stada { nyckel, id: [nycklar] } – bara för testerna (TEST_NYCKEL)
  async stadaAnmalningar(d) {
    if (!this.env.TEST_NYCKEL || d.nyckel !== this.env.TEST_NYCKEL) return svar({ ok: false, fel: 'nyckel' }, 403);
    const id = (Array.isArray(d.id) ? d.id : []).map(String).filter((k) => /^a:\d+:[A-Z0-9]{8}$/.test(k)).slice(0, 100);
    return svar({ ok: true, borttagna: id.length ? await this.lager.delete(id) : 0 });
  }

  async dold(jag, d) {
    jag.r.d = d.dold === true;
    await this.lager.put('s:' + jag.kod, jag.r);
    this.minne(jag.kod, jag.r);
    return svar({ ok: true, dold: jag.r.d });
  }

  async token(jag, d) {
    let andrad = false;
    if (d.tz !== undefined && d.tz !== null) {
      const tz = Math.round(Number(d.tz));
      if (!Number.isFinite(tz) || tz < -840 || tz > 720) return svar({ ok: false, fel: 'tz' }, 400);
      if (jag.r.tz !== tz) { jag.r.tz = tz; andrad = true; }
    }
    if (d.token !== undefined) {
      const ny = d.token === null ? null : String(d.token).toLowerCase();
      if (ny !== null && !TOKEN_RE.test(ny)) return svar({ ok: false, fel: 'token' }, 400);
      if (jag.r.tok !== ny) {
        if (jag.r.tok) await this.lager.delete('t:' + jag.r.tok);
        if (ny) {
          const annan = await this.lager.get('t:' + ny);                // samma telefon hade en annan kod förut
          if (annan && annan !== jag.kod) { const r = await this.lager.get('s:' + annan); if (r && r.tok === ny) { r.tok = null; await this.lager.put('s:' + annan, r); } }
          await this.lager.put('t:' + ny, jag.kod);
        }
        jag.r.tok = ny; andrad = true;
      }
    }
    if (andrad) await this.lager.put('s:' + jag.kod, jag.r);
    return svar({ ok: true });
  }

  async glom(jag) {
    for (const v of await this.vannerAv(jag)) { v.r.v = v.r.v.filter((k) => k !== jag.kod); await this.lager.put('s:' + v.kod, v.r); }
    // mina utgående förfrågningar och andras blockeringar av mig rensas när de läses (poster tar bort koder som inte finns)
    if (jag.r.tok) await this.lager.delete('t:' + jag.r.tok);
    await this.lager.delete('s:' + jag.kod);
    this.inne.delete(jag.kod);
    return svar({ ok: true });
  }

  // Rummet (rum.js) frågar om kod får gå in i värden vards rum, och med vilken roll:
  //   'vard' = värden själv · 'van' = vän åt båda hållen · 'gast' = främling, bara när värden är inne, har oppet,
  //   inte är dold och ingen av dem har blockerat den andra. Annars 403 'inte-van'.
  async rumBehorig(d) {
    if (!this.tillat('rum:' + String(d.ip || 'lokal'), GRANS.rum)) return { ok: false, fel: 'manga', status: 429 };
    const jag = await this.auth(d), vard = tvattaKod(d.vard);
    if (!jag || !KOD_RE.test(vard)) return { ok: false, fel: 'nyckel', status: 403 };
    if (jag.kod === vard) return { ok: true, namn: jag.r.n, vard: true, roll: 'vard' };
    const nej = { ok: false, fel: 'inte-van', status: 403 };
    const r0 = await this.lager.get('s:' + vard);
    if (!r0) return nej;
    const r = fyll(r0);
    if (r.b.includes(jag.kod) || jag.r.b.includes(vard)) return nej;
    if (jag.r.v.includes(vard) && r.v.includes(jag.kod)) return { ok: true, namn: jag.r.n, vard: false, roll: 'van' };
    const p = this.inne.get(vard);
    if (this.arInne(vard) && p.oppet && !r.d) return { ok: true, namn: jag.r.n, vard: false, roll: 'gast' };
    return nej;
  }

  // push till mottagarna som har en pushkod (inte till samma telefon som avsändaren, inte på mottagarens natt).
  // Död pushkod → bort. → antal som gick fram
  async pusha(jag, till, typ, giltig) {
    const svaren = await Promise.all(till.filter((v) => v.r.tok && v.r.tok !== jag.r.tok && !this.tyst(v.r)).map(async (v) => {
      const s = await this.skicka(this.env, v.r.tok, {
        title: this.spel, body: text(v.r.sp, typ, { namn: jag.r.n, spel: this.spel }),
        data: { typ, kod: jag.kod }, grupp: typ + '-' + jag.kod, giltig: Math.round(giltig / 1000),
      });
      if (s.glom) {
        await this.lager.delete('t:' + v.r.tok);
        const r = await this.lager.get('s:' + v.kod);
        if (r) { r.tok = null; await this.lager.put('s:' + v.kod, r); }
      }
      return s.status === 200;
    }));
    return svaren.filter(Boolean).length;
  }
}

// en post från lagringen med alla listor på plats (äldre poster saknar några)
function fyll(r) { r.v ||= []; r.f ||= []; r.b ||= []; r.po ||= {}; return r; }

// Durable Object-klassen (wrangler.toml: binding VANNER, en enda instans idFromName('alla'))
export class Vanner {
  constructor(state, env) { this.logik = new VanLogik(state.storage, env); }
  fetch(req) { return this.logik.svara(req); }
}
