// Spelets data: råvaror (pris och smakprofil), bakverk, kundgrupper, lokalstegen och startläget.
// Ingen DOM här – filen läses av Node-testerna också.

// Smakprofilens fem axlar, i den här ordningen överallt: sött, beskt, krämigt, kryddigt, lyxigt
export const TASTE_AXES = ['sott', 'beskt', 'kramigt', 'kryddigt', 'lyx'];
export const TASTE_NAME = { sott: 'Sött', beskt: 'Beskt', kramigt: 'Krämigt', kryddigt: 'Kryddigt', lyx: 'Lyxigt' };

// Råvarorna. cost = kronor per portion. taste = [sött, beskt, krämigt, kryddigt, lyxigt].
// kind: bas | mjolk | sirap | top. stage = lokalsteget där råvaran går att köpa och använda.
// eq = utrustningen som behövs (EQUIPMENT nedan); utan den syns råvaran inte hos grossisten och går inte att välja.
export const INGREDIENTS = [
  { id: 'bonor', kind: 'bas', name: 'Kaffebönor', short: 'Bönor', cost: 4, taste: [0, 2.4, 0.2, 0, 0.6], stage: 1 },
  { id: 'kakao', kind: 'bas', name: 'Kakao', short: 'Kakao', cost: 4, taste: [1.8, 0.4, 0.6, 0, 0.6], stage: 1 },
  { id: 'te', kind: 'bas', name: 'Te', short: 'Te', cost: 2, taste: [0.2, 0.7, 0, 0.5, 0.3], stage: 1, eq: 'vattenkokare' },
  { id: 'mjolk', kind: 'mjolk', name: 'Mjölk', short: 'Mjölk', cost: 3, taste: [0.5, 0, 1.6, 0, 0.4], stage: 1 },
  { id: 'vanilj', kind: 'sirap', name: 'Vaniljsirap', short: 'Vanilj', cost: 3, taste: [1.2, 0, 0.3, 0, 0.7], stage: 2, eq: 'siraphylla' },
  { id: 'karamell', kind: 'sirap', name: 'Karamellsirap', short: 'Karamell', cost: 3, taste: [1.6, 0, 0.4, 0, 0.8], stage: 2, eq: 'siraphylla' },
  { id: 'hassel', kind: 'sirap', name: 'Hasselnötssirap', short: 'Hassel', cost: 3, taste: [1.0, 0.2, 0.4, 0.3, 0.8], stage: 2, eq: 'siraphylla' },
  { id: 'pepparkaka', kind: 'sirap', name: 'Pepparkakssirap', short: 'Pepparkaka', cost: 4, taste: [1.1, 0, 0.2, 1.2, 1.0], stage: 2, kop: 'gourmet', eq: 'siraphylla' },
  { id: 'gradde', kind: 'top', name: 'Vispgrädde', short: 'Grädde', cost: 3, taste: [0.6, 0, 1.4, 0, 1.0], stage: 2, eq: 'graddsifon' },
  { id: 'kanel', kind: 'top', name: 'Kanel', short: 'Kanel', cost: 1, taste: [0.3, 0, 0, 1.4, 0.4], stage: 1, eq: 'kryddhylla' },
  { id: 'is', kind: 'is', name: 'Isbitar', short: 'Is', cost: 1, taste: [0.2, 0, 0, 0, 0.7], stage: 2, eq: 'ismaskin' },
  // degar och toast: portioner; en plåt i ugnen tar upp till sex portioner och blir lika många bakverk
  { id: 'bulldeg', kind: 'deg', name: 'Bulldeg', short: 'Bulldeg', cost: 5, stage: 1, eq: 'bakugn', makes: 'bulle' },
  { id: 'kringeldeg', kind: 'deg', name: 'Kringeldeg', short: 'Kringeldeg', cost: 5, stage: 1, eq: 'bakugn', makes: 'kringla' },
  { id: 'croissantdeg', kind: 'deg', name: 'Croissantdeg', short: 'Croissantdeg', cost: 7, stage: 2, eq: 'bakugn', makes: 'croissant' },
  { id: 'kladdsmet', kind: 'deg', name: 'Kladdkakssmet', short: 'Kladdsmet', cost: 8, stage: 2, eq: 'bakugn', makes: 'kladd' },
  { id: 'toastpaket', kind: 'deg', name: 'Toastbröd, ost och skinka', short: 'Toastpaket', cost: 9, stage: 1, eq: 'grill', makes: 'toast' },
];
export const ING = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
export const BASES = ['bonor', 'kakao', 'te'];
export const SYRUPS = INGREDIENTS.filter((i) => i.kind === 'sirap').map((i) => i.id);
// Toppingarna: lattekonst kostar ingenting (bara mjölken som redan är i koppen) men kräver espresso + mjölk
export const TOPPINGS = ['konst', 'gradde', 'kanel'];
export const TOP_NAME = { konst: 'Lattekonst', gradde: 'Vispgrädde', kanel: 'Kanel' };
export const TOP_EQ = { konst: 'lattekannor', gradde: 'graddsifon', kanel: 'kryddhylla' };
export const KONST_TASTE = [0, 0, 0.2, 0, 1.3];
export const PACK = 10;                                  // grossisten säljer tio portioner i taget

