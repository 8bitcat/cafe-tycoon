// DAGEN: morgonrusningen (~3 min) bakom disken. Du gör varje dryck själv i stationerna – MALA → BRYGGA →
// ÅNGA → SIRAP → TOPPING (eller KAKAO / TE) – och tar bakverken ur montern. Gästerna beställer från din meny
// (bubblan visar koppen och numret på tavlan), betalar menypriset och ger dricks för snabb service.
// Köket är Pixelcitys kafé (D:\GamesProjects\snabbfilen\js\jobs\jobb-kafe.js) utan kompisläget, utbyggt med
// menyn, lagret, lokalstegen, sirapshyllan, gräddsifonen, teet, kanelen, betalningen och kassören.
import { drawPerson, makeLook, FIRST_NAMES } from '../core/people.js';
import { SMALL, BIG, ctxText, textW, hash } from '../core/floor-pix.js';
import { createWalker, makePops, WALK_SEQ } from '../walker.js';
import { drinkSprite, pastrySprite, platedPastry, drawAt, bubble, checkMark } from '../cafe-art.js';
import {
  FW, FH, CT, CUST_Y, TIP_Y, WORK_Y, BENCH_Y, SPOTS_BY_STAGE, TALK_X0, TALK_X1, STN_Y, MON, MON_COLS, MAC, GROUPS, WAND, GRIND, MANO,
  DISK_X, TE_X, KAKAO_X, GRADDE_X, KANEL_X, KONST_X, SYRUP_X, RADIO, CRATES, BUCKET, RACK, OVEN_X, GRILL_X, ICE, clamp,
  paintLayers, needle, drawPitcher, glyphCtx, NOTE,
} from '../cafe-room.js';
import { ING, GROUPS as CGROUPS, PASTRIES, PASTRY, TRAY, CAKE_SLICES, DAY_SECONDS, OPEN_H, CLOSE_H, recipeKey, needsOf } from '../data.js';
import { stageOf as stageInfo, endDay, seedRng, pastriesHere, hasEq, pastryOk } from '../state.js';
import { drawOvenLive, drawGrillLive, drawIceLive, trayCanvas } from '../utrustning-art.js';
import { starsFor } from '../taste.js';
import { drawHud, hudButtons, hudClick } from '../hud.js';
import { owns } from '../kop.js';
import { goldCup } from '../butik.js';
import { play as playRaw } from '../sound.js';
import { t, kr } from '../i18n.js';
import { txt, btn, fit, ui, ICONS, GOLD } from '../ui.js';
import { DEMO_KOD } from '../config.js';
import { makeReactions } from '../reaktioner.js';

const LAST_ORDER = 15;   // sekunder före stängning då inga nya gäster kommer in
const pick = (a) => a[(Math.random() * a.length) | 0];
// vad folk säger (Carl 13 dec: pratbubblor, reaktioner i kön, hjärtan vid dricks)
const SAY = {
  strax: ['Strax!', 'Kommer!', 'Ett ögonblick!'],
  tack: ['Varsågod!', 'Ha en fin dag!', 'Tack!'],
  full: ['Full fart!', 'Puh!'],
  clerk: ['Varsågod!', 'Smaklig måltid!'],
  hej: ['Hej hej!', 'Välkommen!'],
  ko: ['Lång kö...', 'Mmm, kaffe', 'Vad ska jag ta?'],
  seg: ['Seg kö...', 'Kom igen!', 'Hallå?'],
};
const DUR = { mala: 0.8, brygg: 1.2, anga: 1.0, konst: 0.9, kakao: 0.6, te: 0.7, sirap: 0.5, gradde: 0.6, kanel: 0.45, disk: 0.5, monter: 0.3, ugn: 0.6, grill: 0.4, is: 0.6, rengor: 0.9 };
// ugnen och grillen (sekunder): bakas/grillas, och så länge det får stå klart innan det bränns
const BAKE = 14, BAKE_BURN = 18, GRILL = 6, GRILL_BURN = 12;
const TOAST_I = PASTRIES.findIndex((p) => p.id === 'toast');

export const BARISTA_LOOK = (() => {
  const L = makeLook(seedRng(5151));
  return { ...L, kid: false, top: 'tee', shirt: '#2f3440', accent: '#c9a44a', hat: null, glasses: false, bag: null, phones: false, apron: true, build: 5, pants: '#2b2b30', shoes: '#1c1c1c' };
})();
export function staffLook(seed) {
  const L = makeLook(seedRng(seed));
  return { ...L, kid: false, top: 'shirt', shirt: '#f4f1ea', accent: '#2f5b46', hat: null, bag: null, phones: false, apron: true, pants: '#2b2b30' };
}
export const nameOf = (ix) => FIRST_NAMES[ix % FIRST_NAMES.length];
// dryckens namn i handen: menyns namn om koppen är en menydryck
const sameDrink = (cup, d) => !!cup && !!d && recipeKey({ ...cup, milk: !!cup.milk }) === recipeKey(d);

