import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { open, test, run } from './lib.mjs';

// The terminal is driven the way Polina drives it (real taps on tiles) and, for the long runs, through PG.term.debug:
// run(line) types a command, state() is what the screen shows, skip() jumps over an animation as a tap on the scene does.
const DONE = n => ({ 'polygame.term3': { v: 3, done: Array.from({ length: n }, (_, i) => i + 1), tiles: [], uses: {}, seen: [], notes: [], typed: 0, last: n } });
const st = p => p.evaluate(() => window.PG.term.debug.state());
const skip = p => p.evaluate(() => window.PG.term.debug.skip());
const type = (p, line) => p.evaluate(l => { const d = window.PG.term.debug; d.skip(); d.run(l); d.skip(); return d.state(); }, line);
const boot = async (storage = {}, size) => { const p = await open('', storage, { size }); await p.evaluate(() => window.PG.term.open()); return p; };
const ready = p => p.waitForFunction(() => { const s = window.PG.term.debug.state(); return !s.busy && !s.intro && !s.deaf; });
// a real touch in the middle of a button, pulsing or not, and only if nothing lies over it
async function touch(p, sel) {
  await p.waitForSelector(sel, { state: 'visible' });
  const spot = s => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, o = document.elementFromPoint(x, y); return { x, y, ok: !!o && (o === e || e.contains(o)), over: o && (o.id || o.className) }; };
  await p.waitForFunction(() => !window.PG.term.debug.state().deaf);
  let at; for (let i = 0; i < 40 && !(at && at.ok); i++) { at = await p.evaluate(spot, sel); if (!at.ok) await p.evaluate(() => new Promise(requestAnimationFrame)); } // a card may still be sliding in
  assert.ok(at.ok, `${sel} is covered by ${at.over}`); await p.touchscreen.tap(at.x, at.y);
}
const tile = (p, w) => touch(p, `.ttray .tile3[data-w="${w}"]`);
// a whole command with the thumb: every word is a tile, then the green button
async function tapLine(p, line) {
  await skip(p); await ready(p);
  const have = (await st(p)).line.join(' ');
  if (have !== line) for (const w of line.split(' ')) await tile(p, w);
  assert.deepEqual((await st(p)).line, line.split(' '), 'the line does not show what was tapped');
  await touch(p, '#termEnter');
}
const typed = async (p, lines) => { let s; for (const l of lines) s = await type(p, l); return s; };
const EP1 = ['ava wake', 'ls', 'cd bush', 'cd ..', 'cd flowers', 'ls'];
const EP2 = ['ava sniff', 'cd sandbox', 'ls', 'ls -a', 'ava dig'];
const EP3 = ['ls', 'cat note.txt', 'cd flowers', 'ls -a', 'cat .murchyk'];
const clean = p => assert.deepEqual(p.errors, [], 'page errors');

