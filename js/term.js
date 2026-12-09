// Термінал Ави: a detective story that teaches the Linux command line on a phone.
// The cat Мурчик stole Ava's bone; Polina follows him through the house, which is a folder tree. Every command arrives
// when the story needs it: a short lesson card first (what it is, why, the command taken apart into coloured pieces),
// then tasks phrased as problems ("search the yard"), a two-step hint, and a "what just happened" line after each one.
// While she types, every word of the command is labelled live (program / what to do / flag / value). Above the terminal
// a map draws the folder tree out of the fog as she looks around, with the path from home to Ava highlighted.
// A DOM screen, not a canvas arcade: it needs a real text field and has to live above the on-screen keyboard.
(function () {
'use strict';
const PG = window.PG;
const { store, $ } = PG;
const HOME = '/home/polina';
const KEY = 'polygame.term2';

/* ================= file system ================= */
const D = (children = {}) => ({ dir: true, children });
const F = text => ({ dir: false, text });
function house() {
  return D({
    kitchen: D({ 'bowl.txt': F('Миска Ави. Порожня 😢'), fridge: D({ 'sausage.txt': F('Сосиска. Смачно, але це не кісточка.') }) }),
    yard: D({ 'ball.txt': F("Улюблений м'ячик Ави ⚾"), doghouse: D({ 'blanket.txt': F('Тепла ковдрочка в будці.') }), garden: D({ 'flowers.txt': F('Тюльпани. Пахнуть весною 🌷') }) }),
    bedroom: D({ 'bed.txt': F('Ліжко Полі. Ава любить тут спати, коли ніхто не бачить.'), 'sock.txt': F('Шкарпетка! Ава вкрала її ще вчора 🧦'), under_bed: D({ 'toy.txt': F('Загублений ведмедик 🧸') }) })
  });
}
const root = homeTree => D({ bin: D({ ls: F('(тут живе сама програма ls)'), cd: F('(і cd)'), cat: F('(і cat)') }), etc: D({ hostname: F('ava') }), tmp: D({}), home: D({ polina: homeTree }) });
function put(tree, path, node) { const parts = path.split('/'); let d = tree; for (const p of parts.slice(0, -1)) d = d.children[p]; d.children[parts.at(-1)] = node; return tree; }
const at = p => p === '~' ? HOME : HOME + '/' + p;

/* ================= the story ================= */
// lesson blocks: {p} a paragraph, {a: [[word, role, caption], ...]} a command taken apart, {ex: [command, output]} an example
const isAva = (e, ...acts) => e.ok && e.cmd === 'ava' && e.ava && acts.includes(e.ava.action);
const SPOTS = [
  { dir: 'kitchen/fridge', riddle: 'там, де холодно навіть улітку 🧊' },
  { dir: 'yard/doghouse', riddle: 'у хатинці, де спить Ава вночі 🏠' },
  { dir: 'yard/garden', riddle: 'там, де пахне квітами 🌷' },
  { dir: 'bedroom/under_bed', riddle: 'під ліжком, де темно й пилюка 🛏️' }
];
const LEVELS = [
  { n: 1, title: 'Тривога!', pic: 'scared', room: false,
    story: 'Ранок. Ава прокидається… а кісточки, яку вона вчора сховала, НЕМАЄ! На підлозі сліди. Котячі 🐾 Допоможи розслідувати. Твій інструмент — термінал.',
    lesson: { title: 'Що таке термінал', blocks: [
      { p: 'Термінал — це чат із комп\'ютером. Ти пишеш наказ, комп\'ютер виконує й відповідає текстом. Ніяких кнопок, тільки слова. Так працюють програмісти, хакери й сервери, на яких живуть YouTube і TikTok.' },
      { p: 'Наказ називається <b>команда</b>. Вона будується однаково: спершу <b>хто</b> виконує, потім <b>що</b> зробити.' },
      { a: [['ava', 'prog', 'програма: хто виконує'], ['wake', 'arg', 'аргумент: що зробити']] },
      { p: 'Слова розділяй пробілом. Наприкінці натисни Enter: синю кнопку на клавіатурі або зелену <b>↵</b>.' }
    ] },
    sniff: () => 'Нюх-нюх… Пахне КОТОМ 😾 Він точно був тут цієї ночі!',
    goals: [
      { task: 'Ава ще спить від шоку. Розбуди її: напиши <code>ava wake</code> і натисни ↵', h1: 'Програма — ava, аргумент — wake. Між ними пробіл.', h2: 'ava wake', check: e => isAva(e, 'wake'),
        why: 'Програма <b>ava</b> отримала аргумент <b>wake</b> і виконала його.' },
      { task: 'Хай Ава понюхає, хто тут був. «Нюхати» англійською — <b>sniff</b>', h1: 'Програма та сама — ava. Змінюється лише аргумент.', h2: 'ava sniff', check: e => isAva(e, 'sniff'),
        why: 'Та сама програма, інший аргумент — інша дія. Так влаштовані майже всі команди.' },
      { task: 'Що ще вміє Ава? Спробуй <code>sit</code>, <code>jump</code> або <code>sleep</code> замість sniff', h1: 'Пиши ava, пробіл і одну з дій: sit, jump, sleep', h2: 'ava jump', check: e => isAva(e, 'sit', 'jump', 'sleep', 'run'),
        why: 'Ти вже розумієш головне: <b>програма + аргумент</b>. Далі буде цікавіше.' }
    ] },
  { n: 2, title: 'Прапорці', pic: 'sniff', room: false,
    story: 'Слід кота слабкий. Звичайного нюху замало, треба нюхати сильніше.',
    lesson: { title: 'Прапорці: ЯК виконати', blocks: [
      { p: '<b>Прапорець</b> — це налаштування команди. Він каже не ЩО робити, а ЯК. Пишеться з риски.' },
      { a: [['ava', 'prog', 'програма'], ['sniff', 'arg', 'що зробити'], ['--deep', 'flag', 'прапорець: як саме']] },
      { p: 'Довгі прапорці мають дві риски (<b>--deep</b>), короткі — одну (<b>-n</b>). Деяким прапорцям потрібне ще й значення:' },
      { a: [['ava', 'prog', 'програма'], ['bark', 'arg', 'що зробити'], ['-n', 'flag', 'прапорець: скільки разів'], ['3', 'val', 'значення']] }
    ] },
    sniff: (S, deep) => deep ? 'Нюх-нюх-НЮХ! 👃 Слід веде… у двір, у папку <b>yard</b>. Кіт, може, ще поруч!' : 'Нюх… Слід слабкий. Спробуй прапорець <b>--deep</b>.',
    goals: [
      { task: 'Понюхай глибше: додай прапорець <code>--deep</code>', h1: 'Після ava sniff допиши --deep (дві риски!)', h2: 'ava sniff --deep', check: e => isAva(e, 'sniff') && e.ava.deep,
        why: 'Прапорець <b>--deep</b> змінив, ЯК Ава нюхає: тепер вона чує, куди веде слід.' },
      { task: 'Гавкни 3 рази, щоб налякати кота, якщо він ховається поруч', h1: 'Дія — bark. Скільки разів — прапорець -n і число після нього.', h2: 'ava bark -n 3', check: e => isAva(e, 'bark') && e.ava.n === 3,
        why: '<b>-n 3</b> — прапорець зі значенням: «кількість = 3». Спробуй інше число, і Ава гавкне інакше.' },
      { task: 'Забула, що вміє Ава? У кожної програми є довідка: прапорець <code>--help</code>', h1: 'Програма ava і одразу прапорець --help, без дії', h2: 'ava --help', check: e => e.ok && e.cmd === 'ava' && e.ava && e.ava.help,
        why: '<b>--help</b> є майже в кожної програми Linux. Не знаєш, як працює команда, — пиши --help.' }
    ] },
  { n: 3, title: 'Де я?', pic: 'stand',
    story: 'Слід веде вглиб дому. Але щоб ходити по комп\'ютеру, треба зрозуміти, як він влаштований.',
    lesson: { title: 'Папки — це кімнати', blocks: [
      { p: 'Усе в комп\'ютері лежить у <b>папках</b>, а папки — в інших папках. Як кімнати в будинку, а шафи в кімнатах.' },
      { p: 'Твоя домашня папка — це «дім». У терміналі її позначають знаком <b>~</b> (тильда).' },
      { a: [['pwd', 'prog', 'де я? (print working directory)']] },
      { a: [['ls', 'prog', 'що тут? (list — список)']] },
      { p: 'Згори — карта дому. Поки вона в тумані: роззирайся, і кімнати з\'являться.' }
    ] },
    goals: [
      { task: 'Дізнайся, де ти: <code>pwd</code>', h1: 'Команда «де я» — три літери', h2: 'pwd', check: e => e.ok && e.cmd === 'pwd',
        why: '<b>/home/polina</b> — повна адреса твоєї папки, як Країна/Місто/Вулиця. Скорочено її пишуть <b>~</b>' },
      { task: 'Роззирнися: <code>ls</code>', h1: 'Команда «список» — дві літери', h2: 'ls', check: e => e.ok && e.listed === HOME,
        why: 'Сині назви — папки (кімнати), білі — файли. Глянь на карту: кімнати з\'явилися!' },
      { task: 'Подивись, що на кухні (kitchen), не заходячи туди', h1: 'ls може дивитися в іншу папку: допиши її назву після ls', h2: 'ls kitchen', check: e => e.ok && e.listed === at('kitchen'),
        why: 'Назва після ls — аргумент: ДЕ дивитися. Без аргументу ls дивиться тут.' }
    ] },
  { n: 4, title: 'Записка кота', pic: 'stalk', target: 'kitchen',
    story: 'Вдома на підлозі лежить файл note.txt. Хто його лишив?..',
    lesson: { title: 'Читати й ходити', blocks: [
      { a: [['cat', 'prog', 'прочитати файл'], ['note.txt', 'arg', 'який файл']] },
      { p: '<b>cat</b> — від слова concatenate («склеювати»), а не від кота. Хоча сьогодні й від кота теж 😼' },
      { a: [['cd', 'prog', 'перейти (change directory)'], ['yard', 'arg', 'куди']] },
      { a: [['cd', 'prog', 'перейти'], ['..', 'path', 'на рівень вище, назад']] },
      { p: 'Коли переходиш, міняється підпис ліворуч від <b>$</b> — це твоє місце. І Ава на карті біжить туди.' }
    ] },
    tree: () => {
      const h = house();
      h.children['note.txt'] = F('Мяу 😼\nКісточка тепер МОЯ.\nШукай у дворі, якщо така розумна.\n— Кіт Мурчик');
      put(h, 'yard/paw.txt', F('🐾 Свіжі котячі сліди.\nВедуть назад у дім… на кухню!'));
      put(h, 'kitchen/fur.txt', F('Котяча шерсть! А поруч надряпано:\n«Я в холодильнику. Холодно, зате кісточка смачна 😹»'));
      return h;
    },
    goals: [
      { task: 'Прочитай записку, що лежить удома', h1: 'Читають файли командою cat і назвою файлу', h2: 'cat note.txt', check: e => e.ok && e.read === at('note.txt'),
        why: '<b>cat</b> вивів вміст файлу прямо в терміналі. Тепер ти знаєш, хто злодій 😼' },
      { task: 'Іди у двір', h1: 'Переходять командою cd і назвою папки', h2: 'cd yard', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('yard'), now: S => S.cwd === at('yard'),
        why: 'Дивись на карту: Ава у дворі. А ліворуч від $ тепер <b>~/yard</b>: так термінал показує, де ти.' },
      { task: 'Обшукай двір', h1: 'Яка команда показує, що тут лежить?', h2: 'ls', check: e => e.ok && e.listed === at('yard'),
        why: 'У дворі є свої папки, doghouse і garden. Карта росте!' },
      { task: 'Тут є файл зі слідом. Прочитай його', h1: 'Глянь, що вивів ls. Слід — це paw', h2: 'cat paw.txt', check: e => e.ok && e.read === at('yard/paw.txt') },
      { task: 'Повернися назад у дім', h1: 'Дві крапки .. означають «на рівень вище»', h2: 'cd ..', check: e => e.ok && e.cmd === 'cd' && e.cwd === HOME && e.cwdBefore !== HOME, now: S => S.cwd === HOME,
        why: 'Двір лежить усередині дому, тому «на рівень вище» з двору — це дім. Саме це й означає <b>..</b>' },
      { task: 'Знайди, що кіт залишив на кухні', h1: 'Зайди на кухню (cd), роззирнися (ls), прочитай (cat)', h2: 'cd kitchen, потім ls, потім cat fur.txt', check: e => e.ok && e.read === at('kitchen/fur.txt'),
        why: 'Ти сама поєднала <b>cd</b>, <b>ls</b> і <b>cat</b>. Саме так і працюють у терміналі!' }
    ] },
  { n: 5, title: 'Короткі шляхи', pic: 'jump', target: 'yard/doghouse',
    story: 'Кіт у холодильнику! Треба швидко, без зайвих кроків.',
    lesson: { title: 'Шлях: кілька кімнат за раз', blocks: [
      { a: [['cd', 'prog', 'перейти'], ['kitchen/fridge', 'path', 'шлях: кухня → холодильник']] },
      { p: 'Скісна риска <b>/</b> розділяє папки в шляху. Так можна пройти кілька кімнат однією командою.' },
      { a: [['cd', 'prog', 'перейти'], ['~', 'path', 'додому, звідки завгодно']] },
      { p: '<b>⇥ Tab</b> дописує назву за тебе: набери перші літери й тисни Tab. Програмісти тиснуть його постійно.' }
    ] },
    tree: () => {
      const h = house();
      put(h, 'kitchen/fridge/msg.txt', F('Мяу! Запізно 😹\nЯ вже в собачій будці (yard/doghouse).\nСпробуй наздогнати!'));
      return h;
    },
    goals: [
      { task: 'Стрибни в холодильник (kitchen/fridge) одним кроком', h1: 'Шлях пишуть через /: спершу кухня, потім холодильник', h2: 'cd kitchen/fridge', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('kitchen/fridge'), now: S => S.cwd === at('kitchen/fridge'),
        why: e => e && e.cwdBefore === HOME ? 'Одна команда замість двох. Подивись на карту: шлях від дому до Ави підсвічений.' : 'Ти на місці! А можна було одним кроком: <b>cd kitchen/fridge</b>. Спробуй так наступного разу.' },
      { task: 'Обшукай холодильник', h1: 'Команда «що тут»', h2: 'ls', check: e => e.ok && e.listed === at('kitchen/fridge') },
      { task: 'Прочитай, що лишив кіт', h1: 'Файл від кота — msg.txt', h2: 'cat msg.txt', check: e => e.ok && e.read === at('kitchen/fridge/msg.txt') },
      { task: 'Повернися додому одним стрибком', h1: 'Знак дому — тильда ~', h2: 'cd ~', check: e => e.ok && e.cmd === 'cd' && e.cwd === HOME && e.cwdBefore !== HOME,
        why: e => e && /~|^cd\s*$/.test(e.raw) ? '<b>~</b> працює звідки завгодно — це твоя телепортація додому.' : 'Дійшла! А спробуй колись <b>cd ~</b>: це телепортація додому звідки завгодно, одним кроком.' },
      { task: 'Біжи в будку з Tab: набери <code>cd y</code>, тисни <b>⇥ Tab</b>, допиши <code>d</code> і знову Tab, потім ↵', h1: 'Tab дописує назву, якщо перші літери вже набрані', h2: 'cd y → Tab → d → Tab → ↵', check: e => e.ok && e.cmd === 'cd' && e.cwd === at('yard/doghouse'), now: S => S.cwd === at('yard/doghouse'),
        why: e => e && e.usedTab ? 'Tab — найкорисніша клавіша в терміналі: менше друкуєш, менше помилок.' : 'Ти в будці! Наступного разу спробуй ⇥ Tab: набери перші літери, і термінал допише сам.' },
      { task: 'Обшукай будку', h1: 'Команда «що тут»', h2: 'ls', check: e => e.ok && e.listed === at('yard/doghouse'),
        why: 'Тільки ковдра… Але Ава гарчить: кіт десь тут! Далі — наступна глава.' }
    ] },
  { n: 6, title: 'Невидимки', pic: 'stalk', start: 'yard/doghouse', target: 'yard/garden',
    story: 'Будка ніби порожня. Але Ава гарчить: кіт десь тут!',
    lesson: { title: 'Приховані файли', blocks: [
      { p: 'Файли, чия назва починається з <b>крапки</b>, — приховані. Звичайний ls їх не показує. У справжньому Linux так ховають налаштування програм.' },
      { a: [['ls', 'prog', 'що тут?'], ['-a', 'flag', 'all: показати все, навіть приховане']] },
      { p: 'Пам\'ятаєш прапорці? Тут той самий фокус: <b>-a</b> змінює, ЯК ls показує папку.' }
    ] },
    tree: () => {
      const h = house();
      put(h, 'yard/doghouse/.cat', F('😼 Ой. Знайшла.\nАле кісточку я вже перехова-а-ав!\nВона там, де пахне квітами. І вона ТЕЖ невидимка. Мяу!'));
      put(h, 'yard/garden/.bone', F('🦴 КІСТОЧКА!\nАва щаслива. Ти розкрила справу, детективко!'));
      return h;
    },
    goals: [
      { task: 'Подивись у будці все, навіть приховане', h1: 'Потрібен прапорець «все» — all, одна літера', h2: 'ls -a', check: e => e.ok && e.listed === at('yard/doghouse') && e.all,
        why: '<b>.cat</b>?! Кіт сховався в прихованому файлі! А <b>.</b> і <b>..</b> — це «ця папка» й «папка вище».' },
      { task: 'Прочитай прихований файл', h1: 'Читають, як завжди, через cat. Крапка — частина назви', h2: 'cat .cat', check: e => e.ok && e.read === at('yard/doghouse/.cat') },
      { task: 'Знайди кісточку!', h1: 'Квіти — це сад, garden, у дворі. Кісточка прихована', h2: 'cd ~/yard/garden, потім ls -a, потім cat .bone', check: e => e.ok && e.read === at('yard/garden/.bone') }
    ] },
  { n: 7, title: 'Нова схованка', pic: 'sniff', replay: true,
    story: 'Мурчик не здається: щоразу ховає кісточку в нове місце. Це іспит: підказок у завданнях немає.',
    lesson: { title: 'Іспит детективки', blocks: [
      { p: 'Усе, що знадобиться, ти вже знаєш:' },
      { a: [['pwd', 'prog', 'де я'], ['ls', 'prog', 'що тут'], ['ls -a', 'flag', 'і приховане']] },
      { a: [['cd', 'prog', 'перейти'], ['..', 'path', 'назад'], ['~', 'path', 'додому']] },
      { a: [['cat', 'prog', 'прочитати'], ['ava sniff --deep', 'arg', 'куди веде слід']] },
      { p: 'Кожна гра — нове місце. Застрягла? 💡 підкаже.' }
    ] },
    setup: S => { S.spot = PG.pick(SPOTS); },
    target: S => S.spot.dir,
    tree: S => {
      const h = house();
      h.children['note.txt'] = F(`Мяу 😼\nЦього разу кісточка ${S.spot.riddle}\nІ вона невидимка, звісно. Шукай!`);
      put(h, S.spot.dir + '/.bone', F('🦴 Знайшла! Мурчик знову програв. Ти справжня хакерка!'));
      return h;
    },
    goals: [
      { task: 'Кіт знову лишив записку вдома', h1: 'Записки читають через cat', h2: 'cat note.txt', check: e => e.ok && e.read === at('note.txt') },
      { task: 'Знайди кісточку. Застрягла? <code>ava sniff --deep</code> покаже, куди йти', h1: S => `Розгадка: ${S.spot.dir}. Не забудь -a`, h2: S => `cd ~/${S.spot.dir}, потім ls -a, потім cat .bone`, check: (e, S) => e.ok && e.read === at(S.spot.dir + '/.bone') }
    ] }
];

/* ================= commands ================= */
const HELP = [
  ['ava', 'команди для Ави (ava --help)'], ['pwd', 'де я зараз?'], ['ls', 'що тут? (ls -a — і приховане)'],
  ['cd', 'перейти (cd .. — назад, cd ~ — додому)'], ['cat', 'прочитати файл'], ['echo', 'повторити слова'],
  ['whoami', 'хто я?'], ['history', 'що я вже писала'], ['clear', 'очистити екран'], ['man', 'довідка: man ls'], ['help', 'цей список']
];
const CMDS = HELP.map(h => h[0]).concat(['exit', 'sudo', 'rm', 'mkdir', 'mv', 'cp', 'touch']);
const ACTS = ['wake', 'sniff', 'bark', 'sit', 'jump', 'sleep', 'run'];
const MAN = {
  ava: 'ava ДІЯ [ПРАПОРЦІ]\nКерує Авою. Дії:\n  wake    прокинутися\n  sniff   понюхати (з --deep — куди веде слід)\n  bark    гавкнути (-n 3 — тричі)\n  sit, jump, sleep, run',
  pwd: 'pwd — print working directory.\nПоказує повну адресу папки, де ти зараз.',
  ls: 'ls [-a] [ПАПКА]\nlist — список того, що лежить у папці.\n  ls          тут\n  ls yard     у папці yard\n  ls -a       разом із прихованими (з крапкою)',
  cd: 'cd [ПАПКА]\nchange directory — перейти.\n  cd yard     у двір\n  cd ..       на рівень вище\n  cd ~        додому (або просто cd)\n  cd -        туди, де була перед цим',
  cat: 'cat ФАЙЛ\nПоказує вміст файлу.',
  echo: 'echo СЛОВА — просто повторює слова.', whoami: 'whoami — ім\'я користувача.',
  history: 'history — список твоїх команд. ↑ повертає їх по одній.', clear: 'clear — очищає екран.',
  man: 'man КОМАНДА — manual, довідка. Ось як ти зараз її читаєш!', help: 'help — список команд.'
};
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
  seen: new Set(), seenAll: new Set(), visited: new Set(), pose: 'idle', poseUntil: 0, moveAt: -9, bubble: null, errs: 0, hints: 0, hintStep: 0, cmds: 0, t0: 0, won: false, parts: [] };
const now = () => performance.now() / 1000;

const norm = abs => { const out = []; for (const p of abs.split('/')) { if (!p || p === '.') continue; if (p === '..') out.pop(); else out.push(p); } return '/' + out.join('/'); };
function resolve(p) {
  if (p == null || p === '' || p === '~') return HOME;
  if (p.startsWith('~/')) return norm(HOME + p.slice(1));
  if (p.startsWith('/')) return norm(p);
  return norm(S.cwd + '/' + p);
}
function node(abs) { let d = S.fs; for (const p of abs.split('/').filter(Boolean)) { if (!d.dir || !d.children[p]) return null; d = d.children[p]; } return d; }
const show = abs => abs === HOME ? '~' : abs.startsWith(HOME + '/') ? '~' + abs.slice(HOME.length) : abs;
const base = abs => abs === '/' ? '/' : abs.split('/').pop();
const ROOMS = { polina: 'Дім', kitchen: 'Кухня', yard: 'Двір', bedroom: 'Спальня', doghouse: 'Будка', garden: 'Сад', fridge: 'Холодильник', under_bed: 'Під ліжком', home: 'home', bin: 'bin', etc: 'etc', tmp: 'tmp', '/': 'корінь' };
const EMO = { note: '📝', paw: '🐾', fur: '🧶', msg: '✉️', cat: '😼', bone: '🦴', ball: '⚾', bowl: '🥣', sausage: '🌭', blanket: '🧣', flowers: '🌷', bed: '🛏️', sock: '🧦', toy: '🧸',
  kitchen: '🍳', yard: '🌳', bedroom: '🛌', doghouse: '🏠', garden: '🌻', fridge: '🧊', under_bed: '🕳️', polina: '🏡', home: '🏘️', bin: '⚙️', etc: '🗂️', tmp: '🗑️' };
const emo = (name, isDir) => EMO[name.replace(/^\./, '').replace(/\.[a-z]+$/, '')] || (isDir ? '📁' : '📄');

/* ================= DOM ================= */
const el = $('term'), out = $('termOut'), inp = $('termIn'), chips = $('termChips'), goalEl = $('termGoal'), cv = $('termWorld'), anatEl = $('termAnat');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function print(html, cls) {
  const d = document.createElement('div'); d.className = 'ln' + (cls ? ' ' + cls : ''); d.innerHTML = html; out.appendChild(d);
  while (out.childElementCount > 400) out.firstChild.remove();
  out.scrollTop = out.scrollHeight;
}
const txt = (s, cls) => print(esc(s).replace(/\n/g, '<br>'), cls);
const prompt = () => `<span class="pu">polina@ava</span>:<span class="pp">${esc(show(S.cwd))}</span>$ `;
function avaSays(html, bubble) { print(`<span class="av">🐶 ${html}</span>`); if (bubble) S.bubble = { text: bubble, t: now() }; }
const why = html => print(`<span class="why">💡 <b>Що сталося:</b> ${html}</span>`);
function setPrompt() { $('termPs').innerHTML = `<span class="pp">${esc(show(S.cwd))}</span>$`; }

// a command taken apart: coloured words with a caption under each
const anat = parts => `<div class="anat">${parts.map(([w, r, c]) => `<span class="tk ${r}"><b>${esc(w)}</b><i>${esc(c)}</i></span>`).join('')}</div>`;

/* ================= live labels while typing ================= */
const FLAGS = { '-a': 'показати все', '--all': 'показати все', '--deep': 'нюхати глибше', '-n': 'скільки разів', '--help': 'довідка', '-h': 'довідка' };
const ARG_OF = { ava: 'що зробити', cd: 'куди', ls: 'де дивитися', cat: 'що прочитати', man: 'про що довідка', echo: 'текст' };
function liveAnat() {
  const tk = tokens(clean(inp.value));
  if (!tk.length) { anatEl.hidden = true; return; }
  const cmd = tk[0], known = CMDS.includes(cmd);
  const parts = [[cmd, known ? 'prog' : 'bad', known ? 'програма' : (/[а-яіїєґ]/i.test(cmd) ? 'перемкни мову 🌐' : '❓ невідома команда')]];
  let argN = 0;
  for (let i = 1; i < tk.length; i++) {
    const w = tk[i];
    if (w.startsWith('-')) parts.push([w, 'flag', 'прапорець' + (FLAGS[w] ? ': ' + FLAGS[w] : '')]);
    else if (tk[i - 1] === '-n' && /^\d+$/.test(w)) parts.push([w, 'val', 'значення']);
    else { argN++; parts.push([w, w.includes('/') || w === '..' || w === '~' ? 'path' : 'arg', argN === 1 && ARG_OF[cmd] ? ARG_OF[cmd] : 'аргумент']); }
  }
  anatEl.innerHTML = anat(parts); anatEl.hidden = false;
}

/* ================= running a command ================= */
function run(raw) {
  const line = clean(raw).trim();
  print(prompt() + esc(line), 'cmd');
  const e = { raw: line, ok: false, cmd: '', args: [], cwdBefore: S.cwd, fromHistory: S.fromHist, usedTab: S.usedTab };
  S.fromHist = false; S.usedTab = false;
  if (!line) { setPrompt(); return; }
  if (S.hist.at(-1) !== line) S.hist.push(line);
  S.hIdx = -1; S.cmds++;
  const tk = tokens(line), cmd = tk[0] || '', rest = tk.slice(1);
  e.cmd = cmd; e.args = rest.filter(a => !a.startsWith('-'));
  try { exec(cmd, rest, e); } catch (err) { txt('Щось пішло не так: ' + err.message, 'er'); }
  e.cwd = S.cwd;
  S.events.push(e);
  if (e.ok && e.cmd === 'cd') S.visited.add(S.cwd);
  if (!e.ok) { S.errs++; if (S.errs >= 2) goalEl.classList.add('needhint'); }
  checkGoal(e);
  setPrompt(); renderChips(); liveAnat();
}
function err(english, ukr) { txt(english, 'er'); if (ukr) print(`<span class="tr">↳ ${esc(ukr)}</span>`); PG.sfx.bad(); PG.buzz(PG.HAP.thud); }
function exec(cmd, a, e) {
  const flags = a.filter(x => x.startsWith('-'));
  switch (cmd) {
    case 'ava': return ava(a, e);
    case 'help':
      txt('Команди цього терміналу:');
      print(HELP.map(([c, d]) => `<span class="kc">${c.padEnd(8)}</span> ${esc(d)}`).join('<br>'));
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
      if (target !== S.cwd) { S.prev = S.cwd; S.cwd = target; S.moveAt = now(); S.pose = 'run'; S.poseUntil = now() + 0.7; PG.sfx.whoosh(); }
      e.ok = true; return;
    }
    case 'cat': {
      if (!e.args.length) return err('cat: missing file operand', 'Напиши, що прочитати: cat note.txt');
      for (const p of e.args) {
        const abs = resolve(p), n = node(abs);
        if (!n) { notFound('cat', p); return; }
        if (n.dir) return err(`cat: ${p}: Is a directory`, `${p} — це папка. Зайди в неї (cd ${p}) або подивись, що в ній (ls ${p})`);
        txt(n.text, 'fl'); e.ok = true; e.read = abs;
        if (/bone/.test(abs)) { S.pose = 'hop'; S.poseUntil = now() + 1.8; party(); }
        else { S.pose = 'sniff'; S.poseUntil = now() + 0.8; }
      }
      return;
    }
    case 'exit': close(); return;
    case 'sudo': return err('polina is not in the sudoers file. This incident will be reported.', 'sudo — «зроби як адмін». Навіть Аві таке не можна 😄');
    case 'rm': case 'mkdir': case 'mv': case 'cp': case 'touch':
      print(`<span class="tr">${esc(cmd)} — це з наступної справи. Скоро! 🧹</span>`); e.ok = true; return;
    default: return unknown(cmd);
  }
}
function notFound(c, p) {
  const abs = resolve(p), parent = node(abs.replace(/\/[^/]*$/, '') || '/');
  const guess = parent && parent.dir ? closest(base(abs), Object.keys(parent.children)) : null;
  err(`${c}: ${p}: No such file or directory`, guess ? `Такого тут немає. Може, ${guess}?` : 'Такого тут немає. Подивись, що є: ls');
}
function unknown(cmd) {
  if (/[а-яіїєґё]/i.test(cmd)) {
    const lat = fromUA(cmd);
    if (CMDS.includes(lat)) return err(`${cmd}: command not found`, `Увімкнена українська клавіатура 🌐 Ти мала на увазі ${lat}? Перемкни мову.`);
    return err(`${cmd}: command not found`, 'Команди пишуть англійськими літерами. Перемкни мову 🌐');
  }
  if (CMDS.includes(cmd.toLowerCase())) return err(`${cmd}: command not found`, `Великі й малі літери в терміналі різні. Спробуй ${cmd.toLowerCase()}`);
  const g = closest(cmd.toLowerCase(), CMDS);
  err(`${cmd}: command not found`, g ? `Такої команди немає. Може, ${g}?` : 'Такої команди немає. Список: help');
  PG.log('term_unknown', { cmd: cmd.slice(0, 20), lv: S.lv.n });
}
// where the trail goes from here: the next folder on the way to the level's target
function trail() {
  const tg = typeof S.lv.target === 'function' ? S.lv.target(S) : S.lv.target;
  if (!tg) return null;
  const abs = at(tg);
  if (S.cwd === abs) return 'here';
  if (abs.startsWith(S.cwd + '/')) return abs.slice(S.cwd.length + 1).split('/')[0];
  return '..';
}
function ava(a, e) {
  const act = a.find(x => !x.startsWith('-'));
  const help = a.includes('--help') || a.includes('-h') || act === 'help';
  e.ava = { action: act, help };
  if (help) { txt(MAN.ava, 'mn'); e.ok = true; return; }
  if (!act) return err('ava: missing action', 'Що Аві зробити? Наприклад: ava sniff. Усі дії: ava --help');
  const t = now();
  switch (act) {
    case 'wake': S.pose = 'jump'; S.poseUntil = t + 1.4; avaSays('Гав?! Де моя кісточка?! Хтось її вкрав!!', 'Де кісточка?!'); PG.sfx.flap(); break;
    case 'sit': S.pose = 'sit'; S.poseUntil = t + 99; avaSays('Сиджу 🐾', 'Сиджу!'); break;
    case 'jump': S.pose = 'hop'; S.poseUntil = t + 1.3; avaSays('Стриб!', 'Стриб!'); PG.sfx.flap(); break;
    case 'sleep': S.pose = 'sleep'; S.poseUntil = t + 99; avaSays('z z z… 💤', 'z z z'); break;
    case 'run': S.pose = 'run'; S.poseUntil = t + 1.2; avaSays('Біжу!', 'Біжу!'); PG.sfx.whoosh(); break;
    case 'bark': {
      const i = a.findIndex(x => x === '-n' || /^-n\d+$/.test(x));
      let n = 1;
      if (i >= 0) {
        const v = a[i] === '-n' ? a[i + 1] : a[i].slice(2);
        if (!/^\d+$/.test(v || '')) return err("ava: option requires a number -- 'n'", 'Після -n потрібне число: ava bark -n 3');
        n = +v;
      }
      if (n > 20) return err('ava: too many barks', 'Сусіди не витримають 😄 Не більше 20');
      if (i < 0 && a.some(x => /^\d+$/.test(x))) setTimeout(() => print('<span class="hn">💡 Число треба писати після прапорця -n: <code>ava bark -n 3</code></span>'), 100);
      e.ava.n = n; S.pose = 'happy'; S.poseUntil = t + 0.4 + n * 0.26;
      const b = n ? Array(n).fill('Гав!').join(' ') : '…';
      avaSays(b, b.length > 30 ? 'Гав! ×' + n : b);
      for (let k = 0; k < n; k++) setTimeout(bark, k * 260);
      break;
    }
    case 'sniff': {
      e.ava.deep = a.includes('--deep') || a.includes('-d');
      if (!e.ava.deep && a.includes('deep')) setTimeout(() => print('<span class="hn">💡 Прапорці пишуть з рисками: <code>--deep</code></span>'), 100);
      S.pose = 'sniff'; S.poseUntil = t + 1.6;
      let msg = S.lv.sniff ? S.lv.sniff(S, e.ava.deep) : null;
      if (!msg) {
        const n = node(S.cwd), hidden = n && Object.keys(n.children).some(k => k.startsWith('.'));
        const tr = e.ava.deep ? trail() : null;
        if (tr === 'here') msg = hidden && !S.seenAll.has(S.cwd) ? 'Гр-р-р… Воно ТУТ! Але я його не бачу… 👻' : 'Слід закінчується тут!';
        else if (tr === '..') msg = 'Нюх-нюх-НЮХ! Слід веде <b>назад</b> (cd ..)';
        else if (tr) msg = `Нюх-нюх-НЮХ! Слід веде в папку <b>${esc(tr)}</b>`;
        else if (hidden && !S.seenAll.has(S.cwd)) msg = 'Гр-р-р… Тут щось є, але я його не бачу 👻';
        else msg = e.ava.deep ? 'Нюх-нюх… Нічого цікавого.' : 'Нюх… Нічого. Спробуй <b>--deep</b>, щоб нюхати глибше.';
      }
      avaSays(msg, 'Нюх-нюх…');
      break;
    }
    default: {
      const g = closest(act, ACTS);
      return err(`ava: unknown action '${act}'`, g ? `Ава такого не вміє. Може, ${g}?` : 'Ава такого не вміє. Усі дії: ava --help');
    }
  }
  e.ok = true; PG.buzz(PG.HAP.light);
}
function bark() { if (PG.tone) { PG.tone(430, 0.09, 'square', 0.05, 0, 0.55); PG.tone(390, 0.11, 'square', 0.05, 0.13, 0.5); } PG.buzz(PG.HAP.tick); }

