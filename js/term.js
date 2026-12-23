// Термінал Ави: a remote control for a living yard that happens to speak real Linux.
// The cat Міра steals things; Polina sends Ava after her with true shell commands put together from big word tiles.
// The top of the screen is the scene (a canvas): the yard is the folder ~/yard, the bush, the flower bed and the sandbox
// are folders in it, and things get their names only after `ls`, as in a real terminal. The bottom is the terminal: the
// last command with its output, the command line made of tiles, a tray of words and one big green button.
// There is no way to be wrong: every command does something on the scene, and help comes by itself (Ava looks at the
// place, the next tile glows, then the whole line appears). The phone keyboard opens only when she asks for it, and then
// slips such as `avawake`, `sniff` or `cd sanbox` are understood.
// Adding a story: one entry in EPISODES (folder tree, steps, beats). See docs/MODULES.md.
(function () {
'use strict';
const PG = window.PG;
const { store, $, clamp, lerp, easeOutBack, easeOutCubic, easeInOut, REDUCED } = PG;
const HOME = '/home/polina', YARD = HOME + '/yard';
const KEY = 'polygame.term3'; // the first version kept its progress in polygame.term2: other stories, so it is left alone

/* ================= file system ================= */
// A node may carry how it looks: art (sprite), h (height), at (place: yard image px in the yard, fractions in a spot),
// ua (a short translation), vis (seen before ls), folk (a strip of 4 frames), note (reads as a paper slip).
const D = (children = {}) => ({ dir: true, children });
const F = (text, o = {}) => ({ dir: false, text, ...o });
const note = (text, o) => F(text + '\n— М.', { note: true, ...o });
const squirrel = () => F('Білка. Дуже зайнята.', { ua: 'білка', folk: 'squirrel', at: [0.8, 0.44], h: 74, vis: true });
const pigeon = o => F('Курли.', { ua: 'голуб', folk: 'pigeon', at: [0.79, 0.9], h: 74, vis: true, ...o });
const mira = o => note('Мяу. Я не файл.\nЯ особистість.', { ua: 'Міра', cat: true, at: [0.75, 0.95], h: 118, ...o });
const yard = o => ({ bush: D(), flowers: D(), sandbox: D(), bed: F('Ліжко Ави. Шерсть: 80%.', { ua: 'ліжко', art: 'img/treats/bed.webp', at: [262, 352], h: 128 }), ...o });
const world = yardThings => D({ home: D({ polina: D({ yard: D(yardThings) }) }), etc: D({ hostname: F('ava') }), tmp: D() });
const UA_OF = { yard: 'двір', bush: 'кущ', flowers: 'квіти', sandbox: 'пісочниця', polina: 'дім Полі', home: 'доми', etc: 'налаштування', tmp: 'тимчасове' };
const SPOTS = ['bush', 'flowers', 'sandbox'];

/* ================= the stories ================= */
// steps: say (the caption, one line), give (words that appear in the tray now), want(e, S) the event that completes it,
// now(S) true when it is already so, need(S) the exact command that leads there from any place (the hint), tip (one line
// of what she has just learned), key: a later step reached early counts for all the steps before it, at() the place where
// the step can be done (elsewhere the caption sends her there), far() a caption of its own for that. `backticks` in a line
// mark a command word: it is drawn like a tile, otherwise ls reads as Is.
const go = (dir, then) => {
  const c = S.cwd; if (c === dir) return then;
  return dir.startsWith(c === '/' ? '/' : c + '/') ? 'cd ' + dir.slice(c === '/' ? 1 : c.length + 1).split('/')[0] : 'cd ..';
};
const spot = n => YARD + '/' + n;
const isSpot = p => SPOTS.some(n => p === spot(n));
const did = (e, act) => e.ok && e.cmd === 'ava' && e.ava.action === act;
const listed = (e, dir, name) => e.ok && e.listed === dir && (!name || e.names.includes(name));
const IN = { bush: 'у кущі', flowers: 'у квітах', sandbox: 'в пісочниці' }, TO = { bush: 'Ходімо в кущ!', flowers: 'Ходімо до квітів!', sandbox: 'Ходімо в пісочницю!' };
const inY = () => YARD, inS = n => () => spot(n);
const EPISODES = [
  { n: 1, title: 'Кісточка', teaser: 'Міра поцупила кісточку!', hook: 'Де кісточка?', pic: 'img/treats/bone.webp', theft: 'Міра поцупила кісточку!',
    tree: () => { const y = yard(); y.bush = D({ squirrel: squirrel(), 'pinecone': F('Шишка. Летить влучно.', { ua: 'шишка', art: 'img/finds/pinecone.webp', at: [0.55, 0.96], h: 40 }) });
      y.flowers = D({ pigeon: pigeon() }); y.sandbox = D({ flipflop: F('Капець. Один. Чий — невідомо.', { ua: 'капець', art: 'img/finds/flipflop.webp', at: [0.62, 0.95], h: 52 }) }); return y; },
    steps: [
      { say: 'Буди Аву!', give: ['ava', 'wake'], line: ['ava', 'wake'], need: () => 'ava wake', want: e => did(e, 'wake') },
      { say: 'Що тут є?', at: inY, give: ['ls'], need: () => go(YARD, 'ls'), want: e => listed(e, YARD), tip: '`ls` показує, що тут є' },
      { say: 'Зазирни кудись', at: inY, give: ['cd'], need: () => go(YARD, 'cd bush'), want: () => isSpot(S.cwd), now: () => isSpot(S.cwd), tip: '`cd` — зайти в папку' },
      { say: 'Тут не вона. Назад!', give: ['..'], need: () => go(YARD, ''), want: () => S.cwd === YARD, now: () => S.cwd === YARD || !!S.x.catDir, tip: 'Дві крапки ведуть назад' },
      { say: 'А тут?', at: inY, need: () => S.cwd === YARD ? 'cd ' + SPOTS.find(n => spot(n) !== S.x.first) : go(YARD, ''), want: () => !!S.x.catDir, now: () => !!S.x.catDir },
      { say: 'Темно… Що тут є?', at: () => S.x.catDir, far: () => `${S.x.spied ? 'Вона' : 'Хтось'} ${IN[base(S.x.catDir)]}! Туди!`, need: () => go(S.x.catDir, 'ls'), want: e => !!S.x.catDir && e.cwdBefore === S.x.catDir && listed(e, S.x.catDir, 'mira') }
    ],
    // the first place is always a joke, the second always has the cat, whichever she picks
    before(e) {
      if (e.cmd !== 'cd' || !isSpot(S.cwd) || S.cwd === e.cwdBefore) return;
      if (!S.x.first) { S.x.first = S.cwd; S.x.gag = S.cwd; } else if (S.cwd !== S.x.first && !S.x.catDir) {
        S.x.catDir = S.cwd; node(S.cwd).children = { bone: F('Кісточка! Трохи погризена.', { ua: 'кісточка', art: 'img/treats/bone.webp', at: [0.5, 0.97], h: 52 }), mira: mira() };
      }
    },
    end: { title: 'Знайшла!', learn: ['ls', 'cd', 'cd ..'], note: 'Це ще не кінець.' } },
  { n: 2, title: 'Невидимка', teaser: 'М\'яч утік. Сам?', hook: 'М\'яч утік!', pic: 'img/treats/ball.webp', theft: 'Агов! А м\'яч куди?',
    tree: () => { const y = yard(); y.bush = D({ squirrel: squirrel() }); y.flowers = D({ pigeon: pigeon() });
      y.sandbox = D({ '.ball': F('М\'яч Ави. Весь у піску.', { ua: 'м\'яч', art: 'img/treats/ball.webp', at: [0.52, 0.86], h: 44, under: true }), '.mira': mira({ at: [0.74, 0.9], h: 96 }) }); return y; },
    steps: [
      { say: 'Куди він побіг?', at: inY, give: ['sniff'], need: () => go(YARD, 'ava sniff'), want: e => did(e, 'sniff'), tip: 'Нюх завжди підкаже, куди йти' },
      { say: 'За слідом!', at: inY, key: true, need: () => go(spot('sandbox'), ''), want: () => S.cwd === spot('sandbox'), now: () => S.cwd === spot('sandbox') },
      { say: 'Що тут є?', at: inS('sandbox'), need: () => go(spot('sandbox'), 'ls'), want: e => listed(e, spot('sandbox')) },
      { say: 'Покажи і сховане', at: inS('sandbox'), key: true, give: ['-a'], need: () => go(spot('sandbox'), 'ls -a'), want: e => listed(e, spot('sandbox'), '.mira'), tip: 'З крапкою — сховане. `-a` показує все' },
      { say: 'Копай!', at: inS('sandbox'), give: ['dig'], need: () => go(spot('sandbox'), 'ava dig'), want: e => e.dug === 'cat' }
    ],
    before(e) { if (e.listed === spot('sandbox') && e.all) S.x.revealed = true; if (did(e, 'dig') && S.cwd === spot('sandbox') && S.x.revealed) e.dug = 'cat'; },
    end: { title: 'М\'яч удома!', learn: ['ls -a'], note: 'Пісок у вухах. Задоволена?' } },
  { n: 3, title: 'Записка', teaser: 'Де шкарпетка? Є записка…', hook: 'Де шкарпетка?', pic: 'img/finds/sock.webp', theft: 'Гей! Це шкарпетка Полі!',
    tree: () => { const y = yard({ 'note.txt': note('Шкарпетка там, де пахне\nквітами. Не дякуй.', { ua: 'записка', paper: true, at: [560, 452], h: 78, vis: true }) });
      y.bush = D({ squirrel: squirrel() }); y.sandbox = D({ shovel: F('Лопатка. Копати краще лапами.', { ua: 'лопатка', art: 'img/finds/shovel.webp', at: [0.72, 0.9], h: 56 }) });
      y.flowers = D({ pigeon: pigeon({ at: [0.4, 0.42], h: 54 }), sock: F('Шкарпетка Полі. Дихає.', { ua: 'шкарпетка', art: 'img/finds/sock.webp', at: [0.6, 0.56], h: 50 }), '.mira': mira({ at: [0.76, 0.98], h: 118, under: true }) }); return y; },
    steps: [
      { say: 'Що нового у дворі?', at: inY, need: () => go(YARD, 'ls'), want: e => listed(e, YARD) },
      { say: 'Прочитай записку', at: inY, key: true, give: ['cat'], need: () => go(YARD, 'cat note.txt'), want: e => e.read === YARD + '/note.txt', tip: '`cat` читає файли' },
      { say: 'До квітів!', at: inY, key: true, need: () => go(spot('flowers'), ''), want: () => S.cwd === spot('flowers'), now: () => S.cwd === spot('flowers') },
      { say: 'Хто там ховається?', at: inS('flowers'), key: true, need: () => go(spot('flowers'), 'ls -a'), want: e => listed(e, spot('flowers'), '.mira') },
      { say: 'Прочитай Міру!', at: inS('flowers'), need: () => go(spot('flowers'), 'cat .mira'), want: e => e.cwdBefore === spot('flowers') && e.read === spot('flowers') + '/.mira' }
    ],
    before(e) { if (e.listed === spot('flowers') && e.all || e.read === spot('flowers') + '/.mira') { if (!S.x.revealed) S.x.revT = now(); S.x.revealed = true; } },
    end: { title: 'Шкарпетка є!', learn: ['cat'], note: 'Гаразд. Нічия.\nПоки що.' } }
];
const EP = n => EPISODES.find(e => e.n === n);

/* ================= commands ================= */
const PROGS = ['ls', 'cd', 'cat', 'pwd', 'ava'];
const SLOTS = ['ls', 'cd', 'cat', 'ava']; // the programs of these stories: an empty dashed place waits for each
const HELP = [
  ['ava', 'команди для Ави (ava --help)'], ['pwd', 'де я зараз?'], ['ls', 'що тут? (ls -a — і сховане)'],
  ['cd', 'перейти (cd .. — назад, cd ~ — додому)'], ['cat', 'прочитати файл'], ['echo', 'повторити слова'],
  ['whoami', 'хто я?'], ['history', 'що вже було'], ['clear', 'очистити екран'], ['man', 'довідка: man ls'], ['help', 'цей список']
];
const RISKY = ['rm', 'mv'], OTHER = ['mkdir', 'cp', 'touch'];
const CMDS = HELP.map(h => h[0]).concat(['exit'], RISKY, OTHER);
const ACTS = ['wake', 'sniff', 'dig', 'bark', 'sit', 'jump', 'sleep', 'run'];
const MAN = {
  ava: 'ava ДІЯ\nКерує Авою. Дії: wake — прокинутися, sniff — понюхати, dig — копати, bark — гавкнути (bark -n 3 — тричі), sit, jump, sleep, run.',
  pwd: 'pwd\nПоказує повну адресу місця, де ти зараз.',
  ls: 'ls [-a] [ПАПКА]\nПоказує, що тут лежить.\n`ls -a` показує і сховане: імена, що починаються з крапки.\n`ls bush` зазирає в кущ, не заходячи.',
  cd: 'cd ПАПКА\nПереводить Аву в папку.\n`cd ..` веде назад, `cd ~` додому.',
  cat: 'cat ФАЙЛ\nПоказує, що написано у файлі.\nНазва не від кішки. Але Міра певна, що від неї.',
  echo: 'echo СЛОВА\nПросто повторює слова.', whoami: 'whoami\nХто за клавіатурою.', history: 'history\nСписок команд, які вже були.',
  clear: 'clear\nОчищає екран.', man: 'man КОМАНДА\nДовідка. Саме її ти й читаєш.', help: 'help\nСписок команд.'
};
const UA = { 'й': 'q', 'ц': 'w', 'у': 'e', 'к': 'r', 'е': 't', 'н': 'y', 'г': 'u', 'ш': 'i', 'щ': 'o', 'з': 'p', 'х': '[', 'ї': ']', 'ъ': ']', 'ф': 'a', 'і': 's', 'ы': 's', 'в': 'd', 'а': 'f', 'п': 'g', 'р': 'h', 'о': 'j', 'л': 'k', 'д': 'l', 'ж': ';', 'є': "'", 'э': "'", 'я': 'z', 'ч': 'x', 'с': 'c', 'м': 'v', 'и': 'b', 'т': 'n', 'ь': 'm', 'б': ',', 'ю': '.' };
const CYR = /[а-яіїєґё]/i;
const fromUA = w => [...w.toLowerCase()].map(c => UA[c] || c).join('');
// edits between two words; two swapped neighbours count as one slip
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
// all the equally near words: one slip in a short word, two in a longer one
function near(w, list) {
  if (w.length < 2) return [];
  let bd = (w.length <= 4 ? 1 : 2) + 0.5, best = [];
  for (const c of new Set(list)) { const d = lev(w, c); if (d < bd) { bd = d; best = [c]; } else if (d === bd) best.push(c); }
  return best;
}
// phones "help" with punctuation: -- becomes an em dash, quotes curl
const clean = s => s.replace(/[—–]/g, '--').replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/\u00A0/g, ' ');
function tokens(line) {
  const out = []; let cur = '', q = null, any = false;
  for (const c of line) {
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; any = true; continue; }
    if (/\s/.test(c)) { if (cur || any) out.push(cur); cur = ''; any = false; continue; }
    cur += c;
  }
  if (cur || any) out.push(cur);
  return out;
}
// Ukrainian words she may type instead of the real ones; names of things are taken from the scene
const SAYS = { 'ава': 'ava', 'кіт': 'cat', 'кішка': 'cat', 'прокинься': 'wake', 'вставай': 'wake', 'нюхай': 'sniff', 'нюхати': 'sniff', 'копай': 'dig', 'копати': 'dig', 'гавкни': 'bark', 'голос': 'bark', 'сидіти': 'sit', 'стрибай': 'jump', 'спи': 'sleep', 'спати': 'sleep', 'біжи': 'run' };
const vocab = w => CMDS.filter(c => !OTHER.includes(c)).concat(w.length > 3 ? ACTS : []); // short words are too easy to take for an action
// A typed line as she meant it: { line, fixed } to run, or { suggest } when it could be several things (or would delete).
function understand(raw) {
  const src = tokens(clean(raw)), said = src.length ? SAYS[src[0].toLowerCase()] : null, tk = src.map((w, i) => i || !CYR.test(w) ? w : said || fromUA(w));
  if (!tk.length) return { line: '' };
  if (CYR.test(src[0]) && !said && !ACTS.includes(tk[0]) && !vocab(tk[0]).some(w => near(tk[0], [w]).length || w === tk[0] || tk[0].startsWith(w))) return { line: src.join(' ') }; // a Ukrainian word, not a slip
  let c = tk[0].toLowerCase(), rest = tk.slice(1), suggest = null;
  const names = w => { const cut = w.lastIndexOf('/') + 1, n = node(resolve(w.slice(0, cut) || '.')); return { head: w.slice(0, cut), part: w.slice(cut), kids: n && n.dir ? Object.keys(n.children).filter(k => w.slice(cut)[0] === '.' || k[0] !== '.' || S.known.has(join(resolve(w.slice(0, cut) || '.'), k))) : [] }; };
  const fixName = w => {
    if (!w || w === '~' || /^[-./~]+$/.test(w) || node(resolve(w))) return w;
    const { head, part, kids } = names(w), low = part.toLowerCase();
    if (kids.includes(low)) return head + low;
    const start = low.length > 2 ? kids.filter(k => k.startsWith(low)) : [], got = start.length === 1 ? start : near(low, kids);
    return got.length === 1 ? head + got[0] : w;
  };
  // a Ukrainian argument: a thing by its label, a word on the wrong layout if that makes sense, otherwise as it was typed
  const ukr = w => {
    if (!CYR.test(w)) return w;
    const low = w.toLowerCase(), conv = fromUA(w), act = c === 'ava' || ACTS.includes(c);
    if (act) return ACTS.includes(SAYS[low]) ? SAYS[low] : conv[0] === '-' || ACTS.includes(conv) || near(conv, ACTS).length === 1 ? conv : w;
    if (c === 'cd' && (low === 'назад' || low === 'додому')) return low === 'назад' ? '..' : '~';
    const n = node(S.cwd), kids = n ? Object.keys(n.children).filter(k => k[0] !== '.' || S.known.has(join(S.cwd, k))) : [];
    const got = kids.find(k => uaIn(k, n.children[k]).toLowerCase() === low) || kids.find(k => near(low, [uaIn(k, n.children[k]).toLowerCase()]).length && low.length > 3);
    return got || (conv[0] === '-' || /^[./~]+$/.test(conv) || node(resolve(fixName(conv))) ? conv : w);
  };
  if (c !== 'echo') rest = rest.map(ukr);
  if (!CMDS.includes(c)) {
    // glued words: avawake, cdbush, ls-a, cd..
    const g = PROGS.find(p => {
      if (!c.startsWith(p) || c === p) return false;
      const r = c.slice(p.length);
      return p === 'ava' ? near(r, ACTS).length === 1 || ACTS.includes(r) : p !== 'pwd' && (/^(-|\.\.|~)/.test(r) || !!node(resolve(fixName(r))));
    });
    if (g) { rest = [tk[0].slice(g.length)].concat(rest); c = g; } else if (ACTS.includes(c)) { rest = [c].concat(rest); c = 'ava'; } else {
      const got = near(c, vocab(c)), full = w => (ACTS.includes(w) ? ['ava', w] : [w].concat(rest)).join(' ');
      if (got.length > 1 || RISKY.includes(got[0])) suggest = got.slice(0, 3).map(full);
      else if (got.length) { if (ACTS.includes(got[0])) { rest = got.concat(rest); c = 'ava'; } else c = got[0]; }
    }
  }
  if (suggest) return { suggest };
  rest = rest.map(w => /^--[a-z]$/i.test(w) ? w.slice(1) : w).map(w => w[0] === '-' ? w.toLowerCase() : w);
  if (c === 'ava' && rest[0] && rest[0][0] !== '-') { const a = rest[0].toLowerCase(), got = ACTS.includes(a) ? [a] : near(a, ACTS); if (got.length === 1) rest[0] = got[0]; }
  if (c === 'ls' && rest.length === 1 && /^a$/i.test(rest[0])) rest = ['-a'];
  if (c === 'cd' || c === 'ls' || c === 'cat') rest = rest.map(w => w[0] === '-' ? w : fixName(w));
  if (RISKY.includes(c) && rest.length) { const better = rest.map(fixName); if (better.join(' ') !== rest.join(' ')) return { suggest: [[c].concat(better).join(' ')] }; }
  const line = [c].concat(rest).join(' ');
  return { line, fixed: line !== src.join(' '), kit: said === 'cat' };
}

