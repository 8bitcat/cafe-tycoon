// BUTIKEN: köpen i appen på filttavlan med lappar av omslagspapper (samma formspråk som kvällsmenyn).
// «Allt» överst och störst, sedan en lapp per köp. Öppnas från startskärmen, kvällsmenyn och låsen i spelet
// (gourmetsirapen, fulla menyn). Ritas ovanpå scenen av main.js, som skickar klicken hit medan den är öppen.
// Priserna kommer från StoreKit (shop.js), reservpriset i USD. Inget köp ger personal: Kaffeluckan förblir solo.
import { ui, btn, txt, wrap, fit, card, dim, board, ICONS, GOLD, INK, FELT, FELT_DIM, BIG, SMALL, ESPRESSO } from './ui.js';
import { grid, gset, outlined, gCanvas, cached, ingIcon, drinkSprite } from './cafe-art.js';
import { PRODUCTS, ORDER, owns } from './kop.js';
import { buy, restore, priceText, canBuy } from './shop.js';
import { play } from './sound.js';
import { t, kr } from './i18n.js';

function mapIcon(key, rows, pal) {
  return cached('butik|' + key, () => {
    const G = grid(rows[0].length, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') gset(G, x, y, pal[r[x]]); });
    return gCanvas(outlined(G));
  });
}
const BAG_PAL = { a: 0x6b3e26, b: 0xd8b07a, c: 0xc09660, d: 0x9a7448, e: 0xffd66b };
const BAG = ['..a.a..', '...a...', '..bbb..', '.bbbbc.', 'bbbebbc', 'bbeeebc', 'bbbebbd', 'bbeeebd', '.bbbbd.', '..ddd..'];
const BIGBAG = ['...a.a...', '....a....', '...bbb...', '..bbbbc..', '.bbbbbbc.', 'bbbbebbbc', 'bbbeeebbc', 'bbbbebbbd', 'bbbeeebbd', 'bbbbebbbd', '.bbbbbbd.', '..dddd...'];
const SAFE = [
  'aaaaaaaaaaaaaa', 'abbbbbbbbbbbba', 'abccccccccccda', 'abc........cda', 'abc..eeee..cda', 'abc.eff.fe.cda', 'abc.ef.g.e.cda',
  'abc.eff.fe.cda', 'abc..eeee..cda', 'abc........cda', 'abddddddddddda', 'aaaaaaaaaaaaaa', '.hh........hh.',
];
const SAFE_PAL = { a: 0x2a2e36, b: 0x3fa88a, c: 0x2f8a70, d: 0x1f6a54, e: 0xd8dce4, f: 0xffd66b, g: 0x17151a, h: 0x3a3e46 };
const COINS = ['.aab.', 'abbbc', 'abdbc', 'abbbc', '.bcc.'];
const COIN_PAL = { a: 0xfff0a0, b: 0xf0c040, c: 0xb8801c, d: 0xa8701a };
// guldkoppen (startpaketet): en espressokopp i guld på fat
export const GOLD_CUP = ['.a.a...', '..a....', 'bbbbbc.', 'bdddbcc', 'bbbbbc.', '.bbbb..', 'eeeeeee'];
export const GOLD_PAL = { a: 0xd8d0c4, b: 0xffd66b, c: 0xd8a830, d: 0x6b3e26, e: 0xc89a2a };
export const goldCup = () => mapIcon('guldkopp', GOLD_CUP, GOLD_PAL);

function menuBoard(ctx, cx, cy) {
  ctx.fillStyle = INK; ctx.fillRect(cx - 15, cy - 9, 30, 19);
  ctx.fillStyle = '#a87440'; ctx.fillRect(cx - 14, cy - 8, 28, 17);
  ctx.fillStyle = '#2e2c2a'; ctx.fillRect(cx - 12, cy - 6, 24, 13);
  ctx.fillStyle = FELT_DIM; for (let i = 0; i < 3; i++) ctx.fillRect(cx - 10, cy - 4 + i * 4, 9, 1);
  txt(ctx, '+2', cx + 6, cy - 3, GOLD, { font: BIG, align: 'center' });
}
function drawIcon(ctx, k, cx, cy) {
  const coin = mapIcon('mynt', COINS, COIN_PAL);
  const at = (img, dx, dy) => ctx.drawImage(img, Math.round(cx + dx - img.width / 2), Math.round(cy + dy - img.height / 2));
  if (k === 'starter') { at(goldCup(), -6, 0); at(coin, 8, 3); at(coin, 12, -2); at(coin, 15, 4); }
  else if (k === 'gourmet') { at(ingIcon('pepparkaka'), -9, 0); at(drinkSprite({ base: 'kakao', milk: true, syrup: 'pepparkaka', top: 'gradde' }), 7, -1); }
  else if (k === 'menu') menuBoard(ctx, cx, cy);
  else if (k === 'kassa1') at(mapIcon('pase1', BAG, BAG_PAL), 0, 0);
  else if (k === 'kassa2') { at(mapIcon('pase1', BAG, BAG_PAL), -7, 1); at(mapIcon('pase2', BIGBAG, BAG_PAL), 5, -1); }
  else if (k === 'kassa3') { at(mapIcon('skap', SAFE, SAFE_PAL), -4, 0); at(coin, 12, 5); at(coin, 15, 1); }
}

export function makeButik(G) {
  let open = false, busy = false, flash = '', flashT = 0, from = '', mark = '';
  const say = (m) => { flash = m; flashT = 3; };
  function buyBtn(ctx, k, x, y, w, h) {
    const p = PRODUCTS[k];
    if (p.once && owns(k)) btn(ctx, 'shop:owned', x, y, w, h, t('Upplåst'), { style: 'paper', font: SMALL, icon: ICONS.check, disabled: true });
    else if (!canBuy()) btn(ctx, 'shop:web', x, y, w, h, t('Finns i appen'), { style: 'paper', font: SMALL, disabled: true });
    else btn(ctx, 'shop:buy:' + k, x, y, w, h, busy ? '...' : priceText(k), { style: 'ok', font: BIG, data: k, disabled: busy });
  }
  const B = {
    get open() { return open; },
    // src: var butiken öppnades (start, kvall, lås). mark: produkten som ska vara markerad (låset man tryckte på)
    show(src = '', markId = '') { open = true; from = src; mark = markId; flashT = 0; play('open'); G.st8?.('butik'); },
    hide() { open = false; play('click'); G.scene?.onShopClosed?.(); },
    update(dt) { if (flashT > 0) flashT -= dt; },
    draw(ctx, tm = 0) {
      if (!open) return;
      dim(ctx, 0.6);
      ui.add('shop:block', 0, 0, 384, 216);
      const x = 12, y = 8, w = 360, h = 200;
      ctx.drawImage(board(w, h), x, y);
      txt(ctx, t('Butiken'), x + 10, y + 9, GOLD, { font: BIG });
      txt(ctx, t('Allt i spelet går också att nå utan köp.'), x + 60, y + 10, FELT_DIM);
      btn(ctx, 'shop:close', x + w - 22, y + 6, 14, 13, '', { style: 'paper', icon: ICONS.cross });
      // «Allt»: överst och störst
      const pa = PRODUCTS.allt, ay = y + 23;
      card(ctx, x + 10, ay, w - 20, 34, { tape: false, line: true, tint: 0xf4dca8 });
      drawIcon(ctx, 'starter', x + 30, ay + 17);
      drawIcon(ctx, 'gourmet', x + 62, ay + 17);
      drawIcon(ctx, 'menu', x + 94, ay + 17);
      txt(ctx, t(pa.name), x + 118, ay + 7, ESPRESSO, { font: BIG });
      wrap(t(pa.desc), 150).slice(0, 2).forEach((l, j) => txt(ctx, l, x + 118, ay + 17 + j * 7, INK));
      buyBtn(ctx, 'allt', x + w - 84, ay + 9, 70, 16);
      ORDER.filter((k) => k !== 'allt').forEach((k, i) => {
        const p = PRODUCTS[k], cx = x + 10 + (i % 3) * 115, cy = y + 64 + ((i / 3) | 0) * 62, cw = 109, ch = 58;
        const hl = mark === k;
        card(ctx, cx, cy, cw, ch, { tape: hl, line: false, tint: hl ? 0xfff0c0 : 0xe8d4b0 });
        if (hl && ((tm * 3) | 0) % 2) { ctx.fillStyle = GOLD; ctx.fillRect(cx - 2, cy - 2, cw + 4, 1); ctx.fillRect(cx - 2, cy + ch + 1, cw + 4, 1); ctx.fillRect(cx - 2, cy - 2, 1, ch + 4); ctx.fillRect(cx + cw + 1, cy - 2, 1, ch + 4); }
        drawIcon(ctx, k, cx + (cw >> 1), cy + 10);
        txt(ctx, fit(t(p.name), cw - 8), cx + (cw >> 1), cy + 20, ESPRESSO, { font: BIG, align: 'center' });
        wrap(t(p.desc), cw - 10).slice(0, 2).forEach((l, j) => txt(ctx, l, cx + (cw >> 1), cy + 29 + j * 7, INK, { align: 'center' }));
        buyBtn(ctx, k, cx + 6, cy + ch - 14, cw - 12, 11);
      });
      btn(ctx, 'shop:restore', x + 10, y + h - 15, 84, 11, t('Återställ köp'), { style: 'paper', font: SMALL, disabled: busy });
      txt(ctx, t('Engångsköp - inga prenumerationer.'), x + 100, y + h - 12, FELT_DIM);
      if (G.save) txt(ctx, t('Kassa {0}', kr(G.save.cash)), x + w - 12, y + h - 12, FELT, { align: 'right' });
      if (flash && flashT > 0) {
        ctx.fillStyle = INK; ctx.fillRect(x + 100, y + h - 30, 170, 13);
        txt(ctx, fit(flash, 164), x + 185, y + h - 26, GOLD, { align: 'center' });
      }
    },
    async click(r) {
      const id = r.id;
      if (id === 'shop:close') { B.hide(); return; }
      if (id === '__disabled') { if (r.data?.id === 'shop:web') { play('fel'); say(t('Köpen finns i appen i App Store')); } return; }
      if (busy) return;
      if (id.startsWith('shop:buy:')) {
        const k = r.data;
        busy = true; play('click');
        const res = await buy(k);
        busy = false;
        if (res === 'ok') {
          play('buy');
          const p = PRODUCTS[k];
          say(p.cash && !p.gives ? t('Tack! {0} i kassan', kr(p.cash)) : t('Tack! {0} är upplåst', t(p.name)));
          G.onPurchase?.(k);
        } else if (res === 'pending') say(t('Köpet väntar på godkännande'));
        else if (res === 'cancel') say(t('Köpet avbröts'));
        else if (res === 'owned') say(t('Du har redan köpt det'));
        else if (res === 'web') say(t('Köpen finns i appen i App Store'));
        else say(t('Något gick fel. Försök igen.'));
      } else if (id === 'shop:restore') {
        busy = true; play('click');
        const n = await restore(false);
        busy = false;
        if (n === 'web') say(t('Köpen finns i appen i App Store'));
        else if (n === 'error') say(t('Något gick fel. Försök igen.'));
        else if (n > 0) { say(t('{0} köp återställda', n)); G.onPurchase?.(null); }
        else say(t('Inga köp att återställa'));
      }
    },
    key(code) { if (code === 'Escape') B.hide(); },
    _debug: { from: () => from, flash: () => flash, mark: () => mark },
  };
  return B;
}
