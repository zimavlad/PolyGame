// "Подорож з Авою": what happens around the endless puzzle. The place behind the board, Ava under the tray,
// one buried thing on the board at a time and the shelf "Скарби Ави". It never touches score, energy, pieces or
// the arcade meter, and has its own random numbers so the puzzle deals the same pieces with or without it.
// core.js calls PG.hooks.trip.<name>() through a wrapper that catches errors: a bug here cannot break a move or a save.
(function () {
'use strict';
const PG = window.PG;
const { G, store, $, clamp, lerp, INK, SOFT, CARD, FIELD, PAL, FD, FB, REDUCED, easeOutBack, easeOutCubic, easeInOut, rgba, circle, rrect, txt } = PG;

/* ================= places and finds ================= */
const PLACES = [
  { id: 'park', title: 'Парк', where: 'в парку', go: 'Гайда в парк!', bg: 'img/walk/bg_park.webp', dust: ['#B08A5A', '#8F6B42'] },
  { id: 'beach', title: 'Пляж', where: 'на пляжі', go: 'Біжимо на пляж!', bg: 'img/walk/bg_beach.webp', dust: ['#E9CFA0', '#D9B57C'] },
  { id: 'yard', title: 'Двір', where: 'у дворі', go: 'А тепер у двір!', bg: 'img/walk/bg_yard.webp', dust: ['#7FAE5A', '#B08A5A'] }
];
const T_ = 'img/treats/', F_ = 'img/finds/';
// the order inside a place is the order in which new things turn up
const FINDS = [
  ['biscuit', 'Печиво-кісточка', 'Хтось загубив. Ава знайшла.', 0, T_], ['stick', 'Паличка', 'Найкраща паличка в парку.', 0, F_],
  ['ball', "М'ячик", "Гав! М'ячик! Кидай ще!", 0, T_], ['chestnut', 'Каштан', 'Гладенький. На їжу не схожий.', 0, F_],
  ['frisbee', 'Тарілочка', 'Сама прилетіла, чесно.', 0, T_], ['pinecone', 'Шишка', 'Колеться, але несу.', 0, F_],
  ['mitten', 'Рукавичка', 'Чиясь. Пахне зимою.', 0, F_], ['bell', 'Дзвіночок', 'Дзинь! Ава аж підстрибнула.', 0, F_],
  ['shell', 'Мушля', 'У ній шумить море.', 1, F_], ['bone', 'Кісточка', 'Море принесло. Дякую, море.', 1, T_],
  ['pebble', 'Камінчик із діркою', 'Кажуть, на щастя.', 1, F_], ['shovel', 'Лопатка', 'Тепер копаємо вдвох.', 1, F_],
  ['sausage', 'Сарделька', 'З чийогось пікніка. Тсс.', 1, T_], ['starfish', 'Морська зірка', 'Зірка! Тільки мокра.', 1, F_],
  ['flipflop', 'Шльопанець', 'Один. Другий шукаємо.', 1, F_], ['bottle', 'Пляшка з листом', 'Усередині лист. Про що, цікаво?', 1, F_],
  ['cookie', 'Печиво', 'Сховала на потім. Потім настало.', 2, T_], ['carrot', 'Морквина', 'Хрум. Ава не проти.', 2, F_],
  ['bear', 'Ведмедик', 'То ось де він був!', 2, T_], ['sock', 'Шкарпетка', 'Ось куди вони зникають.', 2, F_],
  ['chicken', 'Гумова курка', 'Пі-і-і! Досі пищить.', 2, T_], ['can', 'Лійка', 'Маленька лійка для великих справ.', 2, F_],
  ['tennis', "Тенісний м'ячик", 'Потертий, але стрибає.', 2, F_], ['tag', 'Медальйон', 'Блищить! Найцінніший скарб.', 2, F_]
].map(([id, name, line, place, dir]) => ({ id, name, line, place, img: `${dir}${id}.webp` }));
const BY = {}; for (const f of FINDS) BY[f.id] = f;
const DIGS = 4, FAV = 5; // finds in one place before the walk goes on; copies that make a thing a favourite
// how many digs one new thing costs: the first evening is generous, the full shelf takes weeks
const need = n => n < 3 ? 1 : n < 8 ? 3 : n < 16 ? 5 : 7;
const ROUND = { ball: 1, tennis: 1 }; // drawn smaller while buried, or they look like a grey dot of the puzzle
const shadeSize = f => ROUND[f.id] ? 0.6 : 0.8;

/* ================= state ================= */
const KEY = 'polygame.trip';
let seed = (Date.now() ^ (performance.now() * 4096)) | 0;
function rnd() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const rin = n => Math.floor(rnd() * n);
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

// last: the thing dug up before this one; unseen: a new find she has not been shown yet
const T = { stage: 0, stageDigs: 0, sinceNew: 0, legs: 0, found: {}, last: '', unseen: '' };
function load() {
  const s = store.get(KEY, null); if (!s || s.v !== 1) return;
  T.stage = isInt(s.stage, 0, PLACES.length - 1) ? s.stage : 0;
  T.stageDigs = isInt(s.stageDigs, 0, DIGS - 1) ? s.stageDigs : 0;
  T.sinceNew = isInt(s.sinceNew, 0, 1e9) ? s.sinceNew : 0;
  T.legs = isInt(s.legs, 0, 1e9) ? s.legs : 0;
  T.last = BY[s.last] ? s.last : ''; T.unseen = BY[s.unseen] ? s.unseen : '';
  if (s.found && typeof s.found === 'object') for (const f of FINDS) if (typeof s.found[f.id] === 'number') T.found[f.id] = Math.max(1, Math.floor(s.found[f.id]) || 1);
}
function save() { store.set(KEY, { v: 1, stage: T.stage, stageDigs: T.stageDigs, sinceNew: T.sinceNew, legs: T.legs, found: T.found, last: T.last, unseen: T.unseen }); }
load();
const have = place => FINDS.filter(f => T.found[f.id] && (place == null || f.place === place)).length;
const on = () => G.mode === 'endless';

/* ================= rules ================= */
function buryIfDue() {
  if (!on() || G.bury || G.placements < G.buryNext) return false;
  const free = [], all = [];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { all.push([r, c]); if (G.grid[r][c] < 0) free.push([r, c]); }
  const cells = free.length ? free : all;
  let cell = cells[rin(cells.length)];
  // the very first thing lies where a clear is closest, so she meets it within a move or two
  if (!have()) { let top = -1; for (const q of cells) { const v = PG.groupFill(q[0], q[1]); if (v > top) { top = v; cell = q; } } }
  const here = FINDS.filter(f => f.place === T.stage), known = here.filter(f => T.found[f.id] && f.id !== T.last), fresh = here.find(f => !T.found[f.id]);
  const nw = !!fresh && (!known.length || T.sinceNew + 1 >= need(have()));
  const f = nw ? fresh : known[rin(known.length)];
  G.bury = { r: cell[0], c: cell[1], id: f.id, at: G.placements, nw };
  return true;
}
function dig(by) {
  const b = G.bury; if (!b) return;
  G.bury = null; G.buryNext = G.placements + 8 + rin(5);
  const n = T.found[b.id] = (T.found[b.id] || 0) + 1, nw = n === 1, stage = T.stage;
  T.sinceNew = nw ? 0 : T.sinceNew + 1; T.last = b.id; if (nw) T.unseen = b.id;
  T.stageDigs++;
  if (T.stageDigs >= DIGS) { T.stage = (T.stage + 1) % PLACES.length; T.stageDigs = 0; T.legs++; }
  save();
  PG.log('find', { id: b.id, nw, by, wait: G.placements - b.at, stage });
  if (T.stage !== stage) PG.log('trip_stage', { stage: T.stage, legs: T.legs });
  show(b, n, nw);
}

/* ================= what is on screen now ================= */
// The journey has its own clock, which stands still during an arcade round, an ad or a pause: a find that starts a
// round is shown after it instead of being lost behind it. POP: the points of the clear are read first.
let clock = 0, lastNow = null;
let view = { stage: T.stage, digs: T.stageDigs, dotAt: -9 }; // what the backdrop and the pill show: a little behind the rules
let fx = null, talk = [], acts = [], dust = [], trek = null, touchAt = 0, sniffAt = 0, wokeAt = -9;
const POP = 0.45, HOLD = 1.65, FLY = REDUCED ? 0 : 0.5, LAND = HOLD + FLY;
function sync() { view = { stage: T.stage, digs: T.stageDigs, dotAt: -9 }; fx = null; talk = []; acts = []; dust = []; trek = null; touchAt = sniffAt = clock; }
const act = (pose, pri, dur, delay = 0) => { acts.push({ pose, pri, from: clock + delay, to: clock + delay + dur }); };
const say = (text, dur, delay = 0, img = null) => { talk.push({ text, img, from: clock + delay, to: clock + delay + dur }); };
function show(b, n, nw) {
  if (fx) land();
  if (trek) arrive();
  if (view.stage !== T.stage && T.stageDigs) { view.stage = T.stage; view.digs = T.stageDigs - 1; } // a quick player got ahead of the walk
  talk = [];
  const f = BY[b.id], [x, y] = PG.cellCenter(b.r, b.c), col = PLACES[f.place].dust;
  fx = { f, n, nw, x, y, t0: clock, popped: false };
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * rnd(), s = 60 + rnd() * 130;
    dust.push({ x: x + (rnd() - 0.5) * 16, y: y + 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, max: 0.5 + rnd() * 0.4, size: 2 + rnd() * 3.2, col: col[i % 2] });
  }
  act('dig', 7, 1.2); act(nw ? 'hop' : 'idle', 7, 1.8, 1.2);
}
// the thing reaches Ava: the pill counts it and, for a new one, she says what she thinks of it
function land() {
  const { f, n, nw } = fx, a = spot(); fx = null;
  if (nw && T.unseen === f.id) { T.unseen = ''; save(); }
  view.dotAt = clock; view.digs = T.stage === view.stage ? T.stageDigs : DIGS;
  for (let i = 0; i < 8; i++) { const q = Math.PI * 2 * i / 8; dust.push({ x: a.x, y: a.y - a.h * 0.6, vx: Math.cos(q) * 70, vy: Math.sin(q) * 70, t: 0, max: 0.5, size: 2.2, col: nw ? PAL[1] : '#FFFFFF' }); }
  let wait = 0.5;
  talk = [];
  if (nw) { say(f.line, 2.8, 0, f.img); wait = 3; } else if (n === FAV) { say('Тепер це улюблене!', 2.6, 0, f.img); wait = 2.8; }
  if (T.stage !== view.stage) trek = { t0: clock + wait, dur: REDUCED ? 0 : 1.4, from: view.stage, to: T.stage, off: false };
}
// she is already picking up the next piece: the find does not stay in the way
function hurry() { if (fx) { const t = clock - fx.t0; if (t > POP + 0.35 && t < HOLD) fx.t0 = clock - HOLD; } }
function arrive() {
  const p = PLACES[trek.to]; view = { stage: trek.to, digs: T.stage === trek.to ? T.stageDigs : 0, dotAt: -9 }; trek = null;
  say(p.go, 2.2, 0.1);
}
function tick() {
  const t = PG.now, dt = lastNow == null ? 0 : clamp(t - lastNow, 0, 0.1); lastNow = t;
  if (G.state !== 'puzzle' || G.arenaVis > 0.5) return;
  for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.t += dt; if (p.t >= p.max) { dust.splice(i, 1); continue; } p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  if (G.pendingRush) return;
  clock += dt;
  acts = acts.filter(a => clock < a.to); talk = talk.filter(a => clock < a.to);
  if (fx && !fx.popped && clock - fx.t0 > POP + 0.1) { fx.popped = true; if (fx.nw) { PG.sfx.coin(); PG.buzz(PG.HAP.success); } else PG.sfx.candy(); }
  if (fx && clock - fx.t0 >= LAND) land();
  if (trek && clock >= trek.t0) {
    if (!trek.off) { trek.off = true; talk = []; act('run', 9, trek.dur); }
    if (clock >= trek.t0 + trek.dur) arrive();
  }
  if (G.bury && !fx && G.placements - G.bury.at >= 8 && clock - sniffAt > 10) { sniffAt = clock; act('sniff', 2, 2); }
}

/* ================= drawing: the place ================= */
// Composed once per place and screen size (picture plus wash) and then only blitted.
const boards = new Map();
let ground = null; // the strip under the home indicator, outside the game canvas, continues the same picture
function backdrop(stage) {
  const c = PG.ctx.canvas, W = PG.W, H = PG.H, inset = ground ? ground.offsetHeight : 0, key = `${stage}:${c.width}:${c.height}:${inset}`;
  let b = boards.get(key); if (b) return b;
  const im = PG.sprite(PLACES[stage].bg); if (!im) return null;
  if (boards.size > 2) boards.delete(boards.keys().next().value);
  const k = c.width / W, FH = H + inset;
  b = document.createElement('canvas'); b.width = c.width; b.height = Math.ceil(FH * k);
  const x = b.getContext('2d'); x.scale(k, k); x.imageSmoothingQuality = 'high';
  const s = Math.max(FH / im.naturalHeight, W / im.naturalWidth), w = im.naturalWidth * s, h = im.naturalHeight * s;
  x.drawImage(im, (W - w) / 2, FH - h, w, h);
  const t = PG.layout.tray, g = x.createLinearGradient(0, 0, 0, FH), at = y => clamp(y / FH, 0, 1);
  g.addColorStop(0, rgba(FIELD, 0.95)); g.addColorStop(at(t.y * 0.2), rgba(FIELD, 0.86)); g.addColorStop(at(t.y), rgba(FIELD, 0.84));
  g.addColorStop(at(t.y + t.h / 2), rgba(FIELD, 0.7)); g.addColorStop(at(t.y + t.h), rgba(FIELD, 0.45)); g.addColorStop(at(H), rgba(FIELD, 0.1));
  x.fillStyle = g; x.fillRect(0, 0, W, FH);
  b.at = PG.now;
  boards.set(key, b); return b;
}
let strip = '';
function drawGround(b, stage) {
  if (!ground || !ground.offsetHeight) return;
  const show = !!b && on() && G.boardVisible && (G.state === 'puzzle' || G.state === 'arcade'), key = show ? stage + ':' + b.width + ':' + b.height : '';
  if (key === strip) return;
  strip = key; ground.style.opacity = show ? 1 : 0; if (!show) return;
  const top = PG.ctx.canvas.height; ground.width = b.width; ground.height = Math.max(1, b.height - top);
  ground.getContext('2d').drawImage(b, 0, -top);
}
const trekK = () => trek && trek.off && trek.dur ? clamp((clock - trek.t0) / trek.dur, 0, 1) : 0;
function drawBack() {
  tick();
  if (!on() || !G.boardVisible || G.state === 'ad') { drawGround(null); return; }
  const ctx = PG.ctx, b = backdrop(view.stage), k = trekK();
  if (T.stage !== view.stage) backdrop(T.stage); // ready before the walk starts
  const paint = (q, a) => { if (!q || a <= 0) return; ctx.globalAlpha = a; ctx.drawImage(q, 0, 0, q.width, ctx.canvas.height, 0, 0, PG.W, PG.H); ctx.globalAlpha = 1; };
  if (b) paint(b, REDUCED ? 1 : clamp((PG.now - b.at) / 0.4, 0, 1));
  if (k > 0) paint(backdrop(trek.to), easeInOut(clamp((k - 0.07) / 0.86, 0, 1)));
  drawGround(k > 0.5 ? backdrop(trek.to) : b, k > 0.5 ? trek.to : view.stage);
}

/* ================= drawing: the buried thing ================= */
const shades = {};
function shade(f) {
  if (shades[f.id]) return shades[f.id];
  const im = PG.sprite(f.img); if (!im) return null;
  const s = 120 / Math.max(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
  // one grey-blue tone with a hint of the thing's own shading, or a ball would look like a grey dot of the puzzle
  const x = c.getContext('2d'), all = () => x.fillRect(0, 0, c.width, c.height), draw = () => x.drawImage(im, 0, 0, c.width, c.height);
  draw(); x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; all();
  x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(154,168,188,0.62)'; all();
  x.globalCompositeOperation = 'destination-in'; draw();
  return (shades[f.id] = c);
}
function star(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a + Math.PI / 4) * r * 0.3, y + Math.sin(a + Math.PI / 4) * r * 0.3); }
  ctx.closePath(); ctx.fill();
}
function drawUnder() {
  const b = G.bury; if (!on() || !b || G.grid[b.r][b.c] >= 0) return;
  const im = shade(BY[b.id]); if (!im) return;
  const ctx = PG.ctx, [x, y] = PG.cellCenter(b.r, b.c), cs = PG.layout.board.cell, k = cs * shadeSize(BY[b.id]) / Math.max(im.width, im.height);
  ctx.globalAlpha = 0.5; ctx.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); ctx.globalAlpha = 1;
}
function drawOver() {
  const b = G.bury; if (!on() || !b) return;
  const ctx = PG.ctx, [x, y] = PG.cellCenter(b.r, b.c), cs = PG.layout.board.cell, t = REDUCED ? 0 : PG.now;
  if (!have()) { // the first time a ring shows which cell Ava means
    const q = REDUCED ? 0.4 : (t * 0.8) % 1; ctx.strokeStyle = rgba(PAL[1], 0.9 * (1 - q)); ctx.lineWidth = 2.5; circle(x, y, cs * (0.42 + 0.3 * q)); ctx.stroke();
  }
  if (G.grid[b.r][b.c] >= 0) { // the dot itself stays exactly as it is, only a ring around it remembers the place
    const n = 9, R = cs * 0.44;
    ctx.strokeStyle = rgba(SOFT, 0.7); ctx.lineWidth = 2; ctx.lineCap = 'butt';
    ctx.setLineDash([Math.PI * 2 * R / n * 0.6, Math.PI * 2 * R / n * 0.4]); ctx.lineDashOffset = -t * 5; circle(x, y, R); ctx.stroke(); ctx.setLineDash([]);
  } else if (b.nw) for (const [dx, dy, o] of [[-0.32, -0.3, 0], [0.33, 0.24, 1.3]]) {
    const q = REDUCED ? 0.7 : Math.max(0, Math.sin(t * 2.4 + o * 2)); if (q > 0.02) star(ctx, x + dx * cs, y + dy * cs, cs * 0.15 * q, PAL[1]);
  }
}