/* ================= state ================= */
let P = store.get(KEY, null);
if (!P || typeof P !== 'object') P = {};
P = { v: 3, cur: null, done: [], tiles: [], uses: {}, seen: [], notes: [], typed: 0, last: 1, ...P };
for (const k of ['done', 'tiles', 'seen', 'notes']) if (!Array.isArray(P[k])) P[k] = [];
if (P.cur && (typeof P.cur !== 'object' || !Array.isArray(P.cur.cmds))) P.cur = null;
if (!P.uses || typeof P.uses !== 'object') P.uses = {};
const save = () => store.set(KEY, P);
const S = { ep: null, fs: null, cwd: YARD, prev: YARD, step: 0, line: [], hist: [], hIdx: -1, draft: '', known: new Set(), x: {}, timers: [], fx: [], parts: [], bubs: [], log: [] };
const now = () => performance.now() / 1000;
const norm = abs => { const out = []; for (const p of abs.split('/')) { if (!p || p === '.') continue; if (p === '..') out.pop(); else out.push(p); } return '/' + out.join('/'); };
function resolve(p) {
  if (p == null || p === '' || p === '~') return HOME;
  if (p.startsWith('~/')) return norm(HOME + p.slice(1));
  if (p.startsWith('/')) return norm(p);
  return norm(S.cwd + '/' + p);
}
function node(abs) { let d = S.fs; for (const p of abs.split('/').filter(Boolean)) { if (!d.dir || !Object.prototype.hasOwnProperty.call(d.children, p)) return null; d = d.children[p]; } return d; }
const show = abs => abs === HOME ? '~' : abs.startsWith(HOME + '/') ? '~' + abs.slice(HOME.length) : abs;
const base = abs => abs === '/' ? '/' : abs.split('/').pop();
const join = (dir, k) => (dir === '/' ? '' : dir) + '/' + k;
const step = () => S.ep && !S.won && !S.finale ? S.ep.steps[S.step] : null;
const need = () => { const s = step(); return s ? s.need() : ''; };
// names she has seen here (ls), or places she has been to
const known = (dir = S.cwd) => { const n = node(dir); return n && n.dir ? Object.keys(n.children).filter(k => S.known.has(join(dir, k))).sort() : []; };
// timers run on the scene's clock; a tap on the scene (skip) plays them all at once
const after = (sec, fn) => { if (sec <= 0) fn(); else S.timers.push({ at: now() + sec, fn }); };
const busy = sec => { S.busyUntil = Math.max(S.busyUntil || 0, now() + (REDUCED ? Math.min(sec, 0.3) : sec)); };

/* ================= the terminal card ================= */
const el = $('term'), out = $('termOut'), inp = $('termIn'), chips = $('termChips'), goalEl = $('termGoal'), cv = $('termWorld'), lineEl = $('termLine'), noteEl = $('termNote'), endEl = $('termEnd'), enterEl = $('termEnter');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// an entry is a command and what it printed; the card shows the last one, a tap on it opens the whole history
const plain = s => String(s).replace(/`/g, ''), md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
function print(text, cls, html) { const e = S.log.at(-1), ua = cls === 'tr'; if (e) e.lines.push({ text: ua ? plain(text) : text, cls: cls || '', html: html || (ua ? md(text) : esc(text)) }); }
function err(english, ukr) { print(english, 'er'); if (ukr) print(ukr, 'tr'); PG.sfx.back(); }
const promptOf = cwd => `<span class="pp">${esc(show(cwd))}</span>$`;
const cmdHtml = e => `<div class="ln cmd">${promptOf(e.cwd)} <b>${esc(e.cmd)}</b></div>`;
function renderOut() {
  const e = S.log.at(-1); if (!e) { out.innerHTML = S.ep.n === 1 ? '<div class="ln tr">Команда вже складена.</div><div class="ln tr">Лишилося натиснути «Пуск»</div>' : ''; return; }
  // two lines fit: what the program printed and one line in Ukrainian
  const tr = e.lines.filter(l => l.cls === 'tr'), rest = e.lines.filter(l => l.cls !== 'tr');
  if (S.last && S.last.read && rest.length > 1 && rest[0].cls === 'fl') { out.innerHTML = rest.slice(0, 2).concat(tr.slice(-1)).map(l => `<div class="ln ${l.cls}">${l.html}</div>`).join(''); return; } // a letter is read whole
  const two = rest.length > 1 && !tr.length ? rest.slice(0, 2) : rest.slice(0, 1).concat(tr.slice(rest.length ? -1 : -2)).slice(0, 2);
  if (!two.length) two.push({ cls: 'tr', html: '' });
  // the freshest news wins the narrow card: with two lines the command itself steps into the first one
  out.innerHTML = (two.length > 1 ? `<div class="ln cmd">${promptOf(e.cwd)} <b>${esc(e.cmd)}</b></div>` : cmdHtml(e)) + two.map(l => `<div class="ln ${l.cls}">${l.html}</div>`).join('');
}
function showNote(text, fly) {
  const l = text.split('\n'), sign = l.at(-1).startsWith('—') ? l.pop() : '';
  noteEl.innerHTML = esc(l.join('\n')) + (sign ? `<i>${esc(sign)}</i>` : '');
  noteEl.classList.toggle('fly', !!fly); noteEl.hidden = false; PG.sfx.whoosh();
}
function setPrompt() { $('termPs').innerHTML = promptOf(S.cwd); }

/* ================= running a command ================= */
// raw comes from the tiles or, with typed, from the keyboard
function run(raw, typed) {
  if (!S.ep || S.finale) return;
  if (S.intro) skipIntro();
  if (now() < S.busyUntil) { S.queue = [raw, typed]; return; } // one command may wait for the scene
  if (S.won) return;
  let line = typed ? clean(raw).trim() : raw, fixed = false, kit = false;
  S.suggest = []; S.bubs = []; S.turn = (S.turn || 0) + 1; noteEl.hidden = true; S.lastTap = now(); S.prints = null; S.point = '';
  if (typed) {
    S.line = []; P.typed++; S.typedN++;
    const u = understand(raw);
    if (u.suggest) { S.suggest = u.suggest; S.log.push({ cwd: S.cwd, cmd: line, lines: [] }); print('Мабуть, це?', 'tr'); PG.sfx.pop(); say('Не розчула. Це воно?'); renderAll(); return; }
    if (u.fixed) { fixed = true; PG.log('term_fix', { from: line.slice(0, 24), to: u.line.slice(0, 24) }); }
    line = u.line; kit = u.kit;
  }
  if (!line) return;
  const wasNeed = need(); if (S.hist.at(-1) !== line) S.hist.push(line);
  S.hIdx = -1; if (!typed) S.taps++;
  const [e, moved, from] = obey(line, fixed);
  // what she did in this story is kept, so that leaving half way loses nothing
  if (S.won) P.cur = null; else if (e.ok && (['ls', 'cd', 'cat'].includes(e.cmd) || e.cmd === 'ava' && !e.ava.help)) { if (!P.cur) P.cur = { n: S.ep.n, cmds: [] }; if (P.cur.cmds.length < 80) P.cur.cmds.push(line); }
  try { react(e, moved, from); if (S.won && !S.x.over) finish(); } catch (x) { setTimeout(() => { throw x; }); } // a broken gag must not freeze the terminal
  renderGoal(false);
  if (moved) { S.off = 0; S.help = 0; } else if (!(line === wasNeed && need() !== wasNeed)) { S.off++; S.offAll++; if (S.off >= 2) S.help = Math.max(S.help, S.off >= 4 ? 2 : 1); }
  if (fixed && e.ok) { // understood: say what ran, and once in a story the truth about real terminals
    if (!S.fixSaid) print('Справжній термінал любить точність', 'tr'); S.fixSaid = true;
    print(`${kit ? 'Так, КІШКА' : 'Зрозуміла'}: \`${line}\``, 'tr');
  }
  save(); renderAll();
}
// the command itself, without its beat on the scene; quiet: a story left half way is played back
function obey(line, fixed, quiet) {
  const tk = tokens(line).map(w => w.replace(/\$HOME\b/g, HOME).replace(/\$USER\b/g, 'polina'));
  const e = { line, ok: false, cmd: tk[0] || '', args: tk.slice(1).filter(a => !a.startsWith('-')), cwdBefore: S.cwd, typoFixed: fixed };
  S.cmds++; S.log.push({ cwd: S.cwd, cmd: line, lines: [] }); if (S.log.length > 40) S.log.shift();
  exec(e.cmd, tk.slice(1), e);
  e.cwd = S.cwd; S.last = e;
  if (e.ok && !quiet) for (const w of new Set(tk.concat(e.cmd === 'cd' && tk[1] === '..' ? 'cd ..' : e.cmd === 'ls' && e.all ? 'ls -a' : []))) { P.uses[w] = (P.uses[w] || 0) + 1; S.fresh.delete(w); }
  for (const w of tk) if (SLOTS.includes(w) && w === e.cmd || e.ok && ['..', '-a', 'wake', 'sniff', 'dig'].includes(w)) give([w], true); // a word she has used is hers
  if (S.ep.before) S.ep.before(e);
  S.events.push(e);
  const from = S.step; return [e, advance(e, quiet), from];
}
const lsHtml = (names, n) => names.map((k, i) => { const d = k === '.' || k === '..' || (n.children[k] && n.children[k].dir); return `<span class="pop ${k[0] === '.' && k[1] && k !== '..' ? 'hd' : d ? 'dr' : ''}" style="--i:${i}">${esc(k)}</span>`; }).join('  ');
function exec(cmd, a, e) {
  const flags = a.filter(x => x.startsWith('-') && x !== '-'), sign = a.find(x => /[|>&;]/.test(x));
  if (sign && CMDS.includes(cmd)) return print(`\`${sign.match(/[|>&;]/)[0]}\` — справжній знак, та не для Ави`, 'tr');
  switch (cmd) {
    case 'ava': return ava(a, e);
    case 'help': HELP.forEach(([c, d]) => print(`${c.padEnd(8)} ${d}`)); e.ok = true; return;
    case 'man': {
      const c = a[0];
      if (!c) return err('What manual page do you want?', 'Довідка про що? `man ls`');
      if (!MAN[c]) return err(`No manual entry for ${c}`, 'Такої довідки немає');
      MAN[c].split('\n').forEach(l => print(plain(l))); e.ok = true; if (PG.ava) openMan(c); return;
    }
    case 'clear': S.log = [S.log.at(-1)]; e.ok = true; return;
    case 'echo': print(a.join(' ')); e.ok = true; return;
    case 'whoami': print('polina'); e.ok = true; return;
    case 'history': S.hist.forEach((h, i) => print(`${String(i + 1).padStart(3)}  ${h}`)); e.ok = true; return;
    case 'pwd': print(S.cwd); e.ok = true; return;
    case 'ls': {
      const opts = flags.flatMap(f => f.startsWith('--') ? [f] : [...f.slice(1)]), bad = opts.find(o => o[1] ? o !== '--all' : !/[aAbBcCdDfFgGhHiIklLmnNopqQrRsStTuUvwxXZ1]/.test(o));
      if (bad) return err(bad[1] ? `ls: unrecognized option '${bad}'` : `ls: invalid option -- '${bad}'`, 'Такого `ls` не вміє. А от `-a` — так');
      const odd = opts.find(o => o !== 'a' && o !== '--all'); if (odd) return print(`\`-${odd}\` справді існує, та тут вистачить \`-a\``, 'tr');
      const all = opts.length > 0, where = e.args.length ? e.args : ['.'], many = where.length > 1; let fine = true;
      for (const p of where) {
        const target = resolve(p), n = node(target);
        if (!n || !n.dir && p.endsWith('/')) { err(`ls: cannot access '${p}': ${n ? 'Not a directory' : 'No such file or directory'}`, n ? 'Це річ, а не місце' : 'Такого тут немає'); fine = false; continue; }
        if (!n.dir) { print(p); e.file = target; continue; }
        const names = Object.keys(n.children).filter(k => all || !k.startsWith('.')).sort(), shown = all ? ['.', '..'].concat(names) : names;
        if (many) print(`${p}:`);
        print(shown.length ? shown.join('  ') : '(порожньо)', shown.length ? '' : 'tr', shown.length ? lsHtml(shown, n) : '');
        const fresh = names.filter(k => !S.known.has(join(target, k))); names.forEach(k => S.known.add(join(target, k)));
        if (!many) Object.assign(e, { fresh, listed: target, all, names });
      }
      e.ok = fine; e.many = many; return;
    }
    case 'cd': {
      if (e.args.length > 1) return err('cd: too many arguments', 'Одне місце за раз');
      let p = e.args[0]; if (a[0] === '-') { p = S.prev; print(p); }
      const target = resolve(p), n = node(target);
      if (!n) return err(`cd: ${p}: No such file or directory`, 'Такого місця немає. Що є, скаже `ls`');
      if (!n.dir) { e.thing = target; return err(`cd: ${p}: Not a directory`, 'Це річ, а не місце'); }
      if (!a.length) print('`cd` без нічого — це додому', 'tr');
      if (target !== S.cwd) { S.prev = S.cwd; S.cwd = target; }
      // the way here is known from now on
      let q = ''; for (const seg of target.split('/').filter(Boolean)) { q += '/' + seg; S.known.add(q); }
      e.ok = true; return;
    }
    case 'cat': {
      if (!e.args.length) return err('cat чекає на файл', `Наприклад: \`cat ${known().find(k => !node(join(S.cwd, k)).dir) || 'note.txt'}\``);
      for (const p of e.args) {
        const abs = resolve(p), n = node(abs);
        if (!n || !n.dir && p.endsWith('/')) return err(`cat: ${p}: ${n ? 'Not a directory' : 'No such file or directory'}`, n ? 'Це річ, а не папка' : 'Такого тут немає');
        if (n.dir) { e.dirRead = abs; return err(`cat: ${p}: Is a directory`, 'Це папка. У папку заходять: `cd`'); }
        n.text.split('\n').forEach(l => print(l, 'fl')); e.ok = true; e.read = abs;
      }
      return;
    }
    case 'exit': e.ok = true; setTimeout(close, 0); return;
    case 'rm': print('`rm` видаляє назавжди. А тут усе потрібне', 'tr'); return;
    case 'mv': print('`mv` переносить речі. Ава носить у зубах', 'tr'); return;
    case 'mkdir': case 'cp': case 'touch': print(`\`${cmd}\` — справжня команда, та не для Ави`, 'tr'); return;
    default:
      err(`${cmd}: command not found`, 'Такого слова я не знаю'); e.unknown = true;
      PG.log('term_unknown', { cmd: cmd.slice(0, 20), ep: S.ep.n });
  }
}
function ava(a, e) {
  const act = a.find(x => !x.startsWith('-')), help = a.includes('--help') || a.includes('-h') || act === 'help';
  e.ava = { action: act, help };
  if (help) { MAN.ava.split('\n').forEach(l => print(plain(l))); openMan('ava'); e.ok = true; return; }
  if (!act) return err('ava: missing action', 'Що їй зробити? `ava sniff`');
  if (!ACTS.includes(act)) return err(`ava: unknown action '${act}'`, 'Такого Ава ще не вміє');
  if (act === 'bark') {
    const i = a.findIndex(x => x === '-n' || /^-n\d+$/.test(x)); let n = 1;
    if (i >= 0) {
      const v = a[i] === '-n' ? a[i + 1] : a[i].slice(2);
      if (!/^\d+$/.test(v || '')) return err("ava: option requires a number -- 'n'", 'Скільки разів? `ava bark -n 3`');
      n = +v;
    }
    if (n > 20) return err('ava: too many barks', 'Сусіди не витримають. Не більше 20');
    e.ava.n = n;
  }
  e.ok = true;
}

/* ================= steps ================= */
function advance(e, quiet) {
  if (S.won) return false;
  const steps = S.ep.steps, hit = (s, ev) => { try { return !!s.want(ev, S); } catch (_) { return false; } };
  let at = S.step;
  // a later turning point reached early counts for everything before it
  for (let j = steps.length - 1; j > at; j--) if (steps[j].key && hit(steps[j], e) || j === steps.length - 1 && hit(steps[j], e) && S.ep.n > 1) { at = j; break; }
  if (at === S.step && !hit(steps[at], e)) return false;
  const was = S.step, tip = hit(steps[was], e) && steps[was].tip; // no lesson about what she did not do
  for (at++; at < steps.length; at++) { const s = steps[at]; if (!(s.now ? s.now(S) : S.events.some(ev => hit(s, ev)))) break; }
  if (quiet) at = Math.min(at, steps.length - 1); // played back, a story stops before its last beat
  for (let j = was + 1; j <= at && j < steps.length; j++) give(steps[j].give, true); // steps jumped over leave their words too
  S.step = at;
  if (tip) print(tip, 'tr');
  if (at >= steps.length) return win(), true;
  S.fresh = new Set(); give(steps[at].give); if (quiet) return true;
  PG.sfx.coin(); PG.buzz(PG.HAP.double);
  // the caption: a green nod first, then the next thing to do
  S.capOk = true; after(REDUCED ? 0.2 : 0.75, () => { S.capOk = false; renderGoal(true); PG.sfx.pop(); });
  return true;
}
function give(words, quiet) { for (const w of words || []) { if (!P.tiles.includes(w)) P.tiles.push(w); if (!P.uses[w] && !quiet) S.fresh.add(w); } }
const UNDER = { wake: 'ava', sniff: 'ava', dig: 'ava', '-a': 'ls', '..': 'cd' }; // the program a word comes after
function win() {
  S.won = true;
  const n = S.ep.n, first = !P.done.includes(n), bones = first ? 3 : 1;
  if (first) P.done.push(n);
  P.last = n; P.cur = null; save(); PG.wallet.add(bones); S.bones = bones;
  PG.log('term_level', { v: 3, n, first, cmds: S.cmds, taps: S.taps, typed: S.typedN, hints: S.hints, off: S.offAll, sec: Math.round(now() - S.t0) });
  inp.blur();
}

