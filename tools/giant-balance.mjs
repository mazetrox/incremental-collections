// Average-ish simulated player: 0.25 s reaction, imperfect targets, a charged jump now and then.
import { Core, newSkills } from '../src/giant/core.js';
const skills = newSkills();
for (let run = 0; run < (process.argv[4] || 3); run++) {
  if (!process.argv[4]) for (const k in skills) skills[k] = 0;
  const c = new Core(process.argv[2], { skills, level: process.argv[4] ? run + 1 : 1 }),
    fav = process.argv[3],
    dt = 1 / 30,
    at = {};
  let tg = null,
    think = 0,
    jumpT = 4,
    lastKill = 0,
    gap = 0,
    lost = 0,
    n0 = 0;
  const w = Date.now();
  while (!c.done && c.t < 900 && Date.now() - w < 9000) {
    const p = c.p,
      H = c.H,
      S = c.S;
    if (!tg || tg.st || (think -= dt) < -4) {
      think = 0.25;
      let bs = 0;
      tg = null;
      for (const o of c.all()) {
        if (o.st || o.s > S * 1.6) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z),
          val =
            ((o.tank ? c.M * c.lv.snack : Math.min(14 * (o.s >= 5 ? c.lv.dense : 1) * o.s ** 3, c.M * 0.22)) /
              (d / c.speed + 0.5 + Math.ceil(o.s / S / 0.62) * c.swing)) *
            (0.4 + Math.random() * 0.6);
        if (val > bs) {
          bs = val;
          tg = o;
        }
      }
    }
    let wx = 0,
      wz = 0;
    if (tg && think <= 0) {
      const dx = tg.x - p.x,
        dz = tg.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      if (d - tg.rad > H * 0.8) {
        wx = dx / d;
        wz = dz / d;
      }
      if (d - tg.rad < H * 1.1) c.punch(dx / d, dz / d);
    }
    if ((jumpT -= dt) < 0 && !p.air) {
      jumpT = 5;
      c.jump(0.8);
    }
    while (c.owed > 0) {
      const o = c.deal();
      c.take(fav && o.includes(fav) ? fav : o[0]);
    }
    const before = c.smashed;
    if (p.air && c.pw.double && p.vy < 0) c.jump(0.75);
    c.tick(dt, wx * 0.85, wz * 0.85, tg && Math.hypot(tg.x - p.x, tg.z - p.z) > H * 5);
    if (c.smashed > before) {
      gap = Math.max(gap, c.t - lastKill);
      lastKill = c.t;
    }
    for (const e of c.ev) {
      if (e.t === 'stage') at[e.i + 2] = +c.t.toFixed(0);
      if (e.t === 'ouch') lost += e.m;
    }
    c.ev.length = 0;
  }
  console.log(
    process.argv[2],
    'level',
    c.level,
    'left on map',
    ((c.objs.filter((o) => o.st !== 2).length / c.objs.length) * 100).toFixed(0) + '%',
    fav || 'random',
    JSON.stringify(c.pw),
    'done',
    c.done,
    'time',
    c.t.toFixed(0),
    'M',
    c.M.toExponential(1),
    'reached 10^n at',
    JSON.stringify(at),
    'smashed',
    c.smashed,
    'tanks',
    c.tanksDown,
    'longest gap',
    gap.toFixed(1),
    'lost',
    lost.toExponential(1),
    'wall',
    Date.now() - w,
    'objs',
    c.objs.length,
  );
}
const c = new Core(process.argv[2]),
  cnt = {};
c.objs.forEach((o) => (cnt[c.T[o.ti].id] = (cnt[c.T[o.ti].id] || 0) + 1));
console.log(JSON.stringify(cnt));
