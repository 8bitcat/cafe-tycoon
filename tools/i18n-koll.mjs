// Kollar att varje t('…') i js/ har en engelsk text i js/i18n-en.js (och namnen i data.js/kop.js/taste.js).
import fs from 'node:fs';
import { EN } from '../js/i18n-en.js';
import * as D from '../js/data.js';
import { COMMENT, nameIdeas } from '../js/taste.js';
const files = [...fs.readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => 'js/' + f), ...fs.readdirSync('js/scenes').map((f) => 'js/scenes/' + f)].filter((f) => !f.includes('i18n'));
const keys = new Set();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]);
for (const i of [...D.INGREDIENTS, ...D.PASTRIES]) { keys.add(i.name); keys.add(i.short); }
for (const x of [...D.STAGES, ...D.LATER_STAGES, ...D.GROUPS]) keys.add(x.name);
for (const x of D.LATER_STAGES) keys.add(x.text);
Object.values(D.TASTE_NAME).forEach((v) => keys.add(v)); Object.values(D.TOP_NAME).forEach((v) => keys.add(v));
Object.values(COMMENT).forEach((v) => keys.add(v));
const kop = fs.readFileSync('js/kop.js', 'utf8');
for (const m of kop.matchAll(/(?:name|desc): '([^']+)'/g)) keys.add(m[1]);
for (const b of D.BASES) for (const milk of [0, 1]) for (const sy of [null, ...D.SYRUPS]) for (const tp of [null, ...D.TOPPINGS]) for (const ice of [false, true]) nameIdeas({ base: b, milk, syrup: sy, top: tp, ice }).forEach((n) => keys.add(n));
for (const x of D.EQUIPMENT) { keys.add(x.name); keys.add(x.desc); }
for (const x of D.ROLES) { keys.add(x.name); keys.add(x.desc); }
D.START.menu.forEach((m) => keys.add(m.name));
const miss = [...keys].filter((k) => typeof EN[k] !== 'string');
console.log(miss.length ? 'SAKNAS (' + miss.length + '):\n' + miss.join('\n') : 'Alla texter har engelska.');
process.exit(miss.length ? 1 : 0);
