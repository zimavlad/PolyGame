import assert from 'node:assert/strict';
import { open, snap, test, run } from './lib.mjs';

const state = p => p.evaluate(() => { const { G, AR } = window.__poly; return { state: G.state, n: G.lvl && G.lvl.n, sub: AR.sub, id: AR.def && AR.def.id, level: AR.level, card: !document.getElementById('lvlend').hidden, lib: !document.getElementById('library').hidden }; });
const path = p => p.evaluate(() => JSON.parse(localStorage.getItem('polygame.path')));
// start the round and end it at once, won or lost
const finish = async (p, won, stars) => {
  await p.waitForFunction(() => window.__poly.AR.sub === 'intro'); await p.waitForTimeout(550); await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.__poly.AR.sub === 'play');
  await p.evaluate(([won, stars]) => { const { AR } = window.__poly; if (stars) AR.inst.stars = stars; if (won) AR.inst.progress = AR.goal.count; else AR.inst.over = { won: false, cause: 'test' }; }, [won, stars]);
};
const card = p => p.waitForFunction(() => !document.getElementById('lvlend').hidden);
const tapAt = async (p, name) => { const r = await p.evaluate(n => { const b = window.__poly.AR.resultBtns.find(b => b.id === n); return b && [b.x + b.w / 2, b.y + b.h / 2]; }, name); assert.ok(r, 'no button ' + name); await p.touchscreen.tap(...r); };

