// FLERSPELARE (0.3.0, Carl 13 dec): «man ska på första sidan om man väljer multiplayer se öppna ställen just nu man
// kan besöka … man kan inte gå in om man inte är vänner. båda kan trycka för att bli vän … en kod att slå in eller en
// invite genom spelet … en push om den ena går online».
// Vänster: öppna ställen just nu (alla som har dagen igång). Vän → «Besök», annars «Bli vän» (en förfrågan; trycker
// båda blir man vänner direkt). Höger: förfrågningar (Ja/Nej) och vännerna (grön prick = online). Överst: min vänkod och
// «Ange kod». Nederst: «Öppna mitt ställe» (dagen startar och vännerna ser stället i sin lista).
// Besöket: rummet hos vännen (js/vanner.js V.rum) → vännen skickar «init» → dagsscenen i besöksläge (js/scenes/day.js).
import { ui, btn, txt, fit, board, card, GOLD, FELT as CHALK, FELT_DIM as CHALK_DIM, INK, ICONS, BIG, SMALL } from '../ui.js';
import { play } from '../sound.js';
import { t } from '../i18n.js';
import { visaKod } from '../vanner.js';
import { FIRST_NAMES } from '../core/people.js';
import { DEMO_KOD } from '../config.js';
import { newGame } from '../state.js';

// Namnet skrivs aldrig in (Apple 1.2: inget fritt innehåll som främlingar ser): förnamn + en dryck eller ett bakverk + tal,
// «Kim Kanelbulle 42». Orden är desamma på alla språk.
const ORD = ['Latte', 'Mocca', 'Kanel', 'Bulle', 'Kaka', 'Kringla', 'Chai', 'Kakao', 'Espresso', 'Kardemumma', 'Muffin', 'Toast'];
export function genNamn(rnd = Math.random) {
  const f = FIRST_NAMES.filter((n) => n.length <= 6);
  return `${f[(rnd() * f.length) | 0]} ${ORD[(rnd() * ORD.length) | 0]} ${10 + ((rnd() * 90) | 0)}`;
}

