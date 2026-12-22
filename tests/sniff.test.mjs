import assert from 'node:assert/strict';
import { open, test, run } from './lib.mjs';

// A round of "Ава шукає кісточку" of our own, stepped by hand: no waiting, and the hidden things are where the check puts them.
const COLS = 6, at = (c, r) => r * COLS + c;
const yard = async (level = 1) => {
  const p = await open(`arcade=avasniff&level=${level}`);
  await p.waitForFunction(() => window.__poly.AR.inst && window.__poly.AR.inst._s);
  await p.evaluate(level => {
    const PG = window.PG, inst = window.__poly.AR.def.create(level), s = inst._s;
    Object.assign(s, { bones: [41], sock: -1, cat: -1 }); s.blocked.clear();
    const y = window.Y = {
      inst, s,
      xy: i => { const A = PG.arena, c = i % 6, r = Math.floor(i / 6); return [A.x + A.w * (0.08 + (c + 0.5) * 0.84 / 6), A.y + A.h * (0.27 + (r + 0.5) * 0.66 / 7)]; },
      tap: i => inst.tap(...y.xy(i)),
      step: sec => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) inst.update(1 / 60, PG.arena); },
      // steps until the condition holds and says how long it took
      until: (f, max = 6) => { let t = 0; while (!f() && t < max) { inst.update(1 / 60, PG.arena); t += 1 / 60; } return t; },
      there: i => { const [x, py] = y.xy(i), A = PG.arena; return Math.abs(A.x + s.ax * A.w - x) < 1 && Math.abs(A.y + (s.ay - 0.02) * A.h - py) < 1; },
      get: () => ({ sniffs: s.sniffs, counted: inst.stats.sniffs, seen: s.tiles.flatMap((t, i) => t.state === 'sniffed' ? [i] : []), dug: s.tiles.filter(t => t.state === 'dug').length, progress: inst.progress, over: inst.over })
    };
  }, level);
  return p;
};

test('the number is there the moment Ava reaches the patch', async () => {
  const p = await yard(), i = at(2, 3);
  const late = await p.evaluate(i => { Y.tap(i); Y.until(() => Y.there(i)); return Y.until(() => Y.s.tiles[i].state === 'sniffed'); }, i);
  assert.ok(late < 0.05, `the number came ${late.toFixed(2)} s after her`);
});
test('a tap while she runs is remembered: both patches are sniffed, each counted once', async () => {
  const p = await yard(), a = at(1, 1), b = at(3, 2);
  const g = await p.evaluate(([a, b]) => { Y.tap(a); Y.step(0.2); Y.tap(b); Y.step(4); return Y.get(); }, [a, b]);
  assert.deepEqual(g, { sniffs: 5, counted: 2, seen: [a, b], dug: 0, progress: 0, over: null });
});
test('of several taps while she runs the latest one counts', async () => {
  const p = await yard(), a = at(1, 1), b = at(3, 2), c = at(0, 4);
  const g = await p.evaluate(([a, b, c]) => { Y.tap(a); Y.step(0.1); Y.tap(b); Y.step(0.1); Y.tap(c); Y.step(5); return Y.get(); }, [a, b, c]);
  assert.deepEqual([g.seen, g.sniffs, g.counted], [[a, c], 5, 2]);
});
test('tapping the patch she is running to again changes nothing and forgets the queued one', async () => {
  const p = await yard(), a = at(1, 1), b = at(3, 2);
  const g = await p.evaluate(([a, b]) => { Y.tap(a); Y.step(0.1); Y.tap(b); Y.tap(a); Y.tap(a); Y.step(4); return Y.get(); }, [a, b]);
  assert.deepEqual([g.seen, g.sniffs, g.counted], [[a], 6, 1]);
});
test('a tap while she sniffs sends her on at once', async () => {
  const p = await yard(), a = at(2, 3), b = at(3, 2);
  const wait = await p.evaluate(([a, b]) => { Y.tap(a); Y.until(() => Y.there(a)); Y.step(0.05); Y.tap(b); return Y.until(() => !Y.there(a)); }, [a, b]);
  assert.ok(wait < 0.05, `she stood for ${wait.toFixed(2)} s`);
  const g = await p.evaluate(() => { Y.step(3); return Y.get(); });
  assert.deepEqual([g.seen, g.sniffs, g.counted], [[b, a].sort((x, y) => x - y), 5, 2]);
});
test('a bone is dug up quickly, counted once, and a tap during the digging is kept', async () => {
  const p = await yard(), a = at(2, 3), b = at(3, 1);
  const g = await p.evaluate(([a, b]) => {
    Y.s.bones = [a]; Y.tap(a); Y.until(() => Y.there(a)); Y.step(0.1); Y.tap(b);
    const dig = Y.until(() => Y.inst.progress === 1); Y.s.bones = [41]; Y.s.cat = Y.s.sock = -1;
    const go = Y.until(() => !Y.there(a)); Y.step(3); return { dig, go, ...Y.get() };
  }, [a, b]);
  assert.ok(g.dig < 0.7 && g.go < 0.7, `dug in ${g.dig.toFixed(2)} s, left after ${g.go.toFixed(2)} s`);
  assert.deepEqual([g.progress, g.seen, g.sniffs, g.counted], [1, [b], 6, 2]);
});
test('a tap right after the bone is out is taken at once', async () => {
  const p = await yard(), a = at(2, 3), b = at(3, 1);
  const wait = await p.evaluate(([a, b]) => { Y.s.bones = [a]; Y.tap(a); Y.until(() => Y.inst.progress === 1); Y.s.bones = [41]; Y.step(0.05); Y.tap(b); return Y.until(() => !Y.there(a)); }, [a, b]);
  assert.ok(wait < 0.05, `she stood for ${wait.toFixed(2)} s`);
});
test('a patch queued before the bone turned up does not cost a sniff of the next hunt', async () => {
  const p = await yard(), a = at(2, 3), b = at(3, 1);
  const g = await p.evaluate(([a, b]) => { Y.s.bones = [a]; Y.tap(a); Y.step(0.1); Y.tap(b); Y.step(5); return Y.get(); }, [a, b]);
  assert.deepEqual([g.progress, g.seen, g.sniffs, g.counted], [1, [], 7, 1]);
});
test('the last sniff ends the round once, whatever is queued', async () => {
  const p = await yard(), a = at(1, 1), b = at(3, 2);
  const g = await p.evaluate(([a, b]) => { Y.s.sniffs = 1; Y.tap(a); Y.step(0.1); Y.tap(b); Y.until(() => Y.s.sniffs === 0); Y.tap(b); Y.step(3); return Y.get(); }, [a, b]);
  assert.deepEqual([g.sniffs, g.counted, g.seen, g.over], [0, 1, [a], { won: false, cause: 'sniffs' }]);
});
test('the buzz of a queued tap does not give the distance away', async () => {
  const p = await yard(), a = at(0, 0);
  const got = await p.evaluate(a => {
    const real = PG.buzz, out = []; Y.tap(a); Y.step(0.1);
    for (const i of [41, 40, 39, 20]) { PG.buzz = x => out.push(JSON.stringify(x)); Y.tap(i); PG.buzz = real; }
    return out;
  }, a);
  assert.equal(got.length, 4); assert.equal(new Set(got).size, 1);
});
test('the cat never moves onto the patch she is asked to go to next', async () => {
  const p = await yard(4), a = at(1, 1), b = at(3, 2);
  const g = await p.evaluate(([a, b]) => {
    Y.s.tiles.forEach((t, i) => { if (i !== a && i !== b) t.state = 'dug'; }); Y.s.catMoves = 1; Y.s.sniffs = 5;
    Y.tap(a); Y.step(0.1); Y.tap(b); Y.step(4); return { cats: Y.inst.stats.cats, ...Y.get() };
  }, [a, b]);
  assert.deepEqual([g.cats, g.seen, g.sniffs], [0, [a, b], 3]);
});

