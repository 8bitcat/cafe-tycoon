// Sparfilen och spelets ekonomi: kassa, lager, meny, historik, personal, lokalsteg.
// Sparas i localStorage under 'cafetycoon.save' med ett versionsfält (v) så att äldre
// sparfiler kan uppgraderas i migrate().
import { FIRST_NAMES } from './core/people.js';
import { owns } from './kop.js';
import { START, STAGES, HIRE_RULE, ING, INGREDIENTS, PASTRIES, PASTRY, PACK, TRAY, MENU_MAX, SLOT_PRICES, EQ, ROLE, ROLES, needsOf, recipeKey, eqOf } from './data.js';

export const SAVE_KEY = 'cafetycoon.save';
export const SAVE_V = 1;

export function seedRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let uid = 1;
const newId = () => 'p' + Date.now().toString(36) + (uid++);

export function newGame() {
  return {
    v: SAVE_V,
    day: 1,
    phase: 'day',                 // 'day' = nästa dag väntar, 'evening' = kvällsmenyn efter en dag
    cash: START.cash,
    stage: 1,
    stock: { ...Object.fromEntries([...INGREDIENTS, ...PASTRIES].map((i) => [i.id, 0])), ...START.stock },
    monter: [...START.monter],    // bakverken i glasmontern (ett fack var)
    equip: {},                    // köpt utrustning { id: true }
    menu: START.menu.map((p) => ({ ...p, id: newId() })),
    happyTotal: 0,
    guestsTotal: 0,
    history: [],                  // en rad per spelad dag
    last: null,                   // senaste dagens resultat (visas i kvällsmenyn)
    staff: [],                    // anställda
    extraSlots: 0,                // menyplatser köpta för kassan (följer med till nästa lokal)
    fiveStarDays: 0,              // antal 5-stjärniga dagar (första ger betygsfrågan)
    seed: (Math.random() * 0x7fffffff) | 0,
    created: Date.now(),
  };
}

