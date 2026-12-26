// Each power must do exactly what its card says, at level 1 and 2.
import {
  Core,
  HEAVIEST,
  POWERS,
  SKILL_LEVELS,
  canPrestige,
  dealRaise,
  levelInfo,
  maxOf,
  newSave,
  newSkills,
  prestige,
  raisesOwed,
  readSave,
  score,
  takeRaise,
  tonnes,
  topOf,
} from '../src/giant/core.js';
import { possible, RANKS, withPrestige } from '../src/shared/ranks.js';
import { fullSkills, play } from './giant-balance.mjs';
const ok = (n, v) => {
    console.log(v ? 'ok  ' : 'FAIL', n);
    if (!v) process.exitCode = 1;
  },
  near = (a, b, e = 0.02) => Math.abs(a - b) <= e * Math.abs(b);
const bare = () => {
    const c = new Core('city', { empty: true });
    c.drop = 0;
    return c;
  },
  thing = (x, z, s) => ({ ti: 0, i: 0, x, z, y: 0, s, rad: s * 0.55, tall: s, hp: s, st: 0, shake: 0, tilt: 0, k: 1 });
for (const n of [1, 2]) {
  let c = bare();
  c.pw.magnet = n;
  const H = c.H,
    i = thing(H * (n + 1) * 0.95, 0, H * 0.3),
    o = thing(H * (n + 1) * 1.1, 0, H * 0.3),
    b = thing(0, H * 0.9, H * 0.5);
  c.objs = [i, o, b];
  c.tick(0.016);
  ok('magnet ' + n, i.st === 2 && !o.st && !b.st);
  const top = (l) => {
    const c = bare();
    c.pw.meteor = l;
    c.jump(1);
    let m = 0,
      R = 0;
    for (let k = 0; k < 9000 && (c.p.air || !k); k++) {
      c.tick(0.001);
      m = Math.max(m, c.p.y);
    }
    R = c.ev.find((e) => e.t === 'slam').R;
    return [m, R];
  };
  const a0 = top(0),
    a1 = top(n);
  ok('meteor ' + n, near(a1[0], a0[0] * (n + 1)) && near(a1[1], a0[1] * (1 + 0.5 * n)));
  const reach = (l) => {
    let m = 0;
    for (let d = 0.1; d < 6; d += 0.02) {
      const c = bare();
      c.pw.arms = l;
      c.objs = [thing(0, -(d + 0.55 * 0.1), 0.1)];
      c.punch(0, -1);
      if (c.objs[0].st === 2) m = d;
    }
    return m;
  };
  ok('arms ' + n, near(reach(n), reach(0) * (n + 1), 0.05));
  const loss = (l) => {
    const c = bare();
    c.M = c.peak = 1e6;
    c.pw.skin = l;
    c.army = Core.prototype.army;
    c.shells = [{ x: 0, y: 5, z: 0, vx: 0, vy: 0, vz: 0, t: 1 }];
    c.army(0.001);
    return 1e6 - c.M;
  };
  ok('skin ' + n, near(loss(n), loss(0) / 2 ** n));
  c = new Core('desert', { empty: true });
  const d0 = c.dropNow;
  c.pw.lucky = n;
  ok('lucky ' + n, near(c.dropNow, d0 * 3 ** n));
}
const sweep = (dozer, runner, size) => {
  const c = bare();
  c.pw.dozer = dozer;
  c.pw.runner = runner;
  const o = thing(0, -c.H * 3, c.H * size);
  c.objs = [o];
  for (let k = 0; k < 90; k++) c.tick(0.016, 0, -1, true);
  return o.st === 2;
};
ok('bulldozer', !sweep(0, 0, 0.6) && sweep(1, 0, 0.68) && !sweep(1, 0, 0.8) && sweep(2, 0, 0.98) && !sweep(2, 0, 1.1));
const run = (l, sp) => {
  const c = bare();
  c.pw.runner = l;
  let t = 0;
  while (!c.tired && t < 20) {
    c.tick(0.01, 1, 0, sp);
    t += 0.01;
    if (!sp && t > 1) break;
  }
  return [t, c.p.x / t / c.speed];
};
ok('walking does not tire', run(0, false)[1] < 1.02);
for (const l of [0, 1, 2, 3])
  ok('sprint level ' + l, near(run(l, true)[0], 3 + 1.5 * l) && near(run(l, true)[1], 1.6 + 0.4 * l));
{
  const c = bare();
  while (!c.tired) c.tick(0.01, 1, 0, true);
  c.tick(0.01, 1, 0, true);
  const stop = !c.sprinting;
  for (let k = 0; k < 400; k++) c.tick(0.01);
  c.tick(0.01, 1, 0, true);
  ok('sprint runs out and comes back', stop && c.sprinting);
}
for (const n of [1, 2, 3]) {
  const a = bare(),
    b = bare();
  b.pw.fast = n;
  ok('fast fists ' + n, near(a.swing / b.swing, 1 + 0.4 * n));
  b.pw.feast = n;
  const x = thing(0, 0, 0.2),
    y = thing(0, 0, 0.2);
  a.kill(x);
  b.kill(y);
  ok('appetite ' + n, near(b.pay.reduce((s, q) => s + q.m, 0) / a.pay.reduce((s, q) => s + q.m, 0), 1 + 0.25 * n));
}
for (const n of [1, 2]) {
  const c = bare();
  c.pw.quake = n;
  let at = 0;
  for (let k = 1; k < 9 && !at; k++) {
    c.objs = [thing(0, -0.6, 0.1)];
    c.p.cool = 0;
    c.punch(0, -1);
    if (c.ev.some((e) => e.t === 'slam')) at = k;
  }
  ok('quake ' + n, at === (n === 1 ? 4 : 3));
}
for (const n of [0, 1, 2]) {
  const c = bare();
  c.pw.double = n;
  let j = 0;
  c.jump(1);
  const p0 = c.p.power;
  for (let k = 0; k < 5; k++) {
    c.tick(0.05);
    const v = c.ev.length;
    c.jump(0.75);
    j += c.ev.length > v;
  }
  ok('air jump ' + n, j === n && (n === 0 || c.p.power > p0));
}
for (const n of [0, 1, 2]) {
  let k = 0;
  for (let r = 0; r < 1000; r++) {
    const c = bare();
    c.pw.payback = n;
    const tk = { tank: 1, st: 0, s: 4, x: 90, z: 0, y: 0, rad: 2, tall: 2, keep: 1e3, cool: 99, rot: 0 };
    c.tanks = [tk];
    c.shells = [{ x: 0, y: 0.2, z: 0, vx: 0, vy: 0, vz: 0, t: 1, k: tk }];
    c.army(0.001);
    k += tk.st === 2;
  }
  ok('payback ' + n, Math.abs(k / 1000 - 0.5 * n) < 0.06);
}
for (const n of [0, 1, 3]) {
  const c = bare();
  c.pw.chain = n;
  let k = 0;
  for (let r = 0; r < 4000; r++) {
    c.kill(thing(0, 0, 0.2));
    k += c.booms.length;
    c.booms.length = c.pay.length = c.ev.length = 0;
  }
  ok('chain odds ' + n, Math.abs(k / 4000 - 0.15 * n) < 0.03);
}
{
  const c = bare(),
    o = thing(0.4, 0, 0.2),
    far = thing(5, 0, 0.2);
  c.p.x = -20;
  c.objs = [o, far];
  c.booms = [{ x: 0, z: 0, s: 0.25, t: 0.01 }];
  c.tick(0.02);
  ok('explosion hits only neighbours', o.st === 2 && !far.st);
}
{
  let bad = 0,
    fresh = 0;
  for (let r = 0; r < 1500; r++) {
    const skills = newSkills();
    let got = 0;
    for (let run = 0; run < 7; run++) {
      const c = new Core('city', { empty: true, skills });
      for (c.stage = 1; c.stage <= 6; c.stage++) {
        if (!c.owed) continue;
        const o = c.deal();
        if (!o.length || new Set(o).size !== o.length || o.some((id) => !c.open(POWERS.find((q) => q.id === id))))
          bad++;
        const opened = POWERS.filter((q) => q.req && c.open(q) && !c.pw[q.id]);
        if (opened.length && !o.some((id) => opened.some((q) => q.id === id))) fresh++;
        if (!c.take(o[r % o.length])) bad++;
        got++;
      }
    }
    if (got !== SKILL_LEVELS) bad++;
  }
  ok('offers legal until all ' + SKILL_LEVELS + ' levels are taken, new skills always offered', !bad && !fresh);
}
{
  const skills = newSkills(),
    a = new Core('desert', { skills });
  for (let k = 0; k < 300; k++) a.kill(a.objs[a.objs.length - 1 - k]);
  for (let k = 0; k < 100; k++) a.tick(0.02, 0.7, 0.7);
  if (a.owed) {
    const o = a.deal();
    a.take(o[0]);
  }
  const txt = JSON.stringify(a.snapshot()),
    b = Core.restore('desert', JSON.parse(txt), skills),
    same =
      a.objs.length === b.objs.length &&
      a.objs.every((o, i) => o.x === b.objs[i].x && o.s === b.objs[i].s && (o.st === 2) === (b.objs[i].st === 2));
  ok(
    'saved run comes back the same (' + (txt.length / 1024).toFixed(1) + ' KB)',
    same && near(a.M + a.pay.reduce((q, w) => q + w.m, 0), b.M, 1e-9) && a.owed === b.owed && a.p.x === b.p.x,
  );
  const c = new Core('city', { skills });
  ok('skills follow you to another map', c.pw === a.pw && c.M === 10);
}
for (const id of ['city', 'desert']) {
  let bad = 0,
    prev = null;
  for (let L = 1; L <= 10; L++) {
    const c = new Core(id, { level: L }),
      v = c.lv,
      food = c.objs.reduce((a, o) => a + 14 * (o.s >= 5 ? v.dense : 1) * o.s ** 3, 0);
    if (food < v.goal * 1.3 || c.stages.some((q) => !q[2] || q[0] >= v.goal)) bad++;
    if (prev && !(v.goal > prev.goal && v.tanks > prev.tanks && v.drop > prev.drop && v.tankAt < prev.tankAt)) bad++;
    prev = v;
    c.kill(c.objs[0]);
    const r = Core.restore(id, JSON.parse(JSON.stringify(c.snapshot())), c.pw);
    if (r.level !== L || r.goal !== c.goal || r.objs.some((o, i) => o.x !== c.objs[i].x || o.s !== c.objs[i].s)) bad++;
  }
  ok('ten levels, each harder, enough to smash, saved right: ' + id, !bad);
}
const c = new Core();
ok('no pick before 10x', c.owed === 0 && !c.take('magnet'));
c.stage = 1;
const of = c.deal();
ok('three different offers, stable', new Set(of).size === 3 && c.deal() === of);
const no = POWERS.find((q) => !of.includes(q.id)).id;
ok('cannot take one not offered', !c.take(no));
ok('take works once', c.take(of[0]) && !c.take(of[0]) && c.owed === 0);

