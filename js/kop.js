// Köpen i appen: vilka produkter som finns och vad som är köpt.
// Det köpta sparas för sig (cafetycoon.kop), inte i sparfilen, så att «Börja om» aldrig tar bort ett köp.
// Kassapåsarna och startpaketets kassa går till den pågående sparfilen (eller nästa nya spel, om ingen finns).
// Inget köp låser progressionen och inget bryter regeln «Kaffeluckan är solo» (ingen personal säljs).
export const KOP_KEY = 'cafetycoon.kop';

// usd = reservpriset som visas tills StoreKit har svarat (StoreKit visar spelarens egen valuta)
export const PRODUCTS = {
  allt: { once: true, usd: '$3.99', cash: 1500, gives: ['gourmet', 'menu'], name: 'Allt', desc: 'Startpaketet, gourmetsirapen och fler menyplatser' },
  starter: { once: true, usd: '$1.99', cash: 1500, name: 'Startpaketet', desc: '1 500 kr i kassan och en guldkopp' },
  gourmet: { once: true, usd: '$1.99', name: 'Gourmetsirap', desc: 'Pepparkakssirap i Hörnkaféet' },
  menu: { once: true, usd: '$1.99', name: 'Fler menyplatser', desc: '+2 drycker på menyn i varje lokal' },
  kassa1: { usd: '$1.99', cash: 1000, name: 'Liten kassapåse', desc: '1 000 kr i kassan' },
  kassa2: { usd: '$3.99', cash: 2500, name: 'Kassapåse', desc: '2 500 kr i kassan' },
  kassa3: { usd: '$9.99', cash: 8000, name: 'Kassaskåpet', desc: '8 000 kr i kassan' },
};
export const ORDER = ['allt', 'starter', 'gourmet', 'menu', 'kassa1', 'kassa2', 'kassa3'];

function read() {
  try { const k = JSON.parse(localStorage.getItem(KOP_KEY) || '{}'); return { own: k.own || {}, tx: k.tx || [], cash: k.cash || 0 }; } catch { return { own: {}, tx: [], cash: 0 }; }
}
export const kop = read();
export function persistKop() { try { localStorage.setItem(KOP_KEY, JSON.stringify(kop)); } catch { /* ingen lagring */ } }
// «Allt» ger gourmetsirapen och menyplatserna också
export const owns = (k) => !!kop.own[k] || (k !== 'allt' && !!kop.own.allt && (PRODUCTS.allt.gives.includes(k)));

// main.js kopplar in den pågående sparfilen
let getSave = () => null, saveNow = () => {};
export function bindSave(get, persist) { getSave = get; saveNow = persist; }

// kassa som köptes utan sparfil läggs i nästa nya spel
export function claimPendingCash(s) {
  if (!s || !kop.cash) return;
  s.cash += kop.cash; kop.cash = 0; persistKop();
}

// ger köpet; → true om något nytt gavs
export function grantProduct(k) {
  const p = PRODUCTS[k];
  if (!p) return false;
  if (p.once && kop.own[k]) return false;
  if (p.once) kop.own[k] = true;
  if (p.cash) {
    const s = getSave();
    if (s) { s.cash += p.cash; saveNow(); } else kop.cash += p.cash;
  }
  persistKop();
  return true;
}
