import assert from 'node:assert/strict';
import { open, test, run, releaseNewBuild, BASE } from './lib.mjs';

const IDS = ['dots', 'trip', 'shelf', 'term', 'path', 'ava', 'save', 'wish'], KEY = 'polygame.news.dots2', OLD = 'polygame.news.ava-trip', N = IDS.length, LAST = N - 1;
const no = id => IDS.indexOf(id);
const BACK = { 'polygame.games': '3', [KEY]: '0' }; // she has played before and has not seen this news
const READ = { 'polygame.games': '3' };             // she has read it (the shared helper stores 99)
const RUN = { v: 1, grid: Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r === 8 && c < 3 ? c : -1)), tray: null, score: 340, energy: 4, streak: 0, placements: 12, stats: {}, rush: { meter: 1, need: 6, count: 0, next: 'stack', order: [] } };
const ready = p => p.waitForSelector('#news[data-ready="1"]', { state: 'visible' });
const on = (p, i) => p.waitForFunction(i => PG.news.at() === i && document.querySelectorAll('.nw-slide')[i].classList.contains('on'), i);
// the slide is on and has stopped moving under the finger
const go = async (p, i) => { await p.evaluate(i => PG.news.go(i), i); await on(p, i); await p.waitForFunction(i => { const t = document.querySelector('.nw-track'); return Math.abs(t.scrollLeft - i * t.clientWidth) < 1; }, i); };
// "Погнали!" takes a tap half a second after the last slide came, and beats like a heart, so there is no waiting for it to stand still
const finish = async p => { await p.waitForFunction(() => getComputedStyle(document.getElementById('newsGo')).pointerEvents !== 'none'); await p.tap('#newsGo', { force: true }); assert.equal(await hidden(p, 'news'), true); };
const news = async (q = 'news', st = READ, o = {}) => { const p = await open(q, st, o); await ready(p); return p; };
const reload = async p => { await p.reload(); await p.waitForFunction(() => window.PG && PG.now > 0 && PG.news); };
const ls = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const hidden = (p, id) => p.evaluate(id => document.getElementById(id).hidden, id);
const quiet = async p => { await p.waitForTimeout(900); assert.equal(await hidden(p, 'news'), true); }; // the sheet comes 350 ms after start, or not at all
const clean = p => assert.deepEqual(p.errors, []);
const savedRun = async p => p.evaluate(run => { const { G } = window.__poly; run.tray = G.tray.map(q => ({ key: q.key, color: q.color })); localStorage.setItem('polygame.run', JSON.stringify(run)); }, RUN);
const catchLog = p => p.addInitScript(() => { let v; window.__log = []; Object.defineProperty(window, 'PG', { configurable: true, get: () => v, set(x) { const old = x.log; x.log = (e, d) => { window.__log.push([e, d]); old(e, d); }; v = x; } }); });