/* ================= the tray and the line ================= */
const ROLE = w => PROGS.includes(w) || CMDS.includes(w) ? 'prog' : w[0] === '-' ? 'flag' : /[/~]|^\.\.?$/.test(w) ? 'dirw' : 'arg';
const ARG_OF = { ava: 'що зробити', cd: 'куди', ls: 'де', cat: 'що прочитати' };
const CAP = { ls: 'що тут?', cd: 'перейти', cat: 'прочитати', pwd: 'де я?', ava: 'Ава', '..': 'назад', '~': 'дім', '-a': 'і сховане', wake: 'прокинься', sniff: 'нюхати', dig: 'копати' };
const has = w => P.tiles.includes(w) || tokens(need()).includes(w) && (CAP[w] != null);
const isDir = k => { const n = node(resolve(k)); return !!(n && n.dir); };
const capOf = w => (P.uses[w] || 0) >= 5 ? '' : CAP[w] || uaOf(w);
const uaOf = w => UA_OF[w] || (node(resolve(w)) || {}).ua || '';
function runnable(l = S.line) { return !!l.length && !(['cat', 'ava', 'cd'].includes(l[0]) && l.length < 2); } // a bare cd is true to bash, but from tiles it only looks like an unfinished line
function context() {
  const p = S.line[0], ks = known(), want = tokens(need()), dirs = ks.filter(isDir), files = ks.filter(k => !isDir(k)), up = has('..') && S.cwd !== '/' ? ['..'] : [];
  if (!p && want[0] === 'cat' && has('cat')) return files.sort((a, b) => (b === want[1]) - (a === want[1])).concat(dirs); // the letter she is asked to read comes first
  if (!p) return (has('cd') ? dirs : []).concat(has('cat') ? files : [], isSpot(S.cwd) && has('cd') ? up : []);
  if (p === 'ava') return ['wake', 'sniff', 'dig'].filter(has);
  if (p === 'ls') return (has('-a') ? ['-a'] : []).concat(dirs, up);
  if (p === 'cd') return dirs.concat(up, S.cwd === '/' || !S.cwd.startsWith(HOME) ? ['~'] : []);
  if (p === 'cat') return files;
  return [];
}
const away = () => S.cwd !== YARD && !S.cwd.startsWith(YARD + '/'); // out of the story: every sign points back
// which word leads on: compared with the line she has so far
function nextWord() {
  const n = tokens(need()); if (!n.length) return null;
  if (S.line.every((w, i) => w === n[i])) return S.line.length < n.length ? n[S.line.length] : 'enter';
  return S.line[0] === n[0] ? n[1] || 'enter' : n[0];
}
function syncRow(row, list) { // keeps the tiles that stay, so only new ones spring in
  const old = new Map([...row.children].map(c => [c.dataset.k, c])), frag = [];
  list.forEach((t, i) => {
    const k = t.slot ? 'slot' + i : t.hint ? 'hint' : t.w; let b = old.get(k);
    if (b) old.delete(k); else {
      b = document.createElement(t.slot || t.hint ? 'div' : 'button'); b.dataset.k = k;
      if (t.slot) b.className = 'tslot'; else if (t.hint) { b.className = 'thint'; b.textContent = t.hint; } else { b.type = 'button'; b.dataset.w = t.w; }
      b.dataset.in = '1';
    }
    if (!t.slot && !t.hint) {
      const html = `<b>${esc(t.label || t.w)}</b>${t.cap ? `<i>${esc(t.cap)}</i>` : ''}`; if (b._h !== html) { b.innerHTML = html; b._h = html; }
      const cls = `tile3 ${t.role}${t.sel ? ' sel' : ''}${t.cls ? ' ' + t.cls : ''}`; b._c = cls;
      b.className = cls + (b.dataset.in && !t.cls ? ' in' : ''); if (b.dataset.in) { b.style.animationDelay = t.cls ? '' : i * 35 + 'ms'; setTimeout(() => { delete b.dataset.in; b.style.animationDelay = ''; if (b.className !== b._c) b.className = b._c; }, 600); }
    }
    frag.push(b);
  });
  for (const c of old.values()) c.remove();
  frag.forEach((b, i) => { if (row.children[i] !== b) row.insertBefore(b, row.children[i] || null); });
}
function renderTray() {
  const n = tokens(need()), ctx = context(), nw = away() && !S.line.length && ctx.includes(n[1]) ? n[1] : S.help === 1 || away() ? nextWord() : null;
  const fresh = w => S.fresh.has(w) || [...S.fresh].some(q => UNDER[q] === w), quiet = S.intro || S.won || S.finale;
  const cls = w => quiet || S.line.includes(w) ? '' : nw === w || S.point === w ? 'glow' : fresh(w) && !(ROLE(w) === 'prog' && runnable() && S.line.length > 1) ? 'new' : '';
  const progs = SLOTS.concat(P.tiles.includes('pwd') ? ['pwd'] : []);
  S.row1 = progs.filter(has);
  syncRow($('termRow1'), progs.map(w => has(w) ? { w, role: 'prog', cap: capOf(w), sel: S.line[0] === w, cls: cls(w) } : { slot: true }));
  S.row2 = ctx.slice();
  // the first pick of a place is hers: every place may glow
  const row = ctx.map(w => ({ w, label: isDir(w) && ROLE(w) === 'arg' ? w + '/' : w, role: isDir(w) || w === '..' || w === '~' ? 'dirw' : ROLE(w), cap: capOf(w), sel: S.line.slice(1).includes(w), cls: cls(w) }));
  if (!S.line.length && S.cmds && S.hist.length && !S.won) { S.row2.push('↻'); row.push({ w: '↻', label: '↻', role: 'again', cap: S.hist.at(-1) }); }
  if (!row.length && ['cd', 'cat'].includes(S.line[0])) row.push(has('ls') ? { w: 'ls', role: 'prog', cap: 'спершу глянь' } : { hint: '' });
  const r2 = $('termRow2'); r2.classList.remove('full'); syncRow(r2, row); r2.classList.toggle('full', r2.scrollWidth > r2.clientWidth + 2); // no room: the repeat tile keeps only its arrow
  S.glow = nw ? [nw] : [];
  S.ghost = S.help >= 2 ? n : [];
}
function renderLine() {
  const l = S.line, g = S.ghost || [], fits = l.every((w, i) => w === g[i]);
  const word = (w, i, cls) => `<button type="button" class="w ${isDir(w) && i ? 'dirw' : ROLE(w)}${cls || ''}" data-i="${i}"><b>${esc(w)}</b><i>${i === 0 ? 'програма' : w[0] === '-' ? 'прапорець' : ARG_OF[l[0] || g[0]] || 'слово'}</i></button>`;
  let html = l.map((w, i) => word(w, i)).join('');
  if (g.length) html = (fits ? html : '') + g.slice(fits ? l.length : 0).map((w, i) => word(w, i + (fits ? l.length : 0), ' ghost')).join('');
  else if (l.length === 1 && ARG_OF[l[0]] && l[0] !== 'ls') html += `<div class="w slot"><b>?</b><i>${ARG_OF[l[0]]}</i></div>`;
  else if (!l.length) html += '<span class="caret"></span>';
  if (lineEl._h !== html) { // only the words that changed spring in
    const had = [...lineEl.querySelectorAll('.w:not(.ghost):not(.slot) b')].map(b => b.textContent);
    lineEl.innerHTML = html; lineEl._h = html;
    [...lineEl.querySelectorAll('.w')].forEach((b, i) => { if (had[i] === b.querySelector('b').textContent) b.style.animation = 'none'; });
    lineEl.scrollLeft = 9999;
  }
  const on = S.typed ? !!inp.value.trim() || g.length > 0 : g.length > 0 || runnable(); inp.placeholder = g.join(' ');
  enterEl.classList.toggle('on', on && !S.won); enterEl.classList.toggle('go', on && !S.won && !S.typed);
  $('termHint').classList.toggle('wig', S.help === 1 && !S.glow.length);
}
// what to do next, or where to go first when it cannot be done from here
function caption(s) {
  const at = s.at && s.at();
  if (away() && !s.line) return BACK;
  return !at || S.cwd === at ? s.say : S.cwd !== YARD ? BACK : s.far ? s.far() : TO[base(at)];
}
const BACK = 'Назад у двір!';
function renderGoal(fresh) {
  const s = step(), E = S.ep; if (!E) return;
  const text = S.intro ? E.theft : S.finale ? 'Усе знайшли. Тихо у дворі…' : S.won || S.capOk ? S.okText : caption(s);
  if (fresh === false && S.capText !== text && !S.capOk && !S.won) fresh = true;
  S.capText = text;
  goalEl.className = 'tgoal' + (S.capOk || S.won ? ' ok' : '') + (fresh ? ' fresh' : '');
  if (fresh) { void goalEl.offsetWidth; }
  goalEl.innerHTML = `<div class="gx">${esc(text)}${S.finale || S.intro ? '' : `<small>${E.steps.map((_, i) => `<i class="${i < S.step ? 'on' : ''}"></i>`).join('')}</small>`}</div>${S.finale ? '' : `<img class="gi${S.won ? ' on' : ''}" src="${E.pic}" alt="">`}`;
}
const OKS = ['Є!', 'Так!', 'Чудово!', 'Гарно!', 'Клас!'];
function renderChips() {
  const w = words().word, sg = S.suggest && S.suggest.length; let c = sg ? S.suggest.map(x => ({ label: x, full: x, sg: true })) : candidates().filter(x => x.full.trim() !== w).slice(0, 8);
  if (!sg && step() && !S.intro && S.help) { // the same help as on the tiles: the next word glows, later the whole command is offered
    const n = tokens(need()), t = tokens(inp.value), had = w ? t.slice(0, -1) : t, next = had.every((q, i) => q === n[i]) ? n[had.length] : '';
    if (S.help >= 2) c = [{ label: n.join(' '), full: n.join(' '), sg: true, glow: true }].concat(c);
    else if (next && next !== w && next.startsWith(w)) c = [{ ...(c.find(x => x.label === next) || { label: next, full: next + ' ' }), glow: true }].concat(c.filter(x => x.label !== next));
  }
  chips.innerHTML = c.map((x, i) => `<button type="button" class="tile3 ${x.sg ? 'sg' : x.dir ? 'dirw' : ROLE(x.label)}${x.glow ? ' glow' : ''}" data-i="${i}"><b>${esc(x.label)}</b></button>`).join('') +
    '<button type="button" class="tile3" data-k="up"><b>↑</b></button>' + (inp.value ? '' : ['-', '..'].map(s => `<button type="button" class="tile3" data-s="${s}"><b>${s}</b></button>`).join(''));
  chips._c = c;
}
function renderAll() { setPrompt(); renderOut(); renderTray(); renderLine(); if (S.typed) renderChips(); $('termLvl').textContent = S.finale ? `${EPISODES.length}/${EPISODES.length}` : `${S.ep.n}/${EPISODES.length}`; }

function tapWord(w) {
  if (S.won || S.finale) return;
  if (S.intro) skipIntro();
  S.lastTap = now(); PG.sfx.pick(); PG.buzz(PG.HAP.tick);
  S.point = '';
  // a word tapped again stays: a double tap must not take it back (⌫ and the word in the line do that)
  if (w === '↻') S.line = tokens(S.hist.at(-1));
  else if (ROLE(w) === 'prog') S.line = [w];
  else if (!S.line.length) S.line = [isDir(w) ? 'cd' : 'cat', w];
  else if (w[0] === '-') { if (!S.line.includes(w)) S.line.splice(1, 0, w); }
  else { const i = S.line.findIndex((x, k) => k && x[0] !== '-'); if (i < 0) S.line.push(w); else S.line[i] = w; }
  if (S.help >= 2) S.help = 1;
  renderTray(); renderLine();
}
function dropWord(i) { S.lastTap = now(); if (!S.line.length) return; if (i == null) S.line.pop(); else if (i === 0) S.line = []; else S.line.splice(i, 1); PG.sfx.back(); PG.buzz(PG.HAP.tick); renderTray(); renderLine(); }
function enter() {
  tap.t = -9;
  if (S.typed) { const v = inp.value.trim() ? inp.value : (S.ghost || []).join(' '); if (!v) return; inp.value = ''; PG.sfx.place(); run(v, true); if (S.won) setTyped(false); renderAll(); return; }
  const line = S.ghost && S.ghost.length ? S.ghost.join(' ') : S.line.join(' ');
  if (!(S.ghost && S.ghost.length) && !runnable()) {
    const s = lineEl.querySelector('.slot'); if (s) { s.classList.remove('blink'); void s.offsetWidth; s.classList.add('blink'); }
    PG.sfx.tick(); PG.buzz(PG.HAP.tick); S.help = Math.max(S.help, S.line.length ? 0 : 1); if (!S.won && !S.finale) { renderTray(); } return;
  }
  if (S.won || S.finale) return;
  PG.sfx.place(); PG.buzz(PG.HAP.soft); S.line = [];
  run(line); renderTray(); renderLine();
}
// the hint is a command too: Ava's nose first, then the whole line
function hint() {
  if (S.won || S.finale || !step()) return;
  if (S.intro) skipIntro();
  S.hints++; S.lastTap = now(); PG.sfx.pop(); PG.buzz(PG.HAP.light);
  if (S.typed) { S.help = 2; lookAt(); renderAll(); inp.focus(); return; } // the keyboard stays, the command appears over it
  // the nose finds places; for the rest the line itself
  if (P.tiles.includes('sniff') && P.uses.sniff && S.help < 2 && tokens(need())[0] === 'cd' && S.line.join(' ') !== 'ava sniff' && S.hintAt !== S.step) { S.hintAt = S.step; S.line = ['ava', 'sniff']; } else { S.line = []; S.help = 2; lookAt(); }
  renderTray(); renderLine();
}

/* ================= typing (only if she wants it) ================= */
function setTyped(on) {
  S.typed = on; el.classList.toggle('typed', on); $('termKb').classList.toggle('on', on);
  if (on) { inp.value = S.line.length ? S.line.join(' ') + ' ' : ''; S.line = []; inp.focus(); } else { inp.blur(); inp.value = ''; } // the line she has goes over to the keyboard
  renderTray(); renderLine(); if (on) renderChips();
}
function words() { const v = inp.value, i = v.lastIndexOf(' '); return { head: v.slice(0, i + 1), word: v.slice(i + 1), first: i < 0 || !v.slice(0, i).trim() }; }
// only names she already knows: completion must not give away what ls has not shown
function candidates() {
  const { word, first } = words();
  if (first) return PROGS.filter(has).filter(c => c.startsWith(word)).map(c => ({ label: c, full: c + ' ' }));
  const cmd = inp.value.trim().split(/\s+/)[0], pick = list => list.filter(x => x.startsWith(word)).map(x => ({ label: x, full: x + ' ' }));
  if (cmd === 'ava') return pick(ACTS.filter(has));
  if (cmd === 'man') return pick(Object.keys(MAN));
  if (!['cd', 'ls', 'cat'].includes(cmd) || word[0] === '-') return [];
  const cut = word.lastIndexOf('/') + 1, dir = resolve(word.slice(0, cut) || '.');
  return known(dir).filter(k => k.startsWith(word.slice(cut))).map(k => { const d = node(join(dir, k)).dir; return { label: k, dir: d, full: word.slice(0, cut) + k + (cmd === 'cat' && d ? '/' : ' ') }; }).filter(x => cmd !== 'cd' || x.dir);
}
function complete(full) { const { head } = words(); inp.value = head + full; inp.focus(); renderChips(); renderLine(); }
function tab() {
  const c = candidates(), { word } = words(); if (!c.length) return;
  let pre = c[0].full; for (const x of c) while (!x.full.startsWith(pre)) pre = pre.slice(0, -1);
  if (pre.length > word.length) complete(pre);
  PG.sfx.pick();
}
function histMove(d) {
  if (!S.hist.length) return;
  if (S.hIdx < 0) { if (d > 0) return; S.draft = inp.value; S.hIdx = S.hist.length; }
  S.hIdx = Math.max(0, S.hIdx + d);
  if (S.hIdx >= S.hist.length) { S.hIdx = -1; inp.value = S.draft; } else inp.value = S.hist[S.hIdx];
  PG.sfx.pick(); renderChips(); renderLine();
}

/* ================= the scene: places on the screen ================= */
// The yard picture is 720x960; positions in the yard are in its pixels. Inside a spot they are fractions of the free
// area between the header and the caption.
const POS = {
  bush: { x: 92, y: 150, r: 74, lx: 112, ly: 218 }, flowers: { x: 590, y: 168, r: 96, lx: 566, ly: 226 }, sandbox: { x: 64, y: 442, r: 70, lx: 96, ly: 470 }
};
const AVA_HOME = { x: 408, y: 512 }, AVA_BED = { x: 262, y: 346 };
let G = null, CV = { w: 0, h: 0, cap: 0, bar: 0 };
function measure() {
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const bar = $('termBack').getBoundingClientRect(), r = cv.getBoundingClientRect();
  CV = { w: W, h: H, bar: bar.bottom - r.top, cap: goalEl.offsetTop || H - 56 };
}
function geometry() {
  if (cv.clientWidth !== CV.w || cv.clientHeight !== CV.h) measure();
  const W = CV.w, H = CV.h, t0 = Math.max(6, CV.bar - 42), s = Math.max(W / 720, (H - t0) / 960), ox = (W - 720 * s) / 2;
  const top = Math.min(t0, CV.cap - 12 - AVA_HOME.y * s); // on a short screen, or over the keyboard, the picture slides up so that Ava stays whole
  const u0 = CV.bar + 8, u1 = Math.max(u0 + 60, CV.cap - 8);
  return { W, H, top, s, ox, px: (x, y) => [ox + x * s, top + y * s], u0, u1, ux: f => f * W, uy: f => u0 + f * (u1 - u0), k: clamp((u1 - u0) / 250, 0.62, 1.15) };
}
const inYard = () => S.cwd === YARD;
const thingAt = (dir, k, n, g) => {
  if (dir === YARD) { const p = POS[k] || (n.at && { x: n.at[0], y: n.at[1] - (n.h || 60) * 0.4, r: 56, lx: n.at[0], ly: n.at[1] + 36 }); if (!p) return null; const [x, y] = g.px(p.x, p.y), [lx, ly] = g.px(p.lx, p.ly); return { x, y, lx, ly, r: Math.max(34, p.r * g.s) }; }
  if (isSpot(dir)) { const at = n.at || [0.5, 0.5], h = (n.h || 50) * g.k; return { x: g.ux(at[0]), y: g.uy(at[1]) - h / 2, lx: g.ux(at[0]), ly: g.uy(at[1]) + (n.under ? 12 : -h - 16), r: Math.max(34, h * 0.6) }; } // under: the name goes below, so that it does not lie on a face
  if (dir === HOME) return { x: g.W / 2, y: g.uy(0.36), lx: g.W / 2, ly: g.uy(0.06), r: g.W * 0.3 };
  const ks = Object.keys(node(dir).children).filter(x => S.known.has(join(dir, x))).sort(), i = ks.indexOf(k); // nowhere: names in a column
  if (i < 0) return null; const two = (g.u1 - g.u0) * 0.2 < 42, x = g.W * (two ? 0.2 + (i % 2) * 0.32 : 0.3), y = g.uy(two ? 0.3 + (i >> 1) * 0.55 : 0.18 + i * 0.2); return { x, y, lx: x, ly: y, r: 40 };
};

