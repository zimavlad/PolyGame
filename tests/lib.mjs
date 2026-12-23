// Shared helpers for the browser checks. Run them all: NODE_PATH=$(npm root -g) node tests/run.mjs
// Telemetry never leaves the machine: pages open with ?nolog and requests to other hosts are blocked.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webmanifest': 'application/json' };
// a returning player: no pop-ups in the way
const NEWS = fs.readFileSync(path.join(ROOT, 'js/levels.js'), 'utf8').match(/NEWS_KEY = '([^']+)'/)[1];
const SEEN = { 'polygame.update': '"seen"', ['polygame.news.' + NEWS]: '99' };

const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
await new Promise(ok => server.listen(0, ok));
export const BASE = `http://localhost:${server.address().port}`;

const browser = await chromium.launch();
export async function open(query = '', storage = {}, { size = [390, 760], fresh = false, scale = 1 } = {}) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
  await c.route(u => !u.href.startsWith(BASE), r => r.abort());
  const page = await c.newPage();
  page.setDefaultTimeout(15000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  // storage is written once, not on every load, so reloads keep what the game saved
  await page.goto(BASE + '/manifest.webmanifest');
  await page.evaluate(o => { for (const k in o) localStorage.setItem(k, typeof o[k] === 'string' ? o[k] : JSON.stringify(o[k])); }, { ...(fresh ? {} : SEEN), ...storage });
  await page.goto(`${BASE}/index.html?nolog${query ? '&' + query : ''}`);
  await page.waitForFunction(() => window.__poly && window.PG && window.PG.now > 0);
  await page.waitForTimeout(500);
  return page;
}
// Plays n legal moves in the endless puzzle, leaving arcade rounds as they come. Returns the moves made.
export const play = (page, n) => page.evaluate(n => {
  const { G, canPlace, placePiece } = window.__poly;
  let made = 0;
  for (let k = 0; k < n && G.state === 'puzzle' && !G.pendingRush; k++) {
    let done = false;
    for (let s = 0; s < 3 && !done; s++) for (let r = 0; r < 9 && !done; r++) for (let c = 0; c < 9 && !done; c++) if (G.tray[s] && canPlace(G.tray[s], r, c)) { placePiece(s, r, c); done = true; made++; }
    if (!done) break;
  }
  return made;
}, n);
export const snap = page => page.evaluate(() => {
  const { G } = window.__poly;
  return { state: G.state, mode: G.mode, score: G.score, energy: G.energy, placements: G.placements, streak: G.streak, grid: G.grid.map(r => r.slice()), tray: G.tray.map(p => p && { key: p.key, color: p.color }), meter: G.rush.meter, need: G.rush.need, count: G.rush.count, next: G.rush.next, stats: { ...G.stats }, best: window.PG.best };
});
// From now on the page's own update check sees a newer build on the server.
export const releaseNewBuild = page => page.route(u => u.pathname === '/index.html', async r => {
  const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/const BUILD = '\d+'/, "const BUILD = '29990101000000'") });
});
const list = [];
export const test = (name, fn) => list.push([name, fn]);
export async function run(file) {
  let bad = 0;
  const queue = list.slice(), worker = async () => {
    for (let t; (t = queue.shift());) {
      try { await t[1](); console.log(`ok   ${t[0]}`); } catch (e) { bad++; console.log(`FAIL ${t[0]}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}`); }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  server.close();
  console.log(`${file}: ${list.length - bad}/${list.length} passed`);
  process.exitCode = bad ? 1 : 0;
}