// Uppgradera en äldre sparfil till nuvarande version (v1 är första; fler steg läggs till här)
export function migrate(s) {
  if (!s || typeof s !== 'object') return null;
  if (!s.v) s.v = 1;
  // sparfiler från före utrustningen (13 dec): behåll det som syntes i köket då
  if (!s.equip) {
    s.equip = { vattenkokare: true, kryddhylla: true, lattekannor: true };
    if (s.stage >= 2) { s.equip.siraphylla = true; s.equip.graddsifon = true; }
    for (const d of s.menu || []) for (const e of eqOf(d)) s.equip[e] = true;
  }
  if (!s.monter) s.monter = (s.stage >= 2 ? ['bulle', 'kladd', 'prinsess'] : ['bulle']);
  const base = newGame();
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  for (const i of [...INGREDIENTS, ...PASTRIES]) if (typeof s.stock[i.id] !== 'number') s.stock[i.id] = 0;
  s.v = SAVE_V;
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch { return null; }
}
export function save(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function wipe() { try { localStorage.removeItem(SAVE_KEY); } catch { /* inget att göra */ } }

export const stageOf = (s) => STAGES[Math.min(STAGES.length, s.stage) - 1];
export const nextStage = (s) => STAGES[s.stage] || null;
// Lokalens platser + köpet «Fler menyplatser» (eller «Allt», +2) + platser köpta för kassan, högst MENU_MAX
export const slotsAt = (s, st) => Math.min(MENU_MAX, st.menuSlots + (owns('menu') ? 2 : 0) + (s.extraSlots || 0));
export const menuSlots = (s) => slotsAt(s, stageOf(s));
// Priset på nästa menyplats, eller null när menyn redan har MENU_MAX platser
export function nextSlotPrice(s) {
  if (menuSlots(s) >= MENU_MAX) return null;
  return SLOT_PRICES[Math.min(s.extraSlots || 0, SLOT_PRICES.length - 1)];
}
export function buyMenuSlot(s) {
  const p = nextSlotPrice(s);
  if (p == null || s.cash < p) return false;
  s.cash -= p;
  s.extraSlots = (s.extraSlots || 0) + 1;
  return true;
}

// ---------- utrustningen ----------
export const hasEq = (s, id) => !id || !!(s.equip && s.equip[id]);
export function buyEquip(s, id) {
  const e = EQ[id];
  if (!e || hasEq(s, id) || e.stage > s.stage || s.cash < e.price) return false;
  s.cash -= e.price;
  s.equip[id] = true;
  return true;
}
// råvaran går att köpa och använda här (rätt lokal och utrustningen finns)
export const ingHere = (s, id) => !!ING[id] && ING[id].stage <= s.stage && hasEq(s, ING[id].eq);

// ---------- bakverken ----------
// konditorn (personal) gör tårtorna; ugnen och grillen är utrustning
export const hasStaff = (s, role) => s.staff.some((e) => e.role === role);
export function pastryOk(s, id) {
  const p = PASTRY[id];
  if (!p || p.stage > s.stage) return false;
  if (p.src === 'ugn') return hasEq(s, 'bakugn');
  if (p.src === 'grill') return hasEq(s, 'grill');
  if (p.src === 'konditor') return hasStaff(s, 'konditor');
  return false;
}
export const monterSize = (s) => stageOf(s).pastries;
// bakverken i montern här (toast görs på beställning och står aldrig i montern)
export const pastriesHere = (s) => (s.monter || []).slice(0, monterSize(s)).map((id) => PASTRY[id]).filter((p) => p && p.stage <= s.stage);
export function toggleMonter(s, id) {
  const i = s.monter.indexOf(id);
  if (i >= 0) { s.monter.splice(i, 1); return true; }
  if (s.monter.length >= monterSize(s) || !PASTRY[id] || PASTRY[id].src === 'grill') return false;
  s.monter.push(id);
  return true;
}

// ---------- grossisten ----------
export const isPastry = (id) => !!PASTRY[id];
export const packSize = (id) => (ING[id]?.kind === 'deg' ? TRAY : PACK);
export const packPrice = (id) => ING[id].cost * packSize(id);
export function buy(s, id, packs = 1) {
  const price = packPrice(id) * packs;
  if (s.cash < price) return false;
  s.cash -= price;
  s.stock[id] = (s.stock[id] || 0) + packSize(id) * packs;
  return true;
}
// Råvarorna som menyn använder
export function menuIngredients(s) {
  const set = new Set();
  for (const p of s.menu) needsOf(p).forEach((id) => set.add(id));
  return set;
}
// Degarna montern och grillen behöver (två plåtar per sort i ugnen, ett paket toast)
export function doughsNeeded(s) {
  const out = [];
  for (const p of pastriesHere(s)) if (p.src === 'ugn' && pastryOk(s, p.id)) out.push([p.deg, 2 * TRAY]);
  if (hasEq(s, 'grill')) out.push(['toastpaket', TRAY]);
  return out;
}
// Fyll på allt menyn behöver till minst `goal` portioner, och degarna – så långt kassan räcker
export function restockAll(s, goal = 20) {
  let spent = 0;
  const want = [...[...menuIngredients(s)].map((id) => [id, goal]), ...doughsNeeded(s)];
  for (const [id, g] of want) {
    while ((s.stock[id] || 0) < g && s.cash >= packPrice(id)) { spent += packPrice(id); buy(s, id); }
  }
  return spent;
}
export const canMake = (stock, d) => needsOf(d).every((id) => stock[id] > 0);

// ---------- menyn ----------
export function setMenuDrink(s, slot, p) {
  const key = recipeKey(p);
  const dup = s.menu.findIndex((q, i) => i !== slot && recipeKey(q) === key);
  if (dup >= 0) return 'dup';
  const entry = { id: s.menu[slot]?.id || newId(), name: p.name, base: p.base, milk: !!p.milk, syrup: p.syrup || null, top: p.top || null, price: p.price };
  if (p.ice) entry.ice = true;
  if (slot >= s.menu.length) s.menu.push(entry); else s.menu[slot] = entry;
  return 'ok';
}
export function removeMenuDrink(s, slot) { if (s.menu.length > 1) s.menu.splice(slot, 1); }

// ---------- dagen ----------
// Bokför en spelad dag: res = { guests, happy, left, revenue, tips, used (kr), stock }
export function endDay(s, res) {
  const st = stageOf(s);
  const wages = s.staff.reduce((a, e) => a + e.wage, 0);
  const row = {
    day: s.day, stage: s.stage, guests: res.guests, happy: res.happy, left: res.left, wrong: res.wrong || 0, closed: res.closed || 0,
    revenue: res.revenue, tips: res.tips, used: res.used + (res.spent || 0), rent: st.rent, wages,
  };
  row.profit = row.revenue + row.tips - row.used - row.rent - row.wages;
  row.stars = dayStars(row);
  if (row.stars === 5) s.fiveStarDays = (s.fiveStarDays || 0) + 1;
  s.stock = { ...res.stock };
  // spent = det som köptes under dagen (konditorns råvaror)
  s.cash += row.revenue + row.tips - row.rent - row.wages - (res.spent || 0);
  s.happyTotal += res.happy;
  s.guestsTotal += res.guests;
  s.history.push(row);
  if (s.history.length > 60) s.history.shift();
  s.last = row;
  s.day += 1;
  s.phase = 'evening';
  return row;
}

// Dagens betyg (1–5 stjärnor): andelen nöjda av alla som kom in (fel dryck och gäster som gick drar ner;
// gäster som stod kvar vid stängning räknas inte). 5 stjärnor kräver minst 6 gäster.
export function dayStars(r) {
  const all = r.guests + r.left + (r.wrong || 0);
  if (!all) return 1;
  const q = r.happy / all;
  if (q >= 0.9 && r.guests >= 6) return 5;
  return q >= 0.75 ? 4 : q >= 0.55 ? 3 : q >= 0.35 ? 2 : 1;
}

// ---------- lokalsteget ----------
export function stageReady(s) {
  const nx = nextStage(s);
  if (!nx) return null;
  return { stage: nx, cashOk: s.cash >= nx.cost, happyOk: s.happyTotal >= nx.needHappy };
}
export function upgradeStage(s) {
  const r = stageReady(s);
  if (!r || !r.cashOk || !r.happyOk) return false;
  s.cash -= r.stage.cost;
  s.stage = r.stage.n;
  return true;
}

// ---------- personalen ----------
// Tre sökande ur sparfilens frö (samma kort tills någon anställs). look = frö till makeLook.
export function applicants(s, role = nextRole(s)?.id || 'kassor') {
  const rng = seedRng(s.seed + 977 * (s.staff.length + 1));
  const out = [], extra = ROLE[role]?.wage || 0;
  for (let i = 0; i < 3; i++) {
    const speed = 1 + Math.floor(rng() * 5), friendly = 1 + Math.floor(rng() * 5);
    const wage = Math.round((55 + extra + 9 * (speed + friendly) + rng() * 15) / 5) * 5;
    // tre olika namn, och inte samma namn som någon som redan jobbar här
    const taken = (ix) => out.some((o) => o.nameIx % FIRST_NAMES.length === ix % FIRST_NAMES.length) || s.staff.some((e) => e.nameIx % FIRST_NAMES.length === ix % FIRST_NAMES.length);
    let nameIx = Math.floor(rng() * 1e6);
    for (let k = 0; k < 30 && taken(nameIx); k++) nameIx = Math.floor(rng() * 1e6);
    out.push({ id: 'a' + i, role, nameIx, lookSeed: Math.floor(rng() * 0x7fffffff), speed, friendly, wage });
  }
  return out;
}
// Nästa roll i personaltrappan (null = alla är anställda)
export const nextRole = (s) => ROLES.find((r) => !hasStaff(s, r.id)) || null;
// Kan nästa roll anställas nu? → null eller varför inte ('stage' | 'eq')
export function roleBlock(s, r) {
  if (!r) return 'alla';
  if (r.stage > s.stage) return 'stage';
  if (r.eq && !hasEq(s, r.eq)) return 'eq';
  return null;
}
export const weekWage = (wage) => wage * 7;
// Första lokalen (Kaffeluckan) är alltid solo: där kan man inte anställa alls.
export const hireLocked = (s) => !!stageOf(s).solo;
export const hireUnlockStage = (s) => STAGES.find((st) => st.n > s.stage && !st.solo) || null;
// Anställ-knappens två mätare: kassa mot 2 veckolöner (billigaste sökande) och snittet gäster.
// Gäller först i en lokal där man får anställa (locked = solo-lokal, mätarna visas inte då).
export function hireMeters(s) {
  const locked = hireLocked(s);
  const apps = applicants(s);
  const minWage = Math.min(...apps.map((a) => a.wage));
  const needCash = HIRE_RULE.weeks * weekWage(minWage);
  const recent = s.history.slice(-HIRE_RULE.days);
  const avg = recent.reduce((a, r) => a + r.guests, 0) / HIRE_RULE.days;
  return {
    cash: s.cash, needCash, cashOk: s.cash >= needCash,
    avg, needAvg: HIRE_RULE.guestsAvg, avgOk: avg >= HIRE_RULE.guestsAvg,
    locked,
    open: !locked && s.cash >= needCash && avg >= HIRE_RULE.guestsAvg,
    full: s.staff.some((e) => e.role === 'kassor'),
  };
}
export function hire(s, a) {
  if (hasStaff(s, a.role)) return false;
  if (a.role === 'kassor') { const m = hireMeters(s); if (!m.open) return false; }
  else if (nextRole(s)?.id !== a.role || roleBlock(s, ROLE[a.role])) return false;
  if (s.cash < HIRE_RULE.weeks * weekWage(a.wage)) return false;
  s.staff.push({ ...a, id: newId(), hiredDay: s.day });
  return true;
}
