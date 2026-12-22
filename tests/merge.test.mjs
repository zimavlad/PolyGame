import assert from 'node:assert/strict';
import { open, test, run } from './lib.mjs';

// "Ласощі для Ави". The bot is a simple tidy player: a treat goes onto an equal one it can reach from above, else into
// the lowest spot; a golden biscuit goes onto the biggest treat in reach. `simulate` runs a whole round without the host.
const BOT = `window.bot = (() => {
  const RAD = k => 0.058 * Math.pow(1.235, k);
  const spot = s => {
    const r = RAD(s.cur), W = s.W || 1; let best = null; // W: how wide the basket is, 1 without the boost
    for (let i = 0; i <= 40; i++) {
      const v = r + (W - 2 * r) * i / 40; let hit = null, y = 9;
      for (const it of s.items) { const R = RAD(it.k) + r, dx = v - it.x; if (Math.abs(dx) >= R) continue; const top = it.y - Math.sqrt(R * R - dx * dx); if (top < y) { y = top; hit = it; } }
      const fit = hit && (s.curGold ? 1 + hit.k : hit.k === s.cur ? 50 - Math.abs(v - hit.x) : 0);
      const score = fit ? 100 + fit : Math.min(y, 2) - (hit ? 0.02 * Math.abs(hit.k - s.cur) : 0);
      if (!best || score > best[0]) best = [score, v];
    }
    return best[1];
  };
  // the pointer x that aims at this place in the basket
  const aimX = (inst, A, u) => { let lo = A.x, hi = A.x + A.w; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; inst.move(m); if (inst._s.aim < u) lo = m; else hi = m; } return hi; };
  const simulate = (level, seed, wide = false, gap = 1.8) => {
    const keep = {}, random = Math.random, A = { x: 10, y: 150, w: 370, h: 500 }; let a = seed * 7919 + 1;
    for (const n of ['reward', 'buzz', 'burst', 'floatText', 'tone', 'confetti', 'shake', 'sfx']) { keep[n] = PG[n]; PG[n] = () => 0; }
    PG.sfx = new Proxy({}, { get: () => () => 0 });
    Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try {
      const def = PG.arcade.get('avamerge'), goal = def.goal(level).count, inst = def.create(level, {}), s = inst._s; let t = 0, wait = 0.3;
      if (wide) inst.boost('wide');
      inst.update(1 / 30, A);
      while (inst.progress < goal && !inst.over && t < 600) {
        wait -= 1 / 30;
        if (wait <= 0) { const x = aimX(inst, A, spot(s)); inst.tap(x, 0); inst.up(x, 0); wait = gap; }
        inst.update(1 / 30, A); t += 1 / 30;
      }
      return { won: inst.progress >= goal, sec: t, drops: inst.stats.drops, stars: inst.stars, slept: s.sleepAt > 0 };
    } finally { Math.random = random; Object.assign(PG, keep); }
  };
  return { spot, aimX, simulate };
})();`;
const game = async level => { const p = await open(`arcade=avamerge&level=${level}`); p.setDefaultTimeout(20000); await p.evaluate(BOT); return p; };
const rounds = (p, level, n, wide = false) => p.evaluate(([l, n, w]) => Array.from({ length: n }, (_, i) => window.bot.simulate(l, i + 1, w)), [level, n, wide]);
const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const start = async p => { await p.waitForTimeout(500); await p.touchscreen.tap(200, 200); await p.waitForFunction(() => window.__poly.AR.sub === 'play'); };
// puts treats [kind, x, golden] on the floor of the basket
const put = (p, list) => p.evaluate(list => {
  const s = window.__poly.AR.inst._s;
  s.items = list.map(([k, x, gold], i) => ({ id: 900 + i, k, x, y: gold ? 0.3 : 0.9, vx: 0, vy: 0, rot: 0, vr: 0, born: s.t, gold }));
}, list);

