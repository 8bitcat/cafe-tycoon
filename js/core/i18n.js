// Stubbe för figurernas register (js/core/people/*.js, kopierade från Pixelcity).
// Pixelcitys i18n.js översätter etiketter på klädesplagg och namn – sådant visas inte i
// pizzerian, så här går texten rakt igenom. Spelets egna texter går genom js/i18n.js.
import { LANG as GAME_LANG } from '../i18n.js';

export const LANG = GAME_LANG;
// $t('text') eller $t`text ${x}` – returnerar texten som den är
export function $t(s, ...vals) {
  if (Array.isArray(s) && s.raw) return s.reduce((o, part, i) => o + part + (i < vals.length ? vals[i] : ''), '');
  return String(s);
}
export const $n = (s) => s;
export const list = (_name, sv) => sv;