export function makeFlerspelare(G, opts = {}) {
  const V = G.V;
  let tm = 0, refresh = 0, namn = genNamn(), msg = opts.msg || '', msgT = opts.msg ? 5 : 0;
  let busy = false, kodIn = '', kodEdit = false, gar = null, meny = null;   // meny = { p: spelaren } eller { lista: 'block' }   // gar = { kod, namn, t } medan vi går in hos någon
  const skickade = new Set();
  const say = (m) => { msg = m; msgT = 4; };
  const FEL = {
    natet: 'Ingen kontakt med servern', okand: 'Ingen spelare har den koden', kod: 'Koden ser inte rätt ut', full: 'Vänlistan är full',
    sig: 'Det är din egen kod', manga: 'För många försök, vänta en stund', fulla: 'Den spelaren har för många förfrågningar',
  };
  const felText = (f) => t(FEL[f] || 'Något gick fel');
  if (V.me()) V.nu();
  const off = V.on(() => {});

  // demovännen: besöket körs lokalt (värddag med en bot-bagare), så att den går att prova utan en andra spelare
  function demoBesok(v) {
    const save = newGame();
    Object.assign(save, { day: 7, cash: 2400 });
    off(); G.st8?.('demo_besok');
    G.goto('day', { demo: { kod: v.kod, namn: v.namn, save } });
  }
  async function besok(v) {
    if (busy || gar) return;
    if (v.kod === DEMO_KOD) { demoBesok(v); return; }
    gar = { kod: v.kod, namn: v.namn, t: 0 };
    const box = { h: null, c: null };
    let init = null, hej = null;
    const conn = V.rum(v.kod, {
      msg: (m) => { if (box.h) box.h(m); else if (m.t === 'init') init = m; else if (m.t === 'hej') hej = m; },
      stangd: (why) => { if (box.c) box.c(why); else if (gar) { gar = null; say(why === 'nekad' ? t('Ni måste vara vänner för att gå in') : t('Stället är stängt just nu')); } },
    });
    if (!conn) { gar = null; say(felText('natet')); return; }
    const wait = setInterval(() => {
      if (!gar) { clearInterval(wait); return; }
      if (init) {
        clearInterval(wait); gar = null; off();
        G.st8?.('besok');
        const jag = (hej?.alla || []).find((a) => a.kod === V.me()?.kod);
        G.goto('day', { besok: { conn, box, init, kod: v.kod, namn: v.namn, gast: jag ? jag.roll === 'gast' : !v.van } });
      } else if (gar.t > 9) { clearInterval(wait); gar = null; conn.close(); say(t('Stället svarar inte')); }
    }, 100);
  }

  // spelarens meny (tryck på ett namn): ta bort som vän, blockera, anmäl. Och listan över blockerade.
  function drawMeny(ctx) {
    ctx.fillStyle = 'rgba(14,10,20,.6)'; ctx.fillRect(0, 0, 384, 216);
    const w = 200, h = meny.lista ? 30 + Math.max(1, Math.min(5, V.state.blockerade.length)) * 14 : 96, x = 92, y = (216 - h) >> 1;
    ctx.drawImage(board(w, h), x, y);
    btn(ctx, 'm:stang', x + w - 20, y + 5, 14, 13, '', { style: 'paper', icon: ICONS.cross });
    if (meny.lista) {
      txt(ctx, t('Blockerade'), x + 10, y + 9, GOLD);
      V.state.blockerade.slice(0, 5).forEach((b, i) => {
        txt(ctx, fit(b.namn, 110), x + 10, y + 26 + i * 14, CHALK);
        btn(ctx, 'm:av:' + b.kod, x + w - 70, y + 23 + i * 14, 60, 12, t('Avblockera'), { style: 'paper', font: SMALL, data: b });
      });
      return;
    }
    const p = meny.p;
    txt(ctx, fit(p.namn, 160), x + 10, y + 9, GOLD, { font: BIG });
    let by = y + 28;
    if (p.van) { btn(ctx, 'm:ta', x + 10, by, w - 20, 16, t('Ta bort som vän'), { style: 'paper', font: SMALL }); by += 20; }
    btn(ctx, 'm:block', x + 10, by, w - 20, 16, t('Blockera'), { style: 'paper', font: SMALL }); by += 20;
    btn(ctx, 'm:anmal', x + 10, by, w - 20, 16, t('Anmäl och blockera'), { style: 'main', font: SMALL });
  }
  function menyKlick(id, r) {
    play('click');
    if (id === 'm:stang' || !id.startsWith('m:')) { meny = null; return; }
    if (id.startsWith('m:av:')) { V.avblockera(r.data.kod).then((j) => { say(j.ok ? t('{0} är inte blockerad längre', r.data.namn) : felText(j.fel)); if (!V.state.blockerade.length) meny = null; }); return; }
    const p = meny.p; meny = null;
    if (id === 'm:ta') V.ta(p.kod).then((j) => say(j.ok ? t('{0} är inte din vän längre', p.namn) : felText(j.fel)));
    else if (id === 'm:block') V.blockera(p.kod).then((j) => say(j.ok ? t('{0} är blockerad', p.namn) : felText(j.fel)));
    else if (id === 'm:anmal') { V.anmal(p.kod, 'anmäld i spelet').then((j) => say(j.ok ? t('Tack! {0} är anmäld och blockerad', p.namn) : felText(j.fel))); G.st8?.('anmal'); }
  }

  function drawPerson(ctx, x, y, on) {
    ctx.drawImage(ICONS.person, x, y);
    if (on !== undefined) { ctx.fillStyle = on ? '#45d46a' : '#6a6a72'; ctx.fillRect(x + 6, y + 6, 3, 3); }
  }

  return {
    name: 'flerspelare',
    update(dt) {
      tm += dt; if (msgT > 0) msgT -= dt; if (gar) gar.t += dt;
      refresh -= dt;
      if (refresh <= 0 && V.me()) { refresh = 8; V.nu(); }
    },
    draw(ctx) {
      ctx.fillStyle = '#17151a'; ctx.fillRect(0, 0, 384, 216);
      ctx.drawImage(board(376, 208), 4, 4);
      txt(ctx, t('Spela ihop'), 14, 13, GOLD, { font: BIG });
      btn(ctx, 'tillbaka', 318, 9, 56, 14, t('Tillbaka'), { style: 'paper', font: SMALL });
      const me = V.me();
      if (!me) {
        // första gången: ett namn som vännerna ser
        txt(ctx, t('Brygg kaffe tillsammans med en kompis, och besök varandras kaféer.'), 192, 52, CHALK, { align: 'center' });
        txt(ctx, t('Ditt baristanamn'), 192, 72, CHALK_DIM, { align: 'center' });
        card(ctx, 112, 84, 160, 20, { tape: false, line: false });
        txt(ctx, namn, 192, 90, INK, { font: BIG, align: 'center' });
        btn(ctx, 'nyttnamn', 276, 86, 18, 16, '', { style: 'paper', icon: ICONS.dice });
        btn(ctx, 'kom', 132, 116, 120, 22, busy ? t('Ett ögonblick …') : t('Kom igång'), { style: 'main', font: BIG, disabled: busy });
        txt(ctx, t('Inget konto och ingen e-post. Vänner hittar dig med din vänkod.'), 192, 148, CHALK_DIM, { align: 'center' });
      } else {
        txt(ctx, t('Din vänkod'), 96, 9, CHALK_DIM);
        txt(ctx, visaKod(me.kod), 96, 17, GOLD, { font: BIG });
        btn(ctx, 'angekod', 196, 9, 66, 14, kodEdit ? (kodIn + ((tm * 2 | 0) % 2 ? '_' : '')) || '________' : t('Ange kod'), { style: kodEdit ? 'paper' : 'ok', font: SMALL, sel: kodEdit });
        if (kodEdit) btn(ctx, 'kodok', 264, 9, 30, 14, 'OK', { style: 'main', font: SMALL, disabled: kodIn.length < 8 });
        // vänster: öppna ställen
        const L = { x: 12, y: 30, w: 230 };
        txt(ctx, t('Öppna ställen just nu'), L.x, L.y, GOLD);
        const oppna = V.state.oppna || [];
        if (!oppna.length) {
          const lines = [t('Inga öppna ställen just nu.'), t('Öppna ditt eget, så kan vännerna komma in.')];
          lines.forEach((l, i) => txt(ctx, l, L.x, L.y + 14 + i * 9, CHALK_DIM));
        }
        oppna.slice(0, 7).forEach((o, i) => {
          const y = L.y + 11 + i * 20;
          ctx.fillStyle = 'rgba(236,232,220,.06)'; ctx.fillRect(L.x, y, L.w, 18);
          drawPerson(ctx, L.x + 3, y + 4, true);
          txt(ctx, fit(o.namn, 92), L.x + 16, y + 3, CHALK);
          txt(ctx, fit(`${t(o.stalle || '')} · ${t('dag {0}', o.dag || 1)}`, 120), L.x + 16, y + 11, CHALK_DIM);
          if (o.kod !== DEMO_KOD) ui.add('meny:' + o.kod, L.x, y, 120, 18, o);   // tryck på namnet: blockera, anmäl
          if (o.van) btn(ctx, 'besok:' + o.kod, L.x + L.w - 58, y + 2, 56, 14, gar?.kod === o.kod ? t('Går in …') : t('Brygg ihop'), { style: 'main', font: SMALL, data: o });
          else {
            // främling: titta in som gäst (från gästernas sida), och bli vän för att få brygga ihop
            btn(ctx, 'besok:' + o.kod, L.x + L.w - 104, y + 2, 50, 14, gar?.kod === o.kod ? t('Går in …') : t('Titta in'), { style: 'main', font: SMALL, data: o });
            if (skickade.has(o.kod)) txt(ctx, t('Skickad'), L.x + L.w - 4, y + 6, CHALK_DIM, { align: 'right' });
            else btn(ctx, 'fraga:' + o.kod, L.x + L.w - 50, y + 2, 48, 14, t('Bli vän'), { style: 'paper', font: SMALL, data: o });
          }
        });
        // höger: förfrågningar och vänner
        const R = { x: 252, y: 30, w: 120 };
        let y = R.y;
        const fragor = V.state.fragor || [];
        if (fragor.length) {
          txt(ctx, t('Vill bli din vän'), R.x, y, GOLD); y += 10;
          for (const f of fragor.slice(0, 3)) {
            drawPerson(ctx, R.x, y + 2);
            txt(ctx, fit(f.namn, 56), R.x + 10, y + 3, CHALK);
            btn(ctx, 'ja:' + f.kod, R.x + R.w - 38, y, 18, 12, '', { style: 'ok', icon: ICONS.check, data: f });
            btn(ctx, 'nej:' + f.kod, R.x + R.w - 18, y, 18, 12, '', { style: 'paper', icon: ICONS.cross, data: f });
            y += 15;
          }
          y += 4;
        }
        txt(ctx, t('Vänner'), R.x, y, GOLD); y += 10;
        const vanner = [...(V.state.vanner || [])].sort((a, b) => (b.inne ? 1 : 0) - (a.inne ? 1 : 0));
        if (!vanner.length) wrap2(ctx, t('Ge din kod till en kompis, eller tryck «Bli vän» på ett öppet ställe.'), R.x, y, R.w);
        for (const v of vanner.slice(0, 7)) {
          drawPerson(ctx, R.x, y, !!v.inne);
          txt(ctx, fit(v.namn, v.oppet ? 60 : 104), R.x + 12, y + 1, v.inne ? CHALK : CHALK_DIM);
          if (v.kod !== DEMO_KOD) ui.add('meny:' + v.kod, R.x, y - 1, v.oppet ? 74 : R.w, 11, { ...v, van: true });
          if (v.oppet) btn(ctx, 'besok:' + v.kod, R.x + R.w - 42, y - 2, 42, 12, t('Besök'), { style: 'main', font: SMALL, data: v });
          y += 13;
        }
        if ((V.state.blockerade || []).length) btn(ctx, 'blocklista', R.x, Math.min(y + 2, 170), 80, 11, t('Blockerade ({0})', V.state.blockerade.length), { style: 'paper', font: SMALL });
        btn(ctx, 'oppna', 12, 184, 170, 22, t('Öppna mitt ställe'), { style: 'main', font: BIG, icon: ICONS.arrow });
        txt(ctx, t('Vännerna kan brygga med dig.'), 188, 186, CHALK_DIM);
        btn(ctx, 'dold', 188, 197, 92, 12, V.state.dold ? t('Syns bara för vänner') : t('Syns för alla'), { style: 'paper', font: SMALL, sel: !!V.state.dold });
        ui.add('kontakt', 286, 196, 88, 14);
        txt(ctx, t('Kontakt'), 372, 196, CHALK_DIM, { align: 'right' });
        txt(ctx, 'hello@8bitcat.io', 372, 203, CHALK_DIM, { align: 'right' });
        if (meny) drawMeny(ctx);
      }
      if (msgT > 0 && msg) {
        const w = Math.min(360, msg.length * 5 + 12);
        ctx.fillStyle = 'rgba(23,21,26,.92)'; ctx.fillRect(192 - (w >> 1), 166, w, 12);
        txt(ctx, msg, 192, 169, '#fff4c0', { align: 'center' });
      }
    },
    click(r) {
      const id = r.id;
      if (meny) { menyKlick(id, r); return; }
      if (id === 'tillbaka') { play('click'); off(); G.goto('start'); return; }
      if (id === 'nyttnamn') { namn = genNamn(); play('click'); return; }
      if (id === 'kom') {
        if (busy) return;
        busy = true; play('click');
        V.registrera(namn).then((kod) => {
          busy = false;
          if (!kod) { say(felText(V.fel)); return; }
          G.st8?.('van_kod'); V.nu();
        });
        return;
      }
      if (id === 'angekod') {
        kodEdit = true; kodIn = '';
        G.editText('', 9, (v) => { kodIn = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }, () => { if (kodIn.length < 8) kodEdit = false; });
        return;
      }
      if (id === 'kodok') {
        const k = kodIn; kodEdit = false; play('click');
        V.lagg(k).then((j) => { if (j.ok) { say(t('Ni är vänner nu: {0}', j.van?.namn || '')); G.st8?.('van_lagg'); play('happy'); G.pushTill?.(); } else say(felText(j.fel)); });
        return;
      }
      if (id.startsWith('besok:')) { play('click'); besok(r.data); return; }
      if (id.startsWith('fraga:')) {
        const o = r.data; play('click'); skickade.add(o.kod);
        V.fraga(o.kod).then((j) => {
          if (!j.ok) { skickade.delete(o.kod); say(felText(j.fel)); return; }
          G.st8?.('van_fraga');
          say(j.vanner ? t('Ni är vänner nu: {0}', o.namn) : t('Förfrågan skickad till {0}', o.namn));
          if (j.vanner) G.pushTill?.();
        });
        return;
      }
      if (id.startsWith('ja:')) { const f = r.data; play('click'); V.fraga(f.kod).then((j) => { if (j.ok) { say(t('Ni är vänner nu: {0}', f.namn)); play('happy'); G.pushTill?.(); } else say(felText(j.fel)); }); return; }
      if (id.startsWith('nej:')) { play('click'); V.neka(r.data.kod); return; }
      if (id === 'oppna') { play('click'); off(); G.startGame(); return; }
      if (id.startsWith('meny:')) { play('click'); meny = { p: r.data }; return; }
      if (id === 'blocklista') { play('click'); meny = { lista: 'block' }; return; }
      if (id === 'dold') { play('click'); V.dold(!V.state.dold).then((j) => { if (!j.ok) say(felText(j.fel)); }); return; }
      if (id === 'kontakt') { try { window.open('mailto:hello@8bitcat.io?subject=Cafe%20Tycoon', '_blank'); } catch { /* ok */ } }
    },
    key(code) { if (code === 'Escape') { off(); G.goto('start'); } },
    _debug: { state: () => V.state, me: () => V.me(), besok: (kod) => { const v = [...V.state.oppna, ...V.state.vanner].find((o) => o.kod === kod); if (v) besok(v); return !!v; } },
  };
}

function wrap2(ctx, s, x, y, w) {
  const words = s.split(' '); let line = '', yy = y;
  for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (tst.length * 4 > w && line) { txt(ctx, line, x, yy, CHALK_DIM); yy += 8; line = wd; } else line = tst; }
  if (line) txt(ctx, line, x, yy, CHALK_DIM);
}
