// Checks for Move the Mountain's rules: node tools/mountain-checks.mjs
import { Sim, SKILLS, UPS, SKILL_LEVELS, FINDS, DRIVE_ODDS } from '../src/sim.js';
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
  base = mk();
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
for (const [n, want] of [
  [1, 4],
  [2, 3],
  [3, 2],
]) {
  const m = mk({ fault: n });
  let h = 0;
  while (!m.chunks.length && h < 20) {
    m.hit(0, 20, 0, -1);
    h++;
  }
  ok('weak spots ' + n, h === want, h);
}
for (const n of [1, 2, 3]) {
  ok('huge chunks ' + n, near(mk({ big: n }).chunkT, base.chunkT * (1 + 0.5 * n)));
  ok('fast hands ' + n, near(base.every / mk({ fast: n }).every, 1 + 0.3 * n));
  const a = mk({ stick: n });
  ok(
    'more dynamite ' + n,
    a.maxSticks === 3 + n && a.s.sticks === 3 + n && near(base.stickTime / a.stickTime, 1 + 0.25 * n),
  );
  ok('good boss ' + n, near(mk({ boss: n }).workerLoad / base.workerLoad, 1 + 0.6 * n));
}
for (const n of [0, 1, 2]) {
  let g = 0;
  for (let i = 0; i < 12; i++) {
    const m = mk({ snow: n }),
      c = m.throwChunk([14, 0, 0, 0, 0, 0], 0, m.height(0, 12), 12, 0, 0, 4);
    let q = 14;
    for (let k = 0; k < 160 && m.chunks.length; k++) {
      m.roll(c, 0.03);
      q = Math.max(q, T(c.m));
    }
    g += q / 12;
  }
  ok('snowball ' + n, n ? g > 14 * (1 + 0.25 * n) : near(g, 14), g.toFixed(1) + ' t from 14');
}
for (const n of [0, 1, 2]) {
  const m = mk({ cluster: n });
  m.throwStick(0, 20, 0, 0, 0, 0);
  let b = 0;
  for (let k = 0; k < 200; k++) {
    m.tick(0.03);
    b += m.events.filter((e) => e.t === 'boom').length;
    m.events.length = 0;
  }
  ok('cluster ' + n, b === 1 + 2 * n, b + ' blasts');
}
for (const n of [0, 1, 3]) {
  let b = 0;
  const m = mk({ chain: n });
  for (let i = 0; i < 4000; i++) {
    const c = m.throwChunk([1, 0, 0, 0, 0, 0], 0, 1, 0, 0, 0, 0);
    b += c.fuse;
    m.chunks.length = 0;
  }
  ok('exploding chunk odds ' + n, Math.abs(b / 4000 - 0.2 * n) < 0.03, b / 4000);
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
    a = slid(0),
    b = slid(1),
    c = slid(2);
  ok('landslide grows', b > a * 1.5 && c > b * 1.3, [a, b, c].map((v) => v.toFixed(1)).join(' '));
}
for (const n of [0, 1, 2]) {
  const m = mk({ stomp: n }),
    r = m.stomp(0, 10);
  ok('earthquake boots ' + n, n ? r && near(T(m.chunks[0].m), 14 * n, 0.06) : !r && !m.chunks.length);
}
for (const n of [1, 2])
  ok(
    'treasure nose ' + n,
    near(mk({ nose: n }).sense, 1.6 + 2 * n) && near(mk({ nose: n }).worth(0.01) / base.worth(0.01), 1 + 0.5 * n),
  );
{
  let g = 0;
  for (let i = 0; i < 1500; i++) {
    if (i % 150 === 0) var m = mk({ gold: 3 });
    const c = m.shear(Math.random() * 20 - 10, Math.random() * 20 - 10, 1, 0, 1);
    g += c.gold;
    m.chunks.length = m.events.length = 0;
  }
  ok('gold fever odds', Math.abs(g / 1500 - 0.24) < 0.04, g / 1500);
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
  let wrong = 0;
  const skills = {};
  let got = 0;
  const m = mk();
  for (let i = 0; i < SKILL_LEVELS; i++) {
    m.s.picks = 0;
    m.left = m.total * 0.9;
    const o = m.deal();
    if (!o.length || new Set(o).size !== o.length || o.some((id) => !m.open(SKILLS.find((q) => q.id === id)))) wrong++;
    if (m.take(o[i % o.length])) got++;
  }
  ok(
    'offers stay legal until all ' + SKILL_LEVELS + ' levels are taken',
    !wrong && got === SKILL_LEVELS && m.owed === 0,
  );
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
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
