import assert from 'node:assert/strict';
import { open, test, run } from './lib.mjs';

// Plays n rounds of the walk without drawing, as fast as the page can, and sums them up. Bots:
//   idle   never touches the screen
//   casual taps when something to jump over gets near, with a wobbly hand, and misses some of it altogether
// The casual bot also knows the later levels: swipe under a branch or a gull, hold for a dog, tap fast at a squirrel.
const rounds = (page, level, bot, n, opts = {}) => page.evaluate(([level, bot, n, opts]) => {
  const PG = window.PG, def = PG.arcade.get('avawalk'), goal = def.goal(level).count, A = { x: 10, y: 200, w: 370, h: 500 }, FX = 0.27, dt = 1 / 60;
  let seed = opts.seed || 1; const real = Math.random; // the same rounds every time
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const out = { won: 0, hits: [], sec: [], obstacles: [], minWarn: 9, minApart: 9 };
  Math.random = rnd;
  try {
    for (let k = 0; k < n; k++) {
      const inst = def.create(level, { level, fill: 0 }), s = inst._s, plan = new Map(), seen = new Map();
      (opts.boosts || []).forEach(b => inst.boost(b));
      inst.start(); inst.tap(200, 400); inst.up(200, 400); // the tap that closes the intro card
      let t = 0, upAt = -1, nextTap = 0, holding = false, lastAt = -9;
      while (!inst.over && inst.progress < goal && t < 200) {
        const sp = s.speed * (t < s.slowUntil ? 0.55 : 1) * (s.t < s.zoomUntil ? 1.6 : 1);
        for (const o of s.objs) if (o.type === 'bush' && !seen.has(o)) { seen.set(o, t); if (level === 1) out.minApart = Math.min(out.minApart, t - lastAt); lastAt = t; }
        for (const [o, at] of seen) if (!o.warned && o.x < FX + 0.1) { o.warned = true; out.minWarn = Math.min(out.minWarn, t - at); }
        if (bot === 'casual') {
          if (upAt >= 0 && t >= upAt) { inst.up(200, 400); upAt = -1; }
          if (s.chase && !s.chase.done) { if (t >= nextTap) { inst.tap(200, 400); upAt = t + 0.05; nextTap = t + 0.12 + rnd() * 0.08; } }
          else {
            const dog = s.objs.find(o => o.type === 'dog' && !o.passed && o.x - FX < 0.6 && o.x > FX - 0.3);
            if (dog && !holding) { inst.tap(200, 400); holding = true; }
            if (!dog && holding) { inst.up(200, 400); holding = false; }
            if (!holding) for (const o of s.objs) {
              if (!['puddle', 'bush', 'cat', 'branch', 'gull', 'zoom'].includes(o.type) || o.x < FX) continue;
              const low = o.type === 'branch' || o.type === 'gull';
              // when to act, in seconds before the thing reaches her; now and then not at all
              if (!plan.has(o)) plan.set(o, rnd() < (opts.miss || 0) ? -1 : (low ? 0.3 : opts.lead || 0.32) + (rnd() - 0.5) * 2 * (opts.wobble || 0));
              const eta = (o.x - (low ? o.w * 0.3 : 0) - FX) / (sp + (o.type === 'gull' ? 0.16 : 0));
              if (plan.get(o) > 0 && eta < plan.get(o)) {
                plan.set(o, -1); inst.tap(200, 400);
                if (low) { inst.move(200, 440); inst.up(200, 440); } else upAt = t + 0.05;
              }
            }
          }
        }
        inst.update(dt, A); t += dt;
      }
      if (!inst.over && inst.progress >= goal) { out.won++; inst.win(); }
      out.hits.push(inst.stats.hits); out.sec.push(t); out.obstacles.push(seen.size);
    }
  } finally { Math.random = real; }
  const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10;
  return { won: out.won, of: n, hits: avg(out.hits), sec: avg(out.sec), obstacles: [Math.min(...out.obstacles), Math.max(...out.obstacles)], minWarn: out.minWarn, minApart: out.minApart };
}, [level, bot, n, opts]);
const show = (what, r) => console.log(`     ${what}: won ${r.won}/${r.of}, hits ${r.hits}, ${r.sec} s, bushes ${r.obstacles.join('-')}`);