// ---- endless levels ----
{
  let bad = 0;
  for (const id of ['city', 'desert'])
    for (const p of [0, 1, 7, 400])
      for (let L = 1, prev = null; L <= 1000; L++) {
        const v = levelInfo(id, L, p);
        if (Object.values(v).some((n) => !(Number.isFinite(n) && n >= 0))) bad++;
        if (v.tankAt <= v.start || v.goal >= HEAVIEST || /NaN|e\+|Infinity/.test(tonnes(v.goal))) bad++;
        if (prev && !(v.goal > prev.goal && v.tough >= prev.tough && v.tanks >= prev.tanks)) bad++;
        prev = v;
      }
  ok('levels 1 to 1000 have good numbers, also after prestige', !bad);
  ok('levels 1 to 10 are what they were', levelInfo('city', 10).goal === 4e9 && levelInfo('city', 10).tankAt === 100);
  ok('prestige makes every level harder', levelInfo('city', 1, 1).goal > levelInfo('city', 1).goal);
  ok(
    'big weights in words',
    tonnes(1e8) === '100,000 tonnes' &&
      tonnes(1.5e9) === '1.5 million tonnes' &&
      tonnes(5.4e10) === '54 million tonnes' &&
      tonnes(HEAVIEST) === '10 billion tonnes',
  );
  for (const id of ['city', 'desert'])
    for (const L of [11, 17, 30, 60]) {
      const c = new Core(id, { level: L }),
        food = c.objs.reduce((a, o) => a + 14 * (o.s >= 5 ? c.lv.dense : 1) * o.s ** 3, 0);
      // a player can get unlucky, so three tries
      let t = 0;
      for (let i = 0; i < 3 && !t; i++) {
        const r = play(id, { level: L, skills: fullSkills(), longest: 420 });
        if (r.c.done) t = r.c.t;
      }
      ok(`level ${L} of ${id} can be won, in ${Math.round(t)} s`, t > 0 && food > c.goal * 1.3);
    }
  const r = play('city', { level: 1, prestige: 1, skills: fullSkills() });
  ok(`level 1 after prestige can be won, in ${Math.round(r.c.t)} s`, r.c.done);
}
{
  const c = new Core('city', { level: 10, skills: fullSkills() });
  c.M = c.peak = Infinity;
  const w = Date.now();
  for (let k = 0; k < 200; k++) c.tick(0.03, 1, 0);
  ok('no hang at endless weight', c.M <= HEAVIEST && c.tanks.length < 400 && Date.now() - w < 5000);
  const d = JSON.parse(JSON.stringify(c.snapshot()));
  d.M = d.peak = null; // how Infinity was saved
  const r = Core.restore('city', d, c.pw);
  for (let k = 0; k < 50; k++) r.tick(0.03, 1, 0);
  ok('a saved endless weight opens again', r.M > 0 && r.M <= HEAVIEST && Number.isFinite(r.H));
}
// ---- prestige ----
{
  // a save from version 0.14, by hand: everything done on City, a run waiting in the Desert
  const run = new Core('desert', { level: 4, seed: 5, skills: newSkills() });
  for (let k = 0; k < 40; k++) run.kill(run.objs[k]);
  const snap = JSON.parse(JSON.stringify(run.snapshot()));
  delete snap.prestige;
  const old = JSON.parse(
    JSON.stringify({
      skills: { ...fullSkills(), chain: 1 },
      runs: { desert: snap },
      last: 'desert',
      top: { city: 10, desert: 4 },
      sel: { city: 10, desert: 2 },
      best: {
        city: Object.fromEntries([...Array(10)].map((_, i) => [i + 1, 50 + i])),
        desert: { 1: 60, 2: 61, 3: 62 },
      },
    }),
  );
  const p = readSave(old);
  ok(
    'a 0.14 save opens with everything',
    p.prestige === 0 &&
      JSON.stringify(p.skills) === JSON.stringify(old.skills) &&
      JSON.stringify(p.best) === JSON.stringify(old.best) &&
      p.runs.desert.level === 4 &&
      p.last === 'desert' &&
      p.sel.desert === 2 &&
      p.top.desert === 4,
  );
  ok('and level 11 is open after level 10', p.top.city === 11 && p.sel.city === 11);
  const back = Core.restore('desert', p.runs.desert, p.skills, p.over);
  ok(
    'and its run goes on in the same place',
    back.goal === run.goal &&
      back.objs.every((o, i) => o.x === run.objs[i].x && (o.st === 2) === (run.objs[i].st === 2)),
  );
  const s0 = score(p);
  ok('and its score is what it was', s0.main === 13 && s0.extra === 545 + 183 && possible('giant', s0.main, s0.extra));
  const older = readSave({ skills: { arms: 9 }, runs: {} }, { city: 77 });
  ok('older saves open too', older.top.city === 2 && older.best.city[1] === 77 && older.skills.arms === 3);
  ok('no save and a broken save are a new game', !readSave(null).prestige && readSave('x').top.city === 1);
  ok('no prestige before level 10', !canPrestige(newSave()) && !prestige(older) && older.prestige === 0);

  const skills = p.skills,
    before = JSON.stringify([p.skills, p.best]);
  ok('prestige after level 10', canPrestige(p) && prestige(p) && p.prestige === 1);
  ok('skills and records stay', p.skills === skills && JSON.stringify([p.skills, p.best]) === before);
  ok(
    'levels and runs start over',
    p.top.city === 1 && p.top.desert === 1 && p.sel.city === 1 && !Object.keys(p.runs).length && !canPrestige(p),
  );
  const s1 = score(p);
  ok('the leaderboard takes a fresh prestige', s1.main === withPrestige(1, 0) && possible('giant', s1.main, s1.extra));
  const cards = dealRaise(p).join();
  const again = readSave(JSON.parse(JSON.stringify(p)));
  ok(
    'three cards, the same after closing the page',
    cards.split(',').length === 3 && dealRaise(again).join() === cards,
  );
  const id = p.raise[0],
    q = POWERS.find((k) => k.id === id);
  ok('one max goes up by one', takeRaise(p, id) && maxOf(q, p.over) === q.max + 1 && raisesOwed(1, p.over) === 0);
  ok('and only one', !takeRaise(p, id) && dealRaise(p) === null);
  p.skills[id] = q.max;
  const c = new Core('city', { empty: true, skills: p.skills, over: p.over, prestige: 1 });
  c.stage = 1;
  ok('the raised skill is offered', c.deal().includes(id) && c.take(id) && p.skills[id] === q.max + 1);
  const kept = readSave(JSON.parse(JSON.stringify(p)));
  ok('and stays after a reload', kept.skills[id] === q.max + 1 && kept.prestige === 1 && kept.top.city === 1);
  p.now.city[1] = 40;
  const s2 = score(p);
  ok(
    'the leaderboard counts this prestige',
    RANKS.giant.show(s2.main, s2.extra) === 'Prestige 1, 1 level in 0:40' && possible('giant', s2.main, s2.extra),
  );
  const a = bare(),
    b = new Core('city', { empty: true, prestige: 2 });
  a.kill(thing(0, 0, 0.2));
  b.kill(thing(0, 0, 0.2));
  ok('10% more weight for each prestige', near(b.pay[0].m * b.pay.length, a.pay[0].m * a.pay.length * 1.2, 1e-6));
}
{
  // every raise there is, one prestige after another
  const p = newSave();
  let n = 0;
  for (; n < 500; n++) {
    p.now.city[10] = 60;
    prestige(p);
    if (!dealRaise(p)) break;
    if (!takeRaise(p, p.raise[n % p.raise.length])) break;
  }
  ok(
    `raises end after ${n}, and prestige goes on`,
    POWERS.every((q) => maxOf(q, p.over) === topOf(q)) && p.prestige === n + 1 && dealRaise(p) === null,
  );
  ok(
    'every raised skill has words',
    POWERS.every((q) => !/undefined|NaN|\.\d{4}|  /.test(q.d(topOf(q)))),
  );
}