/* ================= goals ================= */
function checkGoal(e) {
  if (S.won || S.advancing) return;
  const g = S.lv.goals[S.goal];
  let hit = false;
  try { hit = !!g.check(e, S); } catch (_) {}
  if (hit) completeGoal(g, e);
}
// a goal already done before it showed up (a file read early, already standing in the right folder) counts at once
function doneAhead(g) {
  try { return g.now ? !!g.now(S) : S.events.some(ev => g.check(ev, S)); } catch (_) { return false; }
}
function completeGoal(g, e, early) {
  S.errs = 0; S.hintStep = 0;
  PG.sfx.coin(); PG.buzz(PG.HAP.success);
  const n = S.goal + 1, total = S.lv.goals.length;
  print(`<span class="okl">✅ Завдання ${n} з ${total} виконано!${early ? ' Ти це вже зробила раніше 😎' : ''}</span>`);
  const w = typeof g.why === 'function' ? g.why(e, S) : g.why;
  if (w) setTimeout(() => why(w), 200);
  // the card turns green for a moment, so it is clear this task is done and the next one is new
  goalEl.className = 'tgoal ok';
  goalEl.innerHTML = `<div class="gt"><span class="gn">✓</span><span class="gx"><b>Виконано!</b> ${n < total ? 'Зараз буде наступне завдання…' : 'Це було останнє!'}</span></div>`;
  S.goal++; S.advancing = true;
  setTimeout(() => {
    S.advancing = false; // commands typed meanwhile are in S.events and are caught by doneAhead below
    if (S.goal >= total) return win();
    renderGoal(true); print(`<span class="nxl">👉 Нове завдання: ${S.lv.goals[S.goal].task}</span>`);
    const next = S.lv.goals[S.goal];
    if (doneAhead(next)) setTimeout(() => { if (!S.advancing && S.lv.goals[S.goal] === next) completeGoal(next, null, true); }, 900);
  }, 1500);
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
  goalEl.innerHTML = `<div class="gt"><b>Главу пройдено! 🎉</b><span>+${bones} 🦴 · команд: ${S.cmds}</span></div>
    <div class="gb">${next ? '<button type="button" class="tbtn go" data-a="next">Далі →</button>' : '<button type="button" class="tbtn go" data-a="again">Ще раз</button>'}<button type="button" class="tbtn" data-a="levels">Глави</button></div>`;
  inp.blur();
  if (S.lv.n === 6) avaSays('Справу розкрито! Ти вже знаєш: програма, аргумент, прапорець, pwd, ls, cd, cat, шляхи, ~, Tab і приховані файли. Як справжня хакерка 💻');
}
function renderGoal(fresh) {
  const g = S.lv.goals[S.goal];
  goalEl.className = 'tgoal' + (fresh ? ' fresh' : ''); S.goalAt = now();
  goalEl.innerHTML = `<div class="gt"><span class="gn">${S.goal + 1}/${S.lv.goals.length}</span><span class="gx">${fresh ? '<em class="gnew">Нове завдання</em>' : ''}${g.task}</span></div><button type="button" class="tbtn hint" data-a="hint" aria-label="Підказка">💡</button>`;
  if (fresh) PG.sfx.pop();
}
// two steps: which idea is needed, then the exact command
function showHint() {
  const g = S.lv.goals[S.goal]; if (!g || S.won) return;
  const val = h => typeof h === 'function' ? h(S) : h;
  S.hints++;
  if (S.hintStep === 0 && g.h1) { print(`<span class="hn">💡 ${esc(val(g.h1))}</span>`); S.hintStep = 1; }
  else { print(`<span class="hn">💡 Напиши: <code>${esc(val(g.h2))}</code></span>`); S.hintStep = 2; }
  PG.sfx.pop();
}

