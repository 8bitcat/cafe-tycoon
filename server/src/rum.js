// Rum i realtid: ett Durable Object (Rum) per värd, namngivet efter värdens vänkod. Helt utan spelspecifik kod så att
// Café Tycoon kan kopiera filen rakt av (kräver vanner.js och bindningarna VANNER + RUM i wrangler.toml).
//
//   WebSocket GET /rum/<vardkod>?kod=<min vänkod>&hemlig=<min hemlighet>
// Workern (tillRum nedan) frågar Vanner-objektet (rumBehorig i vanner.js) om kod + hemlig stämmer och vilken roll man
// får: 'vard' (värden själv), 'van' (vän åt båda hållen) eller 'gast' (främling: bara när värden är inne, har oppet,
// inte är dold och ingen av dem har blockerat den andra). Annars 403 ('nyckel' eller 'inte-van'); demo.js svarar 409
// 'demo' för demokontot. Värden ska vara ansluten för att besökare ska släppas in (annars 409 'stangt'), och högst
// MAX_BESOK besökare (vänner + gäster) + värden ryms (annars 409 'full'). Ansluter samma kod igen ersätts den gamla
// anslutningen (stängs med 4000 'ersatt', utan 'ut' eller 'stangt').
//
// Servern → klienten:
//   {t:'hej', kod, vard, alla:[{kod, namn, vard, roll}]}  till den som just kom in (vard = värdens kod, alla = alla
//                                                         i rummet, roll = 'vard' | 'van' | 'gast')
//   {t:'in', kod, namn, roll} / {t:'ut', kod, namn}       till alla andra när någon kommer eller går
//   {t:'stangt'}                                      till besökarna när värden går – sedan kopplas de ner (1000)
// Relä: text från värden → alla besökare oförändrad. Text från en besökare (måste vara ett JSON-objekt) → bara värden,
// med fälten fran: <besökarens kod> och roll: 'van' | 'gast' tillagda (skriver över dem om besökaren själv satt dem).
// Det är värden (appen) som bestämmer vad en gäst får göra – rummet skickar bara vidare.
// Meddelanden över MAXLANGD tecken, binära meddelanden och mer än TAKT[0] meddelanden per TAKT[1] ms släpps tyst.
// Hibernation API (acceptWebSocket, serializeAttachment): rummet sover mellan meddelandena och sparar inget.
import { KOD_RE, tvattaKod, CORS } from './vanner.js';

export const MAX_BESOK = 6, MAXLANGD = 16 * 1024, TAKT = [40, 2000];
export const RUM_VAG = /^\/rum\/([A-HJ-NP-Z2-9]{8})$/;

const textsvar = (t, status) => new Response(t + '\n', { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...CORS } });

// Workern: GET /rum/<vardkod> → behörighet via Vanner → rummets objekt (med betrodda parametrar, utan hemligheten)
export async function tillRum(req, env) {
  const url = new URL(req.url), m = url.pathname.match(RUM_VAG);
  if (!m) return textsvar('adress', 404);
  if (req.headers.get('Upgrade') !== 'websocket') return textsvar('websocket', 426);
  const ip = req.headers.get('cf-connecting-ip') || 'lokal';
  const fraga = await env.VANNER.get(env.VANNER.idFromName('alla')).fetch('https://vanner/intern/rum', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kod: url.searchParams.get('kod'), hemlig: url.searchParams.get('hemlig'), vard: m[1], ip }),
  });
  const b = await fraga.json().catch(() => ({ ok: false, fel: 'vanner', status: 503 }));
  if (!b.ok) return textsvar(b.fel || 'nej', b.status || 403);
  const inne = new URL('https://rum/in');
  inne.searchParams.set('kod', tvattaKod(url.searchParams.get('kod')));
  inne.searchParams.set('namn', b.namn || '');
  inne.searchParams.set('vardkod', m[1]);
  inne.searchParams.set('roll', b.vard ? 'vard' : b.roll === 'van' ? 'van' : 'gast');
  return env.RUM.get(env.RUM.idFromName(m[1])).fetch(new Request(inne, { headers: req.headers }));
}

