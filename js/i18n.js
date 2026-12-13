// Spelets texter på svenska och engelska. Svenskan är nyckeln; engelskan slås upp i EN.
// Språket väljs på startskärmen (sparas per enhet i 'cafetycoon.lang'); utan val gäller enhetens
// språk – svenska om det börjar på "sv", annars engelska. Byte av språk laddar om sidan, eftersom
// pixeltexterna cachas i bilder.
import { EN } from './i18n-en.js';

const LANG_KEY = 'cafetycoon.lang';
function pick() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'sv' || q === 'en') return q; } catch { /* ingen URL */ }
  try { const s = localStorage.getItem(LANG_KEY); if (s === 'sv' || s === 'en') return s; } catch { /* privat läge */ }
  const nav = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'sv';
  return /^sv\b/i.test(nav) ? 'sv' : 'en';
}
export const LANG = pick();
export function setLang(id) {
  try { localStorage.setItem(LANG_KEY, id); } catch { /* privat läge */ }
  location.reload();
}

// t('Text {0} och {1}', a, b)
export function t(s, ...vals) {
  let out = LANG === 'en' && typeof EN[s] === 'string' ? EN[s] : s;
  if (vals.length) out = out.replace(/\{(\d)\}/g, (_, i) => String(vals[+i] ?? ''));
  return out;
}
// kronor: "45:-" på svenska, "45 kr" på engelska
export const kr = (n) => (LANG === 'en' ? `${Math.round(n)} kr` : `${Math.round(n)}:-`);
