import assert from 'node:assert/strict';
import { open, play, snap, test, run, releaseNewBuild } from './lib.mjs';

const endless = async (st) => { const p = await open('', st); await p.click('#btnEndless'); await p.waitForTimeout(300); return p; };
const reload = async p => { await p.reload(); await p.waitForFunction(() => window.PG && window.PG.now > 0); await p.waitForTimeout(500); };
const same = (a, b, keys) => { for (const k of keys) assert.deepEqual(a[k], b[k], k); };
const KEEP = ['score', 'energy', 'placements', 'streak', 'grid', 'tray', 'meter', 'need', 'count', 'next', 'stats'];

test('reload in the middle of a run: the menu offers to continue and the run comes back as it was', async () => {
  const p = await endless(); assert.ok(await play(p, 5) >= 3);
  const a = await snap(p); await reload(p);
  assert.match(await p.textContent('#btnEndless'), /Продовжити/);
  await p.click('#btnEndless'); await p.waitForTimeout(100);
  const b = await snap(p); assert.equal(b.mode, 'endless'); same(b, a, KEEP); assert.deepEqual(p.errors, []);
});
test('the record is stored the moment it is beaten, not at the end of the run', async () => {
  const p = await endless({ 'polygame.best': '5' }); await play(p, 5);
  const a = await snap(p); assert.ok(a.score > 5); await reload(p);
  assert.equal((await snap(p)).best, a.score);
});
test('leaving to the menu keeps the run', async () => {
  const p = await endless(); await play(p, 4); const a = await snap(p);
  await p.keyboard.press('Escape'); await p.click('#pauseMenu'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#btnEndless'), /Продовжити/);
  await p.click('#btnEndless'); await p.waitForTimeout(100); same(await snap(p), a, KEEP);
});
test('a chain is saved too', async () => {
  const p = await endless(); await play(p, 1);
  await p.evaluate(() => { const { G, L } = window.__poly; G.grid[0][0] = 1; G.grid[0][1] = 1; });
  const box = await p.evaluate(() => { const { cellCenter } = window.__poly; return [cellCenter(0, 0), cellCenter(0, 1)]; });
  await p.waitForTimeout(200);
  await p.mouse.move(...box[0]); await p.mouse.down(); await p.mouse.move(...box[1], { steps: 6 }); await p.mouse.up();
  const a = await snap(p); assert.equal(a.stats.chains, 1);
  await reload(p); await p.click('#btnEndless'); await p.waitForTimeout(100); same(await snap(p), a, KEEP);
});
test('closing the game during an arcade round brings the board back without that round', async () => {
  const p = await endless(); await play(p, 2);
  await p.evaluate(() => { const { G } = window.__poly; G.rush.meter = G.rush.need; }); await play(p, 1);
  await p.waitForFunction(() => window.__poly.G.state === 'arcade'); const a = await snap(p);
  await reload(p); await p.click('#btnEndless'); await p.waitForTimeout(1500);
  const b = await snap(p); assert.equal(b.state, 'puzzle'); same(b, a, ['score', 'grid', 'tray', 'placements', 'count']); assert.equal(b.meter, 0);
  assert.notEqual(b.next, a.next);
});
test('points and energy won in an arcade round survive a reload on its result card', async () => {
  const p = await endless(); await play(p, 2);
  await p.evaluate(() => { const { G } = window.__poly; G.rush.meter = G.rush.need; G.rush.next = 'stack'; }); await play(p, 1);
  await p.waitForFunction(() => window.__poly.G.state === 'arcade'); await p.waitForFunction(() => PG.now >= window.__poly.G.busyUntil);
  await p.keyboard.press('Space'); await p.evaluate(() => { const { AR } = window.__poly; AR.inst.progress = AR.goal.count; });
  await p.waitForFunction(() => window.__poly.AR.sub === 'result'); const a = await snap(p);
  await reload(p); await p.click('#btnEndless'); await p.waitForTimeout(100); same(await snap(p), a, ['score', 'energy', 'grid']);
});
test('a full arcade meter at the moment of closing starts the round after coming back', async () => {
  const p = await endless(); await play(p, 2);
  await p.evaluate(() => { const { G } = window.__poly; G.rush.meter = G.rush.need; }); await play(p, 1);
  assert.equal((await snap(p)).state, 'puzzle'); await reload(p); await p.click('#btnEndless');
  await p.waitForFunction(() => window.__poly.G.state === 'arcade', null, { timeout: 4000 });
});
test('a finished run is not offered again', async () => {
  const p = await endless(); await play(p, 3); await p.evaluate(() => window.PG.gameOver()); await p.waitForTimeout(100);
  await reload(p); assert.doesNotMatch(await p.textContent('#btnEndless'), /Продовжити/);
});
test('a new record is still announced on the game over card', async () => {
  const p = await endless({ 'polygame.best': '5' }); await play(p, 4); await p.evaluate(() => window.PG.gameOver());
  assert.equal(await p.isHidden('#ovNew'), false);
});
test('restart asks first when a long run would be lost', async () => {
  const p = await endless(); await play(p, 3); await p.evaluate(() => { window.__poly.G.placements = 60; });
  await p.keyboard.press('Escape'); await p.click('#restart'); await p.waitForTimeout(100);
  assert.equal((await snap(p)).placements, 60); await p.click('#restart'); await p.waitForTimeout(100);
  assert.equal((await snap(p)).placements, 0);
});
test('a damaged save is ignored and a new run starts', async () => {
  for (const bad of ['{"v":1}', '"x"', '{"v":1,"grid":[[9]],"tray":[],"score":"a"}', '{"v":1,"score":5,"energy":3,"grid":null}']) {
    const p = await open('', { 'polygame.run': bad }); await p.click('#btnEndless'); await p.waitForTimeout(150);
    const s = await snap(p); assert.equal(s.state, 'puzzle'); assert.equal(s.score, 0); assert.deepEqual(p.errors, []);
  }
});
test('playing a library arcade or a path level leaves the saved run alone', async () => {
  const p = await endless(); await play(p, 4); const a = await snap(p);
  await p.keyboard.press('Escape'); await p.click('#pauseMenu');
  await p.evaluate(() => window.PG.levels.startLevel(1)); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__poly.G.lvl.intro = false; }); await play(p, 1);
  await p.evaluate(() => { window.PG.startArcade('stack', { from: 'library' }); window.PG.levels.goMenu(); });
  await p.click('#btnEndless'); await p.waitForTimeout(100); same(await snap(p), a, KEEP);
});
test('a self-update waits while the terminal, the news or a wish is open, and the run survives it', async () => {
  const p = await endless(); await play(p, 3); const a = await snap(p);
  await p.keyboard.press('Escape'); await p.click('#pauseMenu'); await p.click('#btnLibrary');
  await p.evaluate(() => { window.PG.term.open(); window.__mark = 1; }); await releaseNewBuild(p);
  await p.waitForTimeout(1800);
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => window.__mark), 1, 'the page reloaded under the open terminal');
  await p.unrouteAll(); await reload(p); await p.click('#btnEndless'); await p.waitForTimeout(100); same(await snap(p), a, KEEP);
});
test('an update found under an open sheet is applied when the sheet closes, not on the next tap', async () => {
  const p = await open(); await p.evaluate(() => { document.getElementById('news').hidden = false; window.__mark = 1; }); await releaseNewBuild(p);
  await p.waitForFunction(() => PG.updateReady); assert.equal(await p.evaluate(() => window.__mark), 1);
  await p.evaluate(() => document.getElementById('newsGo').click()); await p.waitForFunction(() => !window.__mark && window.PG && PG.now > 0);
});
test('an update waiting in the background does not swallow a tap on the map, the library or the next level', async () => {
  const p = await open(); await p.evaluate(() => { PG.levels.startLevel(1); window.__mark = 1; }); await releaseNewBuild(p); await p.waitForFunction(() => PG.updateReady);
  await p.evaluate(() => PG.hooks.levelWon()); await p.waitForFunction(() => !document.getElementById('lvlend').hidden); await p.click('#leNext'); await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => [window.__mark, window.__poly.G.lvl.n]), [1, 2]);
  await p.evaluate(() => { PG.levels.openMap(); }); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => window.__mark), 1);
  await p.evaluate(() => { PG.levels.goMenu(); }).catch(() => {}); await p.waitForFunction(() => !window.__mark && window.PG && PG.now > 0);
});
await run('save');
