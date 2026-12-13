// Notiserna (Carls grundregler: notiser som får folk att komma tillbaka + push från vår egen server).
// - Lokala notiser schemaläggs i telefonen när appen går i bakgrunden: «kaféet väntar» nästa dag, påminnelse
//   om sviten (dagar i rad) på kvällen, «du har råd att bygga om» och en sista efter 3 dagar.
// - Pushkoden skickas till cafetycoon.8bitcat.io (server/), som skickar en «gästerna saknar dig»-push till den som
//   inte öppnat spelet på 6 dagar (högst var 4:e dag, aldrig 21–08 i telefonens tid, inget efter 3 veckor).
// Regler (som Santa Surfer): högst 2 lokala per dag, inga 21–08, lov frågas efter första dagen med vinst (inte vid
// start), efter 14 dagar utan appen kommer inget mer lokalt.
// Läget sparas för sig (cafetycoon.notis), så att «Börja om» inte frågar om lov igen.
import { t, LANG } from './i18n.js';
import { stageReady } from './state.js';
import { streakNow, giftReady } from './gavor.js';

const KEY = 'cafetycoon.notis';
export const SERVER = 'https://cafetycoon.8bitcat.io';
const plugins = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins || {} : {}; } catch { return {}; } };
const TESTN = (() => { try { return new URLSearchParams(location.search).has('testnotis'); } catch { return false; } })();
const LN = () => plugins().LocalNotifications || (TESTN ? { checkPermissions: async () => ({ display: 'prompt' }), requestPermissions: async () => ({ display: 'granted' }) } : null);
const PN = () => plugins().PushNotifications || null;
const H = 3600000, DAY = 24 * H;
const IDS = { tomorrow: 401, streak: 402, upgrade: 403, back3: 404 };
const st8 = (h) => { try { window.stats8?.h(h); } catch { /* ingen statistik */ } };

function read() { try { return { asked: false, token: '', days: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { asked: false, token: '', days: [] }; } }
const N = read();
function persistN() { try { localStorage.setItem(KEY, JSON.stringify(N)); } catch { /* ingen lagring */ } }

const dayKey = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
// sviten = dagar i rad som dagens belöning tagits (gavor.js)
export function streak(now = Date.now()) { return { n: streakNow(now), today: !giftReady(now) }; }

function allowed(ms) {
  const d = new Date(ms);
  if (d.getHours() >= 21) { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); } else if (d.getHours() < 8) d.setHours(9, 0, 0, 0);
  return d.getTime();
}
const at = (daysAhead, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(h, m, 0, 0); return d.getTime(); };
const usualHour = () => Math.min(20, Math.max(9, new Date().getHours()));

// alla notiser som borde ligga i kö just nu: [{ id, prio, t, body }]
export function plan(save, now = Date.now()) {
  const out = [];
  if (!save) return out;
  const ss = streak(now);
  if (ss.today && ss.n >= 2) out.push({ id: IDS.streak, prio: 0, t: at(1, 18, 30), body: t('Håll sviten vid liv: {0} dagar i rad. Öppna kaféet i kväll!', ss.n) });
  out.push({ id: IDS.tomorrow, prio: 1, t: at(1, usualHour()), body: save.day > 1 ? t('Espressomaskinen är varm. Dag {0} väntar!', save.day) : t('Kaféet väntar - gästerna vill ha kaffe!') });
  const rd = stageReady(save);
  if (rd && rd.cashOk && rd.happyOk) out.push({ id: IDS.upgrade, prio: 2, t: now + 20 * H, body: t('Du har råd att flytta till {0}!', t(rd.stage.name)) });
  out.push({ id: IDS.back3, prio: 3, t: at(3, 17), body: t('Dagens belöning väntar i kaféet!') });
  for (const n of out) { n.t = allowed(n.t); n.title = 'Cafe Tycoon'; }
  const perDay = new Map(), keep = [];
  for (const n of out.sort((a, b) => a.prio - b.prio)) { const d = new Date(n.t).toDateString(), c = perDay.get(d) || 0; if (c < 2) { perDay.set(d, c + 1); keep.push(n); } }
  return keep.filter((n) => n.t > now && n.t < now + 14 * DAY).sort((a, b) => a.t - b.t);
}

