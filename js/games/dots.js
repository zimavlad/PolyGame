// Кульки — join neighbouring balls of one colour with a finger and they are gone; close a square (any loop) and every ball
// of that colour goes. Polina asked for it as a game of its own. Two games on one engine:
//   dots     «Кульки»      no moves, no end, no way to lose: the field, the count and the longest line are kept on the phone
//   avadots  «Кульки Ави»  levels with a goal and a number of moves: Mira asleep on the field, bones to bring down to Ava,
//                          flower beds, a fifth colour and Mira's paw
(function () {
  const PG = window.PG;
  const { FD, FB, clamp, rand, randi, shuffle, txt, rgba } = PG;
  const COLS = 6, ROWS = 7, N = COLS * ROWS, KEY = 'polygame.dots';
  const COL = PG.PAL.concat('#3E9BF0'); // the four colours of the main puzzle, and a fifth for the later levels
  const col = i => i % COLS, row = i => Math.floor(i / COLS);
  const near = i => [col(i) > 0 ? i - 1 : -1, col(i) < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS].filter(j => j >= 0 && j < N);
  const plural = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };

  /* ================= the field: only rules here, no pictures ================= */
  // A cell holds null (a flower bed), { c } (a ball), { bone: true } or { mira } (one object in both of her cells).
  // y is where a thing is drawn, in rows; it falls towards its real row.
  function field(o) {
    const F = { g: new Array(N).fill(undefined), colors: o.colors, miras: [], mixed: 0 };
    const ball = (y, skip) => { let c = randi(F.colors); if (c === skip) c = (c + 1 + randi(F.colors - 1)) % F.colors; return { c, y, v: 0 }; };
    F.at = i => F.g[i];
    F.isBall = i => !!F.g[i] && F.g[i].c != null;
    F.pairs = () => { for (let i = 0; i < N; i++) if (F.isBall(i) && near(i).some(j => F.isBall(j) && F.g[j].c === F.g[i].c)) return true; return false; };
    // things fall inside their stretch of the column; a flower bed and Mira hold what is above them
    F.collapse = skip => {
      for (let c = 0; c < COLS; c++) {
        let bot = ROWS - 1;
        while (bot >= 0) {
          const solid = i => F.g[i] === null || F.g[i] && F.g[i].mira;
          if (solid(bot * COLS + c)) { bot--; continue; }
          let top = bot; while (top > 0 && !solid((top - 1) * COLS + c)) top--;
          const keep = []; for (let r = bot; r >= top; r--) if (F.g[r * COLS + c]) keep.push(F.g[r * COLS + c]);
          let up = 0;
          for (let r = bot; r >= top; r--) {
            const q = keep.shift();
            if (q) F.g[r * COLS + c] = q;
            else { up++; const b = ball(top === 0 ? -up - 0.3 : r, skip); if (top > 0) b.grow = 0; F.g[r * COLS + c] = b; } // under a flower bed they grow in place
          }
          bot = top - 1;
        }
      }
      if (!F.pairs()) F.mix();
    };
    F.mix = () => {
      const at = []; for (let i = 0; i < N; i++) if (F.isBall(i)) at.push(i);
      for (let k = 0; k < 60; k++) { const cs = shuffle(at.map(i => F.g[i].c)); at.forEach((i, n) => { F.g[i].c = cs[n]; F.g[i].grow = 0; }); if (F.pairs()) break; if (k > 20) F.g[at[randi(at.length)]].c = F.g[at[0]].c; }
      F.mixed++;
    };
    // the lowest place of a bone is the last cell above the edge or above a flower bed at the edge
    F.boneDown = i => { for (let j = i + COLS; j < N; j += COLS) if (F.g[j] !== null) return false; return true; };
    F.bones = () => F.g.flatMap((q, i) => q && q.bone ? [i] : []);
    F.sameColour = c => F.g.flatMap((q, i) => q && q.c === c ? [i] : []);
    // takes the balls away and wakes Mira next to them; returns who woke up
    F.pop = cells => {
      const set = new Set(cells), poked = new Set();
      for (const i of cells) for (const j of near(i)) if (F.g[j] && F.g[j].mira) poked.add(F.g[j].mira);
      set.forEach(i => { F.g[i] = undefined; });
      const woke = [];
      for (const m of poked) { m.left--; if (m.left <= 0) { m.cells.forEach(i => { F.g[i] = undefined; }); F.miras = F.miras.filter(q => q !== m); woke.push(m); } }
      return { poked: [...poked], woke };
    };
    // a move somebody could make: a square when there is one, otherwise the longest line found in a quick look
    F.hint = () => {
      let best = [];
      for (let i = 0; i < N; i++) {
        if (!F.isBall(i)) continue;
        const c = F.g[i].c, same = j => F.isBall(j) && F.g[j].c === c;
        if (col(i) < COLS - 1 && row(i) < ROWS - 1 && same(i + 1) && same(i + COLS) && same(i + COLS + 1)) return [i, i + 1, i + COLS + 1, i + COLS, i];
        const path = [i], used = new Set(path);
        for (let j = i; ;) { const nx = near(j).filter(k => same(k) && !used.has(k)); if (!nx.length) break; j = nx.sort((a, b) => near(a).filter(k => same(k) && !used.has(k)).length - near(b).filter(k => same(k) && !used.has(k)).length).find(k => near(k).some(q => same(q) && !used.has(q))) || nx[0]; path.push(j); used.add(j); }
        if (path.length > best.length) best = path;
      }
      return best;
    };
    F.reset = () => {
      F.g.fill(undefined); F.miras = [];
      (o.beds || []).forEach(i => { F.g[i] = null; });
      (o.miras || []).forEach(i => { const m = { cells: [i, i + 1], left: o.wake, of: o.wake }; F.g[i] = F.g[i + 1] = { mira: m }; F.miras.push(m); });
      (o.bones || []).forEach(i => { F.g[i] = { bone: true, y: row(i), v: 0 }; });
      for (let i = 0; i < N; i++) if (F.g[i] === undefined) F.g[i] = ball(row(i));
      if (!F.pairs()) F.mix();
      F.mixed = 0;
    };
    F.reset();
    return F;
  }

  /* ================= fingers, falling and pictures, shared by both games ================= */
  function table(F, o) {
    const s = { t: 0, F, ch: null, pops: [], fly: [], msg: null, idleAt: 0, avaAt: -9, bump: -9, skip: false, off: false };
    const geo = A => {
      const strip = clamp(A.h * 0.125, 54, 72), cs = Math.min((A.w - 20) / COLS, (A.h - strip - 44) / ROWS);
      return { cs, strip, x: A.x + (A.w - cs * COLS) / 2, y: A.y + strip + 10 + (A.h - strip - 36 - cs * ROWS) / 2 };
    };
    const centre = (i, g) => [g.x + (col(i) + 0.5) * g.cs, g.y + (row(i) + 0.5) * g.cs];
    const cellAt = (x, y, share) => {
      const g = geo(PG.arena), c = Math.floor((x - g.x) / g.cs), r = Math.floor((y - g.y) / g.cs);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
      const i = r * COLS + c, [cx, cy] = centre(i, g);
      return Math.hypot(x - cx, y - cy) <= g.cs * share ? i : -1;
    };
    s.geo = geo; s.centre = centre;
    s.say = (text, color) => { s.msg = { text, color: color || PG.INK, t: s.t }; };
    s.down = (x, y) => {
      if (s.off) return;
      const i = cellAt(x, y, 0.72); if (i < 0) return;
      if (F.g[i] && F.g[i].mira) { F.g[i].mira.at = s.t; s.say('Збери кульки поруч з Мірою', PG.PAL[3]); PG.buzz(PG.HAP.light); return; }
      if (!F.isBall(i)) return;
      s.ch = { cells: [i], c: F.g[i].c, loop: false, x, y }; s.idleAt = s.t; PG.sfx.chain(0); PG.buzz(PG.HAP.tick);
    };
    function visit(x, y) {
      const ch = s.ch, i = cellAt(x, y, 0.44); if (i < 0) return;
      const last = ch.cells[ch.cells.length - 1];
      if (i === last || !near(last).includes(i)) return;
      if (ch.cells[ch.cells.length - 2] === i) { ch.cells.pop(); ch.loop = false; PG.sfx.chain(ch.cells.length - 1); PG.buzz(PG.HAP.tick); return; }
      if (ch.loop || !F.isBall(i) || F.g[i].c !== ch.c) return;
      if (ch.cells.includes(i)) { ch.cells.push(i); ch.loop = true; PG.sfx.chain(ch.cells.length + 2); PG.buzz(PG.HAP.double); return; }
      ch.cells.push(i); PG.sfx.chain(ch.cells.length - 1); PG.buzz(PG.HAP.tick);
    }
    s.drag = (x, y) => { // a quick finger skips cells: walk its way in small steps
      const ch = s.ch; if (!ch) return;
      const n = Math.max(1, Math.ceil(Math.hypot(x - ch.x, y - ch.y) / (geo(PG.arena).cs * 0.2)));
      for (let k = 1; k <= n; k++) visit(ch.x + (x - ch.x) * k / n, ch.y + (y - ch.y) * k / n);
      ch.x = x; ch.y = y; s.idleAt = s.t;
    };
    s.up = cancel => { const ch = s.ch; s.ch = null; s.idleAt = s.t; if (ch && !cancel && !s.off) s.play(ch.cells); };
    // one move: cells in the order of the finger; the first one again (or any earlier one) closes a loop
    s.play = path => {
      const line = [...new Set(path)], loop = line.length < path.length;
      if (line.length < 2) return null;
      const A = PG.arena, g = geo(A), c = F.g[line[0]].c, cells = loop ? F.sameColour(c) : line;
      let sx = 0, sy = 0;
      cells.forEach((i, n) => { const [x, y] = centre(i, g); sx += x; sy += y; s.pops.push({ x: (x - A.x) / A.w, y: (y - A.y) / A.h, c, t: s.t + (loop ? n * 0.018 : line.indexOf(i) * 0.02) }); });
      sx /= cells.length; sy /= cells.length;
      const res = F.pop(cells);
      if (loop) { PG.sfx.loop(); PG.buzz(PG.HAP.success); PG.shake(4); s.avaAt = s.t; PG.floatText(sx, sy - 26, line.length === 4 ? 'КВАДРАТ!' : 'ПЕТЛЯ!', COL[c], 26); PG.burst(sx, sy, COL[c], 16, 220); } else { PG.sfx.pop(); PG.buzz(PG.HAP.soft); }
      for (const m of res.poked) m.at = s.t;
      for (const m of res.woke) { const [x, y] = centre(m.cells[0], g); s.fly.push({ k: 'mira', x: (x + g.cs / 2 - A.x) / A.w, y: (y - A.y) / A.h, t: s.t }); PG.sound.play('meow' + (1 + randi(3)), 0.3) || PG.tone(700, 0.2, 'triangle', 0.07, 0, 1.4); }
      if (res.poked.length && !res.woke.length) PG.tone(300, 0.12, 'sine', 0.06, 0.05, 1.3);
      const mixed = F.mixed; F.collapse(loop ? c : -1); if (F.mixed !== mixed) s.say('Немає пар, перемішую', PG.INK);
      const mv = { c, n: line.length, loop, count: cells.length, woke: res.woke.length, x: sx, y: sy };
      o.moved(mv); return mv;
    };
    s.step = dt => {
      s.t += dt;
      let still = true;
      for (let i = 0; i < N; i++) {
        const q = F.g[i]; if (!q || q.mira) continue;
        const r = row(i);
        if (q.grow != null) { q.grow += dt / 0.22; if (q.grow >= 1) delete q.grow; }
        if (q.y < r) { q.v += 46 * dt; q.y += q.v * dt; still = false; if (q.y >= r) { q.y = r; q.v = 0; q.land = s.t; } } else if (q.y > r) q.y = r;
      }
      s.still = still;
      s.pops = s.pops.filter(p => s.t - p.t < 0.3); s.fly = s.fly.filter(f => s.t - f.t < 1.1);
      if (!s.off && !s.ch && s.t - s.idleAt > (o.firstTime() ? 1.2 : 9)) { if (!s.hint) s.hint = { path: F.hint(), t: s.t }; } else s.hint = null;
    };
    s.drawField = (ctx, A) => {
      const g = geo(A), R = g.cs * 0.335, ch = s.ch, pulse = 0.5 + 0.5 * Math.sin(s.t * 9);
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; PG.rrect(g.x - 6, g.y - 6, g.cs * COLS + 12, g.cs * ROWS + 12, 20); ctx.fill();
      if (ch && ch.loop) { ctx.strokeStyle = rgba(COL[ch.c], 0.55 + 0.45 * pulse); ctx.lineWidth = 5; ctx.stroke(); }
      ctx.save(); PG.rrect(g.x - 6, g.y - 6, g.cs * COLS + 12, g.cs * ROWS + 12, 20); ctx.clip();
      for (let i = 0; i < N; i++) if (F.g[i] === null) { const [x, y] = centre(i, g); PG.drawSprite(ctx, 'img/walk/bush.webp', x, y + g.cs * 0.46, g.cs * 0.92, { ay: 1 }); }
      const thread = (cells, c, w, a, tip) => {
        ctx.strokeStyle = rgba(COL[c], a); ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
        cells.forEach((i, k) => { const [x, y] = centre(i, g); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        if (tip) ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      };
      if (ch) thread(ch.cells, ch.c, g.cs * 0.17, 0.9, ch.loop ? null : [ch.x, ch.y]);
      const picked = new Set(ch ? ch.cells : []);
      for (let i = 0; i < N; i++) {
        const q = F.g[i]; if (!q || q.mira) continue;
        const [x] = centre(i, g), y = g.y + (q.y + 0.5) * g.cs;
        const land = q.land ? clamp((s.t - q.land) / 0.18, 0, 1) : 1, sq = 1 - Math.sin(land * Math.PI) * 0.1, k = q.grow == null ? 1 : PG.easeOutBack(clamp(q.grow, 0, 1));
        if (q.bone) { ctx.save(); ctx.translate(x, y); ctx.scale(2 - sq, sq); PG.drawSprite(ctx, 'img/treats/bone.webp', 0, 0, g.cs * 0.7, { rot: -0.35 + Math.sin(s.t * 2 + i) * 0.06 }); ctx.restore(); continue; }
        const on = picked.has(i) || ch && ch.loop && q.c === ch.c;
        if (on) { ctx.fillStyle = rgba(COL[q.c], 0.22); PG.circle(x, y, R * (1.28 + 0.1 * pulse)); ctx.fill(); }
        ctx.save(); ctx.translate(x, y + (1 - sq) * R); ctx.scale(k * (2 - sq), k * sq); PG.dot(0, 0, R * (on ? 1.08 : 1), COL[q.c]); ctx.restore();
      }
      for (const m of F.miras) { // asleep over two cells; a push makes her ears jump and takes one z away
        const [x, y] = centre(m.cells[0], g), p = clamp((s.t - (m.at == null ? -9 : m.at)) / 0.45, 0, 1), br = Math.sin(s.t * 1.8 + m.cells[0]) * 0.015, j = Math.sin(p * Math.PI * 3) * (1 - p) * 0.08;
        ctx.save(); ctx.translate(x + g.cs / 2, y + g.cs * 0.45); ctx.scale(1 - br - j, 1 + br + j); PG.drawSprite(ctx, 'img/mira/nap.webp', 0, 0, g.cs * 1.04, { ay: 1 }); ctx.restore();
        for (let z = 0; z < m.left; z++) { const f = (s.t * 0.5 + z * 0.33) % 1; txt('z', x + g.cs * (1.02 + z * 0.17), y - g.cs * (0.22 + z * 0.12 + f * 0.05), g.cs * (0.2 + z * 0.05), PG.PAL[3], { font: FD }); }
      }
      if (s.paw) { const p = (s.t - s.paw.t) / 0.9, [x, y] = centre(s.paw.i, g), k = Math.sin(clamp(p, 0, 1) * Math.PI), left = col(s.paw.i) > 2; PG.drawSprite(ctx, 'img/mira/play.webp', x + (left ? -1 : 1) * g.cs * 0.62, y + g.cs * (1.5 - k * 0.75), g.cs * 1.7, { ay: 1, flip: left, alpha: Math.min(1, k * 2) }); }
      if (s.hint && s.hint.path.length > 1) { // somebody's finger shows a line
        const P = s.hint.path, d = (s.t - s.hint.t) % (P.length * 0.34 + 0.9), k = Math.min(P.length - 1, d / 0.34), a = Math.floor(k), b = Math.min(P.length - 1, a + 1), [x1, y1] = centre(P[a], g), [x2, y2] = centre(P[b], g), x = x1 + (x2 - x1) * (k - a), y = y1 + (y2 - y1) * (k - a);
        thread(P.slice(0, a + 1), F.g[P[0]].c, g.cs * 0.13, 0.5, [x, y]);
        ctx.fillStyle = 'rgba(39,48,63,0.16)'; PG.circle(x, y, g.cs * 0.36); ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.restore();
      for (const p of s.pops) { const k = clamp((s.t - p.t) / 0.28, 0, 1); ctx.strokeStyle = rgba(COL[p.c], 1 - k); ctx.lineWidth = 4 * (1 - k) + 1; PG.circle(A.x + p.x * A.w, A.y + p.y * A.h, R * (0.8 + k * 0.8)); ctx.stroke(); if (k < 0.6) { ctx.globalAlpha = 1 - k; PG.dot(A.x + p.x * A.w, A.y + p.y * A.h, R * (1 - k * 1.5), COL[p.c]); ctx.globalAlpha = 1; } }
      for (const f of s.fly) {
        const k = clamp((s.t - f.t) / (f.k === 'mira' ? 1.05 : 0.6), 0, 1), x = A.x + f.x * A.w, y = A.y + f.y * A.h;
        if (f.k === 'mira') PG.drawSprite(ctx, 'img/mira/leap.webp', x + k * A.w * 0.9, y - Math.sin(k * Math.PI) * g.cs * 1.3 + k * g.cs * 0.6, g.cs * 1.35, { flip: true });
        else { const tx = A.x + 42, ty = A.y + g.strip * 0.6, e = PG.easeInOut(k); PG.drawSprite(ctx, 'img/treats/bone.webp', x + (tx - x) * e, y + (ty - y) * e, g.cs * (0.7 - 0.3 * e), { rot: k * 6 }); }
      }
      if (s.msg && s.t - s.msg.t < 1.8) {
        const a = clamp((1.8 - (s.t - s.msg.t)) * 3, 0, 1), y = g.y - 4; // over the edge of the field, so it covers no balls to speak of
        ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,255,255,0.95)'; PG.rrect(A.x + A.w / 2 - 125, y - 15, 250, 30, 15); ctx.fill(); txt(s.msg.text, A.x + A.w / 2, y + 1, 15, s.msg.color, { font: FB, weight: 900, max: 230 }); ctx.globalAlpha = 1;
      }
    };
    s.drawAva = (ctx, A) => { const g = geo(A), d = s.t - s.avaAt, hop = d >= 0 && d < 0.9; PG.ava.draw(ctx, A.x + 42, A.y + g.strip - 2, g.strip * 0.52, { pose: hop ? 'hop' : 'idle', t: hop ? d : s.t, shadow: false }); };
    return s;
  }
  // what the round host calls, the same for both games
  const hands = s => ({
    start() { s.skip = true; s.idleAt = s.t; },
    tap(x, y) { if (s.skip) { s.skip = false; return; } s.down(x, y); },
    move(x, y) { s.drag(x, y); },
    up(x, y, cancel) { if (s.ch) { s.drag(x, y); s.up(cancel); } },
    idle(dt) { s.ch = null; s.step(dt); s.idleAt = s.t; }
  });
  const number = (ctx, big, small, x, g, A, color, bump) => { txt(String(big), x, A.y + g.strip * 0.4, g.strip * 0.4 * (1 + bump * 0.18), color, { font: FD, max: 130 }); txt(small, x, A.y + g.strip * 0.8, 11.5, PG.SOFT, { font: FB, weight: 900, max: 120 }); };

  /* ================= «Кульки»: as long as she likes ================= */
  const saved = () => { const d = PG.store.get(KEY, null); return d && typeof d === 'object' ? d : {}; };
  const num = v => Math.max(0, Math.floor(Number(v)) || 0);
  PG.arcade.register({
    id: 'dots',
    title: 'Кульки',
    family: 'Спокійна',
    accent: PG.PAL[3],
    rush: false, path: false,
    oneFinger: true, // the host lets no second finger into a line
    endless: true, // no goal and no end: the host shows neither
    again: 'Нове поле',
    restart() { const d = saved(); delete d.g; PG.store.set(KEY, d); },
    note() { const n = num(saved().total); return n ? `Зібрано ${n}` : 'Грай без кінця'; },
    howto: ['Веди пальцем по кульках одного кольору', 'Замкни квадрат, і зникне весь колір'],
    brief: () => 'Скільки хочеш, програти не можна',
    goal: () => ({ count: Infinity, unit: 'кульок' }),
    icon(ctx, x, y, r) { const d = r * 0.5, q = [[-d, -d], [d, -d], [d, d], [-d, d]]; ctx.strokeStyle = COL[3]; ctx.lineWidth = r * 0.2; ctx.lineJoin = 'round'; ctx.beginPath(); q.forEach(([a, b], i) => i ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b)); ctx.closePath(); ctx.stroke(); q.forEach(([a, b]) => PG.dot(x + a, y + b, r * 0.36, COL[3])); },
    create() {
      const d = saved(), F = field({ colors: 4 });
      if (typeof d.g === 'string' && /^[0-3]{42}$/.test(d.g)) { for (let i = 0; i < N; i++) F.g[i].c = +d.g[i]; if (!F.pairs()) F.mix(); }
      const st = { total: num(d.total), line: num(d.line), loops: num(d.loops) };
      const save = () => PG.store.set(KEY, { v: 1, g: F.g.map(q => q.c).join(''), ...st });
      const inst = { progress: 0, over: null, stats: { moves: 0, loops: 0 }, ready: st.total > 0 }; // ready: she knows the game, straight to the field
      const s = table(F, {
        firstTime: () => !st.total,
        moved(m) {
          const was = st.total; st.total += m.count; inst.progress += m.count; inst.stats.moves++; s.bump = s.t;
          if (m.loop) { st.loops++; inst.stats.loops++; }
          if (m.n > st.line) { if (st.line >= 5) { s.say(`Найдовша лінія: ${m.n}!`, COL[m.c]); PG.sfx.candy(); } st.line = m.n; }
          if (Math.floor(st.total / 100) > Math.floor(was / 100)) { // every hundred Ava is glad and finds a bone
            PG.wallet.add(1); s.avaAt = s.t; PG.sfx.win(); PG.buzz(PG.HAP.success); s.say(`Уже ${Math.floor(st.total / 100) * 100}! Ава дарує 🦴`, '#8A5A00');
            PG.log('dots', { total: st.total, line: st.line, loops: st.loops, moves: inst.stats.moves });
          }
          save();
        }
      });
      inst._s = s; inst._st = st;
      return Object.assign(inst, hands(s), {
        hud: 'Без кінця й програшу',
        update(dt) { s.step(dt); },
        draw(ctx, A) {
          const g = s.geo(A), b = clamp(1 - (s.t - s.bump) / 0.25, 0, 1);
          ctx.fillStyle = '#F1EFFD'; ctx.fillRect(A.x, A.y, A.w, A.h);
          s.drawAva(ctx, A);
          number(ctx, st.total, plural(st.total, 'кулька', 'кульки', 'кульок'), A.x + A.w / 2, g, A, PG.INK, b);
          number(ctx, st.line, 'найдовша', A.x + A.w - 50, g, A, PG.PAL[3], 0);
          s.drawField(ctx, A);
        }
      });
    }
  });

  /* ================= «Кульки Ави»: levels ================= */
  // need: balls by colour; beds, miras, bones: cells (r * 6 + c); wake: pushes until Mira wakes; paw: she repaints a ball every so many moves
  const at = (r, c) => r * COLS + c;
  const corners = [at(0, 0), at(0, 5), at(6, 0), at(6, 5)], middle = [at(3, 2), at(3, 3)], sides = [at(2, 0), at(3, 0), at(2, 5), at(3, 5)];
  const LEVELS = [
    { moves: 14, colors: 3, need: [14, 0, 14], twist: 'Розминка: веди по одному кольору' },
    { moves: 18, colors: 4, need: [14, 14, 14], twist: 'Замкни квадрат: зникне весь колір' },
    { moves: 18, colors: 4, need: [0, 14, 0, 14], miras: [at(3, 2)], wake: 2, twist: 'Нове: збирай поруч, розбуди Міру' },
    { moves: 20, colors: 4, need: [14, 0, 14], bones: [at(1, 1), at(1, 4)], twist: 'Нове: опусти кісточку донизу' },
    { moves: 20, colors: 4, need: [14, 14, 0, 14], beds: corners.concat(middle), twist: 'Нове: на полі ростуть кущі' },
    { moves: 20, colors: 4, need: [0, 16, 16], miras: [at(1, 1), at(4, 3)], wake: 3, twist: 'Міра спить у двох місцях' },
    { moves: 24, colors: 5, need: [12, 0, 12, 0, 12], twist: 'Нове: п’ятий колір' },
    { moves: 22, colors: 4, need: [16, 16, 16], paw: 3, twist: 'Нове: Міра перефарбовує кульки' },
    { moves: 24, colors: 4, need: [0, 14, 0, 14], bones: [at(1, 1), at(2, 3), at(1, 4)], beds: sides, twist: 'Три кісточки між кущами' },
    { moves: 24, colors: 4, need: [0, 0, 16, 16], bones: [at(1, 1), at(1, 4)], miras: [at(2, 2)], wake: 3, twist: 'Кісточки падають повз Міру' }
  ];
  // after the tenth the levels from the third on come round again, each time with more to gather
  function spec(lv) {
    if (lv <= LEVELS.length) return LEVELS[lv - 1];
    const k = lv - LEVELS.length - 1, L = LEVELS[2 + k % 8], more = Math.min(1 + 0.12 * (Math.floor(k / 8) + 1), 1.6), turn = 1 + Math.floor(k / 8);
    const need = L.need.map((_, i, a) => Math.round((a[(i + a.length - turn % a.length) % a.length] || 0) * more));
    const paw = L.paw || (k % 3 === 2 ? 4 : 0);
    const twist = paw ? 'Міра перефарбовує кульки' : L.miras && L.bones ? 'Міра, кісточки й більше кульок' : L.miras ? 'Міра спить, а кульок більше' : L.bones ? 'Кісточки донизу, кульок більше' : L.beds ? 'Кущі на полі, кульок більше' : 'Тепер кульок більше';
    return { ...L, need, moves: Math.round(L.moves * (1 + (more - 1) * 0.7)), paw, twist };
  }
  const goalSum = L => L.need.reduce((a, b) => a + b, 0) + (L.bones || []).length + (L.miras || []).length;
  PG.arcade.register({
    id: 'avadots',
    title: 'Кульки Ави',
    family: 'Ава',
    accent: PG.PAL[2],
    oneFinger: true,
    rush: false, path: false,
    howto: ['Збери кульки, поки є ходи', 'Кожна лінія або квадрат забирає один хід'],
    boosts: [{ id: 'moves', icon: '🐾', name: '+5 ходів', price: 3 }],
    brief: lv => `Рівень ${lv} · ${spec(lv).moves} ${plural(spec(lv).moves, 'хід', 'ходи', 'ходів')}`,
    goal: lv => ({ count: goalSum(spec(lv)), unit: 'зібрано' }),
    twist: lv => spec(lv).twist,
    thumb: 'img/mira/dots.webp',
    create(level) {
      const L = spec(level), F = field(L), got = L.need.map(() => 0);
      const g0 = { bones: (L.bones || []).length, miras: (L.miras || []).length }, have = { bones: 0, miras: 0 };
      const inst = { progress: 0, over: null, stars: 0, stats: { level, moves: 0, loops: 0, left: L.moves } };
      let left = L.moves, endAt = 0;
      const count = () => { inst.progress = got.reduce((a, n, c) => a + Math.min(n, L.need[c]), 0) + have.bones + have.miras; inst.stats.left = left; inst.stars = left >= L.moves * 0.3 ? 3 : left >= L.moves * 0.12 ? 2 : 1; inst.hud = `Ава · ${left} ${plural(left, 'хід', 'ходи', 'ходів')}`; };
      const s = table(F, {
        firstTime: () => level === 1 && !inst.stats.moves,
        moved(m) {
          left--; inst.stats.moves++; s.bump = s.t; if (m.loop) inst.stats.loops++;
          if (L.need[m.c]) { const was = got[m.c]; got[m.c] += m.count; if (was < L.need[m.c] && got[m.c] >= L.need[m.c]) { PG.sfx.candy(); s.avaAt = s.t; } }
          have.miras += m.woke; if (m.woke) s.say('Міра прокинулась!', PG.PAL[3]);
          PG.reward({ score: m.count * (m.loop ? 15 : 10), x: m.x, y: m.y });
          count();
          if (L.paw && inst.stats.moves % L.paw === 0 && inst.progress < goalSum(L)) s.pawDue = true;
          if (left > 0 && left <= 3 && inst.progress < goalSum(L)) s.say(left === 1 ? 'Останній хід!' : `Ще ${left} ходи`, '#E5484D');
        }
      });
      // a bone that has reached the bottom goes to Ava; the finger is never disturbed
      s.gather = () => {
        const down = F.bones().filter(i => F.boneDown(i) && F.g[i].y >= row(i)); if (!down.length || s.ch) return false;
        const A = PG.arena, g = s.geo(A);
        for (const i of down) { const [x, y] = s.centre(i, g); s.fly.push({ k: 'bone', x: (x - A.x) / A.w, y: (y - A.y) / A.h, t: s.t }); F.g[i] = undefined; have.bones++; }
        F.collapse(-1); s.avaAt = s.t + 0.5; PG.sfx.coin(); PG.buzz(PG.HAP.double); count(); return true;
      };
      const waiting = () => F.bones().some(i => F.boneDown(i));
      count(); inst._s = s; inst._L = L;
      return Object.assign(inst, hands(s), {
        boost(id) { if (id === 'moves') { left += 5; count(); } },
        win() { s.off = true; s.ch = null; s.avaAt = s.t; },
        update(dt) {
          s.step(dt); if (inst.over) return;
          s.gather();
          if (s.pawDue && s.still && !s.ch) { const b = []; for (let i = 0; i < N; i++) if (F.isBall(i)) b.push(i); s.pawDue = false; s.paw = { i: b[randi(b.length)], t: s.t }; PG.sfx.whoosh(); }
          if (s.paw) {
            if (s.ch && s.ch.cells.includes(s.paw.i)) s.paw.done = true; // it is hers already: Mira only waves
            if (!s.paw.done && s.t - s.paw.t > 0.42) { s.paw.done = true; const q = F.g[s.paw.i]; if (q && q.c != null) { q.c = (q.c + 1 + randi(L.colors - 1)) % L.colors; q.grow = 0.3; PG.tone(500, 0.08, 'sine', 0.07, 0, 1.5); if (!F.pairs()) F.mix(); } }
            if (s.t - s.paw.t > 0.9) s.paw = null;
          }
          if (left <= 0 && inst.progress < goalSum(L)) { s.off = true; s.ch = null; if (!s.still || waiting()) endAt = 0; else if (!endAt) endAt = s.t + 0.45; else if (s.t > endAt) { inst.over = { won: false, cause: 'moves' }; PG.sfx.over(); } }
        },
        draw(ctx, A) {
          const g = s.geo(A), bg = PG.sprite('img/walk/bg_yard.webp');
          if (bg) { const k = Math.max(A.w / bg.naturalWidth, A.h / bg.naturalHeight), w = bg.naturalWidth * k, h = bg.naturalHeight * k; ctx.drawImage(bg, A.x + (A.w - w) / 2, A.y + (A.h - h) / 2, w, h); } else { ctx.fillStyle = '#CDE9B8'; ctx.fillRect(A.x, A.y, A.w, A.h); }
          ctx.fillStyle = 'rgba(255,255,255,0.93)'; PG.rrect(A.x + 8, A.y + 6, A.w - 16, g.strip - 4, 18); ctx.fill();
          s.drawAva(ctx, A);
          const want = L.need.map((n, c) => n ? { c, n, h: got[c] } : null).filter(Boolean);
          if (g0.bones) want.push({ pic: 'img/treats/bone.webp', n: g0.bones, h: have.bones }); if (g0.miras) want.push({ pic: 'img/mira/nap.webp', n: g0.miras, h: have.miras });
          const x0 = A.x + 68, x1 = A.x + A.w - 78, w = Math.min(56, (x1 - x0) / want.length), sx = (x0 + x1 - w * want.length) / 2;
          want.forEach((q, i) => {
            const x = sx + (i + 0.5) * w, y = A.y + g.strip * 0.4, r = Math.min(13, w * 0.27), done = q.h >= q.n;
            if (q.pic) PG.drawSprite(ctx, q.pic, x, y, q.pic.includes('bone') ? r * 2.1 : r * 1.7); else PG.dot(x, y, r, COL[q.c]);
            txt(done ? '✓' : String(q.n - q.h), x, A.y + g.strip * 0.8, done ? 16 : 14, done ? PG.GOOD : PG.INK, { font: FD });
          });
          number(ctx, left, plural(left, 'хід', 'ходи', 'ходів'), A.x + A.w - 44, g, A, left <= 3 ? '#E5484D' : PG.INK, clamp(1 - (s.t - s.bump) / 0.25, 0, 1));
          s.drawField(ctx, A);
        }
      });
    }
  });
  PG.dots = { spec, field, N, COLS, ROWS, near }; // for the balance script and the checks
})();