export class Rum {
  constructor(state) { this.state = state; this.takt = new WeakMap(); }
  info(w) { try { return w.deserializeAttachment() || {}; } catch { return {}; } }
  levande() { return this.state.getWebSockets().filter((w) => !this.info(w).ute); }
  skicka(w, data) { try { w.send(typeof data === 'string' ? data : JSON.stringify(data)); } catch { /* på väg ut */ } }
  kasta(w, kod, varfor) { w.serializeAttachment({ ...this.info(w), ute: true }); try { w.close(kod, varfor); } catch { /* redan stängd */ } }

  // beslutet, utan WebSocket: → null (släpp in) eller [status, fel]
  beslut(kod, vard) {
    if (vard) return null;
    const alla = this.levande();
    if (!alla.some((w) => this.info(w).vard)) return [409, 'stangt'];
    if (alla.filter((w) => !this.info(w).vard && this.info(w).kod !== kod).length >= MAX_BESOK) return [409, 'full'];
    return null;
  }

  async fetch(req) {
    const u = new URL(req.url), kod = u.searchParams.get('kod') || '', roll = ['vard', 'van'].includes(u.searchParams.get('roll')) ? u.searchParams.get('roll') : 'gast', vard = roll === 'vard';
    const vardkod = u.searchParams.get('vardkod') || '', namn = u.searchParams.get('namn') || '';
    if (!KOD_RE.test(kod) || !KOD_RE.test(vardkod)) return textsvar('kod', 400);
    const nej = this.beslut(kod, vard);
    if (nej) return textsvar(nej[1], nej[0]);
    for (const w of this.levande()) if (this.info(w).kod === kod) this.kasta(w, 4000, 'ersatt');
    const [klient, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ kod, namn, vard, roll });
    const alla = this.levande().map((w) => { const i = this.info(w); return { kod: i.kod, namn: i.namn, vard: !!i.vard, roll: i.roll }; });
    this.skicka(server, { t: 'hej', kod, vard: vardkod, alla });
    for (const w of this.levande()) if (w !== server) this.skicka(w, { t: 'in', kod, namn, roll });
    return this.uppkopplad(klient);
  }
  uppkopplad(klient) { return new Response(null, { status: 101, webSocket: klient }); }

  webSocketMessage(ws, text) {
    const jag = this.info(ws);
    if (jag.ute || typeof text !== 'string' || text.length > MAXLANGD) return;
    const nu = Date.now();
    let t = this.takt.get(ws);
    if (!t || nu >= t.slut) { t = { n: 0, slut: nu + TAKT[1] }; this.takt.set(ws, t); }
    if (++t.n > TAKT[0]) return;
    if (jag.vard) {
      for (const w of this.levande()) if (w !== ws) this.skicka(w, text);
      return;
    }
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    m.fran = jag.kod; m.roll = jag.roll;
    const ut = JSON.stringify(m);
    for (const w of this.levande()) if (this.info(w).vard) this.skicka(w, ut);
  }

  borta(ws) {
    const jag = this.info(ws);
    if (jag.ute || !jag.kod) return;
    ws.serializeAttachment({ ...jag, ute: true });
    if (jag.vard) {
      for (const w of this.levande()) { this.skicka(w, { t: 'stangt' }); this.kasta(w, 1000, 'stangt'); }
      return;
    }
    for (const w of this.levande()) this.skicka(w, { t: 'ut', kod: jag.kod, namn: jag.namn });
  }
  webSocketClose(ws, kod) { this.borta(ws); try { ws.close(kod === 1005 || kod === 1006 ? 1000 : kod); } catch { /* redan stängd */ } }
  webSocketError(ws) { this.borta(ws); }
}
