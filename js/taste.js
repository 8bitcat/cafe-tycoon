// Smakprofil → betyg per kundgrupp, provpanelens kommentarer och namnförslag.
// Ingen DOM här (Node-testerna läser filen också).
import { ING, GROUPS, GROUP, KONST_TASTE, costOf, suggestPrice } from './data.js';

// Dryckens smakprofil: basen, mjölken (som mildrar det beska), sirapen och toppingen
export function profileOf(d) {
  const P = [0, 0, 0, 0, 0];
  const add = (v) => v.forEach((x, i) => { P[i] += x; });
  add(ING[d.base].taste);
  if (d.milk) { add(ING.mjolk.taste); P[1] -= 1.0; }
  if (d.syrup) { add(ING[d.syrup].taste); P[1] -= 0.4; }
  if (d.top === 'konst') add(KONST_TASTE);
  else if (d.top) add(ING[d.top].taste);
  if (d.ice) { add(ING.is.taste); P[1] -= 0.3; }
  return P.map((v) => Math.max(0, v));
}
const sat = (v) => (Math.min(v, 3.4) - 1) / 1.5;

// Betyg 1–5 (decimaltal) och skälen bakom, för en grupp. price = dryckens pris i kronor.
export function rateFor(d, gid, price = d.price) {
  const g = GROUP[gid], P = profileOf(d), why = [];
  let s = 3.0;
  P.forEach((v, i) => { s += g.like[i] * sat(v) * 0.7; });
  const extras = (d.milk ? 1 : 0) + (d.syrup ? 1 : 0) + (d.top ? 1 : 0);
  if (P[1] > 2 && g.like[1] < 0) { s -= 0.9; why.push([1.1, 'besk']); }
  if (P[0] > 2.6 && gid === 'kontor') { s -= 0.6; why.push([0.9, 'sot']); }
  if (P[0] > 3.4) { s -= (P[0] - 3.4) * 0.8; why.push([0.8 + P[0] - 3.4, 'sot']); }
  if (d.base === 'bonor' && !d.milk && gid === 'familjer') { s -= 0.6; why.push([1.2, 'starkt']); }
  if (d.base === 'te' && d.syrup === 'karamell') { s -= 0.5; why.push([0.7, 'konstig']); }
  if (d.base === 'kakao' && !d.milk) { s -= 0.8; why.push([1.0, 'vattnig']); }
  if (extras === 0 && d.base !== 'bonor') { s -= 0.3; why.push([0.5, 'trakig']); }
  if (d.top === 'konst') why.push([0.45, 'vacker']);
  // isdrycker: studenterna älskar dem, pensionärerna vill ha det varmt
  if (d.ice && gid === 'studenter') { s += 0.5; why.push([0.5, 'svalt']); }
  if (d.ice && gid === 'pensionarer') { s -= 0.6; why.push([0.8, 'kallt']); }
  if (P[3] > 1.2 && g.like[3] > 0.5) why.push([0.45, 'kryddig']);
  const delta = (price - g.budget) / g.budget;
  if (delta > 0) { s -= delta * 3.2; if (delta > 0.2) why.push([0.6 + delta * 2, 'dyr']); }
  else { s += Math.min(0.4, -delta * 1.0); if (delta < -0.2 && gid === 'studenter') why.push([0.5, 'billig']); }
  return { v: Math.max(1, Math.min(5, s)), why };
}
export const starsFor = (d, gid, price) => Math.max(1, Math.min(5, Math.round(rateFor(d, gid, price).v)));
export const ratingsOf = (d, price) => Object.fromEntries(GROUPS.map((g) => [g.id, starsFor(d, g.id, price)]));

