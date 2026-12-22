import assert from 'node:assert/strict';
import { open, play, snap, test, run } from './lib.mjs';

const KEY = 'polygame.trip';
const endless = async (st, o) => { const p = await open('', st, o); await p.click('#btnEndless'); await p.waitForFunction(() => window.__poly.G.state === 'puzzle'); return p; };
const reload = async p => { await p.reload(); await p.waitForFunction(() => window.PG && window.PG.now > 0); await p.waitForTimeout(400); };
const trip = p => p.evaluate(() => { const { G } = window.__poly; return { bury: G.bury, next: G.buryNext, placements: G.placements, saved: JSON.parse(localStorage.getItem('polygame.trip')), run: JSON.parse(localStorage.getItem('polygame.run')) }; });
const shelfOf = (stage, found, more) => ({ [KEY]: { v: 1, stage, stageDigs: 0, sinceNew: 0, legs: 0, found, ...more } });
const KEEP = ['score', 'energy', 'placements', 'streak', 'grid', 'tray', 'meter', 'need', 'count', 'next', 'stats'];

test('the first thing lies where the starting piece clears, and that move digs it up', async () => {
  const p = await endless(); const a = await trip(p);
  assert.deepEqual([a.bury.r, a.bury.c, a.bury.id, a.bury.nw], [8, 6, 'ball', true]);
  await p.evaluate(() => window.__poly.placePiece(0, 8, 6));
  const b = await trip(p);
  assert.equal(b.bury, null); assert.deepEqual(b.saved.found, { ball: 1 }); assert.equal(b.saved.stageDigs, 1);
  assert.ok(b.next >= 9 && b.next <= 13, 'next at ' + b.next); assert.equal(b.run.bury, null); assert.equal(b.run.buryNext, b.next);
  await p.waitForTimeout(300); assert.deepEqual(p.errors, []);
});
test('a run saved before the journey existed comes back whole and gets its first thing at once', async () => {
  const p = await endless(); await play(p, 5); const a = await snap(p); await p.evaluate(() => { window.__poly.G.placements = 0; });
  for (const [bury, buryNext] of [[undefined, undefined], [{ r: 9, c: 0, id: 'ball', at: 0 }, 1], [{ r: 1, c: 1, id: 'nope', at: 0 }, 'x'], ['?', null], [{ r: 1, c: 1, id: 'ball', at: 9999 }, 2]]) {
    await p.evaluate(([bury, buryNext, KEY]) => { window.__poly.G.placements = 0; const s = JSON.parse(localStorage.getItem('polygame.run')); delete s.bury; delete s.buryNext; if (bury) Object.assign(s, { bury, buryNext }); localStorage.setItem('polygame.run', JSON.stringify(s)); localStorage.removeItem(KEY); }, [bury, buryNext, KEY]);
    await reload(p); assert.match(await p.textContent('#btnEndless'), /Продовжити/); await p.click('#btnEndless');
    const b = await snap(p), t = await trip(p); for (const k of KEEP) assert.deepEqual(b[k], a[k], k);
    assert.ok(t.bury && t.bury.id === 'ball' && t.bury.at === a.placements, JSON.stringify(t.bury)); assert.equal(b.grid[t.bury.r][t.bury.c], -1);
    assert.deepEqual(t.run.bury, t.bury, 'a second reload would move it');
  }
  assert.deepEqual(p.errors, []);
});
test('the buried thing and the shelf survive a reload', async () => {
  const p = await endless(shelfOf(1, { ball: 2, shell: 1, junk: 3, stick: -4 }, { stageDigs: 2 })); await play(p, 2);
  const a = await trip(p); assert.ok(a.bury); await reload(p); await p.click('#btnEndless'); const b = await trip(p);
  assert.deepEqual(b.bury, a.bury); assert.equal(b.next, a.next);
  assert.deepEqual(await p.evaluate(() => window.__poly.trip.T.found), { ball: 2, shell: 1, stick: 1 }); assert.equal(await p.evaluate(() => window.__poly.trip.T.stage), 1);
});
test('a damaged journey starts over and the game does not notice', async () => {
  for (const bad of ['{"v":2}', '"x"', '[]', '{"v":1,"stage":7,"found":"no","stageDigs":-1}', 'oops']) {
    const p = await endless({ [KEY]: bad }); const T = await p.evaluate(() => window.__poly.trip.T);
    assert.deepEqual([T.stage, T.stageDigs, T.sinceNew, T.legs, T.found], [0, 0, 0, 0, {}]); assert.ok(await play(p, 1)); assert.deepEqual(p.errors, []); await p.context().close();
  }
});
test('score, energy, pieces and the arcade meter are the same with and without the journey', async () => {
  const script = () => {
    let s = 7; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const { G, placePiece, canPlace, cellCenter } = window.__poly, out = [];
    PG.newPuzzle({ mode: 'endless', seed: 'endless' });
    for (let k = 0; k < 60; k++) {
      let best = null;
      for (let i = 0; i < 3; i++) for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (G.tray[i] && canPlace(G.tray[i], r, c)) { const v = r + (r % 3 === 2 ? 2 : 0) - c / 9; if (!best || v > best[0]) best = [v, i, r, c]; }
      if (!best) { for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if ((r + c + k) % 2) G.grid[r][c] = -1; continue; }
      placePiece(best[1], best[2], best[3]); G.pendingRush = false; G.busyUntil = 0; G.state = 'puzzle';
      out.push([G.score, G.energy, G.streak, G.rush.meter, G.placements, G.tray.map(p => p && p.key + p.color).join()]);
    }
    return out;
  };
  const p = await open(), q = await open('', { __x: 1 }); assert.ok(await p.evaluate(() => !!window.__poly.trip));
  await q.route(u => u.pathname.endsWith('/js/trip.js'), r => r.fulfill({ body: '', contentType: 'text/javascript' })); await reload(q);
  assert.equal(await q.evaluate(() => !!window.__poly.trip), false);
  const a = await p.evaluate(script), b = await q.evaluate(script);
  assert.ok(a.length > 30); assert.deepEqual(a, b); assert.ok(Object.keys(await p.evaluate(() => window.__poly.trip.T.found)).length, 'nothing was dug');
  assert.deepEqual(p.errors, []); assert.deepEqual(q.errors, []);
});
// placements that never clear: the board is wiped before each one
const idle = (p, n) => p.evaluate(n => { const { G, placePiece } = window.__poly; for (let k = 0; k < n; k++) { for (const row of G.grid) row.fill(-1); const i = G.tray.findIndex(Boolean); placePiece(i, 0, 0); } }, n);
test('a thing nobody reaches is dug up by Ava: after 8 moves on an empty shelf, then after 16', async () => {
  const p = await endless(); await p.evaluate(() => { const { G } = window.__poly; G.bury.r = 7; G.bury.c = 7; });
  await idle(p, 7); assert.ok((await trip(p)).bury); const e = (await snap(p)).energy; await idle(p, 1);
  let t = await trip(p); assert.equal(t.bury, null); assert.deepEqual(t.saved.found, { ball: 1 }); assert.equal((await snap(p)).energy, e);
  await idle(p, t.next - t.placements); t = await trip(p); assert.ok(t.bury); assert.equal(t.bury.id, 'stick');
  await p.evaluate(() => { const { G } = window.__poly; G.bury.r = 7; G.bury.c = 7; });
  await idle(p, 15); assert.ok((await trip(p)).bury); await idle(p, 1); assert.equal((await trip(p)).saved.found.stick, 1);
});
test('a chain over the cell digs it up too', async () => {
  const p = await endless();
  const at = await p.evaluate(() => { const { G, cellCenter } = window.__poly; G.bury.r = 0; G.bury.c = 1; G.grid[0][0] = 1; G.grid[0][1] = 1; return [cellCenter(0, 0), cellCenter(0, 1)]; });
  await p.waitForFunction(() => PG.now > window.__poly.G.busyUntil);
  await p.mouse.move(...at[0]); await p.mouse.down(); await p.mouse.move(...at[1], { steps: 6 }); await p.mouse.up();
  const t = await trip(p); assert.equal(t.bury, null); assert.equal(t.saved.found.ball, 1); assert.equal((await snap(p)).energy, 2);
});
test('four finds and the walk goes on: park, beach, yard, park', async () => {
  const p = await endless(); const seen = await p.evaluate(() => {
    const { G, trip } = window.__poly, out = []; for (let i = 0; i < 12; i++) { G.bury = null; G.buryNext = 0; trip.buryIfDue(); trip.dig('clear'); out.push(trip.T.stage); } return out;
  });
  assert.deepEqual(seen, [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 0]);
  assert.equal(await p.evaluate(() => window.__poly.trip.T.legs), 3);
  assert.equal(await p.evaluate(() => Object.keys(window.__poly.trip.T.found).length), 7, 'finds of the first evening');
});
test('the shelf fills in order within about 110 finds and never holds two buried things', async () => {
  const p = await endless(); const r = await p.evaluate(() => {
    const { G, trip } = window.__poly, order = []; let n = 0;
    while (order.length < 24 && n < 400) { G.bury = null; G.buryNext = 0; trip.buryIfDue(); const b = G.bury; trip.buryIfDue(); if (G.bury !== b) throw new Error('two things'); if (b.nw) order.push(b.id); if (b.nw !== !trip.T.found[b.id]) throw new Error('nw'); trip.dig('clear'); n++; }
    return { n, order, all: trip.FINDS.map(f => f.id), sum: Object.values(trip.T.found).reduce((a, b) => a + b, 0) };
  });
  assert.ok(r.n >= 95 && r.n <= 125, 'digs: ' + r.n); assert.deepEqual(r.order.slice().sort(), r.all.slice().sort()); assert.equal(r.sum, r.n);
});
test('nothing is buried outside the endless puzzle', async () => {
  const p = await open(); await p.evaluate(() => { PG.levels.startLevel(1); window.__poly.G.lvl.intro = false; }); await play(p, 2);
  assert.equal(await p.evaluate(() => window.__poly.G.bury), null); assert.equal((await trip(p)).saved, null); assert.deepEqual(p.errors, []);
});
test('an error inside the journey breaks neither a move, nor the save, nor the picture', async () => {
  const p = await endless();
  await p.evaluate(() => { const h = PG.hooks.trip; for (const k in h) h[k] = () => { if (PG.ctx) { PG.ctx.save(); PG.ctx.globalAlpha = 0.01; } throw new Error('boom ' + k); }; });
  const n = await play(p, 4); assert.ok(n >= 1); const a = await snap(p); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => PG.ctx.globalAlpha), 1); assert.deepEqual(p.errors, []);
  await reload(p); await p.click('#btnEndless'); const b = await snap(p); for (const k of KEEP) assert.deepEqual(b[k], a[k], k);
});
test('the shelf opens from the menu and from pause and goes back there', async () => {
  for (const size of [[390, 760], [375, 667]]) {
    const p = await open('', shelfOf(1, { ball: 5, stick: 1, shell: 2 }), { size });
    assert.match(await p.textContent('#btnEndless'), /Подорож з Авою/); assert.match(await p.textContent('#btnEndless'), /Пляж.*3\/24/);
    await p.click('#btnShelf'); assert.equal(await p.isHidden('#menu'), true); assert.equal(await p.locator('#shelf .find').count(), 24); assert.equal(await p.locator('#shelf .find.got').count(), 3);
    assert.match(await p.textContent('#shelf'), /Улюблене: М'ячик ×5/);
    await p.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => 0)))); // the card grows in
    const m = await p.evaluate(() => { const s = document.querySelector('#shelf .scroll'), r = [...document.querySelectorAll('#shelf button')].map(b => b.getBoundingClientRect()); const pn = document.querySelector('#shelf .panel').getBoundingClientRect(); return { small: r.filter(b => b.width < 44 || b.height < 44).length, scrolls: s.scrollHeight > s.clientHeight, wide: s.scrollWidth - s.clientWidth, in: pn.top >= 0 && pn.bottom <= innerHeight, cut: [...document.querySelectorAll('#shelf .find b')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent) }; });
    assert.deepEqual(m, { small: 0, scrolls: true, wide: 0, in: true, cut: [] });
    await p.click('#shelf .find.got >> nth=1'); assert.match(await p.textContent('#shelfLine'), /Найкраща паличка/);
    await p.click('#shelfBack'); assert.equal(await p.isHidden('#menu'), false); assert.equal((await snap(p)).state, 'menu');
    await p.click('#btnEndless'); await play(p, 1); const a = await snap(p); await p.keyboard.press('Escape');
    assert.match(await p.textContent('#pause'), /Подорож з Авою/); assert.match(await p.textContent('#pause'), /Пляж/);
    await p.click('#pauseShelf'); assert.equal((await snap(p)).state, 'paused'); assert.equal(await p.isHidden('#shelf'), false);
    await p.click('#shelfBack'); assert.equal(await p.isHidden('#pause'), false); assert.equal((await snap(p)).state, 'paused');
    await p.click('#resume'); assert.deepEqual((await snap(p)).grid, a.grid); assert.equal((await snap(p)).state, 'puzzle'); assert.deepEqual(p.errors, []); await p.context().close();
  }
});
test('the pause of a level does not offer the shelf', async () => {
  const p = await open('lvl=1'); await p.keyboard.press('Escape'); assert.equal(await p.isHidden('#pauseShelf'), true); assert.match(await p.textContent('#pauseInfo'), /Рівень 1/);
});
test('the shelf button does not make the menu longer', async () => {
  for (const size of [[390, 760], [375, 667]]) {
    const p = await endless({ ...shelfOf(2, { ball: 1 }), 'polygame.best': '12345' }, { size }); await play(p, 3); await p.keyboard.press('Escape'); await p.click('#pauseMenu');
    const m = await p.evaluate(() => { const c = document.querySelector('#menu .card'), b = document.getElementById('btnShelf').getBoundingClientRect(); const h = c.scrollHeight, over = h - c.clientHeight; document.getElementById('btnShelf').remove(); return { over, more: h - c.scrollHeight, w: b.width, h: b.height }; });
    if (size[1] === 760) assert.ok(m.over <= 0, `${m.over} px too tall`); assert.equal(m.more, 0); // at 667 it scrolled before the journey too
    assert.ok(m.w >= 44 && m.h >= 44);
    await p.context().close();
  }
});
test('the board looks the same: empty cells and a dot over the buried thing', async () => {
  const look = async off => {
    const p = await open('', shelfOf(0, { ball: 1 }));
    if (off) { await p.route(u => u.pathname.endsWith('/js/trip.js'), r => r.fulfill({ body: '', contentType: 'text/javascript' })); await reload(p); }
    await p.click('#btnEndless'); await p.evaluate(() => { const { G } = window.__poly; for (const row of G.grid) row.fill(-1); G.grid[4][4] = 2; if (G.bury) { G.bury.r = 4; G.bury.c = 4; } });
    await p.waitForFunction(t => PG.now > t, await p.evaluate(() => PG.now + 1.2));
    return p.evaluate(() => { const { cellCenter, L } = window.__poly, c = PG.ctx, k = c.canvas.width / PG.W, out = []; const px = (x, y) => out.push([...c.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].join()); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) px(...cellCenter(i, j)); const [x, y] = cellCenter(4, 4), R = L.board.cell * 0.33; for (let a = 0; a < 6.28; a += 0.5) for (const f of [0.3, 0.6, 0.9]) px(x + Math.cos(a) * R * f, y + Math.sin(a) * R * f); return out; });
  };
  assert.deepEqual(await look(false), await look(true));
});
test('a finger on Ava still picks up the piece of that slot', async () => {
  const p = await endless(); await p.waitForFunction(() => PG.now > window.__poly.G.busyUntil + 0.6);
  const [x, y] = await p.evaluate(() => { const a = window.__poly.trip.spot(); return [a.x, a.y - a.h / 2]; });
  await p.mouse.move(x, y); await p.mouse.down(); assert.equal(await p.evaluate(() => window.__poly.drag && window.__poly.drag.slot), 0); await p.mouse.up();
});
test('a find caught by an arcade round is shown after it', async () => {
  const p = await endless(); await p.evaluate(() => { const { G, placePiece } = window.__poly; G.rush.meter = G.rush.need; placePiece(0, 8, 6); });
  await p.waitForFunction(() => window.__poly.G.state === 'arcade' && window.__poly.G.arenaVis === 1);
  const a = await p.evaluate(() => window.__poly.trip.clock()); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => window.__poly.trip.clock()), a);
  assert.ok(await p.evaluate(() => !!window.__poly.trip.fx()));
});
await run('trip');