// Bakverken (Carl 13 dec: «lägga en deg i ugnen … så man själv gör dessa … en konditor som gör tårtor och ställer
// dem i glasmontern»). src: ugn = du (eller bagaren) bakar av deg från grossisten; konditor = konditorn gör tårtor
// under dagen (råvarorna dras från kassan); grill = toast görs på beställning. cost = råvaror per bit.
export const PASTRIES = [
  { id: 'bulle', name: 'Kanelbulle', short: 'Bulle', cost: 5, price: 25, stage: 1, src: 'ugn', deg: 'bulldeg' },
  { id: 'kringla', name: 'Kringla', short: 'Kringla', cost: 5, price: 28, stage: 1, src: 'ugn', deg: 'kringeldeg' },
  { id: 'croissant', name: 'Croissant', short: 'Croissant', cost: 7, price: 30, stage: 2, src: 'ugn', deg: 'croissantdeg' },
  { id: 'kladd', name: 'Kladdkaka', short: 'Kladdkaka', cost: 8, price: 32, stage: 2, src: 'ugn', deg: 'kladdsmet' },
  { id: 'prinsess', name: 'Prinsesstårta', short: 'Prinsess', cost: 12, price: 42, stage: 2, src: 'konditor' },
  { id: 'chokladtarta', name: 'Chokladtårta', short: 'Chokladtårta', cost: 12, price: 40, stage: 2, src: 'konditor' },
  { id: 'toast', name: 'Toast', short: 'Toast', cost: 9, price: 45, stage: 1, src: 'grill', deg: 'toastpaket' },
];
export const PASTRY = Object.fromEntries(PASTRIES.map((p) => [p.id, p]));
export const PASTRY_PACK = 6;
export const TRAY = 6;            // bakverk per plåt i ugnen
export const CAKE_SLICES = 6;     // bitar per tårta från konditorn

// Utrustningen (Carl 13 dec: «köpa många fler maskiner, de som man inte använder i början ska inte synas … när de är
// köpta ska man kunna designa menyval runt dem»). Köps på kvällen under Utrustning, syns i köket först när den är köpt.
export const EQUIPMENT = [
  { id: 'vattenkokare', name: 'Vattenkokare', desc: 'Te på menyn', price: 400, stage: 1 },
  { id: 'kryddhylla', name: 'Kryddhylla', desc: 'Kanel som topping', price: 300, stage: 1 },
  { id: 'lattekannor', name: 'Lattekannor', desc: 'Lattekonst på mjölkkaffe', price: 600, stage: 1 },
  { id: 'bakugn', name: 'Bakugn', desc: 'Baka bullar och kringlor själv', price: 1500, stage: 1 },
  { id: 'grill', name: 'Smörgåsgrill', desc: 'Toast på beställning', price: 1200, stage: 1 },
  { id: 'siraphylla', name: 'Siraphylla', desc: 'Vanilj, karamell och hasselnöt', price: 1200, stage: 2 },
  { id: 'graddsifon', name: 'Gräddsifon', desc: 'Vispgrädde som topping', price: 800, stage: 2 },
  { id: 'ismaskin', name: 'Ismaskin', desc: 'Iskaffe och andra kalla drycker', price: 2000, stage: 2 },
];
export const EQ = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e]));

// Kundgrupperna. like = vikter för smakaxlarna (+ gillar, − ogillar), budget = vad de tycker en
// dryck får kosta, share = andelen av gästerna, pastry = chansen att de tar ett bakverk till.
export const GROUPS = [
  { id: 'studenter', name: 'Studenter', like: [0.7, 0.1, 0.6, 0.2, -0.2], budget: 32, share: 0.3, pastry: 0.35 },
  { id: 'kontor', name: 'Kontorsfolk', like: [-0.4, 1.0, 0.1, 0.1, 0.3], budget: 40, share: 0.3, pastry: 0.3 },
  { id: 'familjer', name: 'Familjer', like: [1.1, -0.9, 0.7, -0.2, 0.4], budget: 36, share: 0.2, pastry: 0.6 },
  { id: 'pensionarer', name: 'Pensionärer', like: [0.2, 0.4, 0.3, 0.7, 0.1], budget: 34, share: 0.2, pastry: 0.55 },
];
export const GROUP = Object.fromEntries(GROUPS.map((g) => [g.id, g]));

