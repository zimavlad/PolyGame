// Термінал Ави: a playful Linux terminal course on a phone. A real command line (typed on the phone keyboard) over a
// little picture of the house: `cd` makes Ava run to another room, `ls` lets her look around, `cat` reads a note.
// Section 1 "Ава слухається" teaches the grammar (program, argument, flags) on Ava herself; section 2 "Пошук кісточки"
// teaches pwd, ls, cd, cat, paths, Tab, ~ and hidden files on a hunt for her bone. A DOM screen, not a canvas arcade:
// it needs a real text field and has to live above the on-screen keyboard.
(function () {
'use strict';
const PG = window.PG;
const { store, $ } = PG;
const HOME = '/home/polina';
const KEY = 'polygame.term';

/* ================= file system ================= */
const D = (children = {}) => ({ dir: true, children });
const F = text => ({ dir: false, text });
function house() {
  return D({
    kitchen: D({
      'bowl.txt': F('Миска Ави. Порожня 😢'),
      fridge: D({ 'sausage.txt': F('Сосиска! Смачно, але Ава шукає кісточку.') })
    }),
    yard: D({
      'ball.txt': F("Улюблений м'ячик Ави ⚾"),
      doghouse: D({ 'blanket.txt': F('Тепла ковдрочка в будці.') }),
      garden: D({ 'flowers.txt': F('Тюльпани. Ава їх нюхає, але не їсть 🌷') })
    }),
    bedroom: D({
      'bed.txt': F('Ліжко Полі. Ава любить тут спати, коли ніхто не бачить.'),
      'sock.txt': F('Шкарпетка! Ава вкрала її ще вчора 🧦'),
      under_bed: D({ 'toy.txt': F('Загублений ведмедик 🧸') })
    })
  });
}
function root(homeTree) {
  return D({
    bin: D({ ls: F('(це сама програма ls)'), cd: F('(а це програма cd)'), cat: F('(і cat теж тут живе)') }),
    etc: D({ hostname: F('ava') }),
    tmp: D({}),
    home: D({ polina: homeTree })
  });
}
const put = (tree, path, node) => { const parts = path.split('/'); let d = tree; for (const p of parts.slice(0, -1)) d = d.children[p]; d.children[parts.at(-1)] = node; return tree; };

/* ================= levels ================= */
const isAva = (e, action) => e.ok && e.cmd === 'ava' && e.ava && e.ava.action === action;
const at = p => p === '~' ? HOME : HOME + '/' + p;
const SMELLS = [
  { dir: 'kitchen/fridge', smell: 'сосисками й холодом 🧊' },
  { dir: 'yard/doghouse', smell: 'сіном і самою Авою 🏠' },
  { dir: 'yard/garden', smell: 'квітами 🌷' },
  { dir: 'bedroom/under_bed', smell: 'шкарпетками 🧦' }
];
const LEVELS = [
  { n: 1, part: 'Ава слухається', title: 'Ава, сидіти!', room: false,
    intro: 'Привіт, Поля! Це термінал. Тут комп\'ютеру не тицяють, а пишуть команди. Почнемо з мене!',
    goals: [
      { task: 'Команда — це програма і що їй зробити. Напиши <code>ava sit</code> і натисни Enter', hint: 'ava sit', check: e => isAva(e, 'sit'), say: 'ava — це програма, sit — аргумент: що саме зробити.' },
      { task: 'Хай Ава підстрибне: <code>ava jump</code>', hint: 'ava jump', check: e => isAva(e, 'jump') },
      { task: 'Тепер сама: вклади Аву спати. «Спати» англійською — sleep', hint: 'ava sleep', check: e => isAva(e, 'sleep') }
    ] },
  { n: 2, part: 'Ава слухається', title: 'Прапорці', room: false,
    intro: 'Прапорці міняють, ЯК виконати команду. Вони починаються з риски.',
    goals: [
      { task: 'Хай Ава гавкне тричі: <code>ava bark -n 3</code>', hint: 'ava bark -n 3', check: e => isAva(e, 'bark') && e.ava.n === 3, say: '-n — прапорець «скільки разів», 3 — його значення.' },
      { task: 'А тепер 5 разів. Склади команду сама', hint: 'ava bark -n 5', check: e => isAva(e, 'bark') && e.ava.n === 5 },
      { task: 'Довгі прапорці пишуть з двома рисками: <code>ava run --fast</code>', hint: 'ava run --fast', check: e => isAva(e, 'run') && e.ava.fast },
      { task: 'У кожної програми є довідка. Напиши <code>ava --help</code>', hint: 'ava --help', check: e => e.ok && e.cmd === 'ava' && e.ava && e.ava.help, say: '--help є майже в кожної програми в Linux. Запам\'ятай!' },
      { task: 'Знайди в довідці, як Аві принести м\'ячик, і зроби це', hint: 'ava fetch ball', check: e => isAva(e, 'fetch') && e.ava.item === 'ball' }
    ] },
  { n: 3, part: 'Ава слухається', title: 'Справжні команди', room: false,
    intro: 'Ці команди працюють у справжньому Linux. Ти вже хакерка!',
    goals: [
      { task: 'Хто ти в цьому комп\'ютері? <code>whoami</code>', hint: 'whoami', check: e => e.ok && e.cmd === 'whoami' },
      { task: '<code>echo</code> повторює слова. Напиши <code>echo hello Ava</code>', hint: 'echo hello Ava', check: e => e.ok && e.cmd === 'echo' && e.args.length > 0 },
      { task: 'Натисни <b>↑</b> над клавіатурою: повернеться попередня команда. Потім Enter', hint: 'кнопка ↑, а потім Enter', check: e => e.ok && e.fromHistory, say: 'Стрілка вгору економить купу часу. Програмісти тиснуть її постійно.' },
      { task: 'Подивись усе, що ти писала: <code>history</code>', hint: 'history', check: e => e.ok && e.cmd === 'history' },
      { task: 'Очисти екран: <code>clear</code>', hint: 'clear', check: e => e.ok && e.cmd === 'clear' },
      { task: 'Які команди є в терміналі? <code>help</code>', hint: 'help', check: e => e.ok && e.cmd === 'help' }
    ] },
  { n: 4, part: 'Пошук кісточки', title: 'Де я?',
    intro: 'Ой-ой. Я загубила кісточку 🦴 Допоможеш знайти? Спершу розберімося, де ми.',
    tree: () => { const h = house(); h.children['note.txt'] = F('Поля! Я загубила кісточку 🦴\nВона десь у будинку. Допоможи!\n— Ава'); return h; },
    goals: [
      { task: '<code>pwd</code> показує, де ти зараз. Напиши <code>pwd</code>', hint: 'pwd', check: e => e.ok && e.cmd === 'pwd', say: '/home/polina — це твоя домашня папка. Скорочено її пишуть як ~' },
      { task: 'Роззирнися: <code>ls</code> показує, що тут є', hint: 'ls', check: e => e.ok && e.listed === HOME, say: 'Сині — це папки (кімнати), білі — файли.' },
      { task: 'Тут лежить записка. Прочитай її: <code>cat note.txt</code>', hint: 'cat note.txt', check: e => e.ok && e.read === at('note.txt') },
      { task: 'Можна зазирнути в кімнату, не заходячи: <code>ls kitchen</code>', hint: 'ls kitchen', check: e => e.ok && e.listed === at('kitchen') }
    ] },
  { n: 5, part: 'Пошук кісточки', title: 'Подорож по дому',
    intro: 'Вчора я гралася у дворі. Ходімо туди!',
    tree: () => {
      const h = house();
      h.children['note.txt'] = F('Вчора я гралася у дворі (yard). Може, кісточка там?');
      h.children.yard.children['ball.txt'] = F("Тут тільки м'ячик ⚾\nХм… А з кухні (kitchen) пахне чимось смачним!");
      h.children.kitchen.children['bone.txt'] = F('🦴 Кісточка! Ура! Ава щаслива!');
      return h;
    },
    goals: [
      { task: '<code>cd</code> переходить у папку. Іди у двір: <code>cd yard</code>', hint: 'cd yard', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('yard'), say: 'Подивись на підпис ліворуч від $: тепер там ~/yard' },
      { task: 'Роззирнися у дворі', hint: 'ls', check: e => e.ok && e.listed === at('yard') },
      { task: 'Прочитай, що написано про м\'ячик', hint: 'cat ball.txt', check: e => e.ok && e.read === at('yard/ball.txt') },
      { task: 'Повернися назад: <code>cd ..</code> (дві крапки — це «на крок вище»)', hint: 'cd ..', check: e => e.ok && e.cmd === 'cd' && e.cwd === HOME && e.cwdBefore !== HOME },
      { task: 'Тепер сама: знайди кісточку на кухні', hint: 'cd kitchen, потім ls, потім cat bone.txt', check: e => e.ok && e.read === at('kitchen/bone.txt') }
    ] },
  { n: 6, part: 'Пошук кісточки', title: 'Довгі шляхи й Tab',
    intro: 'Кімнати бувають у кімнатах. Ось як ходити швидко.',
    tree: () => put(house(), 'yard/garden/bone.txt', F('🦴 Кісточка в саду! Ти дістала її, навіть не заходячи в сад!')),
    goals: [
      { task: 'Можна пройти дві кімнати одразу: <code>cd yard/doghouse</code>', hint: 'cd yard/doghouse', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('yard/doghouse') && e.cwdBefore !== at('yard'), say: 'Скісна риска / розділяє папки в шляху.' },
      { task: 'Що в будці?', hint: 'ls', check: e => e.ok && e.listed === at('yard/doghouse') },
      { task: 'Додому одним стрибком: <code>cd ~</code> (тильда — це твій дім)', hint: 'cd ~', check: e => e.ok && e.cmd === 'cd' && e.cwd === HOME && e.cwdBefore !== HOME && e.cwdBefore !== at('yard'), say: 'Просто cd без нічого теж веде додому.' },
      { task: 'Набери <code>cd bed</code> і натисни <b>⇥ Tab</b>: термінал допише сам. Потім Enter', hint: 'cd bed, потім кнопка ⇥ Tab, потім Enter', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('bedroom') && e.usedTab },
      { task: 'Кісточка в саду (yard/garden). Прочитай bone.txt, не виходячи зі спальні', hint: 'cat ../yard/garden/bone.txt  або  cat ~/yard/garden/bone.txt', check: e => e.ok && e.read === at('yard/garden/bone.txt') && e.cwd !== at('yard/garden') }
    ] },
  { n: 7, part: 'Пошук кісточки', title: 'Слідами Ави',
    intro: 'Я лишила ланцюжок підказок. Почни з clue.txt удома. Далі — сама!',
    tree: () => {
      const h = house();
      h.children['clue.txt'] = F('Підказка 1 🔎\nСпершу я дрімала в спальні під ліжком (bedroom/under_bed).');
      put(h, 'bedroom/under_bed/clue.txt', F('Підказка 2 🔎\nПотім я зазирнула в холодильник на кухні (kitchen/fridge).'));
      put(h, 'kitchen/fridge/clue.txt', F('Підказка 3 🔎\nА сховала я кісточку там, де сплю вночі. У дворі є така хатинка…'));
      put(h, 'yard/doghouse/bone.txt', F('🦴 Знайшла! Ти справжня слідопитка!'));
      return h;
    },
    goals: [
      { task: 'Прочитай першу підказку', hint: 'cat clue.txt', check: e => e.ok && e.read === at('clue.txt') },
      { task: 'Знайди й прочитай другу підказку', hint: 'cd bedroom/under_bed, потім cat clue.txt', check: e => e.ok && e.read === at('bedroom/under_bed/clue.txt') },
      { task: 'Знайди третю підказку', hint: 'cd ~/kitchen/fridge, потім cat clue.txt', check: e => e.ok && e.read === at('kitchen/fridge/clue.txt') },
      { task: 'Знайди кісточку!', hint: 'cd ~/yard/doghouse, потім ls і cat bone.txt', check: e => e.ok && e.read === at('yard/doghouse/bone.txt') }
    ] },
  { n: 8, part: 'Пошук кісточки', title: 'Файли-невидимки',
    intro: 'Останнє випробування. Цього разу я сховала кісточку ДУЖЕ хитро.',
    tree: S => {
      const h = house(), spot = S.spot;
      h.children['secret.txt'] = F(`Цього разу кісточка — невидимка! 👻\nФайли, чия назва починається з крапки, звичайний ls не показує.\nЇх видно тільки з прапорцем: ls -a\n\nШукай там, де пахне ${spot.smell}`);
      put(h, spot.dir + '/.bone.txt', F('🦴 Ти знайшла невидимку! Тепер ти знаєш секрет справжніх хакерів, Поля!'));
      return h;
    },
    setup: S => { S.spot = PG.pick(SMELLS); },
    goals: [
      { task: 'Прочитай secret.txt', hint: 'cat secret.txt', check: e => e.ok && e.read === at('secret.txt') },
      { task: 'Піди туди, де пахне, і подивись з невидимками: <code>ls -a</code>', hint: S => `cd ~/${S.spot.dir}, потім ls -a`, check: (e, S) => e.ok && e.listed === at(S.spot.dir) && e.all, say: '. — це «ця папка», .. — «папка вище». Вони теж приховані!' },
      { task: 'Прочитай невидимий файл', hint: 'cat .bone.txt', check: (e, S) => e.ok && e.read === at(S.spot.dir + '/.bone.txt') }
    ] }
];

/* ================= commands ================= */
const HELP = [
  ['ava', 'команди для Ави (ava --help)'],
  ['pwd', 'де я зараз?'],
  ['ls', 'що тут є? (ls -a — і невидимки)'],
  ['cd', 'перейти в папку (cd .. — вище, cd ~ — додому)'],
  ['cat', 'прочитати файл'],
  ['echo', 'повторити слова'],
  ['whoami', 'хто я?'],
  ['history', 'що я вже писала'],
  ['clear', 'очистити екран'],
  ['man', 'довідка про команду: man ls'],
  ['help', 'цей список']
];
const CMDS = HELP.map(h => h[0]).concat(['exit', 'sudo', 'rm', 'mkdir', 'mv', 'cp', 'touch']);
const MAN = {
  ava: 'ava ДІЯ [ПРАПОРЦІ]\nКерує Авою. Дії: sit, jump, sleep, bark, run, fetch.\n  ava bark -n 3     гавкнути 3 рази\n  ava run --fast    бігти швидко\n  ava fetch ball    принести м\'ячик (є ще: sock, toy, bone)',
  pwd: 'pwd — print working directory.\nПоказує повний шлях до папки, де ти зараз.',
  ls: 'ls [-a] [ПАПКА]\nlist — показує, що лежить у папці.\n  ls          у цій папці\n  ls yard     у папці yard\n  ls -a       разом із прихованими файлами (з крапкою на початку)',
  cd: 'cd [ПАПКА]\nchange directory — перейти в іншу папку.\n  cd yard     у двір\n  cd ..       на крок вище\n  cd ~        додому (або просто cd)\n  cd -        туди, де була перед цим',
  cat: 'cat ФАЙЛ\nПоказує вміст файлу. Колись так склеювали (concatenate) файли, звідси й назва.',
  echo: 'echo СЛОВА\nПросто повторює слова. Знадобиться пізніше, щоб записувати текст у файли.',
  whoami: 'whoami — who am I?\nІм\'я користувача, під яким ти працюєш.',
  history: 'history — список команд, які ти вже писала. ↑ повертає їх по одній.',
  clear: 'clear — очищає екран. Нічого не видаляє, просто прибирає текст.',
  man: 'man КОМАНДА — manual, тобто довідка. Ось як ти зараз її читаєш!',
  help: 'help — список команд цього терміналу.'
};
const ITEMS = { ball: ["м'ячик", '⚾'], sock: ['шкарпетку', '🧦'], toy: ['ведмедика', '🧸'], bone: ['кісточку', '🦴'] };
// a Ukrainian (or Russian) keyboard typed where Latin letters were meant: map the keys back
const UA = { 'й': 'q', 'ц': 'w', 'у': 'e', 'к': 'r', 'е': 't', 'н': 'y', 'г': 'u', 'ш': 'i', 'щ': 'o', 'з': 'p', 'х': '[', 'ї': ']', 'ъ': ']', 'ф': 'a', 'і': 's', 'ы': 's', 'в': 'd', 'а': 'f', 'п': 'g', 'р': 'h', 'о': 'j', 'л': 'k', 'д': 'l', 'ж': ';', 'є': "'", 'э': "'", 'я': 'z', 'ч': 'x', 'с': 'c', 'м': 'v', 'и': 'b', 'т': 'n', 'ь': 'm', 'б': ',', 'ю': '.' };
const fromUA = w => [...w.toLowerCase()].map(c => UA[c] || c).join('');
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const closest = (w, list, max = 2) => { let best = null, bd = max + 1; for (const c of list) { const d = lev(w, c); if (d < bd) { bd = d; best = c; } } return best; };
// phones "help" with punctuation: -- becomes an em dash, quotes curl
const clean = s => s.replace(/[—–]/g, '--').replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/ /g, ' ');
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

/* ================= state ================= */
const save = () => store.set(KEY, P);
let P = store.get(KEY, null);
if (!P || typeof P !== 'object') P = { done: [] };
if (!Array.isArray(P.done)) P.done = [];
const unlocked = () => Math.min(LEVELS.length, (P.done.length ? Math.max(...P.done) : 0) + 1);

const S = { lv: null, fs: null, cwd: HOME, prev: HOME, goal: 0, hist: [], hIdx: -1, draft: '', usedTab: false, fromHist: false,
  seen: new Set(), seenAll: new Set(), pose: 'idle', poseUntil: 0, runIn: -9, item: null, bubble: null, errs: 0, hints: 0, cmds: 0, t0: 0, won: false, parts: [] };

const norm = abs => { const out = []; for (const p of abs.split('/')) { if (!p || p === '.') continue; if (p === '..') out.pop(); else out.push(p); } return '/' + out.join('/'); };
function resolve(p) {
  if (p == null || p === '' || p === '~') return HOME;
  if (p.startsWith('~/')) return norm(HOME + p.slice(1));
  if (p.startsWith('/')) return norm(p);
  return norm(S.cwd + '/' + p);
}
function node(abs) {
  let d = S.fs;
  for (const p of abs.split('/').filter(Boolean)) { if (!d.dir || !d.children[p]) return null; d = d.children[p]; }
  return d;
}
const show = abs => abs === HOME ? '~' : abs.startsWith(HOME + '/') ? '~' + abs.slice(HOME.length) : abs;
const base = abs => abs === '/' ? '/' : abs.split('/').pop();
const ROOMS = { polina: 'Дім', kitchen: 'Кухня', yard: 'Двір', bedroom: 'Спальня', doghouse: 'Будка', garden: 'Сад', fridge: 'Холодильник', under_bed: 'Під ліжком', '/': 'Корінь диска', home: 'Усі домашні папки', bin: 'Програми', etc: 'Налаштування', tmp: 'Тимчасове' };
const ROOMC = { polina: ['#FFE3C2', '#F9C7A0'], kitchen: ['#FFF1C9', '#F7D98B'], yard: ['#D7F5C4', '#9FD98A'], bedroom: ['#E6DCFF', '#C3B2F5'], doghouse: ['#F2DCC4', '#D4AE86'], garden: ['#E1F7D2', '#B5E39A'], fridge: ['#DDF3FF', '#A9D8F5'], under_bed: ['#D9D3EE', '#A99DD0'] };
const EMO = { note: '📝', clue: '🔎', bone: '🦴', ball: '⚾', bowl: '🥣', sausage: '🌭', blanket: '🧣', flowers: '🌷', bed: '🛏️', sock: '🧦', toy: '🧸', secret: '✉️',
  kitchen: '🍳', yard: '🌳', bedroom: '🛌', doghouse: '🏠', garden: '🌻', fridge: '🧊', under_bed: '🕳️', home: '🏘️', polina: '🏡', bin: '⚙️', etc: '🗂️', tmp: '🗑️', hostname: '🏷️', ls: '⚙️', cd: '⚙️', cat: '⚙️' };
const emo = (name, isDir) => EMO[name.replace(/^\./, '').replace(/\.[a-z]+$/, '')] || (isDir ? '📁' : '📄');

/* ================= DOM ================= */
const el = $('term'), out = $('termOut'), inp = $('termIn'), chips = $('termChips'), goalEl = $('termGoal'), cv = $('termWorld');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function print(html, cls) {
  const d = document.createElement('div'); d.className = 'ln' + (cls ? ' ' + cls : ''); d.innerHTML = html; out.appendChild(d);
  while (out.childElementCount > 400) out.firstChild.remove();
  out.scrollTop = out.scrollHeight;
}
const txt = (s, cls) => print(esc(s).replace(/\n/g, '<br>'), cls);
const prompt = () => `<span class="pu">polina@ava</span>:<span class="pp">${esc(show(S.cwd))}</span>$ `;
function avaSays(s) { print(`<span class="av">🐶 ${esc(s)}</span>`); if (s.length <= 30) S.bubble = { text: s, t: performance.now() / 1000 }; }
function setPrompt() { $('termPs').innerHTML = `<span class="pp">${esc(show(S.cwd))}</span>$`; } // short: the input line has little room

/* ================= running a command ================= */
function run(raw) {
  const line = clean(raw).trim();
  print(prompt() + esc(line), 'cmd');
  const e = { raw: line, ok: false, cmd: '', args: [], cwdBefore: S.cwd, fromHistory: S.fromHist, usedTab: S.usedTab };
  S.fromHist = false; S.usedTab = false;
  if (!line) { setPrompt(); return; }
  if (S.hist.at(-1) !== line) S.hist.push(line);
  S.hIdx = -1; S.cmds++;
  const tk = tokens(line); let cmd = tk[0] || ''; const rest = tk.slice(1);
  e.cmd = cmd; e.args = rest.filter(a => !a.startsWith('-'));
  try { exec(cmd, rest, e); } catch (err) { txt('Щось пішло не так: ' + err.message, 'er'); }
  e.cwd = S.cwd;
  if (!e.ok) { S.errs++; if (S.errs >= 2) goalEl.classList.add('needhint'); }
  checkGoal(e);
  setPrompt(); renderChips();
}
function err(english, ukr) { txt(english, 'er'); if (ukr) txt(ukr, 'tr'); PG.sfx.bad(); PG.buzz(PG.HAP.thud); }
function exec(cmd, a, e) {
  const flags = a.filter(x => x.startsWith('-'));
  switch (cmd) {
    case 'ava': return ava(a, e);
    case 'help':
      txt('Команди, які знає цей термінал:');
      print(HELP.map(([c, d]) => `<span class="kc">${c.padEnd(8)}</span> ${esc(d)}`).join('<br>'));
      txt('↑ — попередня команда, ⇥ Tab — дописати назву', 'tr');
      e.ok = true; return;
    case 'man': {
      const c = a[0];
      if (!c) return err('What manual page do you want?', 'Напиши, про що довідка: man ls');
      if (!MAN[c]) return err(`No manual entry for ${c}`, `Довідки про «${c}» немає`);
      txt(MAN[c], 'mn'); e.ok = true; return;
    }
    case 'clear': out.innerHTML = ''; e.ok = true; return;
    case 'echo': txt(a.join(' ')); e.ok = true; return;
    case 'whoami': txt('polina'); e.ok = true; return;
    case 'history': print(S.hist.map((h, i) => `<span class="tr">${String(i + 1).padStart(4)}</span>  ${esc(h)}`).join('<br>')); e.ok = true; return;
    case 'pwd': txt(S.cwd); e.ok = true; return;
    case 'ls': {
      const bad = flags.find(f => !/^-[al]+$/.test(f) && f !== '--all');
      if (bad) return err(`ls: invalid option -- '${bad.replace(/^-+/, '')}'`, 'Такого прапорця в ls немає. Спробуй ls -a');
      const all = flags.some(f => f === '--all' || f.includes('a'));
      const target = resolve(e.args[0] || '.'), n = node(target);
      if (!n) return notFound('ls', e.args[0]);
      if (!n.dir) { txt(e.args[0]); e.ok = true; return; }
      const names = Object.keys(n.children).filter(k => all || !k.startsWith('.')).sort();
      if (all) names.unshift('.', '..');
      print(names.length ? names.map(k => k === '.' || k === '..' || (n.children[k] && n.children[k].dir) ? `<span class="dr">${esc(k)}</span>` : k.startsWith('.') ? `<span class="hd">${esc(k)}</span>` : esc(k)).join('&nbsp;&nbsp; ') : '<span class="tr">(порожньо)</span>');
      S.seen.add(target); if (all) S.seenAll.add(target);
      e.ok = true; e.listed = target; e.all = all;
      if (target === S.cwd) { S.pose = 'sniff'; S.poseUntil = now() + 1.2; }
      return;
    }
    case 'cd': {
      let p = e.args[0];
      if (a[0] === '-') { p = S.prev; txt(show(p)); }
      const target = resolve(p), n = node(target);
      if (!n) return notFound('cd', p);
      if (!n.dir) return err(`cd: ${p}: Not a directory`, `${p} — це файл, а не папка. Файли читають через cat`);
      if (target !== S.cwd) { S.prev = S.cwd; S.cwd = target; S.runIn = now(); S.pose = 'run'; S.poseUntil = now() + 0.7; PG.sfx.whoosh(); }
      e.ok = true; return;
    }
    case 'cat': {
      if (!e.args.length) return err('cat: missing file operand', 'Напиши, що прочитати: cat note.txt');
      for (const p of e.args) {
        const abs = resolve(p), n = node(abs);
        if (!n) { notFound('cat', p); return; }
        if (n.dir) return err(`cat: ${p}: Is a directory`, `${p} — це папка. Зайди в неї (cd ${p}) або подивись, що в ній (ls ${p})`);
        txt(n.text, 'fl'); e.ok = true; e.read = abs;
        if (/bone/.test(abs)) { S.item = '🦴'; S.pose = 'hop'; S.poseUntil = now() + 1.6; party(); }
        else { S.pose = 'sniff'; S.poseUntil = now() + 0.8; }
      }
      return;
    }
    case 'exit': close(); return;
    case 'sudo': return err('polina is not in the sudoers file. This incident will be reported.', 'sudo — «зроби як адмін». Навіть Аві таке не можна 😄 Про це пізніше!');
    case 'rm': case 'mkdir': case 'mv': case 'cp': case 'touch':
      txt(`${cmd} — команда з наступного розділу «Прибирання» 🧹 Скоро!`, 'tr'); e.ok = true; return;
    default: return unknown(cmd);
  }
}
function notFound(c, p) {
  const abs = resolve(p), parent = node(abs.replace(/\/[^/]*$/, '') || '/');
  const guess = parent && parent.dir ? closest(base(abs), Object.keys(parent.children)) : null;
  err(`${c}: ${p}: No such file or directory`, guess ? `Такого немає. Може, ${guess}?` : 'Такого файлу чи папки немає. Подивись, що тут є: ls');
}
function unknown(cmd) {
  if (/[а-яіїєґё]/i.test(cmd)) {
    const lat = fromUA(cmd);
    if (CMDS.includes(lat)) return err(`${cmd}: command not found`, `Здається, увімкнена українська клавіатура 🌐 Ти мала на увазі ${lat}? Перемкни мову.`);
    return err(`${cmd}: command not found`, 'Команди пишуть англійськими літерами. Перемкни мову на клавіатурі 🌐');
  }
  if (CMDS.includes(cmd.toLowerCase())) return err(`${cmd}: command not found`, `У терміналі великі й малі літери різні. Спробуй ${cmd.toLowerCase()}`);
  const g = closest(cmd.toLowerCase(), CMDS);
  err(`${cmd}: command not found`, g ? `Такої команди немає. Може, ${g}?` : 'Такої команди немає. Список команд: help');
  PG.log('term_unknown', { cmd: cmd.slice(0, 20), lv: S.lv.n });
}
function ava(a, e) {
  const act = a.find(x => !x.startsWith('-'));
  const help = a.includes('--help') || a.includes('-h') || act === 'help';
  e.ava = { action: act, help };
  if (help) {
    txt(MAN.ava, 'mn'); e.ok = true; return;
  }
  if (!act) return err('ava: missing action', 'Що Аві зробити? Наприклад: ava sit. Усі дії: ava --help');
  const t = now();
  switch (act) {
    case 'sit': S.pose = 'sit'; S.poseUntil = t + 99; avaSays('Сиджу! 🐾'); break;
    case 'jump': S.pose = 'hop'; S.poseUntil = t + 1.3; avaSays('Стриб!'); PG.sfx.flap(); break;
    case 'sleep': S.pose = 'sleep'; S.poseUntil = t + 99; avaSays('z z z… 💤'); break;
    case 'bark': {
      const i = a.findIndex(x => x === '-n' || /^-n\d+$/.test(x));
      let n = 1;
      if (i >= 0) {
        const v = a[i] === '-n' ? a[i + 1] : a[i].slice(2);
        if (!/^\d+$/.test(v || '')) return err("ava: option requires a number -- 'n'", 'Після -n потрібне число: ava bark -n 3');
        n = +v;
      }
      if (n > 20) return err('ava: too many barks', 'Сусіди не витримають 😄 Не більше 20');
      e.ava.n = n; S.pose = 'happy'; S.poseUntil = t + 0.4 + n * 0.25;
      avaSays(n ? Array(n).fill('Гав!').join(' ') : '…(мовчки виляє хвостом)');
      for (let k = 0; k < n; k++) setTimeout(bark, k * 260);
      break;
    }
    case 'run': {
      e.ava.fast = a.includes('--fast') || a.includes('-f');
      S.pose = 'run'; S.poseUntil = t + (e.ava.fast ? 1.6 : 1.2); S.zoom = e.ava.fast ? 2.4 : 1; S.runIn = t;
      avaSays(e.ava.fast ? 'Ж-ж-жух! Мчу як ракета! 🚀' : 'Біжу!'); PG.sfx.whoosh(); break;
    }
    case 'fetch': {
      const it = e.args[1];
      if (!it) return err('ava: fetch: what?', 'Що принести? ava fetch ball');
      if (!ITEMS[it]) return err(`ava: fetch: ${it}: unknown item`, 'Ава вміє приносити: ball, sock, toy, bone');
      e.ava.item = it; S.item = ITEMS[it][1]; S.pose = 'run'; S.poseUntil = t + 0.8; S.runIn = t;
      setTimeout(() => { S.pose = 'happy'; S.poseUntil = now() + 99; }, 800);
      avaSays(`Принесла ${ITEMS[it][0]} ${ITEMS[it][1]}`); break;
    }
    default: {
      const g = closest(act, ['sit', 'jump', 'sleep', 'bark', 'run', 'fetch']);
      return err(`ava: unknown action '${act}'`, g ? `Ава такого не вміє. Може, ${g}?` : 'Ава такого не вміє. Подивись: ava --help');
    }
  }
  e.ok = true; PG.buzz(PG.HAP.light);
}
function bark() { if (PG.tone) { PG.tone(430, 0.09, 'square', 0.05, 0, 0.55); PG.tone(390, 0.11, 'square', 0.05, 0.13, 0.5); } PG.buzz(PG.HAP.tick); }

/* ================= goals ================= */
function checkGoal(e) {
  if (S.won) return;
  const g = S.lv.goals[S.goal];
  let hit = false;
  try { hit = !!g.check(e, S); } catch (_) {}
  if (!hit) return;
  S.errs = 0;
  PG.sfx.coin(); PG.buzz(PG.HAP.success);
  const n = S.goal + 1, total = S.lv.goals.length;
  print(`<span class="okl">✅ Завдання ${n} з ${total} виконано!</span>`);
  if (g.say) setTimeout(() => avaSays(g.say), 150);
  // the card turns green for a moment, so it is clear this task is done and the next one is a new one
  goalEl.className = 'tgoal ok';
  goalEl.innerHTML = `<div class="gt"><span class="gn">✓</span><span class="gx"><b>Виконано!</b> ${n < total ? 'Зараз буде наступне завдання…' : 'Це було останнє!'}</span></div>`;
  S.goal++;
  S.busy = true;
  setTimeout(() => { S.busy = false; if (S.goal >= total) win(); else { renderGoal(true); print(`<span class="nxl">👉 Нове завдання ${S.goal + 1} з ${total}: ${S.lv.goals[S.goal].task}</span>`); } }, 1300);
}
function win() {
  if (S.won) return;
  S.won = true;
  const first = !P.done.includes(S.lv.n), bones = first ? 3 : 1;
  if (first) P.done.push(S.lv.n); save();
  PG.wallet.add(bones);
  PG.sfx.win(); PG.buzz(PG.HAP.success); party();
  S.pose = 'hop'; S.poseUntil = now() + 2;
  PG.log('term_level', { n: S.lv.n, first, cmds: S.cmds, hints: S.hints, sec: Math.round(now() - S.t0) });
  const next = LEVELS.find(l => l.n === S.lv.n + 1);
  goalEl.className = 'tgoal won';
  goalEl.innerHTML = `<div class="gt"><b>Рівень пройдено! 🎉</b><span>+${bones} 🦴 · команд: ${S.cmds}</span></div>
    <div class="gb">${next ? '<button type="button" class="tbtn go" data-a="next">Далі →</button>' : ''}<button type="button" class="tbtn" data-a="levels">Рівні</button></div>`;
  if (!next) avaSays('Ти пройшла весь розділ! Далі буде «Прибирання»: mkdir, mv, rm. Скоро!');
}
function renderGoal(fresh) {
  const g = S.lv.goals[S.goal];
  goalEl.className = 'tgoal' + (fresh ? ' fresh' : '');
  goalEl.innerHTML = `<div class="gt"><span class="gn">${S.goal + 1}/${S.lv.goals.length}</span><span class="gx">${fresh ? '<em class="gnew">Нове завдання</em>' : ''}${g.task}</span></div><button type="button" class="tbtn hint" data-a="hint" aria-label="Підказка">💡</button>`;
  if (fresh) PG.sfx.pop();
}
function showHint() {
  const g = S.lv.goals[S.goal]; if (!g || S.won) return;
  const h = typeof g.hint === 'function' ? g.hint(S) : g.hint;
  S.hints++; print(`<span class="hn">💡 ${esc(h)}</span>`); PG.sfx.pop();
}

/* ================= levels ================= */
function load(n) {
  const lv = LEVELS.find(l => l.n === n) || LEVELS[0];
  Object.assign(S, { lv, goal: 0, cwd: HOME, prev: HOME, seen: new Set(), seenAll: new Set(), errs: 0, hints: 0, cmds: 0, won: false, item: null, pose: 'idle', poseUntil: 0, runIn: now(), zoom: 1, t0: now() });
  if (lv.setup) lv.setup(S);
  S.fs = root(lv.tree ? lv.tree(S) : house());
  out.innerHTML = '';
  print(`<span class="lv">── Рівень ${lv.n} · ${esc(lv.title)} ──</span>`);
  avaSays(lv.intro);
  $('termLvl').textContent = `${lv.part} · ${lv.n}/${LEVELS.length}`;
  setPrompt(); renderGoal(); renderChips();
  P.last = n; save();
}
function levelsSheet() {
  const u = unlocked();
  const list = $('termLevels');
  list.innerHTML = LEVELS.map(l => {
    const open = l.n <= u, done = P.done.includes(l.n);
    return `<button type="button" class="tl${done ? ' done' : ''}" data-n="${l.n}" ${open ? '' : 'disabled'}><span>${done ? '✓' : open ? l.n : '🔒'}</span><b>${esc(l.title)}</b><small>${esc(l.part)}</small></button>`;
  }).join('') + '<p class="soon">Далі буде: «Прибирання» (mkdir, mv, rm) і «Чарівні труби» (|) 🧹</p>';
  $('termSheet').hidden = false;
}

/* ================= completion and chips ================= */
function words() { const v = inp.value, i = v.lastIndexOf(' '); return { head: v.slice(0, i + 1), word: v.slice(i + 1), first: i < 0 || !v.slice(0, i).trim() }; }
function candidates() {
  const { word, first } = words();
  if (first) return CMDS.slice(0, 11).filter(c => c.startsWith(word)).map(c => ({ label: c, full: c + ' ' }));
  if (word.startsWith('-')) return [];
  // what fits after the command: Ava's actions, a manual page, folders for cd, files and folders for ls and cat
  const tk = inp.value.trim().split(/\s+/), cmd = tk[0], argN = inp.value.slice(0, inp.value.length - word.length).trim().split(/\s+/).length;
  const words_ = list => list.filter(x => x.startsWith(word)).map(x => ({ label: x, full: x + ' ' }));
  if (cmd === 'ava') return argN === 1 ? words_(['sit', 'jump', 'sleep', 'bark', 'run', 'fetch']) : tk[1] === 'fetch' && argN === 2 ? words_(Object.keys(ITEMS)) : [];
  if (cmd === 'man') return argN === 1 ? words_(Object.keys(MAN)) : [];
  if (!['cd', 'ls', 'cat'].includes(cmd)) return [];
  const slash = word.lastIndexOf('/'), dirPart = word.slice(0, slash + 1), part = word.slice(slash + 1);
  const n = node(resolve(dirPart || '.'));
  if (!n || !n.dir) return [];
  return Object.keys(n.children).filter(k => k.startsWith(part) && (part.startsWith('.') || !k.startsWith('.')) && (cmd !== 'cd' || n.children[k].dir)).sort()
    .map(k => ({ label: k + (n.children[k].dir ? '/' : ''), full: dirPart + k + (n.children[k].dir ? '/' : ' ') }));
}
function complete(full) { const { head } = words(); inp.value = head + full; S.usedTab = true; inp.focus(); renderChips(); }
function tab() {
  const c = candidates(), { word } = words();
  if (!c.length) { PG.sfx.bad(); return; }
  if (c.length === 1) { complete(c[0].full); PG.sfx.pick(); return; }
  // several matches: fill in the part they share and list them, like bash does
  let pre = c[0].full; for (const x of c) while (!x.full.startsWith(pre)) pre = pre.slice(0, -1);
  S.usedTab = true;
  if (pre.length > word.length) complete(pre);
  print(c.map(x => esc(x.label)).join('&nbsp;&nbsp; '), 'tr'); PG.sfx.pick();
}
function histUp() {
  if (!S.hist.length) { PG.sfx.bad(); return; }
  if (S.hIdx < 0) { S.draft = inp.value; S.hIdx = S.hist.length; }
  S.hIdx = Math.max(0, S.hIdx - 1); inp.value = S.hist[S.hIdx]; S.fromHist = true; PG.sfx.pick(); renderChips();
}
function histDown() {
  if (S.hIdx < 0) return;
  S.hIdx++;
  if (S.hIdx >= S.hist.length) { S.hIdx = -1; inp.value = S.draft; S.fromHist = false; } else inp.value = S.hist[S.hIdx];
  renderChips();
}
function renderChips() {
  const w = words().word, c = inp.value ? candidates().filter(x => x.full.trim() !== w).slice(0, 8) : []; // a word already typed in full is no suggestion
  chips.innerHTML = '<button type="button" class="ck key" data-k="tab">⇥ Tab</button><button type="button" class="ck key" data-k="up">↑</button>' +
    c.map((x, i) => `<button type="button" class="ck" data-i="${i}">${esc(x.label)}</button>`).join('') +
    (inp.value ? '' : ['ls', 'cd ..', '-', '/', '~'].map(s => `<button type="button" class="ck sym" data-s="${esc(s)}">${esc(s)}</button>`).join(''));
  chips._c = c;
}
chips.addEventListener('pointerdown', ev => { if (ev.target.closest('.ck')) ev.preventDefault(); }); // keep the keyboard up
chips.addEventListener('click', ev => {
  const b = ev.target.closest('.ck'); if (!b) return;
  if (b.dataset.k === 'tab') tab();
  else if (b.dataset.k === 'up') histUp();
  else if (b.dataset.i != null) { complete(chips._c[+b.dataset.i].full); PG.sfx.pick(); }
  else if (b.dataset.s != null) { inp.value += b.dataset.s; PG.sfx.pick(); renderChips(); }
  inp.focus();
});
inp.addEventListener('input', () => { S.fromHist = false; renderChips(); });
inp.addEventListener('keydown', ev => {
  if (ev.key === 'Tab') { ev.preventDefault(); tab(); }
  else if (ev.key === 'ArrowUp') { ev.preventDefault(); histUp(); }
  else if (ev.key === 'ArrowDown') { ev.preventDefault(); histDown(); }
});
$('termForm').addEventListener('submit', ev => { ev.preventDefault(); const v = inp.value; inp.value = ''; PG.sfx.pick(); run(v); inp.focus(); pending(); });
// the ✓ above the iPhone keyboard only hides the keyboard: a typed command then waits, and the ↵ button says so
const runBtn = $('termRun');
runBtn.addEventListener('pointerdown', ev => ev.preventDefault()); // keep the keyboard up when it is up
function pending() { $('termForm').classList.toggle('pending', !!inp.value.trim() && document.activeElement !== inp); }
inp.addEventListener('blur', () => setTimeout(pending, 50));
inp.addEventListener('focus', pending);
inp.addEventListener('input', pending);
goalEl.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  if (b.dataset.a === 'hint') showHint();
  if (b.dataset.a === 'next') { load(S.lv.n + 1); inp.focus(); }
  if (b.dataset.a === 'levels') levelsSheet();
});
$('termLvl').addEventListener('click', () => { PG.sfx.pick(); levelsSheet(); });
$('termLevels').addEventListener('click', ev => { const b = ev.target.closest('[data-n]'); if (!b || b.disabled) return; $('termSheet').hidden = true; load(+b.dataset.n); PG.sfx.pick(); inp.focus(); });
$('termSheetClose').addEventListener('click', () => { $('termSheet').hidden = true; });
$('termBack').addEventListener('click', close);
out.addEventListener('click', () => { if (!getSelection().toString()) inp.focus(); });

