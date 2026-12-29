// PolyGame levels: the level path (goals + moves), the map, the library, menus and dev URL shortcuts.
// ?arcade=<id>[&level=N]  ?ad=<id>  ?lvl=N  ?endless  open a game directly (used for testing modules).
(function () {
'use strict';
const PG = window.PG;
const { G, store, $, showOverlay } = PG;

/* ================= level definitions ================= */
// Arcade nodes rotate through the games in this order (missing modules are skipped).
const ARC_ORDER = ['spike', 'stack', 'knife', 'zigzag', 'colorswitch', 'flappy', 'timber', 'foodhunt'];
const HAND = [
  { title: 'Перші лінії', moves: 10, goals: [{ t: 'lines', n: 2 }], seed: 'rows', tray: [['XXX'], ['XXX'], ['XX', 'XX']], tip: 'Перетягуй фігури на поле. Заповни 2 рядки або стовпці, і вони зникнуть.' },
  { title: 'Квадрати 3×3', moves: 12, goals: [{ t: 'boxes', n: 2 }], seed: 'boxes', tray: [['X', 'X', 'X'], ['X', 'X', 'X'], ['X']], tip: 'Заповнений квадрат 3×3 теж зникає.' },
  { title: 'Червоні точки', moves: 12, energy: 4, goals: [{ t: 'color', c: 0, n: 10 }], seed: 'pairs', tip: 'Веди пальцем по сусідніх точках одного кольору: вони лопаються за 1 ⚡.' },
  { kind: 'arcade', game: 'avawalk' },
  { title: 'Петля', moves: 14, energy: 3, goals: [{ t: 'loops', n: 1 }, { t: 'lines', n: 2 }], seed: 'square', tip: 'Замкни петлю з чотирьох точок одного кольору — зникне весь цей колір. Потім заповни 2 рядки або стовпці.' },
  { title: 'Перше судоку', sudoku: true, moves: 14, goals: [{ t: 'boxes', n: 1 }], seed: 'sudoku:b1', tip: 'На кожній кульці є цифра. Став фігури так, щоб цифри не повторювались у рядку, стовпці й квадраті 3×3. Заповни один квадрат 3×3 до кінця.' },
  { title: 'Два кольори', moves: 22, energy: 4, goals: [{ t: 'color', c: 1, n: 10 }, { t: 'color', c: 2, n: 10 }], seed: 'random' },
  { kind: 'arcade', game: 'stack' },
  { title: 'Судоку-лінії', sudoku: true, moves: 18, goals: [{ t: 'lines', n: 2 }], seed: 'sudoku:r2', tip: 'Добудуй рядки: у повному рядку судоку є всі цифри 1–9.' },
  { title: 'Рахунок', moves: 20, goals: [{ t: 'score', n: 300 }], seed: 'random', tip: 'Очищення кілька ходів підряд множать очки.' },
  { kind: 'arcade', game: 'knife' },
  { title: 'Судоку-квадрати', sudoku: true, moves: 24, goals: [{ t: 'boxes', n: 2 }], seed: 'sudoku:b2' },
  { title: 'Петлі', moves: 20, energy: 4, goals: [{ t: 'loops', n: 2 }, { t: 'color', c: 3, n: 12 }], seed: 'random' },
  { kind: 'arcade', game: 'zigzag' },
  { title: 'Велике судоку', sudoku: true, moves: 24, goals: [{ t: 'boxes', n: 1 }, { t: 'lines', n: 2 }], seed: 'sudoku:m3' }
];
function availableArcade() {
  const all = PG.arcade.list().filter(d => d.path !== false).map(d => d.id);
  return ARC_ORDER.filter(id => all.includes(id)).concat(all.filter(id => !ARC_ORDER.includes(id)));
}
function seeded(n) { let s = (n * 7919) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
// After the hand-made start, levels cycle: colour puzzle, sudoku puzzle, arcade — a little harder every lap.
function generated(n, noArcade) {
  const k = n - HAND.length, lap = Math.floor((k - 1) / 3), cyc = (k - 1) % 3, rng = seeded(n);
  if (cyc === 2 && !noArcade) { const ids = availableArcade(); if (ids.length) return { kind: 'arcade', game: ids[(lap + 4) % ids.length] }; }
  const step = Math.min(lap, 7); // goals stop growing here: past this point a longer list of the same is a chore, not a challenge
  if (cyc === 1) {
    // sudoku lines are the hardest goal on the path (one player needed six tries at level 20): fewer of them, more moves
    const n = Math.min(2 + Math.floor(step / 3), 4), v = lap % 3, nl = v === 1 ? Math.min(n, 2 + Math.floor(step / 5)) : n;
    const goals = v === 0 ? [{ t: 'boxes', n }] : v === 1 ? [{ t: 'lines', n: nl }] : [{ t: 'boxes', n: 1 }, { t: 'lines', n: Math.max(1, nl - 1) }];
    return { title: 'Судоку', sudoku: true, moves: 16 + n * 5, goals, seed: `sudoku:${v === 0 ? 'b' : v === 1 ? 'l' : 'm'}${n}` };
  }
  const c1 = Math.floor(rng() * 4), c2 = (c1 + 1 + Math.floor(rng() * 3)) % 4;
  const kinds = [
    [{ t: 'color', c: c1, n: 12 + step * 2 }, { t: 'lines', n: 2 + step }],
    [{ t: 'loops', n: 1 + Math.floor(step / 2) }, { t: 'color', c: c2, n: 10 + step * 2 }],
    [{ t: 'boxes', n: 2 + step }, { t: 'color', c: c1, n: 10 + step * 2 }],
    [{ t: 'score', n: Math.round((18 + step * 2) * 1.7) * 10 }]
  ];
  return { title: 'Завдання', moves: 22 + step * 2, energy: 4, goals: kinds[lap % kinds.length], seed: step > 2 ? 'dense' : 'random' };
}
function levelDef(n) {
  let d = n <= HAND.length ? HAND[n - 1] : generated(n);
  if (d.kind === 'arcade' && !PG.arcade.get(d.game)) {
    const ids = availableArcade();
    d = ids.length ? Object.assign({}, d, { game: ids[n % ids.length] }) : generated(n, true);
  }
  // a path node keeps its own difficulty: first meeting with a game is level 1, the next one level 2 and so on
  if (d.kind === 'arcade') d = Object.assign({ level: nodeLevel(n, d.game) }, d);
  return Object.assign({ kind: 'puzzle', energy: 3 }, d);
}
const NODE_MAX = 8;
const nodeGames = []; // game of every arcade node so far, by path level
function nodeLevel(n, game) {
  for (let i = nodeGames.length; i < n; i++) { const d = i < HAND.length ? HAND[i] : generated(i + 1); nodeGames[i] = d.kind === 'arcade' ? d.game : ''; }
  let c = 1;
  for (let i = 0; i < n - 1; i++) if (nodeGames[i] === game) c++;
  return Math.min(c, NODE_MAX);
}
const COLOR_NAMES = ['червоних', 'жовтих', 'зелених', 'фіолетових'];
function goalText(g, have) {
  const h = have == null ? '' : `${Math.min(have, g.n)}/`;
  switch (g.t) {
    case 'color': return `${COLOR_NAMES[g.c]} точок ${h}${g.n}`;
    case 'lines': return `ліній ${h}${g.n}`;
    case 'boxes': return `квадратів ${h}${g.n}`;
    case 'loops': return `петель ${h}${g.n}`;
    case 'sudoku': return `судоку ${h}${g.n}`;
    case 'score': return `очок ${h}${g.n}`;
  }
  return '';
}

/* ================= progress ================= */
function prog() {
  const p = store.get('polygame.path', null);
  return p && typeof p === 'object' && p.stars ? p : { unlocked: 1, stars: {} };
}
const saveProg = p => store.set('polygame.path', p);
const tries = n => { const p = prog(); return (p.fails && Number(p.fails[n])) || 0; }; // lost tries at a level not passed yet
const totalStars = p => Object.values(p.stars).reduce((s, v) => s + (Number(v) || 0), 0);
function takeBonusEnergy() { const b = Number(store.get('polygame.bonusE', 0)) || 0; store.set('polygame.bonusE', 0); return b; }

/* ================= level flow ================= */
function startLevel(n) {
  const def = levelDef(n);
  showOverlay(null);
  if (def.kind === 'arcade') {
    G.mode = 'solo'; G.boardVisible = false; G.toast = null;
    G.lvl = { n, def, arcade: true, goals: [], movesLeft: 0, done: false, t0: Date.now() };
    PG.log('level_start', { n, kind: 'arcade', game: def.game });
    PG.startArcade(def.game, { from: 'level', level: def.level, onDone: res => {
      if (res.missing || res.broken) { finishLevel(n, true, 1, { arcade: true, skipped: true }); return; }
      if (res.eGain) store.set('polygame.bonusE', (Number(store.get('polygame.bonusE', 0)) || 0) + res.eGain);
      // games with stars of their own give them; elsewhere the stars tell how many tries it took
      finishLevel(n, res.won, res.won ? res.stars || Math.max(1, 3 - tries(n)) : 0, { arcade: true, reason: 'arcade', goal: res.goal, progress: res.progress, bones: res.bGain });
    } });
    return;
  }
  const lvl = { n, def, movesLeft: def.moves, goals: def.goals.map(g => Object.assign({}, g, { have: 0 })), intro: true, introAt: PG.now, done: false, revived: false, t0: Date.now() };
  PG.newPuzzle({ mode: 'level', sudoku: def.sudoku, seed: def.seed, tray: def.tray, energy: def.energy + takeBonusEnergy(), lvl });
  PG.log('level_start', { n, kind: 'puzzle', sudoku: !!def.sudoku, moves: def.moves, goals: def.goals });
}
PG.hooks.levelWon = () => {
  const lv = G.lvl; if (!lv) return;
  const bonus = Math.max(0, lv.movesLeft) * 40;
  G.score += bonus;
  const frac = lv.movesLeft / lv.def.moves;
  finishLevel(lv.n, true, frac >= 0.35 ? 3 : frac >= 0.15 ? 2 : 1, { bonus });
};
PG.hooks.levelFailed = reason => { const lv = G.lvl; if (lv) finishLevel(lv.n, false, 0, { reason }); };
function finishLevel(n, won, stars, info) {
  const p = prog(), lv = G.lvl;
  if (won) {
    p.unlocked = Math.max(p.unlocked, n + 1);
    p.stars[n] = Math.max(Number(p.stars[n]) || 0, stars);
    if (p.fails) delete p.fails[n];
    saveProg(p);
    PG.sfx.win(); PG.confetti(70); PG.buzz(PG.HAP.success);
    if (!info.arcade) PG.wallet.add(stars >= 3 ? 2 : 1); // arcade nodes are paid by the arcade host already
  } else { p.fails = Object.assign({}, p.fails, { [n]: tries(n) + 1 }); saveProg(p); }
  PG.log('level_end', {
    n, won, stars, reason: info.reason || '', arcade: !!info.arcade, score: G.score,
    movesLeft: lv ? lv.movesLeft : 0, revived: lv ? !!lv.revived : false,
    goals: lv && lv.goals ? lv.goals.map(g => ({ t: g.t, c: g.c, n: g.n, have: g.t === 'score' ? G.score : g.have })) : [],
    sec: lv ? Math.round((Date.now() - lv.t0) / 1000) : 0
  });
  PG.LOG.flush();
  G.state = 'lvlend';
  setTimeout(() => showLevelEnd(n, won, stars, info), won ? 700 : 250);
}
function showLevelEnd(n, won, stars, info) {
  const lv = G.lvl;
  $('leEyebrow').textContent = `Рівень ${n}`;
  $('leStars').innerHTML = won ? [1, 2, 3].map(i => i <= stars ? '★' : '<span class="off">★</span>').join('') : '';
  $('leStars').hidden = !won;
  $('leTitle').textContent = won ? (stars === 3 ? 'Ідеально!' : 'Пройдено!') : info.reason === 'moves' ? 'Ходи скінчились' : info.reason === 'stuck' ? 'Фігури не влазять' : 'Майже вийшло';
  if (won) $('leInfo').textContent = info.arcade ? (info.bones ? `Кісточки: +${info.bones} 🦴` : 'Аркадний рівень пройдено') : `Очки: ${G.score}${info.bonus ? ` · за ходи, що лишились: +${info.bonus}` : ''}`;
  else if (info.arcade) $('leInfo').textContent = info.goal ? (info.goal.count === 1 ? `Ціль: 1 ${info.goal.unit}` : `Зроблено ${Math.min(info.progress || 0, info.goal.count)} з ${info.goal.count} ${info.goal.of || info.goal.unit}`) : 'Спробуй ще раз!';
  else $('leInfo').textContent = 'Зроблено: ' + lv.goals.map(g => goalText(g, g.t === 'score' ? G.score : g.have)).join(' · ');
  $('leNext').hidden = !won;
  $('leRevive').hidden = won || info.arcade || !lv || lv.revived || !PG.ads.size();
  $('leAd').hidden = !won || n % 2 !== 0 || !PG.ads.size();
  // a level that will not give in can be walked around: arcade reflexes sooner, puzzles a little later
  $('leSkip').hidden = won || n < prog().unlocked || tries(n) < (info.arcade ? 2 : 3);
  $('leRetry').textContent = won ? 'Зіграти ще раз' : 'Спробувати знову';
  $('leRetry').className = won ? 'btn ghost' : 'btn';
  $('lvlend').dataset.n = n;
  showOverlay('lvlend');
  G.state = 'lvlend';
}
$('leNext').addEventListener('click', () => {
  PG.sfx.pick(); startLevel(ended() + 1);
});
const ended = () => Number($('lvlend').dataset.n) || 1;
// after every second level she may play an "ad" for energy; nobody has to
$('leAd').addEventListener('click', () => {
  const next = ended() + 1;
  showOverlay(null); G.state = 'map'; G.boardVisible = false;
  const shown = PG.showAd(null, { reason: 'break', closeAfter: 0, reward: { label: '+2 ⚡ на наступний рівень', fn: () => store.set('polygame.bonusE', (Number(store.get('polygame.bonusE', 0)) || 0) + 2) }, onDone: () => startLevel(next) });
  if (!shown) startLevel(next);
});
$('leSkip').addEventListener('click', () => {
  const n = ended(), p = prog();
  p.unlocked = Math.max(p.unlocked, n + 1); saveProg(p);
  PG.log('level_skip', { n }); PG.sfx.pick(); startLevel(n + 1);
});
$('leRetry').addEventListener('click', () => startLevel(Number($('lvlend').dataset.n) || 1));
$('leMap').addEventListener('click', () => openMap());
$('leRevive').addEventListener('click', () => {
  const lv = G.lvl; if (!lv) return;
  showOverlay(null); G.state = 'puzzle';
  const shown = PG.showAd(null, {
    reason: 'revive', reward: { moves: 5, energy: 2 },
    onDone: ({ won }) => {
      if (won) {
        // +5 moves and +2 energy are already paid by the ad host; a fresh tray gives a stuck board new options
        lv.revived = true; lv.done = false; G.state = 'puzzle'; G.busyUntil = PG.now + 0.3; G.toast = null;
        PG.refillTray();
        PG.log('level_revive', { n: lv.n });
      } else { lv.revived = true; showLevelEnd(lv.n, false, 0, { reason: 'moves' }); }
    }
  });
  if (!shown) showLevelEnd(lv.n, false, 0, { reason: 'moves' });
});

/* ================= endless ================= */
function startEndless() {
  showOverlay(null);
  PG.newPuzzle({ mode: 'endless', seed: 'endless' });
  PG.clearRun(); // the run before this one was given up
  PG.log('game_start', { g: G.gameNo, from: 'menu' });
}
function continueEndless() { showOverlay(null); if (!PG.resumeRun()) startEndless(); }
$('again').addEventListener('click', () => startEndless());
$('overMenu').addEventListener('click', () => goMenu());

/* ================= map ================= */
const KIND_COLORS = { puzzle: 'var(--coral)', sudoku: 'var(--teal)', arcade: 'var(--violet)' };
function openMap() {
  const p = prog(), list = $('mapList');
  const total = Math.max(p.unlocked + 9, 24);
  list.innerHTML = '';
  let current = null;
  for (let n = 1; n <= total; n++) {
    const d = levelDef(n), kind = d.kind === 'arcade' ? 'arcade' : d.sudoku ? 'sudoku' : 'puzzle';
    const li = document.createElement('li');
    li.style.setProperty('--off', ['0px', '-64px', '0px', '64px'][n % 4]);
    const b = document.createElement('button');
    b.type = 'button';
    const locked = n > p.unlocked, st = Number(p.stars[n]) || 0;
    b.className = 'node' + (locked ? ' locked' : '') + (n === p.unlocked ? ' current' : '');
    const game = d.kind === 'arcade' ? PG.arcade.get(d.game) : null;
    const label = game ? game.title : kind === 'sudoku' ? 'Судоку' : 'Пазл';
    b.innerHTML = `<span class="disc" style="--c:${game && game.accent ? game.accent : KIND_COLORS[kind]}">${n}</span><span class="kind">${label}</span><span class="st">${[1, 2, 3].map(i => i <= st ? '★' : '<span class="off">★</span>').join('')}</span>`;
    b.setAttribute('aria-label', `Рівень ${n}, ${label}${locked ? ', закрито' : `, зірок: ${st}`}`);
    if (!locked) b.addEventListener('click', () => { PG.sfx.pick(); startLevel(n); });
    else b.disabled = true;
    li.appendChild(b); list.appendChild(li);
    if (n === p.unlocked) current = li;
  }
  $('mapStars').textContent = `★ ${totalStars(p)}`;
  showOverlay('map'); G.state = 'map'; G.boardVisible = false;
  if (current) requestAnimationFrame(() => current.scrollIntoView({ block: 'center' }));
  PG.log('map_open', { unlocked: p.unlocked, stars: totalStars(p) });
}
$('mapBack').addEventListener('click', () => goMenu());

/* ================= library ================= */
// game icons: each module's own icon() drawn once into a small canvas, falling back to the first letter
const ICONS = {};
function iconFor(d) {
  if (ICONS[d.id]) return ICONS[d.id];
  if (typeof d.icon !== 'function') return null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d');
    let ok = true;
    PG.withCtx(x, () => d.icon(x, 48, 50, 30)); // the shared helpers draw on the icon canvas meanwhile
    // an empty canvas means the art was still loading
    const px = x.getImageData(0, 0, 96, 96).data; ok = false; for (let i = 3; i < px.length; i += 16) if (px[i]) { ok = true; break; }
    if (!ok) return null;
    return (ICONS[d.id] = c.toDataURL());
  } catch (e) { return null; }
}
const WISHED = ['dots', 'avadots']; // the games she asked for stand first
const NEW_GAMES = [...WISHED, 'avawalk', 'avasniff', 'avamerge', 'piano', 'bakery', 'bolts', 'paint'];
function tile(icoColor, icoText, title, sub, onClick, img, isNew) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'tile';
  b.innerHTML = `<span class="ico${img ? ' pic' : ''}" style="--c:${icoColor}"></span><b></b><span></span>${isNew ? '<em class="new">НОВЕ</em>' : ''}`;
  const ico = b.querySelector('.ico');
  if (img) { const im = document.createElement('img'); im.src = img; im.alt = ''; ico.appendChild(im); } else ico.textContent = icoText;
  b.querySelector('b').textContent = title; b.querySelector('span:not(.ico)').textContent = sub;
  b.addEventListener('click', onClick);
  return b;
}
function openLibrary() {
  const A = $('libArcade'), M = $('libMinis'), N = $('libNew');
  A.innerHTML = ''; M.innerHTML = ''; N.innerHTML = '';
  const seen = store.get('polygame.played', {}) || {}, wished = [];
  for (const d of PG.arcade.list()) {
    const isNew = NEW_GAMES.includes(d.id);
    const t = tile(d.accent || '#7765EE', d.title[0], d.title, d.note ? d.note() : `${d.family || 'Аркада'} · рівень ${PG.arcade.level(d.id)}`, () => { seen[d.id] = 1; store.set('polygame.played', seen); playSolo(d.id); }, d.thumb || iconFor(d), isNew && !seen[d.id]);
    if (WISHED.includes(d.id)) wished.push(t); else (isNew ? N : A).appendChild(t);
  }
  if (PG.term) N.prepend(tile('#231F36', '>', 'Термінал Ави', PG.term.teaser(), () => { seen.term3 = 1; store.set('polygame.played', seen); PG.sfx.pick(); PG.term.open(); }, PG.term.icon(), !seen.term3));
  for (const t of wished.reverse()) N.prepend(t);
  for (const d of PG.ads.list()) {
    M.appendChild(tile('#F5B12E', d.title[0], d.title, d.hook || '', () => playMini(d.id)));
  }
  $('libBones').textContent = `🦴 ${PG.wallet.get()}`;
  showOverlay('library'); G.state = 'library'; G.boardVisible = false; G.mode = 'solo'; G.lvl = null;
  PG.log('library_open', {});
}
function openNewGames() { openLibrary(); requestAnimationFrame(() => { const n = $('libNew'); if (n) n.scrollIntoView({ block: 'start' }); }); }
const played = id => { const seen = store.get('polygame.played', {}) || {}; seen[id] = 1; store.set('polygame.played', seen); };
function playSolo(id) {
  PG.__lastSolo = id;
  showOverlay(null);
  G.mode = 'solo'; G.boardVisible = false; G.lvl = null; G.toast = null;
  PG.startArcade(id, { from: 'library', onDone: () => openLibrary() });
}
function playMini(id) {
  showOverlay(null);
  G.mode = 'solo'; G.boardVisible = false; G.lvl = null; G.state = 'library';
  PG.showAd(id, { reason: 'library', reward: null, closeAfter: 0, onDone: () => openLibrary() });
}
$('libBack').addEventListener('click', () => goMenu());

/* ================= menu and pause ================= */
function refreshMenu() {
  const p = prog();
  $('pathInfo').textContent = `Рівень ${p.unlocked} · ★ ${totalStars(p)}`;
  const run = PG.savedRun(), t = PG.trip;
  $('endlessName').textContent = run ? 'Продовжити' : 'Подорож з Авою';
  $('endlessInfo').textContent = run ? `Подорож з Авою · рахунок ${run.score}` : [t && t.place, t && `скарбів ${t.have()}/${t.total}`, PG.best && `рекорд ${PG.best}`].filter(Boolean).join(' · ');
  if (t) $('shelfCount').textContent = `${t.have()}/${t.total}`;
  $('btnShelf').hidden = !t;
  $('btnNews').hidden = PG.NEWCOMER; $('btnNews').querySelector('i').hidden = !news.unread();
  $('libInfo').textContent = `${PG.arcade.size() + PG.ads.size() + (PG.term ? 1 : 0)} ігор · нові ігри з Авою`;
  const m = String(PG.BUILD).match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (m) {
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])), two = n => String(n).padStart(2, '0');
    $('ver').textContent = `Збірка ${two(d.getDate())}.${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
}
function goMenu() {
  PG.quitGame();
  if (PG.updateReady && PG.applyUpdate()) return;
  PG.newPuzzle({ mode: 'endless', seed: 'endless' });
  G.state = 'menu';
  refreshMenu();
  showOverlay('menu');
}
$('btnPath').addEventListener('click', () => { PG.sfx.pick(); openMap(); });
$('btnEndless').addEventListener('click', () => { PG.sfx.pick(); continueEndless(); });
$('btnLibrary').addEventListener('click', () => { PG.sfx.pick(); openLibrary(); });
$('resume').addEventListener('click', () => PG.closePause());
$('pauseMenu').addEventListener('click', () => goMenu());
$('restart').addEventListener('click', () => {
  if (G.lvl) { startLevel(G.lvl.n); return; }
  if (G.mode === 'solo' && PG.__lastSolo) { const d = PG.arcade.get(PG.__lastSolo); if (d && d.restart) d.restart(); playSolo(PG.__lastSolo); return; }
  // a long run is not thrown away by one stray tap
  const b = $('restart');
  if (G.placements >= 30 && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Точно? Партія зникне'; PG.sfx.back(); return; }
  startEndless();
});

/* ================= BIG UPDATE pop-up ================= */
const UPDATE_KEY = 'big-ava-3'; // bumped when the update grows, so everyone sees what is new
function showUpdate() {
  const el = $('update'); if (!el) return;
  const conf = $('updConf'); conf.innerHTML = '';
  const cols = ['#F2615E', '#F5B12E', '#22B59B', '#7765EE', '#3E9BF0', '#F47FB0'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;--c:${cols[i % cols.length]};--t:${(3 + Math.random() * 3).toFixed(2)}s;--d:${(-Math.random() * 5).toFixed(2)}s;transform:rotate(${Math.random() * 360}deg)`;
    if (i % 3 === 0) c.style.borderRadius = '50%';
    conf.appendChild(c);
  }
  el.hidden = false;
  PG.log('update_show', { key: UPDATE_KEY });
}
$('updGo').addEventListener('click', () => {
  store.set('polygame.update', UPDATE_KEY);
  $('update').hidden = true;
  PG.sfx.win(); PG.buzz(PG.HAP.success);
  PG.log('update_go', { key: UPDATE_KEY });
  openNewGames();
});