test('"Далі" goes straight into the next level, without an ad', async () => {
  const p = await open(); await p.evaluate(() => { PG.levels.startLevel(2); PG.hooks.levelWon(); }); await card(p); await p.click('#leNext'); await p.waitForTimeout(150);
  const s = await state(p); assert.equal(s.state, 'puzzle'); assert.equal(s.n, 3);
});
test('the mini-game after a level is offered, can be closed at once and leads to the next level', async () => {
  const p = await open(); await p.evaluate(() => { PG.levels.startLevel(2); PG.hooks.levelWon(); }); await card(p); await p.click('#leAd'); await p.waitForTimeout(700);
  assert.equal((await state(p)).state, 'ad'); await p.touchscreen.tap(390 - 10 - 31, 10 + 30); await p.waitForTimeout(300);
  const s = await state(p); assert.equal(s.state, 'puzzle'); assert.equal(s.n, 3);
});
test('a path arcade node has its own difficulty, whatever was reached in the library', async () => {
  const p = await open('', { 'polygame.arc.stack': 15 }); await p.evaluate(() => PG.levels.startLevel(8)); await p.waitForTimeout(100);
  const s = await state(p); assert.equal(s.id, 'stack'); assert.equal(s.level, 1);
  await finish(p, true); await card(p); assert.equal(await p.evaluate(() => PG.arcade.level('stack')), 15, 'a path win must not lower the library level');
});
test('the same game later on the path is a bit harder', async () => {
  const p = await open(); const lv = await p.evaluate(() => { const seen = {}, out = []; for (let n = 1; n <= 90; n++) { const d = PG.levels.levelDef(n); if (d.kind === 'arcade') { (seen[d.game] ??= []).push(d.level); } } return seen; });
  for (const [g, l] of Object.entries(lv)) assert.deepEqual(l, l.map((_, i) => Math.min(i + 1, 8)), g);
});
test('a path arcade ends with one result card, not two', async () => {
  const p = await open(); await p.evaluate(() => PG.levels.startLevel(8)); await finish(p, true); await card(p); assert.equal((await state(p)).id, null);
});
test('stars on arcade nodes come from the game, or from the number of tries', async () => {
  const p = await open(); await p.evaluate(() => PG.levels.startLevel(11)); await finish(p, true, 2); await card(p); assert.equal((await path(p)).stars[11], 2);
  await p.evaluate(() => PG.levels.startLevel(8)); await finish(p, false); await card(p); await p.click('#leRetry'); await finish(p, true); await card(p); assert.equal((await path(p)).stars[8], 2);
});
test('after two lost arcade tries the level can be skipped', async () => {
  const p = await open('', { 'polygame.path': { unlocked: 8, stars: {} } }); await p.evaluate(() => PG.levels.startLevel(8)); await finish(p, false); await card(p); assert.equal(await p.isHidden('#leSkip'), true);
  await p.click('#leRetry'); await finish(p, false); await card(p); assert.equal(await p.isHidden('#leSkip'), false);
  await p.click('#leSkip'); await p.waitForTimeout(150); assert.equal((await path(p)).unlocked, 9); assert.equal((await state(p)).n, 9);
});
test('goals stop growing: a far level asks no more than level 40', async () => {
  const p = await open(); const [a, b] = await p.evaluate(() => [40, 160].map(from => { const m = {}; for (let n = from - 12; n < from + 12; n++) { const d = PG.levels.levelDef(n); if (d.goals && !d.sudoku) for (const g of d.goals) m[g.t] = Math.max(m[g.t] || 0, g.n / d.moves); } return m; }));
  for (const t in b) assert.ok(b[t] <= a[t] + 1e-9, `${t}: ${b[t]} > ${a[t]}`);
});
test('library arcade: "Ще раз" starts the same game again, "До ігор" goes back', async () => {
  const p = await open(); await p.click('#btnLibrary'); await p.click('.tile:has-text("Stack")'); await finish(p, false);
  await p.waitForFunction(() => window.__poly.AR.sub === 'result'); await p.waitForTimeout(700); await tapAt(p, 'again'); await p.waitForTimeout(100);
  let s = await state(p); assert.equal(s.sub, 'intro'); assert.equal(s.id, 'stack');
  await finish(p, true); await p.waitForFunction(() => window.__poly.AR.sub === 'result'); await p.waitForTimeout(700); await tapAt(p, 'back'); await p.waitForTimeout(100);
  s = await state(p); assert.equal(s.lib, true); assert.deepEqual(p.errors, []);
});
test('the best try at a level is remembered', async () => {
  const p = await open(); await p.click('#btnLibrary'); await p.click('.tile:has-text("Stack")');
  const lose = async n => { await p.waitForFunction(() => window.__poly.AR.sub === 'intro'); await p.waitForTimeout(550); await p.keyboard.press('Enter'); await p.evaluate(n => { const { AR } = window.__poly; AR.inst.progress = n; AR.inst.over = { won: false }; }, n); await p.waitForFunction(() => window.__poly.AR.sub === 'result'); await p.waitForTimeout(700); return p.evaluate(() => window.__poly.AR.bestTry); };
  assert.equal(await lose(4), 4); await tapAt(p, 'again'); assert.equal(await lose(2), 4);
});
test('a brand new player sees the menu, not news about earlier versions', async () => {
  const p = await open('', {}, { fresh: true }); await p.waitForTimeout(500);
  assert.equal(await p.isHidden('#update'), true); assert.equal(await p.isHidden('#news'), true); assert.equal(await p.isHidden('#menu'), false);
  await p.reload(); await p.waitForTimeout(1200); assert.equal(await p.isHidden('#update'), true); assert.equal(await p.isHidden('#news'), true);
});
test('an answer to a wish shows up in the menu and under the wish', async () => {
  const p = await open('', { 'polygame.wishes': [{ t: 1000, text: 'Хочу літати' }] });
  await p.route(u => u.pathname.endsWith('/wishes.json'), r => r.fulfill({ json: { replies: [{ t: 1000, text: 'Готово <b>!</b>', done: true }] } }));
  await p.reload(); await p.waitForTimeout(900); assert.match(await p.textContent('#wishInfo'), /відповідь/i);
  await p.click("#btnWish"); await p.waitForTimeout(700); // past its autofocus
  assert.match(await p.textContent('#wishList'), /Готово <b>!<\/b>/);
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400); // the keyboard goes away first
  await p.click('#wishClose'); assert.doesNotMatch(await p.textContent('#wishInfo'), /відповідь/i);
});
await run('path');