async function granted() { const ln = LN(); if (!ln) return false; try { return (await ln.checkPermissions())?.display === 'granted'; } catch { return false; } }
async function schedule(save) {
  const ln = LN(); if (!ln || N.on === false || !(await granted())) return;
  try {
    await ln.cancel({ notifications: Object.values(IDS).map((id) => ({ id })) }).catch(() => {});
    const list = plan(save);
    if (list.length) await ln.schedule({ notifications: list.map((n) => ({ id: n.id, title: n.title, body: n.body, extra: { open: 'spel' }, schedule: { at: new Date(n.t), allowWhileIdle: true } })) });
  } catch (e) { console.warn('notiser:', e?.message || e); }
}
async function clearLocal() { const ln = LN(); if (!ln) return; try { await ln.cancel({ notifications: Object.values(IDS).map((id) => ({ id })) }); } catch { /* ok */ } }

// pushkoden till servern (token, språk, tidszon). Anropas vid start och varje gång appen kommer fram,
// så att servern vet när spelet senast öppnades.
function tellServer() {
  if (!N.token) return;
  try {
    fetch(SERVER + '/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: N.token, lang: LANG, tz: new Date().getTimezoneOffset(), on: N.on !== false }) }).catch(() => {});
  } catch { /* inget nät */ }
}
async function registerPush() {
  const pn = PN(); if (!pn) return;
  try {
    const p = await pn.checkPermissions();
    if (p?.receive === 'prompt') await pn.requestPermissions();
    if ((await pn.checkPermissions())?.receive === 'granted') await pn.register();
  } catch { /* ok */ }
}

// efter första dagen med vinst: iOS-rutan en gång (lokala notiser), sedan push
export async function askOnce() {
  const ln = LN(); if (!ln || N.asked) return;
  N.asked = true; persistN();
  try {
    if ((await ln.checkPermissions())?.display === 'prompt') {
      const r = await ln.requestPermissions();
      st8(r?.display === 'granted' ? 'notis_ja' : 'notis_nej');   // svaret på iOS-rutan (statistiken)
    }
  } catch { /* ok */ }
  registerPush();
}

// vid start: lyssna på tryck, pushkoden till servern, schemalägg när appen göms
export function startNotify(G) {
  // en spelad dag: kalenderdagen räknas till sviten; första dagen med vinst ger frågan om notiser
  G.dayDone = (row) => {
    const k = dayKey();
    if (!N.days.includes(k)) { N.days.push(k); if (N.days.length > 60) N.days.splice(0, N.days.length - 60); persistN(); }
    // först kaféets egen ruta i kvällsmenyn (varför), sedan Apples ruta (askOnce) om spelaren säger ja
    if (row?.profit > 0 && !N.asked && LN()) G.notisAsk = true;
  };
  // en ny vän: pushlovet frågas först nu (om det inte redan är gjort), annars går pushkoden till vänservern
  G.pushTill = () => { if (N.token) G.V?.token(N.token); else if (!N.asked) askOnce(); else registerPush(); };
  if (N.token) setTimeout(() => G.V?.token(N.token), 0);
  const ln = LN(), pn = PN();
  if (ln) ln.addListener?.('localNotificationActionPerformed', () => st8('notis_oppnad'));
  if (pn) {
    pn.addListener?.('registration', (tok) => { if (tok?.value) { N.token = tok.value; persistN(); tellServer(); G.V?.token(tok.value); } });
    pn.addListener?.('pushNotificationActionPerformed', (a) => {
      st8('notis_oppnad');
      // vänpushen (server/src/vanner.js): { typ: 'online' | 'fraga', kod } → «Spela ihop»
      const d = a?.notification?.data || {};
      if ((d.typ === 'online' || d.typ === 'fraga') && G.scene?.name !== 'day') setTimeout(() => G.goto('flerspelare'), 300);
    });
    if (N.asked) registerPush();
  }
  if (!ln && !pn) return;
  document.addEventListener('visibilitychange', () => { if (document.hidden) schedule(G.save); else { clearLocal(); tellServer(); } });
  clearLocal();
  tellServer();
}
// «Inte nu» i kaféets ruta: frågan ställs inte igen (kan slås på i inställningarna)
export function declineAsk() { N.asked = true; persistN(); st8('notis_nej'); }
export const notisOn = () => N.asked && N.on !== false;
// inställningarna: notiser på/av (av = inga lokala och servern skickar inget)
export function setNotis(on) {
  N.on = !!on; persistN();
  if (on && !N.asked) askOnce(); else if (on) registerPush();
  if (!on) clearLocal();
  tellServer();
}
export const _notis = { N, plan, streak, askOnce };