test('the first screen is a yard and one green button: one tap wakes Ava', async () => {
  const p = await boot();
  await p.waitForFunction(() => { const s = window.PG.term.debug.state(); return s.line.join(' ') === 'ava wake' && s.runnable; }, null, { timeout: 1000 });
  assert.equal(await p.locator('#termSheet').isVisible(), false, 'a sheet covers the first screen');
  assert.equal(await p.locator('#termIn').isVisible(), false, 'the typing field is open');
  await skip(p); await ready(p);
  const before = await st(p); assert.equal(before.pose, 'sleep'); assert.equal(before.step, 0);
  await touch(p, '#termEnter');
  const s = await st(p); assert.equal(s.step, 1); assert.notEqual(s.pose, 'sleep'); clean(p);
});
for (const [n, script] of [[1, EP1], [2, EP2], [3, EP3]]) test(`episode ${n} is finished by taps alone, no keyboard`, async () => {
  const p = await boot(DONE(n - 1));
  await p.evaluate(() => { window.__keys = 0; addEventListener('keydown', () => window.__keys++, true); });
  assert.equal((await st(p)).ep, n);
  for (const l of script) await tapLine(p, l);
  const s = await st(p); assert.equal(s.won, true); assert.ok(s.cmds <= 12);
  await p.waitForSelector('#termEnd', { state: 'visible' });
  assert.equal(await p.evaluate(() => window.__keys), 0); clean(p);
});
test('episode 1: whichever two folders she picks, the first is a gag and the second has the cat', async () => {
  const p = await boot();
  const spots = ['bush', 'flowers', 'sandbox'];
  for (const a of spots) for (const b of spots) if (a !== b) {
    await p.evaluate(() => window.PG.term.debug.load(1));
    await typed(p, ['ava wake', 'ls', 'cd ' + a]);
    let s = await type(p, 'ls'); assert.ok(!s.names.includes('murchyk'), `the cat is in ${a} at once`);
    s = await type(p, 'cd ..'); s = await type(p, 'cd ' + a); assert.equal(s.won, false); await type(p, 'cd ..'); // the same place again
    await type(p, 'cd ' + b); s = await type(p, 'ls');
    assert.deepEqual(s.out[0], 'bone  murchyk'); assert.equal(s.won, true, `${a} then ${b}`);
  }
  clean(p);
});
test('the outputs are the ones a real shell prints', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'term-'));
  const sh = c => { try { return execFileSync('bash', ['-c', `cd ${dir}/yard; ${c}`], { env: { ...process.env, LC_ALL: 'C', HOME: dir }, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); } catch (e) { return e.stderr.toString().trim().replace(/^bash: line \d+: /, ''); } };
  try {
    for (const d of ['yard/bush', 'yard/flowers', 'yard/sandbox']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    for (const f of ['bed', 'note.txt', 'sandbox/.ball', 'sandbox/.murchyk']) fs.writeFileSync(path.join(dir, 'yard', f), '');
    const p = await boot(DONE(2)), cols = s => s.split('\n').join('  ');
    let s = await type(p, 'ls'); assert.equal(s.out[0], cols(sh('ls')));
    s = await type(p, 'cat flowers'); assert.equal(s.out[0], sh('cat flowers'));
    s = await type(p, 'cd bed'); assert.equal(s.out[0], sh('cd bed'));
    s = await type(p, 'ls nope'); assert.equal(s.out[0], sh('ls nope'));
    s = await type(p, 'ls bed'); assert.equal(s.out[0], sh('ls bed')); assert.equal(s.ok, true); assert.equal(s.step, 1);
    s = await type(p, 'ls bed/'); assert.equal(s.out[0], sh('ls bed/'));
    s = await type(p, 'ls -y'); assert.equal(s.out[0], sh('ls -y').split('\n')[0]);
    s = await type(p, 'ls -l'); assert.ok(!s.out.join(' ').includes('bush') && s.ok === false, 'ls -l pretends to be ls');
    s = await type(p, 'ls bush flowers'); assert.deepEqual(s.out.filter(x => /:$/.test(x)), ['bush:', 'flowers:']);
    s = await type(p, 'cd bush flowers'); assert.equal(s.out[0], sh('cd bush flowers')); assert.equal(s.cwd, '~/yard');
    s = await type(p, 'echo $HOME'); assert.equal(s.out[0], '/home/polina');
    s = await type(p, 'echo hi > a.txt'); assert.ok(!s.out.join(' ').includes('hi >')); assert.equal(s.ok, false);
    s = await type(p, 'pwd'); assert.equal(s.out[0], '/home/polina/yard');
    s = await type(p, 'cd bush'); assert.equal(s.cwd, '~/yard/bush'); s = await type(p, 'cd ..'); assert.equal(s.cwd, '~/yard');
    s = await type(p, 'cd'); assert.equal(s.cwd, '~'); s = await type(p, 'cd yard'); s = await type(p, 'cd ~'); assert.equal(s.cwd, '~');
    s = await type(p, 'cat yard/note.txt'); assert.match(s.out.join('\n'), /квітами/);
    await p.evaluate(() => window.PG.term.debug.load(2)); await type(p, 'cd sandbox');
    assert.equal(sh('ls sandbox'), ''); s = await type(p, 'ls'); assert.equal(s.out[0], '(порожньо)');
    s = await type(p, 'ls -a'); assert.equal(s.out[0], cols(sh('ls -a sandbox')));
    clean(p);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a name can be tapped only after ls has shown it, a hidden one only after ls -a', async () => {
  const p = await boot();
  await typed(p, ['ava wake']);
  let s = await st(p); assert.deepEqual(s.known, []); assert.ok(!s.row2.includes('bush'));
  assert.equal(await p.evaluate(() => window.PG.term.debug.hit('bush')), null, 'an unnamed bush gives its name away');
  s = await type(p, 'ls'); assert.deepEqual(s.known, ['bed', 'bush', 'flowers', 'sandbox']);
  await tile(p, 'cd'); s = await st(p); assert.ok(s.row2.includes('bush') && s.row2.includes('sandbox') && !s.row2.includes('bed'));
  // the thing itself works like its tile
  const box = await p.locator('#termWorld').boundingBox(), at = s.spots.find(q => q.name === 'flowers');
  await p.touchscreen.tap(box.x + at.x, box.y + at.y); assert.deepEqual((await st(p)).line, ['cd', 'flowers']);
  await p.evaluate(() => window.PG.term.debug.load(2)); await typed(p, ['cd sandbox', 'ls']);
  assert.ok(!(await st(p)).known.some(n => n[0] === '.'));
  s = await type(p, 'ls -a'); assert.ok(s.known.includes('.murchyk') && s.known.includes('.ball')); clean(p);
});
test('words come off the line by tapping them or with the backspace', async () => {
  const p = await boot(DONE(1)); await ready(p).catch(() => {}); await skip(p);
  await tile(p, 'cd'); await tile(p, 'bush'); await tile(p, 'flowers'); // another place replaces the first
  assert.deepEqual((await st(p)).line, ['cd', 'flowers']);
  await touch(p, '#termLine .w[data-i="1"]'); assert.deepEqual((await st(p)).line, ['cd']);
  await touch(p, '#termDel'); assert.deepEqual((await st(p)).line, []);
  assert.equal(await p.locator('#termEnter.on').count(), 0); await touch(p, '#termEnter'); assert.equal((await st(p)).cmds, 0); clean(p);
});
test('typing slips are understood: glued words, a missing letter, capitals, the Ukrainian layout', async () => {
  const p = await boot();
  await typed(p, ['ava wake', 'ls']);
  const fix = async (line, want, before) => {
    if (before) await type(p, before);
    const s = await type(p, line);
    assert.equal(s.last, want, `${JSON.stringify(line)} ran as ${s.last}`); assert.equal(s.ok, true, line);
    assert.equal(s.fixed, true, `${line} is not marked as fixed`); assert.equal(s.errors, 0, `${line} shows an error`);
  };
  await fix('avawake', 'ava wake'); await fix('sniff', 'ava sniff'); await fix('snif', 'ava sniff'); await fix('sniff ', 'ava sniff'); await fix('ava snif', 'ava sniff');
  await fix('LS', 'ls'); await fix('ды', 'ls'); await fix('ls-a', 'ls -a'); await fix('ls —a', 'ls -a'); await fix('sl', 'ls');
  await fix('cd sanbox', 'cd sandbox', 'cd ~/yard'); await fix('cd..', 'cd ..'); await fix('cdbush', 'cd bush'); await fix('Cd Bush', 'cd bush', 'cd ..');
  const s = await type(p, 'xyzzy'); assert.equal(s.ok, false); assert.equal(s.out[0], 'xyzzy: command not found'); assert.equal(s.off > 0, true);
  clean(p);
});
test('nothing typed is ever corrected into rm or mv, and rm removes nothing here', async () => {
  const p = await boot(DONE(2)); await type(p, 'ls');
  for (const l of ['rn bed', 'rm bde', 'nv bed bush']) {
    const s = await type(p, l); assert.deepEqual(s.names, ['bed', 'bush', 'flowers', 'note.txt', 'sandbox'], l);
  }
  const s = await type(p, 'rn bed'); assert.ok(s.suggest.includes('rm bed'), 'no suggestion for rn'); assert.notEqual(s.last, 'rm bed'); clean(p);
});
test('from any step, a storm of random commands still leaves a way out: the hint path ends the episode', async () => {
  const p = await boot();
  const bad = await p.evaluate(() => {
    const d = window.PG.term.debug, out = [];
    let seed = 7; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
    const words = ['ls', 'ls -a', 'cd', 'cd ..', 'cd bush', 'cd flowers', 'cd sandbox', 'cd yard', 'cd ~', 'cd bed', 'cat bed', 'cat note.txt', 'cat note2.txt', 'cat flowers', 'ls bush', 'ls ..', 'pwd', 'ava sniff', 'ava dig', 'ava bark -n 2', 'ava sleep', 'ava wake', 'cat', 'help', 'cd /', 'rm bed', 'cat murchyk', 'whatever'];
    const go = l => { d.skip(); d.run(l); d.skip(); };
    for (let ep = 1; ep <= 3; ep++) for (let start = 0; start < 7; start++) {
      d.load(ep); d.skip();
      for (let i = 0; i < start && !d.state().won; i++) go(d.state().need);
      for (let i = 0; i < 30 && !d.state().won; i++) go(words[rnd(words.length)]);
      let k = 0; while (!d.state().won && k++ < 24) go(d.state().need);
      if (!d.state().won) out.push(`ep ${ep} from step ${start}: stuck at ${d.state().step}, need ${d.state().need} in ${d.state().cwd}`);
    }
    return out;
  });
  assert.deepEqual(bad, []); clean(p);
});
test('help comes by itself: a glow after two wrong turns, the whole line after four', async () => {
  const p = await boot(DONE(1)); await skip(p);
  await type(p, 'cat bed'); let s = await type(p, 'pwd'); assert.equal(s.help, 1); assert.equal(s.glow.length, 1);
  await type(p, 'cat bed'); s = await type(p, 'pwd'); assert.equal(s.help, 2); assert.deepEqual(s.ghost, ['ava', 'sniff']);
  await touch(p, '#termEnter'); s = await st(p); assert.equal(s.last, 'ava sniff'); assert.equal(s.step, 1); assert.equal(s.help, 0);
  // the bulb: first Ava's nose, then the line
  await skip(p); await ready(p); await touch(p, '#termHint'); assert.deepEqual((await st(p)).line, ['ava', 'sniff']);
  await touch(p, '#termHint'); s = await st(p); assert.deepEqual(s.ghost, ['cd', 'sandbox']); clean(p);
});
for (const size of [[390, 760], [375, 667]]) test(`everything fits and is big enough for a thumb at ${size.join('x')}`, async () => {
  const p = await boot(DONE(2), size); await skip(p); await type(p, 'ls'); await tile(p, 'cd');
  const m = await p.evaluate(() => {
    const r = e => { const b = e.getBoundingClientRect(); return [e.id || e.dataset.w, b.left, b.top, b.right, b.bottom, e.offsetWidth || b.width, e.offsetHeight || b.height].map(v => typeof v === 'number' ? Math.round(v) : v); };
    return { W: innerWidth, H: innerHeight, tiles: [...document.querySelectorAll('.ttray .tile3')].map(r), act: ['termEnter', 'termHint', 'termDel', 'termKb'].map(i => r(document.getElementById(i))), scene: r(document.getElementById('termWorld')), goal: r(document.getElementById('termGoal')), bar: r(document.querySelector('#term .tbar')), line: r(document.getElementById('termForm')), sw: document.getElementById('termPanel').scrollWidth, spots: window.PG.term.debug.state().spots };
  });
  for (const t of [...m.tiles, ...m.act]) assert.ok(t[6] >= 48 && t[5] >= 48, `${t[0]} is ${t[5]}x${t[6]}`);
  for (const t of [...m.act, m.line]) assert.ok(t[4] <= m.H && t[1] >= 0 && t[3] <= m.W, `${t[0]} leaves the screen`);
  for (const t of m.tiles) assert.ok(t[4] <= m.H, `${t[0]} is below the screen`);
  assert.ok(m.act[0][5] >= 112 && m.act[0][6] >= 52, 'the green button is small'); assert.ok(m.scene[6] >= 200);
  assert.ok(m.sw <= m.W, 'the panel scrolls sideways'); assert.equal(m.spots.length, 5);
  for (const s of m.spots) assert.ok(s.x >= 20 && s.x <= m.W - 20 && s.y + m.scene[2] > m.bar[4] && s.y + m.scene[2] < m.goal[2], `${s.name} is hidden at ${s.x},${s.y}`);
  clean(p);
});
test('captions, bubbles and notes stay short', async () => {
  const p = await boot(), t = await p.evaluate(() => window.PG.term.debug.texts());
  for (const s of t.says) assert.ok(s.length <= 34, `caption: ${s}`);
  for (const s of t.notes) { const l = s.split('\n'); assert.ok(l.length <= 3 && l.at(-1) === '— М.', `note: ${s}`); }
  for (const s of t.bubbles) assert.ok(s.length <= 24, `bubble: ${s}`);
});
test('saves start over under a new name, the old one is left alone, and a reload goes on from the next episode', async () => {
  const p = await boot({ 'polygame.term2': { done: [1], last: 2 } });
  assert.equal((await st(p)).ep, 1);
  const bones = await p.evaluate(() => window.PG.wallet.get());
  assert.equal((await typed(p, EP1)).won, true);
  const s = await p.evaluate(() => ({ old: JSON.parse(localStorage['polygame.term2']), now: JSON.parse(localStorage['polygame.term3']), bones: window.PG.wallet.get() }));
  assert.deepEqual(s.old, { done: [1], last: 2 }); assert.deepEqual(s.now.done, [1]); assert.equal(s.now.v, 3); assert.equal(s.bones, bones + 3);
  await p.reload(); await p.waitForFunction(() => window.PG && window.PG.term && window.PG.now > 0); await p.evaluate(() => window.PG.term.open());
  const r = await st(p); assert.equal(r.ep, 2); assert.ok(['ls', 'cd', 'ava'].every(w => r.row1.includes(w))); assert.ok(r.known.includes('bush')); clean(p);
});
test('the end cards lead on: next, next, and after the third a calm yard with every story to replay', async () => {
  const p = await boot();
  for (const [n, script] of [[1, EP1], [2, EP2], [3, EP3]]) {
    assert.equal((await st(p)).ep, n); assert.equal((await typed(p, script)).won, true);
    await touch(p, '#termEnd [data-a="next"]');
  }
  await p.waitForFunction(() => window.PG.term.debug.state().finale);
  assert.equal(await p.locator('#termEnd [data-n]').count(), 3);
  assert.equal(await p.locator('#termEnd :disabled').count(), 0);
  await touch(p, '#termEnd [data-n="2"]'); const s = await st(p); assert.equal(s.ep, 2); assert.equal(s.finale, false);
  // coming back when everything is done opens the calm yard, not a random episode
  await touch(p, '#termBack'); await p.evaluate(() => window.PG.term.open()); assert.equal((await st(p)).finale, true); clean(p);
});
test('the buttons of an end card stand still while it appears, so an early tap counts', async () => {
  const p = await boot(); await typed(p, EP1); await p.waitForSelector('#termEnd [data-a="next"]', { state: 'visible' });
  const ys = await p.evaluate(() => new Promise(res => { const a = []; (function f() { a.push(document.querySelector('#termEnd [data-a="next"]').getBoundingClientRect().top); a.length < 20 ? requestAnimationFrame(f) : res(a); })(); }));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 1, `the button travels ${Math.max(...ys) - Math.min(...ys)}px`); clean(p);
});
test('it opens from the library tile, from the news and from a ?term link, and the back arrow returns', async () => {
  let p = await open(); await p.click('#btnLibrary');
  const t = p.locator('#libNew .tile', { hasText: 'Термінал Ави' }); assert.match(await t.innerText(), /Мурчик|НОВЕ/); await t.tap();
  assert.equal(await p.locator('#term').isVisible(), true); await touch(p, '#termBack'); assert.equal(await p.locator('#term').isVisible(), false); assert.equal(await p.locator('#library').isVisible(), true); clean(p);
  p = await open('news=term'); await p.waitForSelector('#news[data-ready="1"]'); await p.waitForSelector('#newsTerm', { state: 'visible' }); await p.tap('#newsTerm'); assert.equal(await p.locator('#term').isVisible(), true); clean(p);
  p = await open('term=2'); assert.equal((await st(p)).ep, 2); clean(p);
});
test('the logs say what happened: an episode finished, an episode left half way', async () => {
  const p = await open();
  await p.evaluate(() => { window.__log = []; const old = window.PG.log; window.PG.log = (e, d) => { window.__log.push([e, d]); old(e, d); }; window.PG.term.open(); });
  await typed(p, EP1);
  await touch(p, '#termEnd [data-a="next"]'); await type(p, 'ava sniff'); await touch(p, '#termBack');
  const log = await p.evaluate(() => window.__log), get = e => log.filter(x => x[0] === e).map(x => x[1]);
  assert.equal(get('term_open')[0].v, 3); const l = get('term_level')[0]; assert.equal(l.v, 3); assert.equal(l.n, 1); assert.equal(l.cmds, 6); assert.equal(l.first, true);
  const q = get('term_quit')[0]; assert.equal(q.ep, 2); assert.equal(q.step, 1); clean(p);
});
test('the keyboard is there when she wants it, and only then', async () => {
  const p = await boot(DONE(1)); await skip(p);
  await touch(p, '#termKb'); assert.equal(await p.evaluate(() => document.activeElement.id), 'termIn');
  await p.keyboard.type('snif'); await p.keyboard.press('Enter');
  const s = await st(p); assert.equal(s.last, 'ava sniff'); assert.equal(s.step, 1);
  await touch(p, '#termKb'); assert.equal(await p.locator('#termIn').isVisible(), false); assert.equal(await p.locator('#termTray').isVisible(), true); clean(p);
});
test('a command tapped during an animation waits its turn instead of getting lost', async () => {
  const p = await boot(DONE(1)); await skip(p); await ready(p);
  const s = await p.evaluate(() => { const d = window.PG.term.debug; d.run('cd bush'); d.run('ls'); return d.state(); });
  assert.equal(s.last, 'cd bush'); await p.waitForFunction(() => window.PG.term.debug.state().last === 'ls'); clean(p);
});

