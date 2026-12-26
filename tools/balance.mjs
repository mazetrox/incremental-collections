// Simulated player for Move the Mountain: node tools/balance.mjs [hills]. Digs, throws dynamite, smashes some chunks, buys the cheapest upgrade.
import { Sim, UPS, SKILLS, MARKET } from '../src/sim.js';
let m = new Sim();
const dt = 0.05,
  w0 = Date.now(),
  log = [];
for (let hill = 1; hill <= +(process.argv[2] || 5); hill++) {
  const P = { x: -4, z: 38, a: 0 };
  let to = null,
    cool = 0,
    shop = 0,
    chunks = 0,
    smashed = 0,
    marks = [],
    by = {};
  for (const k of ['hit', 'explode', 'slip', 'shear', 'roll']) {
    const f = m[k].bind(m);
    m[k] = (...a) => {
      const l = m.left,
        d = m.dep;
      m.dep = 1;
      const r = f(...a);
      m.dep = d;
      if (!d) by[k] = (by[k] || 0) + l - m.left;
      return r;
    };
  }
  if (hill === 1) console.log('total', m.total | 0);
  let next = 8,
    selling = 0,
    trip = 0,
    walked = 0,
    sales = 0,
    oreV = 0;
  while (!m.s.cleared && m.s.time < 2400 && Date.now() - w0 < 55000) {
    m.tick(dt);
    for (const e of m.events) if (e.t === 'crack') chunks++;
    m.events.length = 0;
    cool -= dt;
    const T = m.tool,
      idle = m.s.time % 45 < 4;
    while (m.owed > 0) {
      const o = m.deal();
      m.take(o[(Math.random() * o.length) | 0]);
      marks.push(Math.round(m.s.time));
    }
    // a strike as soon as it is ready, or a few seconds later
    if (!process.argv.includes('calm') && (next -= dt) < 0) {
      next = 6;
      m.call('air') || m.call('nuke');
    }
    // to the market when prices are good and there is enough to sell
    const q = m.quote();
    if (!selling && q.green > m.s.money * 0.3 && q.green > 50 && (trip -= dt) < 0) selling = 1;
    if (selling) {
      walked += dt;
      if (!m.go(P, MARKET.x, MARKET.z, m.speed * 1.2, dt, MARKET.r)) continue;
      oreV += m.sell();
      sales++;
      selling = 0;
      trip = 20;
    }
    if (!idle) {
      if (!to || m.height(to.x, to.z) < 0.3) to = m.pick(P.x, P.z, 40);
      if (to && m.go(P, to.x, to.z, m.speed * 0.75, dt, 3) && cool <= 0) {
        cool = m.every / 0.85;
        const c = m.chunks.find((c) => c.age > 0.8 && Math.hypot(c.x - P.x, c.z - P.z) < T.reach);
        if (c && Math.random() < 0.5) {
          m.smash(c);
          smashed++;
        } else {
          const d = Math.hypot(to.x - P.x, to.z - P.z) || 1;
          m.hit(to.x, to.z, (to.x - P.x) / d, (to.z - P.z) / d);
        }
      }
      if (to && m.s.sticks >= 1 && Math.random() < dt / 2.5) {
        m.s.sticks--;
        m.bombs.push({ x: to.x, y: m.height(to.x, to.z), z: to.z, vx: 0, vy: 0, vz: 0, t: 0.5, k: 1 });
      }
    }
    if ((shop -= dt) < 0) {
      shop = 15;
      for (let n = 0; n < 40; n++) {
        const u = UPS.filter((u) => m.L(u.id) < u.max && m.avail(u)).sort((a, b) => m.cost(a) - m.cost(b))[0];
        if (!u || !m.buy(u.id)) break;
      }
    }
  }
  console.log(
    'hill',
    hill,
    m.s.cleared,
    (m.s.time / 60).toFixed(1) + ' min',
    'ore',
    ((oreV / m.s.earned) * 100).toFixed(0) + '%',
    'sales',
    sales,
    'walked',
    walked.toFixed(0) + 's',
    'picks at',
    marks.join(' '),
    'chunks',
    chunks,
    'smashed',
    smashed,
    'earned',
    m.s.earned.toExponential(1),
    JSON.stringify(m.s.up).replace(/"/g, ''),
    JSON.stringify(m.s.found).replace(/"/g, ''),
    'dug by',
    Object.entries(by)
      .map(([k, v]) => k + ' ' + ((v / m.total) * 100).toFixed(0) + '%')
      .join(' '),
  );
  if (!m.s.cleared) {
    console.log('left', m.done);
    break;
  }
  // with the word prestige: starts again every time it is offered
  if (process.argv.includes('prestige') && m.canPrestige) {
    m = m.prestige();
    console.log('PRESTIGE', m.s.prestige);
    hill = 0;
  } else m = m.next();
}