/* ================= lessons ================= */
function lessonHTML(lv) {
  const l = lv.lesson;
  return `<div class="ls-hero"><img src="img/ava/${lv.pic || 'stand'}.webp" alt=""><div><small>Глава ${lv.n} · ${esc(lv.title)}</small><p>${esc(lv.story)}</p></div></div>
    <h3>${esc(l.title)}</h3>` + l.blocks.map(b => b.p ? `<p>${b.p}</p>` : b.a ? anat(b.a) : '').join('');
}
function showLesson() {
  $('termLessonBody').innerHTML = lessonHTML(S.lv);
  $('termLesson').hidden = false; inp.blur();
  $('termLessonBody').scrollTop = 0;
}
$('termLessonGo').addEventListener('click', () => { $('termLesson').hidden = true; PG.sfx.pick(); inp.focus(); });
$('termBook').addEventListener('click', () => { PG.sfx.pick(); showLesson(); });

/* ================= levels ================= */
function load(n) {
  const lv = LEVELS.find(l => l.n === n) || LEVELS[0];
  Object.assign(S, { lv, goal: 0, events: [], advancing: false, goalAt: now(), prev: HOME, seen: new Set(), seenAll: new Set(), visited: new Set([HOME]), errs: 0, hints: 0, hintStep: 0, cmds: 0, won: false, pose: lv.n === 1 ? 'sleep' : 'idle', poseUntil: lv.n === 1 ? 1e9 : 0, moveAt: now(), t0: now(), bubble: null, from: null, parts: [] });
  if (lv.setup) lv.setup(S);
  S.fs = root(lv.tree ? lv.tree(S) : house());
  S.cwd = lv.start ? at(lv.start) : HOME;
  // a later chapter starts with what earlier ones already uncovered
  if (lv.n >= 4) { S.seen.add(HOME); }
  if (lv.start) { let p = HOME; S.seen.add(HOME); for (const seg of lv.start.split('/')) { S.seen.add(p); p += '/' + seg; S.visited.add(p); } }
  out.innerHTML = '';
  print(`<span class="lv">── Глава ${lv.n} · ${esc(lv.title)} ──</span>`);
  avaSays(esc(lv.story));
  print(`<span class="tr">📖 Урок можна відкрити знову кнопкою вгорі</span>`);
  $('termLvl').textContent = `Глава ${lv.n}/${LEVELS.length}`;
  setPrompt(); renderGoal(); renderChips(); liveAnat();
  P.last = n; save();
  showLesson();
}
function levelsSheet() {
  const u = unlocked();
  $('termLevels').innerHTML = LEVELS.map(l => {
    const open = l.n <= u, done = P.done.includes(l.n);
    return `<button type="button" class="tl${done ? ' done' : ''}" data-n="${l.n}" ${open ? '' : 'disabled'}><span>${done ? '✓' : open ? l.n : '🔒'}</span><b>${esc(l.title)}</b><small>${esc(l.lesson.title)}</small></button>`;
  }).join('') + '<p class="soon">Наступна справа: «Безлад у домі» (mkdir, mv, rm) 🧹</p>';
  $('termSheet').hidden = false; inp.blur();
}