// Provpanelens kommentar (en nyckel som översätts)
export function commentFor(d, gid, price, rng = Math.random) {
  const r = rateFor(d, gid, price), st = Math.round(r.v);
  const POS = ['vacker', 'kryddig', 'billig', 'svalt'];
  const neg = r.why.filter(([, k]) => !POS.includes(k)).sort((a, b) => b[0] - a[0]);
  if (st <= 3 && neg.length) return 'k_' + neg[0][1];
  const pos = r.why.find(([, k]) => POS.includes(k));
  if (st >= 4 && pos && rng() < 0.6) return 'k_' + pos[1];
  if (st >= 5) return gid === 'familjer' ? 'k_barnen' : rng() < 0.5 ? 'k_basta' : 'k_mums';
  if (st === 4) return neg.length && rng() < 0.4 ? 'k_' + neg[0][1] : rng() < 0.5 ? 'k_god' : 'k_godig';
  if (st === 3) return 'k_okej';
  return 'k_nej';
}
export const COMMENT = {
  k_besk: 'För beskt för mig.', k_sot: 'Alldeles för sött.', k_starkt: 'Barnen kan inte dricka det!', k_konstig: 'Karamell i te?!',
  k_vattnig: 'Vattnig utan mjölk.', k_trakig: 'Lite tråkig.', k_vacker: 'Så vacker kopp!', k_kryddig: 'Härligt kryddig!',
  k_dyr: 'För dyr.', k_billig: 'Billig och god!', k_barnen: 'Barnen älskar den!', k_basta: 'Bästa på länge!', k_mums: 'Mums!',
  k_god: 'God!', k_godig: 'Riktigt god.', k_okej: 'Helt okej.', k_nej: 'Nej tack.',
  k_svalt: 'Skönt svalt!', k_kallt: 'För kallt för mig.',
};

// Namnförslag ur receptet (klassiker först). Returnerar svenska namn; i18n översätter.
export function nameIdeas(d) {
  const out = [];
  const b = d.base, m = !!d.milk, sy = d.syrup, tp = d.top;
  if (d.ice) {
    if (b === 'bonor') out.push(m ? (sy === 'karamell' ? 'Iskaramellatte' : sy === 'vanilj' ? 'Isvaniljlatte' : 'Islatte') : 'Iskaffe');
    else if (b === 'kakao') out.push(tp === 'gradde' ? 'Chokladfrappé' : 'Iskakao');
    else out.push(m ? 'Iste latte' : 'Iste');
    out.push('Sommarkoppen', 'Kall special');
    return [...new Set(out)];
  }
  if (b === 'bonor') {
    if (!m && !sy && !tp) out.push('Espresso');
    if (!m && tp === 'gradde' && !sy) out.push('Wienerkaffe');
    if (m && !sy && !tp) out.push('Cappuccino');
    if (m && !sy && tp === 'konst') out.push('Latte');
    if (m && sy && tp === 'konst') out.push(sy === 'vanilj' ? 'Vaniljlatte' : sy === 'karamell' ? 'Karamellatte' : sy === 'hassel' ? 'Hasselnötslatte' : 'Pepparkakslatte');
    if (m && tp === 'kanel') out.push('Kanelcappuccino');
    if (m && tp === 'gradde') out.push(sy ? 'Gräddlatte' : 'Kaffe med grädde');
  } else if (b === 'kakao') {
    if (m && !tp) out.push('Varm choklad');
    if (m && tp === 'gradde') out.push('Choklad med grädde');
    if (tp === 'kanel') out.push('Kanelkakao');
    if (sy === 'pepparkaka') out.push('Julkakao');
  } else {
    if (!m && !sy && !tp) out.push('Te');
    if (m && tp === 'kanel') out.push('Chai latte');
    if (m && !tp) out.push('Te latte');
    if (sy === 'vanilj') out.push('Vaniljte');
  }
  out.push('Husets special', 'Morgonkoppen', 'Hörnets favorit');
  return [...new Set(out)];
}

// Prisförslaget («Förslag»-knappen): råvarupåslaget från data.js, men aldrig så dyrt att gruppen som tycker bäst om
// drycken säger «för dyr». Tak = den gruppens budget + 15 %, avrundat nedåt till hela femmor.
export function fairPrice(d) {
  const best = GROUPS.reduce((a, g) => (rateFor(d, g.id, g.budget).v > rateFor(d, a.id, a.budget).v ? g : a), GROUPS[0]);
  const cap = Math.floor((best.budget * 1.15) / 5) * 5;
  return Math.max(Math.ceil((costOf(d) + 8) / 5) * 5, Math.min(suggestPrice(d), cap));
}
