// Släpp en ny spelversion till webben OCH till iPhone-appen (självuppdatering, inget nytt App Store-bygge):
//   node tools/slapp.mjs 0.2.1 "Vad som är nytt"
// 1. VERSION i js/config.js.
// 2. app/paket.mjs: spelpaketet app-paket/cafetycoon-<version>.zip (det som ligger i appen).
// 3. version.json: {version, title, zip, sha256} – appen (js/appupdate.js) hämtar paketet och byter vid nästa start.
// 4. commit, tagg v<version>, push → GitHub Pages publicerar spelet och paketet (~1 min).
// Ett nytt App Store-bygge (Codemagic) behövs bara när något i app/ (Capacitor, tillägg, Info.plist) ändrats.
// Provkör först: node tools/play-test.mjs (alla lägen), node tools/shot.mjs.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [V, title = ''] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(V || '')) { console.log('använd: node tools/slapp.mjs 0.2.1 "Vad som är nytt"'); process.exit(1); }
const cfgF = path.join(ROOT, 'js', 'config.js');
fs.writeFileSync(cfgF, fs.readFileSync(cfgF, 'utf8').replace(/export const VERSION = '[^']*';/, `export const VERSION = '${V}';`));
const ut = execFileSync(process.execPath, [path.join(ROOT, 'app', 'paket.mjs')], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
process.stdout.write(ut);
const { zip, sha256 } = JSON.parse(ut.trim().split('\n').pop());
fs.writeFileSync(path.join(ROOT, 'version.json'), JSON.stringify({ version: V, title, zip, sha256 }, null, 2) + '\n');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'inherit' });
git('add', '-A');
git('commit', '-q', '-m', `chore(release): ${V}${title ? ' – ' + title : ''}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`);
git('tag', `v${V}`);
git('push', '-q'); git('push', '-q', 'origin', `v${V}`);
console.log(`✓ ${V} släppt: webben om ~1 min, appen vid nästa start (+ en omstart)`);