export function makeDay(G, opts = {}) {
  // besok = vi är hos en vän (flerspelarsidan): värdens sparfil, ingen egen simulering, inget sparas
  const besok = opts.besok || null;
  // demo = demovännen (js/config.js DEMO_KOD): en lokal värddag på en låtsas-sparfil, värden är en bot
  const demo = opts.demo || null, gast = besok || demo;
  const s = besok ? besok.init.save : demo ? demo.save : G.save, st = stageInfo(s), stageN = s.stage;
  // TILLSAMMANS: ljud, puffar, beställningar och reaktioner skickas vidare till besökarna (net.on när någon är inne)
  const net = { on: false, ev: [] };
  const play = (n, o) => { playRaw(n, o); if (net.on) net.ev.push(['s', n, o || 0]); };
  const menu = s.menu.map((d, i) => ({ ...d, i, key: recipeKey(d) }));
  const stock = { ...s.stock };
  const res = { guests: 0, happy: 0, left: 0, wrong: 0, closed: 0, revenue: 0, tips: 0, used: 0 };
  const SPOTS = SPOTS_BY_STAGE[stageN] || SPOTS_BY_STAGE[2];
  const nGroups = stageN === 1 ? 1 : 2;
  const QMAX = stageN === 1 ? 2 : 3;                                   // så många kan stå i kö bakom de vid disken
  // kön står ett steg längre in i rummet, i luckorna mellan de vid disken (vänster om montern döljs man av glaset)
  const QX = stageN === 1 ? [159, 109] : [141, 179, 103];
  const qx = (q) => QX[Math.min(q, QX.length - 1)];
  const QY = CUST_Y - 5;
  const inQueue = (k) => k.state === 'qwalk' || k.state === 'queue';
  const eq = s.equip || {};
  const mon = pastriesHere(s);                                        // bakverket i varje fack i montern
  const pHere = mon.map((p) => PASTRIES.indexOf(p));                  // som index i PASTRIES
  const colOf = (pi) => mon.indexOf(PASTRIES[pi]);                    // facket för ett bakverk (−1 = inte i montern)
  const hasToast = !!eq.grill;
  if (hasToast) pHere.push(TOAST_I);                                  // toast kan beställas fast den inte står i montern
  // lagret som ett bakverk tas ur: toast = toastpaketet, resten = bitarna i montern
  const stockId = (pi) => (PASTRIES[pi].src === 'grill' ? 'toastpaket' : PASTRIES[pi].id);
  const board = [...mon, ...(hasToast ? [PASTRY.toast] : [])];
  const L = paintLayers(stageN, s.menu, mon, eq, board);
  // ugnen, grillen och plåten i händerna
  const oven = { st: 'idle', t: 0, id: null, n: 0 }, grill = { st: 'idle', t: 0 };
  let tray = null;                                                    // { id, n } – en plåt på väg till montern
  const cakeIds = mon.filter((p) => p.src === 'konditor').map((p) => p.id);
  let walker = createWalker({ top: 116, bottom: 197, left: 8, right: 376, spawn: [200, 152], speed: 92 });
  const obstacles = [
    [CRATES.x - 2, CRATES.y - 12, CRATES.x + 24, CRATES.y + 1],
    [BUCKET.x - 2, BUCKET.y - 10, BUCKET.x + 24, BUCKET.y + 1],
    ...(L.rack ? [[RACK.x - 2, RACK.y - 8, RACK.x + 26, RACK.y + 1]] : []),
  ];
  walker.setObstacles(obstacles);
  const pops = makePops();
  { const add = pops.add; pops.add = (x, y, tx, c) => { add(x, y, tx, c); if (net.on) net.ev.push(['p', Math.round(x), Math.round(y), String(tx), c]); }; }
  let customers = [], tm = 0, seq = 0, custIn = 2.2;
  let cup = null, pastry = null, dose = false, busy = null, queued = null;
  let closing = false, doneT = 0, finished = false, outOfStockT = 0;
  const puffs = [], notes = [], talk = [];
  let noteIn = 0.6, wispIn = 2;
  const tutorial = s.day <= 2 && !gast;

  // ---------- kassören (Hörnkaféet, efter anställningen) ----------
  const staff = s.staff.find((e) => e.role === 'kassor');
  let clerk = null;
  if (staff) {
    const W = createWalker({ top: 116, bottom: 197, left: 8, right: 376, spawn: [100, WORK_Y], speed: 50 + staff.speed * 8 });
    W.setObstacles(obstacles);
    clerk = { w: W, look: staffLook(staff.lookSeed), name: nameOf(staff.nameIx), st: 'idle', item: -1, target: null, busyT: 0 };
  }
  const friendly = staff ? staff.friendly : 0;

  // ---------- pratbubblor och reaktioner ----------
  // mål: en gäst (objektet), 'me' (du) eller 'clerk'. Ikoner hos en väntande gäst hamnar till höger om beställningsbubblan.
  const R = makeReactions((tg, isText) => {
    if (tg === 'me') return [walker.px, walker.py - 37];
    if (tg === 'clerk') return clerk ? [clerk.w.px, clerk.w.py - 37] : null;
    if (tg && tg.w) return [tg.w.px, tg.w.py - 37];                  // bagaren, konditorn, baristan
    if (!customers.includes(tg)) return null;
    if (tg.state === 'wait') return isText ? [tg.x, 32] : [tg.x + ((tg.pastry >= 0 ? 33 : 19) >> 1) + 8, 46];
    return [tg.x, tg.y - 37];
  });
  // reaktionerna följer med till besökarna (målet som 'me', 'clerk', ['k', gästens id] eller ['c', personalens plats])
  for (const fn of ['say', 'emote']) {
    const f = R[fn];
    R[fn] = (tg, a, o) => {
      const r = f(tg, a, o);
      if (net.on) { const ref = tg === 'me' || tg === 'clerk' ? tg : customers.includes(tg) ? ['k', tg.id] : crew.includes(tg) ? ['c', crew.indexOf(tg)] : null; if (ref) net.ev.push(['r', fn, ref, a, o || 0]); }
      return r;
    };
  }

  // ---------- lagret ----------
  function reserved() {
    const R = {};
    for (const k of customers) if (k.state === 'walk' || k.state === 'wait') {
      if (!k.gotDrink) for (const id of needsOf(menu[k.wish])) R[id] = (R[id] || 0) + 1;
      if (k.pastry >= 0 && !k.gotPastry) { const id = stockId(k.pastry); R[id] = (R[id] || 0) + 1; }
    }
    return R;
  }
  const makeable = (d, R = {}) => needsOf(d).every((id) => stock[id] > (R[id] || 0));
  // kostnaden räknas när något tas ur lagret (konditorns tårtor betalas när de görs)
  const costOfId = (id) => (ING[id] ? ING[id].cost : PASTRY[id]?.src === 'konditor' ? 0 : PASTRY[id]?.cost || 0);
  function take(id) {
    if (!(stock[id] > 0)) return false;
    stock[id]--; res.used += costOfId(id);
    return true;
  }
  function putBack(pi) { if (PASTRIES[pi].src === 'grill') return; const id = PASTRIES[pi].id; stock[id]++; res.used -= costOfId(id); }
  const ingName = (id) => t(ING[id].short);

  // ---------- gästerna ----------
  function pickGroup() {
    let r = Math.random(), acc = 0;
    for (const g of CGROUPS) { acc += g.share; if (r < acc) return g; }
    return CGROUPS[0];
  }
  function lookFor(gid) {
    const L2 = makeLook(Math.random);
    if (gid === 'familjer') return Math.random() < 0.5 ? { ...L2, kid: true, build: 4, beard: false } : { ...L2, kid: false };
    if (gid === 'pensionarer') return { ...L2, kid: false, hair: Math.random() < 0.5 ? '#b9b3ab' : '#e6e2da', style: Math.random() < 0.4 ? 'bald' : L2.style, glasses: Math.random() < 0.6 ? 'round' : L2.glasses, bag: null, phones: false };
    if (gid === 'studenter') return { ...L2, kid: false, bag: 'backpack', phones: Math.random() < 0.4 };
    if (gid === 'kontor') return { ...L2, kid: false, top: 'jacket', bag: Math.random() < 0.5 ? 'briefcase' : null };
    return { ...L2, kid: false };
  }
  // Gästen väljer dryck från menyn, viktat efter betyget för sin grupp (stjärnor²)
  function chooseDrink(gid, R) {
    const ok = menu.filter((m) => makeable(m, R));
    if (!ok.length) return -1;
    const w = ok.map((m) => starsFor(m, gid, m.price) ** 2);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ok.length; i++) { r -= w[i]; if (r <= 0) return ok[i].i; }
    return ok[ok.length - 1].i;
  }
  function freeSpot() {
    const free = SPOTS.map((_, i) => i).filter((i) => !customers.some((k) => k.spot === i && (k.state === 'walk' || k.state === 'wait' || k.state === 'happy')));
    return free.length ? free[(Math.random() * free.length) | 0] : -1;
  }
  const outOfStock = () => { if (outOfStockT <= 0) { pops.add(150, 100, t('Slut i lagret!'), '#ff6a6a'); outOfStockT = 12; } };
  // Gästen bestämmer sig när hen når disken (lagret kan ha ändrats medan hen stod i kön)
  function orderFor(k, wish, pastryK) {
    const Rs = reserved(), g = CGROUPS.find((x) => x.id === k.group);
    const kind = wish ?? chooseDrink(g.id, Rs);
    if (kind < 0) return false;
    let pk = -1;
    if (pastryK !== undefined) pk = pastryK;
    else if (Math.random() < g.pastry) {
      const cand = pHere.filter((i) => stock[stockId(i)] > (Rs[stockId(i)] || 0));
      if (cand.length) pk = cand[(Math.random() * cand.length) | 0];
    }
    const prog = Math.min(1, tm / DAY_SECONDS);
    k.wish = kind; k.pastry = pk;
    k.pmax = k.patience = 40 + (st.patience || 0) - 8 * prog;
    return true;
  }
  function spawn(standing = false, wish, pastryK) {
    const sp = freeSpot(), g = pickGroup();
    const base = { id: seq++, look: lookFor(g.id), group: g.id, wish: -1, pastry: -1, gotDrink: false, gotPastry: false, t: 0, emoT: 2 + Math.random() * 3 };
    if (sp < 0) {
      // alla platser vid disken är tagna: ställ dig i kön (syns bakom de andra)
      const qn = customers.filter(inQueue).length;
      if (standing || wish !== undefined || qn >= QMAX) return null;
      if (chooseDrink(g.id, reserved()) < 0) { outOfStock(); return null; }
      const qmax = 26 + (st.patience || 0);
      const k = { ...base, spot: -1, q: qn, x: -14, y: CUST_Y - 2, state: 'qwalk', dir: 'right', patience: qmax, pmax: qmax };
      customers.push(k);
      play('door');
      if (qn + 1 >= QMAX) R.say('me', t(pick(SAY.full)), { cd: 15 });
      return k;
    }
    const k = { ...base, spot: sp, x: standing ? SPOTS[sp] : -14, y: standing ? CUST_Y : CUST_Y - 2, state: standing ? 'wait' : 'walk', dir: standing ? 'down' : 'right' };
    if (!orderFor(k, wish, pastryK)) { outOfStock(); return null; }
    customers.push(k);
    if (standing) sayOrder(k); else play('door');
    return k;
  }
  // första i kön går fram när en plats blir ledig
  function promoteQueue() {
    const head = customers.filter(inQueue).sort((a, b) => a.q - b.q)[0];
    if (!head || head.state !== 'queue') return;
    const sp = freeSpot();
    if (sp < 0) return;
    for (const c of customers) if (inQueue(c) && c !== head) { c.q--; c.state = 'qwalk'; }
    if (!orderFor(head)) { head.state = 'leave'; head.dir = 'left'; R.say(head, t('Slut på allt...'), { cd: 9 }); return; }
    head.spot = sp; head.state = 'walk'; head.dir = 'right';
  }
  function updQueuer(k, dt, pf) {
    if (k.state === 'qwalk') {
      const tx = qx(k.q), sp = 38 * dt;
      if (k.y > QY) k.y = Math.max(QY, k.y - 10 * dt);
      if (Math.abs(tx - k.x) <= sp) { k.x = tx; k.y = QY; k.state = 'queue'; k.dir = 'right'; }
      else { k.x += Math.sign(tx - k.x) * sp; k.dir = tx < k.x ? 'left' : 'right'; }
    }
    k.patience -= dt * pf * 0.8;
    if (k.patience <= 0) {
      for (const c of customers) if (inQueue(c) && c.q > k.q) { c.q--; c.state = 'qwalk'; }
      k.state = 'leave'; k.dir = 'left'; res.left++; play('miss');
      R.say(k, t('Jag går!'), { cd: 9, col: '#a02818' });
      return;
    }
    // reaktioner: ju längre kö och ju mindre tålamod, desto surare
    k.emoT -= dt;
    if (k.emoT > 0) return;
    k.emoT = 2.6 + Math.random() * 3.4;
    const frac = k.patience / k.pmax, qlen = customers.filter(inQueue).length;
    if (frac < 0.35) { if (Math.random() < 0.5) R.emote(k, 'arg', { life: 2 }); else R.say(k, t(pick(SAY.seg)), { cd: 6, col: '#a02818' }); }
    else if (qlen >= 2 || frac < 0.7) { if (Math.random() < 0.65) R.emote(k, pick(['klocka', 'svett', 'prickar', 'zzz'])); else R.say(k, t(pick(SAY.ko)), { cd: 6 }); }
    else if (Math.random() < 0.3) R.emote(k, 'not');
  }
  // poängpuff/kommentar; hålls inom skärmen
  const say = (x, y, s2, c = '#d8d2c0') => { const hw = (textW(SMALL, s2) + 4) >> 1; pops.add(clamp(Math.round(x), hw + 2, FW - hw - 2), y, s2, c); };
  function sayK(k, y, s2, c) { const hw = (textW(SMALL, s2) + 4) >> 1; say(clamp(Math.round(k.x), TALK_X0 + hw, TALK_X1 - hw), y, s2, c); }
  function sayOrder(k) {
    const wait = talk.reduce((m, q) => Math.max(m, 2.1 - q.age), 0);
    const d = menu[k.wish];
    talk.push({ x: k.x, y: 22, age: -wait, txt: d.name.toUpperCase() + (k.pastry >= 0 ? ' + ' + t(PASTRIES[k.pastry].short).toUpperCase() : '') + '!' });
    if (net.on) { const q = talk[talk.length - 1]; net.ev.push(['t', Math.round(q.x), q.txt, q.age]); }
  }
  function hint(s2, x, y = STN_Y) { say(x, y, s2, '#ffd23f'); play('miss'); }
  function startBusy(kind, dur, fin, extra = {}) { busy = { kind, t: 0, dur, fin, ...extra }; }
  function go(sx, sy, face, fn) { walker.walkTo(sx, sy, () => { walker.dir = face; fn(); }); }

  // ---------- stationerna ----------
  function actMala() {
    if (dose) { say(GRIND.x, STN_Y, t('REDAN MALET')); play('click'); return; }
    if (!take('bonor')) { hint(t('Slut på bönor!'), GRIND.x); return; }
    play('grind');
    startBusy('mala', DUR.mala, () => { dose = true; play('ok'); });
  }
  function actBrygg(g) {
    if (g >= nGroups) { hint(t('Trasig - lagas i Hörnkaféet'), GROUPS[g].x); return; }
    if (!dose) { hint(t('MALA FÖRST!'), GROUPS[g].x); return; }
    if (cup || tray) { hint(t('HÄNDERNA FULLA'), GROUPS[g].x); return; }
    play('brew');
    startBusy('brygg', DUR.brygg, () => { cup = { base: 'bonor', milk: false, syrup: null, top: null }; dose = false; play('ok'); }, { g });
  }
  function actAnga() {
    if (!cup) { hint(t('INGEN KOPP'), WAND.x); return; }
    if (cup.milk) { hint(t('REDAN SKUMMAD'), WAND.x); return; }
    if (cup.top) { hint(t('MJÖLKEN FÖRE TOPPEN'), WAND.x); return; }
    if (!take('mjolk')) { hint(t('Slut på mjölk!'), WAND.x); return; }
    play('steam');
    startBusy('anga', DUR.anga, () => { cup.milk = true; play('ok'); });
  }
  function actBase(id, x) {
    if (cup || tray) { hint(t('HÄNDERNA FULLA'), x, 150); return; }
    if (!take(id)) { hint(t('Slut på {0}!', ingName(id).toLowerCase()), x, 150); return; }
    play(id === 'te' ? 'pour' : 'click');
    startBusy(id === 'te' ? 'te' : 'kakao', DUR[id === 'te' ? 'te' : 'kakao'], () => { cup = { base: id, milk: false, syrup: null, top: null }; play('click'); });
  }
  function actSirap(id) {
    const x = SYRUP_X[id];
    if (!cup) { hint(t('INGEN KOPP'), x, 150); return; }
    if (cup.syrup) { hint(t('REDAN SIRAP'), x, 150); return; }
    if (cup.top) { hint(t('SIRAPEN FÖRE TOPPEN'), x, 150); return; }
    if (!take(id)) { hint(t('Slut på {0}!', ingName(id).toLowerCase()), x, 150); return; }
    play('pump');
    startBusy('sirap', DUR.sirap, () => { cup.syrup = id; play('click'); }, { id });
  }
  function actTop(kind, x) {
    if (!cup) { hint(t('INGEN KOPP'), x, 150); return; }
    if (cup.top) { hint(t('REDAN TOPPAD'), x, 150); return; }
    if (kind === 'konst') {
      if (cup.base !== 'bonor') { hint(t('BARA PÅ KAFFE'), x, 150); return; }
      if (!cup.milk) { hint(t('SKUMMA FÖRST!'), x, 150); return; }
    } else if (!take(kind)) { hint(t('Slut på {0}!', ingName(kind).toLowerCase()), x, 150); return; }
    play(kind === 'gradde' ? 'spray' : 'sprinkle');
    startBusy(kind, DUR[kind], () => { cup.top = kind; play('ok'); });
  }
  function actDisk() {
    if (!cup) { hint(t('INGET ATT DISKA'), DISK_X, 150); return; }
    startBusy('disk', DUR.disk, () => { cup = null; play('slide'); say(DISK_X, 150, t('SLASK!')); });
  }
  // c = facket i montern
  function actMonter(c) {
    // plåten från ugnen ställs in i sitt fack
    if (tray) {
      const tc = mon.findIndex((p) => p.id === tray.id);
      startBusy('monter', DUR.monter, () => {
        stock[tray.id] = (stock[tray.id] || 0) + tray.n; play('slide');
        say(MON_COLS[Math.max(0, tc)], 46, t('+{0} {1}', tray.n, t(PASTRY[tray.id].short).toLowerCase()), '#8ee03c');
        R.say('me', t(pick(['Nybakat!', 'Varmt och gott!'])), { cd: 6 });
        tray = null;
      }, { col: Math.max(0, tc) });
      return;
    }
    const p = mon[c];
    if (!p) { hint(t('Tomt fack'), MON_COLS[c]); return; }
    const pi = PASTRIES.indexOf(p), id = p.id;
    if (pastry === pi) { pastry = null; putBack(pi); play('click'); return; }
    if (stock[id] <= 0) { hint(p.src === 'ugn' && eq.bakugn ? t('Baka mer i ugnen!') : t('SLUT I MONTERN'), MON_COLS[c]); return; }
    startBusy('monter', DUR.monter, () => {
      if (stock[id] <= 0) { hint(t('SLUT I MONTERN'), MON_COLS[c]); return; }
      if (pastry !== null) putBack(pastry);
      take(id); pastry = pi; play('click');
    }, { col: c });
  }
  // ---------- bakugnen: degen in, plåten ut och bär den till montern ----------
  function ovenPick() {
    // den sort i montern som har minst kvar och som det finns deg till
    const c = mon.filter((p) => p.src === 'ugn' && pastryOk(s, p.id) && stock[p.deg] > 0).sort((a, b) => (stock[a.id] || 0) - (stock[b.id] || 0));
    return c[0] || null;
  }
  function actOven() {
    const x = OVEN_X + 13;
    if (oven.st === 'baking') { hint(t('I ugnen - {0} s kvar', Math.ceil(BAKE - oven.t)), x, 150); return; }
    if (oven.st === 'burnt') { play('click'); startBusy('rengor', DUR.rengor, () => { oven.st = 'idle'; say(x, 150, t('Rent igen')); }); return; }
    if (oven.st === 'ready') {
      if (cup || pastry !== null || tray) { hint(t('HÄNDERNA FULLA'), x, 150); return; }
      startBusy('ugn', DUR.ugn, () => { tray = { id: oven.id, n: oven.n }; oven.st = 'idle'; play('slide'); say(x, 150, t('Till montern!'), '#ffd23f'); });
      return;
    }
    const p = ovenPick();
    if (!p) {
      const any = mon.some((q) => q.src === 'ugn');
      hint(any ? t('Ingen deg - köp hos grossisten') : t('Ställ bullar eller kringlor i montern'), x, 150);
      return;
    }
    const n = Math.min(TRAY, stock[p.deg]);
    play('click');
    startBusy('ugn', DUR.ugn, () => {
      stock[p.deg] -= n; oven.st = 'baking'; oven.t = 0; oven.id = p.id; oven.n = n;
      say(x, 150, t('{0} {1} i ugnen', n, t(p.short).toLowerCase()));
    });
  }
  // ---------- smörgåsgrillen: toast på beställning ----------
  function actGrill() {
    const x = GRILL_X + 11;
    if (grill.st === 'grilling') { hint(t('Grillas - {0} s kvar', Math.ceil(GRILL - grill.t)), x, 150); return; }
    if (grill.st === 'burnt') { play('click'); startBusy('rengor', DUR.rengor, () => { grill.st = 'idle'; say(x, 150, t('Rent igen')); }); return; }
    if (grill.st === 'ready') {
      if (pastry !== null || tray) { hint(t('HÄNDERNA FULLA'), x, 150); return; }
      startBusy('grill', DUR.grill, () => { grill.st = 'idle'; pastry = TOAST_I; play('click'); });
      return;
    }
    if (!take('toastpaket')) { hint(t('Slut på toastbröd!'), x, 150); return; }
    play('click');
    startBusy('grill', DUR.grill, () => { grill.st = 'grilling'; grill.t = 0; });
  }
  // ---------- ismaskinen ----------
  function actIs() {
    if (!cup) { hint(t('INGEN KOPP'), ICE.x + 14, 120); return; }
    if (cup.ice) { hint(t('REDAN IS'), ICE.x + 14, 120); return; }
    if (cup.top) { hint(t('ISEN FÖRE TOPPEN'), ICE.x + 14, 120); return; }
    if (!take('is')) { hint(t('Slut på is!'), ICE.x + 14, 120); return; }
    play('click');
    startBusy('is', DUR.is, () => { cup.ice = true; play('ok'); });
  }
  // ovenn och grillen tickar även när du gör annat
  function updMachines(dt) {
    if (oven.st === 'baking') { oven.t += dt; if (oven.t >= BAKE) { oven.st = 'ready'; oven.t = 0; play('bell'); pops.add(OVEN_X + 13, 150, t('Klart i ugnen!'), '#8ee03c'); } }
    else if (oven.st === 'ready') {
      oven.t += dt;
      if (oven.t >= BAKE_BURN) {
        oven.st = 'burnt'; res.used += oven.n * PASTRY[oven.id].cost; play('fel');
        pops.add(OVEN_X + 13, 150, t('BRÄNT!'), '#ff6a6a'); R.say('me', t('Åh nej, bränt!'), { cd: 3, col: '#a02818' });
      }
    }
    if (grill.st === 'grilling') { grill.t += dt; if (grill.t >= GRILL) { grill.st = 'ready'; grill.t = 0; play('ok'); } }
    else if (grill.st === 'ready') {
      grill.t += dt;
      if (grill.t >= GRILL_BURN) { grill.st = 'burnt'; play('fel'); pops.add(GRILL_X + 11, 150, t('BRÄND TOAST!'), '#ff6a6a'); }
    }
  }

  // ---------- servera ----------
  // Domen: d = koppen (null = ingen), p = bakverket (−1 = inget). Utfallet:
  // dr/pr 0 = inget hände, 1 = rätt, 2 = fel; happy = gästen fick allt och betalade.
  function judge(k, d, p, byClerk = false) {
    const r = { dr: 0, pr: 0, happy: 0 };
    if (k.state !== 'wait') return r;
    if (d && !k.gotDrink) { r.dr = sameDrink(d, menu[k.wish]) ? 1 : 2; if (r.dr === 1) k.gotDrink = true; }
    if (p >= 0 && k.pastry >= 0 && !k.gotPastry) { r.pr = p === k.pastry ? 1 : 2; if (r.pr === 1) k.gotPastry = true; }
    if (r.dr === 2) { res.wrong++; k.patience = Math.max(3, k.patience - 8); }
    if (r.dr === 1 || r.pr === 1) {
      k.patience = Math.min(k.pmax, k.patience + 5);
      if (k.gotDrink && (k.pastry < 0 || k.gotPastry)) { pay(k, byClerk); r.happy = 1; }
    }
    return r;
  }
  function pay(k, byClerk) {
    const d = menu[k.wish];
    const amount = d.price + (k.pastry >= 0 ? PASTRIES[k.pastry].price : 0);
    const frac = Math.max(0, k.patience / k.pmax);
    const tip = Math.max(1, Math.round(amount * (0.05 + 0.15 * frac + (byClerk || staff ? friendly * 0.015 : 0))));
    res.guests++; res.happy++; res.revenue += amount; res.tips += tip;
    k.state = 'happy'; k.t = 1.1;
    sayK(k, 45, t('TACK!') + ' +' + kr(amount), '#8ee03c');
    setTimeout(() => sayK(k, 54, t('+{0} dricks', tip), '#ffd23f'), 250);
    // dricks = hjärta (Carl 13 dec); snabb service ger två
    R.emote(k, 'hjarta', { rise: true, life: 1.4, force: true });
    if (frac > 0.7) setTimeout(() => R.emote(k, 'hjarta2', { rise: true, life: 1.3, force: true }), 280);
    if (byClerk) R.say('clerk', t(pick(SAY.clerk)), { cd: 4 });
    else if (Math.random() < 0.4) R.say('me', t(pick(SAY.tack)), { cd: 5 });
  }
  function showServe(k, r) {
    const py = 36, sk = (y, s2, c) => sayK(k, y, s2, c);
    if (r.dr === 1 && !r.happy) sk(py, t('MUMS!'), '#8ee03c');
    else if (r.dr === 2) { sk(py, t('FEL DRYCK!'), '#ff6a6a'); play('fel'); R.emote(k, 'arg', { life: 2, force: true }); R.say('me', t('Oj då!'), { cd: 3 }); }
    if (r.pr === 1 && !r.happy) sk(py - 9, t('GOTT!'), '#8ee03c');
    else if (r.pr === 2) { sk(py - 9, t('FEL BAKVERK!'), '#ff6a6a'); play('fel'); }
    if (r.happy) play(k.pastry >= 0 ? 'register' : 'coin');
    else if (r.dr === 1 || r.pr === 1) play('click');
  }
  function serveTo(k) {
    if (!cup && pastry === null) { hint(t('Gör drycken först'), k.x, 40); return; }
    const r = judge(k, cup, pastry ?? -1);
    if (r.dr === 0 && r.pr === 0) { hint(cup ? t('Hen har redan fått den') : t('Hen vill inte ha det'), k.x, 40); return; }
    showServe(k, r);
    if (r.dr) cup = null;                         // fel dryck ges ändå bort (och kostar)
    if (r.pr === 1) pastry = null;
    else if (r.pr === 2 && pastry !== TOAST_I) { say(k.x, 30, t('Tillbaka i montern'), '#d8d2c0'); putBack(pastry); pastry = null; }
  }

  // ---------- kassören: tar bakverken ur montern och ger dem till gästerna ----------
  function updClerk(dt) {
    if (!clerk) return;
    const W = clerk.w;
    if (clerk.busyT > 0) { clerk.busyT -= dt; if (clerk.busyT <= 0) clerk.fin?.(); return; }
    W.update(dt);
    if (W.path.length) return;
    if (clerk.st === 'idle') {
      const k = customers.find((c) => c.state === 'wait' && c.pastry >= 0 && colOf(c.pastry) >= 0 && !c.gotPastry && !c.claimed && !(pastry === c.pastry) && stock[PASTRIES[c.pastry].id] > 0);
      if (k) {
        k.claimed = true; clerk.target = k; clerk.st = 'fetch';
        W.walkTo(MON_COLS[colOf(k.pastry)], WORK_Y, () => {
          W.dir = 'up';
          clerk.busyT = 0.5; clerk.fin = () => {
            clerk.fin = null;
            const id = PASTRIES[k.pastry].id;
            if (k.state !== 'wait' || k.gotPastry || !take(id)) { k.claimed = false; clerk.st = 'idle'; return; }
            clerk.item = k.pastry; clerk.st = 'carry';
            W.walkTo(k.x, WORK_Y, () => {
              W.dir = 'up'; k.claimed = false;
              if (k.state === 'wait' && !k.gotPastry) { const r = judge(k, null, clerk.item, true); showServe(k, r); if (r.pr === 1 && !r.happy) R.say('clerk', t(pick(SAY.clerk)), { cd: 4 }); }
              else putBack(clerk.item);
              clerk.item = -1; clerk.st = 'idle';
            });
          };
        });
        return;
      }
      if (Math.hypot(W.px - 100, W.py - WORK_Y) > 3) W.walkTo(100, WORK_Y, () => { W.dir = 'up'; });
    }
  }

  // ---------- bagaren, konditorn och baristan (personaltrappan) ----------
  // Varje medarbetare är en egen gubbe i köket: { role, w, look, name, sp, busyT, fin, item } där item är det hen bär.
  const crew = [];
  for (const e of s.staff) {
    if (e.role === 'kassor') continue;
    if (e.role === 'bagare' && !eq.bakugn) continue;
    if (e.role === 'konditor' && !cakeIds.length) continue;
    const home = { bagare: [OVEN_X - 8, 176], konditor: [RACK.x + 30, 150], barista: [GROUPS[1].sx + 8, WORK_Y] }[e.role];
    if (!home) continue;
    const W = createWalker({ top: 116, bottom: 197, left: 8, right: 376, spawn: home, speed: 48 + e.speed * 8 });
    W.setObstacles(obstacles);
    crew.push({ role: e.role, w: W, home, look: staffLook(e.lookSeed), name: nameOf(e.nameIx), sp: 1.25 - e.speed * 0.08, busyT: 0, fin: null, item: null, cakeT: 6 });
  }
  const work = (c, sec, fn) => { c.busyT = sec * c.sp; c.fin = fn; };
  function goHome(c) { if (Math.hypot(c.w.px - c.home[0], c.w.py - c.home[1]) > 3) c.w.walkTo(c.home[0], c.home[1], () => { c.w.dir = c.role === 'bagare' ? 'down' : 'up'; }); }
  function updCrew(dt) {
    for (const c of crew) {
      if (c.busyT > 0) { c.busyT -= dt; if (c.busyT <= 0) { const f = c.fin; c.fin = null; f?.(); } continue; }
      c.w.update(dt);
      if (c.w.path.length) continue;
      if (c.role === 'bagare') updBagare(c);
      else if (c.role === 'konditor') updKonditor(c, dt);
      else if (c.role === 'barista') updBarista(c);
    }
  }
  // bagaren: degen in när ugnen är ledig, plåten till montern när den är klar, rengör om något bränts
  function updBagare(c) {
    if (c.item) {
      const col = mon.findIndex((p) => p.id === c.item.id);
      c.w.walkTo(MON_COLS[Math.max(0, col)], WORK_Y, () => {
        c.w.dir = 'up';
        const it = c.item; if (!it || c.fin) return;
        work(c, 0.4, () => { if (c.item !== it) return; stock[it.id] = (stock[it.id] || 0) + it.n; play('slide'); R.say(c, t(pick(['Nybakat!', 'Varmt och gott!'])), { cd: 8 }); c.item = null; });
      });
      return;
    }
    const at = (fn) => c.w.walkTo(OVEN_X + 4, BENCH_Y, () => { c.w.dir = 'down'; fn(); });
    if (oven.st === 'ready' && oven.t > 0.4) { at(() => work(c, DUR.ugn, () => { if (oven.st !== 'ready') return; c.item = { id: oven.id, n: oven.n }; oven.st = 'idle'; })); return; }
    if (oven.st === 'burnt') { at(() => work(c, DUR.rengor, () => { if (oven.st === 'burnt') oven.st = 'idle'; R.say(c, t('Rent igen'), { cd: 6 }); })); return; }
    const p = oven.st === 'idle' ? ovenPick() : null;
    if (p) { at(() => work(c, DUR.ugn, () => { if (oven.st !== 'idle' || !(stock[p.deg] > 0)) return; const n = Math.min(TRAY, stock[p.deg]); stock[p.deg] -= n; Object.assign(oven, { st: 'baking', t: 0, id: p.id, n }); })); return; }
    goHome(c);
  }
  // konditorn: en tårta i taget vid bagarvagnen, bitarna in i montern; råvarorna dras från kassan
  function updKonditor(c, dt) {
    if (c.item) {
      const col = mon.findIndex((p) => p.id === c.item.id);
      c.w.walkTo(MON_COLS[Math.max(0, col)], WORK_Y, () => {
        c.w.dir = 'up';
        const it = c.item; if (!it || c.fin) return;
        work(c, 0.5, () => {
          if (c.item !== it) return;
          stock[it.id] = (stock[it.id] || 0) + CAKE_SLICES; res.spent = (res.spent || 0) + CAKE_SLICES * PASTRY[it.id].cost;
          play('slide'); R.say(c, t('Ny tårta!'), { cd: 8 }); c.item = null;
        });
      });
      return;
    }
    c.cakeT -= dt;
    const want = cakeIds.filter((id) => (stock[id] || 0) < 3).sort((a, b) => (stock[a] || 0) - (stock[b] || 0))[0];
    if (want && c.cakeT <= 0) {
      c.w.walkTo(c.home[0], c.home[1], () => {
        c.w.dir = 'left';
        R.emote(c, 'not', { life: 1.4 });
        work(c, 9, () => { c.item = { id: want, n: CAKE_SLICES }; c.cakeT = 4; });
      });
      return;
    }
    goHome(c);
  }
  // baristan: tar den väntande gäst som väntat längst och som ingen gör en dryck åt, gör drycken och serverar
  const stepTime = (d) => DUR.mala + DUR.brygg * (d.base === 'bonor' ? 1 : 0) + (d.base !== 'bonor' ? DUR.kakao : 0) + (d.milk ? DUR.anga : 0) + (d.syrup ? DUR.sirap : 0) + (d.top ? 0.7 : 0) + (d.ice ? DUR.is : 0) + 1.2;
  function updBarista(c) {
    if (c.item) {
      const k = c.target;
      if (!k || k.state !== 'wait' || k.gotDrink) { c.item = null; c.target = null; if (k) k.claimedD = false; return; }
      c.w.walkTo(k.x, WORK_Y, () => {
        c.w.dir = 'up'; k.claimedD = false;
        if (k.state === 'wait' && !k.gotDrink) { const r = judge(k, c.item, -1, true); showServe(k, r); if (!r.happy) R.say(c, t(pick(SAY.clerk)), { cd: 4 }); }
        c.item = null; c.target = null;
      });
      return;
    }
    const k = customers.filter((q) => q.state === 'wait' && !q.gotDrink && !q.claimedD && !(cup && sameDrink(cup, menu[q.wish])))
      .sort((a, b) => a.patience / a.pmax - b.patience / b.pmax)[0];
    if (k && makeable(menu[k.wish])) {
      const d = menu[k.wish];
      k.claimedD = true; c.target = k;
      c.w.walkTo(GROUPS[1].sx, WORK_Y, () => {
        c.w.dir = 'up';
        if (!needsOf(d).every((id) => stock[id] > 0)) { k.claimedD = false; c.target = null; return; }
        for (const id of needsOf(d)) take(id);
        R.say(c, t(pick(SAY.strax)), { cd: 9 });
        work(c, stepTime(d), () => { c.item = { base: d.base, milk: d.milk, syrup: d.syrup, top: d.top, ice: d.ice }; play('ok'); });
      });
      return;
    }
    goHome(c);
  }
  function drawCrew(ctx, c) {
    const W = c.w, walking = W.path.length > 0, hold = !!c.item;
    const frame = c.busyT > 0 ? 9 : hold ? (walking ? [7, 9, 8, 9][Math.floor(tm * 8.5) % 4] : 9) : walking ? WALK_SEQ[Math.floor(tm * 8.5) % 4] : (Math.sin(tm * 1.6 + W.px) > 0.92 ? 4 : 0);
    drawPerson(ctx, W.px, W.py, c.look, W.dir, frame);
    if (!hold) return;
    const x = Math.round(W.px) + (W.dir === 'left' ? -3 : 3), y = Math.round(W.py) - 11;
    if (c.role === 'barista') drawAt(ctx, drinkSprite(c.item), x, y);
    else if (c.role === 'bagare') drawAt(ctx, trayCanvas(c.item.id), x, y + 2);
    else drawAt(ctx, platedPastry(c.item.id), x, y);
  }

  // ---------- nästa steg för en ny spelare (pil över stationen) ----------
  function nextStep() {
    const k = customers.filter((c) => c.state === 'wait').sort((a, b) => a.patience - b.patience)[0];
    if (!k) return null;
    const d = menu[k.wish];
    if (!k.gotDrink) {
      if (cup) {
        if (sameDrink(cup, d)) return { x: k.x, y: 40, label: t('Servera!') };
        const ok = cup.base === d.base && (!cup.milk || d.milk) && (!cup.syrup || cup.syrup === d.syrup) && (!cup.top || cup.top === d.top) && (!cup.ice || d.ice);
        if (!ok) return { x: DISK_X, y: 168, label: t('Fel - häll ut') };
        if (d.ice && !cup.ice) return { x: ICE.x + 14, y: 124, label: t('Is') };
        if (d.milk && !cup.milk) return { x: WAND.x, y: 62, label: t('Ånga') };
        if (d.syrup && !cup.syrup) return { x: SYRUP_X[d.syrup], y: 166, label: t('Sirap') };
        const tx = { konst: KONST_X, gradde: GRADDE_X, kanel: KANEL_X }[d.top];
        if (d.top && !cup.top) return { x: tx, y: 166, label: t(d.top === 'konst' ? 'Lattekonst' : d.top === 'gradde' ? 'Grädde' : 'Kanel') };
      } else if (d.base === 'bonor') return dose ? { x: GROUPS[0].x, y: 62, label: t('Brygg') } : { x: GRIND.x, y: 44, label: t('Mala') };
      else if (d.base === 'kakao') return { x: KAKAO_X, y: 166, label: t('Kakao') };
      else return { x: TE_X, y: 166, label: t('Te') };
    }
    if (k.pastry >= 0 && !k.gotPastry && (!clerk || k.pastry === TOAST_I)) {
      if (pastry === k.pastry) return { x: k.x, y: 40, label: t('Servera!') };
      if (k.pastry === TOAST_I) return grill.st === 'ready' ? { x: GRILL_X + 11, y: 166, label: t('Ta toasten') } : grill.st === 'idle' ? { x: GRILL_X + 11, y: 166, label: t('Grilla') } : null;
      return { x: MON_COLS[colOf(k.pastry)], y: 46, label: t('Montern') };
    }
    return null;
  }

  function handleDown(x, y) {
    if (closing) return;
    if (busy) { queued = [x, y]; return; }
    // en väntande gäst (bubblan, huvudet eller disken framför hen)
    const k = customers.find((c) => c.state === 'wait' && Math.abs(c.x - x) < 17 && y >= 30 && y < CT.face);
    if (k) { go(k.x, WORK_Y, 'up', () => { if (k.state === 'wait') serveTo(k); }); return; }
    // disken: monter, maskin, kvarn
    if (y >= 44 && y < CT.base + 6) {
      if (x >= MON.x0 && x < MON.x1) { const c = x < 34 ? 0 : x < 58 ? 1 : 2; go(MON_COLS[c], WORK_Y, 'up', () => actMonter(c)); return; }
      if (x >= MAC.x0 && x < 297) { const g = x < 266 ? 0 : 1; go(GROUPS[g].sx, WORK_Y, 'up', () => actBrygg(g)); return; }
      if (x >= 297 && x < 320) { go(WAND.sx, WORK_Y, 'up', actAnga); return; }
      if (x >= 320 && x < 350) { go(GRIND.sx, WORK_Y, 'up', actMala); return; }
    }
    // ismaskinen (där mjölkbackarna stod)
    if (L.ice && x < ICE.x + 28 && y >= 128 && y < 168) { go(ICE.sx + 4, 150, 'left', actIs); return; }
    // bakbänken: bara utrustning du har köpt
    if (y >= 160) {
      if (Math.abs(x - DISK_X) < 22) { go(DISK_X, BENCH_Y, 'down', actDisk); return; }
      if (eq.vattenkokare && Math.abs(x - TE_X) < 14) { go(TE_X, BENCH_Y, 'down', () => actBase('te', TE_X)); return; }
      if (stageN >= 2 && eq.siraphylla) for (const [id, sx] of Object.entries(SYRUP_X)) {
        if (Math.abs(x - sx) <= 6) {
          if (ING[id].kop && !owns(ING[id].kop)) { hint(t('Gourmetsirap - i butiken'), sx, 150); G.butik.show('las', 'gourmet'); return; }
          go(sx, BENCH_Y, 'down', () => actSirap(id)); return;
        }
      }
      if (Math.abs(x - KAKAO_X) < 16) { go(KAKAO_X, BENCH_Y, 'down', () => actBase('kakao', KAKAO_X)); return; }
      if (stageN >= 2 && eq.graddsifon && Math.abs(x - GRADDE_X) < 10) { go(GRADDE_X, BENCH_Y, 'down', () => actTop('gradde', GRADDE_X)); return; }
      if (eq.kryddhylla && Math.abs(x - KANEL_X) < 11) { go(KANEL_X, BENCH_Y, 'down', () => actTop('kanel', KANEL_X)); return; }
      if (eq.bakugn && x >= OVEN_X - 1 && x < OVEN_X + 27) { go(OVEN_X + 13, BENCH_Y, 'down', actOven); return; }
      if (eq.lattekannor && Math.abs(x - KONST_X) < 16) { go(KONST_X, BENCH_Y, 'down', () => actTop('konst', KONST_X)); return; }
      if (eq.grill && x >= GRILL_X - 2) { go(GRILL_X + 11, BENCH_Y, 'down', actGrill); return; }
    }
    walker.walkTo(x, y);
  }

  // ---------- ritning av det som rör sig ----------
  function drawMe(ctx, look = BARISTA_LOOK) {
    const walking = (walker.path.length > 0 || walker.keyMove) && !busy;
    const hold = !!cup || pastry !== null;
    let frame;
    if (busy) frame = 9;
    else if (hold) frame = walking ? [7, 9, 8, 9][Math.floor(tm * 8.5) % 4] : 9;
    else frame = walking ? WALK_SEQ[Math.floor(tm * 8.5) % 4] : (Math.sin(tm * 2) > 0.9 ? 4 : 0);
    drawPerson(ctx, walker.px, walker.py, look, walker.dir, frame);
  }
  function drawHeld(ctx) {
    const dir = walker.dir, px = Math.round(walker.px), hy = Math.round(walker.py) - 12;
    const atStation = busy && ['brygg', 'anga', 'konst', 'disk', 'sirap', 'gradde', 'kanel'].includes(busy.kind);
    const cs = cup && !atStation ? drinkSprite(cup) : null, ps = pastry !== null ? platedPastry(PASTRIES[pastry].id) : null;
    const cxo = dir === 'left' ? -8 : dir === 'right' ? 8 : dir === 'up' ? -4 : 5;
    const pxo = dir === 'left' ? -2 : dir === 'right' ? 2 : dir === 'up' ? 5 : -6;
    if (ps) drawAt(ctx, ps, px + pxo, hy + 1);
    if (cs) drawAt(ctx, cs, px + cxo, hy);
    if (tray) drawAt(ctx, trayCanvas(tray.id), px + (dir === 'left' ? -4 : dir === 'right' ? 4 : 0), hy + 2);
  }
  function drawClerk(ctx) {
    const W = clerk.w, walking = W.path.length > 0, hold = clerk.item >= 0;
    const frame = clerk.busyT > 0 ? 9 : hold ? (walking ? [7, 9, 8, 9][Math.floor(tm * 8.5) % 4] : 9) : walking ? WALK_SEQ[Math.floor(tm * 8.5) % 4] : (Math.sin(tm * 1.6) > 0.92 ? 4 : 0);
    drawPerson(ctx, W.px, W.py, clerk.look, W.dir, frame);
    if (hold) drawAt(ctx, platedPastry(PASTRIES[clerk.item].id), Math.round(W.px) + (W.dir === 'left' ? -3 : 3), Math.round(W.py) - 11);
  }
  // namnlappen över huvudet: vad koppen i handen är just nu
  function drawCupTag(ctx) {
    if (!cup || busy) return;
    const m = menu.find((d) => sameDrink(cup, d));
    const s2 = m ? m.name.toUpperCase() : '...';
    const w = textW(SMALL, s2) + 6, x = clamp(Math.round(walker.px - w / 2), 1, FW - w - 1);
    const y = walker.py < 140 ? Math.round(walker.py) + 3 : Math.round(walker.py) - 50;
    ctx.fillStyle = 'rgba(23,21,26,0.82)'; ctx.fillRect(x, y, w, 9);
    ctxText(ctx, SMALL, s2, x + 3, y + 2, m ? '#ffe9a8' : '#b8b0a0');
  }
  function drawCustomer(ctx, k) {
    const moving = k.state === 'walk' || k.state === 'leave' || k.state === 'exit' || k.state === 'qwalk';
    const carrying = k.state === 'exit';
    const ph = Math.floor(tm * 8.5 + k.id * 0.37) % 4;
    const frame = carrying ? [7, 9, 8, 9][ph] : moving ? WALK_SEQ[ph] : (Math.sin(tm * 1.7 + k.id) > 0.92 ? 4 : 0);
    // i kön tittar man mot disken och ibland ut mot oss
    const qdir = Math.sin(tm * 0.6 + k.id * 1.3) > 0.55 ? 'down' : 'right';
    drawPerson(ctx, k.x, k.y, k.look, moving ? k.dir : k.state === 'queue' ? qdir : 'down', frame);
    if (carrying) {
      const x = Math.round(k.x), hy = Math.round(k.y) - 11;
      if (k.gotPastry) drawAt(ctx, platedPastry(PASTRIES[k.pastry].id), x + 3, hy + 1);
      drawAt(ctx, drinkSprite(menu[k.wish]), x + 8, hy);
      steamWisp(ctx, x + 7, hy - 12, k.id);
    }
  }
  function steamWisp(ctx, x, y, seed) {
    for (let i = 0; i < 3; i++) {
      const ph = (tm * 0.8 + i * 0.33 + seed * 0.17) % 1;
      ctx.fillStyle = `rgba(255,255,255,${(0.55 * (1 - ph)).toFixed(2)})`;
      ctx.fillRect(x + Math.round(Math.sin(tm * 3 + i * 2 + seed) * 1.2), y - Math.round(ph * 7), 1, 1);
    }
  }
  function drawServed(ctx) {
    for (const k of customers) {
      if (k.state !== 'wait' && k.state !== 'happy') continue;
      if (k.gotDrink) { drawAt(ctx, drinkSprite(menu[k.wish]), k.x - 7, 89); steamWisp(ctx, k.x - 8, 75, k.id); }
      if (k.gotPastry) drawAt(ctx, platedPastry(PASTRIES[k.pastry].id), k.x + 8, 90);
    }
  }
  function drawTalk(ctx) {
    for (const q of talk) {
      if (q.age < 0) continue;
      const a = q.age < 1.6 ? 1 : Math.max(0, 1 - (q.age - 1.6) / 0.5);
      const w = textW(SMALL, q.txt) + 6, y = Math.round(q.y);
      const x = w >= TALK_X1 - TALK_X0 ? ((TALK_X0 + TALK_X1 - w) >> 1) : clamp(Math.round(q.x - w / 2), TALK_X0, TALK_X1 - w);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#17151a'; ctx.fillRect(x + 1, y, w - 2, 9); ctx.fillRect(x, y + 1, w, 7);
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(x + 1, y + 1, w - 2, 7);
      ctx.fillStyle = '#17151a'; ctx.fillRect(clamp(Math.round(q.x), x + 2, x + w - 3) - 1, y + 9, 3, 1);
      ctxText(ctx, SMALL, q.txt, x + 3, y + 2, '#3a2810');
      ctx.globalAlpha = 1;
    }
  }
  function drawBubbles(ctx) {
    for (const k of customers) {
      if (k.state !== 'wait') continue;
      const both = k.pastry >= 0, d = menu[k.wish];
      const dHot = !!cup && !k.gotDrink && sameDrink(cup, d);
      const pHot = pastry !== null && both && !k.gotPastry && pastry === k.pastry;
      const hot = dHot || pHot;
      const iw = both ? 33 : 19, ih = 18;
      const tip = TIP_Y - (hot && (tm * 4 | 0) % 2 ? 1 : 0);
      const [ix, iy] = bubble(ctx, Math.round(k.x), tip, iw, ih, hot);
      const ds = drinkSprite(d);
      ctx.globalAlpha = k.gotDrink ? 0.35 : 1;
      ctx.drawImage(ds, ix + 1 + ((17 - ds.width) >> 1), iy + 15 - ds.height);
      ctx.globalAlpha = 1;
      // numret på menytavlan
      ctx.fillStyle = '#b8281e'; ctx.fillRect(ix, iy, 5, 7);
      ctxText(ctx, SMALL, String(k.wish + 1), ix + 1, iy + 1, '#fff4e0');
      if (k.gotDrink) checkMark(ctx, ix + 6, iy + 5);
      if (both) {
        const ps = pastrySprite(PASTRIES[k.pastry].id);
        ctx.globalAlpha = k.gotPastry ? 0.35 : 1;
        ctx.drawImage(ps, ix + 19 + ((14 - ps.width) >> 1), iy + 14 - ps.height);
        ctx.globalAlpha = 1;
        if (k.gotPastry) checkMark(ctx, ix + 21, iy + 5);
      }
      const left = clamp(k.patience / k.pmax, 0, 1), bw = iw - 4;
      ctx.fillStyle = '#cfc6b2'; ctx.fillRect(ix + 2, iy + 16, bw, 2);
      ctx.fillStyle = left > 0.5 ? '#45b964' : left > 0.27 ? '#f0b429' : '#d9433b';
      ctx.fillRect(ix + 2, iy + 16, Math.max(1, Math.round(bw * left)), 2);
    }
  }
  // montern: bakverken som finns (högst fyra av varje sort syns)
  function drawMonter(ctx) {
    const slots = [[-6, 80], [6, 80], [-6, 67], [6, 67]];
    mon.forEach((p, c) => {
      const sp = pastrySprite(p.id), n = Math.min(4, stock[p.id] || 0);
      for (let i = 0; i < n; i++) { const [dx, by] = slots[i]; drawAt(ctx, sp, MON_COLS[c] + dx, by); }
      if (!(stock[p.id] > 0)) { ctx.fillStyle = 'rgba(23,21,26,.7)'; ctx.fillRect(MON_COLS[c] - 10, 70, 21, 8); ctxText(ctx, SMALL, t('SLUT'), MON_COLS[c] - 8, 72, '#ff8a7a'); }
    });
  }
  function drawMachineLive(ctx) {
    const brew = busy && busy.kind === 'brygg', steam = busy && busy.kind === 'anga', grind = busy && busy.kind === 'mala';
    const p1 = brew ? 0.82 + Math.sin(tm * 40) * 0.03 : 0.3 + Math.sin(tm * 0.7) * 0.02;
    const p2 = steam ? 0.45 + Math.sin(tm * 30) * 0.05 : 0.62 + Math.sin(tm * 0.5) * 0.02;
    needle(ctx, MANO[0].x, MANO[0].y, p1);
    needle(ctx, MANO[1].x, MANO[1].y, p2);
    for (let g = 0; g < nGroups; g++) {
      const on = brew && busy.g === g;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = on && i === 1 ? ((tm * 6 | 0) % 2 ? '#8ef08a' : '#45b964') : i === 3 ? '#e8b230' : '#1e2a24';
        ctx.fillRect(GROUPS[g].x - 5 + i * 3, 62, 2, 1);
      }
    }
    if (brew) {
      const g = GROUPS[busy.g], f = busy.t / busy.dur;
      drawAt(ctx, drinkSprite(f < 0.45 ? null : { base: 'bonor' }), g.x, 86);
      if (f > 0.12 && f < 0.92) for (const sx of [g.x - 2, g.x + 2]) for (let y = 73; y <= 76; y++) {
        ctx.fillStyle = (y + (tm * 20 | 0)) % 3 === 0 ? '#c88a4a' : '#5a2c12';
        ctx.fillRect(sx, y, 1, 1);
      }
    }
    if (steam) {
      const f = busy.t / busy.dur, jig = (tm * 20 | 0) % 2;
      drawPitcher(ctx, WAND.x - 3, 79 + jig, 0);
      for (let i = 0; i < 22; i++) {
        const ph = (tm * 1.1 + i / 22) % 1, sz = 1 + Math.floor(ph * 3.6);
        const x = WAND.x + Math.round(Math.sin(tm * 3.4 + i * 2.1) * (1 + ph * 7)) - (sz >> 1), y = 78 - Math.round(ph * 40);
        ctx.fillStyle = `rgba(255,255,255,${(0.95 * Math.pow(1 - ph, 0.8)).toFixed(2)})`;
        ctx.fillRect(x, y, sz, sz);
      }
      if ((tm * 18 | 0) % 2) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(WAND.x - 4, 80, 2, 1); ctx.fillRect(WAND.x + 5, 79, 2, 1); }
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(WAND.x - 2, 79 + jig, Math.min(5, 2 + Math.floor(f * 4)), 1);
    }
    ctx.fillStyle = dose ? '#6ef06a' : '#3a2a22';
    ctx.fillRect(GRIND.x + 4, 69, 1, 1);
    if (dose || grind) {
      const f = grind ? busy.t / busy.dur : 1, h = Math.ceil(f * 2);
      ctx.fillStyle = '#4a2a18'; ctx.fillRect(GRIND.x - 3, 76 - h, 7, h);
      ctx.fillStyle = '#6a4028'; ctx.fillRect(GRIND.x - 2, 76 - h, 4, 1);
    }
    if (grind) {
      for (let y = 73; y < 76; y++) { ctx.fillStyle = (y + (tm * 24 | 0)) % 2 ? '#6a4028' : '#3a2014'; ctx.fillRect(GRIND.x, y, 1, 1); }
      for (let i = 0; i < 6; i++) {
        const bx = GRIND.x - 5 + ((i * 7 + (tm * 30 | 0)) % 11), by = 54 + ((i * 3 + (tm * 25 | 0)) % 6);
        ctx.fillStyle = i % 2 ? '#3a1e10' : '#7a4a26'; ctx.fillRect(bx, by, 2, 1);
      }
    }
    for (const p of puffs) {
      ctx.fillStyle = `rgba(255,255,255,${(0.5 * (1 - p.age / p.life)).toFixed(2)})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
  }
  function drawBenchLive(ctx) {
    const b = busy;
    if (b && b.kind === 'konst') {
      const f = b.t / b.dur, x = KONST_X;
      drawAt(ctx, drinkSprite(f < 0.6 ? cup : { ...cup, top: 'konst' }), x, 191);
      drawPitcher(ctx, x - 12, 180, f < 0.85 ? 1 : 0);
      if (f < 0.85) { ctx.fillStyle = '#fffaf0'; ctx.fillRect(x - 4, 180, 1, 2); ctx.fillRect(x - 3, 182, 1, 1); }
    }
    if (b && (b.kind === 'kakao' || b.kind === 'te')) {
      const f = b.t / b.dur, x = b.kind === 'te' ? TE_X : KAKAO_X;
      if (f > 0.3) drawAt(ctx, drinkSprite({ base: b.kind === 'te' ? 'te' : 'kakao' }), x, 191);
      for (let i = 0; i < 6; i++) {
        const ph = (f * 2 + i * 0.17) % 1;
        ctx.fillStyle = b.kind === 'te' ? `rgba(255,255,255,${(0.7 * (1 - ph)).toFixed(2)})` : `rgba(138,86,52,${(0.8 * (1 - ph)).toFixed(2)})`;
        ctx.fillRect(x - 3 + ((i * 5) % 7), 178 - Math.round(ph * 8), 1, 1);
      }
    }
    if (b && (b.kind === 'sirap' || b.kind === 'gradde' || b.kind === 'kanel')) {
      const f = b.t / b.dur, x = b.kind === 'sirap' ? SYRUP_X[b.id] : b.kind === 'gradde' ? GRADDE_X : KANEL_X;
      drawAt(ctx, drinkSprite(f < 0.7 ? cup : { ...cup, [b.kind === 'sirap' ? 'syrup' : 'top']: b.kind === 'sirap' ? b.id : b.kind }), x, 191);
      const col = b.kind === 'sirap' ? 'rgba(220,150,60,.9)' : b.kind === 'gradde' ? 'rgba(255,252,244,.95)' : 'rgba(150,80,30,.9)';
      for (let i = 0; i < 5; i++) { const ph = (f * 3 + i * 0.2) % 1; ctx.fillStyle = col; ctx.fillRect(x - 2 + (i % 3), 176 + Math.round(ph * 6), 1, 1); }
    }
    if (b && b.kind === 'disk') {
      const f = b.t / b.dur;
      if (f < 0.6 && cup) drawAt(ctx, drinkSprite(cup), DISK_X + 4, 186);
      for (let i = 0; i < 5; i++) {
        const ph = (f * 3 + i * 0.2) % 1;
        ctx.fillStyle = `rgba(200,230,255,${(0.9 * (1 - ph)).toFixed(2)})`;
        ctx.fillRect(DISK_X - 6 + i * 3, 186 - Math.round(Math.sin(ph * Math.PI) * 5), 1, 1);
      }
    }
    for (const n of notes) glyphCtx(ctx, NOTE, Math.round(n.x), Math.round(n.y), `rgba(${n.c},${(1 - n.age / 2.2).toFixed(2)})`);
  }
  // lagret syns under stationerna: siffran i en liten lapp, röd när det är slut
  function drawStockTags(ctx) {
    const tags = [['bonor', GRIND.x, 108], ['mjolk', WAND.x, 108], ['kakao', KAKAO_X, 210]];
    if (eq.vattenkokare) tags.push(['te', TE_X, 210]);
    if (eq.kryddhylla) tags.push(['kanel', KANEL_X, 210]);
    if (eq.grill) tags.push(['toastpaket', GRILL_X + 11, 210]);
    if (L.ice) tags.push(['is', ICE.x + 14, 167]);
    if (eq.bakugn) { const p = ovenPick(); if (p) tags.push([p.deg, OVEN_X + 13, 210]); }
    if (stageN >= 2 && eq.graddsifon) tags.push(['gradde', GRADDE_X, 210]);
    if (stageN >= 2 && eq.siraphylla) for (const [id, x] of Object.entries(SYRUP_X)) if (!ING[id].kop || owns(ING[id].kop)) tags.push([id, x, 172]);
    for (const [id, x, y] of tags) {
      const n = stock[id], col = n <= 0 ? '#ff6a6a' : n < 5 ? '#ffd23f' : '#e8dcc0';
      const sN = String(Math.min(99, n)), w = textW(SMALL, sN);
      ctx.fillStyle = 'rgba(20,12,10,.6)'; ctx.fillRect(x - (w >> 1) - 1, y, w + 2, 7);
      ctxText(ctx, SMALL, sN, x - (w >> 1), y + 1, col);
    }
  }
  function drawArrow(ctx, st2) {
    const bob = Math.round(Math.sin(tm * 6) * 1.5), x = Math.round(st2.x), y = Math.round(st2.y) + bob;
    ctx.fillStyle = '#17151a'; ctx.fillRect(x - 4, y - 7, 9, 5); ctx.fillRect(x - 2, y - 2, 5, 2); ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 3, y - 6, 7, 3); ctx.fillRect(x - 1, y - 3, 3, 2); ctx.fillRect(x, y - 1, 1, 1);
    const w = textW(SMALL, st2.label) + 6, lx = clamp(x - (w >> 1), 1, FW - w - 1);
    ctx.fillStyle = 'rgba(23,21,26,.88)'; ctx.fillRect(lx, y - 17, w, 9);
    ctxText(ctx, SMALL, st2.label, lx + 3, y - 15, '#ffd23f');
  }
  function drawClock(ctx) {
    const cx = 367, cy = 30, mins = Math.min(1, tm / DAY_SECONDS) * (CLOSE_H - OPEN_H) * 60 + OPEN_H * 60;
    const hand = (a, len, col) => { ctx.fillStyle = col; for (let r = 1; r <= len; r++) ctx.fillRect(cx + Math.round(Math.sin(a) * r), cy - Math.round(Math.cos(a) * r), 1, 1); };
    hand(((mins % 720) / 720) * Math.PI * 2, 3, '#2a2018');
    hand(((mins % 60) / 60) * Math.PI * 2, 5, '#2a2018');
    ctx.fillStyle = '#c9a44a'; ctx.fillRect(cx, cy, 1, 1);
  }
  const clockText = () => {
    const mins = Math.min(1, tm / DAY_SECONDS) * (CLOSE_H - OPEN_H) * 60;
    const h = OPEN_H + Math.floor(mins / 60), m = Math.floor(mins % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  // ---------- dagens slut ----------
  function finish() {
    if (finished) return;
    finished = true;
    if (demo) { G.goto('flerspelare', { msg: t('Bra bryggt! Dagen hos {0} är slut', demo.namn) }); return; }
    const row = endDay(s, { ...res, stock });
    G.persist();
    if (s.day === 2) { G.st8?.('intro_klar'); G.st8?.('dag_1_klar'); }
    if (row.profit > 0 && !s.wonOnce) { G.st8?.('forsta_vinst'); s.wonOnce = true; G.persist(); }
    if (row.stars === 5 && s.fiveStarDays === 1) { G.st8?.('fem_stjarnor'); G.happy?.('5stjarnor'); }
    G.goto('evening', { row });
  }

  // det som rör sig av sig självt (puffar, noter, prat, reaktioner): både hos värden och hos besökaren
  function ambient(dt) {
    pops.update(dt);
    wispIn -= dt;
    if (wispIn <= 0) { wispIn = 2.5 + Math.random() * 3; for (let i = 0; i < 4; i++) puffs.push({ x: WAND.x + (Math.random() * 2 | 0), y: 81 - i, vx: (Math.random() - 0.5) * 3, age: -i * 0.12, life: 1.3 }); }
    for (const p of puffs) { p.age += dt; if (p.age > 0) { p.y -= 9 * dt; p.x += p.vx * dt + Math.sin(p.age * 6) * 0.08; } }
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].age > puffs[i].life) puffs.splice(i, 1);
    noteIn -= dt;
    if (noteIn <= 0) { noteIn = 1.1 + Math.random(); notes.push({ x: RADIO.x + 4 + Math.random() * 4, y: RADIO.y - 4, age: 0, c: ['240,210,120', '250,170,200', '170,220,250'][(Math.random() * 3) | 0] }); }
    for (const n of notes) { n.age += dt; n.y -= 7 * dt; n.x += Math.sin(n.age * 4) * 0.12; }
    for (const q of talk) q.age += dt;
    for (let i = talk.length - 1; i >= 0; i--) if (talk[i].age > 2.1) talk.splice(i, 1);
    for (let i = notes.length - 1; i >= 0; i--) if (notes[i].age > 2.2) notes.splice(i, 1);
    R.update(dt);
  }

  const api = {
    name: 'day',
    update(dt) {
      ambient(dt);
      if (closing) {
        doneT += dt;
        for (const k of customers) { if (k.state === 'leave') k.x -= 44 * dt; else if (k.state === 'exit') k.x += 44 * dt; }
        if (doneT > 2.2) finish();
        return;
      }
      tm += dt;
      if (outOfStockT > 0) outOfStockT -= dt;
      if (tm >= DAY_SECONDS) {
        closing = true; busy = null; queued = null; walker.stop();
        for (const k of customers) if (k.state === 'wait' || k.state === 'walk') { if (k.gotDrink) { res.guests++; res.revenue += menu[k.wish].price; } else res.closed++; k.state = 'leave'; k.dir = 'left'; k.y = CUST_Y - 3; }
        for (const k of customers) if (inQueue(k)) { k.state = 'leave'; k.dir = 'left'; }
        play('bell');
        return;
      }
      if (busy) {
        busy.t += dt;
        if (busy.t >= busy.dur) { const b = busy; busy = null; b.fin(); if (queued) { const q = queued; queued = null; handleDown(q[0], q[1]); } }
      } else {
        const kx = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0), ky = (G.keys.down ? 1 : 0) - (G.keys.up ? 1 : 0);
        if (kx || ky) walker.step(kx, ky, dt); else walker.keyMove = false;
        walker.update(dt);
      }
      updClerk(dt);
      updMachines(dt);
      updCrew(dt);
      // nya gäster: tätare mitt i rusningen, med bättre meny och i en större lokal
      custIn -= dt;
      if (custIn <= 0 && tm > DAY_SECONDS - LAST_ORDER) custIn = 1e9;
      if (custIn <= 0) {
        const avgStars = menu.reduce((a, m) => a + CGROUPS.reduce((b, g) => b + starsFor(m, g.id, m.price) * g.share, 0), 0) / menu.length;
        const rush = Math.sin(Math.min(1, tm / DAY_SECONDS) * Math.PI);
        if (spawn()) custIn = (7.2 - 2.6 * rush + hash(seq, 7, 3) * 2.4) * (1.2 - 0.1 * (avgStars - 3)) * (stageN >= 2 ? 0.8 : 1);
        else custIn = 1;
      }
      const pf = 1 - friendly * 0.04;
      promoteQueue();
      for (const k of customers) {
        if (inQueue(k)) updQueuer(k, dt, pf);
        else if (k.state === 'walk') {
          const tx = SPOTS[k.spot], sp = 38 * dt;
          if (Math.abs(tx - k.x) <= sp) {
            k.x = tx; k.y = CUST_Y; k.state = 'wait'; k.dir = 'down'; play('chirp'); sayOrder(k);
            const waiting = customers.filter((c) => c.state === 'wait' && !c.gotDrink).length;
            if (waiting >= 2) R.say('me', t(pick(SAY.strax)), { cd: 7 });
            else if (clerk && clerk.st === 'idle' && Math.random() < 0.35) R.say('clerk', t(pick(SAY.hej)), { cd: 6 });
          } else { k.x += Math.sign(tx - k.x) * sp; k.dir = tx < k.x ? 'left' : 'right'; }
        } else if (k.state === 'wait') {
          // reaktioner medan hen väntar vid disken: suck vid halva tålamodet, ilska på slutet
          const frac = k.patience / k.pmax;
          if (frac < 0.5 && !k.e1) { k.e1 = true; R.emote(k, pick(['prickar', 'svett', 'klocka']), { life: 1.8 }); }
          if (frac < 0.27 && !k.e2) { k.e2 = true; R.emote(k, 'arg', { life: 2.2, force: true }); }
          if (k.patience < 8) { k.eT = (k.eT || 0) - dt; if (k.eT <= 0) { k.eT = 1.6; R.emote(k, 'utrop', { life: 0.9, force: true }); } }
          k.patience -= dt * pf;
          if (k.patience <= 0) {
            k.state = 'leave'; k.dir = 'left'; k.y = CUST_Y - 3; play('miss');
            if (k.gotDrink) { res.guests++; res.revenue += menu[k.wish].price; sayK(k, 36, t('Bakverket kom aldrig'), '#ffd23f'); }
            else { res.left++; sayK(k, 36, t('GICK...'), '#d8d2c0'); R.emote(k, 'arg', { life: 1.6, force: true }); }
          }
        } else if (k.state === 'happy') {
          k.t -= dt;
          if (k.t <= 0) { k.state = 'exit'; k.dir = 'right'; k.y = CUST_Y - 3; }
        } else if (k.state === 'leave') { k.x -= 44 * dt; if (k.x < -16) k.gone = true; }
        else if (k.state === 'exit') { k.x += 44 * dt; if (k.x > FW + 16) k.gone = true; }
      }
      customers = customers.filter((k) => !k.gone);
    },
    down(x, y) { handleDown(x, y); },
    click(r) { if (!closing) hudClick(G, r.id); },
    key(code) {
      if (closing) return;
      if (code === 'Space' || code === 'KeyE' || code === 'Enter') {
        // närmaste station framför baristan
        handleDown(Math.round(walker.px), walker.py < 150 ? 70 : 186);
      }
    },
    draw(ctx) {
      ctx.drawImage(L.back, 0, 0);
      drawClock(ctx);
      [...customers].sort((a, b) => a.y - b.y || a.x - b.x).forEach((k) => drawCustomer(ctx, k));
      // de som tittar in (främlingar): står längst till höger på gästernas sida
      tittare.forEach((b, i) => { b.w.px = FW - 14 - i * 13; b.w.py = CUST_Y - 2; drawPerson(ctx, b.w.px, b.w.py, b.look, 'down', 0); });
      ctx.drawImage(L.counter, 0, 0);
      // Startpaketets guldkopp står på disken bredvid kortterminalen (köpet lovar den, Apple 3.1.1)
      if (owns('starter') || owns('allt')) { const gc = goldCup(); ctx.drawImage(gc, 118, 90 - gc.height); }
      drawMonter(ctx);
      ctx.drawImage(L.glass, 0, 0);
      drawMachineLive(ctx);
      for (const b of others) if (b.busy) withB(b, () => drawMachineLive(ctx));
      drawServed(ctx);
      const list = [];
      const up = walker.dir === 'up';
      list.push({ fy: walker.py + (up ? 0.01 : -0.01), draw: () => drawMe(ctx) });
      list.push({ fy: walker.py + (up ? -0.01 : 0.01), draw: () => drawHeld(ctx) });
      if (clerk) list.push({ fy: clerk.w.py, draw: () => drawClerk(ctx) });
      for (const c of crew) list.push({ fy: c.w.py, draw: () => drawCrew(ctx, c) });
      for (const b of others) list.push({ fy: b.w.py, draw: () => withB(b, () => { drawMe(ctx, b.look); drawHeld(ctx); }) });
      list.push({ fy: CRATES.y, draw: () => ctx.drawImage(L.crates, CRATES.x, CRATES.y - L.crates.height + 1) });
      list.push({ fy: BUCKET.y, draw: () => ctx.drawImage(L.bucket, BUCKET.x, BUCKET.y - L.bucket.height + 1) });
      if (L.rack) list.push({ fy: RACK.y, draw: () => ctx.drawImage(L.rack, RACK.x - 1, RACK.y - L.rack.height + 3) });
      list.sort((a, b) => a.fy - b.fy).forEach((d) => d.draw());
      ctx.drawImage(L.bench, 0, 0);
      if (eq.bakugn) drawOvenLive(ctx, OVEN_X, 182, oven.st, oven.st === 'baking' ? oven.t / BAKE : oven.st === 'ready' ? oven.t / BAKE_BURN : 1, tm);
      if (eq.grill) drawGrillLive(ctx, GRILL_X, 182, grill.st, grill.st === 'grilling' ? grill.t / GRILL : grill.st === 'ready' ? grill.t / GRILL_BURN : 1, tm);
      if (L.ice) drawIceLive(ctx, ICE.x + 2, ICE.y, !!(busy && busy.kind === 'is'), tm);
      drawBenchLive(ctx);
      for (const b of others) if (b.busy) withB(b, () => drawBenchLive(ctx));
      drawStockTags(ctx);
      drawBubbles(ctx);
      R.draw(ctx, FW);
      drawTalk(ctx);
      drawCupTag(ctx);
      if (tutorial && !closing) { const ns = nextStep(); if (ns) drawArrow(ctx, ns); }
      pops.draw(ctx);
      if (tm < 8 && !closing && !gast) {
        const s2 = t('Tryck på stationerna för att göra drycken - sedan på gästen!'), w = textW(SMALL, s2) + 8;
        ctx.globalAlpha = tm > 7 ? 8 - tm : 1;
        ctx.fillStyle = 'rgba(23,21,26,0.88)'; ctx.fillRect((FW - w) >> 1, 140, w, 10);
        ctxText(ctx, SMALL, s2, ((FW - w) >> 1) + 4, 143, '#ffd23f');
        ctx.globalAlpha = 1;
      }
      drawHud(ctx, s, { clock: clockText(), right: 340 });
      if (!closing && !gast) hudButtons(ctx, G, { pause: true });
      drawBadges(ctx);
      if (gast && !closing) drawVisit(ctx);
      const f = Math.min(1, tm / DAY_SECONDS);
      ctx.fillStyle = '#3a2a20'; ctx.fillRect(0, 18, FW, 1);
      ctx.fillStyle = f > 0.85 ? '#ff6a4a' : '#ffd23f'; ctx.fillRect(0, 18, Math.round(FW * f), 1);
      if (closing) {
        ctx.fillStyle = 'rgba(23,21,26,0.55)'; ctx.fillRect(0, 19, FW, FH - 19);
        const s3 = t('Stängt!'), w = textW(BIG, s3, 3);
        ctx.fillStyle = '#17151a'; ctx.fillRect((FW >> 1) - (w >> 1) - 8, 84, w + 16, 37);
        ctx.fillStyle = '#5a3420'; ctx.fillRect((FW >> 1) - (w >> 1) - 6, 86, w + 12, 33);
        ctxText(ctx, BIG, s3, (FW >> 1) - (w >> 1), 92, '#fff4c0', 3);
        txt(ctx, t('Gäster {0} · Nöjda {1} · Kassa +{2}', res.guests, res.happy, kr(res.revenue + res.tips)), FW >> 1, 126, '#fff4c0', { align: 'center', shadow: '#17151a' });
      }
    },
    _debug: null,
  };

  // ---------- för testerna (tools/play-test.mjs, tools/shot.mjs) ----------
  api._debug = {
    res, stock,
    time: () => tm,
    setTime(v) { tm = v; },
    calm() { custIn = 1e9; customers.length = 0; },
    spawnAny() { const k = spawn(); return k ? k.state : null; },
    machines: () => ({ oven: oven.st, grill: grill.st, tray: tray ? tray.id : null }),
    ovenFast(burn = false) { if (oven.st === 'baking') { oven.st = 'ready'; oven.t = burn ? BAKE_BURN : 0; } else if (burn && oven.st === 'ready') oven.t = BAKE_BURN; },
    grillFast() { if (grill.st === 'grilling') grill.t = GRILL; },
    crew: () => crew.map((c) => ({ role: c.role, x: Math.round(c.w.px), y: Math.round(c.w.py), item: c.item ? (c.item.id || c.item.base) : null })),
    setPatience(frac) { for (const k of customers) k.patience = k.pmax * frac; },
    reactions: () => R.list.map((e) => e.id || e.text),
    forceCustomer(wish = 0, pastryK = -1) { const k = spawn(true, wish, pastryK); return k ? { id: k.id, wish: k.wish, pastry: k.pastry, spot: k.spot, x: SPOTS[k.spot] } : null; },
    customers: () => customers.map((k) => ({ id: k.id, wish: k.wish, pastry: k.pastry, state: k.state, x: Math.round(k.x), spot: k.spot, gotDrink: k.gotDrink, gotPastry: k.gotPastry, group: k.group, patience: +k.patience.toFixed(1) })),
    recipe: (i) => ({ ...menu[i] }),
    // klickpunkter (spelpixlar) för klicktester
    spots: { mala: [GRIND.x, 60], brygg: [GROUPS[0].x, 60], brygg2: [GROUPS[1].x, 60], anga: [WAND.x + 6, 70], konst: [KONST_X, 188], kakao: [KAKAO_X, 188], te: [TE_X, 188], gradde: [GRADDE_X, 188], kanel: [KANEL_X, 188], disk: [DISK_X, 188], sirap: Object.fromEntries(Object.entries(SYRUP_X).map(([k, x]) => [k, [x, 176]])), monter: MON_COLS.map((x) => [x, 70]), gast: SPOTS.map((x) => [x, 70]) },
    carrying: () => ({ cup: cup ? { ...cup } : null, pastry, dose, drink: cup ? menu.findIndex((d) => sameDrink(cup, d)) : -1 }),
    makeDrink(i) { const d = menu[i]; cup = { base: d.base, milk: d.milk, syrup: d.syrup, top: d.top }; return true; },
    pickPastry(c = 0) { pastry = c; return c; },
    busy: () => (busy ? busy.kind : null),
    idle: () => !busy && !queued && walker.path.length === 0,
    place(x, y, dir = 'down') { walker.stop(); walker.px = x; walker.py = y; walker.dir = dir; },
    freeze(kind, g = 0, frac = 0.6) {
      const map = { mala: GRIND.sx, brygg: GROUPS[g].sx, anga: WAND.sx, konst: KONST_X, kakao: KAKAO_X, te: TE_X, disk: DISK_X, kanel: KANEL_X };
      const bench = !['mala', 'brygg', 'anga'].includes(kind);
      walker.stop(); walker.px = map[kind]; walker.py = bench ? BENCH_Y : WORK_Y; walker.dir = bench ? 'down' : 'up';
      if (['anga', 'konst', 'disk', 'kanel'].includes(kind)) cup = { base: 'bonor', milk: kind !== 'anga', syrup: null, top: null };
      if (kind === 'brygg') dose = true;
      busy = { kind, t: frac * DUR[kind], dur: 1e9, fin: () => {}, g, col: 0 };
    },
    nextStep,
    finishNow() { tm = DAY_SECONDS; },
    clerk: () => (clerk ? { st: clerk.st, x: Math.round(clerk.w.px), item: clerk.item } : null),
  };
  // ---------- TILLSAMMANS («Spela ihop», D:\GamesProjects\tycoon-samspel, förlagan är Pixel Pizza 0.3.0) ----------
  // Carl 13 dec: «man kan vara två i samma ställe och ha det tillsammans … om man besöker cafét så ser man det från
  // andra sidan och allt som händer i realtid». Värden kör dagen som vanligt; vännerna som kommer in får en egen barista
  // i samma kafé (samma maskin, monter och gäster). Deras tryck kommer över rummet (server/src/rum.js) och körs med
  // withB(), som byter in deras gångare, händer och pågående moment. Värden skickar läget tio gånger i sekunden;
  // besökaren ritar bara det den får och simulerar ingenting. Främlingar (rollen gast) tittar in från gästernas sida.
  const DIRS = ['down', 'up', 'left', 'right'];
  const r1 = (v) => Math.round((v || 0) * 10) / 10;
  const wOut = (W) => [Math.round(W.px), Math.round(W.py), Math.max(0, DIRS.indexOf(W.dir)), W.path.length > 0 || W.keyMove ? 1 : 0];
  const cupOut = (c) => (c ? [c.base, c.milk ? 1 : 0, c.syrup || 0, c.top || 0, c.ice ? 1 : 0] : 0);
  const cupIn = (a) => (a ? { base: a[0], milk: !!a[1], syrup: a[2] || null, top: a[3] || null, ice: !!a[4] } : null);
  const busyOut = (b) => (b ? [b.kind, r1(b.t), r1(Math.min(b.dur, 99)), b.g || 0, b.id || 0, b.col || 0] : 0);
  const busyIn = (a) => (a ? { kind: a[0], t: a[1], dur: a[2], g: a[3], id: a[4] || undefined, col: a[5], fin: () => {} } : null);
  const handsOut = () => [cupOut(cup), pastry ?? -1, tray ? [tray.id, tray.n] : 0, busyOut(busy)];
  function handsIn(a) { cup = cupIn(a[0]); pastry = a[1] >= 0 ? a[1] : null; tray = a[2] ? { id: a[2][0], n: a[2][1] } : null; busy = busyIn(a[3]); }
  const others = [];   // de andra baristorna: { kod, namn, w, look, cup, pastry, busy, queued, tray }
  const tittare = [];  // främlingar som tittar in: { kod, namn, look, w: { px, py } }
  const myKod = G.V?.me?.()?.kod || null;
  const hashKod = (kod, m) => [...String(kod)].reduce((a, c) => (a * m + c.charCodeAt(0)) >>> 0, 7);
  const newTittare = (kod, namn) => ({ kod, namn: namn || '?', look: { ...makeLook(seedRng(hashKod(kod, 37))), kid: false }, w: { px: FW - 14, py: CUST_Y - 2, dir: 'down', path: [] } });
  function friendLook(kod) {
    const n = hashKod(kod, 31);
    return { ...makeLook(seedRng(n)), kid: false, top: 'tee', shirt: ['#2f8f46', '#3a7bd5', '#b8462a', '#8a4ad0', '#e07a2a'][n % 5], accent: '#f4f1ea', hat: null, glasses: false, bag: null, phones: false, apron: true, build: 5, pants: '#2b2b30', shoes: '#1c1c1c' };
  }
  function newBarista(kod, namn, at = [230, 152]) {
    const w = createWalker({ top: 116, bottom: 197, left: 8, right: 376, spawn: at, speed: 92 });
    w.setObstacles(obstacles);
    return { kod, namn: namn || '?', w, look: friendLook(kod), cup: null, pastry: null, busy: null, queued: null, tray: null };
  }
  // kör fn som baristan b (hennes gångare, händer och pågående moment)
  function withB(b, fn) {
    const sv = [walker, cup, pastry, busy, queued, tray];
    walker = b.w; cup = b.cup; pastry = b.pastry; busy = b.busy; queued = b.queued; tray = b.tray;
    try { return fn(); } finally { b.cup = cup; b.pastry = pastry; b.busy = busy; b.queued = queued; b.tray = tray; [walker, cup, pastry, busy, queued, tray] = sv; }
  }
  function tickBarista(dt) {   // inne i withB: momentet går klart, annars går hon
    if (busy) { busy.t += dt; if (busy.t >= busy.dur) { const b = busy; busy = null; b.fin(); if (queued) { const q = queued; queued = null; handleDown(q[0], q[1]); } } }
    else walker.update(dt);
  }
  // namnskyltarna: spelarikonen och namnet ovanför varje spelare. Tryck på en som inte är din vän → vänförfrågan
  let badges = [];
  function drawBadges(ctx) {
    badges = [];
    const list = [...(gast ? [{ kod: gast.kod, namn: gast.namn, w: walker, vard: true }] : []), ...others, ...tittare];
    if (!list.length || closing) return;
    const placed = [];
    for (const b of list) {
      const self = b.kod === myKod, van = self || (b.vard && !besok?.gast) || !!G.V?.arVan?.(b.kod);
      const nm = self ? t('Du') : fit(b.namn, 60), w = textW(SMALL, nm) + 13 + (van ? 0 : 6);
      const x = Math.max(1, Math.min(FW - w - 1, Math.round(b.w.px) - (w >> 1)));
      let y = Math.max(20, Math.round(b.w.py) - 52);
      while (placed.some((q) => x < q.x + q.w + 1 && q.x < x + w + 1 && Math.abs(q.y - y) < 11)) y -= 11;
      placed.push({ x, y, w });
      ctx.fillStyle = self ? 'rgba(80,60,10,.9)' : 'rgba(23,21,26,.88)'; ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = self ? GOLD : '#8ad8ff'; ctx.fillRect(x, y + 9, w, 1);
      ctx.drawImage(ICONS.person, x + 2, y + 1);
      ctxText(ctx, SMALL, nm, x + 10, y + 2, self ? GOLD : '#e8f6ff');
      if (!van) ctx.drawImage(ICONS.plus, x + w - 6, y + 3);
      if (!self) { badges.push({ x, y, w }); ui.add('spelare:' + b.kod, x, y - 1, w, 13, b); }
    }
  }
  const badgeAt = (x, y) => badges.some((b) => x >= b.x && x < b.x + b.w && y >= b.y - 1 && y < b.y + 12);
  function befriend(b) {
    if (!G.V?.me?.()) return;
    if (G.V.arVan(b.kod) || b.kod === DEMO_KOD) { pops.add(b.w?.px ?? FW >> 1, 150, t('{0} är din vän', b.namn), '#8ad8ff'); return; }
    playRaw('click');
    G.V.fraga(b.kod).then((j) => {
      if (!j.ok) pops.add(FW >> 1, 150, t('Det gick inte just nu'), '#ff6a6a');
      else { pops.add(FW >> 1, 150, j.vanner ? t('Ni är vänner nu: {0}', b.namn) : t('Förfrågan skickad till {0}', b.namn), '#8ee03c'); if (j.vanner) G.pushTill?.(); }
    });
  }

  // ----- värden -----
  let host = null;
  function openRoom() {
    if (besok || finished || !myKod) return;
    const conn = G.V.rum(myKod, {
      msg: hostMsg,
      stangd: (why) => {
        if (!host || host.conn !== conn) return;
        host.conn = null; others.length = 0; tittare.length = 0; net.on = false;
        if (!host.left && why !== 'ersatt') setTimeout(() => { if (host && !host.left && !host.conn) openRoom(); }, 4000);
      },
    });
    if (!conn) return;
    host = host || { left: false, sendT: 0, lookT: 0, looks: new Set() };
    host.conn = conn;
  }
  function sendInit() {
    host?.conn?.send({ t: 'init', save: { ...s, history: [] } });
    host.looks.clear();
  }
  const keyTap = () => handleDown(Math.round(walker.px), walker.py < 150 ? 70 : 186);
  function hostMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hej') {   // (åter)ansluten: de som redan är inne
      for (const a of m.alla || []) {
        if (a.vard || a.kod === myKod || others.some((b) => b.kod === a.kod) || tittare.some((b) => b.kod === a.kod)) continue;
        if (a.roll === 'gast') tittare.push(newTittare(a.kod, a.namn)); else others.push(newBarista(a.kod, a.namn));
      }
      net.on = others.length + tittare.length > 0;
      if (net.on) sendInit();
    } else if (m.t === 'in') {
      if (m.roll === 'gast') {
        if (!tittare.some((b) => b.kod === m.kod)) tittare.push(newTittare(m.kod, m.namn));
        pops.add(FW >> 1, 150, t('{0} tittar in', m.namn || '?'), '#8ad8ff');
      } else {
        if (!others.some((b) => b.kod === m.kod)) others.push(newBarista(m.kod, m.namn));
        pops.add(FW >> 1, 150, t('{0} kom in och brygger med dig!', m.namn || '?'), '#8ad8ff');
      }
      net.on = true; sendInit(); playRaw('door');
      G.st8?.(m.roll === 'gast' ? 'titta_in' : 'besok_in');
    } else if (m.t === 'ut') {
      const i = others.findIndex((b) => b.kod === m.kod), j = tittare.findIndex((b) => b.kod === m.kod);
      if (i >= 0) { const b = others[i]; if (b.pastry !== null) withB(b, () => { putBack(pastry); pastry = null; }); others.splice(i, 1); pops.add(FW >> 1, 150, t('{0} gick hem', m.namn || '?'), '#d8d2c0'); }
      if (j >= 0) tittare.splice(j, 1);
      net.on = others.length + tittare.length > 0;
    } else if (m.fran && m.roll !== 'gast' && (m.t === 'tap' || m.t === 'e')) {   // bara vänner får brygga
      const b = others.find((o) => o.kod === m.fran);
      if (!b || closing || finished) return;
      if (m.t === 'tap') { const x = Number(m.x), y = Number(m.y); if (Number.isFinite(x) && Number.isFinite(y)) withB(b, () => handleDown(clamp(Math.round(x), 0, FW), clamp(Math.round(y), 0, FH))); }
      else withB(b, keyTap);
    }
  }
  function hostTick(dt) {
    if (!host || !(others.length || tittare.length)) return;
    if (!closing) for (const b of others) withB(b, () => tickBarista(dt));
    host.sendT -= dt; host.lookT -= dt;
    if (host.sendT > 0) return;
    host.sendT = 0.1;
    if (host.lookT <= 0) { host.looks.clear(); host.lookT = 3; }   // utseendena skickas om då och då (ett tappat meddelande)
    const cs = customers.map((k) => {
      const o = [k.id, Math.round(k.x), Math.round(k.y), Math.max(0, DIRS.indexOf(k.dir)), k.state, k.wish, k.pastry, (k.gotDrink ? 1 : 0) + (k.gotPastry ? 2 : 0), k.spot, r1(k.patience), r1(k.pmax), k.q ?? 0];
      if (!host.looks.has(k.id)) { o.push(k.look); host.looks.add(k.id); }
      return o;
    });
    host.conn?.send({
      t: 's', d: r1(tm), cl: closing ? 1 : 0, cs,
      h: [...wOut(walker), ...handsOut()],
      g: others.map((b) => [b.kod, b.namn, ...wOut(b.w), ...withB(b, handsOut)]),
      dz: dose ? 1 : 0, ov: [oven.st, r1(oven.t), oven.id || 0, oven.n], gr: [grill.st, r1(grill.t)], st: stock, rs: res,
      ck: clerk ? [...wOut(clerk.w), clerk.item, clerk.busyT > 0 ? 1 : 0] : 0,
      cr: crew.map((c) => [...wOut(c.w), c.item || 0, c.busyT > 0 ? 1 : 0]),
      tt: tittare.map((b) => [b.kod, b.namn]),
      ev: net.ev.splice(0, 40),
    });
    if (net.ev.length > 200) net.ev.length = 0;
  }

  // ----- besökaren -----
  let visit = null, visitOff = null;
  function setW(W, a, snap) {
    W.tx = a[0]; W.ty = a[1]; W.dir = DIRS[a[2]] || 'down'; W.keyMove = !!a[3]; W.path = []; W.onArrive = null;
    if (snap || Math.hypot(W.px - a[0], W.py - a[1]) > 40) { W.px = a[0]; W.py = a[1]; }
  }
  function reactTarget(ref) {
    if (ref === 'me' || ref === 'clerk') return ref;
    if (Array.isArray(ref) && ref[0] === 'k') return customers.find((k) => k.id === ref[1]) || null;
    if (Array.isArray(ref) && ref[0] === 'c') return crew[ref[1]] || null;
    return null;
  }
  function applySnap(m) {
    const first = !visit.got;
    visit.got = true; visit.quiet = 0;
    tm = m.d || 0; closing = !!m.cl;
    const old = new Map(customers.map((k) => [k.id, k]));
    customers = (m.cs || []).map((c) => {
      let k = old.get(c[0]);
      if (!k) k = { id: c[0], x: c[1], y: c[2], look: c[12] || visit.looks.get(c[0]) || lookFor('kontor') };
      if (c[12]) { k.look = c[12]; visit.looks.set(c[0], c[12]); }
      k.tx = c[1]; k.ty = c[2];
      if (Math.hypot(k.x - c[1], k.y - c[2]) > 40) { k.x = c[1]; k.y = c[2]; }
      k.dir = DIRS[c[3]] || 'down'; k.state = c[4]; k.wish = c[5]; k.pastry = c[6];
      k.gotDrink = !!(c[7] & 1); k.gotPastry = !!(c[7] & 2); k.spot = c[8]; k.patience = c[9]; k.pmax = c[10] || 1; k.q = c[11];
      return k;
    });
    if (m.h) { setW(walker, m.h, first); handsIn(m.h.slice(4)); }
    const g = m.g || [];
    for (let i = others.length - 1; i >= 0; i--) if (!g.some((a) => a[0] === others[i].kod)) others.splice(i, 1);
    for (const a of g) {
      let b = others.find((o) => o.kod === a[0]);
      const isNew = !b;
      if (!b) { b = newBarista(a[0], a[1], [a[2], a[3]]); others.push(b); }
      setW(b.w, a.slice(2, 6), isNew); withB(b, () => handsIn(a.slice(6)));
    }
    dose = !!m.dz;
    if (m.ov) Object.assign(oven, { st: m.ov[0], t: m.ov[1], id: m.ov[2] || null, n: m.ov[3] });
    if (m.gr) Object.assign(grill, { st: m.gr[0], t: m.gr[1] });
    if (m.st) Object.assign(stock, m.st);
    if (m.rs) Object.assign(res, m.rs);
    if (clerk && m.ck) { setW(clerk.w, m.ck, first); clerk.item = m.ck[4]; clerk.busyT = m.ck[5] ? 0.3 : 0; }
    (m.cr || []).forEach((a, i) => { const c = crew[i]; if (!c) return; setW(c.w, a, first); c.item = a[4] || null; c.busyT = a[5] ? 0.3 : 0; });
    const tt = m.tt || [];
    for (let i = tittare.length - 1; i >= 0; i--) if (!tt.some((a) => a[0] === tittare[i].kod)) tittare.splice(i, 1);
    for (const a of tt) if (!tittare.some((b) => b.kod === a[0])) tittare.push(newTittare(a[0], a[1]));
    for (const e of m.ev || []) {
      if (e[0] === 'p') pops.add(e[1], e[2], e[3], e[4]);
      else if (e[0] === 's') playRaw(e[1], e[2] || undefined);
      else if (e[0] === 't') talk.push({ x: e[1], y: 22, age: e[3] || 0, txt: String(e[2]) });
      else if (e[0] === 'r') { const tg = reactTarget(e[2]); if (tg && (e[1] === 'say' || e[1] === 'emote')) R[e[1]](tg, e[3], e[4] || undefined); }
    }
  }
  function endVisit(msg) {
    if (!visit || visit.done) return;
    visit.done = true;
    try { besok?.conn.close(); } catch { /* redan stängd */ }
    G.goto('flerspelare', { msg });
  }
  function visitUpdate(dt) {
    tm += dt; ambient(dt);
    visit.quiet += dt;
    if (visit.quiet > 12) { endVisit(t('Tappade kontakten med {0}', besok.namn)); return; }
    const ease = Math.min(1, dt * 12);
    const glide = (W) => { if (W.tx === undefined) return; W.px += (W.tx - W.px) * ease; W.py += (W.ty - W.py) * ease; };
    glide(walker); for (const b of others) glide(b.w); if (clerk) glide(clerk.w); for (const c of crew) glide(c.w);
    for (const k of customers) { if (k.tx === undefined) continue; k.x += (k.tx - k.x) * ease; k.y += (k.ty - k.y) * ease; }
    if (busy) busy.t += dt;
    if (visit.tap) { visit.tap.t -= dt; if (visit.tap.t <= 0) visit.tap = null; }
  }
  function drawVisit(ctx) {
    const s2 = besok?.gast ? t('Du tittar in hos {0}', gast.namn) : t('Hos {0}', gast.namn), w = textW(SMALL, s2) + 16;
    ctx.fillStyle = 'rgba(23,21,26,.9)'; ctx.fillRect(4, 189, w, 11);
    ctx.drawImage(ICONS.person, 6, 191);
    ctxText(ctx, SMALL, s2, 14, 192, '#8ad8ff');
    btn(ctx, 'lamna', 4, 202, 52, 12, t('Gå hem'), { style: 'paper', font: SMALL });
    if (!visit.got) txt(ctx, t('Går in …'), FW >> 1, 150, '#fff4c0', { align: 'center', shadow: '#17151a' });
    if (visit.tap) { ctx.fillStyle = GOLD; const { x, y } = visit.tap, r = Math.round((0.4 - visit.tap.t) * 12); ctx.fillRect(x - r, y, 2 * r + 1, 1); ctx.fillRect(x, y - r, 1, 2 * r + 1); }
  }
  let botT = 2, meB = null;
  if (demo) {
    // demovännen: jag är den andra baristan, värdens barista är en bot som följer guidens steg
    meB = newBarista(myKod || 'DU', t('Du')); others.push(meB);
    visit = { got: true, quiet: 0, done: false, looks: new Map(), tap: null };
  } else if (besok) {
    visit = { got: false, quiet: 0, done: false, looks: new Map(), tap: null };
    customers = []; walker.stop();
    besok.box.h = (m) => {
      if (m.t === 's') applySnap(m);
      else if (m.t === 'slut') endVisit(t('Dagen är slut hos {0}', besok.namn));
      else if (m.t === 'in' && m.kod !== myKod) pops.add(FW >> 1, 150, t('{0} kom in', m.namn || '?'), '#8ad8ff');
      else if (m.t === 'ut' && m.kod !== besok.kod) pops.add(FW >> 1, 150, t('{0} gick hem', m.namn || '?'), '#d8d2c0');
    };
    besok.box.c = (why) => endVisit(why === 'ersatt' ? t('Du gick in från en annan telefon') : t('{0} stängde för dagen', besok.namn));
  } else if (myKod) {
    // rummet öppnas när man har minst en vän (också om vännen läggs till mitt under dagen)
    if ((G.V.state.vanner || []).length) openRoom();
    else visitOff = G.V.on((stt) => { if (!host && stt.vanner.length && !finished) openRoom(); });
  }

  const baseUpdate = api.update, baseDown = api.down, baseClick = api.click, baseKey = api.key;
  function demoTick(dt) {
    if (closing) return;
    for (const b of others) withB(b, () => tickBarista(dt));
    if (visit.tap) { visit.tap.t -= dt; if (visit.tap.t <= 0) visit.tap = null; }
    botT -= dt;
    if (botT > 0 || busy || walker.path.length) return;
    botT = 0.9 + Math.random() * 0.9;
    const ns = nextStep();
    if (ns) handleDown(ns.x, ns.y + 8);
  }
  api.besok = !!gast;
  api.update = (dt) => {
    if (besok) { visitUpdate(dt); return; }
    baseUpdate(dt);
    if (demo) demoTick(dt); else hostTick(dt);
  };
  api.down = (x, y) => {
    if (!gast) { baseDown(x, y); return; }
    if (closing || badgeAt(x, y)) return;
    if (y >= 200 && x < 60) return;   // Gå hem-knappen
    visit.tap = { x: Math.round(x), y: Math.round(y), t: 0.4 };
    if (demo) { withB(meB, () => handleDown(x, y)); return; }
    if (besok.gast) { if (!visit.hint) { visit.hint = true; pops.add(FW >> 1, 150, t('Bli vänner för att brygga ihop'), '#ffd23f'); } return; }
    besok.conn.send({ t: 'tap', x: Math.round(x), y: Math.round(y) });
  };
  api.click = (r) => {
    if (r.id.startsWith('spelare:')) { befriend(r.data); return; }
    if (gast) { if (r.id === 'lamna') { playRaw('click'); endVisit(''); } return; }
    baseClick(r);
  };
  api.key = (code) => {
    if (!gast) { baseKey(code); return; }
    if (code === 'Space' || code === 'KeyE' || code === 'Enter') { if (demo) withB(meB, keyTap); else if (!besok.gast) besok.conn.send({ t: 'e' }); }
    if (code === 'Escape') endVisit('');
  };
  // scenen byts (main.js goto): värden stänger rummet (besökarna får «slut»), besökaren går ut
  api.leave = () => {
    visitOff?.();
    if (host) { host.left = true; host.conn?.send({ t: 'slut' }); host.conn?.close(); host.conn = null; }
    if (besok && visit && !visit.done) { visit.done = true; try { besok.conn.close(); } catch { /* ok */ } }
  };
  api._debug.others = () => others.map((b) => ({ kod: b.kod, namn: b.namn, x: Math.round(b.w.px), y: Math.round(b.w.py), cup: b.cup ? { ...b.cup } : null, pastry: b.pastry, busy: b.busy ? b.busy.kind : null }));
  api._debug.tittare = () => tittare.map((b) => ({ kod: b.kod, namn: b.namn }));
  api._debug.net = () => ({ host: !!host?.conn, visit: visit ? { got: visit.got } : null, on: net.on, tittare: tittare.length });
  if (!besok) spawn(true);   // en gäst står redan vid disken när dagen börjar (besökaren får värdens gäster)
  return api;
}
