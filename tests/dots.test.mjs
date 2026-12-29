import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { open, test, run } from './lib.mjs';

// Rounds of our own, stepped by hand on fields we lay out: one letter per ball (0..4), '#' a flower bed, 'b' a bone, 'M' Mira's left half.
const plain = ['010101', '232323', '010101', '232323', '010101', '232323', '010101']; // no two alike side by side, two colours apart
const round = async (id, level = 1, rows = plain, storage = {}, opt) => {
  const p = await open(`arcade=${id}&level=${level}`, storage, opt);
  await p.waitForFunction(() => window.__poly.AR.inst && window.__poly.AR.inst._s);
  await p.evaluate(([id, level, rows]) => {
    const PG = window.PG, inst = window.__poly.AR.def.create(level), s = inst._s, F = s.F;
    window.D = {
      inst, s, F, lay(rows) { F.miras = []; rows.join('').split('').forEach((ch, i) => { const y = Math.floor(i / 6); if (ch === '#') F.g[i] = null; else if (ch === 'b') F.g[i] = { bone: true, y, v: 0 }; else if (ch === 'M') { const m = { cells: [i, i + 1], left: 2, of: 2 }; F.miras.push(m); F.g[i] = F.g[i + 1] = { mira: m }; } else if (ch !== 'm') F.g[i] = { c: +ch, y, v: 0 }; }); },
      xy: i => s.centre(i, s.geo(PG.arena)),
      draw(cells, via = 1) { D.press(cells, via); const [x, y] = D.xy(cells.at(-1)); inst.up(x, y); },
      press(cells, via = 1) { inst.tap(...D.xy(cells[0])); for (let k = 1; k < cells.length; k++) if (k % via === 0 || k === cells.length - 1) inst.move(...D.xy(cells[k])); },
      step(sec) { for (let t = 0; t < sec; t += 1 / 60) inst.update(1 / 60, PG.arena); },
      colours: () => F.g.map(q => q === null ? '#' : q.mira ? 'M' : q.bone ? 'b' : String(q.c)).join('')
    };
    if (rows) D.lay(rows);
  }, [id, level, rows]);
  return p;
};
const put = (rows, r, s) => rows.map((q, i) => i === r ? s : q);