test('level 1: doing nothing loses, with an extra heart too', async () => {
  const p = await open();
  const a = await rounds(p, 1, 'idle', 150); show('idle L1', a);
  const b = await rounds(p, 1, 'idle', 150, { boosts: ['heart'] }); show('idle L1 +heart', b);
  const c = await rounds(p, 1, 'idle', 150, { boosts: ['zoom'] }); show('idle L1 +zoom', c);
  assert.equal(a.won, 0); assert.equal(b.won, 0); assert.equal(c.won, 0); assert.deepEqual(p.errors, []);
  await p.close(); // open pages keep drawing and slow down the rounds played on the screen
});
test('level 1: a casual player nearly always wins, even one who misses every fifth jump', async () => {
  const p = await open();
  const a = await rounds(p, 1, 'casual', 200, { lead: 0.4, wobble: 0.2, miss: 0.05 }); show('casual L1', a);
  const b = await rounds(p, 1, 'casual', 200, { lead: 0.4, wobble: 0.2, miss: 0.2 }); show('clumsy L1', b); await p.close();
  assert.ok(a.won >= 196, `casual ${a.won}/200`); assert.ok(b.won >= 180, `clumsy ${b.won}/200`);
});
test('level 1: only a few jumps are asked, each seen well ahead and never two in a hurry', async () => {
  const p = await open(), r = await rounds(p, 1, 'casual', 200, { lead: 0.4, wobble: 0.2, miss: 0.05 }); await p.close();
  assert.ok(r.obstacles[0] >= 4 && r.obstacles[1] <= 7, `bushes ${r.obstacles}`);
  assert.ok(r.minWarn >= 1.1, `warning ${r.minWarn}`); assert.ok(r.minApart >= 1.8, `apart ${r.minApart}`);
});
test('levels 2, 3 and 8: a sensible bot wins as often as before level 1 changed (290, 281 and 286 of 300)', async () => {
  const p = await open(), o = { wobble: 0.1, miss: 0.04 };
  for (const [L, was] of [[2, 290], [3, 281], [8, 286]]) {
    const r = await rounds(p, L, 'casual', 300, o); show('sensible L' + L, r);
    assert.ok(Math.abs(r.won - was) <= 12, `level ${L}: ${r.won}/300, was ${was}`);
  }
  await p.close();
});
// a real round on the real screen: the bot presses the canvas like a finger; returns what the host made of it
const playThrough = async (level, shot) => {
  const p = await open('arcade=avawalk&level=' + level);
  await p.waitForFunction(() => window.__poly.AR.sub === 'intro'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const { AR } = window.__poly, FX = 0.27, plan = new Set(), cv = window.PG.ctx.canvas;
    const send = (type, dy = 0) => { const A = window.PG.arena; cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true, clientX: A.x + A.w / 2, clientY: A.y + A.h * 0.8 + dy })); };
    const press = () => { send('pointerdown'); setTimeout(() => send('pointerup'), 50); };
    let holding = false, next = 0;
    const step = () => {
      if (AR.sub === 'result' || !AR.inst) return;
      requestAnimationFrame(step);
      const s = AR.inst._s; // the game pauses itself when another page of the checks takes the focus
      if (AR.sub === 'intro' || AR.sub === 'paused') { if (performance.now() > next) { next = performance.now() + 400; press(); } return; }
      if (AR.sub !== 'play') return;
      if (s.chase && !s.chase.done) { if (performance.now() > next) { next = performance.now() + 140; press(); } return; }
      const dog = s.objs.some(o => o.type === 'dog' && !o.passed && o.x - FX < 0.6 && o.x > FX - 0.3);
      if (dog !== holding) { holding = dog; send(dog ? 'pointerdown' : 'pointerup'); }
      if (holding) return;
      for (const o of s.objs) {
        if (plan.has(o) || o.x < FX || !['puddle', 'bush', 'cat', 'branch', 'gull', 'zoom'].includes(o.type)) continue;
        const low = o.type === 'branch' || o.type === 'gull';
        if ((o.x - (low ? o.w * 0.3 : 0) - FX) / s.speed > 0.36) continue;
        plan.add(o);
        if (low) { send('pointerdown'); send('pointermove', 40); send('pointerup', 40); } else press();
      }
    };
    step();
  });
  if (shot) { // SHOTS=<folder> keeps pictures of the first bush and of its jump
    await p.waitForFunction(() => window.__poly.AR.inst._s.objs.some(o => o.type === 'bush' && o.x < 0.55), null, { timeout: 15000 }); await p.screenshot({ path: shot + '-bush.png' });
    await p.waitForFunction(() => window.__poly.AR.inst._s.y > 0.2); await p.screenshot({ path: shot + '-jump.png' });
  }
  await p.waitForFunction(() => window.__poly.AR.sub === 'result', null, { timeout: 50000 });
  if (shot) { await p.waitForTimeout(600); await p.screenshot({ path: shot + '-end.png' }); }
  const r = await p.evaluate(() => { const { AR } = window.__poly; return { won: AR.won, progress: AR.inst.progress, stats: AR.inst.stats }; });
  console.log(`     played L${level}: ${JSON.stringify(r)}`);
  assert.deepEqual(p.errors, []); await p.close(); return r;
};
for (const L of [1, 3, 8]) test(`level ${L}: played through on the screen without errors`, async () => {
  const r = await playThrough(L, process.env.SHOTS && L === 1 ? process.env.SHOTS + '/walk' : '');
  if (L === 1) assert.equal(r.won, true);
});
await run('walk');