// A simple bot plays through the real page with real taps. It sees only what the player sees: numbers, bushes and the cat.
for (const level of [1, 3, 8]) test(`a bot plays level ${level} to the end`, async () => {
  const p = await open(`arcade=avasniff&level=${level}`);
  await p.waitForFunction(() => window.__poly.AR.inst && window.__poly.AR.inst._s);
  const box = await p.evaluate(() => ({ ...PG.arena })), xy = i => [box.x + box.w * (0.08 + (i % 6 + 0.5) * 0.14), box.y + box.h * (0.27 + (Math.floor(i / 6) + 0.5) * 0.66 / 7)];
  await p.touchscreen.tap(...xy(20)); await p.waitForTimeout(100);
  let taps = 0, shot = false, end = null;
  for (const t0 = Date.now(); Date.now() - t0 < 40000 && !end;) {
    const v = await p.evaluate(() => {
      const { AR } = window.__poly, s = AR.inst._s;
      if (AR.sub !== 'play') return { end: { sub: AR.sub, won: AR.won, over: AR.inst.over, progress: AR.inst.progress, stats: AR.inst.stats, sniffs: s.sniffs } };
      const dist = (a, b) => Math.abs(a % 6 - b % 6) + Math.abs(Math.floor(a / 6) - Math.floor(b / 6)), seen = s.tiles.flatMap((t, i) => t.state === 'sniffed' ? [[i, t.d]] : []);
      let best = -1, top = -1;
      s.tiles.forEach((t, i) => {
        if (t.state !== 'grass' || s.blocked.has(i) || i === s.cat || i === s.target && s.phase === 'run' || seen.some(([j, d]) => dist(i, j) < d)) return;
        const w = seen.length ? seen.filter(([j, d]) => dist(i, j) === d).length + Math.random() * 0.5 : 9 - dist(i, 20) + Math.random();
        if (w > top) { top = w; best = i; }
      });
      return { phase: s.phase, best, seen: seen.length };
    });
    if (v.end) { end = v.end; break; }
    if (v.phase !== 'run' && v.phase !== 'dig' && v.best >= 0) { await p.touchscreen.tap(...xy(v.best)); taps++; }
    // for looking at: SHOTS=<folder> keeps a picture of a queued tap
    if (process.env.SHOTS && !shot && v.seen >= 2) { shot = true; const o = await p.evaluate(() => { const s = window.__poly.AR.inst._s; return s.tiles.findIndex((t, i) => t.state === 'grass' && !s.blocked.has(i) && i !== s.cat && i !== s.target); }); await p.touchscreen.tap(...xy(o)); await p.waitForTimeout(60); await p.screenshot({ path: `${process.env.SHOTS}/sniff-${level}.png` }); }
    await p.waitForTimeout(60);
  }
  assert.ok(end, 'the round did not end in 40 s'); assert.deepEqual(p.errors, []); assert.ok(end.stats.sniffs >= end.progress && end.sniffs >= 0);
  console.log(`     level ${level}: ${end.won ? 'won' : 'lost'}, bones ${end.progress}, sniffs ${end.stats.sniffs}, taps ${taps}`);
});
await run('sniff');
