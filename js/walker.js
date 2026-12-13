// Gångaren: rutnät med hinder, kortaste väg (BFS) och utjämnad väg med siktlinje.
// Kopierad från D:\GamesProjects\snabbfilen\js\scenes\walkable.js (createWalker, WALK_SEQ) 2026-12-13.
// Bortklippt: jobbFart, fordon, namnskyltar, emotes och andra spelare. Tillagt: step() för
// tangentstyrning (WASD/pilar) som glider längs hinder.
import { SMALL, textW, ctxText } from './core/floor-pix.js';

export const WALK_SEQ = [1, 3, 2, 3];

export function createWalker({ W: WW = 384, H: WH = 216, left = 8, right = WW - 8, top = 90, bottom = WH - 4, spawn, speed = 62 }) {
  const CELL = 4, GW = Math.ceil(WW / CELL), GH = Math.ceil(WH / CELL);
  let freeGrid = new Uint8Array(GW * GH);
  function setObstacles(list) {
    freeGrid = new Uint8Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const x = gx * CELL + 2, y = gy * CELL + 2;
      let ok = x > left && x < right && y > top && y < bottom;
      if (ok) for (const [x0, y0, x1, y1] of list) if (x > x0 - 2 && x < x1 + 2 && y > y0 - 2 && y < y1 + 2) { ok = false; break; }
      freeGrid[gy * GW + gx] = ok ? 1 : 0;
    }
  }
  setObstacles([]);
  const walkable = (x, y) => !!freeGrid[Math.max(0, Math.min(GH - 1, (y / CELL) | 0)) * GW + Math.max(0, Math.min(GW - 1, (x / CELL) | 0))];
  function nearestFree(x, y) {
    if (walkable(x, y)) return [x, y];
    for (let r = 1; r < 50; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx * CELL, ny = y + dy * CELL;
      if (nx > 0 && ny > 0 && nx < WW && ny < WH && walkable(nx, ny)) return [nx, ny];
    }
    return [x, y];
  }
  const los = (ax, ay, bx, by) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
    for (let i = 1; i < n; i++) if (!walkable(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
    return true;
  };
  function findPath(sx, sy, tx, ty) {
    [tx, ty] = nearestFree(tx, ty);
    if (los(sx, sy, tx, ty)) return [[tx, ty]];
    const cellOf = (x, y) => [Math.max(0, Math.min(GW - 1, (x / CELL) | 0)), Math.max(0, Math.min(GH - 1, (y / CELL) | 0))];
    const [s0, s1] = cellOf(...nearestFree(sx, sy)), [t0, t1] = cellOf(tx, ty);
    const from = new Map([[s1 * GW + s0, -1]]);
    const q = [s1 * GW + s0];
    const goal = t1 * GW + t0;
    while (q.length) {
      const cur = q.shift();
      if (cur === goal) break;
      const cx = cur % GW, cy = (cur / GW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const ni = ny * GW + nx;
        if (!freeGrid[ni] || from.has(ni)) continue;
        if (dx && dy && (!freeGrid[cy * GW + nx] || !freeGrid[ny * GW + cx])) continue;
        from.set(ni, cur);
        q.push(ni);
      }
    }
    if (!from.has(goal)) return los(sx, sy, tx, ty) ? [[tx, ty]] : [];
    const cells = [];
    for (let i = goal; i !== -1; i = from.get(i)) cells.push([(i % GW) * CELL + 2, ((i / GW) | 0) * CELL + 2]);
    cells.reverse();
    cells[cells.length - 1] = [tx, ty];
    const out = [];
    let ax = sx, ay = sy, i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !los(ax, ay, cells[j][0], cells[j][1])) j--;
      out.push(cells[j]); [ax, ay] = cells[j]; i = j + 1;
    }
    return out;
  }
  const W = {
    px: spawn?.[0] ?? 100, py: spawn?.[1] ?? 150,
    dir: 'down', path: [], onArrive: null, speed, keyMove: false,
    setObstacles, walkable, nearestFree, findPath,
    snapFree() { [W.px, W.py] = nearestFree(W.px, W.py); },
    walkTo(x, y, cb) {
      W.path = findPath(W.px, W.py, x, y);
      W.onArrive = cb || null;
      if (!W.path.length) { const d = W.onArrive; W.onArrive = null; d?.(); }
    },
    stop() { W.path = []; W.onArrive = null; },
    // tangentstyrning: ett steg i riktningen (dx, dy), glider längs hinder
    step(dx, dy, dt) {
      if (!dx && !dy) { W.keyMove = false; return; }
      W.stop(); W.keyMove = true;
      const L = Math.hypot(dx, dy), s = W.speed * dt;
      const nx = W.px + dx / L * s, ny = W.py + dy / L * s;
      if (walkable(nx, ny)) { W.px = nx; W.py = ny; }
      else if (dx && walkable(nx, W.py)) W.px = nx;
      else if (dy && walkable(W.px, ny)) W.py = ny;
      W.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    },
    update(dt) {
      if (!W.path.length) return false;
      const [gx, gy] = W.path[0];
      const dx = gx - W.px, dy = gy - W.py, dist = Math.hypot(dx, dy), step = W.speed * dt;
      W.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      if (dist <= step) {
        W.px = gx; W.py = gy;
        W.path.shift();
        if (!W.path.length) { W.dir = 'down'; const cb = W.onArrive; W.onArrive = null; cb?.(); }
      } else { W.px += dx / dist * step; W.py += dy / dist * step; }
      return true;
    },
  };
  W.snapFree();
  return W;
}

// Puffar som stiger ("+60", "GYLLENE!") – från Pixelcitys js/jobs/shift.js (makePops)
export function makePops() {
  const list = [];
  return {
    add(x, y, txt, color) { list.push({ x, y, txt: String(txt), color, age: 0 }); },
    update(dt) { for (const p of list) { p.age += dt; p.y -= 14 * dt; } for (let i = list.length - 1; i >= 0; i--) if (list[i].age > 1.1) list.splice(i, 1); },
    draw(ctx) {
      for (const p of list) {
        const w = textW(SMALL, p.txt) + 4, x = Math.max(1, Math.min(383 - w, Math.round(p.x - w / 2)));
        ctx.fillStyle = 'rgba(23,21,26,0.78)'; ctx.fillRect(x, Math.round(p.y), w, 9);
        ctxText(ctx, SMALL, p.txt, x + 2, Math.round(p.y) + 2, p.color);
      }
    },
  };
}