/* ================= drawing: Ava, the pill, the bubble ================= */
function spot() {
  const L = PG.layout, t = L.tray, y = Math.min(PG.H - 14, t.y + t.h + 38);
  const h = clamp(y - (t.y + t.h / 2 + 1.5 * L.trayCell) - 6, 48, 78);
  return { x: L.board.x + 28, y, h, size: h / 1.68 };
}
let nudge = 0;
function poseNow() {
  let top = null; for (const a of acts) if (clock >= a.from && clock < a.to && (!top || a.pri >= top.pri)) top = a;
  if (top) return top.pose;
  if (clock - touchAt > 25) return 'sleep';
  return PG.boardFill() >= 0.62 ? 'stand' : 'sit';
}
function drawAva() {
  if (!on() || !G.boardVisible || G.state === 'ad') return;
  const vis = 1 - G.arenaVis; if (vis <= 0.01) return;
  const ctx = PG.ctx, a = spot(), k = trekK();
  let x = a.x, pose = poseNow();
  if (pose === 'run') { const W = PG.W + 60; x = k < 0.5 ? lerp(a.x, W, easeInOut(k * 2)) : lerp(-60, a.x, easeOutCubic(k * 2 - 1)); }
  ctx.save(); ctx.globalAlpha = vis;
  PG.ava.draw(ctx, x, a.y, a.size, { pose, t: PG.now });
  if (pose === 'run' && !REDUCED) { ctx.restore(); return; }
  nudge += ((pose === 'sniff' || pose === 'dig' ? 24 : 0) - nudge) * 0.18; // her nose reaches further when she sniffs
  const says = talk.find(q => clock >= q.from), left = a.x + a.h * 0.34 + 12 + (REDUCED ? 0 : nudge);
  if (says) drawBubble(ctx, says, left, a.y - 4); else drawPill(ctx, left, a.y - 4);
  ctx.restore();
}
function soft(ctx) { ctx.shadowColor = 'rgba(39,48,63,0.16)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; }
function drawPill(ctx, x, bottom) {
  const h = 22, y = bottom - h, name = PLACES[view.stage].title;
  ctx.font = `900 12px ${FB}`; const tw = ctx.measureText(name).width, w = 12 + tw + 10 + DIGS * 12 - 4 + 11;
  ctx.save(); soft(ctx); ctx.fillStyle = 'rgba(255,255,255,0.88)'; rrect(x, y, w, h, 11); ctx.fill(); ctx.restore();
  txt(name, x + 12, y + h / 2 + 0.5, 12, SOFT, { font: FB, weight: 900, align: 'left' });
  for (let i = 0; i < DIGS; i++) {
    const cx = x + 12 + tw + 10 + 4 + i * 12, got = i < view.digs, q = got && i === view.digs - 1 ? clamp((clock - view.dotAt) / 0.4, 0, 1) : 1;
    ctx.fillStyle = got ? PAL[2] : '#D3DAE4'; circle(cx, y + h / 2, 4 * (q < 1 ? easeOutBack(q) : 1)); ctx.fill();
  }
}
function drawBubble(ctx, s, x, bottom) {
  const h = 32, y = bottom - h, ico = s.img ? 28 : 0, k = REDUCED ? 1 : easeOutBack(clamp((clock - s.from) / 0.25, 0, 1)) * clamp((s.to - clock) / 0.15, 0, 1);
  if (k <= 0.01) return;
  ctx.font = `800 13px ${FB}`; const max = PG.W - 12 - x, tw = Math.min(ctx.measureText(s.text).width, max - ico - 24), w = tw + ico + 24;
  ctx.save(); ctx.translate(x - 4, bottom - 12); ctx.scale(k, k); ctx.translate(-(x - 4), -(bottom - 12));
  ctx.save(); soft(ctx); ctx.fillStyle = CARD; rrect(x, y, w, h, 16); ctx.fill(); ctx.restore();
  ctx.fillStyle = CARD; ctx.beginPath(); ctx.moveTo(x + 7, y + 11); ctx.lineTo(x - 7, y + 16); ctx.lineTo(x + 5, y + 23); ctx.closePath(); ctx.fill();
  if (ico) { const im = PG.sprite(s.img); if (im) { const q = 23 / Math.max(im.naturalWidth, im.naturalHeight); ctx.drawImage(im, x + 23 - im.naturalWidth * q / 2, y + h / 2 - im.naturalHeight * q / 2, im.naturalWidth * q, im.naturalHeight * q); } }
  txt(s.text, x + 12 + ico, y + h / 2 + 0.5, 13, INK, { font: FB, weight: 800, align: 'left', max: tw + 1 });
  ctx.restore();
}

/* ================= drawing: the find itself ================= */
function label(ctx, s, x, y, size, col) {
  const b = PG.layout.board, max = b.cell * 5; let w;
  for (;; size--) { ctx.font = `800 ${size}px ${FD}`; w = ctx.measureText(s).width; if (w <= max || size <= 13) break; } // a long name must not cover half the board
  x = clamp(x, b.x + w / 2 + 4, b.x + b.s - w / 2 - 4);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function drawFx() {
  if (!on() || G.state === 'ad') return;
  const ctx = PG.ctx, vis = 1 - G.arenaVis; if (vis <= 0.01) return;
  for (const p of dust) { ctx.globalAlpha = vis * Math.max(0, 1 - p.t / p.max); ctx.fillStyle = p.col; circle(p.x, p.y, p.size); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (!fx) return;
  const t = clock - fx.t0, cs = PG.layout.board.cell, b = PG.layout.board; if (t < POP) return;
  const big = cs * 1.35, pop = REDUCED ? 1 : easeOutBack(clamp((t - POP) / 0.35, 0, 1)), y0 = clamp(fx.y - cs * 0.2, b.y + cs * 0.9, b.y + b.s - cs * 1.75);
  let x = clamp(fx.x, b.x + big / 2, b.x + b.s - big / 2), y = lerp(fx.y, y0, clamp(pop, 0, 1)), h = big * pop;
  ctx.save(); ctx.globalAlpha = vis;
  if (t < HOLD) {
    // a white disc of its own size lifts it off the points; the dots around keep their colour
    ctx.globalAlpha = vis * clamp(pop, 0, 1) * 0.92; ctx.fillStyle = CARD; circle(x, y, cs * 0.6); ctx.fill(); ctx.globalAlpha = vis;
  } else {
    const a = spot(), k = easeInOut(clamp((t - HOLD) / (FLY || 1), 0, 1)), x1 = a.x + a.h * 0.12, y1 = a.y - a.h * 0.55;
    y = lerp(y, y1, k) - Math.sin(k * Math.PI) * 46; x = lerp(x, x1, k); h = lerp(big, a.h * 0.38, k);
  }
  const im = PG.sprite(fx.f.img);
  if (im) { const q = h / Math.max(im.naturalWidth, im.naturalHeight); ctx.drawImage(im, x - im.naturalWidth * q / 2, y - im.naturalHeight * q / 2, im.naturalWidth * q, im.naturalHeight * q); }
  if (t < HOLD + 0.15 && t > POP + 0.15) {
    ctx.globalAlpha = vis * clamp((t - POP - 0.15) / 0.12, 0, 1) * clamp((HOLD + 0.15 - t) / 0.15, 0, 1);
    const ly = y0 + big * 0.5 + 12;
    if (fx.nw) { label(ctx, fx.f.name, x, ly, 18, '#178A75'); label(ctx, 'НОВЕ!', x, ly + 19, 13, '#C98308'); }
    else label(ctx, `${fx.f.name} ×${fx.n}`, x, ly, 16, '#C98308');
  }
  ctx.restore();
}

/* ================= the shelf ================= */
let shelfFrom = 'menu';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pic = (src, cls) => { const i = el('img', cls); i.src = `${src}?v=${PG.BUILD}`; i.alt = ''; i.draggable = false; return i; };
const total = FINDS.length;
function headLine() {
  const n = have(); if (!n) return 'Полиця поки порожня. Перша знахідка вже закопана на полі.';
  const fav = FINDS.reduce((a, f) => (T.found[f.id] || 0) > (a ? T.found[a.id] : 1) ? f : a, null);
  const all = n === total ? 'Усі скарби зібрано! ' : '';
  return all + (fav ? `Улюблене: ${fav.name} ×${T.found[fav.id]}` : 'Щойно Ава щось викопає, воно лягає сюди.');
}
function shelfLine(f) {
  const s = $('shelfLine'), got = !!T.found[f.id]; s.textContent = '';
  s.append(pic(f.img, got ? '' : 'dark'), el('b', '', got ? f.name : 'Ще не знайшли'), el('span', '', got ? f.line : `Закопано десь ${PLACES[f.place].where}.`));
  s.hidden = false; s.classList.remove('in'); void s.offsetWidth; s.classList.add('in');
}
function renderShelf() {
  $('shelfMeta').textContent = `${have()}/${total}`; $('shelfHead').textContent = headLine(); $('shelfLine').hidden = true;
  const box = $('shelfBox'); box.textContent = '';
  PLACES.forEach((p, i) => {
    const h = el('p', 'place'), n = have(i); h.style.backgroundImage = `url(${p.bg}?v=${PG.BUILD})`; h.classList.add(p.id);
    h.append(el('b', '', p.title), el('span', '', `${n}/8`)); box.append(h);
    const g = el('div', 'finds');
    for (const f of FINDS) if (f.place === i) {
      const n = T.found[f.id] || 0, b = el('button', 'find' + (n ? ' got' : '')); b.type = 'button';
      b.setAttribute('aria-label', n ? f.name : 'Ще не знайшли');
      b.append(pic(f.img), el('b', '', n ? f.name : '?'));
      if (n > 1) b.append(el('em', '', '×' + n));
      if (n >= FAV) b.append(el('i', '', '★'));
      b.addEventListener('click', () => { PG.sfx.pick(); PG.buzz(PG.HAP.tick); const w = box.querySelector('.on'); if (w) w.classList.remove('on'); b.classList.add('on'); shelfLine(f); });
      g.append(b);
    }
    box.append(g);
  });
}
function openShelf(from) {
  shelfFrom = from; renderShelf(); PG.sfx.pop(); PG.showOverlay('shelf'); $('shelfBox').parentNode.scrollTop = 0;
  PG.log('shelf_open', { from, have: have() });
}
function closeShelf() {
  PG.sfx.back(); PG.showOverlay(shelfFrom);
  if (shelfFrom === 'menu' && PG.updateReady) PG.applyUpdate();
}
$('btnShelf').addEventListener('click', () => openShelf('menu'));
$('pauseShelf').addEventListener('click', () => openShelf('pause'));
$('shelfBack').addEventListener('click', closeShelf);
ground = $('ground');

/* ================= hooks ================= */
PG.hooks.trip = {
  run() { // a puzzle board is ready
    sync();
    if (buryIfDue() && !have()) say('Щось закопано! Очисти ту клітинку', 7, 1.2);
  },
  resumed(s) { // the saved run is back on the board
    const b = s.bury, ok = b && isInt(b.r, 0, 8) && isInt(b.c, 0, 8) && BY[b.id] && typeof b.at === 'number' && b.at <= s.placements;
    if (typeof s.buryNext === 'number' && isFinite(s.buryNext)) G.buryNext = s.buryNext;
    const told = BY[T.unseen]; // found, but the app was closed before she saw it
    G.bury = ok ? { r: b.r, c: b.c, id: b.id, at: b.at, nw: !T.found[b.id] } : null;
    if (!ok && b) G.buryNext = s.placements;
    this.run(); PG.saveRun(); // or the next reload would bury it somewhere else
    if (told) { T.unseen = ''; save(); say(told.line, 3, 0.8, told.img); act('hop', 7, 1.6, 0.8); }
  },
  cleared(cells, how) {
    if (!on()) return;
    if (how.k >= 2 || how.streak >= 2 || how.mono) act('hop', 5, 1.2); else act('idle', 4, 0.8);
    if (G.bury && cells.has(G.bury.r * 9 + G.bury.c)) dig(how.chain ? 'chain' : 'clear');
  },
  placed() {
    if (!on()) return;
    if (G.bury && G.placements - G.bury.at >= (have() ? 16 : 8)) dig('ava');
    buryIfDue();
  },
  record() { act('hop', 6, 2.5); },
  stuck() { if (on()) act('scared', 3, 1.2); },
  touch() { touchAt = clock; hurry(); },
  drawBack, drawUnder, drawOver, drawAva, drawFx
};
PG.trip = {
  openShelf, total, have,
  get place() { return PLACES[T.stage].title; }
};
window.__poly.trip = { T, FINDS, PLACES, need, buryIfDue, dig, spot, sync, view: () => view, clock: () => clock, fx: () => fx, talk: () => talk, hurry, shadeSize };
})();
