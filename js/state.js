// Sparfilen och spelets ekonomi: kassa, lager, meny, historik, personal, lokalsteg.
// Sparas i localStorage under 'cafetycoon.save' med ett versionsfält (v) så att äldre
// sparfiler kan uppgraderas i migrate().
import { FIRST_NAMES } from './core/people.js';
import { owns } from './kop.js';
import { START, STAGES, HIRE_RULE, ING, INGREDIENTS, PASTRIES, PACK, PASTRY_PACK, MENU_MAX, SLOT_PRICES, needsOf, recipeKey } from './data.js';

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
    stock: { ...START.stock },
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

// ---------- grossisten och bageriet ----------
const PAST = Object.fromEntries(PASTRIES.map((p) => [p.id, p]));
export const isPastry = (id) => !!PAST[id];
export const packSize = (id) => (PAST[id] ? PASTRY_PACK : PACK);
export const packPrice = (id) => (PAST[id] ? PAST[id].cost * PASTRY_PACK : ING[id].cost * PACK);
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
// Bakverken som säljs i den här lokalen
export const pastriesHere = (s) => PASTRIES.filter((p) => p.stage <= s.stage);
// Fyll på allt menyn behöver till minst `goal` portioner, och montern till minst 6 – så långt kassan räcker
export function restockAll(s, goal = 20) {
  let spent = 0;
  const want = [...[...menuIngredients(s)].map((id) => [id, goal]), ...pastriesHere(s).map((p) => [p.id, 6])];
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
    revenue: res.revenue, tips: res.tips, used: res.used, rent: st.rent, wages,
  };
  row.profit = row.revenue + row.tips - row.used - row.rent - row.wages;
  row.stars = dayStars(row);
  if (row.stars === 5) s.fiveStarDays = (s.fiveStarDays || 0) + 1;
  s.stock = { ...res.stock };
  s.cash += row.revenue + row.tips - row.rent - row.wages;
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
export function applicants(s) {
  const rng = seedRng(s.seed + 977 * (s.staff.length + 1));
  const out = [];
  for (let i = 0; i < 3; i++) {
    const speed = 1 + Math.floor(rng() * 5), friendly = 1 + Math.floor(rng() * 5);
    const wage = Math.round((55 + 9 * (speed + friendly) + rng() * 15) / 5) * 5;
    // tre olika namn (förr kunde två kort heta Kalle, 12-13)
    let nameIx = Math.floor(rng() * 1e6);
    for (let k = 0; k < 20 && out.some((o) => o.nameIx % FIRST_NAMES.length === nameIx % FIRST_NAMES.length); k++) nameIx = Math.floor(rng() * 1e6);
    out.push({ id: 'a' + i, role: 'kassor', nameIx, lookSeed: Math.floor(rng() * 0x7fffffff), speed, friendly, wage });
  }
  return out;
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
  const m = hireMeters(s);
  if (!m.open || m.full) return false;
  if (s.cash < HIRE_RULE.weeks * weekWage(a.wage)) return false;
  s.staff.push({ ...a, id: newId(), hiredDay: s.day });
  return true;
}