// Lokalstegen (1.0: steg 1–2). Det som syns i kaféet styrs av n i cafe-room.js.
export const STAGES = [
  // solo: första lokalen – där gör du allt själv och kan inte anställa (tycoonregeln, Carl 2026-12-13)
  { n: 1, id: 'luckan', name: 'Kaffeluckan', spots: 2, groups: 1, rent: 150, menuSlots: 3, pastries: 2, solo: true },
  // patience: extra sekunder gästerna tål att vänta (fönster, växter och pendellampor – trivsel)
  { n: 2, id: 'horn', name: 'Hörnkaféet', spots: 3, groups: 2, rent: 300, menuSlots: 5, pastries: 3, patience: 6,
    cost: 3000, needHappy: 100 },
];
// Menyplatser köpta för kassan (Carl 2026-12-13: «upp till 12 platser på menyn … de första två köper man för 2500 kr
// styck»). Platserna följer med till nästa lokal. Köpet «Fler menyplatser» ger +2 inom samma tak.
export const MENU_MAX = 12;
export const SLOT_PRICES = [2500, 2500, 5000, 5000, 7500, 7500, 10000, 10000, 12500];
export const LATER_STAGES = [
  { name: 'Rosteriet', text: 'Eget rosteri, uteservering och fler bord. Kommer i en uppdatering.' },
  { name: 'Kafékedjan', text: 'Fler kaféer i stan. Kommer i en uppdatering.' },
];

// Personalen (1.0: kassör). Lön per dag; veckolön = 7 dagar.
// guestsAvg 18 (speltest 2026-12-13, node tools/play-test.mjs --lokal 1|2 --fart 1): en skicklig ensam barista med riktiga
// klick i realtid serverar 21 gäster/dag i Kaffeluckan (taket är gästflödet: två platser) och 19–20 i Hörnkaféet med en
// meny på fem drycker (sirap, grädde, lattekonst, bakverk ur montern). 18 är alltså nåbart ensam men kräver att man
// spelar bra – en milstolpe, som i Pixel Pizza (12 av 12,7).
export const HIRE_RULE = { weeks: 2, guestsAvg: 18, days: 3 };
// Personaltrappan (Carl 13 dec: «massa olika steg för utveckling: en barista, en servitör … konditorn eller bagaren»).
// En av varje; nästa roll öppnas när den förra är anställd. Kassören kräver mätarna i HIRE_RULE, de andra kassan
// (två veckolöner) och det som står i eq/stage. wage = lönetillägg mot kassörens lön.
export const ROLES = [
  { id: 'kassor', name: 'Kassör', desc: 'Hämtar bakverken ur montern, serverar dem och tar betalt.', stage: 2, wage: 0 },
  { id: 'bagare', name: 'Bagare', desc: 'Bakar i ugnen och bär plåtarna till montern.', stage: 2, eq: 'bakugn', wage: 10 },
  { id: 'konditor', name: 'Konditor', desc: 'Gör tårtor och ställer dem i glasmontern.', stage: 2, wage: 25 },
  { id: 'barista', name: 'Barista', desc: 'Gör drycker till gästerna vid disken, sida vid sida med dig.', stage: 2, wage: 20 },
  { id: 'servitor', name: 'Servitör', desc: 'Tar beställningen vid borden, sätter upp bongen i köket och bär ut.', stage: 3, wage: 15 },
];
export const ROLE = Object.fromEntries(ROLES.map((r) => [r.id, r]));
export const DAY_SECONDS = 180;          // serveringen, i sekunder
export const OPEN_H = 8, CLOSE_H = 11;   // klockan går 08:00 → 11:00 (morgonrusningen)

// Startläget
export const START = {
  cash: 600,
  stock: { bonor: 30, kakao: 10, mjolk: 20, bulle: 6 },
  monter: ['bulle'],
  menu: [
    { name: 'Espresso', base: 'bonor', milk: false, syrup: null, top: null, price: 25 },
    { name: 'Cappuccino', base: 'bonor', milk: true, syrup: null, top: null, price: 32 },
    { name: 'Varm choklad', base: 'kakao', milk: true, syrup: null, top: null, price: 30 },
  ],
};

// Vad en dryck kostar i råvaror
export function costOf(d) {
  let c = ING[d.base].cost;
  if (d.milk) c += ING.mjolk.cost;
  if (d.syrup) c += ING[d.syrup].cost;
  if (d.top && d.top !== 'konst') c += ING[d.top].cost;
  if (d.ice) c += ING.is.cost;
  return c;
}
export const suggestPrice = (d) => Math.max(15, Math.round((costOf(d) * 3 + 14) / 5) * 5);
// Receptets nyckel: samma bas, mjölk, sirap, topping och is = samma dryck
export const recipeKey = (d) => `${d.base}|${d.milk ? 1 : 0}|${d.syrup || '-'}|${d.top || '-'}${d.ice ? '|is' : ''}`;
// Råvarorna ett recept tar ur lagret (lattekonst tar inget eget)
export const needsOf = (d) => [d.base, d.milk && 'mjolk', d.syrup, d.top && d.top !== 'konst' && d.top, d.ice && 'is'].filter(Boolean);
// Går receptet att göra? (konst kräver varm espresso + mjölk)
export const validRecipe = (d) => !!ING[d.base] && (d.top !== 'konst' || (d.base === 'bonor' && d.milk && !d.ice));
// Utrustningen ett recept kräver
export const eqOf = (d) => [ING[d.base]?.eq, d.syrup && ING[d.syrup]?.eq, d.top && TOP_EQ[d.top], d.ice && 'ismaskin'].filter(Boolean);