test('a line takes exactly its balls, those above fall and the field is full again', async () => {
  const p = await round('dots', 1, put(put(plain, 3, '223323'), 6, '111010'));
  const g = await p.evaluate(() => { D.draw([36, 37, 38]); return { c: D.colours(), n: D.inst.progress }; });
  assert.equal(g.n, 3); assert.equal(g.c.length, 42); assert.equal(g.c.slice(36), '232010'); assert.equal(g.c.slice(30, 33), '010'); assert.equal(g.c.slice(33, 36), '323');
});
test('a square takes every ball of its colour, and none of that colour drops in at once', async () => {
  const p = await round('dots', 1, put(put(plain, 5, '003232'), 6, '001010'));
  const g = await p.evaluate(() => { const all = D.F.sameColour(0).length; D.draw([30, 31, 37, 36, 30]); return { all, n: D.inst.progress, left: D.F.sameColour(0).length, loops: D.inst._st.loops }; });
  assert.deepEqual([g.n, g.left, g.loops], [g.all, 0, 1]); assert.ok(g.all > 4);
});
test('a quick finger does not skip balls, a step back takes the last one off, other colours are not taken', async () => {
  const p = await round('dots', 1, put(plain, 6, '111121'));
  const g = await p.evaluate(() => {
    D.press([36, 37, 38, 39], 3); const fast = D.s.ch.cells.slice();
    D.inst.move(...D.xy(38)); const back = D.s.ch.cells.slice(); D.inst.move(...D.xy(39)); D.inst.move(...D.xy(40)); const other = D.s.ch.cells.slice(); return { fast, back, other };
  });
  assert.deepEqual(g, { fast: [36, 37, 38, 39], back: [36, 37, 38], other: [36, 37, 38, 39] });
});
test('one ball alone, a cancelled touch and a pause take nothing', async () => {
  const p = await round('dots', 1, put(put(plain, 3, '223323'), 6, '111010'));
  const g = await p.evaluate(() => {
    const was = D.colours(); D.draw([36]); D.press([36, 37]); D.inst.up(...D.xy(37), true); const a = D.colours() === was;
    D.press([36, 37]); D.inst.idle(1 / 60, PG.arena); D.inst.up(...D.xy(37)); return [a, D.colours() === was, D.inst.progress];
  });
  assert.deepEqual(g, [true, true, 0]);
});
test('a field without a single pair is mixed until there is one, and nothing is lost by it', async () => {
  const p = await round('dots', 1, null);
  const g = await p.evaluate(rows => { let bad = 0; for (let k = 0; k < 40; k++) { D.lay(rows); if (D.F.pairs()) bad++; D.F.mix(); if (!D.F.pairs() || D.F.g.some(q => q == null)) bad++; } return bad; }, plain);
  assert.equal(g, 0);
});
test('«Кульки» never ends, and the field, the count and the longest line come back after a restart of the phone', async () => {
  const p = await open(); await p.click('#btnLibrary'); await p.click('.tile:has(b:text-is("Кульки"))'); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => __poly.AR.sub), 'intro');
  const b = await p.evaluate(() => __poly.L.arena); await p.touchscreen.tap(b.x + b.w / 2, b.y + b.h - 40); await p.waitForFunction(() => __poly.AR.sub === 'play');
  const was = await p.evaluate(() => { const s = __poly.AR.inst._s; for (let k = 0; k < 60; k++) s.play(s.F.hint()); return { ...JSON.parse(localStorage.getItem('polygame.dots')) }; });
  await p.waitForTimeout(400); assert.equal(await p.evaluate(() => __poly.AR.sub), 'play'); assert.ok(was.total > 120 && was.line > 1);
  await p.reload(); await p.waitForFunction(() => window.PG && window.PG.now > 0); await p.waitForTimeout(400);
  await p.click('#btnLibrary'); assert.match(await p.textContent('.tile:has(b:text-is("Кульки"))'), new RegExp(`Зібрано ${was.total}`));
  await p.click('.tile:has(b:text-is("Кульки"))'); await p.waitForTimeout(300);
  const now = await p.evaluate(() => ({ sub: __poly.AR.sub, g: __poly.AR.inst._s.F.g.map(q => q.c).join(''), total: __poly.AR.inst._st.total, line: __poly.AR.inst._st.line }));
  assert.deepEqual(now, { sub: 'play', g: was.g, total: was.total, line: was.line }); assert.deepEqual(p.errors, []);
});
test('«Нове поле» in the pause deals new balls and keeps the count', async () => {
  const g = '0011223300112233001122330011223300112233' + '00', p = await open('', { 'polygame.dots': { v: 1, g, total: 250, line: 9, loops: 3 } });
  await p.click('#btnLibrary'); await p.click('.tile:has(b:text-is("Кульки"))'); await p.waitForTimeout(500);
  const h = await p.evaluate(() => __poly.L.home); await p.touchscreen.tap(h.x + h.w / 2, h.y + h.h / 2); await p.waitForTimeout(300);
  assert.equal(await p.textContent('#restart'), 'Нове поле'); await p.click('#restart'); await p.waitForTimeout(300);
  const n = await p.evaluate(() => ({ g: __poly.AR.inst._s.F.g.map(q => q.c).join(''), t: __poly.AR.inst._st.total, l: __poly.AR.inst._st.line }));
  assert.notEqual(n.g, g); assert.deepEqual([n.t, n.l], [250, 9]);
});
test('a broken save does not break the game', async () => {
  for (const bad of ['"x"', '{"g":"99","total":"abc"}', '{"g":7,"total":-5,"line":null}', '[]']) {
    const p = await round('dots', 1, null, { 'polygame.dots': bad });
    assert.deepEqual(await p.evaluate(() => [D.F.g.every(q => q.c >= 0 && q.c < 4), D.inst._st.total, D.inst._st.line]), [true, 0, 0]); assert.deepEqual(p.errors, []);
  }
});
test('every hundred balls bring a bone', async () => {
  const p = await round('dots', 1, put(plain, 6, '111010'), { 'polygame.dots': { total: 98, line: 4, loops: 0 }, 'polygame.bones': 5 });
  assert.equal(await p.evaluate(() => { D.draw([36, 37, 38]); return PG.wallet.get(); }), 6);
});
test('Mira wakes after pushes from beside her, holds the balls above her till then, and counts for the goal', async () => {
  const p = await round('avadots', 3, ['010101', '232323', '010101', '23Mm23', '110011', '232323', '010101']);
  const g = await p.evaluate(() => {
    const over = D.F.g[14], a = D.inst.progress; D.s.play([26, 27]); const one = { left: D.F.miras[0].left, held: D.F.g[14] === over };
    D.F.g[26].c = D.F.g[27].c = 0; D.s.play([26, 27]); return { a, one, miras: D.F.miras.length, full: D.F.g.every(q => q && !q.mira), told: D.inst.progress };
  });
  assert.deepEqual(g, { a: 0, one: { left: 1, held: true }, miras: 0, full: true, told: 1 });
});
test('a bone goes to Ava from the bottom row, but not while a finger is on the field', async () => {
  const p = await round('avadots', 4, put(put(plain, 5, '2b2323'), 6, '011101'));
  const g = await p.evaluate(() => { D.draw([37, 38, 39]); D.press([36]); D.step(0.6); const held = D.F.bones().length; D.inst.up(...D.xy(36)); D.step(0.6); return { held, after: D.F.bones().length, n: D.inst.progress }; });
  assert.deepEqual(g, { held: 1, after: 0, n: 1 });
});
test('the round is lost only when the moves are out and everything has settled', async () => {
  const p = await round('avadots', 1, null);
  const g = await p.evaluate(() => {
    const pairs = () => { for (let i = 0; i < 42; i++) if (i % 6 < 5 && D.F.g[i].c === 1 && D.F.g[i + 1].c === 1) return [i, i + 1]; D.F.g[0].c = D.F.g[1].c = 1; return [0, 1]; }; // the colour nobody asked for
    for (let k = 0; k < 14; k++) D.s.play(pairs()); const at = D.inst.over, left = D.inst.stats.left; D.step(0.1); const soon = D.inst.over; D.step(2); return { at, left, soon, end: D.inst.over };
  });
  assert.deepEqual(g, { at: null, left: 0, soon: null, end: { won: false, cause: 'moves' } });
});
test('the goal met by the very last move is a win, also when the last bone still has to fall', async () => {
  for (const level of [1, 4]) {
    const p = await open(`arcade=avadots&level=${level}`); await p.waitForFunction(() => __poly.AR.inst && __poly.AR.inst._s);
    const b = await p.evaluate(() => __poly.L.arena); await p.touchscreen.tap(b.x + b.w / 2, b.y + b.h - 30); await p.waitForFunction(() => __poly.AR.sub === 'play');
    await p.evaluate(level => {
      const inst = __poly.AR.inst, s = inst._s, F = s.F, line = (c, d) => { F.g.forEach((q, i) => { if (q && q.c != null) q.c = d; }); [0, 1, 7, 6].forEach(i => { if (F.g[i].c != null) F.g[i].c = c; }); s.play([0, 6]); }; // bones of level 4 start at 7 and 10
      const all = c => { F.g.forEach((q, i) => { if (q.c != null) q.c = c; }); s.play([12, 13, 19, 18, 12]); };
      while (inst.stats.left > (level === 4 ? 3 : 2)) line(1, 3 % s.F.colors);
      all(0); if (level === 4) { F.g.forEach((q, i) => { if (q.c != null) q.c = 2; }); } all(2);
      if (level === 4) { [31, 34].forEach(i => { F.g[i] = { bone: true, y: 5, v: 0 }; }); for (let k = 0; k < 42; k++) if (k > 35 || F.g[k].bone && k !== 31 && k !== 34) F.g[k] = { c: k > 35 ? 1 : 3, y: Math.floor(k / 6), v: 0 }; s.play([36, 37, 38, 39, 40, 41]); }
    }, level);
    await p.waitForFunction(() => __poly.AR.sub === 'result'); assert.deepEqual(await p.evaluate(() => [__poly.AR.won, __poly.AR.inst.stats.left]), [true, 0], `level ${level}`); assert.deepEqual(p.errors, []);
  }
});
test('winning a level opens the next one, with stars for the moves left', async () => {
  const p = await open(); await p.click('#btnLibrary'); await p.click('.tile:has-text("Кульки Ави")'); await p.waitForTimeout(600);
  const b = await p.evaluate(() => __poly.L.arena); await p.touchscreen.tap(b.x + b.w / 2, b.y + b.h - 30); await p.waitForFunction(() => __poly.AR.sub === 'play');
  await p.evaluate(() => { const s = __poly.AR.inst._s, F = s.F; for (const c of [0, 2]) { F.g.forEach((q, i) => { q.c = i % 6 < 3 ? c : 1; }); s.play([0, 1, 7, 6, 0]); } });
  await p.waitForFunction(() => __poly.AR.sub === 'result'); assert.deepEqual(await p.evaluate(() => [__poly.AR.won, __poly.AR.inst.stars, PG.arcade.level('avadots')]), [true, 3, 2]); assert.deepEqual(p.errors, []);
});
test('every level is laid out soundly: bones have a way down, Mira and the bones stand apart, colours exist', async () => {
  const p = await open();
  assert.deepEqual(await p.evaluate(() => {
    const bad = [], { spec, field, N, near } = PG.dots;
    for (let lv = 1; lv <= 80; lv++) {
      const L = spec(lv), beds = L.beds || [], miras = (L.miras || []).flatMap(i => [i, i + 1]), bones = L.bones || [], all = beds.concat(miras, bones), def = PG.arcade.get('avadots');
      if (new Set(all).size !== all.length || (L.miras || []).some(i => i % 6 === 5)) bad.push(lv + ' overlap');
      if (bones.some(b => beds.some(q => q > b && q % 6 === b % 6))) bad.push(lv + ' bone stuck');
      if (L.need.some((n, c) => n && c >= L.colors) || !L.need.some(Boolean)) bad.push(lv + ' colour');
      if ((L.miras || []).some(i => ![i, i + 1].some(q => near(q).some(j => !all.includes(j))))) bad.push(lv + ' mira');
      if (!(def.goal(lv).count > 0) || def.twist(lv).length > 36 || !def.brief(lv)) bad.push(lv + ' text');
      for (let k = 0; k < 5; k++) if (!field(L).pairs()) bad.push(lv + ' no move');
    }
    return bad;
  }), []);
});
test('a player who is not perfect wins every level often enough', async () => {
  const p = await open();
  const low = await p.evaluate(() => {
    const { spec, field, N, COLS, near } = PG.dots, any = n => Math.floor(Math.random() * n), low = [];
    // weighs every move by the goal; every fifth move is a careless one
    const play = L => {
      const F = field(L), got = L.need.map(() => 0), nb = (L.bones || []).length, nm = (L.miras || []).length; let bones = 0, woke = 0;
      const done = () => got.every((g, c) => g >= L.need[c]) && bones >= nb && woke >= nm;
      for (let m = 1; m <= L.moves; m++) {
        const opts = [], seen = new Set();
        for (let i = 0; i < N; i++) {
          if (!F.isBall(i) || seen.has(i)) continue; const c = F.g[i].c, comp = [i]; seen.add(i); let e = 0;
          for (let k = 0; k < comp.length; k++) for (const j of near(comp[k])) if (F.isBall(j) && F.g[j].c === c) { e++; if (!seen.has(j)) { seen.add(j); comp.push(j); } }
          if (comp.length < 2) continue; if (e / 2 >= comp.length) opts.push({ cells: F.sameColour(c), c, loop: true });
          for (let q = 0; q < 4; q++) { const w = [comp[any(comp.length)]]; for (;;) { const nx = near(w.at(-1)).filter(j => comp.includes(j) && !w.includes(j)); if (!nx.length) break; w.push(nx[any(nx.length)]); } if (w.length > 1) opts.push({ cells: w, c }); }
        }
        const worth = o => { let v = Math.min(o.cells.length, Math.max(0, (L.need[o.c] || 0) - (got[o.c] || 0))) + 0.1 * o.cells.length; const set = new Set(o.cells); for (const b of F.bones()) for (let j = b + COLS; j < N; j += COLS) if (set.has(j)) v += 3; for (const x of F.miras) if (x.cells.some(q => near(q).some(j => set.has(j)))) v += 3; return v; };
        opts.forEach(o => { o.v = worth(o); }); opts.sort((a, b) => b.v - a.v); const o = Math.random() < 0.2 ? opts[any(opts.length)] : opts[0];
        woke += F.pop(o.cells).woke.length; if (L.need[o.c] != null) got[o.c] += o.cells.length; F.collapse(o.loop ? o.c : -1);
        for (;;) { const d = F.bones().filter(F.boneDown); if (!d.length) break; d.forEach(i => { F.g[i] = undefined; }); bones += d.length; F.collapse(-1); }
        if (done()) return true;
      }
      return false;
    };
    for (let lv = 1; lv <= 34; lv++) { const L = spec(lv); let won = 0; for (let k = 0; k < 50; k++) won += play(L); if (won < 20) low.push(`${lv}: ${won} of 50`); }
    return low;
  });
  assert.deepEqual(low, []);
});
test('a second finger does not touch the line: it grows under the first one and is played when that one lifts', async () => {
  for (const id of ['dots', 'avadots']) {
    const p = await open(`arcade=${id}`), c = await p.context().newCDPSession(p); await p.waitForFunction(() => __poly.AR.inst && __poly.AR.inst._s);
    const b = await p.evaluate(() => __poly.L.arena); await p.touchscreen.tap(b.x + b.w / 2, b.y + b.h - 30); await p.waitForFunction(() => __poly.AR.sub === 'play'); await p.waitForTimeout(200);
    const at = await p.evaluate(() => { const s = __poly.AR.inst._s; s.F.g.forEach((q, i) => { q.c = i > 35 ? 0 : i % 2 ? 1 : 2; }); return [36, 37, 38, 39, 5].map(i => { const [x, y] = s.centre(i, s.geo(PG.arena)); return { x, y }; }); });
    const send = async (type, ...pts) => { await c.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await p.waitForTimeout(60); }, one = k => ({ ...at[k], id: 1 }), two = { ...at[4], id: 2 }, out = { x: b.x + b.w / 2, y: b.y + b.h - 4, id: 2 };
    const line = () => p.evaluate(() => { const s = __poly.AR.inst._s; return s.ch ? s.ch.cells : null; });
    const grown = n => p.waitForFunction(n => { const c = __poly.AR.inst._s.ch; return (c ? c.cells.length : 0) === n; }, n); // a move reaches the page with one of the next frames
    await send('touchStart', one(0)); await send('touchMove', one(1)); await grown(2); assert.deepEqual(await line(), [36, 37]);
    for (const q of [two, out]) { await send('touchStart', one(1), q); assert.deepEqual(await line(), [36, 37], id); await send('touchEnd', q); assert.deepEqual(await line(), [36, 37], id); }
    await send('touchMove', one(2)); await grown(3); await send('touchMove', one(3)); await grown(4); assert.deepEqual(await line(), [36, 37, 38, 39], id);
    const was = await p.evaluate(() => __poly.AR.inst.stats.moves); await send('touchEnd'); await grown(0); assert.equal(await line(), null); assert.equal(await p.evaluate(() => __poly.AR.inst.stats.moves), was + 1, id); assert.deepEqual(p.errors, []);
  }
});
test('Ava is in her place all the time a bone flies to her, and her ears are not cut', async () => {
  const p = await round('avadots', 4, put(put(plain, 5, '2b2323'), 6, '011101')); await p.waitForFunction(() => PG.ava.draw(document.createElement('canvas').getContext('2d'), 0, 0, 40, { pose: 'hop' }) && PG.ava.draw(document.createElement('canvas').getContext('2d'), 0, 0, 40, { pose: 'idle' })); await p.waitForTimeout(500);
  const g = await p.evaluate(() => {
    const c = document.createElement('canvas'), A = { x: 0, y: 20, w: PG.arena.w, h: PG.arena.h }; c.width = A.w; c.height = 200; const x = c.getContext('2d', { willReadFrequently: true });
    const look = () => { x.clearRect(0, 0, c.width, c.height); D.s.drawAva(x, A); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, over = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { n++; if (Math.floor(i / 4 / c.width) < A.y) over++; } return [n, over]; };
    let least = 1e9, over = 0; const see = () => { const [n, o] = look(); least = Math.min(least, n); over = Math.max(over, o); };
    see(); const full = least; D.draw([37, 38, 39]); for (let k = 0; k < 110; k++) { D.step(1 / 60); see(); } return { ok: least > full * 0.5, over, bones: D.F.bones().length };
  });
  assert.deepEqual(g, { ok: true, over: 0, bones: 0 });
});
test("Mira's paw changes the colour of one ball, but never one under the finger", async () => {
  const p = await round('avadots', 8, put(plain, 6, '111010'));
  const g = await p.evaluate(() => {
    const was = D.colours(); D.s.paw = { i: 0, t: D.s.t }; D.step(1.2); const now = D.colours(), diff = [...now].filter((c, i) => c !== was[i]).length;
    D.s.paw = { i: 36, t: D.s.t }; D.press([36, 37]); D.step(1.2); return { diff, held: D.F.g[36].c };
  });
  assert.deepEqual(g, { diff: 1, held: 1 });
});
test('both games stand first in the library with their pictures, fit small and wide screens and draw without errors', async () => {
  for (const size of [[320, 568], [844, 390], [430, 932]]) {
    const p = await open('', {}, { size }); await p.click('#btnLibrary');
    assert.deepEqual(await p.$$eval('#libNew .tile b', a => a.slice(0, 3).map(b => b.textContent)), ['Кульки', 'Кульки Ави', 'Термінал Ави']);
    assert.equal(await p.locator('#libNew .tile').nth(1).locator('img').count(), 1);
    for (const id of ['dots', 'avadots']) {
      const out = await p.evaluate(id => { PG.startArcade(id, { from: 'library', level: 6 }); const A = PG.arena, s = __poly.AR.inst._s, g = s.geo(A), a = s.centre(0, g), z = s.centre(41, g), h = g.cs / 2 - 1; return a[0] - h < A.x || a[1] - h < A.y + g.strip || z[0] + h > A.x + A.w || z[1] + h > A.y + A.h - 16 || g.cs < 22; }, id);
      assert.equal(out, false, `${id} at ${size}`); await p.waitForTimeout(350);
    }
    assert.deepEqual(p.errors, []);
  }
});
test('an answer "done" is news again after "on its way"; it is in sight as soon as the form opens, and its button opens the game', async () => {
  const soon = { t: 1000, text: 'Буде!' }, ready = { t: 1000, text: 'Готово! Кульки вже в Ігротеці, і навіть дві гри.', done: true, play: 'dots' };
  for (const [size, second] of [[[390, 844], [ready]], [[375, 667], [soon, ready]], [[320, 568], [ready]]]) {
    const p = await open('', { 'polygame.wishes': [{ t: 1000, text: 'Хочу кульки' }], 'polygame.repliesSeen': [1000] }, { size });
    let list = [soon]; await p.route(u => u.pathname.endsWith('/wishes.json'), r => r.fulfill({ json: { replies: list } }));
    await p.reload(); await p.waitForTimeout(900); assert.doesNotMatch(await p.textContent('#wishInfo'), /відповідь/);
    list = second; await p.reload(); await p.waitForTimeout(900); assert.match(await p.textContent('#wishInfo'), /відповідь/);
    await p.tap('#btnWish'); await p.waitForTimeout(1200); assert.match(await p.textContent('.wish-reply'), /Готово/);
    const seen = await p.evaluate(() => { const b = document.querySelector('.wish-play').getBoundingClientRect(); return b.height > 0 && b.bottom <= innerHeight && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2).className === 'wish-play'; }); assert.equal(seen, true, String(size));
    await p.tap('.wish-play'); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => [__poly.AR.def.id, document.getElementById('wish').hidden]), ['dots', true]);
    await p.evaluate(() => { PG.levels.goMenu(); }); await p.tap('#btnWish'); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => document.activeElement.id), 'wishText', 'with nothing new to read the form is ready for writing');
  }
});
test('the play report shows a game without an end', () => {
  const t = Date.now(), ev = (e, i, d) => ({ e, t: t + i, s: 's1', i, ...d });
  const log = JSON.stringify({ did: 'd1', build: '1', events: [ev('arcade_start', 1, { id: 'dots', level: 1 }), ev('perf', 2, { mod: 'dots', fps: 60 }), ev('perf', 3, { mod: 'dots', fps: 60 }), ev('dots', 4, { total: 200, line: 9, loops: 3, moves: 40 })] });
  assert.match(execFileSync('node', [fileURLToPath(new URL('../server/analyze.mjs', import.meta.url))], { encoding: 'utf8', input: log }), /Arcade games[\s\S]*dots.*1 start.* 1 min.*200.*9/);
});
test('checks never write to the real play log', async () => {
  const p = await open(); await p.goto(p.url().replace('?nolog', '')); await p.waitForFunction(() => window.PG && window.PG.now > 0);
  assert.equal(await p.evaluate(() => { PG.LOG.ev('x', {}); return (JSON.parse(localStorage.getItem('polygame.logq') || '[]') || []).length + (PG.LOG.q ? PG.LOG.q.length : 0); }), 0);
});
await run('dots');
