// Average-ish simulated player: 0.25 s reaction, imperfect targets, a charged jump now and then.
// node tools/giant-balance.mjs <map> [skill it likes] [runs]     from no skills, with runs: one level after another
// node tools/giant-balance.mjs <map> full 1,10,20 [prestige]     these levels with every skill
import { pathToFileURL } from 'node:url';
import { Core, newSkills, POWERS, maxOf } from '../src/giant/core.js';
export const fullSkills = (over) => Object.fromEntries(POWERS.map((q) => [q.id, maxOf(q, over)]));
export function play(map, { fav, longest = 900, wall = 9000, ...how }) {
  const c = new Core(map, how),
    dt = 1 / 30,
    at = {};
  let tg = null,
    think = 0,
    jumpT = 4,
    lastKill = 0,
    gap = 0,
    lost = 0;
  const w = Date.now();
  while (!c.done && c.t < longest && Date.now() - w < wall) {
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
  return { c, at, gap, lost, wall: Date.now() - w };
}
function show(map, how) {
  const { c, at, gap, lost, wall } = play(map, how);
  console.log(
    `${map} prestige ${c.prestige} level ${c.level}: ${c.done ? 'done' : 'NOT DONE'} in ${c.t.toFixed(0)} s, ${c.M.toExponential(1)} kg of ${c.goal.toExponential(1)}`,
    `| left on map ${((c.objs.filter((o) => o.st !== 2).length / c.objs.length) * 100).toFixed(0)}%, smashed ${c.smashed}, tanks ${c.tanksDown}, longest gap ${gap.toFixed(1)}, lost ${lost.toExponential(1)}`,
    `| 10^n at ${JSON.stringify(at)} | ${wall} ms`,
  );
  return c;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , map = 'city', fav, runs, prestige = 0] = process.argv;
  if (fav === 'full')
    for (const level of runs.split(',')) show(map, { level: +level, prestige: +prestige, skills: fullSkills() });
  else {
    const skills = newSkills();
    for (let run = 0; run < (runs || 3); run++) {
      if (!runs) for (const k in skills) skills[k] = 0;
      console.log(JSON.stringify(show(map, { fav, skills, level: runs ? run + 1 : 1 }).pw));
    }
  }
}
