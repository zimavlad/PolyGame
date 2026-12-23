import assert from 'node:assert/strict';
import { open, test, run } from './lib.mjs';

const st = p => p.evaluate(() => window.PG.sound.state());
const until = (p, on) => p.waitForFunction(on => window.PG.sound.state().playing === on, on, { timeout: 8000 });
const spy = async p => { const got = []; p.on('request', r => { if (/\/snd\//.test(r.url())) got.push(r.url().replace(/.*\/snd\//, '').replace(/\?.*/, '')); }); return got; };
const tap = p => p.touchscreen.tap(195, 235); // an empty place on the menu card

test('nothing is loaded before the first tap; after it the menu plays its melody', async () => {
  const p = await open(), got = await spy(p); await p.waitForTimeout(700);
  assert.deepEqual(got, []); assert.equal((await st(p)).playing, false);
  await tap(p); await until(p, true); assert.ok(got.includes('menu.mp3')); assert.deepEqual(p.errors, []);
});
test('the melody stays on the map and in the library, stops in a game and comes back where it stopped', async () => {
  const p = await open(); await tap(p); await until(p, true);
  await p.click('#btnPath'); await p.waitForTimeout(700); assert.equal((await st(p)).playing, true);
  await p.evaluate(() => { window.__poly.G.state = 'library'; }); await p.waitForTimeout(700); assert.equal((await st(p)).playing, true);
  await p.evaluate(() => { window.__poly.G.state = 'puzzle'; }); await until(p, false);
  const a = (await st(p)).pos; assert.ok(a > 1); await p.waitForTimeout(400);
  await p.evaluate(() => { window.__poly.G.state = 'menu'; }); await until(p, true);
  const b = (await st(p)).pos; assert.ok(b >= a - 0.01 && b < a + 2, `${a} -> ${b}`); assert.deepEqual(p.errors, []);
});
test('the terminal is played without the melody', async () => {
  const p = await open(); await tap(p); await until(p, true);
  await p.evaluate(() => window.PG.term.open(1)); await until(p, false);
  await p.evaluate(() => window.PG.term.close()); await p.evaluate(() => { window.__poly.G.state = 'menu'; }); await until(p, true);
});
test('the note button turns only the melody off, and the choice is remembered', async () => {
  const p = await open(); await tap(p); await until(p, true);
  await p.click('#btnMusic'); await until(p, false);
  assert.equal(await p.getAttribute('#btnMusic', 'aria-pressed'), 'false');
  assert.equal(await p.evaluate(() => localStorage.getItem('polygame.muted')), null);
  await p.reload(); await p.waitForFunction(() => window.PG && window.PG.now > 0); const got = await spy(p);
  await tap(p); await p.waitForTimeout(1500); assert.equal((await st(p)).playing, false); assert.ok(!got.includes('menu.mp3'));
  await p.click('#btnMusic'); await until(p, true); assert.equal(await p.getAttribute('#btnMusic', 'aria-pressed'), 'true');
});
test('with the sound off there is no melody; the note button brings both back', async () => {
  const p = await open('', { 'polygame.muted': 'true' }); await tap(p); await p.waitForTimeout(1500);
  assert.equal((await st(p)).playing, false); assert.equal(await p.getAttribute('#btnMusic', 'aria-pressed'), 'false');
  await p.click('#btnMusic'); await until(p, true); assert.equal(await p.evaluate(() => localStorage.getItem('polygame.muted')), 'false');
});
test('Mira meows with her own voice, and with a tone when the file did not load', async () => {
  const p = await open(); await tap(p);
  await p.waitForFunction(() => window.PG.sound.state().ready.includes('meow1')); assert.equal(await p.evaluate(() => window.PG.sound.play('meow1')), true);
  const q = await open(); await q.route(/\/snd\//, r => r.abort()); await tap(q); await q.waitForTimeout(1500);
  assert.equal(await q.evaluate(() => window.PG.sound.play('meow1')), false);
  await q.evaluate(() => window.PG.term.open(1)); await q.waitForTimeout(1500); assert.deepEqual(q.errors, []);
});
test('the note button does not cover its neighbours, on a small phone too', async () => {
  for (const size of [[390, 760], [320, 568]]) {
    const p = await open('', {}, { size }), box = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, s);
    await p.waitForFunction(() => document.querySelector('#menu .card').getAnimations().every(a => a.playState === 'finished')); // the card has popped in
    const m = await box('#btnMusic'); assert.ok(m[2] - m[0] >= 40 && m[3] - m[1] >= 40);
    for (const s of ['#btnShelf', '#menuAva', '.logo', '.tag']) { const b = await box(s); assert.ok(m[2] <= b[0] || m[0] >= b[2] || m[3] <= b[1] || m[1] >= b[3], s + ' ' + size); }
  }
});
await run('sound');