/* ================= what is new: a carousel told by Ava ================= */
// The slides are plain markup in index.html (.nw-slide, their scenes are CSS); here is the paging, the bookmark and when it shows.
// It comes by itself until the last slide has been seen, each time from the slide where she stopped, but gives up after
// NEWS_SHOWS launches where she closed it. Leaving through a slide's own button is not closing: that show is not counted.
const NEWS_KEY = 'dots2', NEWS_SHOWS = 3;
// 'dots' was the same slide, marked as read the moment it flashed up; so it is asked about once more under a new name
const NEWS_LAST = ['ava-trip', 'dots']; // the news before this one: whoever has read it is shown only the new slide, and the whole set again later from the menu
const NEWS_READ = 99; // stored in place of the count once she got to the end
const news = (() => {
  const el = $('news'), card = el.querySelector('.news-card'), track = el.querySelector('.nw-track'), next = $('newsNext'), done = $('newsGo');
  if (NEWS_LAST.some(k => Number(store.get('polygame.news.' + k, 0)) >= NEWS_READ) && Number(store.get('polygame.news.' + NEWS_KEY, 0)) < NEWS_READ && ['dots', '', null].includes(new URLSearchParams(location.search).get('news'))) el.querySelectorAll('.nw-slide:not([data-id=dots])').forEach(s => s.remove());
  const slides = [...el.querySelectorAll('.nw-slide')], ids = slides.map(s => s.dataset.id), N = slides.length, LAST = N - 1;
  const CNT = 'polygame.news.' + NEWS_KEY, AT = CNT + '.at';
  const count = () => Number(store.get(CNT, 0)) || 0, mark = () => PG.clamp(Number(store.get(AT, 0)) || 0, 0, LAST);
  const KEPT = CNT + '.shown', GUARD = 420; // ms: the second tap of a double one must not press what was under the news
  let cur = 0, aim = -1, read = false, waiting = 0, holding = 0; // aim: the slide a tap asked for, while the track is still on its way
  let counted = false, tallying = 0, shown = false, fingers = 0, resting = 0, shield = null;
  const seen = new Set(), told = new Set();
  const dots = slides.map((s, i) => {
    s.setAttribute('aria-label', `${i + 1} з ${N}`);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'nw-dot'; b.setAttribute('aria-label', `Слайд ${i + 1} з ${N}`);
    b.addEventListener('click', () => go(i)); el.querySelector('.nw-dots').appendChild(b); return b;
  });
  if (N === 1) { el.classList.add('alone'); el.querySelector('.nw-dots').classList.add('one'); done.textContent = 'Грати'; } // one piece of news: the big button is its button
  // pictures come with the slide and its neighbours, by the same addresses as the rest of the game's art; a missing one leaves the colours
  function pics(i) {
    for (const s of slides.slice(Math.max(0, i - 1), i + 2)) for (const im of s.querySelectorAll('img')) {
      if (im.hasAttribute('src') && !im.hidden) continue;
      im.hidden = false; im.decoding = 'async'; im.onerror = () => { im.hidden = true; }; im.src = `${im.dataset.src}?v=${PG.BUILD}`;
    }
  }
  // A launch is counted once the news has been on the screen for a while or was closed by hand: iPhone may throw the page
  // away a second after it came. For the same reason a single slide is read by its button or the cross, not by appearing.
  function tally() {
    if (!tallying) return; clearTimeout(tallying); tallying = 0; if (read) return;
    const n = count() + 1; store.set(CNT, n); counted = n < NEWS_READ;
  }
  const play = () => slides.forEach((s, i) => { s.classList.toggle('on', i === cur && !el.hidden && !document.hidden); s.inert = i !== cur; });
  function show(i) {
    const last = i === LAST, a = document.activeElement, had = a === next || a === done || (slides.some(s => s.contains(a)) && !slides[i].contains(a)); // the slide she leaves goes inert and would drop the focus
    cur = i;
    seen.add(i); play(); pics(i);
    card.dataset.on = ids[i];
    dots.forEach((d, k) => { d.classList.toggle('seen', k !== i && seen.has(k)); if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    next.hidden = last; done.hidden = !last;
    clearTimeout(holding); done.classList.toggle('hold', last); // the taps that turned the pages must not close the last one
    if (last) holding = setTimeout(() => done.classList.remove('hold'), 500);
    if (had) (last ? done : next).focus({ preventScroll: true });
    el.querySelector('.nw-live').textContent = `${i + 1} з ${N}. ${slides[i].querySelector('.nw-title').textContent}`;
    if (last && !read && N > 1) { read = true; store.set(CNT, NEWS_READ); store.set(AT, 0); } else if (!read) store.set(AT, i);
    if (!told.has(i)) { told.add(i); PG.log('news_slide', { id: ids[i] }); }
  }
  // The turn is drawn here, not by scrollTo({behavior:'smooth'}): that one runs apart from the page, and a position set while
  // it is on its way (the window changed its size) adds up with it and lands on a wrong slide. Snapping is off meanwhile.
  function setAim(i) { aim = i; track.classList.toggle('turning', i >= 0); }
  // A swipe may still be gliding when a tap turns the page, and the two would add up: a track that cannot scroll drops its glide.
  function stopGlide() {
    track.classList.add('still'); let n = 0;
    (function free() { if (n++ < 3) requestAnimationFrame(free); else track.classList.remove('still'); })();
  }
  // Whatever the browser did on its own, a track at rest stands on a slide, and that slide is the current one.
  function rest() { clearTimeout(resting); resting = setTimeout(settle, 180); }
  function settle() {
    if (el.hidden || aim >= 0 || fingers || !track.clientWidth) return;
    const i = PG.clamp(Math.round(track.scrollLeft / track.clientWidth), 0, LAST);
    if (Math.abs(track.scrollLeft - i * track.clientWidth) > 1) track.scrollLeft = i * track.clientWidth;
    if (i !== cur) show(i);
  }
  for (const ev of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(ev, e => { if (!el.hidden) { fingers = e.touches.length; rest(); } }, { passive: true, capture: true });
  function go(i) {
    i = PG.clamp(i, 0, LAST); if (i === (aim < 0 ? cur : aim)) return;
    setAim(i); stopGlide();
    const from = track.scrollLeft; let t0 = 0;
    (function step(t) {
      if (aim !== i || el.hidden) return; // another turn, a finger or a closed sheet
      if (!t0) t0 = t;
      const k = PG.REDUCED ? 1 : PG.clamp((t - t0) / 320, 0, 1);
      track.scrollLeft = PG.lerp(from, i * track.clientWidth, PG.easeOutCubic(k));
      if (k < 1) requestAnimationFrame(step); else { if (cur !== i) show(i); setAim(-1); rest(); }
    })(performance.now());
  }
  track.addEventListener('scroll', () => {
    if (el.hidden || !track.clientWidth) return;
    rest();
    const i = PG.clamp(Math.round(track.scrollLeft / track.clientWidth), 0, LAST);
    if (i !== cur && (aim < 0 || i === aim)) { show(i); PG.buzz(PG.HAP.tick); } // slides passed on the way to a far dot do not count
  }, { passive: true });
  for (const ev of ['pointerdown', 'wheel']) track.addEventListener(ev, () => setAim(-1), { passive: true }); // the finger takes over
  window.addEventListener('resize', () => { // the slide keeps its place; a turn that was on its way is simply finished
    if (el.hidden) return;
    const i = aim < 0 ? cur : aim; setAim(-1); track.scrollLeft = i * track.clientWidth; if (i !== cur) show(i);
  });
  document.addEventListener('visibilitychange', () => { if (!el.hidden) play(); });
  function open(i, from) {
    read = count() >= NEWS_READ; counted = false; clearTimeout(tallying); tallying = 0; shown = true; fingers = 0; setAim(-1); seen.clear(); told.clear(); for (let k = 0; k < i; k++) seen.add(k);
    if ($('newsRun')) $('newsRun').textContent = PG.savedRun() ? 'Продовжити' : 'У подорож';
    $('menu').inert = true; // the keyboard and a screen reader stay inside the sheet
    delete el.dataset.ready; el.classList.remove('keys'); el.classList.add('nw-wait'); el.hidden = false;
    // it appears while the finger is already on its way to the menu: that tap is not for the news
    clearTimeout(waiting); waiting = setTimeout(() => { el.classList.remove('nw-wait'); el.dataset.ready = '1'; }, PG.REDUCED ? 0 : 600);
    track.scrollLeft = i * track.clientWidth;
    PG.sfx.pop(); PG.log('news_show', { key: NEWS_KEY, n: count() + (from === 'start' ? 1 : 0), from, at: i });
    show(i); (i === LAST ? done : next).focus({ preventScroll: true });
  }
  function guard() {
    if (!shield) { shield = document.createElement('div'); shield.id = 'newsGuard'; }
    el.after(shield); clearTimeout(shield.t); shield.t = setTimeout(() => shield.remove(), GUARD);
  }
  function close(how) {
    if (how === 'act') { clearTimeout(tallying); tallying = 0; } else tally();
    if (N === 1 && !read) { read = true; store.set(CNT, NEWS_READ); store.set(AT, 0); }
    el.hidden = true; $('menu').inert = false; guard(); clearTimeout(waiting); setAim(-1); el.classList.remove('nw-wait'); delete el.dataset.ready; play();
    PG.log('news_close', { how, at: cur, read: read ? 1 : 0 }); PG.sfx.pick(); refreshMenu();
  }
  const leave = how => { close(how); PG.buzz(PG.HAP.light); if (el.classList.contains('keys')) $('btnNews').focus({ preventScroll: true }); };
  next.addEventListener('click', () => go((aim < 0 ? cur : aim) + 1));
  done.addEventListener('click', () => { if (N === 1) slides[0].querySelector('.nw-act').click(); else leave('go'); });
  $('newsX').addEventListener('click', () => leave('x'));
  const act = (id, fn) => $(id) && $(id).addEventListener('click', () => {
    PG.log('news_act', { id: ids[cur] }); if (!read) { store.set(AT, cur + 1); if (counted) store.set(CNT, count() - 1); } // this one she has read, the rest she still wants to see
    close('act'); fn();
  });
  act('newsDots', () => { played('dots'); playSolo('dots'); });
  act('newsTrip', continueEndless); act('newsRun', continueEndless); act('newsPath', openMap); act('newsWish', () => openWish('news'));
  act('newsShelf', () => { if (PG.trip) PG.trip.openShelf('menu'); });
  act('newsTerm', () => { if (PG.term) PG.term.open(); });
  act('newsAva', openNewGames);
  document.addEventListener('keydown', e => {
    if (el.hidden) return;
    el.classList.add('keys'); // focus rings are for the keyboard only
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go((aim < 0 ? cur : aim) + (e.key === 'ArrowRight' ? 1 : -1)); } else if (e.key === 'Escape') leave('x');
  });
  $('btnNews').addEventListener('click', () => open(mark(), 'menu'));
  // a self-update reloads the page by itself: the news she saw a moment ago must not jump out again
  window.addEventListener('pagehide', () => { if (shown && PG.updateReady) try { sessionStorage.setItem(KEPT, '1'); } catch (e) {} });
  const justShown = () => { try { const v = sessionStorage.getItem(KEPT); sessionStorage.removeItem(KEPT); return !!v; } catch (e) { return false; } };
  return {
    open, go, at: () => cur, unread: () => count() < NEWS_READ,
    skip() { store.set(CNT, NEWS_READ); },
    // ?news or ?news=<slide> opens it at any time
    start(q) {
      if (q.has('news')) { open(Math.max(0, ids.indexOf(q.get('news'))), 'link'); return; }
      if (justShown() || count() >= NEWS_SHOWS || G.state !== 'menu' || ['news', 'wish', 'shelf', 'term'].some(id => !$(id).hidden)) return; // she is quicker than the news: next time
      open(mark(), 'start'); tallying = setTimeout(tally, 3000);
    }
  };
})();
PG.news = news;

/* ================= "Хочу, щоб…": Polina's wishes ================= */
// A free-text wish goes to our play-log collector as a 'wish' event (server/analyze.mjs lists them under "Wishes").
// The queue lives in localStorage, so a wish written offline goes out later. The draft is kept too: a self-update
// reloads the page from the menu and must not eat what she typed.
const WISH_MAX = 1000;
const wishes = () => { const w = store.get('polygame.wishes', []); return Array.isArray(w) ? w : []; };
function wishSent(w) { // still in the outgoing log queue means it has not reached us yet
  const q = store.get('polygame.logq', []);
  return !(Array.isArray(q) && q.some(e => e && e.e === 'wish' && e.at === w.t));
}
// Answers live in wishes.json next to the game: { "replies": [{ "t": <the wish's "at" from the log>, "text": "...", "done": true, "play": "<game id>" }] }
// A wish can be answered twice: "on its way" and then "done". The second answer is news again.
let replies = [];
const replyKey = r => r.done ? r.t + '!' : r.t;
const newReplies = () => { const seen = store.get('polygame.repliesSeen', []) || []; return replies.filter(r => !seen.includes(replyKey(r)) && wishes().some(w => w.t === r.t)); };
function markReplies() { $('wishInfo').textContent = newReplies().length ? '💌 Є відповідь на твоє бажання!' : 'Напиши, що додати в гру'; }
async function checkReplies() {
  if (!wishes().length || !/^https?:$/.test(location.protocol)) return;
  try {
    const r = await fetch('wishes.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.ok) { const d = await r.json(); replies = Array.isArray(d.replies) ? d.replies.filter(x => x && x.t && x.text) : []; markReplies(); }
  } catch (e) {} // offline: the answers wait for the next launch
}
function renderWishes() {
  const list = wishes(), ul = $('wishList');
  $('wishPast').hidden = !list.length;
  ul.textContent = '';
  for (const w of list.slice().reverse()) {
    const li = document.createElement('li'), sm = document.createElement('small');
    li.textContent = w.text;
    const d = new Date(w.t);
    sm.textContent = d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }) + ' · ' + (wishSent(w) ? 'надіслано ✓' : 'надішлеться, коли буде інтернет');
    li.appendChild(sm);
    const all = replies.filter(r => r.t === w.t), a = all.find(r => r.done) || all[all.length - 1];
    if (a) { const p = document.createElement('p'); p.className = 'wish-reply'; p.textContent = (a.done ? '✅ ' : '💌 ') + a.text; li.appendChild(p); if (a.done && PG.arcade.get(a.play)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'wish-play'; b.textContent = 'Грати'; b.addEventListener('click', () => { $('wishText').blur(); $('wish').hidden = true; wishKb(); PG.sfx.pick(); played(a.play); playSolo(a.play); }); li.appendChild(b); } }
    ul.appendChild(li);
  }
}
function wishInput() {
  const t = $('wishText'), v = t.value;
  $('wishCount').textContent = `${v.length} / ${WISH_MAX}`;
  $('wishSend').disabled = !v.trim();
  store.set('polygame.wishDraft', v);
}
function openWish(from) {
  $('wishForm').hidden = false; $('wishDone').hidden = true;
  $('wishText').value = store.get('polygame.wishDraft', '') || '';
  wishInput(); renderWishes();
  const fresh = newReplies(); // she came for the answer: no keyboard over it
  if (replies.length) store.set('polygame.repliesSeen', replies.map(replyKey)); markReplies();
  $('wish').hidden = false; PG.sfx.pop(); PG.buzz(PG.HAP.light);
  PG.log('wish_open', { from });
  if (fresh.length) { const p = $('wishList').querySelector('.wish-reply'); if (p) p.parentElement.scrollIntoView({ block: 'end' }); }
  else setTimeout(() => $('wishText').focus(), 350);
}
function sendWish() {
  const text = $('wishText').value.trim().slice(0, WISH_MAX);
  if (!text) return;
  const t = Date.now();
  store.set('polygame.wishes', wishes().concat([{ t, text }]).slice(-50));
  store.set('polygame.wishDraft', '');
  PG.log('wish', { text, at: t });
  if (PG.LOG && PG.LOG.flush) PG.LOG.flush().then(renderWishes, renderWishes);
  $('wishText').blur();
  $('wishForm').hidden = true; $('wishDone').hidden = false; renderWishes(); wishKb();
  PG.sfx.win(); PG.buzz(PG.HAP.success);
}
// iPhone does not always tell the page that its keyboard is up, so the form would sit under it with the send button
// out of sight. While the text field has focus the form moves to the top and leaves room for the keyboard: the height
// the phone reports when it does, else the usual keyboard height for that screen size.
let wishFullH = 0;
function keyboardHeight() {
  const vv = window.visualViewport;
  wishFullH = Math.max(wishFullH, window.innerHeight);
  if (vv && vv.height < wishFullH * 0.85) return Math.max(0, Math.round(wishFullH - vv.height - vv.offsetTop));
  if (!window.matchMedia || !matchMedia('(pointer: coarse)').matches) return 0; // a real keyboard covers nothing
  const sh = Math.max(screen.height || 0, wishFullH);
  return (sh >= 900 ? 395 : sh >= 780 ? 372 : 262) + 6;
}
PG.keyboardHeight = keyboardHeight;
function wishKb() {
  const el = $('wish'), on = document.activeElement === $('wishText') && !el.hidden, h = on ? keyboardHeight() : 0;
  el.classList.toggle('kb', h > 0); el.style.setProperty('--kbh', h + 'px');
  if (h > 0) window.scrollTo(0, 0);
}
$('wishText').addEventListener('focus', () => { wishKb(); setTimeout(wishKb, 350); setTimeout(wishKb, 800); });
$('wishText').addEventListener('blur', () => setTimeout(wishKb, 200)); // after the tap that took the focus has landed
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!$('wish').hidden) wishKb(); });
$('wishSend').addEventListener('pointerdown', ev => ev.preventDefault()); // keep the keyboard up, so the button does not jump away from the finger
$('btnWish').addEventListener('click', () => { PG.sfx.pick(); openWish('menu'); });
$('wishText').addEventListener('input', wishInput);
$('wishSend').addEventListener('click', sendWish);
$('wishMore').addEventListener('click', () => { $('wishForm').hidden = false; $('wishDone').hidden = true; wishInput(); $('wishText').focus(); });
$('wishClose').addEventListener('click', () => { $('wishText').blur(); $('wish').hidden = true; wishKb(); PG.sfx.back(); });
// Ava in the menu: sits and wags (her idle cycle); a tap makes her hop with joy and bark
let menuHopAt = -9;
(function menuAva() {
  const cv = $('menuAva');
  if (cv && !$('menu').hidden && $('news').hidden) { // she waits under the news: its backdrop is blurred, and a moving picture there costs frames
    const c = cv.getContext('2d'), t = performance.now() / 1000;
    c.clearRect(0, 0, cv.width, cv.height);
    c.save(); c.scale(cv.width / 128, cv.height / 128);
    PG.ava.draw(c, 64, 124, 70, { pose: t - menuHopAt < 1.1 ? 'hop' : 'idle', t, shadow: false });
    c.restore();
  }
  requestAnimationFrame(menuAva);
})();
$('menuAva').addEventListener('click', e => {
  const im = e.currentTarget; im.classList.remove('hop'); void im.offsetWidth; im.classList.add('hop');
  menuHopAt = performance.now() / 1000;
  if (PG.tone) { PG.tone(430, 0.09, 'square', 0.05, 0, 0.55); PG.tone(390, 0.11, 'square', 0.05, 0.13, 0.5); }
  PG.buzz(PG.HAP.double);
});