/* ================= completion and chips ================= */
function words() { const v = inp.value, i = v.lastIndexOf(' '); return { head: v.slice(0, i + 1), word: v.slice(i + 1), first: i < 0 || !v.slice(0, i).trim() }; }
function candidates() {
  const { word, first } = words();
  if (first) return CMDS.slice(0, 11).filter(c => c.startsWith(word)).map(c => ({ label: c, full: c + ' ' }));
  if (word.startsWith('-')) return [];
  const tk = inp.value.trim().split(/\s+/), cmd = tk[0], argN = inp.value.slice(0, inp.value.length - word.length).trim().split(/\s+/).length;
  const pickW = list => list.filter(x => x.startsWith(word)).map(x => ({ label: x, full: x + ' ' }));
  if (cmd === 'ava') return argN === 1 ? pickW(ACTS) : [];
  if (cmd === 'man') return argN === 1 ? pickW(Object.keys(MAN)) : [];
  if (!['cd', 'ls', 'cat'].includes(cmd)) return [];
  const slash = word.lastIndexOf('/'), dirPart = word.slice(0, slash + 1), part = word.slice(slash + 1);
  const n = node(resolve(dirPart || '.'));
  if (!n || !n.dir) return [];
  return Object.keys(n.children).filter(k => k.startsWith(part) && (part.startsWith('.') || !k.startsWith('.')) && (cmd !== 'cd' || n.children[k].dir)).sort()
    .map(k => ({ label: k + (n.children[k].dir ? '/' : ''), full: dirPart + k + (n.children[k].dir ? '/' : ' ') }));
}
function complete(full) { const { head } = words(); inp.value = head + full; S.usedTab = true; inp.focus(); renderChips(); liveAnat(); pending(); }
function tab() {
  const c = candidates(), { word } = words();
  if (!c.length) { PG.sfx.bad(); return; }
  if (c.length === 1) { complete(c[0].full); PG.sfx.pick(); return; }
  let pre = c[0].full; for (const x of c) while (!x.full.startsWith(pre)) pre = pre.slice(0, -1);
  S.usedTab = true;
  if (pre.length > word.length) complete(pre);
  print(c.map(x => esc(x.label)).join('&nbsp;&nbsp; '), 'tr'); PG.sfx.pick();
}
function histUp() {
  if (!S.hist.length) { PG.sfx.bad(); return; }
  if (S.hIdx < 0) { S.draft = inp.value; S.hIdx = S.hist.length; }
  S.hIdx = Math.max(0, S.hIdx - 1); inp.value = S.hist[S.hIdx]; S.fromHist = true; PG.sfx.pick(); renderChips(); liveAnat();
}
function histDown() {
  if (S.hIdx < 0) return;
  S.hIdx++;
  if (S.hIdx >= S.hist.length) { S.hIdx = -1; inp.value = S.draft; S.fromHist = false; } else inp.value = S.hist[S.hIdx];
  renderChips(); liveAnat();
}
function renderChips() {
  const w = words().word, c = inp.value ? candidates().filter(x => x.full.trim() !== w).slice(0, 8) : [];
  chips.innerHTML = '<button type="button" class="ck key" data-k="tab">⇥ Tab</button><button type="button" class="ck key" data-k="up">↑</button>' +
    c.map((x, i) => `<button type="button" class="ck" data-i="${i}">${esc(x.label)}</button>`).join('') +
    (inp.value ? '' : ['-', '/', '..', '~'].map(s => `<button type="button" class="ck sym" data-s="${esc(s)}">${esc(s)}</button>`).join(''));
  chips._c = c;
}
chips.addEventListener('pointerdown', ev => { if (ev.target.closest('.ck')) ev.preventDefault(); }); // keep the keyboard up
chips.addEventListener('click', ev => {
  const b = ev.target.closest('.ck'); if (!b) return;
  if (b.dataset.k === 'tab') tab();
  else if (b.dataset.k === 'up') histUp();
  else if (b.dataset.i != null) { complete(chips._c[+b.dataset.i].full); PG.sfx.pick(); }
  else if (b.dataset.s != null) { inp.value += b.dataset.s; PG.sfx.pick(); renderChips(); liveAnat(); }
  inp.focus(); pending();
});
inp.addEventListener('input', () => { S.fromHist = false; renderChips(); liveAnat(); pending(); });
inp.addEventListener('keydown', ev => {
  if (ev.key === 'Tab') { ev.preventDefault(); tab(); }
  else if (ev.key === 'ArrowUp') { ev.preventDefault(); histUp(); }
  else if (ev.key === 'ArrowDown') { ev.preventDefault(); histDown(); }
});
$('termForm').addEventListener('submit', ev => { ev.preventDefault(); const v = inp.value; inp.value = ''; PG.sfx.pick(); run(v); if (!S.won) inp.focus(); pending(); });
// the ✓ above the iPhone keyboard only hides the keyboard: a typed command then waits, and the ↵ button says so
$('termRun').addEventListener('pointerdown', ev => ev.preventDefault());
function pending() { $('termForm').classList.toggle('pending', !!inp.value.trim() && document.activeElement !== inp); }
inp.addEventListener('blur', () => setTimeout(pending, 50));
inp.addEventListener('focus', pending);
goalEl.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  if (b.dataset.a === 'hint') showHint();
  if (b.dataset.a === 'next') load(S.lv.n + 1);
  if (b.dataset.a === 'again') load(S.lv.n);
  if (b.dataset.a === 'levels') levelsSheet();
});
$('termLvl').addEventListener('click', () => { PG.sfx.pick(); levelsSheet(); });
$('termLevels').addEventListener('click', ev => { const b = ev.target.closest('[data-n]'); if (!b || b.disabled) return; $('termSheet').hidden = true; load(+b.dataset.n); PG.sfx.pick(); });
$('termSheetClose').addEventListener('click', () => { $('termSheet').hidden = true; });
$('termBack').addEventListener('click', close);
out.addEventListener('click', () => { if (!getSelection().toString()) inp.focus(); });

