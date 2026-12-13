// Cafe Tycoon – start. Canvas i 384×216 spelpixlar, förstorad med ett HELTAL i enhetens egna
// pixlar (aldrig bråkskala, aldrig suddigt). Det som blir över runt bilden får en mörk pixelram.
// Scenerna: start → dagen (serveringen) → kvällsmenyn ⇄ designern → dagen … Ovanpå dem ligger butiken och
// rutorna i menus.js (inställningar, dagens belöning, Fler spel, notisfrågan, belöningsrutan).
import { load, save, newGame, wipe } from './state.js';
import { ui } from './ui.js';
import { unlockAudio, play } from './sound.js';
import { makeStart } from './scenes/start.js';
import { makeDay } from './scenes/day.js';
import { makeEvening } from './scenes/evening.js';
import { makeDesigner } from './scenes/designer.js';
import { VERSION, STATS_APP } from './config.js';
import { startaAppuppdatering } from './appupdate.js';
import { happyMoment } from './rate.js';
import { makeButik } from './butik.js';
import { makeMenus } from './menus.js';
import { bindSave, claimPendingCash, PRODUCTS } from './kop.js';
import { startShop } from './shop.js';
import { startNotify, SERVER } from './notify.js';
import { makeVanner } from './vanner.js';
import { makeFlerspelare } from './scenes/flerspelare.js';
import { LANG } from './i18n.js';
import { stageOf } from './state.js';

startaAppuppdatering();   // tidigt: Capgo vill ha notifyAppReady inom 15 s (på webben gör den ingenting)

const W = 384, H = 216;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
let scale = 2, offX = 0, offY = 0, dpr = 1;
let frameBg = null;

// Säkra kanter på iPhone (notch/Dynamic Island i liggande läge): spelbilden hålls innanför vänster och höger
// safe-area. Upptill/nedtill räknas inte (hemindikatorn får ligga över ramen – annars blir skalan ett steg mindre
// på iPhone 13 mini). Läses från ett osynligt element med env(safe-area-inset-*).
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
document.body.appendChild(probe);
function resize() {
  dpr = window.devicePixelRatio || 1;
  const cw = Math.round(window.innerWidth * dpr), ch = Math.round(window.innerHeight * dpr);
  canvas.width = cw; canvas.height = ch;
  canvas.style.width = window.innerWidth + 'px'; canvas.style.height = window.innerHeight + 'px';
  const cs = getComputedStyle(probe);
  const sl = Math.round((parseFloat(cs.paddingLeft) || 0) * dpr), sr = Math.round((parseFloat(cs.paddingRight) || 0) * dpr);
  const inset = Math.max(sl, sr);   // symmetriskt, så att bilden står mitt på skärmen
  scale = Math.max(1, Math.floor(Math.min((cw - 2 * inset) / W, ch / H)));
  offX = Math.floor((cw - W * scale) / 2); offY = Math.floor((ch - H * scale) / 2);
  frameBg = null;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ---------- spelets läge ----------
const G = {
  save: load(),
  scene: null,
  keys: { up: false, down: false, left: false, right: false },
  speed: 1,                                    // testerna kan snabba upp tiden (__pp.speed)
  hasSave() { return !!G.save && (G.save.day > 1 || G.save.phase === 'evening'); },
  persist() { if (G.save) save(G.save); },
  ensureSave() { if (!G.save) { G.save = newGame(); claimPendingCash(G.save); G.persist(); } return G.save; },
  newGame() { wipe(); G.save = newGame(); claimPendingCash(G.save); G.persist(); G.goto('day'); },
  startGame() {
    // första starten går rakt in i dagen (spelet först)
    if (!G.save) { G.newGame(); return; }
    G.goto(G.save.phase === 'evening' ? 'evening' : 'day');
  },
  goto(name, opts = {}) {
    ui.release();
    if (G.menus?.open) G.menus.hide();
    if (name === 'day' && G.save && !opts.besok && !opts.demo) { G.save.phase = 'day'; G.persist(); }
    const prev = G.scene;
    G.scene = name === 'start' ? makeStart(G) : name === 'day' ? makeDay(G, opts) : name === 'evening' ? makeEvening(G, opts)
      : name === 'flerspelare' ? makeFlerspelare(G, opts) : makeDesigner(G, opts);
    prev?.leave?.();
    if ((prev?.name === 'day') !== (G.scene?.name === 'day')) G.V?.nu();   // dagen öppnar/stänger: vännerna ser det genast
    window.__pp.scene = G.scene;
  },
  // namnfältet: ett dolt <input> tar emot tangentbordet (även telefonens), texten ritas i canvas
  editText(value, max, onChange, onDone) {
    const inp = document.getElementById('namein');
    inp.value = value; inp.maxLength = max;
    inp.oninput = () => { inp.value = inp.value.replace(/[^\p{L}\p{N} '&!.\-]/gu, '').slice(0, max); onChange(inp.value); };
    const done = () => { inp.onblur = null; inp.onkeydown = null; inp.blur(); onDone?.(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); done(); } e.stopPropagation(); };
    inp.onblur = done;
    inp.focus({ preventScroll: true });
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch { /* äldre webbläsare */ }
  },
};
// anonym statistik (stats.8bitcat.io, js/stats8.js) och betygsfrågan i glada ögonblick (js/rate.js)
G.st8 = (h) => { if (!h) return; try { window.stats8?.h(h); } catch { /* ingen statistik */ } };
G.happy = (why) => setTimeout(() => happyMoment(why, G.save?.day || 0), 1200);
try { window.stats8?.start(STATS_APP, { version: VERSION, befintlig: !!G.save && (G.save.day > 1 || G.save.phase === 'evening'), forsta: G.save?.created || undefined }); } catch { /* ingen statistik */ }
window.__pp = { G, ui, get speed() { return G.speed; }, set speed(v) { G.speed = v; }, toClient, scene: null };
// köpen: sparfilen kopplas in (kassapåsar), StoreKit-priser och köp som blir klara senare
bindSave(() => G.save, () => G.persist());
G.butik = makeButik(G);
G.menus = makeMenus(G);
G.onPurchase = (k) => {
  if (k && PRODUCTS[k]?.cash && !G.save) claimPendingCash(null);
  G.scene?.onPurchase?.(k);
};
startShop((k) => G.onPurchase(k));
// «Spela ihop» (js/vanner.js, server/src/vanner.js + rum.js, D:\GamesProjects\tycoon-samspel): kaféet räknas som öppet
// medan den egna dagen pågår, och vännerna ser det i sin lista
G.V = makeVanner({ server: SERVER, key: 'cafetycoon.van', lang: () => LANG });
G.V.narvaro(() => (G.scene?.name === 'day' && !G.scene.besok && G.save ? { stalle: stageOf(G.save).name, steg: G.save.stage || 1, dag: G.save.day || 1 } : null));
startNotify(G);
const overlay = () => (G.menus.open ? G.menus : G.butik.open ? G.butik : null);

// spelpixel → CSS-pixel i fönstret (testerna klickar med den)
function toClient(x, y) { return [(offX + (x + 0.5) * scale) / dpr, (offY + (y + 0.5) * scale) / dpr]; }
function toGame(e) { return [Math.floor(((e.clientX * dpr) - offX) / scale), Math.floor(((e.clientY * dpr) - offY) / scale)]; }

// ---------- inmatning ----------
let downRegion = null;
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  e.preventDefault();
  const [x, y] = toGame(e);
  const r = ui.hit(x, y);
  if (r) { downRegion = r; ui.press(r.id); return; }
  downRegion = null;
  if (!overlay()) G.scene?.down?.(x, y);
});
window.addEventListener('pointerup', (e) => {
  const [x, y] = toGame(e);
  if (downRegion) {
    const r = ui.hit(x, y);
    if (r && r.id === downRegion.id) { const o = overlay(); if (o) o.click(r); else G.scene?.click?.(r); }
    downRegion = null; ui.release();
  }
});
canvas.addEventListener('pointermove', (e) => { const [x, y] = toGame(e); G.scene?.move?.(x, y); });
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
window.addEventListener('keydown', (e) => {
  if (document.activeElement?.id === 'namein') return;
  unlockAudio();
  if (KEYMAP[e.code]) { G.keys[KEYMAP[e.code]] = true; e.preventDefault(); return; }
  if (e.code === 'Space') e.preventDefault();
  const o = overlay();
  if (o) o.key?.(e.code); else G.scene?.key?.(e.code);
});
window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) G.keys[KEYMAP[e.code]] = false; });
window.addEventListener('blur', () => { for (const k in G.keys) G.keys[k] = false; });
document.addEventListener('visibilitychange', () => { last = performance.now(); });

