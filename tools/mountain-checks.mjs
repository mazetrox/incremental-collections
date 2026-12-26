// Checks for Move the Mountain's rules: node tools/mountain-checks.mjs
import {
  Sim,
  SKILLS,
  UPS,
  TOOLS,
  FINDS,
  DRIVE_ODDS,
  ENDLESS,
  HITS,
  BLAST_FROM,
  BLAST_STEP,
  blastStep,
  STRIKES,
  nextStrike,
  PRESTIGE,
  ORE,
} from '../src/sim.js';
let bad = 0;
const ok = (n, v, x = '') => {
    if (!v) bad++;
    console.log(v ? 'ok  ' : 'FAIL', n, x);
  },
  near = (a, b, e = 0.02) => Math.abs(a - b) <= Math.abs(b) * e + 1e-9,
  T = (c) => c.reduce((a, b) => a + b, 0);
const mk = (k = {}, up = {}) => {
    const m = new Sim({ skills: k, up });
    m.finds = [];
    m.mk.forEach((q) => (q.w = 0));
    return m;
  },
  base = mk(),
  skill = (id) => SKILLS.find((q) => q.id === id),
  levels = (id) => Array.from({ length: Math.min(999, skill(id).max) }, (_, i) => i + 1),
  // the i:th number on the skill card
  says = (id, n, i = 0) =>
    +(
      (skill(id)
        .d(n)
        .match(/\d+(\.\d+)?/g) || [])[i] ?? 1
    ),
  every = (id, f) => {
    const no = levels(id).filter((n) => !f(n));
    ok(
      `${skill(id).name}: levels 1 to ${skill(id).max} do what the card says`,
      !no.length,
      no.length ? 'not ' + no : '',
    );
  },
  // the share of all throws of the dice that say yes
  odds = (f) => {
    const r = Math.random;
    let b = 0;
    for (let i = 0; i < 1000; i++) {
      Math.random = () => (i + 0.5) / 1000;
      b += f();
    }
    Math.random = r;
    return b / 1000;
  };
{
  const m = mk();
  let hits = 0,
    c = 0;
  while (!c && hits < 20) {
    m.hit(0, 20, 0, -1);
    hits++;
    c = m.chunks.length;
  }
  ok('a chunk breaks off after 5 hits', hits === 5, hits);
  ok('chunk weighs 14 t', near(T(m.chunks[0].m), 14, 0.05), T(m.chunks[0].m));
  const w = m.mass() + T(m.chunks[0].m);
  ok('no rock appears or vanishes', near(w, m.total - T(m.s.stock), 1e-4));
  const c0 = m.chunks[0],
    a = m.pay(c0.m, 1);
  const b = m.smash(c0);
  ok('smashing a chunk pays double', near(b, a * 2));
}
// What one level of a skill does, as a number
const breaks = (m, hits) => {
    let c = 0;
    for (let i = 0; i < hits; i++) {
      m.h.set(m.orig);
      m.hit(0, 20, 0, -1);
      c += m.chunks.length;
      m.chunks.length = m.events.length = 0;
    }
    return c / hits;
  },
  grows = (m) => {
    const c = m.throwChunk([14, 0, 0, 0, 0, 0], 0, m.height(0, 12), 12, 0, 0, 4);
    c.y = m.height(0, 12);
    m.roll(c, 0.03);
    return T(c.m) - 14;
  },
  blasts = (m) => {
    m.throwStick(0, 20, 0, 0, 0, 0);
    let b = 0;
    for (let k = 0; k < 200; k++) {
      m.tick(0.03);
      b += m.events.filter((e) => e.t === 'boom').length;
      m.events.length = 0;
    }
    return b;
  },
  fused = (m) =>
    odds(() => {
      m.chunks.length = 0;
      return m.throwChunk([1, 0, 0, 0, 0, 0], 0, 1, 0, 0, 0, 0).fuse;
    }),
  golden = (m) =>
    odds(() => {
      m.h.set(m.orig);
      m.chunks.length = m.events.length = 0;
      return m.shear(0, 0, 1, 0, 1).gold;
    }),
  slide = (m) => {
    m.explode(6, 14, 14);
    return m.slides[0];
  },
  stomped = (m) => (m.stomp(0, 10) ? T(m.chunks[0].m) : 0);