for (const level of [1, 2, 3, 4, 5]) test(`level ${level} is a real round: 40-90 s for a tidy player, nearly always won`, async () => {
  const r = await rounds(await game(level), level, 20), sec = mid(r.map(x => x.sec));
  assert.ok(sec >= 38 && sec <= 90, `median ${Math.round(sec)} s`); assert.ok(r.filter(x => x.won).length >= 15, 'won ' + r.filter(x => x.won).length);
});
for (const level of [6, 7, 8, 9]) test(`level ${level}: a tidy player wins most rounds and it is not much longer than before`, async () => {
  const r = await rounds(await game(level), level, 20), won = r.filter(x => x.won); // before: 45 drops, 14 of 20
  assert.ok(won.length >= 13, 'won ' + won.length); assert.ok(mid(won.map(x => x.drops)) <= 56, 'drops ' + mid(won.map(x => x.drops)));
  if (level >= 7) assert.ok(won.every(x => x.slept), 'Ava did not fall asleep');
});
for (const level of [6, 8]) test(`level ${level}: the paid wider basket helps, it never lowers the chance to win`, async () => {
  const p = await game(level), wins = async wide => (await rounds(p, level, 60, wide)).filter(x => x.won).length;
  const plain = await wins(false), wide = await wins(true);
  assert.ok(wide >= plain, `won ${wide} of 60 with the boost, ${plain} without`);
});
test('the wider basket is wider on every level, and the treats keep their size on screen', async () => {
  const p = await game(1);
  for (const level of [1, 2, 5, 8, 12]) {
    const [a, b] = await p.evaluate(level => [false, true].map(wide => {
      const A = window.PG.arena, inst = window.PG.arcade.get('avamerge').create(level, {}), s = inst._s, draw = window.PG.drawSprite, seen = [];
      if (wide) inst.boost('wide');
      inst.update(1 / 60, A); s.cur = s.next = 0; s.t = 9;
      s.items = [{ id: 1, k: 6, x: 0.4, y: 0.7, vx: 0, vy: 0, rot: 0, vr: 0, born: 0 }];
      const edge = x => { inst.move(x); window.PG.drawSprite = (c, f, x, y, w) => seen.push([f, x, w]); try { inst.draw(document.createElement('canvas').getContext('2d'), A); } finally { window.PG.drawSprite = draw; } return seen.filter(q => q[0].includes('biscuit')).pop()[1]; };
      const left = edge(A.x), right = edge(A.x + A.w);
      return { span: right - left, bone: seen.filter(q => q[0].includes('bone')).pop()[2], left: left - A.x, right: A.x + A.w - right };
    }), level);
    assert.ok(b.span > a.span * 1.05, `level ${level}: ${b.span} px against ${a.span}`);
    assert.ok(Math.abs(b.bone - a.bone) < 0.01, `level ${level}: a bone of ${b.bone} px against ${a.bone}`);
    assert.ok(b.left > 0 && b.right > 0);
  }
});
test('one lucky merge does not end level 1, every goal treat counts', async () => {
  const p = await game(1); await start(p); const need = await p.evaluate(() => window.__poly.AR.goal.count); assert.ok(need > 1);
  for (let i = 1; i <= need; i++) { await put(p, [[2, 0.4], [2, 0.5]]); await p.waitForFunction(i => window.__poly.AR.inst.progress === i, i); }
  await p.waitForFunction(() => window.__poly.AR.won); assert.ok(await p.evaluate(() => window.__poly.AR.inst.stars) >= 1); assert.deepEqual(p.errors, []);
});
for (const [name, list] of [['two beds', [[8, 0.32], [8, 0.68]]], ['a golden biscuit on the bed', [[8, 0.5], [0, 0.5, true]]]]) test(`level 7: ${name} put Ava to sleep, and the scene is seen before the result`, async () => {
  const p = await game(7); await start(p); await put(p, list);
  await p.waitForFunction(() => window.__poly.AR.inst._s.sleepAt > 0);
  const drops = await p.evaluate(() => window.__poly.AR.inst.stats.drops);
  await p.waitForTimeout(700); await p.touchscreen.tap(200, 400); // a tap does not wake her
  const a = await p.evaluate(() => ({ sub: window.__poly.AR.sub, drops: window.__poly.AR.inst.stats.drops })); assert.deepEqual(a, { sub: 'play', drops });
  await p.waitForFunction(() => window.__poly.AR.sub === 'result');
  const b = await p.evaluate(() => { const { AR } = window.__poly; return { won: AR.won, seen: AR.inst._s.t - AR.inst._s.sleepAt, stars: AR.inst.stars, st: AR.inst.stats.stars }; });
  assert.ok(b.won); assert.ok(b.seen >= 2, 'seen for ' + b.seen); assert.ok(b.stars >= 1 && b.st === b.stars); assert.deepEqual(p.errors, []);
});
test('level 7: a bed alone is not the end, and a golden biscuit comes right after it', async () => {
  const p = await game(7); await start(p); await put(p, [[7, 0.35], [7, 0.65]]);
  await p.waitForFunction(() => window.__poly.AR.inst._s.items.some(i => i.k === 8)); await p.waitForTimeout(300);
  const a = await p.evaluate(() => { const { AR } = window.__poly; return { sub: AR.sub, over: AR.inst.over, gold: !!(AR.inst._s.nextGold || AR.inst._s.curGold) }; });
  assert.deepEqual(a, { sub: 'play', over: null, gold: true });
});
test('a full basket during the nap does not turn the win into a loss', async () => {
  const p = await game(7); await start(p); await p.evaluate(() => { window.__poly.AR.inst._s.danger = 2.1; });
  await put(p, [[8, 0.5], [0, 0.5, true], [6, 0.1], [7, 0.9]]); await p.waitForFunction(() => window.__poly.AR.inst._s.sleepAt > 0);
  await p.evaluate(() => { const s = window.__poly.AR.inst._s; s.items = Array.from({ length: 14 }, (_, i) => ({ id: 950 + i, k: 4 + i % 4, x: 0.2 + 0.2 * (i % 4), y: 0.1, vx: 0, vy: 0, rot: 0, vr: 0, born: -9 })); s.danger = 2.1; });
  await p.waitForFunction(() => window.__poly.AR.sub === 'result'); assert.ok(await p.evaluate(() => window.__poly.AR.won));
});
for (const level of [1, 3, 8]) test(`level ${level} played with real touches in the page to the result card`, async () => {
  const p = await game(level); await start(p);
  for (let round = 0, end = Date.now() + 45000; Date.now() < end;) {
    const at = await p.evaluate(() => { const { AR } = window.__poly, A = window.PG.arena; if (AR.sub !== 'play') return AR.sub; const s = AR.inst._s; if (s.cool > 0) return null; return [window.bot.aimX(AR.inst, A, window.bot.spot(s)), A.y + A.h * 0.5]; });
    if (at === 'result') break;
    if (Array.isArray(at)) { await p.touchscreen.tap(...at); await p.evaluate(() => { const { AR } = window.__poly; for (let i = 0; i < 24 && AR.sub === 'play' && AR.inst._s.sleepAt < 0; i++) AR.inst.update(1 / 30, window.PG.arena); }); }
    else await p.waitForTimeout(100);
  }
  const r = await p.evaluate(() => { const { AR } = window.__poly; return { sub: AR.sub, won: AR.won, over: AR.inst.over, drops: AR.inst.stats.drops }; });
  assert.equal(r.sub, 'result', JSON.stringify(r)); assert.notEqual(r.over.cause, 'error'); assert.ok(r.drops > 5); assert.deepEqual(p.errors, []);
  if (level < 8) assert.ok(r.won, JSON.stringify(r)); // level 8 may be lost now and then
});
test('level 7: a golden biscuit already in the air is waited for; after a real loss nothing merges any more', async () => {
  const p = await game(7); const r = await p.evaluate(() => {
    const A = { x: 10, y: 150, w: 370, h: 500 }, R = k => 0.058 * Math.pow(1.235, k);
    // three big treats on top of each other reach over the line
    const col = (s, H) => [[7, H - R(7)], [6, H - 2 * R(7) - R(6)], [7, H - 3 * R(7) - 2 * R(6)]].map(([k, y], i) => ({ id: 800 + i, k, x: 0.74, y, vx: 0, vy: 0, rot: 0, vr: 0, born: -9 }));
    const make = gold => { const i = PG.arcade.get('avamerge').create(7, {}), s = i._s; i.update(1 / 60, A); const H = (150 + 500 - 34 - (150 + 500 * 0.24)) / (370 * (0.9 - 0.16)); s.items = [...col(s, H), { id: 700, k: 8, x: 0.32, y: H - R(8), vx: 0, vy: 0, rot: 0, vr: 0, born: -9 }, { id: 701, k: 0, x: 0.32, y: 0.2, vx: 0, vy: 0.3, rot: 0, vr: 0, born: gold ? s.t : -9, gold: true }]; s.danger = 2.199; return i; };
    const a = make(true); for (let n = 0; n < 60; n++) a.update(1 / 60, A);
    const b = make(true); b.over = { won: false, cause: 'overflow' }; for (let n = 0; n < 60; n++) b.update(1 / 60, A);
    return { a: [a.over, a._s.sleepAt > 0], b: b._s.sleepAt > 0 };
  });
  assert.deepEqual(r, { a: [null, true], b: false });
});
await run('merge');