// ---------- ritning ----------
const view = document.createElement('canvas');
view.width = W; view.height = H;
const vctx = view.getContext('2d');
vctx.imageSmoothingEnabled = false;
function drawFrame() {
  // mörk pixelram runt spelbilden: schackrutor i 4×4 spelpixlar
  if (!frameBg) {
    frameBg = document.createElement('canvas'); frameBg.width = canvas.width; frameBg.height = canvas.height;
    const f = frameBg.getContext('2d'), q = 4 * scale;
    for (let y = 0; y < canvas.height; y += q) for (let x = 0; x < canvas.width; x += q) {
      f.fillStyle = (((x - offX) / q + (y - offY) / q) & 1) ? '#140e0c' : '#1a1210'; f.fillRect(x, y, q, q);
    }
    f.fillStyle = '#000'; f.fillRect(offX - scale, offY - scale, W * scale + 2 * scale, H * scale + 2 * scale);
  }
  ctx.drawImage(frameBg, 0, 0);
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * G.speed;
  last = now;
  try {
    // flera små steg när tiden snabbas upp (testerna), så att inget hoppar över ett mål
    const n = Math.max(1, Math.ceil(G.speed));
    const paused = !!overlay() || G.paused;
    for (let i = 0; i < n; i++) if (!paused || G.scene?.name !== 'day') G.scene?.update?.(dt / n);
    G.menus.update(dt); G.butik.update(dt);
    ui.begin();
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.fillStyle = '#241a16'; vctx.fillRect(0, 0, W, H);
    G.scene?.draw?.(vctx);
    G.butik.draw(vctx, performance.now() / 1000);
    G.menus.draw(vctx);
  } catch (err) { console.error(err); }
  ctx.imageSmoothingEnabled = false;
  drawFrame();
  ctx.drawImage(view, 0, 0, W, H, offX, offY, W * scale, H * scale);
  requestAnimationFrame(loop);
}
G.goto('start');
requestAnimationFrame(loop);
window.addEventListener('pagehide', () => G.persist());
void play;
