// VÄNNER OCH RUM (klienten) – spelneutral, så att Café Tycoon och andra spel på samma motor kan kopiera den rakt av.
// Servern: server/src/vanner.js (vänkoder, förfrågningar, öppna ställen, push) och server/src/rum.js (WebSocket-rum
// per värd; bara värden och värdens vänner släpps in). Kontraktet står överst i server/src/vanner.js.
//
//   const V = makeVanner({ server: 'https://pixelpizza.8bitcat.io', key: 'pixelpizza.van', lang: () => LANG });
//   V.me()                      → { kod, namn } eller null (inte registrerad än)
//   await V.registrera(namn)    → kod   (hemligheten väljs här och stannar i telefonen)
//   await V.lage(oppet)         → { vanner, fragor, oppna }   oppet = { stalle, steg, dag } när ens ställe är öppet
//   V.state                     → senaste svaret från lage (eller tomma listor)
//   await V.lagg(kod) / V.fraga(kod) / V.neka(kod) / V.ta(kod)   → serverns svar
//   await V.blockera(kod) / V.avblockera(kod) / V.anmal(kod, varfor) / V.dold(bool)  (Apple 1.2: blockera, anmäl, dölj)
//   V.token(pushkod)            → skickar telefonens pushkod (när man har en vänkod)
//   V.narvaro(() => oppet)      → frågar läget var 60:e s och när appen kommer fram; onChange-lyssnare via V.on(fn)
//   V.rum(vardkod, { msg, oppen, stangd }) → { send(obj), close(), ok() }   WebSocket mot /rum/<vardkod>
export function makeVanner({ server, key, lang = () => 'sv' }) {
  const wsBase = server.replace(/^http/, 'ws');
  let me = null;
  try { me = JSON.parse(localStorage.getItem(key) || 'null'); } catch { me = null; }
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(me)); } catch { /* ok */ } };
  const TOM = () => ({ vanner: [], fragor: [], oppna: [], blockerade: [], dold: false });
  const V = { state: TOM(), fel: null };
  const lyss = new Set();
  const tell = () => { for (const f of lyss) { try { f(V.state); } catch { /* ok */ } } };
  async function post(path, body = {}) {
    try {
      const r = await fetch(server + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(me ? { kod: me.kod, hemlig: me.hemlig, ...body } : body) });
      const j = await r.json().catch(() => ({ ok: false, fel: 'svar' }));
      V.fel = j.ok ? null : j.fel || 'fel';
      return j;
    } catch { V.fel = 'natet'; return { ok: false, fel: 'natet' }; }
  }
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
  V.me = () => (me ? { kod: me.kod, namn: me.namn } : null);
  V.on = (f) => { lyss.add(f); return () => lyss.delete(f); };
  V.registrera = async (namn) => {
    if (me) return me.kod;
    const hemlig = hex(16);
    const j = await fetch(server + '/van/ny', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hemlig, namn, sprak: lang() }) })
      .then((r) => r.json()).catch(() => ({ ok: false, fel: 'natet' }));
    if (!j.ok) { V.fel = j.fel || 'fel'; return null; }
    me = { kod: j.kod, hemlig, namn }; persist();
    if (V._token) V.token(V._token);
    return j.kod;
  };
  V.byttNamn = async (namn) => { if (!me) return; me.namn = namn; persist(); await V.lage(V._oppet?.() ?? null); };
  V.lage = async (oppet = null) => {
    if (!me) return V.state;
    const j = await post('/van/lage', { namn: me.namn, sprak: lang(), oppet });
    if (j.ok) { V.state = { vanner: j.vanner || [], fragor: j.fragor || [], oppna: j.oppna || [], blockerade: j.blockerade || [], dold: !!j.dold }; tell(); }
    return V.state;
  };
  const efter = async (j) => { if (j.ok) await V.lage(V._oppet?.() ?? null); return j; };
  V.lagg = async (kod) => efter(await post('/van/lagg', { van: String(kod || '').toUpperCase().replace(/[^A-Z0-9]/g, '') }));
  V.fraga = async (kod) => efter(await post('/van/fraga', { van: kod }));
  V.neka = async (kod) => efter(await post('/van/neka', { van: kod }));
  V.ta = async (kod) => efter(await post('/van/ta', { van: kod }));
  V.blockera = async (kod) => efter(await post('/van/blockera', { van: kod }));
  V.avblockera = async (kod) => efter(await post('/van/avblockera', { van: kod }));
  V.anmal = async (kod, varfor = '') => efter(await post('/van/anmal', { van: kod, varfor: String(varfor).slice(0, 200) }));
  V.dold = async (dold) => efter(await post('/van/dold', { dold: !!dold }));   // dold = syns bara för vänner
  V.token = (tok) => { V._token = tok; if (me && tok) post('/van/token', { token: tok, tz: new Date().getTimezoneOffset() }); };
  V.arVan = (kod) => V.state.vanner.some((v) => v.kod === kod);
  // närvaron: läget var 60:e sekund medan appen är framme
  let timer = null;
  V.narvaro = (oppet) => {
    V._oppet = oppet;
    const tick = () => { if (!document.hidden && me) V.lage(oppet()); };
    clearInterval(timer); timer = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    tick();
  };
  V.nu = () => V.lage(V._oppet?.() ?? null);   // genast (t.ex. när dagen öppnar eller stänger)
  // rummet: värden (vardkod = min kod) eller en vän som besöker
  V.rum = (vardkod, { msg, oppen, stangd } = {}) => {
    if (!me) return null;
    let ws = null, closed = false, isOpen = false;
    try { ws = new WebSocket(`${wsBase}/rum/${encodeURIComponent(vardkod)}?kod=${encodeURIComponent(me.kod)}&hemlig=${encodeURIComponent(me.hemlig)}`); } catch { stangd?.('natet'); return null; }
    ws.onopen = () => { isOpen = true; oppen?.(); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } msg?.(m); };
    ws.onclose = (e) => { isOpen = false; if (!closed) { closed = true; stangd?.(e.code === 1008 ? 'nekad' : e.reason || 'stangt'); } };
    ws.onerror = () => {};
    return {
      send(o) { if (isOpen && ws.readyState === 1) { try { ws.send(JSON.stringify(o)); } catch { /* ok */ } } },
      close() { closed = true; try { ws.close(); } catch { /* ok */ } },
      ok: () => isOpen,
    };
  };
  V.glom = async () => { await post('/van/glom'); me = null; try { localStorage.removeItem(key); } catch { /* ok */ } V.state = TOM(); tell(); };
  return V;
}
// vänkoden visas i två grupper om fyra: ABCD-EFGH
export const visaKod = (kod) => (kod && kod.length === 8 ? kod.slice(0, 4) + '-' + kod.slice(4) : kod || '');