test('all the slides, one at a time; "Далі" walks through all of them and "Погнали!" ends in the menu', async () => {
  const p = await news('news', BACK);
  assert.deepEqual(await p.$$eval('.nw-slide', a => a.map(s => s.dataset.id)), IDS); assert.equal(await p.locator('.nw-dot').count(), N);
  assert.equal(await p.evaluate(() => PG.news.at()), 0);
  assert.deepEqual(await p.$$eval('.nw-slide', a => a.map(s => s.classList.contains('on') && !s.inert)), IDS.map((_, i) => i === 0));
  assert.equal(await p.innerText('#newsNext'), 'Далі'); assert.equal(await p.isVisible('#newsGo'), false);
  for (let i = 1; i < N; i++) {
    await p.tap('#newsNext'); await on(p, i);
    assert.deepEqual(await p.$$eval('.nw-slide', a => a.filter(s => !s.inert).map(s => s.dataset.id)), [IDS[i]]);
    assert.equal(await p.getAttribute(`.nw-dot:nth-child(${i + 1})`, 'aria-current'), 'true'); assert.equal(await p.locator('.nw-dot[aria-current]').count(), 1);
  }
  assert.equal(await p.innerText('#newsGo'), 'Погнали!'); assert.equal(await p.isVisible('#newsNext'), false);
  await finish(p); assert.equal(await p.isVisible('#menu'), true);
  assert.ok(Number(await ls(p, KEY)) >= 3); assert.equal(await ls(p, KEY + '.at'), '0'); clean(p);
});
test('hasty taps stop on the last slide instead of closing it', async () => {
  const p = await news(); const b = await p.locator('#newsNext').boundingBox();
  for (let i = 0; i < N; i++) await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await on(p, LAST); assert.equal(await hidden(p, 'news'), false); clean(p);
});
test('a tap meant for the menu does nothing to the news that has just appeared, and the backdrop never closes it', async () => {
  const p = await open('news', READ); // opened 350 ms after start, so it may still be guarded: put the guard back
  await ready(p); await p.evaluate(() => { document.getElementById('news').hidden = true; PG.news.open(0, 'link'); });
  assert.equal(await p.evaluate(() => document.getElementById('news').dataset.ready), undefined);
  const hits = await p.evaluate(() => { const b = document.getElementById('newsNext').getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2).id; });
  assert.equal(hits, 'news'); await ready(p); assert.equal(await p.evaluate(() => PG.news.at()), 0);
  await p.touchscreen.tap(4, 380); await p.touchscreen.tap(195, 6); assert.equal(await hidden(p, 'news'), false); clean(p);
});
test('it follows a swipe and the dots', async () => {
  const p = await news(); await p.evaluate(() => { const t = document.querySelector('.nw-track'); t.scrollLeft = t.clientWidth; }); await on(p, 1);
  assert.equal(await p.getAttribute('.nw-dot:nth-child(2)', 'aria-current'), 'true');
  await p.tap('.nw-dot:nth-child(5)'); await on(p, 4);
  // a real finger
  const c = await p.context().newCDPSession(p), y = 250;
  await go(p, 4); const touch = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
  await touch('touchStart', 320); for (let x = 305; x > 90; x -= 15) await touch('touchMove', x); await touch('touchEnd'); await on(p, 5); clean(p);
});
test('a page turn that the browser cut short is finished, and the next tap turns one page', async () => {
  // the track is thrown back by hand half way
  const p = await news(); await p.evaluate(() => new Promise(ok => { const t = document.querySelector('.nw-track'); PG.news.go(1); const f = () => t.scrollLeft > 20 ? (t.classList.contains('turning') && (t.scrollLeft = 0), ok()) : requestAnimationFrame(f); f(); }));
  await on(p, 1); await p.waitForFunction(() => { const t = document.querySelector('.nw-track'); return Math.abs(t.scrollLeft - t.clientWidth) < 1; });
  await p.tap('#newsNext'); await on(p, 2);
  await p.evaluate(() => { PG.news.go(3); window.dispatchEvent(new Event('resize')); }); await on(p, 3); clean(p); // the window can change its size meanwhile too
});
test('every button leads to the thing the slide is about', async () => {
  const tap = async (i, id) => { const p = await news(); await go(p, i); await p.tap('#' + id); assert.equal(await hidden(p, 'news'), true); clean(p); return p; };
  let p = await tap(no('trip'), 'newsTrip'); assert.equal(await p.evaluate(() => window.__poly.G.mode + window.__poly.G.state), 'endlesspuzzle'); assert.equal(await hidden(p, 'menu'), true);
  p = await tap(no('dots'), 'newsDots'); assert.equal(await p.evaluate(() => window.__poly.AR.def.id), 'dots');
  p = await tap(no('term'), 'newsTerm'); assert.equal(await p.isVisible('#term'), true);
  p = await tap(no('path'), 'newsPath'); assert.equal(await p.isVisible('#map'), true);
  p = await tap(no('ava'), 'newsAva'); assert.equal(await p.isVisible('#library'), true);
  await p.waitForFunction(() => { const t = [...document.querySelectorAll('#libNew .tile')].find(e => /Прогулянка з Авою/.test(e.textContent)); const b = t && t.getBoundingClientRect(); return b && b.top >= 0 && b.bottom <= innerHeight; });
  p = await tap(no('wish'), 'newsWish'); assert.equal(await p.isVisible('#wish'), true);
  p = await tap(no('shelf'), 'newsShelf'); assert.equal(await p.isVisible('#shelf'), true); await p.tap('#shelfBack'); assert.equal(await p.isVisible('#menu'), true);
});
test('the saving slide starts a journey, or brings the saved one back', async () => {
  let p = await news(); await go(p, no('save')); assert.equal(await p.innerText('#newsRun'), 'У подорож'); await p.tap('#newsRun');
  assert.equal(await p.evaluate(() => window.__poly.G.mode + window.__poly.G.state), 'endlesspuzzle'); clean(p);
  p = await news(); await savedRun(p); await reload(p); await ready(p); await go(p, no('save')); assert.equal(await p.innerText('#newsRun'), 'Продовжити'); await p.tap('#newsRun');
  assert.deepEqual(await p.evaluate(() => { const { G } = window.__poly; return [G.mode, G.state, G.score, G.placements]; }), ['endless', 'puzzle', 340, 12]); clean(p);
});
test('closed half way, it comes back by itself where she stopped, three times at most', async () => {
  const p = await open('', BACK); await ready(p); assert.equal(await p.evaluate(() => PG.news.at()), 0);
  await go(p, 2); await p.tap('#newsX'); assert.equal(await hidden(p, 'news'), true);
  await reload(p); await ready(p); await on(p, 2);
  assert.deepEqual(await p.$$eval('.nw-dot', a => a.map(d => d.classList.contains('seen'))), IDS.map((_, i) => i < 2));
  await p.tap('#newsX'); await reload(p); await ready(p); await p.tap('#newsX');
  await reload(p); await quiet(p); assert.equal(await ls(p, KEY), '3');
  assert.equal(await p.locator('#btnNews i').isVisible(), true, 'she has not read it all: the dot stays'); clean(p);
});
test('she uses the button of every slide and still gets to see all of them', async () => {
  const p = await open('', BACK);
  for (const [i, id] of ['newsDots', 'newsTrip', 'newsShelf', 'newsTerm', 'newsPath', 'newsAva', 'newsRun'].entries()) {
    await ready(p); await on(p, i); assert.equal(await p.evaluate(() => !document.querySelector('#btnNews i').hidden), true); await p.tap('#' + id); assert.equal(await hidden(p, 'news'), true); await reload(p);
  }
  await ready(p); await on(p, LAST); await finish(p); assert.equal(await p.locator('#btnNews i').isVisible(), false); await reload(p); await quiet(p); clean(p);
});
test('the second tap of a double one presses nothing under the closing news', async () => {
  for (const [size, i, id] of [[[390, 760], LAST, 'newsGo'], [[375, 667], LAST, 'newsGo'], [[390, 844], no('ava'), 'newsAva'], [[375, 667], 0, 'newsX'], [[390, 760], no('trip'), 'newsTrip'], [[390, 760], no('term'), 'newsTerm']]) {
    const p = await news('news', READ, { size }); await go(p, i); await p.waitForFunction(() => getComputedStyle(document.getElementById('newsGo')).pointerEvents !== 'none');
    await p.waitForFunction(() => document.querySelector('#news .news-card').getAnimations().every(a => a.playState !== 'running' || a.animationName !== 'newsIn'));
    // who would get a tap in the same place right after the one that closed it
    await p.evaluate(() => window.addEventListener('click', e => { window.__under = [document.getElementById('news').hidden, document.elementFromPoint(e.clientX, e.clientY).id]; }));
    const b = await p.locator('#' + id).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    assert.deepEqual(await p.evaluate(() => window.__under), [true, 'newsGuard'], id);
    await p.waitForSelector('#newsGuard', { state: 'detached' }); clean(p); await p.context().close(); // and it does not stay in the way
  }
});
test('a page turned while a swipe is still gliding: the slide on screen, the dot and the count agree', async () => {
  const p = await news(), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 3 });
  const touch = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 300 }] : [] });
  for (let n = 0; n < 8; n++) {
    await p.evaluate(() => PG.news.open(0, 'menu')); await ready(p);
    await touch('touchStart', 330); for (let k = 1; k <= 6; k++) await touch('touchMove', 330 - 45 * k); await touch('touchEnd'); await p.waitForTimeout([20, 50, 80, 120][n % 4]);
    if (n % 2) await p.keyboard.press('ArrowRight'); else await p.evaluate(() => document.getElementById('newsNext').click());
    await p.waitForFunction(n => { // at rest: the same place for half a second, no turn on its way
      const t = document.querySelector('.nw-track'), s = window.__s && window.__s.n === n ? window.__s : (window.__s = { n }), now = performance.now();
      if (t.scrollLeft !== s.x || t.classList.contains('turning')) { s.x = t.scrollLeft; s.t = now; } return now - s.t > 500;
    }, n, { polling: 50 });
    const [at, pos, dot, on] = await p.evaluate(() => { const t = document.querySelector('.nw-track'); return [PG.news.at(), t.scrollLeft / t.clientWidth, [...document.querySelectorAll('.nw-dot')].findIndex(d => d.hasAttribute('aria-current')), [...document.querySelectorAll('.nw-slide')].findIndex(s => s.classList.contains('on'))]; });
    assert.ok(at > 0 && Math.abs(pos - at) < 0.01 && dot === at && on === at, JSON.stringify([n, at, pos, dot, on]));
  }
  clean(p);
});
test('she is quicker than the news: it does not open over a game or a wish, and is not opened twice', async () => {
  const start = async (id, want) => {
    const p = await open('', BACK); await p.evaluate(k => localStorage.setItem(k, '1'), KEY);
    // her tap lands just before the news would come, 350 ms after start
    await p.addInitScript(id => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (ms !== 350 || window.__tapped) return later(f, ms, ...a); window.__tapped = 1; return later(() => { document.getElementById(id).click(); window.__tapped = 2; f(); }, ms); }; }, id);
    await reload(p); await p.waitForFunction(() => window.__tapped === 2); assert.equal(await hidden(p, 'news'), want, id); assert.equal(await ls(p, KEY), '1', id); clean(p);
  };
  for (const id of ['btnWish', 'btnShelf', 'btnEndless']) await start(id, true);
  await start('btnNews', false);
});
test('she left through a button: next time the slide after it', async () => {
  const p = await open('', BACK); await ready(p); await go(p, no('term')); await p.tap('#newsTerm'); assert.equal(await p.isVisible('#term'), true);
  await reload(p); await ready(p); await on(p, no('term') + 1); clean(p);
});
test('read to the end, it does not come back and starts over when opened from the menu', async () => {
  const p = await open('', BACK); await ready(p); await go(p, LAST); await finish(p); await reload(p); await quiet(p);
  await p.tap('#btnNews'); await ready(p); assert.equal(await p.evaluate(() => PG.news.at()), 0);
  await go(p, 3); await p.tap('#newsX'); await p.tap('#btnNews'); await ready(p); assert.equal(await p.evaluate(() => PG.news.at()), 0, 'a second reading leaves no bookmark'); clean(p);
});
test('the menu button: a dot while the news is unread, the bookmark, no counting, and room for Ava and the shelf', async () => {
  const p = await open('', BACK, { size: [375, 667] }); await ready(p); await go(p, 1); await p.tap('#newsX');
  const dot = () => p.locator('#btnNews i').isVisible();
  assert.equal(await dot(), true); assert.equal(await p.getAttribute('#btnNews', 'aria-label'), 'Новини');
  await p.tap('#btnNews'); await ready(p); await on(p, 1); assert.equal(await ls(p, KEY), '1');
  await go(p, LAST); await finish(p); assert.equal(await dot(), false);
  const [n, a, s] = await Promise.all(['#btnNews', '#menuAva', '#btnShelf'].map(q => p.locator(q).boundingBox()));
  assert.ok(n.x + n.width <= a.x + 6 && a.x + a.width <= s.x + 6, JSON.stringify([n, a, s])); assert.equal(n.y, s.y); assert.equal(n.width, s.width); clean(p);
});
test('whoever has read the last news gets the new slide alone, and all of them later from the menu', async () => {
  const p = await open('', { ...BACK, [OLD]: '99' }); await ready(p);
  assert.deepEqual(await p.$$eval('.nw-slide', a => a.map(s => s.dataset.id)), ['dots']); assert.equal(await p.isVisible('#newsNext'), false); assert.equal(await p.isVisible('.nw-dots'), false);
  assert.equal(await p.innerText('#newsGo'), 'Грати'); assert.equal(await p.isVisible('#newsDots'), false);
  await finish(p); assert.equal(await p.evaluate(() => window.__poly.AR.def.id), 'dots'); assert.equal(await ls(p, KEY), '99'); await reload(p); await quiet(p);
  await p.tap('#btnNews'); await ready(p); assert.deepEqual(await p.$$eval('.nw-slide', a => a.map(s => s.dataset.id)), IDS); clean(p);
});
test('one slide that only flashed is not read: it comes back until she has answered it', async () => {
  for (const how of ['#newsX', '#newsGo']) {
    const p = await open('', { ...BACK, [OLD]: '99' }); await ready(p); assert.notEqual(await ls(p, KEY), '99');
    for (let k = 0; k < 4; k++) { await reload(p); await p.waitForSelector('#news', { state: 'visible' }); } // the phone threw the page away a moment later, again and again
    await ready(p); assert.equal(await p.locator('.nw-slide').count(), 1); await p.waitForTimeout(600); await p.tap(how, { force: true }); assert.equal(await ls(p, KEY), '99'); await reload(p); await quiet(p); clean(p);
  }
  const p = await open('', { ...BACK, [OLD]: '99' }); // left on the screen without an answer: three times at most
  for (let k = 1; k <= 3; k++) { await ready(p); await p.waitForFunction(([key, k]) => localStorage.getItem(key) === String(k), [KEY, k]); await reload(p); }
  await quiet(p); assert.equal(await p.locator('#btnNews i').isVisible(), true); clean(p);
});
test('whoever lost this slide to the first version of it is shown it alone', async () => {
  const p = await open('', { ...BACK, 'polygame.news.dots': '99' }); await ready(p); assert.deepEqual(await p.$$eval('.nw-slide', a => a.map(s => s.dataset.id)), ['dots']); clean(p);
});
test('a newcomer has no news and no button for it', async () => {
  const p = await open('', {}, { fresh: true }); await quiet(p); assert.equal(await p.isVisible('#btnNews'), false); clean(p);
});
test('?news=<id> opens that slide, an unknown one opens the first', async () => {
  for (const [i, id] of [...IDS.entries(), [0, 'nothing']]) { const p = await news('news=' + id); await on(p, i); await p.context().close(); }
  const p = await news('news=shelf', { ...BACK, [OLD]: '99' }); await on(p, no('shelf')); await p.context().close(); // also where only the new slide would come by itself
});
test('only the slide on screen moves', async () => {
  const p = await news();
  for (let i = 0; i < N; i++) {
    await go(p, i);
    const n = await p.$$eval('.nw-slide', a => a.map(s => s.getAnimations({ subtree: true }).filter(x => x.playState === 'running').length));
    n.forEach((k, j) => j === i ? assert.ok(k > 0, `${IDS[i]} stands still`) : assert.equal(k, 0, `${IDS[j]} moves behind ${IDS[i]}`));
  }
  await p.tap('#newsX'); assert.equal(await p.locator('.nw-slide.on').count(), 0); clean(p);
});
test('with reduced motion nothing moves, every scene shows its last picture and the buttons work', async () => {
  const p = await open('', READ); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.goto(`${BASE}/index.html?nolog&news`); await p.waitForFunction(() => window.PG && PG.now > 0); await ready(p);
  const op = q => p.$$eval(q, a => a.map(e => { let o = 1; for (let x = e; x && !x.classList.contains('nw-scene'); x = x.parentElement) { const s = getComputedStyle(x); o *= s.display === 'none' || s.visibility === 'hidden' ? 0 : +s.opacity; } return o; }));
  for (let i = 0; i < N; i++) {
    if (i) { await p.tap('#newsNext'); } await on(p, i);
    assert.equal(await p.evaluate(() => document.getElementById('news').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length), 0);
    assert.ok((await op(`.nw-slide:nth-child(${i + 1}) .nw-strip`)).every(o => o === 0), 'strips give way to still poses');
  }
  assert.deepEqual(await op('.s-trip .got'), [1]); assert.deepEqual(await op('.s-shelf .col'), [1, 1, 1, 1, 1, 0, 0, 0]);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('.s-shelf .cnt').getBoundingClientRect(); return [...document.querySelectorAll('.s-shelf .cnt span')].find(e => { const r = e.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }).textContent; }), '5/24');
  assert.deepEqual(await op('.s-term .w'), [1, 1]); assert.deepEqual(await op('.s-save .mn, .s-save .dk'), [1, 0]); assert.ok(await p.evaluate(() => getComputedStyle(document.querySelector('.s-term .thief')).transform === 'none')); assert.ok((await op('.s-wish .want span, .s-wish .reply')).every(o => o === 1));
  await finish(p); clean(p);
});
test('every picture is there, asked for with the build number, and nothing leaves for another host', async () => {
  const p = await open('', READ), out = []; p.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !/fonts\.(googleapis|gstatic)\.com/.test(r.url())) out.push(r.url()); });
  await p.evaluate(() => PG.news.open(0, 'menu')); const far = await p.$$eval('.nw-slide:nth-child(5) img', a => a.some(i => i.hasAttribute('src'))); assert.equal(far, false, 'far slides wait for their turn');
  for (let i = 0; i < N; i++) await go(p, i);
  const missing = () => [...document.querySelectorAll('#news img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.dataset.src + (i.hidden ? ' failed' : ''));
  await p.waitForFunction(`!(${missing})().length`).catch(() => {}); assert.deepEqual(await p.evaluate(missing), []);
  assert.ok(await p.$$eval('#news img', a => a.length > 20 && a.every(i => i.src.endsWith('?v=' + PG.BUILD)))); assert.deepEqual(out, []); clean(p);
});
for (const [size, inset] of [[[390, 760]], [[375, 667]], [[390, 844], '47px 0 34px'], [[320, 568]], [[667, 375]], [[844, 390], '0 47px 21px']]) {
  test(`it fits ${size.join('x')}: nothing is cut or scrolls down, and the main button never moves`, async () => {
    const p = await news('news', BACK, { size }); if (inset) await p.addStyleTag({ content: `html{padding:${inset}!important}` });
    let main;
    for (let i = 0; i < N; i++) {
      await go(p, i); await p.waitForFunction(() => document.querySelector('.news-card').getAnimations().every(a => a.playState !== 'running' || a.animationName !== 'newsIn'));
      const bad = await p.evaluate(i => {
        const s = document.querySelectorAll('.nw-slide')[i], card = document.querySelector('#news .news-card'), c = card.getBoundingClientRect(), out = [];
        for (const e of [card, document.querySelector('.nw-track'), s]) if (e.scrollHeight > e.clientHeight + 1) out.push(`${e.className} scrolls ${e.scrollHeight} > ${e.clientHeight}`);
        if (c.top < 0 || c.bottom > innerHeight) out.push('the card is off the screen');
        const parts = [...s.querySelectorAll('.nw-scene,.nw-tag,.nw-title,.nw-text,.nw-act')].concat([...document.querySelectorAll('#newsX,.nw-dots,.nw-foot .btn:not([hidden])')]).filter(e => e.offsetParent);
        for (const e of parts) { const b = e.getBoundingClientRect(); if (b.left < c.left - 1 || b.right > c.right + 1 || b.top < c.top - 1 || b.bottom > c.bottom + 1) out.push(`${e.id || e.className} sticks out`); if (/title|text|act|tag/.test(e.className) && e.scrollWidth > e.clientWidth + 1) out.push(`${e.className} is cut`); }
        const col = [...s.querySelectorAll('.nw-tag,.nw-title,.nw-text,.nw-act')].filter(e => e.offsetParent).concat([...document.querySelectorAll('.nw-dots')]).map(e => e.getBoundingClientRect());
        for (let k = 1; k < col.length; k++) if (col[k].top < col[k - 1].bottom - 1) out.push(`line ${k} lies on the one above`);
        return out;
      }, i);
      assert.deepEqual(bad, [], `${size} ${IDS[i]}`);
      const b = await p.evaluate(() => { const e = document.querySelector('.nw-foot .btn:not([hidden])'); return [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight].join(); });
      main = main || b; assert.equal(b, main, `${size}: the main button moved on ${IDS[i]}`);
    }
    clean(p);
  });
}
test('Ava stays inside the picture when she hops along the path', async () => {
  for (const size of [[375, 667], [390, 760], [390, 844]]) {
    const p = await news('news=path', READ, { size }); await on(p, no('path'));
    const top = await p.evaluate(() => {
      const s = document.querySelector('.nw-slide.on'), y = s.querySelector('.nw-scene').getBoundingClientRect().top, a = s.getAnimations({ subtree: true }); let min = 999;
      for (let t = 0; t < 5000; t += 40) { for (const x of a) { x.pause(); x.currentTime = t; } for (const e of s.querySelectorAll('.nw-strip')) if (getComputedStyle(e).opacity > 0) min = Math.min(min, e.getBoundingClientRect().top - y); }
      return min;
    });
    assert.ok(top >= 0, `${size}: ${top}`); await p.context().close();
  }
});
test('the thief shows himself in the first second of his slide', async () => {
  const p = await news('news=term'); await on(p, no('term'));
  const up = await p.evaluate(() => { const s = document.querySelector('.nw-slide.on'); for (const x of s.getAnimations({ subtree: true })) { x.pause(); x.currentTime = 800; } return s.querySelector('.bush').getBoundingClientRect().top - s.querySelector('.cat').getBoundingClientRect().top; });
  assert.ok(up > 15, String(up)); clean(p);
});
test('turning the phone keeps the slide', async () => {
  const p = await news(); await go(p, 3); await p.setViewportSize({ width: 760, height: 390 });
  await p.waitForFunction(() => { const t = document.querySelector('.nw-track'); return t.clientWidth > 500 && Math.abs(t.scrollLeft - 3 * t.clientWidth) < 2; }); await on(p, 3); clean(p);
});
test('a self-update waits for the news to be closed', async () => {
  const p = await news(); await p.evaluate(() => { window.__mark = 1; }); await releaseNewBuild(p); await go(p, 3);
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForFunction(() => PG.updateReady);
  await go(p, 4); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => window.__mark), 1);
  await p.tap('#newsX'); await p.waitForFunction(() => !window.__mark && window.PG && PG.now > 0);
});
test('the reload of a self-update does not bring back the news she has just closed; the next launch does', async () => {
  const p = await open('', BACK); await ready(p); await go(p, 2); await p.evaluate(() => { window.__mark = 1; }); await releaseNewBuild(p);
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForFunction(() => PG.updateReady);
  await p.tap('#newsX'); await p.waitForFunction(() => !window.__mark && window.PG && PG.now > 0 && PG.news); await quiet(p); assert.equal(await ls(p, KEY), '1');
  await reload(p); await ready(p); await on(p, 2); await p.waitForFunction(k => localStorage.getItem(k) === '2', KEY); clean(p); // counted after a few seconds on the screen
});
test('a keyboard and a screen reader can read it too', async () => {
  const p = await news(); assert.equal(await p.evaluate(() => document.activeElement.id), 'newsNext');
  await p.keyboard.press('ArrowRight'); await on(p, 1); assert.equal(await p.textContent('.nw-live'), `2 з ${N}. ` + await p.textContent('.nw-slide:nth-child(2) .nw-title'));
  await p.keyboard.press('ArrowLeft'); await on(p, 0); await p.keyboard.press('Escape'); assert.equal(await hidden(p, 'news'), true);
  await p.waitForSelector('#newsGuard', { state: 'detached' }); assert.equal(await p.evaluate(() => document.activeElement.id), 'btnNews');
  // the focus stays in the sheet while it is open, and follows her to the next slide
  await p.keyboard.press('Enter'); await ready(p); for (let i = 0; i < 24; i++) { await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => !!document.activeElement.closest('#menu')), false); }
  await go(p, no('term')); await p.focus('#newsTerm'); await p.keyboard.press('ArrowRight'); await on(p, no('term') + 1); assert.equal(await p.evaluate(() => document.activeElement.id), 'newsNext');
  await p.tap('#newsX'); assert.equal(await p.evaluate(() => document.getElementById('menu').inert), false); clean(p);
});
test('the logs say how it was read', async () => {
  const p = await open('', BACK); await catchLog(p); await reload(p); await ready(p); await go(p, 1); await go(p, 0); await go(p, no('term')); await p.tap('#newsTerm');
  const log = await p.evaluate(() => window.__log), get = e => log.filter(x => x[0] === e).map(x => x[1]);
  assert.deepEqual(get('news_show'), [{ key: 'dots2', n: 1, from: 'start', at: 0 }]); assert.deepEqual(get('news_slide').map(d => d.id), ['dots', 'trip', 'term']);
  assert.deepEqual(get('news_act'), [{ id: 'term' }]); assert.deepEqual(get('news_close'), [{ how: 'act', at: no('term'), read: 0 }]);
  await p.evaluate(() => { window.__log.length = 0; document.getElementById('term').hidden = true; PG.levels.goMenu(); }); await p.tap('#btnNews'); await ready(p); await p.tap('#newsX');
  const l2 = await p.evaluate(() => window.__log); assert.equal(l2.find(x => x[0] === 'news_show')[1].from, 'menu'); assert.equal(l2.find(x => x[0] === 'news_close')[1].how, 'x'); clean(p);
});
await run('news');