/* ================= the map: the folder tree out of the fog ================= */
function party() { for (let i = 0; i < 26; i++) S.parts.push({ x: Math.random(), y: -0.1 - Math.random() * 0.3, vy: 0.4 + Math.random() * 0.5, e: PG.pick(['🦴', '⭐', '✨', '🎉']) }); }
// the part of the tree Polina has uncovered: a folder shows its sub-folders once she looked into it (ls) or walked in
function known(abs) {
  const n = node(abs), kids = [];
  if (!n || !n.dir) return { abs, kids, fog: false };
  const open = S.seen.has(abs);
  const dirs = Object.keys(n.children).filter(k => n.children[k].dir && !k.startsWith('.')).sort();
  for (const k of dirs) { const c = abs + '/' + k; if (open || S.visited.has(c) || [...S.visited].some(v => v.startsWith(c + '/'))) kids.push(known(c)); }
  return { abs, kids, fog: !open && dirs.length > kids.length };
}
function leaves(t) { return t.kids.length ? t.kids.reduce((s, k) => s + leaves(k), 0) + (t.fog ? 1 : 0) : 1; }
let raf = 0;
function draw() {
  raf = requestAnimationFrame(draw);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), t = now();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2A2540'); g.addColorStop(1, '#221E34');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (t > S.poseUntil) S.pose = 'idle';
  if (S.lv && !S.won && !S.advancing && t - S.goalAt > 40 && !goalEl.classList.contains('needhint') && !goalEl.classList.contains('ok')) goalEl.classList.add('needhint');
  const mapOn = S.lv && S.lv.room !== false && S.cwd.startsWith(HOME);
  if (!mapOn) drawStage(c, W, H, t); else if (H < 110) drawCrumbs(c, W, H, t); else drawTree(c, W, H, t);
  // confetti
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '18px system-ui';
  S.parts = S.parts.filter(p => p.y < 1.2);
  for (const p of S.parts) { p.y += p.vy / 60; c.fillText(p.e, p.x * W, p.y * H); }
}
// chapters 1–2: just Ava on a little stage, big, with a speech bubble
function drawStage(c, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#FFE3C2'); g.addColorStop(1, '#F9C7A0');
  c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, H * 0.82, W, H * 0.18);
  const feet = H * 0.92, sz = Math.min(W * 0.28, (feet - 6) / 1.6), ax = W * 0.3;
  PG.ava.draw(c, ax, feet, sz, { pose: S.pose, t, shadow: true });
  bubble(c, W, H, t, ax + sz * 0.35, H * 0.12);
}
function bubble(c, W, H, t, x, y) {
  if (!S.bubble || t - S.bubble.t > 2.6) return;
  c.globalAlpha = Math.min(1, 2.6 - (t - S.bubble.t));
  c.font = `800 14px ${PG.FB}`;
  const tw = Math.min(W - x - 10, c.measureText(S.bubble.text).width + 24), bx = Math.min(W - tw - 8, x);
  c.fillStyle = '#fff'; rr(c, bx, y, tw, 30, 15); c.fill();
  c.fillStyle = '#7A4A26'; c.textAlign = 'left'; c.textBaseline = 'middle'; fit(c, S.bubble.text, bx + 12, y + 15, tw - 24);
  c.globalAlpha = 1;
}
function drawTree(c, W, H, t) {
  const tree = known(HOME), cols = Math.max(1, leaves(tree));
  const depth = d => Math.max(d.kids.length ? 1 + Math.max(...d.kids.map(depth)) : 1, d.fog ? 2 : 1); // a fogged folder needs a row for its "?"
  const rows = Math.max(2, depth(tree)), band = 26, top = 8, rowH = (H - top - band - 4) / rows;
  const colW = W / cols, pos = new Map(), fogs = [];
  let col = 0;
  (function place(n, d) {
    const y = top + rowH * (d + 0.5);
    if (!n.kids.length) { pos.set(n.abs, { x: colW * (col + 0.5), y }); col++; if (n.fog) fogs.push({ parent: n.abs, x: colW * (col - 0.5), y: y + rowH }); return; }
    const start = col;
    n.kids.forEach(k => place(k, d + 1));
    if (n.fog) { fogs.push({ parent: n.abs, x: colW * (col + 0.5), y: y + rowH }); col++; }
    pos.set(n.abs, { x: colW * ((start + col) / 2), y });
  })(tree, 0);
  const onPath = abs => S.cwd === abs || S.cwd.startsWith(abs + '/');
  // edges
  for (const [abs, p] of pos) {
    if (abs === HOME) continue;
    const pp = pos.get(abs.replace(/\/[^/]+$/, '')); if (!pp) continue;
    const hot = onPath(abs);
    c.strokeStyle = hot ? '#B9A8FF' : 'rgba(255,255,255,0.18)'; c.lineWidth = hot ? 3 : 1.5;
    c.beginPath(); c.moveTo(pp.x, pp.y + 11); c.bezierCurveTo(pp.x, (pp.y + p.y) / 2, p.x, (pp.y + p.y) / 2, p.x, p.y - 11); c.stroke();
  }
  for (const f of fogs) {
    const pp = pos.get(f.parent); if (!pp) continue;
    const fy = Math.min(f.y, H - band - 14);
    c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(pp.x, pp.y + 11); c.lineTo(f.x, fy - 10); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,0.08)'; rr(c, f.x - 16, fy - 10, 32, 20, 10); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.font = `900 12px ${PG.FB}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('? ls', f.x, fy);
  }
  // nodes
  c.textBaseline = 'middle';
  for (const [abs, p] of pos) {
    const name = abs === HOME ? '~' : base(abs), cur = abs === S.cwd, hot = onPath(abs);
    const label = `${emo(abs === HOME ? 'polina' : name, true)} ${name}`;
    c.font = `700 11px ui-monospace, Menlo, monospace`;
    const w = Math.min(colW - 4, c.measureText(label).width + 16);
    c.fillStyle = cur ? '#7765EE' : hot ? 'rgba(185,168,255,0.28)' : 'rgba(255,255,255,0.1)';
    rr(c, p.x - w / 2, p.y - 11, w, 22, 11); c.fill();
    if (cur) { c.strokeStyle = `rgba(185,168,255,${0.5 + 0.5 * Math.sin(t * 4)})`; c.lineWidth = 2; rr(c, p.x - w / 2 - 3, p.y - 14, w + 6, 28, 14); c.stroke(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; fit(c, label, p.x, p.y, w - 8, true);
  }
  // Ava stands on top of the folder she is in; she runs there after cd
  const cp = pos.get(S.cwd);
  if (cp) {
    const k = Math.min(1, (t - S.moveAt) / 0.5), from = S.from || cp;
    const x = from.x + (cp.x - from.x) * PG.easeOutCubic(k), y = from.y + (cp.y - from.y) * PG.easeOutCubic(k);
    if (k >= 1) S.from = { x: cp.x, y: cp.y };
    const sz = Math.min(rowH * 0.42, 34);
    PG.ava.draw(c, x - sz * 0.1, y - 12, sz, { pose: S.pose, t, shadow: false });
    bubble(c, W, H, t, Math.min(x + sz * 0.4, W - 120), Math.max(2, y - 12 - sz * 1.6));
  }
  roomBand(c, W, H, band);
}
// keyboard up: no room for the tree, a breadcrumb ~ › yard › doghouse instead
function drawCrumbs(c, W, H, t) {
  const parts = show(S.cwd).split('/');
  c.font = `700 12px ui-monospace, Menlo, monospace`; c.textBaseline = 'middle';
  let x = 52; const y = (H - 24) / 2 + 2;
  PG.ava.draw(c, 24, y + 16, Math.min(28, (H - 24) / 1.7), { pose: S.pose, t, shadow: false });
  parts.forEach((p, i) => {
    const last = i === parts.length - 1, label = `${emo(i === 0 ? 'polina' : p, true)} ${p}`, w = c.measureText(label).width + 14;
    c.fillStyle = last ? '#7765EE' : 'rgba(185,168,255,0.28)'; rr(c, x, y - 11, w, 22, 11); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(label, x + 7, y);
    x += w + 4;
    if (!last) { c.fillStyle = '#B9A8FF'; c.fillText('›', x, y); x += 12; }
  });
  roomBand(c, W, H, 24);
}
// what lies in this folder, once she looked (ls)
function roomBand(c, W, H, band) {
  const y = H - band, n = node(S.cwd);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y, W, band);
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `700 11px ui-monospace, Menlo, monospace`;
  let s;
  if (!S.seen.has(S.cwd)) s = `📍 ${show(S.cwd)}  ·  тут: ? (напиши ls)`;
  else {
    const all = S.seenAll.has(S.cwd), names = n ? Object.keys(n.children).filter(k => all || !k.startsWith('.')).sort((a, b) => (n.children[b].dir - n.children[a].dir) || a.localeCompare(b)) : [];
    s = `📍 ${show(S.cwd)}  ·  ` + (names.length ? names.map(k => `${emo(k, n.children[k].dir)}${k}`).join('  ') : 'порожньо');
  }
  c.fillStyle = '#E8E6F3'; fit(c, s, 10, y + band / 2, W - 20);
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function fit(c, s, x, y, w) { let t = s; while (t.length > 3 && c.measureText(t).width > w) t = t.slice(0, -2); c.fillText(t === s ? s : t + '…', x, y); }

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
  cancelAnimationFrame(raf); draw();
  PG.log('term_open', { lv: S.lv.n });
}
function close() {
  inp.blur(); el.hidden = true; $('termSheet').hidden = true; $('termLesson').hidden = true; cancelAnimationFrame(raf);
  if (PG.levels && PG.levels.openLibrary) PG.levels.openLibrary();
}
function icon() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#231F36'; rr(x, 6, 10, 84, 76, 14); x.fill();
  [['#F2615E', 20], ['#F5B12E', 32], ['#22B59B', 44]].forEach(([col, cx]) => { x.fillStyle = col; x.beginPath(); x.arc(cx, 22, 4, 0, 7); x.fill(); });
  x.fillStyle = '#7CE38B'; x.font = '900 30px ui-monospace, Menlo, monospace'; x.textBaseline = 'middle'; x.fillText('>_', 18, 56);
  x.font = '26px system-ui'; x.fillText('🐶', 56, 60);
  return c.toDataURL();
}
let ICON = null;
PG.term = { open, close, level: () => unlocked(), done: () => P.done.length, total: LEVELS.length, icon: () => (ICON = ICON || icon()) };
})();