/* ================= the picture above the terminal ================= */
const now = () => performance.now() / 1000;
function party() { const t = now(); for (let i = 0; i < 26; i++) S.parts.push({ x: Math.random(), y: -0.1 - Math.random() * 0.3, vy: 0.4 + Math.random() * 0.5, r: Math.random() * 6, e: PG.pick(['🦴', '⭐', '✨', '🎉']), t }); }
let raf = 0;
function draw() {
  raf = requestAnimationFrame(draw);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), t = now();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const name = S.cwd === '/' ? '/' : base(S.cwd), col = ROOMC[name] || ['#E9ECF5', '#C9D0E3'];
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, H * 0.82, W, H * 0.18);
  const roomOn = S.lv && S.lv.room !== false;
  // Ava: runs in after cd, poses for ava commands
  if (t > S.poseUntil) S.pose = 'idle';
  const low = H < 110, feet = H * 0.92, sz = Math.min(W * (roomOn ? 0.2 : 0.28), (feet - (roomOn ? (low ? 20 : 46) : 6)) / 1.6); // low: the keyboard is up // Ava stands about 1.6 sizes tall, under the room label
  let ax = roomOn ? W * 0.14 : W * 0.34;
  const rk = Math.min(1, (t - S.runIn) / 0.6);
  if (rk < 1 && roomOn) ax = -sz * 0.6 + (ax + sz * 0.6) * PG.easeOutCubic(rk);
  if (!roomOn && S.pose === 'run') ax += Math.sin(t * 6 * (S.zoom || 1)) * W * 0.12;
  PG.ava.draw(c, ax, feet, sz, { pose: S.pose, t, shadow: true });
  if (S.item) { c.font = `${Math.round(sz * 0.22)}px system-ui`; c.textAlign = 'center'; c.fillText(S.item, ax + sz * 0.32, feet - sz * 0.35); }
  // speech bubble when there is no room to show
  if (!roomOn && S.bubble && t - S.bubble.t < 2.6) {
    const a = Math.min(1, 2.6 - (t - S.bubble.t)); c.globalAlpha = a;
    c.font = `800 14px ${PG.FB}`; const tw = Math.min(W * 0.42, c.measureText(S.bubble.text).width + 24), bx = Math.min(W - tw - 10, ax + sz * 0.35), by = H * 0.14;
    c.fillStyle = '#fff'; rr(c, bx, by, tw, 30, 15); c.fill();
    c.fillStyle = '#7A4A26'; c.textAlign = 'left'; c.textBaseline = 'middle'; fit(c, S.bubble.text, bx + 12, by + 15, tw - 24);
    c.globalAlpha = 1;
  }
  if (roomOn) {
    // room label
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    if (low) { c.font = `800 12px ${PG.FD}`; c.fillStyle = 'rgba(60,40,30,0.85)'; c.fillText(`${ROOMS[name] || name}  ${show(S.cwd)}`, 10, 15); }
    else {
      c.font = `800 15px ${PG.FD}`; c.fillStyle = 'rgba(60,40,30,0.85)'; c.fillText(ROOMS[name] || name, 12, 22);
      c.font = `700 11px ui-monospace, Menlo, monospace`; c.fillStyle = 'rgba(60,40,30,0.6)'; c.fillText(show(S.cwd), 12, 37);
    }
    // things in the room: only after Ava looked around (ls)
    const n = node(S.cwd), x0 = W * (low ? 0.24 : 0.3), x1 = W - 8, top = low ? 20 : 46, bottom = H - 4;
    if (n && n.dir) {
      const all = S.seenAll.has(S.cwd), names = Object.keys(n.children).filter(k => all || !k.startsWith('.')).sort((a, b) => (n.children[b].dir - n.children[a].dir) || a.localeCompare(b));
      const fade = Math.min(1, (t - S.runIn) / 0.4);
      if (!S.seen.has(S.cwd)) {
        c.globalAlpha = fade; c.textAlign = 'center'; c.font = `800 ${Math.round(Math.min(34, H * 0.22))}px system-ui`;
        c.fillStyle = 'rgba(60,40,30,0.25)'; for (let i = 0; i < 3; i++) c.fillText('?', x0 + (x1 - x0) * (0.2 + i * 0.3), top + (bottom - top) * 0.45 + Math.sin(t * 2 + i) * 4);
        c.font = `800 12px ${PG.FB}`; c.fillStyle = 'rgba(60,40,30,0.7)'; c.fillText('напиши ls, щоб роззирнутися', (x0 + x1) / 2, bottom - 6); c.globalAlpha = 1;
      } else if (!names.length) {
        c.textAlign = 'center'; c.font = `800 12px ${PG.FB}`; c.fillStyle = 'rgba(60,40,30,0.6)'; c.fillText('тут порожньо', (x0 + x1) / 2, (top + bottom) / 2);
      } else {
        const cols = Math.min(names.length, Math.max(2, Math.floor((x1 - x0) / 62))), rows = Math.ceil(names.length / cols);
        const cw = (x1 - x0) / cols, ch = Math.min(70, (bottom - top) / rows), em = Math.min(30, ch * 0.5);
        names.forEach((k, i) => {
          const cx = x0 + cw * (i % cols + 0.5), cy = top + ch * Math.floor(i / cols) + em * 0.6, d = n.children[k].dir, hid = k.startsWith('.');
          c.globalAlpha = fade * (hid ? 0.55 + 0.45 * Math.sin(t * 4) ** 2 : 1);
          if (d) { c.fillStyle = 'rgba(70,110,200,0.16)'; rr(c, cx - em * 0.75, cy - em * 0.72, em * 1.5, em * 1.35, 9); c.fill(); }
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${Math.round(em)}px system-ui`; c.fillText(emo(k, d), cx, cy);
          c.font = `700 10px ui-monospace, Menlo, monospace`; c.fillStyle = d ? '#2D5BC2' : 'rgba(50,40,30,0.85)';
          fit(c, k + (d ? '/' : ''), cx, cy + em * 0.62 + 7, cw - 4);
          c.globalAlpha = 1;
        });
      }
    }
  }
  // confetti
  S.parts = S.parts.filter(p => p.y < 1.2);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const p of S.parts) { p.y += p.vy / 60; c.font = '18px system-ui'; c.fillText(p.e, p.x * W, p.y * H); }
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function fit(c, s, x, y, w) { let t = s; while (t.length > 3 && c.measureText(t).width > w) t = t.slice(0, -2); c.fillText(t === s ? s : t + '…', x, y); }

/* ================= the screen above the phone keyboard ================= */
// iPhone does not always tell the page that its keyboard is up (the visual viewport keeps its full height), so while the
// command line has focus the screen assumes the keyboard covers the bottom half and packs everything into the top half.
// When the phone does report it (Android, most iPhones), the reported height wins.
let fullH = 0;
function fitViewport() {
  const vv = window.visualViewport;
  fullH = Math.max(fullH, window.innerHeight);
  let h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
  const focused = document.activeElement === inp, reported = h < fullH * 0.85;
  // the iPhone keyboard with its ✓ bar is about 395 pt tall on a Max/Plus screen (measured), ~372 pt on a 6.1" one, 262 pt on an SE
  if (focused && !reported) { const sh = Math.max(screen.height || 0, fullH); h = fullH - (sh >= 900 ? 395 : sh >= 780 ? 372 : 262) - 4; top = 0; }
  el.style.setProperty('--vvh', h + 'px'); el.style.setProperty('--vvt', top + 'px');
  el.classList.toggle('kb', focused || reported);
  out.scrollTop = out.scrollHeight;
}
if (window.visualViewport) { visualViewport.addEventListener('resize', () => { if (!el.hidden) fitViewport(); }); visualViewport.addEventListener('scroll', () => { if (!el.hidden) fitViewport(); }); }
window.addEventListener('resize', () => { if (!el.hidden) fitViewport(); });
window.addEventListener('orientationchange', () => { fullH = 0; setTimeout(() => { if (!el.hidden) fitViewport(); }, 400); });
inp.addEventListener('focus', () => { fitViewport(); window.scrollTo(0, 0); setTimeout(fitViewport, 350); setTimeout(fitViewport, 800); });
inp.addEventListener('blur', () => setTimeout(() => { if (!el.hidden) fitViewport(); }, 120));

function open() {
  el.hidden = false; fitViewport();
  load(Math.min(P.last || unlocked(), unlocked()));
  inp.focus(); // inside the tap that opened it, so the phone shows its keyboard
  cancelAnimationFrame(raf); draw();
  PG.log('term_open', { lv: S.lv.n });
}
function close() {
  inp.blur(); el.hidden = true; $('termSheet').hidden = true; cancelAnimationFrame(raf);
  if (PG.levels && PG.levels.openLibrary) PG.levels.openLibrary();
}
// the library tile: a little terminal prompt
function icon() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#231F36'; rr(x, 6, 10, 84, 76, 14); x.fill();
  x.fillStyle = '#F2615E'; x.beginPath(); x.arc(20, 22, 4, 0, 7); x.fill(); x.fillStyle = '#F5B12E'; x.beginPath(); x.arc(32, 22, 4, 0, 7); x.fill(); x.fillStyle = '#22B59B'; x.beginPath(); x.arc(44, 22, 4, 0, 7); x.fill();
  x.fillStyle = '#7CE38B'; x.font = '900 30px ui-monospace, Menlo, monospace'; x.textBaseline = 'middle'; x.fillText('>_', 18, 56);
  x.font = '26px system-ui'; x.fillText('🐶', 56, 60);
  return c.toDataURL();
}
let ICON = null;
PG.term = { open, close, level: () => unlocked(), done: () => P.done.length, total: LEVELS.length, icon: () => (ICON = ICON || icon()) };
})();