/* ---------- what two players ran into ---------- */
// a nervous thumb: two quick taps on one spot, the second as soon as a button lies there. Both are made inside the page, because on a busy machine
// two taps sent from here can land a second apart. Returns the state right after the second one.
const twice = (p, sel) => p.evaluate(async s => {
  const r = document.querySelector(s).getBoundingClientRect(), x = r.left + r.width * 0.6, y = r.top + r.height / 2;
  const tap = () => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  tap(); await new Promise(ok => setTimeout(ok, 160));
  for (let i = 0; i < 60 && !document.elementFromPoint(x, y).closest('button'); i++) await new Promise(requestAnimationFrame);
  tap(); return window.PG.term.debug.state();
}, sel);
const settled = p => p.waitForFunction(() => !window.PG.term.debug.state().deaf);
const goal = (p, re) => p.waitForFunction(q => new RegExp(q).test(document.getElementById('termGoal').innerText), re.source);
const chipTexts = p => p.evaluate(() => [...document.querySelectorAll('#termChips .tile3')].map(b => [b.innerText.trim(), b.classList.contains('glow')]));

test('a double tap on «Далі» does not go through to the next screen', async () => {
  const next = '#termEnd [data-a="next"]', p = await boot(); await typed(p, EP1); await p.waitForSelector(next, { state: 'visible' }); await settled(p);
  let s = await twice(p, next); assert.equal(s.ep, 2); assert.equal(s.intro, true, 'the theft is skipped'); assert.deepEqual(s.line, []);
  await p.evaluate(() => window.PG.term.debug.load(3)); await typed(p, EP3); await p.waitForSelector(next, { state: 'visible' }); await settled(p);
  s = await twice(p, next); assert.equal(s.finale, true, 'the finale is gone'); clean(p);
});
test('a second tap on the same word keeps it', async () => {
  const p = await boot(DONE(2)); await skip(p); await ready(p);
  await p.waitForFunction(() => !window.PG.term.debug.state().deaf);
  await twice(p, '.ttray [data-w="ls"]'); assert.deepEqual((await st(p)).line, ['ls']);
  await p.evaluate(() => ['ls', '-a', '-a'].forEach(w => window.PG.term.debug.tap(w))); assert.deepEqual((await st(p)).line, ['ls', '-a']);
  await type(p, 'ls'); const box = await p.locator('#termWorld').boundingBox(), at = (await st(p)).spots.find(q => q.name === 'flowers');
  for (let i = 0; i < 2; i++) await p.touchscreen.tap(box.x + at.x, box.y + at.y);
  assert.deepEqual((await st(p)).line, ['cd', 'flowers']);
  await p.evaluate(() => { window.PG.term.debug.load(2); window.PG.term.debug.skip(); }); await p.waitForFunction(() => !window.PG.term.debug.state().deaf);
  await twice(p, '.ttray [data-w="flowers"]'); assert.deepEqual((await st(p)).line, ['cd', 'flowers'], 'the row moved under the finger'); clean(p);
});
test('a bare cd waits for a place; far from the yard the caption and a glowing tile lead back', async () => {
  const p = await boot(DONE(1)); await skip(p); await ready(p);
  await tile(p, 'cd'); assert.equal((await st(p)).runnable, false); assert.equal(await p.locator('#termEnter.on').count(), 0);
  await touch(p, '#termEnter'); let s = await st(p); assert.equal(s.cwd, '~/yard'); assert.deepEqual(s.line, ['cd']); assert.equal(await p.locator('#termLine .slot.blink').count(), 1);
  s = await type(p, 'cd'); assert.equal(s.cwd, '~'); await goal(p, /Назад у двір/); await type(p, 'ls');
  assert.equal(await p.locator('#termRow2 [data-w="yard"].glow').count(), 1); await tile(p, 'yard'); await touch(p, '#termEnter'); assert.equal((await st(p)).cwd, '~/yard'); await goal(p, /Куди він побіг/);
  // and a caption never asks for what cannot be done from here
  await typed(p, ['cd sandbox', 'ls', 'cd ..']); await goal(p, /Ходімо в пісочницю/); await type(p, 'cd bush'); await goal(p, /Назад у двір/); clean(p);
});
test('the ears in the sand lead to ls -a, not in a circle', async () => {
  const p = await boot(DONE(1)); await typed(p, ['cd sandbox']); await ready(p); const box = await p.locator('#termWorld').boundingBox();
  const ears = async () => { const at = await p.evaluate(() => window.PG.term.debug.at('.murchyk')); await p.touchscreen.tap(box.x + at.x, box.y + at.y); };
  await ears(); let s = await st(p); assert.deepEqual(s.line, []); assert.equal(await p.locator('#termRow1 [data-w="ls"].glow').count(), 1);
  await type(p, 'ls'); await ready(p); await ears(); s = await st(p); assert.deepEqual(s.line, ['ls']); assert.equal(await p.locator('#termRow2 [data-w="-a"].new, #termRow2 [data-w="-a"].glow').count(), 1);
  await tile(p, '-a'); await touch(p, '#termEnter'); assert.equal((await st(p)).last, 'ls -a'); clean(p);
});
test('ls on a thing is answered, the screen does not freeze', async () => {
  const p = await boot(); await typed(p, ['ava wake', 'ls']); await ready(p); await tile(p, 'ls');
  const box = await p.locator('#termWorld').boundingBox(), at = (await st(p)).spots.find(q => q.name === 'bed'); await p.touchscreen.tap(box.x + at.x, box.y + at.y);
  assert.deepEqual((await st(p)).line, ['ls', 'bed']); await touch(p, '#termEnter');
  const s = await st(p); assert.equal(s.last, 'ls bed'); assert.deepEqual(s.line, []); assert.match(await p.locator('#termOut').innerText(), /ls bed/); assert.equal(await p.locator('#termEnter.on').count(), 0); clean(p);
});
test('the row under ls has no second ls that would take it off the line', async () => {
  const p = await boot(); await typed(p, ['ava wake']); await tile(p, 'ls'); assert.equal(await p.locator('#termTray [data-w="ls"]').count(), 1);
  await touch(p, '#termEnter'); assert.equal((await st(p)).last, 'ls'); clean(p);
});
test('the keyboard takes over the line that is already there', async () => {
  const p = await boot(); await skip(p); await touch(p, '#termKb'); assert.equal((await p.inputValue('#termIn')).trim(), 'ava wake'); await p.keyboard.press('Enter');
  assert.equal((await st(p)).step, 1); clean(p);
});
test('help shows in keyboard mode too: a glowing chip, then the whole command; the bulb keeps the keyboard', async () => {
  const p = await boot(DONE(1)); await skip(p); await touch(p, '#termKb');
  const say = async t => { await skip(p); await p.keyboard.type(t); await p.keyboard.press('Enter'); await skip(p); };
  await say('cat bed'); await say('pwd'); assert.deepEqual((await chipTexts(p)).filter(c => c[1]), [['ava', true]]);
  await p.keyboard.type('ava '); assert.deepEqual((await chipTexts(p)).filter(c => c[1]), [['sniff', true]]); await p.fill('#termIn', '');
  await say('cat bed'); await say('pwd'); assert.deepEqual((await chipTexts(p))[0], ['ava sniff', true]); assert.equal(await p.getAttribute('#termIn', 'placeholder'), 'ava sniff');
  await p.keyboard.press('Enter'); assert.equal((await st(p)).last, 'ava sniff'); await skip(p);
  await touch(p, '#termHint'); assert.equal(await p.locator('#termIn').isVisible(), true); assert.deepEqual((await chipTexts(p))[0], ['cd sandbox', true]);
  await touch(p, '#termChips .tile3'); assert.equal((await st(p)).last, 'cd sandbox'); clean(p);
});
test('Ukrainian words stay words: known ones are understood, the rest is left as typed', async () => {
  const p = await boot(DONE(2)); await type(p, 'ls');
  let s = await type(p, 'echo привіт'); assert.equal(s.out[0], 'привіт'); assert.ok(!s.out.join().includes('Зрозуміла'));
  s = await type(p, 'cat щось'); assert.equal(s.out[0], 'cat: щось: No such file or directory'); assert.ok(!s.out.join().includes('Зрозуміла'), 'understood a command that failed');
  s = await type(p, 'cat записка'); assert.equal(s.last, 'cat note.txt'); s = await type(p, 'кіт note.txt'); assert.equal(s.last, 'cat note.txt');
  s = await type(p, 'cd квіти'); assert.equal(s.cwd, '~/yard/flowers'); s = await type(p, 'cd назад'); assert.equal(s.cwd, '~/yard'); s = await type(p, 'св игыр'); assert.equal(s.last, 'cd bush');
  s = await type(p, 'Ава гавкни'); assert.equal(s.last, 'ava bark'); s = await type(p, 'прокинься'); assert.equal(s.last, 'ava wake');
  s = await type(p, 'dir'); assert.equal(s.out[0], 'dir: command not found'); clean(p);
});
test('a story left half way goes on from the same place', async () => {
  const p = await boot(), pick = s => ({ ep: s.ep, step: s.step, cwd: s.cwd, known: s.known, names: s.names, need: s.need, row1: s.row1 });
  const again = async () => { await p.reload(); await p.waitForFunction(() => window.PG && window.PG.term && window.PG.now > 0); await p.evaluate(() => window.PG.term.open()); return st(p); };
  for (const [n, script] of [[1, EP1], [2, EP2], [3, EP3]]) {
    await p.evaluate(n => { const k = JSON.parse(localStorage['polygame.term3']); k.done = [1, 2, 3].slice(0, n - 1); k.cur = null; localStorage['polygame.term3'] = JSON.stringify(k); }, n); await again();
    for (const l of script.slice(0, -1)) { const was = await type(p, l), is = await again(); assert.deepEqual(pick(is), pick(was), `episode ${n} after ${l}`); assert.equal(is.intro, false); assert.notEqual(is.pose, 'sleep'); }
    const s = await type(p, script.at(-1)); assert.equal(s.won, true, `episode ${n}`);
  }
  clean(p);
});
test('a finished story does not resume, and choosing a story starts it from the beginning', async () => {
  const p = await boot(); await typed(p, EP1); await touch(p, '#termEnd [data-a="next"]'); await typed(p, ['ava sniff', 'cd sandbox']);
  await touch(p, '#termLvl'); await p.tap('#termSheet [data-n="2"]'); let s = await st(p); assert.equal(s.step, 0); assert.equal(s.cwd, '~/yard');
  await touch(p, '#termBack'); await p.evaluate(() => window.PG.term.open()); s = await st(p); assert.equal(s.ep, 2); assert.equal(s.step, 0); clean(p);
});
test('the word a caption asks for is on the screen', async () => {
  for (const size of [[390, 760], [375, 667]]) {
    const p = await boot(DONE(2), size); await type(p, 'ls'); await ready(p);
    const r = await p.evaluate(() => { const b = document.querySelector('#termRow2 [data-w="note.txt"]').getBoundingClientRect(); return [b.left, b.right, innerWidth]; });
    assert.ok(r[0] >= 0 && r[1] <= r[2], `note.txt is at ${r}`); await p.context().close();
  }
});
test('steps she jumps over still give their tiles, and no tip is shown for what she did not do', async () => {
  const p = await boot(DONE(2)); let s = await type(p, 'cd flowers'); assert.ok(s.row1.includes('cat'), 'no cat tile'); s = await type(p, 'ls -a'); assert.ok(s.row1.includes('cat'));
  await p.evaluate(() => window.PG.term.debug.load(2)); s = await type(p, 'cd sandbox'); assert.equal(s.step, 2); assert.ok(!/слід/.test(s.out.join()), s.out.join()); clean(p);
});
test('looking into the dark place from outside finds the cat, and the caption sends her there', async () => {
  const p = await boot(); await typed(p, ['ava wake', 'ls', 'cd flowers', 'cd ..', 'cd bush', 'cd ..']); await goal(p, /у кущі! Туди/);
  let s = await type(p, 'ls bush'); assert.equal(s.out[0], 'bone  murchyk'); await goal(p, /Він у кущі! Туди/); assert.equal(s.won, false); s = await typed(p, ['cd bush', 'ls']); assert.equal(s.won, true); clean(p);
});
test('a suggestion runs when it is tapped, only rm and mv wait for the button', async () => {
  const p = await boot(DONE(1)); await skip(p); await touch(p, '#termKb'); await p.keyboard.type('cs'); await p.keyboard.press('Enter');
  let c = (await chipTexts(p)).map(x => x[0]); assert.ok(c.includes('ls') && !c.includes('cp'), c.join()); await touch(p, `#termChips .tile3:nth-child(${c.indexOf('ls') + 1})`); assert.equal((await st(p)).last, 'ls');
  await skip(p); await p.keyboard.type('rn bed'); await p.keyboard.press('Enter'); await touch(p, '#termChips .tile3'); assert.equal((await st(p)).last, 'ls'); assert.equal((await p.inputValue('#termIn')).trim(), 'rm bed'); clean(p);
});
test('a story opened again does not start with its own answer on the repeat tile', async () => {
  const p = await boot(DONE(1)); await typed(p, EP2); await touch(p, '#termEnd [data-a="again"]'); await skip(p); assert.ok(!(await st(p)).row2.includes('↻'));
  assert.ok((await type(p, 'ava sniff')).row2.includes('↻')); clean(p);
});
test('the bulb shows the way with the nose, and the line itself when there is nowhere to go', async () => {
  const p = await boot(DONE(2)); await typed(p, ['ava sniff', 'ls']); await ready(p); await touch(p, '#termHint'); assert.deepEqual((await st(p)).ghost, ['cat', 'note.txt']); clean(p);
});
test('episode 3 ends with reading the cat himself, five commands from the start', async () => {
  const p = await boot(DONE(2)); let s = await typed(p, EP3.slice(0, 4)); assert.equal(s.won, false); assert.ok(s.known.includes('.murchyk'));
  s = await type(p, 'cat .murchyk'); assert.equal(s.won, true); assert.match(s.out.join(' '), /Я не файл/); clean(p);
});
test('command words look like tiles in the hints, not like the letters Is', async () => {
  const p = await boot(); await typed(p, ['ava wake', 'ls']); assert.equal(await p.locator('#termOut .tr code').first().innerText(), 'ls'); assert.ok(!(await p.locator('#termOut').innerText()).includes('`')); clean(p);
});
test('the hook on the library tile is not cut off', async () => {
  for (const n of [0, 1, 2, 3]) {
    const p = await open('', DONE(n), { size: [375, 667] }); await p.click('#btnLibrary');
    const w = await p.locator('#libNew .tile', { hasText: 'Термінал Ави' }).locator('span:not(.ico)').evaluate(e => [e.scrollWidth, e.clientWidth, e.innerText]); assert.ok(w[0] <= w[1], w.join(' ')); await p.context().close();
  }
});
await run('term');