/* ================= boot ================= */
PG.hooks.boot = () => {
  refreshMenu();
  const q = new URLSearchParams(location.search);
  if (q.get('arcade')) {
    const id = q.get('arcade'), lvl = Number(q.get('level')) || 0;
    if (lvl) PG.arcade.setLevel(id, lvl);
    const loop = () => { showOverlay(null); G.mode = 'solo'; G.boardVisible = false; G.lvl = null; PG.startArcade(id, { from: 'library', onDone: () => setTimeout(loop, 50) }); };
    loop(); return;
  }
  if (q.get('ad')) {
    const id = q.get('ad');
    const loop = () => { showOverlay(null); G.mode = 'solo'; G.boardVisible = false; G.state = 'library'; PG.showAd(id, { reason: 'dev', reward: { energy: 2 }, closeAfter: 0, onDone: () => setTimeout(loop, 50) }); };
    loop(); return;
  }
  if (q.get('lvl')) { startLevel(Math.max(1, Number(q.get('lvl')) || 1)); return; }
  if (q.has('endless')) { startEndless(); return; }
  if (q.has('term') && PG.term) { showOverlay('menu'); PG.term.open(q.get('term')); return; }
  showOverlay('menu');
  checkReplies();
  if (PG.NEWCOMER) { store.set('polygame.update', UPDATE_KEY); news.skip(); } // nothing is news on the first day
  // the big pop-up only for those who never saw one; everyone else gets the carousel
  if (!store.get('polygame.update', '') || q.has('update')) setTimeout(showUpdate, 350);
  else setTimeout(() => news.start(q), 350);
};
PG.hooks.goalText = g => goalText(g);
PG.levels = { levelDef, startLevel, openMap, openLibrary, goMenu };
})();