/* ================= the scene: actors ================= */
const A = { pose: 'idle', until: 0, dir: 1, x: 0, y: 0, fx: 0, fy: 0, t0: -9, dur: 0, arc: 0 };
function pose(p, sec = 1, dir) { A.pose = p; A.until = now() + sec; if (dir) A.dir = dir; }
function moveAva(to, dur, arc = 0) { const [x, y] = avaXY(now()); Object.assign(A, { fx: x, fy: y, x: to.x, y: to.y, t0: now(), dur: REDUCED ? 0.01 : dur, arc }); if (Math.abs(to.x - x) > 8) A.dir = to.x > x ? 1 : -1; }
function avaXY(t) { const k = A.dur ? clamp((t - A.t0) / A.dur, 0, 1) : 1, e = A.arc ? k : easeInOut(k); return [lerp(A.fx, A.x, e), lerp(A.fy, A.y, e) - Math.sin(Math.PI * k) * A.arc]; }
// where Ava stands in a spot, as fractions: she is on the left, the finds are on the right
const AVA_IN = { x: 0.25, y: 0.985 };
const say = (text, who = 'ava', delay = 0, dur = 2.6, turn = S.turn) => after(delay, () => { if (turn !== S.turn) return; S.bubs = S.bubs.filter(b => b.who !== who); S.bubs.push({ who, text, dur, t0: now(), place: S.cwd }); });
const fx = (dur, draw, o = {}) => S.fx.push({ t0: now() + (o.delay || 0), dur, draw, back: !!o.back, place: S.cwd });
let lastMeow = 0;
function meow(v = 0) { // three recordings in turn, a little higher when she is upset
  if (PG.sound.play('meow' + (lastMeow = lastMeow % 3 + 1), 0.3, 1 + v / 700)) return;
  PG.tone(560 + v, 0.22, 'triangle', 0.07, 0, 1.55); PG.tone(860 + v, 0.34, 'triangle', 0.06, 0.19, 0.5); }
function bark() { PG.tone(430, 0.09, 'square', 0.05, 0, 0.55); PG.tone(390, 0.11, 'square', 0.05, 0.13, 0.5); PG.buzz(PG.HAP.tick); }
function snore(v) { PG.tone(92, 0.7, 'sine', v, 0, 1.35); PG.tone(150, 0.5, 'sine', v * 0.5, 0.85, 0.7); }

// loose things in the air: sand, leaves, bones, stars
function bits(x, y, n, o = {}) {
  if (REDUCED) return;
  for (let i = 0; i < n; i++) { const a = o.a != null ? o.a + PG.rand(-0.7, 0.7) : PG.rand(-Math.PI, 0), v = PG.rand(0.4, 1) * (o.v || 190); S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g != null ? o.g : 520, r: PG.rand(0, 6), vr: PG.rand(-7, 7), s: PG.rand(0.6, 1.2) * (o.s || 5), life: o.life || 1, t: 0, col: o.cols ? PG.pick(o.cols) : '#fff', kind: o.kind || 'dot' }); }
}
const SAND = ['#E7C98D', '#D9B673', '#F3DDB0'], LEAF = ['#4F8F35', '#6FAE45', '#3E7A2C', '#F29BB0'], PARTY = ['#F2615E', '#F5B12E', '#22B59B', '#7765EE', '#FFFFFF'];
function party(g) {
  if (REDUCED) return;
  for (let i = 0; i < 34; i++) S.parts.push({ x: PG.rand(0, g.W), y: PG.rand(-90, -8), vx: PG.rand(-30, 30), vy: PG.rand(60, 170), g: 130, r: PG.rand(0, 6), vr: PG.rand(-4, 4), s: i % 3 ? PG.rand(5, 9) : 22, life: 3, t: 0, col: PG.pick(PARTY), kind: i % 3 ? 'chip' : 'bone' });
}
function drawParts(c, dt) {
  S.parts = S.parts.filter(p => (p.t += dt) < p.life);
  for (const p of S.parts) {
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    c.save(); c.globalAlpha = clamp((p.life - p.t) * 3, 0, 1); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col;
    if (p.kind === 'bone') { if (!PG.drawSprite(c, 'img/treats/bone.webp', 0, 0, p.s)) PG.ava.bone(c, 0, 0, p.s); }
    else if (p.kind === 'leaf') { c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 7); c.fill(); }
    else if (p.kind === 'chip') { c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); }
    else { c.beginPath(); c.arc(0, 0, p.s / 2, 0, 7); c.fill(); }
    c.restore();
  }
}