every('fault', (n) => {
  const hits = 1 / breaks(mk({ fault: n }), 600);
  return near(hits, HITS[n], 0.01) && near(5 / hits, says('fault', n), 0.03);
});
const one = mk(); // the skills with very many levels share one game, a new one for each is slow
every('big', (n) => {
  one.s.skills.big = n;
  return near(one.chunkT / base.chunkT, 1 + says('big', n) / 100);
});
every('snow', (n) => near(grows(mk({ snow: n })) / grows(mk({ snow: 1 })), says('snow', n)));
every('fast', (n) => near(base.every / mk({ fast: n }).every, 1 + says('fast', n) / 100));
every('stick', (n) => {
  const a = mk({ stick: n });
  return (
    a.maxSticks === says('stick', n) &&
    a.s.sticks === a.maxSticks &&
    near(base.stickTime / a.stickTime, 1 + says('stick', n, 1) / 100)
  );
});
every('cluster', (n) => blasts(mk({ cluster: n })) === says('cluster', n));
every('chain', (n) => near(fused(mk({ chain: n })), says('chain', n) / 100));
every('slide', (n) => near(slide(mk({ slide: n })).a, says('slide', n)));
every('stomp', (n) => near(stomped(mk({ stomp: n })), 14 * says('stomp', n), 0.06));
every('nose', (n) => {
  const a = mk({ nose: n });
  return near(a.sense, 1.6 + says('nose', n)) && near(a.worth(0.01) / base.worth(0.01), 1 + says('nose', n, 1) / 100);
});
every('gold', (n) => near(golden(mk({ gold: n })), says('gold', n) / 100));
every('boss', (n) => {
  one.s.skills.boss = n;
  const want = 1 + says('boss', n) / 100;
  return near(one.workerLoad / base.workerLoad, want) && near(one.excRate / base.excRate, want);
});
ok('no boots, no chunk', !stomped(mk()) && !grows(mk()) && !golden(mk()) && !fused(mk()));
{
  // What each level gave in version 0.10. Nobody's skills may get weaker.
  const R = base.size(14) * 2.6 + 1.5,
    was = {
      fault: [(m) => Math.round(1 / breaks(m, 60)), 4, 3, 2],
      big: [(m) => m.chunkT, 21, 28, 35],
      snow: [grows, 0.924, 1.848],
      fast: [(m) => 0.42 / m.every, 1.3, 1.6, 1.9],
      stick: [(m) => m.maxSticks + 7 / m.stickTime, 4 + 1.25, 5 + 1.5, 6 + 1.75],
      cluster: [blasts, 3, 5],
      chain: [fused, 0.2, 0.4, 0.6],
      slide: [(m) => slide(m).r * 10 + slide(m).a, R * 15 + 2, R * 20 + 3],
      stomp: [(m) => m.chunkT * (stomped(m) > 20 ? 2 : 1), 14, 28],
      nose: [(m) => m.sense + m.worth(0.01) / base.worth(0.01), 3.6 + 1.5, 5.6 + 2],
      gold: [golden, 0.08, 0.16, 0.24],
      boss: [(m) => m.workerLoad + m.excRate, 8 + 14.4, 11 + 19.8, 14 + 25.2],
    };
  for (const q of SKILLS) {
    const [f, ...old] = was[q.id] || [];
    if (!f) continue; // a newer skill
    const now = old.map((_, i) => f(mk({ [q.id]: i + 1 })));
    ok(
      q.name + ' gives what it gave before',
      q.max >= old.length && old.every((v, i) => near(now[i], v, 1e-3)),
      now.map((v) => +v.toFixed(3)).join(' '),
    );
  }
}
{
  const no = SKILLS.flatMap((q) =>
    levels(q.id)
      .filter((n) => !q.d(n)?.trim() || /undefined|NaN|null|Infinity/.test(q.d(n)))
      .map((n) => q.id + n),
  );
  ok('every level of every skill has a text', !no.length, no.join(' '));
}
{
  const roll = (n) => {
      const m = mk({ snow: n }),
        c = m.throwChunk([14, 0, 0, 0, 0, 0], 0, m.height(0, 12), 12, 0, 0, 4);
      let q = 14;
      for (let k = 0; k < 160 && m.chunks.length; k++) {
        m.roll(c, 0.03);
        q = Math.max(q, T(c.m));
      }
      return q;
    },
    g = [0, ...levels('snow')].map(roll);
  ok(
    'a snowball grows more on every level',
    near(g[0], 14) && g.every((v, i) => !i || v > g[i - 1] * 1.1),
    g.map((v) => v.toFixed(0) + ' t').join(' '),
  );
}
{
  const m = mk({ chain: 3 }),
    c = m.throwChunk([14, 0, 0, 0, 0, 0], 0, 30, 0, 0, 0, 0);
  c.fuse = true;
  let b = 0;
  for (let k = 0; k < 90; k++) {
    m.tick(0.03);
    b += m.events.filter((e) => e.t === 'boom').length;
    m.events.length = 0;
  }
  ok('it explodes when it lands', b >= 1);
}
{
  const slid = (n) => {
      let q = 0;
      for (let i = 0; i < 6; i++) {
        const m = mk({ slide: n });
        m.explode(6, 14);
        const l = m.left;
        for (let k = 0; k < 60; k++)
          for (const o of [...m.slides]) {
            if ((o.t -= 0.03) <= 0) m.slides.splice(m.slides.indexOf(o), 1);
            else m.slip(o, 0.03);
          }
        q += l - m.left;
      }
      return q;
    },
    a = [0, ...levels('slide')].map(slid);
  ok(
    'landslides grow on every level',
    a.every((v, i) => !i || v > a[i - 1] * 1.15),
    a.map((v) => v.toFixed(0)).join(' '),
  );
}
{
  // the same dynamite on every hill
  const b = Array.from({ length: 30 }, (_, i) => new Sim({ hill: i + 1, up: { dyn: 4 } }).blast);
  ok(
    'blasts never get smaller, and grow after hill ' + BLAST_FROM,
    BLAST_STEP > 1 && b.every((v, i) => near(v, i ? b[i - 1] * blastStep(i + 1) : 55 * 1.3 ** 4, 1e-9)),
    b
      .slice(0, 8)
      .map((v) => v.toFixed(0) + ' t')
      .join(' '),
  );
}
// ---------- the ore market ----------
{
  const m = mk();
  m.mk.forEach((q) => Object.assign(q, { w: 0, boom: 1, boomT: 0 }));
  const v = m.pay([1, 1, 1, 1, 1, 1], 2);
  ok('gravel and stone are paid at once', near(v, (10 + 18) * 2) && near(m.s.money, v));
  ok('ore waits, and a smashed chunk gives double', m.s.ore.join() === '0,0,2,2,2,2');
  let q = m.quote();
  ok('it is worth its price', near(q.value, 2 * (35 + 70 + 130 + 500)) && q.rows.length === 4 && q.sell);
  m.mk[5].w = -0.2;
  m.mk[4].w = 0.2;
  q = m.quote();
  ok(
    '100% and more is good, less is not',
    !q.rows[3].good && q.rows[2].good && q.rows[0].pct === 100 && q.rows[0].good,
  );
  const green = q.green,
    before = m.s.money;
  m.sell(q.rows.filter((r) => r.good).map((r) => r.i));
  ok('selling the green ones leaves the rest', near(m.s.money - before, green) && m.s.ore.join() === '0,0,0,0,0,2');
  ok('then there is nothing good to sell', !m.quote().sell && m.quote().value > 0);
  m.sell([0, 1, 9, -1]);
  ok('only ore can be sold', m.s.ore[5] === 2);
  ok('unsold ore comes to the next hill', m.next().s.ore[5] === 2);
  m.throwChunk([0, 0, 0, 3, 0, 0], 0, 40, 0, 0, 0, 0);
  const r = Sim.load(m.save());
  ok('the save has the ore, also what is in the air', r.s.ore[5] === 2 && near(r.s.ore[3], 3));
  ok('selling everything empties it', m.sell() > 0 && m.quote().value === 0 && m.sell() === 0);
  const d = JSON.parse(m.save());
  delete d.s.ore;
  delete d.s.sales;
  d.s.stock = [9, 9, 9, 9, 9, 9];
  const old = Sim.load(JSON.stringify(d));
  ok('an old save has no ore: it was sold already', old.quote().value === 0 && old.s.ore.length === 6);
  let up = 0,
    n = 0;
  const w = mk();
  for (let i = 0; i < 24000; i++) {
    w.tick(0.05);
    w.events.length = 0;
    if (i % 100) continue;
    for (let k = ORE; k < 6; k++) {
      n++;
      up += w.mult(k) >= 1;
    }
  }
  ok('each price is green about half of the time', up / n > 0.35 && up / n < 0.7, ((up / n) * 100).toFixed(0) + '%');
}
// ---------- prestige ----------
{
  const m = new Sim({ hill: 15, skills: { big: 4, stick: 2 }, up: { tool: 2, dyn: 9 }, money: 5000, drives: 2 });
  ok('no prestige before hill 15 is gone', !m.canPrestige && !m.prestige());
  m.left = 0;
  m.s.cleared = true;
  ok('hill 15 is gone: now it is offered', m.canPrestige && !new Sim({ hill: 14 }).canPrestige);
  ok('and on every later hill too', new Sim({ hill: 40 }).canPrestige && m.next().canPrestige);
  const owed = m.owed,
    p = m.prestige();
  ok('it starts from hill 1 without money and upgrades', p.hill === 1 && !p.s.money && !T(Object.values(p.s.up)));
  ok(
    'skills, picks, strikes and hard drives stay',
    p.K('big') === 4 && p.K('stick') === 2 && p.owed === owed && p.s.drives === 2 && p.has('air') && p.has('nuke'),
  );
  const f = new Sim({ skills: m.s.skills }),
    i = 5;
  p.mk = f.mk;
  ok(
    'money and dynamite are stronger',
    near(p.price(i), f.price(i) * PRESTIGE.money) && near(p.blast, f.blast * PRESTIGE.blast),
  );
  ok('the strikes work on hill 1 now', p.call('air') && p.call('nuke'));
  const n = p.next();
  ok('the next hill remembers it', n.s.prestige === 1 && n.high === 15 && n.hill === 2);
  const r = Sim.load(n.save());
  ok(
    'and the save too',
    r.s.prestige === 1 && r.high === 15 && r.has('nuke') && near(r.price(i) / r.mult(i), n.price(i) / n.mult(i)),
  );
  const q = JSON.parse(new Sim({ hill: 20, skills: { big: 3 } }).save());
  delete q.s.prestige;
  delete q.s.high;
  const old = Sim.load(JSON.stringify(q));
  ok(
    'a save from before prestige can use it',
    old.s.prestige === 0 && old.canPrestige && old.prestige().K('big') === 3,
  );
}
// ---------- airstrike and atom bomb ----------
{
  const land = (m, id) => {
      const l = m.left;
      m.call(id);
      for (let i = 0; i < 140; i++) {
        m.fly(0.05);
        m.events.length = 0;
      }
      return (l - m.left) / m.total;
    },
    at = (hill) => {
      const m = new Sim({ hill });
      m.finds = [];
      return m;
    };
  ok('no airstrike before hill 5', !at(4).call('air') && at(5).call('air') && !at(5).call('nuke'));
  ok('no atom bomb before hill 10', !at(9).call('nuke') && at(10).call('nuke') && at(30).call('air'));
  ok('the signs know what comes next', nextStrike(1) === 'air' && nextStrike(5) === 'nuke' && !nextStrike(10));
  for (const [id, share, wait] of [
    ['air', 0.15, 45],
    ['nuke', 0.5, 180],
  ]) {
    const got = [10, 12, 25].map((hill) => land(at(hill), id));
    ok(
      STRIKES[id].name + ' takes ' + share * 100 + '% of the hill',
      got.every((q) => near(q, share, 0.03)),
      got.map((q) => (q * 100).toFixed(1)).join(' '),
    );
    const m = at(10);
    m.call(id);
    ok('and it cannot be called again at once', !m.call(id) && m.s.wait[id] === wait);
    m.s.up.worker = 0;
    for (let i = 0; i < (wait - 1) * 10; i++) m.fly(0.1);
    const soon = m.call(id);
    for (let i = 0; i < 12; i++) m.fly(0.1);
    ok('but again after ' + wait + ' seconds', !soon && m.call(id));
  }
  const m = at(10),
    before = m.mass();
  land(m, 'nuke');
  ok('the crater and the counter agree', near(m.mass(), m.left, 1e-3) && before > m.mass());
  let last = 0;
  for (let i = 0; i < 9; i++) {
    m.s.wait.air = 0;
    last = land(m, 'air');
  }
  ok('strikes work on the last crumbs too', m.left < m.total * 0.03 && last >= 0 && m.h.every((h) => h >= 0), m.left);
  const n = at(10);
  n.call('nuke');
  for (let i = 0; i < 60; i++) n.fly(0.1);
  ok('the timer comes along to the next hill', near(n.next().s.wait.nuke, 174, 0.01) && n.next().s.used.nuke === 1);
  ok('and is in the save', near(Sim.load(n.save()).s.wait.nuke, 174, 0.01));
  const f = at(10);
  f.call('nuke');
  f.fly(1);
  ok('a bomb still in the air is not lost when the page closes', Sim.load(f.save()).s.wait.nuke === 0);
  const old = JSON.parse(at(12).save());
  delete old.s.wait;
  delete old.s.used;
  const o = Sim.load(JSON.stringify(old));
  ok('a save from before strikes has both ready on hill 12', o.call('air') && o.call('nuke'));
}
for (const hill of [30, 60]) {
  const m = new Sim({
    hill,
    skills: Object.fromEntries(SKILLS.map((q) => [q.id, levels(q.id).length])),
    up: { tool: TOOLS.length - 1, tech: 40, dyn: 40, crew: 40, bucket: 40, crush: 40, worker: 5, exc: 2 },
  });
  m.dig(0, 0, 1e6, m.total * 0.2);
  m.throwStick(0, 20, 0, 0, 0, 0);
  for (let i = 0; i < 100; i++) {
    m.hit(5, 5, 0, -1);
    m.tick(0.03);
  }
  const r = Sim.load(m.save());
  ok(
    'the numbers hold on hill ' + hill,
    [m.s.money, m.left, m.total, m.blast, m.crack.v, m.income, r.s.money, r.left].every(Number.isFinite) &&
      near(r.left, m.left) &&
      r.s.money >= m.s.money,
    m.total.toExponential(0) + ' t',
  );
}
{
  const m = mk();
  for (const id of Object.keys(FINDS)) {
    m.finds = [{ id, x: 0, z: 0, y: 99, got: false }];
    const s = { ...m.s, up: T(Object.values(m.s.up)) };
    m.queue.length = 0;
    m.check();
    const e = m.events.at(-1);
    ok(
      'find ' + id,
      e.t === 'find' &&
        m.finds[0].got &&
        {
          gold: () => m.s.money > s.money,
          bones: () => m.s.money > s.money * 2,
          crate: () => m.s.sticks === m.maxSticks + 3,
          cave: () => m.queue.length === 5,
          chest: () => T(Object.values(m.s.up)) === s.up + 1 && !!e.up,
          drive: () => m.s.drives === 1,
        }[id](),
    );
  }
}
{
  let d = 0,
    n = 0,
    deep = 0;
  for (let i = 0; i < 400; i++) {
    const m = i ? Object.create(Sim.prototype) : base;
    if (i) {
      m.h = base.h;
      m.s = base.s;
    }
    const f = Sim.prototype.hide.call(base);
    d += f.some((q) => q.id === 'drive');
    n += f.length;
    deep += f.every((q) => q.y > 0 && q.y < base.height(q.x, q.z));
  }
  ok('hard drive in 1 of 20 hills', Math.abs(d / 400 - DRIVE_ODDS) < 0.035, d / 400);
  ok('everything is buried', deep === 400, (n / 400).toFixed(1) + ' per hill');
}
{
  let wrong = 0,
    got = 0;
  const m = mk();
  while (got < 300) {
    m.s.picks = 0;
    m.left = m.total * 0.9;
    const o = m.owed ? m.deal() : [];
    if (new Set(o).size !== o.length || o.some((id) => !m.open(skill(id)))) wrong++;
    if (!m.take(o[got % o.length])) break;
    got++;
  }
  ok('offers stay legal', !wrong && T(Object.values(m.s.skills)) === got);
  ok('there is something to pick even after 300 picks', got === 300 && SKILLS.some((q) => m.open(q)), got + ' picks');
  ok('some skills never fill up', SKILLS.filter((q) => q.max === ENDLESS && !q.req).length > 0);
  const p = mk();
  p.left = p.total * 0.951;
  const a = p.owed;
  p.left = p.total * 0.949;
  ok('first pick at 5%', a === 0 && p.owed === 1);
}
{
  const m = new Sim({ hill: 2, up: { tech: 3, worker: 4, exc: 1 }, skills: { big: 2 }, money: 777 });
  for (let i = 0; i < 40; i++) m.hit(0, 18, 0, -1);
  m.throwStick(0, 20, 0, 0, 0, 0);
  for (let i = 0; i < 200; i++) m.tick(0.05);
  const t = m.save(),
    r = Sim.load(t);
  ok(
    'save and load',
    r.hill === 2 &&
      near(r.left, m.left, 1e-3) &&
      near(r.total, m.total, 1e-6) &&
      r.s.money >= m.s.money &&
      r.K('big') === 2 &&
      r.L('tech') === 3 &&
      r.workers.length === 4 &&
      r.finds.length === m.finds.length,
    ((t.length / 1024) | 0) + ' KB',
  );
  const n = m.next();
  ok(
    'next hill keeps money, upgrades and skills',
    n.hill === 3 &&
      n.s.money === m.s.money &&
      n.K('big') === 2 &&
      n.L('tech') === 3 &&
      n.total > m.total * 4 &&
      n.s.picks === 0,
  );
}
{
  // A save from version 0.10, written here by hand: every skill full, so picks stayed at 0. Keep this form as it is.
  const hill = new Sim({ hill: 5 }),
    q = new Uint16Array(hill.h.length);
  hill.orig.forEach((v, i) => (q[i] = Math.round(v * 0.45 * 2000)));
  const full = {
      ...{ fault: 3, big: 3, snow: 2, fast: 3, stick: 3, cluster: 2 },
      ...{ chain: 3, slide: 2, stomp: 2, nose: 2, gold: 3, boss: 3 },
    },
    old = (skills = full) => ({
      v: 2,
      hill: 5,
      s: {
        money: 123456.5,
        earned: 7e6,
        time: 900,
        up: { tool: 2, tech: 9, dyn: 7, worker: 12, crew: 3, exc: 2, bucket: 1, crush: 4 },
        skills,
        stock: [5, 4, 3, 2, 1, 0.5],
        cleared: false,
        picks: 0,
        offer: null,
        sticks: 5,
        charge: 0.25,
        found: { gold: 2, crate: 1 },
        drives: 1,
        best: 0,
      },
      finds: [
        { id: 'gold', x: 3, z: 4, y: 9, got: true },
        { id: 'chest', x: 1, z: 2, y: 0.5, got: false },
      ],
      h: Buffer.from(q.buffer).toString('base64'),
    }),
    open = (d) => Sim.load(JSON.stringify(d)),
    same = (a, b) => Object.keys(b).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k])),
    d = old(),
    m = open(d),
    r = Sim.load(m.save());
  for (const [n, a] of [
    ['an old save keeps everything', m],
    ['and also when saved again', r],
  ])
    ok(
      n,
      a.hill === 5 &&
        same(a.s, { ...d.s, skills: a.s.skills, up: a.s.up }) &&
        same(a.s.skills, full) &&
        same(a.s.up, d.s.up) &&
        same(a.finds, d.finds) &&
        near(a.done, 0.55, 1e-3) &&
        a.workers.length === 12 &&
        a.excs.length === 2,
    );
  const owed = r.owed;
  let got = 0;
  while (r.owed > 0 && r.take(r.deal()[0])) got++;
  ok(
    'full skills can grow again',
    got === 6 && owed === 6 && T(Object.values(r.s.skills)) === 31 + got,
    got + ' picks',
  );
  r.tick(0.05);
  const x = r.next();
  ok(
    'and the next hill keeps them',
    x.hill === 6 && same(x.s.skills, r.s.skills) && same(x.s.up, r.s.up) && x.s.money === r.s.money && x.s.drives === 1,
  );
  const odd = open(old({ big: 2, laser: 3 }));
  odd.tick(0.05);
  ok(
    'a missing skill is 0 and an unknown one stays',
    odd.K('nose') === 0 && odd.K('big') === 2 && odd.next().K('laser') === 3 && Number.isFinite(odd.s.money),
  );
}
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