/* ================= the cat ================= */
const CAT = 'img/walk/cat.webp'; // 595x400, the head at the left; TAIL and EARS are cut in these pixels
// the other poses and how tall each is next to the walking one, so that her head stays the same size
const POSES = { sneak: 0.83, hiss: 1.32, sit: 1.19, leap: 1.03 };
function cat(c, x, y, h, o = {}) { // feet on (x, y); h is the height of the walking pose
  c.save(); c.translate(x, y); if (o.rot) { c.translate(0, -h / 2); c.rotate(o.rot); c.translate(0, h / 2); }
  c.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.cut) { c.beginPath(); c.rect(-h, -h * 1.1, h * 2, h * 1.1 - h * o.cut); c.clip(); } // the lower part is under the sand
  PG.drawSprite(c, o.pose ? `img/mira/${o.pose}.webp` : CAT, 0, 0, h * (POSES[o.pose] || 1), { ay: 1, alpha: o.alpha }); c.restore();
}
// only her tail, cut out of the same picture; the root of the tail is on (x, y), h is the height of the whole cat
const TAIL = [[462, 106], [510, 110], [562, 124], [595, 172], [595, 222], [572, 276], [526, 274], [526, 240], [547, 206], [540, 182], [516, 167], [484, 169], [470, 158]];
const EARS = [[26, 0], [236, 0], [236, 92], [26, 92]];
function tail(c, x, y, h, rot = 0, flip) {
  const im = PG.sprite(CAT); if (!im) return;
  const k = h / 400; c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip ? -k : k, k); c.translate(-474, -136);
  c.beginPath(); TAIL.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.clip();
  c.drawImage(im, 0, 0, 595, 400); c.restore();
}
function eyes(c, x, y, r, t) {
  const blink = (t % 2.6) < 0.13 || (t % 2.6 > 0.3 && t % 2.6 < 0.4) ? 0.08 : 1, look = Math.sin(t * 0.9) * r * 0.16;
  for (const d of [-1, 1]) {
    c.save(); c.translate(x + d * r * 1.25, y); c.rotate(d * 0.18); c.scale(1, blink);
    c.shadowColor = '#FFD84A'; c.shadowBlur = r; c.fillStyle = '#FFDF5E'; c.beginPath(); c.ellipse(0, 0, r, r * 0.78, 0, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = '#1B1424'; c.beginPath(); c.ellipse(look, 0, r * 0.22, r * 0.66, 0, 0, 7); c.fill(); c.restore();
  }
}
// squash, then off she goes over the fence
function launch(x, y, h, o = {}) {
  after(o.delay || 0, () => { meow(120); PG.sfx.whoosh(); PG.buzz(PG.HAP.success); });
  fx(o.dur || 1, (c, g, k) => {
    const [x0, y0] = typeof x === 'function' ? x(g) : [x, y], q = 0.2;
    if (REDUCED) { cat(c, x0, y0, h, { alpha: 1 - k, cut: o.cut }); return; }
    if (k < q) { const a = Math.sin(k / q * Math.PI / 2); cat(c, x0, y0, h, { sx: 1 + a * 0.28, sy: 1 - a * 0.34, cut: o.cut }); return; }
    const f = (k - q) / (1 - q); cat(c, x0 + (g.W * 1.15 - x0) * f, y0 - Math.sin(f * 1.7) * g.H * 0.95, h * (1 - f * 0.25), { pose: 'leap', flip: true, rot: f * 7 });
  }, { delay: o.delay || 0 });
}

/* ================= the scene: backgrounds ================= */
const YARD_BG = 'img/walk/bg_yard.webp', BUSH = 'img/walk/bush.webp';
const CACHE = {};
function cached(name, g, paint) { // a place inside is painted once per size
  const key = `${name}|${Math.round(g.W)}|${Math.round(g.H)}`; if (CACHE[key]) return CACHE[key];
  const k = Math.min(2, window.devicePixelRatio || 1), b = document.createElement('canvas'); b.width = Math.round(g.W * k); b.height = Math.round(g.H * k);
  const c = b.getContext('2d'); c.scale(k, k); const ok = paint(c, g);
  if (ok) { for (const q of Object.keys(CACHE)) if (q.startsWith(name + '|')) delete CACHE[q]; CACHE[key] = b; }
  return b;
}
function vignette(c, g, a = 0.5) { const r = c.createRadialGradient(g.W / 2, g.uy(0.6), g.W * 0.32, g.W / 2, g.uy(0.6), g.W * 0.95); r.addColorStop(0, 'rgba(16,22,12,0)'); r.addColorStop(1, `rgba(16,22,12,${a})`); c.fillStyle = r; c.fillRect(0, 0, g.W, g.H); }
const PAINT = {
  // through the leaves: a clearing framed with the garden's own bush
  bush(c, g) {
    const im = PG.sprite(BUSH), lawn = PG.sprite(YARD_BG), W = g.W, H = g.H, cx = W / 2, cy = g.uy(0.62);
    c.fillStyle = '#5F8F38'; c.fillRect(0, 0, W, H); if (!im || !lawn) return false;
    c.drawImage(lawn, 215, 235, 300, 300 * H / W, 0, 0, W, H);
    let r = c.createRadialGradient(cx, cy, W * 0.08, cx, cy, W * 0.62); r.addColorStop(0, 'rgba(255,244,170,.3)'); r.addColorStop(0.5, 'rgba(40,86,30,.3)'); r.addColorStop(1, 'rgba(12,34,14,.88)'); c.fillStyle = r; c.fillRect(0, 0, W, H);
    const tuft = (x, y, h, rot, dark) => { const b = document.createElement('canvas'); b.width = 300; b.height = 255; const q = b.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(12,36,16,${dark})`; q.fillRect(0, 0, 300, 255); c.save(); c.translate(x, y); c.rotate(rot); c.shadowColor = 'rgba(6,20,8,.5)'; c.shadowBlur = 14; c.drawImage(b, -h * 0.59, -h / 2, h * 1.18, h); c.restore(); };
    let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (const [ring, dark, n] of [[1.22, 0.72, 16], [1, 0.45, 17]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd() * 0.2, up = Math.sin(a) < 0 ? 1 : 0.86; tuft(cx + Math.cos(a) * W * 0.6 * ring, cy + Math.sin(a) * (cy + W * 0.02) * ring * up, W * (0.3 + rnd() * 0.12), rnd() * 6.3, dark + (up === 1 ? 0.12 : 0)); }
    vignette(c, g, 0.3); return true;
  },
  // the flower bed, close up
  flowers(c, g) {
    const im = PG.sprite(YARD_BG); c.fillStyle = '#8DBB4C'; c.fillRect(0, 0, g.W, g.H); if (!im) return false;
    const w = 372, h = w * g.H / g.W, y = Math.max(0, 118 - CV.bar * w / g.W); c.drawImage(im, 720 - w, y, w, h, 0, 0, g.W, g.H); vignette(c, g, 0.42); return true;
  },
  // sand with a wooden rim
  sandbox(c, g) {
    const rim = g.u0 + 6, r = c.createLinearGradient(0, rim, 0, g.H); r.addColorStop(0, '#E3C182'); r.addColorStop(0.35, '#F1D9A6'); r.addColorStop(1, '#D8B271');
    c.fillStyle = '#86B548'; c.fillRect(0, 0, g.W, g.H); const im = PG.sprite(YARD_BG); if (im) c.drawImage(im, 200, 200, 300, 300 * (rim / g.W), 0, 0, g.W, rim);
    c.fillStyle = r; c.fillRect(0, rim, g.W, g.H);
    let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { const x = rnd() * g.W, y = rim + 50 + rnd() * (g.H - rim), w = 50 + rnd() * 90; c.fillStyle = 'rgba(176,131,66,.16)'; c.beginPath(); c.ellipse(x, y + 7, w, w * 0.2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,244,212,.4)'; c.beginPath(); c.ellipse(x, y, w, w * 0.18, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 900; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(150,108,50,.28)' : 'rgba(255,250,230,.45)'; const z = 0.7 + rnd() * 1.1; c.fillRect(rnd() * g.W, rim + rnd() * (g.H - rim), z, z); }
    // the far beam, with its shadow on the sand
    const sh = c.createLinearGradient(0, rim + 16, 0, rim + 42); sh.addColorStop(0, 'rgba(90,56,20,.4)'); sh.addColorStop(1, 'rgba(90,56,20,0)'); c.fillStyle = sh; c.fillRect(0, rim + 16, g.W, 30);
    const b = c.createLinearGradient(0, rim - 16, 0, rim + 18); b.addColorStop(0, '#C98A55'); b.addColorStop(0.5, '#B87445'); b.addColorStop(1, '#8F5631'); c.fillStyle = b; rr(c, -12, rim - 16, g.W + 24, 34, 9); c.fill();
    c.strokeStyle = 'rgba(94,52,24,.32)'; c.lineWidth = 1.6; for (const [y, a] of [[-6, 0.2], [3, 1.4], [10, 2.7]]) { c.beginPath(); for (let x = 0; x <= g.W; x += 12) c.lineTo(x, rim + y + Math.sin(x * 0.021 + a) * 1.8); c.stroke(); }
    c.fillStyle = 'rgba(255,226,186,.5)'; c.fillRect(0, rim - 15, g.W, 2.5);
    vignette(c, g, 0.26); return !!im;
  }
};
function drawYard(c, g, t) {
  const im = PG.sprite(YARD_BG);
  c.fillStyle = '#8AB84A'; c.fillRect(0, 0, g.W, g.H);
  if (im) {
    c.drawImage(im, 0, 0, 720, 4, g.ox, 0, 720 * g.s, g.top + 1); c.drawImage(im, g.ox, g.top, 720 * g.s, 960 * g.s);
  } else for (const k of SPOTS) { const [x, y] = g.px(POS[k].x, POS[k].y); c.fillStyle = k === 'sandbox' ? '#E7C98D' : k === 'bush' ? '#4F8F35' : '#C77FA0'; c.beginPath(); c.arc(x, y, POS[k].r * g.s, 0, 7); c.fill(); }
  const sh = c.createLinearGradient(0, 0, 0, g.top + 40); sh.addColorStop(0, 'rgba(24,40,20,.45)'); sh.addColorStop(1, 'rgba(24,40,20,0)'); c.fillStyle = sh; c.fillRect(0, 0, g.W, g.top + 40);
}
// the bush of the background once more, over something that sticks out from behind it
function overBush(c, g, list = [[58, 150, 58], [142, 157, 34], [100, 178, 30]]) {
  const im = PG.sprite(YARD_BG); if (!im) return; c.save(); c.beginPath();
  for (const [x, y, r] of list) { const [a, b] = g.px(x, y); c.moveTo(a + r * g.s, b); c.arc(a, b, r * g.s, 0, 7); }
  c.clip(); c.drawImage(im, g.ox, g.top, 720 * g.s, 960 * g.s); c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function paper(c, x, y, h, rot) { // a folded sheet with a paw for a signature; stands on (x, y)
  const w = h * 0.8; c.save(); c.translate(x, y - h / 2); c.rotate(rot);
  c.fillStyle = 'rgba(39,48,63,.22)'; rr(c, -w / 2 + 2, -h / 2 + 4, w, h, 3); c.fill();
  c.fillStyle = '#FFFBEC'; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2 - h * 0.2, -h / 2); c.lineTo(w / 2, -h / 2 + h * 0.2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fill();
  c.fillStyle = '#E8DDBE'; c.beginPath(); c.moveTo(w / 2 - h * 0.2, -h / 2); c.lineTo(w / 2, -h / 2 + h * 0.2); c.lineTo(w / 2 - h * 0.2, -h / 2 + h * 0.2); c.closePath(); c.fill();
  c.strokeStyle = '#8E84A8'; c.lineWidth = Math.max(1.4, h * 0.045); c.lineCap = 'round';
  [[-0.18, 0.34], [0, 0.62], [0.18, 0.36]].forEach(([q, e]) => { c.beginPath(); c.moveTo(-w * 0.34, h * q); c.lineTo(-w * 0.34 + w * e, h * q); c.stroke(); });
  c.fillStyle = '#6B5B86'; paw(c, w * 0.24, h * 0.32, h * 0.1, 0); c.restore();
}
function paw(c, x, y, r, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, r * 0.35, r * 0.72, r * 0.58, 0, 0, 7); c.fill(); for (const [q, w] of [[-0.75, -0.35], [-0.27, -0.72], [0.27, -0.72], [0.75, -0.35]]) { c.beginPath(); c.arc(q * r, w * r, r * 0.27, 0, 7); c.fill(); } c.restore(); }

/* ================= the scene: what stands where ================= */
function thing(c, k, n, x, y, h, t) {
  if (n.folk) {
    const w = S.folk[k] || {}, fr = w.until > t ? w.f(t) : n.folk === 'pigeon' ? ((t * 0.7) % 3 < 1.8 ? 0 : 1) : (t % 3 < 2.7 ? 0 : 2);
    c.fillStyle = 'rgba(39,48,63,.18)'; c.beginPath(); c.ellipse(x, y + 1, h * 0.42, h * 0.08, 0, 0, 7); c.fill();
    PG.drawStrip(c, `img/walk/${n.folk}.webp`, 4, fr, x, y - (w.until > t && w.lift ? w.lift(t) : 0), h * (1 + Math.sin(t * 2.4) * 0.012), { flip: true });
  } else if (n.paper) paper(c, x, y, h, -0.12 + Math.sin(t * 1.3) * 0.02);
  else if (n.art) { c.fillStyle = 'rgba(39,48,63,.2)'; c.beginPath(); c.ellipse(x, y - h * 0.05, h * 0.55, h * 0.12, 0, 0, 7); c.fill(); PG.drawSprite(c, n.art, x, y, h, { ay: 1 }); }
}
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace', cross = (a, b, q = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + q && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + q;
function labelBox(c, g, k, n, p) {
  const text = k + (n.dir ? '/' : ''), ua = (P.uses[k] || 0) < 3 ? uaIn(k, n) : '';
  if (p.ly < CV.bar - 26 || p.ly > CV.cap + 12 && !n.under) return null; // slid off the picture
  c.font = `700 15px ${MONO}`; const w1 = c.measureText(text).width; c.font = `800 12.5px ${PG.FB}`;
  const w = Math.max(w1, ua ? c.measureText(ua).width : 0) + 20, h = ua ? 38 : 26;
  return { k, n, text, ua, w, h, x: clamp(p.lx, w / 2 + 6, g.W - w / 2 - 6), y: clamp(p.ly, CV.bar + h / 2 - 4, CV.cap - h / 2 - 6) };
}
function label(c, b, t) {
  const { k, text, ua, w, h, x, y, n } = b, z = REDUCED ? 1 : easeOutBack(clamp((t - (S.lab[S.vCwd + '/' + k] || 0)) / 0.32, 0, 1));
  // while a command waits for a name, the things that fit it stand out: they can be tapped
  const slot = !S.won && S.line.length && S.row2 && S.row2.includes(k), picked = S.line.slice(1).includes(k);
  c.save(); c.translate(x, y - (slot && !picked && !REDUCED ? Math.abs(Math.sin(t * 3)) * 3 : 0)); c.scale(z, z);
  c.fillStyle = 'rgba(20,16,32,.28)'; rr(c, -w / 2, -h / 2 + 3, w, h, 11); c.fill();
  c.fillStyle = picked ? '#1F8F7A' : 'rgba(27,24,40,.9)'; rr(c, -w / 2, -h / 2, w, h, 11); c.fill();
  if (slot && !picked) { c.strokeStyle = '#7AB8FF'; c.lineWidth = 2; c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = k[0] === '.' ? '#FFC04D' : n.dir ? '#9CCBFF' : '#fff'; c.font = `700 15px ${MONO}`; c.fillText(text, 0, ua ? -7 : 1);
  if (ua) { c.fillStyle = '#D3CEE8'; c.font = `800 12.5px ${PG.FB}`; c.fillText(ua, 0, 10); }
  c.restore();
}
const uaIn = (k, n) => n.ua || UA_OF[k] || '';
function labels(c, g, dir, t) {
  const d = node(dir), put = []; if (!d || t < S.hushTo) return; // names step aside while the cat has her moment
  for (const k of Object.keys(d.children)) {
    const n = d.children[k], t0 = S.lab[join(dir, k)] || 0; if (!S.known.has(join(dir, k)) || n.gone || t <= t0 || S.hush && S.hush.k === k && t < S.hush.until) continue;
    const p = thingAt(dir, k, n, g), b = p && labelBox(c, g, k, n, p); if (!b) continue;
    const q = put.find(o => cross(o, b)); if (q) { const up = q.y - (q.h + b.h) / 2 - 3, down = q.y + (q.h + b.h) / 2 + 3; b.y = Math.abs(up - b.y) < Math.abs(down - b.y) && up - b.h / 2 > CV.bar - 6 || down + b.h / 2 > CV.cap - 4 ? up : down; }
    put.push(b);
  }
  const over = (S.bubBox || []).concat(noteEl.hidden ? [] : { x: g.W / 2, y: noteEl.offsetTop + noteEl.offsetHeight / 2, w: noteEl.offsetWidth, h: noteEl.offsetHeight + 12 });
  for (const b of put) if (!over.some(q => cross(q, b, -3))) label(c, b, t); // what a bubble would cover waits for it
}
// is it on the scene already? hidden finds wait for ls
const visible = (dir, k, n) => !n.gone && (dir === YARD || n.vis || S.known.has(join(dir, k)));

function drawPlace(c, g, dir, t) {
  if (dir === YARD) {
    drawYard(c, g, t);
    const n = node(YARD).children;
    for (const k of Object.keys(n)) if (n[k].at && !n[k].gone && !(k === 'note.txt' && S.intro)) { const [x, y] = g.px(...n[k].at); thing(c, k, n[k], x, y, n[k].h * g.s, t); }
    if (S.trophies) S.trophies.forEach((a, i) => { // a poked trophy hops; the ball rolls
      const q = S.toy && S.toy.i === i ? clamp((t - S.toy.t0) / 0.9, 0, 1) : 1, [x, y] = g.px(...TROPHY[i]), hop = Math.abs(Math.sin(q * Math.PI * 2)) * (1 - q) * 44;
      if (q < 1) PG.drawSprite(c, a, x + (i === 1 ? Math.sin(q * Math.PI) * 50 : 0), y - 46 * g.s * 0.62 - hop, 46 * g.s * 1.25, { rot: i === 1 ? Math.sin(q * Math.PI) * 5 : Math.sin(q * 14) * (1 - q) * 0.4 }); else thing(c, a, { art: a }, x, y, 46 * g.s * 1.25, t);
    });
    if (S.prints) drawPrints(c, g, t);
    if (S.finale || S.ep.n === 1 && !S.step && !S.intro) { const [x, y] = g.px(150, 176); tail(c, x, y, 150 * g.s, -1.5 + Math.sin(t * 2) * 0.16); overBush(c, g); }
  } else if (isSpot(dir)) {
    const name = base(dir); c.drawImage(cached(name, g, PAINT[name]), 0, 0, g.W, g.H);
    const n = node(dir).children;
    for (const k of Object.keys(n).sort((a, b) => (n[a].at || [0, 0])[1] - (n[b].at || [0, 0])[1])) if (!n[k].cat && visible(dir, k, n[k]) && !(k === '.ball' && S.ep.n === 2 && !S.x.dugOut) && !(k === 'sock' && S.ep.n === 3 && !S.x.dugOut)) thing(c, k, n[k], g.ux(n[k].at[0]), g.uy(n[k].at[1]), n[k].h * g.k, t);
    if (S.ep.n === 2 && name === 'sandbox') mound(c, g, t);
    if (S.ep.n === 3 && name === 'flowers') hideout(c, g, t);
  } else if (dir === HOME) {
    const r = c.createLinearGradient(0, 0, 0, g.H); r.addColorStop(0, '#F9C7A0'); r.addColorStop(1, '#FFE3C2'); c.fillStyle = r; c.fillRect(0, 0, g.W, g.H);
    c.fillStyle = 'rgba(168,98,54,.12)'; for (let i = 0; i < 14; i++) paw(c, (i * 97 + 30) % g.W, (i * 143 + 60) % g.H, 11, i);
    const w = g.W * 0.58, h = Math.min(w * 0.85, (g.u1 - g.u0) * 0.66), im = PG.sprite(YARD_BG); // the yard as a postcard
    c.save(); c.translate(g.W / 2, g.uy(0.4)); c.rotate(-0.05 + Math.sin(t * 1.1) * 0.008); c.fillStyle = 'rgba(80,40,20,.25)'; rr(c, -w / 2 - 6, -h / 2, w + 16, h + 14, 8); c.fill();
    c.fillStyle = '#fff'; rr(c, -w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 8); c.fill(); if (im) c.drawImage(im, 0, 0, 720, 720 * h / w, -w / 2, -h / 2, w, h); c.restore();
  } else { // beyond home: grey and big, and Ava is small
    const r = c.createLinearGradient(0, 0, 0, g.H); r.addColorStop(0, '#59617A'); r.addColorStop(1, '#8D95AB'); c.fillStyle = r; c.fillRect(0, 0, g.W, g.H);
    c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 14; y < g.H; y += 26) for (let x = 14; x < g.W; x += 26) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); }
  }
}
// the sand that breathes; after ls -a it is see-through and the cat is in there up to her ears
function mound(c, g, t) {
  if (S.x.dugOut) return;
  const x = g.ux(0.69), y = g.uy(0.95), w = g.W * 0.29, a = S.x.revealed ? clamp((t - (S.x.revT || 0)) / 0.5, 0, 1) : 0, br = REDUCED ? 0 : Math.sin(t * 2.6) * 0.04, h = 78 * g.k * (1 + br), ch = 104 * g.k;
  if (!a) { // two ears give her away; now and then one twitches
    const im = PG.sprite(CAT), k = ch / 400 * 1.08; if (im) { c.save(); c.translate(x - 131 * k, y - h - 64 * k - (Math.sin(t * 1.7) > 0.97 ? 3 : 0)); c.scale(k, k); c.beginPath(); for (const q of EARS) c.lineTo(q[0], q[1]); c.clip(); c.drawImage(im, 0, 0, 595, 400); c.restore(); }
  } else { c.save(); c.globalAlpha = a; cat(c, x + w * 0.16, y + 2, ch, { sy: 1 + br }); PG.drawSprite(c, 'img/treats/ball.webp', g.ux(0.52), g.uy(0.86) - 20 * g.k, 40 * g.k); c.restore(); }
  c.save(); c.globalAlpha = 1 - a * 0.52;
  const hill = (kx, ky) => { c.beginPath(); c.moveTo(x - w * kx, y + 7); c.bezierCurveTo(x - w * 0.72 * kx, y + 2, x - w * 0.62 * kx, y - h * ky, x, y - h * ky); c.bezierCurveTo(x + w * 0.62 * kx, y - h * ky, x + w * 0.72 * kx, y + 2, x + w * kx, y + 7); c.closePath(); };
  c.fillStyle = 'rgba(140,96,40,.28)'; c.beginPath(); c.ellipse(x, y + 7, w * 1.04, 9, 0, 0, 7); c.fill();
  const r = c.createLinearGradient(x - w, y - h, x + w * 0.7, y); r.addColorStop(0, '#FBEBC6'); r.addColorStop(0.45, '#EBCD92'); r.addColorStop(1, '#C99B56'); c.fillStyle = r; hill(1, 1); c.fill();
  c.save(); hill(1, 1); c.clip(); for (let i = 0; i < 70; i++) { const q = (i * 73 % 97) / 97, z = (i * 41 % 89) / 89; c.fillStyle = i % 2 ? 'rgba(150,108,50,.35)' : 'rgba(255,252,236,.6)'; c.fillRect(x - w + q * w * 2, y - h + z * h, 1.6, 1.6); } c.restore();
  c.restore();
}
const TROPHY = [[398, 356], [452, 392], [392, 424]], SOCK = 'img/finds/sock.webp';
// a flowering bush in the flower bed that has put a sock on; after ls -a the leaves are see-through and she is in there
const inBush = g => { const h = Math.min(150 * g.k, (g.u1 - g.u0) * 0.62); return { x: g.ux(0.76), y: g.uy(0.98), h, cat: h * 0.8, w: h * 1.18 }; };
function onHead(c, x, y, h, rot = 0) { PG.drawSprite(c, SOCK, x - h * 0.43, y - h * 0.94, h * 0.42, { rot: 0.35 + rot }); } // her head is at the left of the sprite
function hideout(c, g, t) {
  const b = inBush(g), a = S.x.revealed ? clamp((t - (S.x.revT || 0)) / 0.5, 0, 1) : 0, br = REDUCED ? 0 : Math.sin(t * 2.6), out = S.x.dugOut;
  c.fillStyle = 'rgba(30,50,20,.3)'; c.beginPath(); c.ellipse(b.x, b.y - 2, b.w * 0.5, b.h * 0.08, 0, 0, 7); c.fill();
  if (!out) { cat(c, b.x, b.y - b.h * 0.05, b.cat, { sy: 1 + br * 0.02, alpha: a }); onHead(c, b.x, b.y - b.h * (0.05 + (1 - a) * 0.1) - br * 1.5, b.cat, br * 0.06); }
  PG.drawSprite(c, BUSH, b.x, b.y, b.h * (1 + (out ? 0 : br * 0.012)), { ay: 1, alpha: out ? 1 : 1 - a * 0.55 });
  if (!out && a) { // her face comes out through the leaves, the sock on it
    const x = b.x, y = b.y - b.h * 0.05, k = b.cat; c.save(); c.beginPath(); c.ellipse(x - k * 0.4, y - k * 0.71, k * 0.28, k * 0.31, 0, 0, 7); c.clip(); cat(c, x, y, k, { sy: 1 + br * 0.02, alpha: a }); c.restore(); onHead(c, x, y - br * 1.5, k, br * 0.06);
  }
  if (!out && a < 1) { c.save(); c.globalAlpha = 1 - a; onHead(c, b.x, b.y - b.h * 0.15 - br * 1.5, b.cat, br * 0.06); c.restore(); }
}
function drawPrints(c, g, t) {
  const p = S.prints, q = POS[p.to]; if (!q) return;
  const [x0, y0] = g.px(AVA_HOME.x - 20, AVA_HOME.y - 6), [x1, y1] = g.px(q.x + 40, q.y + 30), mx = (x0 + x1) / 2, my = Math.max(y0, y1) + 30 * g.s, n = 11;
  for (let i = 1; i < n; i++) {
    const a = clamp((t - p.t0 - i * 0.07) / 0.2, 0, 1); if (a <= 0) break;
    const f = i / n, x = lerp(lerp(x0, mx, f), lerp(mx, x1, f), f), y = Math.min(lerp(lerp(y0, my, f), lerp(my, y1, f), f), g.u1 - 14), an = Math.atan2(lerp(my - y0, y1 - my, f), lerp(mx - x0, x1 - mx, f)), side = i % 2 ? 6 : -6;
    c.fillStyle = `rgba(52,44,66,${0.72 * a})`; paw(c, x - Math.sin(an) * side, y + Math.cos(an) * side, 8.5 * (2 - a), an + Math.PI / 2);
  }
}
function avaSize(dir, g) { return dir === YARD ? 104 * g.s : isSpot(dir) ? 76 * g.k : dir === HOME ? 52 * g.k : 34 * g.k; }
function avaPoint(dir, g, t) {
  if (dir === YARD) { const [x, y] = avaXY(t); return g.px(x, y); }
  return isSpot(dir) ? [g.ux(AVA_IN.x), g.uy(AVA_IN.y)] : dir === HOME ? [g.ux(0.5), g.uy(1)] : [g.ux(0.72), g.uy(0.95)];
}
function drawAva(c, g, dir, t, dx = 0, p) {
  const [x, y] = avaPoint(dir, g, t), size = avaSize(dir, g), hop = A.hop && t < A.hop.t0 + A.hop.dur ? Math.sin((t - A.hop.t0) / A.hop.dur * Math.PI) * A.hop.h : 0;
  const lying = (p || A.pose) === 'sleep';
  if (!PG.ava.draw(c, x + dx, y - hop, size * (lying ? 0.92 : 1), { pose: p || A.pose, t, dir: A.dir })) { c.fillStyle = '#5B4636'; c.beginPath(); c.ellipse(x + dx, y - size * 0.4, size * 0.5, size * 0.4, 0, 0, 7); c.fill(); }
  S.feet = y;
  S.head = [x + dx, y - hop - size * ({ idle: 1.75, sit: 1.75, happy: 1.75, sleep: 1.0, stalk: 0.9, sniff: 1.05, dig: 1.15, run: 1.1 }[p || A.pose] || 1.4)];
}
function drawBubbles(c, g, t) {
  S.bubs = S.bubs.filter(b => t - b.t0 < (b.dur || 2.6) && b.place === S.cwd); S.bubBox = [];
  for (const b of S.bubs) {
    const ava = b.who === 'ava', [hx, hy] = ava ? S.head || [g.W / 2, g.H / 2] : b.who(g), k = clamp((t - b.t0) / 0.28, 0, 1), z = REDUCED ? 1 : easeOutBack(k);
    c.save(); c.globalAlpha = clamp(((b.dur || 2.6) - (t - b.t0)) * 6, 0, 1); c.textBaseline = 'middle'; c.textAlign = 'left';
    const seg = b.text.split('`').map((s, i) => { c.font = i % 2 ? `800 15px ${MONO}` : `900 16px ${PG.FB}`; return { s, code: i % 2, font: c.font, w: c.measureText(s).width + (i % 2 ? 10 : 0) }; });
    const w = seg.reduce((q, o) => q + o.w, 0) + 26, h = 34, top = noteEl.hidden ? CV.bar + h / 2 + 4 : noteEl.offsetTop + noteEl.offsetHeight + h / 2 + 8;
    let x = clamp(hx + (ava ? w * 0.24 : 0), w / 2 + 14, g.W - w / 2 - 14), y = hy - h / 2 - 12;
    const low = ava && y < top - 6 && S.feet + h + 14 < CV.cap; // no room over her head (a letter is open): she speaks from below
    if (ava && !low && !noteEl.hidden && y < top - 6) { b.t0 = t; c.restore(); continue; } // no room at all: she says it when the letter is closed
    if (ava && !low && y < top - 14) { const right = hx + 34 + w / 2, left = hx - 34 - w / 2; if (right + w / 2 < g.W - 8) x = right; else if (left - w / 2 > 8) x = left; } // under the header there is room only beside her
    y = low ? S.feet + h / 2 + 12 : Math.max(top, y);
    const tx = clamp(hx, x - w / 2 + 18, x + w / 2 - 18), tip = low ? -1 : 1, ey = y + tip * h / 2;
    S.bubBox.push({ x, y, w, h: h + 8 });
    c.translate(tx, ey + tip * 8); c.scale(z, z); c.translate(-tx, -(ey + tip * 8));
    c.fillStyle = 'rgba(20,16,32,.18)'; rr(c, x - w / 2, y - h / 2 + 4, w, h, 17); c.fill();
    c.fillStyle = '#fff'; rr(c, x - w / 2, y - h / 2, w, h, 17); c.fill(); c.beginPath(); c.moveTo(tx - 7, ey - tip * 2); c.lineTo(tx + 1, ey + tip * 9); c.lineTo(tx + 9, ey - tip * 2); c.closePath(); c.fill();
    let q = x - w / 2 + 13;
    for (const o of seg) { if (o.code) { c.fillStyle = '#211C33'; rr(c, q + 1, y - 11, o.w - 2, 22, 6); c.fill(); } c.fillStyle = o.code ? '#7CE38B' : '#3B2F52'; c.font = o.font; c.fillText(o.s, q + (o.code ? 5 : 0), y + 1); q += o.w; }
    c.restore();
  }
}

/* ================= the scene: one frame ================= */
const V = { from: YARD, t0: -9, dur: 0 };
let raf = 0, lastT = 0;
function draw() {
  raf = requestAnimationFrame(draw);
  const t = now(), dt = Math.min(0.05, t - lastT); lastT = t;
  tick(t);
  if (!S.ep || el.hidden) return;
  G = geometry(); const g = G; if (!g.W || !g.H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(g.W * dpr) || cv.height !== Math.round(g.H * dpr)) { cv.width = Math.round(g.W * dpr); cv.height = Math.round(g.H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (t > A.until && !['sleep', 'idle'].includes(A.pose)) A.pose = 'idle';
  const k = V.dur ? clamp((t - V.t0) / V.dur, 0, 1) : 1, to = S.cwd; S.vCwd = to;
  c.save();
  if (k < 1) drawMove(c, g, V.from, to, k, t);
  else {
    drawPlace(c, g, to, t);
    for (const f of S.fx) if (f.back && f.place === to && t >= f.t0) f.draw(c, g, clamp((t - f.t0) / f.dur, 0, 1), t);
    drawAva(c, g, to, t);
    if (S.x.catDir === to && !S.x.lit) { // dark, and two eyes
      c.fillStyle = `rgba(12,10,24,${0.66 + Math.sin(t * 1.7) * 0.02})`; c.fillRect(0, 0, g.W, g.H); eyes(c, g.ux(0.7), g.uy(0.62), 13 * g.k, t);
    }
    for (const f of S.fx) if (!f.back && f.place === to && t >= f.t0) f.draw(c, g, clamp((t - f.t0) / f.dur, 0, 1), t);
    if (!S.intro) labels(c, g, to, t);
    S.fx = S.fx.filter(f => t < f.t0 + f.dur);
  }
  c.restore();
  S.dusk = S.dusk == null ? 0 : S.dusk + ((S.duskTo || 0) - S.dusk) * Math.min(1, dt * 3);
  if (S.dusk > 0.01 && S.finale) { // a warm evening for the last screen
    c.save(); c.globalAlpha = S.dusk; c.globalCompositeOperation = 'multiply'; const q = c.createLinearGradient(0, 0, 0, g.H); q.addColorStop(0, '#C48BC4'); q.addColorStop(0.45, '#FFC08A'); q.addColorStop(1, '#F0A878'); c.fillStyle = q; c.fillRect(0, 0, g.W, g.H); c.restore();
  } else if (S.dusk > 0.01) { c.fillStyle = `rgba(38,26,92,${0.42 * S.dusk})`; c.fillRect(0, 0, g.W, g.H); }
  if (A.pose === 'sleep' && k >= 1) zzz(c, t);
  drawParts(c, dt); if (k >= 1) drawBubbles(c, g, t);
}
function zzz(c, t) {
  const [x, y] = S.head, big = S.snore ? 1.5 : 1; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) { const f = (t * 0.45 + i / 3) % 1; c.globalAlpha = Math.sin(f * Math.PI) * 0.95; c.font = `900 ${(11 + f * 13) * big}px ${PG.FD}`; c.strokeStyle = 'rgba(40,30,70,.5)'; c.lineWidth = 3; const zx = x + 14 + f * 26 * big, zy = y - f * 40 * big; c.strokeText('z', zx, zy); c.fillText('z', zx, zy); }
  c.globalAlpha = 1;
}
// walking between places: the camera flies into the bush or back out of it, Ava runs along
function drawMove(c, g, from, to, k, t) {
  const cam = (z, name, dir) => { const p = POS[name], [fx, fy] = g.px(p.x, p.y); c.save(); const s = 1 + z * 1.4, cx = clamp(lerp(g.W / 2, fx, z), g.W / 2 / s, g.W - g.W / 2 / s), cy = clamp(lerp(g.H / 2, fy, z), g.H / 2 / s, g.H - g.H / 2 / s); c.translate(g.W / 2, g.H / 2); c.scale(s, s); c.translate(-cx, -cy); drawPlace(c, g, YARD, t); drawAva(c, g, YARD, t, 0, 'run'); c.restore(); };
  if (REDUCED) { drawPlace(c, g, from, t); c.globalAlpha = k; drawPlace(c, g, to, t); c.globalAlpha = 1; if (k > 0.5) drawAva(c, g, to, t); return; }
  if (from === YARD && isSpot(to)) {
    if (k < 0.62) { cam(easeInOut(k / 0.62), base(to)); if (k > 0.42) { c.fillStyle = `rgba(14,22,12,${(k - 0.42) / 0.2 * 0.8})`; c.fillRect(0, 0, g.W, g.H); } return; }
    const q = easeOutCubic((k - 0.62) / 0.38), z = 1.12 - q * 0.12; c.save(); c.translate(g.W / 2, g.H / 2); c.scale(z, z); c.translate(-g.W / 2, -g.H / 2); drawPlace(c, g, to, t); A.dir = 1; drawAva(c, g, to, t, -(1 - q) * g.W * 0.4, 'run'); c.restore();
    c.fillStyle = `rgba(14,22,12,${0.8 * (1 - q)})`; c.fillRect(0, 0, g.W, g.H); return;
  }
  if (isSpot(from) && to === YARD) {
    if (k < 0.3) { drawPlace(c, g, from, t); A.dir = -1; drawAva(c, g, from, t, -(k / 0.3) * g.W * 0.45, 'run'); c.fillStyle = `rgba(14,22,12,${k / 0.3 * 0.8})`; c.fillRect(0, 0, g.W, g.H); return; }
    cam(1 - easeOutCubic((k - 0.3) / 0.7), base(from)); return;
  }
  drawPlace(c, g, from, t); const q = easeInOut(k), up = to.length < from.length; c.globalAlpha = q; const z = up ? 1.15 - q * 0.15 : 0.85 + q * 0.15;
  c.translate(g.W / 2, g.H / 2); c.scale(z, z); c.translate(-g.W / 2, -g.H / 2); drawPlace(c, g, to, t); drawAva(c, g, to, t, 0, 'run'); c.globalAlpha = 1;
}
function tick(t) {
  for (const q of S.timers.filter(x => x.at <= t).sort((a, b) => a.at - b.at)) { S.timers.splice(S.timers.indexOf(q), 1); q.fn(); }
  if (S.queue && t >= S.busyUntil && !S.intro) { const q = S.queue; S.queue = null; run(...q); }
  if (!S.ep || S.won || S.finale || S.intro || el.hidden) return;
  const idle = t - S.lastTap;
  if (S.ep.n === 1 && S.step === 0) { const j = idle > 6; if (j !== S.snore) { S.snore = j; enterEl.classList.toggle('jump', j); } if (t > (S.snoreAt || 0)) { S.snoreAt = t + 3.2; snore(j ? 0.07 : 0.035); } }
  else if (idle > (S.fresh.size ? 15 : 7) && S.help < 1) { S.help = 1; S.lastTap = t; lookAt(); renderTray(); renderLine(); }
}
// everything still moving lands at once
function skip() {
  if (S.intro) skipIntro();
  for (let i = 0; i < 40 && S.timers.length; i++) { const q = S.timers.sort((a, b) => a.at - b.at).shift(); q.fn(); }
  S.fx = []; V.dur = 0; A.dur = 0; S.busyUntil = 0; if (A.until < 1e8 && A.pose !== 'sleep') A.until = Math.min(A.until, now() + 0.3);
}
const setPlace = (from, dur) => { V.from = from; V.t0 = now(); V.dur = REDUCED ? 0.2 : dur; };
function lookAt() { // Ava turns to where the next command leads
  const n = tokens(need()), p = n[0] === 'cd' && POS[n[1]]; if (inYard() && p) { A.dir = p.x < A.x ? -1 : 1; if (A.pose === 'idle') pose('sniff', 1.2); } else if (A.pose === 'idle') pose('stand', 0.8);
}

/* ================= beats: what a command does on the scene ================= */
const B = { where: 'Де кісточка?!', meow: 'мяу 😼', here: 'Я вже тут', what: 'Як це зветься? Спитай `ls`', hid: 'Воно сховане! Тут `ls -a`', self: 'Мяу. Я не файл!', self2: 'Я особистість!', cat: 'мяв?!', kit: 'Команда. Зветься. КІШКА.', sock: 'Шкарпетка… дихає?!' };
const mid = (dir, k, dy = 0) => g => { const n = node(dir) && node(dir).children[k]; const p = n ? thingAt(dir, k, n, g) : null; return p ? [p.x, p.y - p.r * 0.7 + dy] : [g.W * 0.7, g.uy(0.4)]; };
const px = f => G ? f(G) : [0, 0];
function rustle(k) { // a folder of the yard by its name, or any [x, y] of the yard picture
  const p = POS[k] || { x: k[0], y: k[1] }; if (!inYard() || p.x == null) return;
  const [x, y] = px(g => g.px(p.x, p.y)); bits(x, y, 9, { cols: k === 'sandbox' ? SAND : LEAF, kind: 'leaf', s: 6, v: 130, g: 260, life: 0.9 }); PG.tone(900, 0.05, 'triangle', 0.03, 0, 0.6); PG.tone(700, 0.06, 'triangle', 0.03, 0.09, 0.7);
}
const LOW = [[42, 612, 58], [184, 626, 86], [530, 630, 88], [668, 640, 56], [40, 270, 44]]; // the other greenery: nobody is there, it only rustles
// the wrong place was a trick: her tail tears across the lawn and off the picture
function dash() {
  S.x.dash = true; const at = (g, k) => { const [x, y] = g.px(lerp(-70, 800, k), 572 - Math.abs(Math.sin(k * 16)) * 14); return [x, Math.min(y, CV.cap - 34)]; };
  fx(1.15, (c, g, k, t) => { const [x, y] = at(g, k); tail(c, x, y, 230 * g.s, -0.75 + Math.sin(t * 15) * 0.16, true); overBush(c, g, LOW.slice(0, 4)); }); PG.sfx.whoosh(); meow(40);
  S.bubs.push({ who: g => { const [x, y] = at(g, clamp((now() - S.x.dashT) / 1.15, 0, 1)); return [x, y - 26]; }, text: B.meow, dur: 1.15, t0: now(), place: YARD }); S.x.dashT = now(); A.dir = 1; pose('scared', 0.9);
}
function react(e, moved, from) {
  const t = now(), n = S.ep.n, x = S.x;
  S.okText = PG.pick(OKS);
  if (e.fresh) e.fresh.forEach((k, i) => { S.lab[join(e.listed, k)] = t + 0.1 + i * 0.09; if (e.listed === S.cwd) after(0.12 + i * 0.09, () => PG.sfx.note(i)); });
  if (e.cmd === 'ava' && e.ok) return actAva(e, moved, from);
  if (e.cmd === 'cd' && e.ok) {
    if (S.cwd === e.cwdBefore) { A.dir *= -1; after(0.18, () => { A.dir *= -1; }); after(0.36, () => { A.dir *= -1; }); after(0.54, () => { A.dir *= -1; }); say(B.here); PG.sfx.tick(); return; }
    PG.sfx.whoosh(); PG.buzz(PG.HAP.light); setPlace(e.cwdBefore, isSpot(S.cwd) || isSpot(e.cwdBefore) ? 0.85 : 0.6); busy(0.85); S.bubs = [];
    if (isSpot(S.cwd)) { moveAva(e.cwdBefore === YARD ? { x: POS[base(S.cwd)].x + 40, y: POS[base(S.cwd)].y + 40 } : AVA_HOME, 0.5); A.pose = 'idle'; after(0.85, enterSpot); }
    else if (inYard()) { const p = POS[base(e.cwdBefore)]; if (p) { A.x = p.x + 40; A.y = p.y + 40; A.dur = 0; } moveAva(AVA_HOME, 0.75); A.pose = 'idle'; after(0.85, () => { A.dir = -1; pose('idle'); if (n === 1 && x.first && !x.catDir && !x.dash) dash(); }); if (!p) A.dur = 0; }
    else { A.pose = 'idle'; if (S.cwd === HOME) say('Вдома. Двір — отам', 'ava', 0.7); else say('Ой. Завелике місце', 'ava', 0.7); }
    return;
  }
  if (e.cmd === 'ls' && (e.file || e.many)) { // a thing, or several folders at once
    if (e.file) { lookTo(base(e.file)); pose('sniff', 0.9); say(has('cat') ? 'Це річ. Її читає `cat`' : 'Це просто річ', 'ava', 0.2); } else if (inYard()) e.args.forEach(k => rustle(k)); return;
  }
  if (e.cmd === 'ls' && e.ok) {
    if (e.listed !== S.cwd) {
      const k = base(e.listed), cat = e.names.some(q => node(e.listed).children[q].cat);
      if (inYard() && POS[k]) { rustle(k); lookTo(k); if (cat) { x.spied = true; const p = POS[k]; fx(2.2, (c, g, q, t) => { const [a, b] = g.px(p.x, p.y), z = Math.min(1, q * 6, (1 - q) * 6); c.save(); c.globalAlpha = z; c.fillStyle = 'rgba(12,10,24,.72)'; c.beginPath(); c.ellipse(a, b, 58 * g.s, 40 * g.s, 0, 0, 7); c.fill(); eyes(c, a, b, 13 * g.s, t); c.restore(); }); after(0.2, () => meow(-60)); }
        say(cat ? 'Вона там!' : e.names.length ? 'Хтось там є…' : 'Пусто', 'ava', 0.3); }
      return;
    }
    if (S.won) return finish(e);
    if (n === 2 && S.cwd === spot('sandbox') && !x.dugOut) {
      if (e.all) { x.revT = t; pose('scared', 1.2, 1); say('Вуха?!', 'ava', 0.35); after(0.3, () => meow(-60)); busy(0.7); PG.buzz(PG.HAP.success); } else { pose('sniff', 1.4, 1); say('Пусто. Але ПАХНЕ.', 'ava', 0.3); }
      return;
    }
    if (n === 3 && S.cwd === spot('flowers') && !x.dugOut) {
      if (e.all) { pose('scared', 1.2, 1); after(0.3, () => { meow(-60); const b = px(g => { const q = inBush(g); return [q.x, q.y - q.h * 0.6]; }); bits(b[0], b[1], 12, { cols: LEAF, kind: 'leaf', s: 6, v: 200, g: 260 }); }); say('Модниця!', 'ava', 0.45); busy(0.6); PG.buzz(PG.HAP.success); } else { pose('sniff', 1.4, 1); say('Ім\'я є. А хто сопе?', 'ava', 0.3); S.help = Math.max(S.help, 1); }
      return;
    }
    if (!e.names.length) { say('Порожньо', 'ava', 0.2); pose('stand', 0.8); return; }
    if (inYard()) pose('stand', 1, -1); else pose('sniff', 0.9, 1);
    return;
  }
  if (e.read) {
    const nd = node(e.read), k = base(e.read);
    if (nd.note) {
      after(0.12, () => { showNote(nd.text); PG.buzz(PG.HAP.light); }); if (!P.notes.includes(n + k)) P.notes.push(n + k);
      if (nd.cat) { after(0.1, () => meow()); pose('scared', 1.6, 1); } else { pose('stand', 1.2); if (moved && k === 'note.txt') say(B.kit, 'ava', 1); }
    } else if (nd.folk) { S.folk[k] = { until: t + 0.8, f: q => 2 + Math.floor(q * 9) % 2, lift: q => Math.abs(Math.sin((t + 0.8 - q) * 8)) * 10 }; PG.sfx.tick(); } else pose('sniff', 0.9);
    return;
  }
  if (e.dirRead) { // cat flowers: the other cat tries to climb in whole
    const k = base(e.dirRead);
    if (inYard() && POS[k]) {
      const p = POS[k]; lookTo(k); after(0.15, () => meow()); rustle(k); busy(0.5); S.hush = { k, until: now() + 2.1 }; say(k === 'flowers' ? 'Застряг!' : 'Не лізе!', 'ava', 0.45);
      // head down in the bed, the rump and the tail wave above the edge
      fx(2.2, (c, g, q, tt) => {
        if (k === 'bush') { const [a, b] = g.px(150, 176), up = Math.min(1, q * 5) * Math.min(1, (1 - q) * 7); tail(c, a - (1 - up) * 40, b, 260 * g.s, -1.5 + Math.sin(tt * 15) * 0.2); overBush(c, g); return; }
        const at = { flowers: [560, 187], sandbox: [38, 496] }[k], [a, b] = g.px(...at), up = easeOutBack(Math.min(1, q * 5)) * Math.min(1, (1 - q) * 7), h = 210 * g.s;
        c.save(); c.beginPath(); c.rect(0, 0, g.W, b); c.clip(); c.translate(a, b - h * 0.02 + (1 - up) * h * 0.9); c.rotate(-0.8 + (REDUCED ? 0 : Math.sin(tt * 17) * 0.07)); PG.drawSprite(c, CAT, -h * 0.2, 0, h, { ay: 0.55 }); c.restore();
      });
    } else pose('scared', 0.7);
    return;
  }
  if (e.thing) { if (inYard() && base(e.thing) === 'bed') { moveAva(AVA_BED, 0.4, 40); after(0.4, () => { A.pose = 'sleep'; A.until = now() + 1.4; }); after(1.8, () => { moveAva(AVA_HOME, 0.35, 30); pose('idle'); }); } else pose('stand', 0.7); return; }
  if (e.cmd === 'pwd') { say(S.cwd); return; }
  if (e.unknown) { pose('sit', 1); A.hop = { t0: t, dur: 0.25, h: 8 }; return; }
  if (!e.ok) { pose('sit', 0.8); if (e.cmd === 'rm') say('Ні-ні-ні!'); }
}
function lookTo(k) { if (inYard() && POS[k]) A.dir = POS[k].x < A.x ? -1 : 1; }
function actAva(e, moved, from) {
  const t = now(), act = e.ava.action, n = S.ep.n;
  if (e.ava.help) return;
  if (act !== 'sleep') S.duskTo = 0;
  if (act === 'wake') {
    A.until = 0; S.snore = false; enterEl.classList.remove('jump');
    if (inYard()) moveAva(AVA_HOME, 0.55, 120); pose('scared', 1.5, 1); PG.sfx.flap(); PG.buzz(PG.HAP.success); if (!REDUCED) A.hop = { t0: t + 0.6, dur: 0.3, h: 16 };
    after(0.12, bark);
    if (moved && n === 1) { say(B.where, 'ava', 0.25); after(0.95, () => { rustle('bush'); meow(); S.bubs.push({ who: g => { const [a, b] = g.px(150, 126); return [a, b]; }, text: B.meow, t0: now(), place: YARD }); A.dir = -1; }); busy(0.7); } else say('Гав! Я не сплю!', 'ava', 0.2);
  } else if (act === 'sniff') {
    pose('sniff', 1.4); PG.tone(300, 0.07, 'sine', 0.05, 0, 1.4); PG.tone(320, 0.07, 'sine', 0.05, 0.16, 1.4); PG.tone(340, 0.09, 'sine', 0.05, 0.32, 1.5);
    const w = tokens(need()), to = w[0] === 'cd' && w[1];
    if (inYard() && POS[to]) { S.prints = { to, t0: t + 0.25 }; lookTo(to); say('Пахне Мірою!', 'ava', 0.2); for (let i = 0; i < 5; i++) after(0.3 + i * 0.14, () => PG.sfx.tick()); }
    else if (to === '..') { A.dir = -1; say('Слід веде назад', 'ava', 0.2); } else if (S.x.catDir === S.cwd || n > 1 && isSpot(S.cwd)) say('Хтось тут є!', 'ava', 0.2); else if (S.ep.n === 3 && isSpot(S.cwd)) say('Пахне шкарпеткою', 'ava', 0.2); else say('Понюхай через `ls`', 'ava', 0.2);
    if (!moved) { S.help = Math.max(S.help, 1); }
  } else if (act === 'dig') {
    pose('dig', 1.1, isSpot(S.cwd) ? 1 : A.dir); busy(1);
    for (let i = 0; i < 6; i++) after(i * 0.14, () => { const [a, b] = S.head ? [S.head[0] + 34, S.head[1] + 60] : [100, 200]; bits(a, b, 7, { cols: base(S.cwd) === 'sandbox' ? SAND : ['#8A5A33', '#6E9C3C', '#A9713F'], a: -2.3, v: 260, s: 6 }); PG.tone(150 + i * 12, 0.06, 'triangle', 0.07, 0, 0.7); PG.buzz(PG.HAP.tick); });
    if (S.won) return finish(e);
    const find = PG.pick([['chestnut', 'Каштан!'], ['pebble', 'Камінець!'], ['stick', 'Паличка!'], ['tennis', 'Чужий м\'яч!'], ['mitten', 'Рукавичка?!']]);
    after(0.85, () => { PG.sfx.pop(); say(find[1]); const [a, b] = S.head ? [S.head[0] + 48, S.head[1] + 60] : [100, 200]; fx(1.6, (c, g, k) => PG.drawSprite(c, `img/finds/${find[0]}.webp`, a + 8, b - Math.sin(Math.min(1, k * 3) * Math.PI) * 60 + Math.min(1, k * 3) * 14, 34, { rot: k * 2, alpha: Math.min(1, (1 - k) * 5) })); });
  } else if (act === 'bark') {
    const c = e.ava.n; pose('happy', 0.4 + c * 0.26); say(c === 0 ? '…' : c > 3 ? 'Гав! ×' + c : Array(c).fill('Гав!').join(' '));
    for (let i = 0; i < c; i++) after(i * 0.26, () => { bark(); A.hop = { t0: now(), dur: 0.2, h: 8 }; });
  } else if (act === 'sleep') { A.pose = 'sleep'; A.until = 1e9; S.duskTo = 1; say('На добраніч…'); snore(0.04); } else if (act === 'sit') { pose('sit', 3); say('Сиджу'); } else if (act === 'jump') { pose('jump', 0.6); A.hop = { t0: t, dur: 0.5, h: 46 }; PG.sfx.flap(); say('Стриб!'); } else if (act === 'run') { pose('run', 1.2); say('Біжу! На місці!'); }
}
// the first look into a place
function enterSpot() {
  const k = base(S.cwd), gag = S.x.gag === S.cwd; pose('stand', 0.5, 1);
  if (S.x.catDir === S.cwd && !S.x.lit) { say('Ой… темно', 'ava', 0.1); PG.tone(110, 0.5, 'sine', 0.06, 0, 0.8); return; }
  if (S.ep.n === 1 && !gag && S.x.first === S.cwd) { say('Тут уже дивились'); return; }
  if (S.ep.n === 3 && k === 'flowers') { if (!S.x.dugOut && !S.x.revealed) { pose('sniff', 1.4, 1); say(B.sock, 'ava', 0.2); } return; }
  if (!gag) return;
  S.x.gag = null;
  if (k === 'bush') { // the squirrel throws a cone
    S.folk.squirrel = { until: now() + 0.9, f: q => 1 + Math.floor(q * 8) % 3 }; busy(0.6);
    fx(0.5, (c, g, q) => { const [a, b] = [g.ux(0.76), g.uy(0.36)], [x1, y1] = [g.ux(AVA_IN.x) + 14, g.uy(AVA_IN.y) - 120 * g.k]; PG.drawSprite(c, 'img/finds/pinecone.webp', lerp(a, x1, q), lerp(b, y1, q) - Math.sin(q * Math.PI) * 50, 32, { rot: -q * 9 }); });
    after(0.5, () => { PG.sfx.hit(); PG.buzz(PG.HAP.thud); pose('scared', 1.1, 1); A.hop = { t0: now(), dur: 0.22, h: 12 }; say('Ай!'); const [a, b] = px(g => [g.ux(AVA_IN.x) + 14, g.uy(AVA_IN.y) - 118 * g.k]); bits(a, b, 7, { cols: ['#FFD54A'], v: 150, s: 6 }); });
    after(0.05, () => say('Цок!', mid(S.cwd, 'squirrel')));
  } else if (k === 'flowers') { // the pigeon goes up, the pollen comes down
    const t0 = now(), T = 1.5; S.folk.pigeon = { until: t0 + T, f: q => 2 + Math.floor(q * 12) % 2, lift: q => Math.sin((q - t0) / T * Math.PI) * 130 }; for (let i = 0; i < 6; i++) after(i * 0.13, () => PG.tone(260, 0.05, 'triangle', 0.06, 0, 1.5));
    const [a, b] = px(g => [g.ux(0.79), g.uy(0.85)]); bits(a, b, 16, { cols: ['#F29BB0', '#FFD54A', '#B79BF2', '#fff'], kind: 'leaf', s: 6, v: 230, g: 160, life: 1.6 }); busy(0.6);
    after(0.65, () => { pose('scared', 1, 1); A.hop = { t0: now(), dur: 0.25, h: 14 }; say('А-а-апчхи!'); PG.sfx.whoosh(); PG.sfx.hit(); PG.buzz(PG.HAP.thud); });
  } else { // a flip-flop, alone
    const f = node(S.cwd).children.flipflop; f.gone = true; pose('dig', 0.8, 1); busy(0.8);
    for (let i = 0; i < 5; i++) after(i * 0.14, () => { const [a, b] = px(g => [g.ux(AVA_IN.x) + 44, g.uy(0.95)]); bits(a, b, 7, { cols: SAND, a: -1.2, v: 260, s: 6 }); PG.tone(150, 0.06, 'triangle', 0.07, 0, 0.7); });
    after(0.8, () => { f.gone = false; f.vis = true; PG.sfx.pop(); PG.buzz(PG.HAP.double); say('Капець?!'); pose('stand', 1.2, 1); });
  }
}
// the last beat of a story: the cat flies, the find stays, then the card
function finish() {
  if (S.x.over) return; S.x.over = true;
  const n = S.ep.n, dir = S.cwd, d = node(dir).children, wait = n === 3 ? 3.7 : REDUCED ? 0.5 : 1.75; busy(1); S.hushTo = now() + (n === 3 ? 2.6 : 1.5);
  const joy = delay => after(delay, () => { pose('happy', 9e8, 1); A.hop = { t0: now(), dur: 0.42, h: 30 }; PG.sfx.win(); PG.buzz(PG.HAP.success); if (G) party(G); });
  if (n === 1) {
    S.x.lit = true; const m = d.mira; m.at = [0.77, 0.95]; const spotXY = g => [g.ux(0.77), g.uy(0.95)];
    say(B.cat, g => { const [a, b] = spotXY(g); return [a, b - 164 * g.k]; }, 0.15, 0.75); after(0.1, () => meow());
    fx(0.75, (c, g, k) => { const [a, b] = spotXY(g), q = Math.min(1, k * 2.4), z = REDUCED ? 1 : easeOutBack(q); cat(c, a, b, 122 * g.k, { pose: 'hiss', sy: z * (1 + Math.sin(k * 20) * 0.05 * (1 - k)), sx: 2 - Math.min(1.1, z) - 0.05 }); });
    launch(spotXY, 0, 122 * (G ? G.k : 1), { delay: 0.75 }); after(0.78, () => { m.gone = true; }); pose('scared', 1.2, 1); joy(1.15);
  } else if (n === 2) {
    const p = g => [g.ux(0.74), g.uy(0.94) + 4];
    after(0.75, () => { S.x.dugOut = true; d['.mira'].gone = true; const [a, b] = px(p); bits(a, b - 40, 34, { cols: SAND, v: 380, s: 7, life: 1.1 }); PG.sfx.pop(); say('МЯВ!', g => { const [q, w] = p(g); return [q, w - 128 * g.k]; }, 0, 0.7); });
    launch(p, 0, 96 * (G ? G.k : 1), { delay: 0.75 }); joy(1.2);
  } else {
    // the letter she is lies open, time to read it; then she leaves, deeply hurt, and the sock stays
    const m = d['.mira'], p = g => { const b = inBush(g); return [b.x, b.y - b.h * 0.05]; }, sk = d.sock, h = G ? inBush(G).cat : 100;
    after(2.1, () => { meow(60); const [a, b] = px(p); bits(a, b - 60, 26, { cols: LEAF, kind: 'leaf', s: 7, v: 320 }); say('ПФФФ!', g => { const [q, w] = p(g); return [q - 20, w - inBush(g).cat * 1.3]; }, 0, 0.7); });
    launch(p, 0, h, { delay: 2.4 });
    after(2.4, () => { S.x.dugOut = true; m.gone = true; sk.at = [0.5, 0.95]; const f = px(g => { const b = inBush(g); return [b.x - b.cat * 0.43, b.y - b.cat * 0.96]; }); sk.gone = true; fx(0.45, (c, g, k) => PG.drawSprite(c, SOCK, lerp(f[0], g.ux(0.5), k), lerp(f[1], g.uy(0.95) - 26 * g.k, k) - Math.sin(k * Math.PI) * 46, 50 * g.k, { rot: 0.35 + k * 6 })); after(0.44, () => { sk.gone = false; }); });
    joy(2.75);
  }
  after(wait, showEnd);
}

/* ================= intros: the theft ================= */
// three seconds the first time, one second later on; a tap skips it. The end state is the start of the story.
const INTRO = {
  1(c, g, q, t) { // she tiptoes in, is caught looking at us, grabs the bone and dives into the bush: only the tail tip is left
    const BONE = 'img/treats/bone.webp', h = 175 * g.s, step = k => Math.abs(Math.sin(k * Math.PI * 4)) * 12;
    if (q < 0.26) { const k = q / 0.26, [a, b] = g.px(lerp(800, 520, easeOutCubic(k)), 442 - step(k)); PG.drawSprite(c, BONE, ...g.px(410, 424), 62 * g.s, { rot: 0.6 }); cat(c, a, b, h, { pose: 'sneak', rot: Math.sin(k * 18) * 0.03 }); }
    else if (q < 0.5) { const k = (q - 0.26) / 0.24, [a, b] = g.px(520, 442); PG.drawSprite(c, BONE, ...g.px(410, 424), 62 * g.s, { rot: 0.6 }); cat(c, a, b, h, REDUCED ? {} : { sx: 1 + Math.sin(k * 9) * 0.05 * (1 - k), sy: 1 - Math.sin(k * 9) * 0.05 * (1 - k) }); }
    else { const k = clamp((q - 0.5) / 0.42, 0, 1), e = easeInOut(k), [a, b] = g.px(lerp(520, 150, e), lerp(442, 214, e) - step(k)); if (k < 1) { const z = 1 - 0.3 * e; cat(c, a, b, h * z, { pose: 'leap', rot: Math.sin(k * 24) * 0.06 }); PG.drawSprite(c, BONE, a - h * 0.63 * z, b - h * 0.52 * z, 60 * g.s * z, { rot: 0.3 }); } else { const [x, y] = g.px(150, 176); tail(c, x, y, 150 * g.s, -1.5 + Math.sin(t * 8) * 0.2); } overBush(c, g); }
  },
  2(c, g, q, t) { // the ball rolls off with a tail behind it, to the side where the trail will lead
    const f = clamp((q - 0.12) / 0.8, 0, 1), e = f * f * (3 - 2 * f), [a, b] = g.px(lerp(330, -90, e), lerp(566, 470, e) + Math.sin(e * 5) * 10);
    tail(c, a + 12, b - 8, 200 * g.s, -1.7 + Math.sin(t * 12) * 0.12); PG.drawSprite(c, 'img/treats/ball.webp', a, b, 62 * g.s, { rot: -e * 9 });
  },
  3(c, g, q, t) { // she runs along the fence with the sock, a sheet flutters down
    const f = clamp(q / 0.55, 0, 1), [a, b] = g.px(lerp(-90, 830, f), 262 - Math.abs(Math.sin(f * 14)) * 22);
    if (f < 1) { cat(c, a, b, 150 * g.s, { pose: 'leap', flip: true, rot: Math.sin(f * 28) * 0.08 }); PG.drawSprite(c, SOCK, a + 96 * g.s, b - 66 * g.s, 60 * g.s, { rot: Math.sin(t * 9) * 0.3 }); }
    const k = clamp((q - 0.36) / 0.6, 0, 1); if (k > 0) { const [x, y] = g.px(560 + Math.sin(k * 9) * 46 * (1 - k), lerp(250, 452, k)); paper(c, x, y, 78 * g.s, Math.sin(k * 11) * 0.7 * (1 - k) - 0.12); }
  }
};
function startIntro() {
  const n = S.ep.n, seen = P.seen.includes('i' + n), dur = REDUCED ? 0.6 : seen ? 1 : 3; S.intro = { t0: now(), dur }; if (!seen) P.seen.push('i' + n);
  fx(dur, (c, g, q, t) => INTRO[n](c, g, q, t));
  after(dur * 0.2, () => PG.sfx.whoosh()); if (n !== 1) after(dur * 0.35, () => { pose('scared', dur * 0.6, n === 2 ? -1 : 1); say(n === 2 ? 'Мій м\'яч!' : 'Стій!'); });
  if (n === 1 && !REDUCED) say('Тс-с-с…', g => { const [a, b] = g.px(462, 262); return [a, b]; }, dur * 0.27, dur * 0.24);
  after(dur * 0.9, () => { if (n === 1) { rustle('bush'); meow(); } });
  after(dur, endIntro);
}
function endIntro() { if (!S.intro) return; S.intro = null; S.fx = S.fx.filter(f => f.t0 > now()); S.lastTap = now(); if (S.ep.n > 1) A.until = Math.min(A.until, now() + 0.3); renderGoal(true); renderTray(); renderLine(); }
function skipIntro() { S.timers = []; S.bubs = []; S.fx = []; endIntro(); }

/* ================= the end card and the calm yard ================= */
const ICO = { next: '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>', again: '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5"/></svg>'.replace('2.500', '2.5') };
const LEARN = () => EPISODES.filter(e => e.n <= S.ep.n || P.done.includes(e.n)).flatMap(e => e.end.learn);
const skills = (all, fresh) => `<div class="tskill">${all.map((w, i) => `<span style="--i:${i}"${fresh.includes(w) ? ' class="nw"' : ''}>${esc(w)}</span>`).join('')}</div>`;
function showEnd() {
  if (!S.won || S.finale) return;
  const E = S.ep.end; S.okText = E.title; renderGoal(); showNote(E.note + '\n— М.', true);
  endEl.innerHTML = `<h2>${esc(E.title)} <em>+${S.bones} 🦴</em></h2><p>Ти вже вмієш:</p>${skills(LEARN(), E.learn)}<div class="tgo2"><button type="button" class="tbig soft" data-a="again" aria-label="Ще раз">${ICO.again}</button><button type="button" class="tbig" data-a="next">Далі ${ICO.next}</button></div>`;
  endEl.hidden = false;
}
// all stories told: Ava sleeps by her finds, a tail sticks out of the bush, and any story can be played again
function finale() {
  reset(EPISODES[EPISODES.length - 1]); S.finale = true; S.fs = world(yard()); S.trophies = EPISODES.map(e => e.pic);
  Object.assign(A, { x: AVA_BED.x, y: AVA_BED.y, dur: 0, pose: 'sleep', until: 1e9, dir: 1 }); S.dusk = 0; S.duskTo = 0.75;
  endEl.innerHTML = `<h2>Усе вдома!</h2>${skills(EPISODES.flatMap(e => e.end.learn), [])}<p>Зіграти ще раз:</p><div class="tcards">${EPISODES.map(e => `<button type="button" data-n="${e.n}"><img src="${e.pic}" alt="">${esc(e.title)}</button>`).join('')}</div><div class="tgo2"><button type="button" class="tbig" data-a="exit">До інших ігор ${ICO.next}</button></div>`;
  endEl.hidden = false; S.deafTo = now() + 0.6; renderGoal(true); renderAll();
}

/* ================= starting a story ================= */
function reset(E) {
  Object.assign(S, { ep: E, step: 0, line: [], cwd: YARD, prev: YARD, x: {}, events: [], timers: [], fx: [], parts: [], bubs: [], log: [], folk: {}, lab: {}, known: new Set([HOME, YARD]), fresh: new Set(), suggest: [], ghost: [], glow: [], row1: [], row2: [], prints: null, trophies: null,
    won: false, finale: false, intro: null, capOk: false, okText: '', queue: null, busyUntil: 0, off: 0, offAll: 0, help: 0, hints: 0, hintAt: -1, point: '', capText: '', hushTo: 0, catTalk: 0, toy: null, cmds: 0, taps: 0, typedN: 0, fixSaid: false, last: null, snore: false, snoreAt: 0, dusk: 0, duskTo: 0, t0: now(), lastTap: now() });
  V.dur = 0; noteEl.hidden = true; endEl.hidden = true; $('termSheet').hidden = true; inp.value = ''; A.hop = null;
  enterEl.classList.remove('jump');
}
function load(n, resume) {
  const E = EP(n) || EPISODES[0]; if (S.typed) setTyped(false); reset(E); S.deafTo = now() + 0.6;
  S.fs = world(E.tree()); P.last = n;
  // what the earlier stories taught stays on the tray, and the yard keeps its names
  for (const q of EPISODES) if (q.n < E.n) q.steps.forEach(s => (s.give || []).forEach(w => { if (!P.tiles.includes(w)) P.tiles.push(w); }));
  if (E.n > 1) for (const k of ['bush', 'flowers', 'sandbox', 'bed']) S.known.add(join(YARD, k));
  if (E.n === 1) Object.assign(A, { x: AVA_BED.x, y: AVA_BED.y, dur: 0, pose: 'sleep', until: 1e9, dir: 1 }); else Object.assign(A, { x: AVA_HOME.x, y: AVA_HOME.y, dur: 0, pose: 'idle', until: 0, dir: -1 });
  give(E.steps[0].give); S.line = (E.steps[0].line || []).slice();
  const back = resume && P.cur && P.cur.n === E.n ? P.cur.cmds : [];
  if (back.length) comeBack(back); else { P.cur = null; startIntro(); }
  save(); renderGoal(); renderAll();
}
// a story left half way: her commands are played back without the show, and she stands where she stopped
function comeBack(cmds) {
  S.line = []; for (const l of cmds) obey(l, false, true);
  Object.assign(S, { timers: [], fx: [], bubs: [], capOk: false, help: 0, off: 0 }); S.x.gag = null; S.x.dash = true;
  const f = node(spot('sandbox')).children.flipflop; if (f) f.vis = true;
  if (S.step || S.ep.n > 1) Object.assign(A, { ...AVA_HOME, dur: 0, pose: 'idle', until: 0, dir: 1 }); else S.line = (S.ep.steps[0].line || []).slice();
}

/* ================= sheets ================= */
function sheet(title, html) { $('termSheetTitle').textContent = title; $('termSheetBody').innerHTML = html; $('termSheet').hidden = false; inp.blur(); PG.sfx.pick(); }
const anat = parts => `<div class="anat">${parts.map(([w, r, c]) => `<span class="tk ${r}"><b>${esc(w)}</b><i>${esc(c)}</i></span>`).join('')}</div>`;
const CHEAT = [
  ['ls', [['ls', 'prog', 'програма']], 'Що тут є?'], ['cd', [['cd', 'prog', 'перейти'], ['bush', 'dirw', 'куди']], 'Зайти в папку'], ['cd ..', [['cd', 'prog', 'перейти'], ['..', 'dirw', 'назад']], 'Вийти назад'],
  ['ls -a', [['ls', 'prog', 'програма'], ['-a', 'flag', 'прапорець']], 'Показати і сховане'], ['cat', [['cat', 'prog', 'прочитати'], ['note.txt', 'arg', 'що']], 'Прочитати файл']
];
function cheatSheet() {
  sheet('Шпаргалка', CHEAT.map(([k, a, s]) => P.uses[k] ? `<div class="tcheat">${anat(a)}<p>${s}</p></div>` : '<div class="tcheat dots" aria-label="Ще не траплялося">•••</div>').join(''));
}
function episodeSheet() {
  sheet('Історії', EPISODES.map(e => { const d = P.done.includes(e.n), open = d || e.n <= nextEp() || e.n === S.ep.n; return `<button type="button" class="tl${open ? '' : ' later'}" data-n="${e.n}" ${open ? '' : 'disabled'}><img src="${e.pic}" alt=""><span><b>${open ? esc(e.title) : '???'}</b><small>${open ? esc(e.teaser) : `Після історії «${esc(EP(e.n - 1).title)}»`}</small></span>${d ? '<em><svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></em>' : ''}</button>`; }).join(''));
}
function openMan(w) {
  const p = MAN[w] ? w : ACTS.includes(w) ? 'ava' : w === '-a' ? 'ls' : w === '..' || w === '~' ? 'cd' : '', n = node(resolve(w));
  if (p) sheet(p, `<p class="tman">${md(MAN[p].split('\n').slice(1).join('\n'))}</p>`);
  else if (n) sheet(w, `<p class="tman">${esc(uaIn(w, n))}${n.dir ? ` — папка. Зайти: <code>cd ${esc(w)}</code>` : n.note ? ` — файл. Прочитати: <code>cat ${esc(w)}</code>` : ' — річ у дворі'}</p>`);
}
function historySheet() { if (S.log.length) sheet('Що вже було', `<div class="thist">${S.log.map(e => cmdHtml(e) + e.lines.map(l => `<div class="ln ${l.cls}">${l.cls === 'tr' ? l.html : esc(l.text)}</div>`).join('')).join('')}</div>`); }

/* ================= touches ================= */
const tray = $('termTray');
// a double tap must not go through to a screen that has just appeared, nor skip a theft before it is seen
el.addEventListener('click', ev => {
  const t = now(), early = S.intro && t - S.intro.t0 < Math.min(1, S.intro.dur / 2) && ev.target.closest('#termPanel');
  if ((t < S.deafTo || early) && !ev.target.closest('#termBack')) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
let press = 0, pressed = false; // a long press on a tile opens its page of the manual
tray.addEventListener('pointerdown', ev => { const b = ev.target.closest('.tile3'); pressed = false; clearTimeout(press); if (b && b.dataset.w !== '↻') press = setTimeout(() => { pressed = true; PG.buzz(PG.HAP.soft); openMan(b.dataset.w); }, 520); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => tray.addEventListener(t, () => clearTimeout(press)));
$('termRow2').addEventListener('scroll', () => clearTimeout(press), { passive: true });
let tap = { t: -9, x: 0, y: 0 }; // the row changes under the finger, so the second half of a double tap is not a new choice
tray.addEventListener('click', ev => {
  const b = ev.target.closest('.tile3'), t = now(), again = t - tap.t < 0.35 && Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) < 24; tap = { t, x: ev.clientX, y: ev.clientY };
  if (b && !pressed && !again) tapWord(b.dataset.w); pressed = false;
});
lineEl.addEventListener('click', ev => { const b = ev.target.closest('.w'); if (!b || S.won) return; if (b.classList.contains('ghost')) enter(); else if (b.dataset.i != null) dropWord(+b.dataset.i); });
$('termDel').addEventListener('click', () => { if (S.typed) { inp.value = inp.value.replace(/\S+\s*$/, ''); PG.sfx.back(); renderChips(); renderLine(); inp.focus(); } else dropWord(); });
$('termHint').addEventListener('click', hint);
$('termKb').addEventListener('click', () => { if (S.intro) skipIntro(); PG.sfx.pick(); if (!S.won) setTyped(!S.typed); });
// keep the phone keyboard up while she taps around it
for (const b of [enterEl, $('termDel'), $('termHint'), chips]) b.addEventListener('pointerdown', ev => { if (S.typed && document.activeElement === inp && ev.target.closest('button')) ev.preventDefault(); });
enterEl.addEventListener('click', enter);
$('termForm').addEventListener('submit', ev => { ev.preventDefault(); enter(); });
chips.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; PG.sfx.pick();
  if (b.dataset.k === 'up') histMove(-1); else if (b.dataset.s) { inp.value += b.dataset.s; renderChips(); renderLine(); }
  else { const x = chips._c[+b.dataset.i]; if (x.sg) { S.suggest = []; inp.value = x.full; if (RISKY.includes(tokens(x.full)[0])) { renderChips(); renderLine(); } else enter(); } else complete(x.full); }
  inp.focus();
});
inp.addEventListener('input', () => { S.suggest = []; S.lastTap = now(); renderChips(); renderLine(); });
inp.addEventListener('keydown', ev => { if (ev.key === 'Tab') { ev.preventDefault(); tab(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); histMove(-1); } else if (ev.key === 'ArrowDown') { ev.preventDefault(); histMove(1); } });
// a real keyboard: just start typing
document.addEventListener('keydown', ev => {
  if (el.hidden || !$('termSheet').hidden || S.won || S.finale || document.activeElement === inp || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === 'Enter' && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) enter(); else if (ev.key.length === 1 && ev.key !== ' ') { if (S.intro) skipIntro(); setTyped(true); }
});
function hit(x, y) { // the nearest thing under the finger, named or not
  if (!G) return null; const n = node(S.cwd), o = []; if (!n) return null;
  for (const k of Object.keys(n.children)) { if (n.children[k].gone) continue; const p = thingAt(S.cwd, k, n.children[k], G); if (!p) continue; const d = Math.min(Math.hypot(x - p.x, y - p.y) - p.r, S.known.has(join(S.cwd, k)) ? Math.max(Math.abs(x - p.lx) - 44, Math.abs(y - p.ly) - 24) : 99); if (d < 8) o.push([d, k]); }
  o.sort((a, b) => a[0] - b[0]); return o.length ? o[0][1] : null;
}
const nameOn = k => S.known.has(join(S.cwd, k)) ? k : null;
cv.addEventListener('click', ev => {
  const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  const yardAt = (px0, py0, rad) => { const [a, b] = G.px(px0, py0); return Math.hypot(x - a, y - b) < Math.max(26, rad * G.s); }, green = () => LOW.find(q => yardAt(...q));
  if (S.finale) { // a calm yard, but everything in it answers
    if (!G) return; const i = TROPHY.findIndex(q => yardAt(q[0], q[1] - 24, 40)), low = green();
    if (y < G.px(0, 260)[1] && x < G.px(260, 0)[0]) { rustle('bush'); meow(); S.bubs = [{ who: g => g.px(150, 126), text: [B.meow, 'Я сплю.', 'Хвіст не чіпати!', 'Нічия!'][S.catTalk++ % 4], t0: now(), place: YARD }]; }
    else if (i >= 0) { S.toy = { i, t0: now() }; PG.sfx.pop(); PG.buzz(PG.HAP.light); }
    else if (A.pose === 'sleep' && S.head && Math.hypot(x - S.head[0], y - S.head[1] - 20) < 70) { A.pose = 'happy'; A.until = now() + 1.6; A.hop = { t0: now(), dur: 0.35, h: 24 }; bark(); say('Гав!'); after(1.7, () => { A.pose = 'sleep'; A.until = 1e9; }); }
    else if (low) rustle(low); else { const p = ['flowers', 'sandbox'].find(q => yardAt(POS[q].x, POS[q].y, POS[q].r)); if (p) rustle(p); }
    return;
  }
  if (S.intro) { skipIntro(); return; }
  if (S.won) { skip(); return; }
  if (now() < S.busyUntil) { skip(); return; }
  const k = hit(x, y);
  if (k && nameOn(k)) { if (S.typed) { inp.value = (inp.value ? inp.value.replace(/\s*$/, ' ') : '') + k; renderChips(); renderLine(); inp.focus(); } else { if (!S.line.length && !has(isDir(k) ? 'cd' : 'cat')) { if (node(S.cwd).children[k].cat) { meow(); say(S.catTalk++ % 2 ? B.self2 : B.self, mid(S.cwd, k, -20)); return; } lookTo(k); say(k === 'bed' ? 'Моє ліжко!' : 'Гав?'); return; } tapWord(k); lookTo(k); } return; }
  // asleep she only snores louder, and the green button jumps
  if (S.head && Math.hypot(x - S.head[0], y - S.head[1] - 36) < 56) { if (A.pose === 'sleep') { snore(0.09); say('Хр-р-р…'); if (!REDUCED) A.hop = { t0: now(), dur: 0.25, h: 5 }; PG.buzz(PG.HAP.tick); S.lastTap = now() - 7; return; } A.hop = { t0: now(), dur: 0.3, h: 18 }; bark(); return; } // a pat for Ava
  const point = w => { S.point = w; S.lastTap = now(); renderTray(); renderLine(); };
  if (k && has('ls') && !S.typed) {
    lookTo(k); PG.sfx.tick();
    if (has('-a') && S.events.some(q => q.listed === S.cwd)) { say(B.hid); S.line = ['ls']; point('-a'); } else { say(B.what); point('ls'); }
    if (inYard() && POS[k]) rustle(k); return;
  }
  if (inYard()) { const low = green(); if (low) rustle(low); else if (k && POS[k]) { rustle(k); if (k === 'bush' && S.ep.n === 1 && !S.step) meow(); } }
});
noteEl.addEventListener('click', () => { noteEl.hidden = true; PG.sfx.tick(); });
out.addEventListener('click', historySheet);
$('termBook').addEventListener('click', cheatSheet);
$('termLvl').addEventListener('click', episodeSheet);
$('termSheet').addEventListener('click', ev => { const b = ev.target.closest('[data-n]'); if (b && !b.disabled) { PG.sfx.pick(); quitLog(); load(+b.dataset.n); } else if (ev.target === $('termSheet') || ev.target.closest('#termSheetClose')) { $('termSheet').hidden = true; PG.sfx.back(); } });
endEl.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; PG.sfx.pick(); PG.buzz(PG.HAP.light);
  if (b.dataset.n) load(+b.dataset.n); else if (b.dataset.a === 'again') load(S.ep.n); else if (b.dataset.a === 'exit') close(); else if (S.ep.n < EPISODES.length) load(S.ep.n + 1); else finale();
});
$('termBack').addEventListener('click', close);

/* ================= the screen above the phone keyboard ================= */
// iPhone does not always tell the page that its keyboard is up (the visual viewport keeps its full height), so while the
// command line has focus the screen assumes the keyboard height from the screen size and packs everything above it.
// When the phone does report it (Android, Safari in a tab), the reported height wins.
let fullH = 0;
function fitViewport() {
  const vv = window.visualViewport;
  fullH = Math.max(fullH, window.innerHeight);
  let h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
  const touch = !!window.matchMedia && matchMedia('(pointer: coarse)').matches; // a hardware keyboard covers nothing
  const focused = touch && document.activeElement === inp, reported = h < fullH * 0.85;
  // the iPhone keyboard with its ✓ bar is about 395 pt tall on a Max/Plus screen (measured), ~372 pt on a 6.1" one, 262 pt on an SE
  if (focused && !reported) { const sh = Math.max(screen.height || 0, fullH), side = window.innerWidth > window.innerHeight; h = fullH - (side ? 200 : sh >= 900 ? 395 : sh >= 780 ? 372 : 262) - 4; top = 0; }
  el.style.setProperty('--vvh', h + 'px'); el.style.setProperty('--vvt', top + 'px');
  el.classList.toggle('kb', focused || reported);
  measure();
}
if (window.visualViewport) { visualViewport.addEventListener('resize', () => { if (!el.hidden) fitViewport(); }); visualViewport.addEventListener('scroll', () => { if (!el.hidden) fitViewport(); }); }
window.addEventListener('resize', () => { if (!el.hidden) fitViewport(); });
window.addEventListener('orientationchange', () => { fullH = 0; setTimeout(() => { if (!el.hidden) fitViewport(); }, 400); });
inp.addEventListener('focus', () => { fitViewport(); window.scrollTo(0, 0); setTimeout(fitViewport, 350); setTimeout(fitViewport, 800); });
inp.addEventListener('blur', () => setTimeout(() => { if (!el.hidden) fitViewport(); }, 120));

/* ================= opening and closing ================= */
const nextEp = () => { const e = EPISODES.find(q => !P.done.includes(q.n)); return e ? e.n : EPISODES.length + 1; };
function open(n) {
  el.hidden = false; const q = EP(+n) ? +n : nextEp();
  if (q > EPISODES.length) finale(); else load(q, true);
  fitViewport(); cancelAnimationFrame(raf); lastT = now(); draw();
  PG.log('term_open', { v: 3, ep: S.finale ? 0 : S.ep.n });
}
function quitLog() { if (S.ep && !S.won && !S.finale) PG.log('term_quit', { ep: S.ep.n, step: S.step, sec: Math.round(now() - S.t0), cmds: S.cmds }); }
function close() {
  if (el.hidden) return; quitLog(); if (S.typed) setTyped(false);
  inp.blur(); el.hidden = true; $('termSheet').hidden = true; cancelAnimationFrame(raf); S.timers = []; S.queue = null; save();
  if (PG.levels && PG.levels.openLibrary) PG.levels.openLibrary();
}
// the tile in the library: Mira's tail and Ava's bone on a dark terminal
let ICON = null;
function icon() {
  if (ICON) return ICON;
  const b = document.createElement('canvas'); b.width = b.height = 144; const c = b.getContext('2d'); c.scale(1.5, 1.5);
  c.fillStyle = '#231F36'; rr(c, 2, 2, 92, 92, 24); c.fill(); c.fillStyle = '#7CE38B'; c.font = '900 24px ui-monospace, Menlo, monospace'; c.textBaseline = 'middle'; c.fillText('>_', 14, 24);
  const ok = PG.sprite(CAT) && PG.sprite('img/treats/bone.webp');
  if (ok) { tail(c, 60, 62, 118, -1.95); PG.drawSprite(c, 'img/treats/bone.webp', 38, 62, 46, { rot: 0.5 }); } else PG.ava.bone(c, 46, 60, 44, -0.5);
  const url = b.toDataURL(); if (ok) ICON = url; return url;
}
const debug = { // for tests/term.test.mjs
  run: l => run(l, true), tap: w => tapWord(w), skip, load: n => load(n), at: k => { const p = thingAt(S.cwd, k, node(S.cwd).children[k], geometry()); return { x: p.x, y: p.y }; }, hit: k => { const n = node(S.cwd).children[k], p = n && nameOn(k) && thingAt(S.cwd, k, n, geometry()); return p ? { x: p.x, y: p.y } : null; },
  state() {
    const g = geometry(), n = node(S.cwd), l = S.log.at(-1), names = Object.keys(n.children).filter(k => k[0] !== '.').sort();
    return { ep: S.ep.n, step: S.step, cwd: show(S.cwd), line: S.line.slice(), runnable: runnable(), busy: now() < S.busyUntil || !!S.queue, intro: !!S.intro, deaf: now() < S.deafTo || !!S.intro && now() - S.intro.t0 < Math.min(1, S.intro.dur / 2), won: S.won, finale: S.finale, cmds: S.cmds, off: S.off, help: S.help, glow: S.glow, ghost: S.ghost, need: need(), known: known(), names, row1: S.row1, row2: S.row2, pose: A.pose,
      last: S.last ? S.last.line : '', ok: !!(S.last && S.last.ok), fixed: !!(S.last && S.last.typoFixed), errors: l ? l.lines.filter(x => x.cls === 'er').length : 0, out: l ? l.lines.map(x => x.text) : [], suggest: S.suggest,
      spots: known().map(k => { const p = thingAt(S.cwd, k, n.children[k], g); return { name: k, x: Math.round(p.x), y: Math.round(p.y) }; }) };
  },
  texts: () => ({ says: EPISODES.flatMap(e => e.steps.map(s => s.say).concat(e.theft)).concat(BACK, Object.values(TO), Object.values(IN).map(w => `Хтось ${w}! Туди!`)), bubbles: Object.values(B).map(plain), notes: EPISODES.flatMap(e => { const o = [e.end.note + '\n— М.'], walk = d => Object.values(d.children || d).forEach(q => q.dir ? walk(q) : q.note && o.push(q.text)); walk({ children: e.tree() }); return o; }) })
};
PG.term = { open, close, done: () => P.done.length, total: EPISODES.length, icon, teaser: () => (EP(nextEp()) || { hook: 'Усе вдома!' }).hook, debug };
})();
