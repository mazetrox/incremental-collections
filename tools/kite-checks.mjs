// Checks every nano, skill, upgrade and rule: node tools/kite-checks.mjs
import {
  Core,
  NANOS,
  SKILLS,
  UPS,
  TYPES,
  multFor,
  fmt,
  BOSS_AT,
  xpFor,
  bonus,
  prestigeAt,
  canPrestige,
  prestige,
  openSave,
} from '../src/kite/core.js';
import { better, possible, withPrestige } from '../src/shared/ranks.js';
let bad = 0,
  n = 0;
const ok = (c, what) => {
  n++;
  if (!c) bad++;
  console.log((c ? 'ok   ' : 'FAIL ') + what);
};
const lab = (skills = {}, o = {}) => {
  const g = new Core({ seed: 5, skills, ...o });
  g.n = 0;
  g.packs = [];
  g.spawnT = 1e9;
  g.p.x = g.p.y = 0;
  g.packs.push({ awake: true, hunt: 1e9 });
  return g;
};
const crowd = (g, x, y, k, d = 4, ty = 0, aw = false, id = 0) => {
  for (let i = 0; i < k; i++) {
    const a = i * 2.4,
      q = d * Math.sqrt(i / k);
    g.add(ty, x + Math.cos(a) * q, y + Math.sin(a) * q, id, aw);
  }
};
const run = (g, s, x = 0, y = 0) => {
  for (let t = 0; t < s; t += 1 / 60) g.step(1 / 60, x, y);
  return g;
};
const inv = (g) => {
  g.maxHp = g.p.hp = 1e9;
  return g;
};
{
  const g = lab();
  g.packs[0].awake = false;
  crowd(g, 20, 0, 15);
  g.cast(0, 20, 0);
  run(g, 1);
  ok(g.train > 8, 'Bolt wakes the pack');
  ok(g.p.nano > 98, 'Bolt is nearly free');
}
{
  const g = inv(lab());
  crowd(g, 0, 0, 30, 6);
  const c0 = g.n;
  g.cast(1, 0, 0);
  run(g, 0.4);
  ok(g.kills === c0, 'Nova kills a crawler group: ' + g.kills);
  run(g, 1);
  ok(g.credits > 30 * 3, 'group pays more than one by one: ' + g.credits.toFixed(0));
}
{
  const g = inv(lab());
  crowd(g, 25, 0, 40, 6);
  g.cast(2, 25, 0);
  run(g, 0.5);
  ok(g.casting && g.kills === 0, 'Meteor needs its cast time');
  run(g, 1.2);
  ok(g.kills === 40, 'Meteor kills 40: ' + g.kills);
}
{
  const g = lab(),
    h = lab();
  g.cast(2, 30, 0);
  run(g, 0.7, 1, 0);
  run(h, 0.7, 1, 0);
  ok(g.p.x < h.p.x * 0.65, 'half speed while casting Meteor');
}
{
  const g = inv(lab());
  crowd(g, 15, 0, 20, 3, 0, true);
  g.cast(3, 15, 0);
  const x = g.x[0];
  run(g, 2);
  ok(Math.abs(g.x[0] - x) < 1.5, 'Root holds');
  run(g, 1.4);
  ok(Math.hypot(g.vx[0], g.vy[0]) < 3, 'then slowed');
}
{
  const g = inv(lab());
  crowd(g, 20, 0, 80, 15, 0, true);
  const a = g.count(20, 0, 6);
  g.cast(4, 20, 0);
  run(g, 2);
  const b = g.count(20, 0, 6);
  ok(b > a * 2, `Singularity stacks them: ${a} -> ${b}`);
}
{
  const g = inv(lab());
  crowd(g, 26, 0, 30, 5);
  crowd(g, 0, 0, 1, 0);
  const at = [];
  g.cast(1, 26, 0);
  for (let i = 0; i < 60; i++) {
    g.step(1 / 60);
    for (const e of g.events) if (e.t === 'boom') at.push([e.x, e.y, g.t]);
    g.events.length = 0;
  }
  ok(
    at.length === 1 && at[0][0] === 26 && at[0][2] > 0.6 && g.kills === 30,
    `Nova flies and explodes at the target, not at you: ${g.kills} kills after ${at[0][2].toFixed(2)} s`,
  );
}
{
  const g = lab();
  g.p.nano = 10;
  ok(g.cast(2, 5, 5) === 'nano', 'no nano, no Meteor');
  ok(g.cast(0, 5, 5) === '' && g.cast(0, 5, 5) === 'wait', 'cooldown works');
}
{
  const g = lab();
  crowd(g, 6, 0, 30, 3, 0, true);
  run(g, 8);
  ok(g.over === 'dead', 'standing still kills you');
  const t = g.credits;
  run(g, 1);
  ok(g.credits >= t, 'credits stay after death');
}
{
  const g = lab();
  for (let i = 0; i < 6; i++) g.add(1, 5 + i * 0.5, i - 3, 0, true);
  const h = g.p.hp;
  run(g, 9, -1, 0);
  ok(g.p.hp < h, 'Runner catches you on a straight line');
}
{
  const g = lab();
  g.add(2, 14, 0, 0, true);
  const h = g.p.hp;
  run(g, 6);
  ok(g.p.hp < h, 'Spitter hits you if you stand still');
}
const med = (sk, f, k = 7) => {
  const v = [];
  for (let i = 0; i < k; i++) v.push(f(sk, i));
  return v.reduce((a, b) => a + b) / k;
};
const metKills = (sk, i) => {
  const g = inv(new Core({ seed: i + 1, skills: sk }));
  g.n = 0;
  g.packs = [{ awake: true, hunt: 1e9 }];
  g.spawnT = 1e9;
  crowd(g, 30, 0, 260, 24);
  for (let q = 0; q < g.n; q++) {
    g.hp[q] *= 2;
    g.mhp[q] *= 2;
  }
  g.cast(2, 30, 0);
  run(g, 5.5);
  return g.kills;
};
const base = med({}, metKills);
for (const id of ['big', 'corpse', 'arc', 'twice', 'cluster']) {
  const a = med({ [id]: 1 }, metKills),
    b = med({ [id]: 3 }, metKills);
  ok(b > base && b >= a, `${id}: ${base.toFixed(0)} -> ${a.toFixed(0)} -> ${b.toFixed(0)} kills`);
}
{
  const f = (l) => {
    const g = inv(lab({ fire: l }));
    crowd(g, 40, 0, 40, 5, 0, true);
    g.cast(2, 20, 0);
    g.jobs.length = 0;
    run(g, 9);
    return g.kills;
  };
  ok(f(0) === 0 && f(1) > 5 && f(3) >= f(1), `Burning ground: ${f(0)} -> ${f(1)} -> ${f(3)}`);
}
{
  const a = lab(),
    b = lab({ over: 5 });
  ok(b.dmg > a.dmg * 2.4, 'Overload');
}
{
  const f = (l) => {
    const g = inv(lab({ leech: l }));
    crowd(g, 0, 0, 40, 6);
    g.cast(1, 0, 0);
    run(g, 0.4);
    return g.p.nano;
  };
  ok(f(3) > f(0) + 15, `Leech: ${f(0).toFixed(0)} -> ${f(3).toFixed(0)}`);
}
{
  const f = (l) => {
    const g = inv(lab({ shatter: l }));
    g.add(0, 15, 0, 0, true);
    g.hp[0] = g.mhp[0] = 1e6;
    g.cast(3, 15, 0);
    g.step(1 / 60);
    g.cast(0, 15, 0);
    run(g, 0.8);
    return 1e6 - g.hp[0];
  };
  ok(f(3) > f(0) * 2.3, 'Shatter');
}
{
  const f = (l) => {
    const g = inv(lab({ nova5: l }));
    crowd(g, 20, 0, 60, 10, 0, true);
    g.cast(4, 20, 0);
    run(g, 3);
    return g.kills;
  };
  ok(f(1) > 20 && f(0) === 0, `Collapse: ${f(0)} -> ${f(1)}`);
}
for (const u of UPS) {
  const a = new Core({ seed: 1 }),
    b = new Core({ seed: 1, ups: { [u.id]: 5 } }),
    k = {
      dmg: 'dmg',
      pool: 'maxNano',
      regen: 'regen',
      cast: 'haste',
      size: 'size',
      hp: 'maxHp',
      boots: 'speed',
      pay: 'payMul',
    }[u.id];
  ok(u.id === 'cast' ? b[k] < a[k] : b[k] > a[k], `upgrade ${u.name}: ${u.text(0)} -> ${u.text(5)}`);
}
{
  const g = inv(lab());
  g.t = BOSS_AT - 0.1;
  g.spawnT = 1e9;
  g.p.hp = 1e9;
  const spawn = g.spawnPack;
  g.spawnPack = () => {};
  run(g, 1);
  ok(g.boss != null && g.bossHp === 1, 'boss arrives');
  crowd(g, 30, 30, 200, 20, 0, true);
  g.hit(g.boss, 1e12, g.open('bolt', 0, 0));
  ok(g.over === 'win', 'boss dead = won');
  run(g, 4);
  ok(g.n === 0 && g.credits > 250, `finale clears the map, +${g.credits | 0}`);
  g.spawnPack = spawn;
}
{
  const g = new Core({ seed: 3 });
  g.xp = xpFor(1) + 1;
  const c = g.open('x', 0, 0);
  c.kills = 1;
  c.pay = 0;
  g.settle(c);
  ok(g.lv === 2 && g.picks === 1, 'level up gives a pick');
  const o = g.offer();
  ok(o.length === 3 && new Set(o).size === 3, 'three different skills');
  ok(g.pick(o[0].id) && g.picks === 0 && !g.pick(o[1].id), 'one pick only');
}
{
  const g = new Core({ seed: 3, skills: Object.fromEntries(SKILLS.map((s) => [s.id, s.max])) });
  g.picks = 1;
  ok(g.offer().length === 0 && g.picks === 0, 'all skills full: no empty screen');
}
{
  const g = inv(new Core({ seed: 9, level: 8 }));
  g.t = 190;
  let w = 0;
  for (let k = 0; k < 90; k++) g.spawnPack(5);
  for (let i = 0; i < g.packs.length; i++) g.wake(i);
  for (let k = 0; k < 240; k++) {
    const a = performance.now();
    g.step(1 / 60, 1, 0);
    w += performance.now() - a;
  }
  let nan = 0;
  for (let i = 0; i < g.n; i++) if (!(Math.hypot(g.x[i], g.y[i]) <= 85.1)) nan++;
  ok(w / 240 < 6 && !nan, `${g.n} enemies: ${(w / 240).toFixed(1)} ms per step, none outside`);
}
{
  const g = lab();
  crowd(g, 25, 0, 40, 6);
  g.cast(2, 25, 0);
  run(g, 1);
  g.hurt(1e9, 0, 0);
  run(g, 1);
  g.settleAll();
  ok(
    g.over === 'dead' && g.kills === 40 && g.credits > 100,
    'a Meteor that lands after you die still pays: ' + g.credits.toFixed(0),
  );
}
{
  const g = lab();
  g.cast(2, 20, 0);
  g.step(1 / 60);
  g.cast(4, 20, 0);
  run(g, 1.3);
  ok(g.holes.length === 1, 'a nano pressed during a cast goes off right after it');
}
{
  const a = new Core({ seed: 3, lv: 6, xp: 40, picks: 2, skills: { big: 2, fire: 1 } });
  ok(
    a.lv === 6 && a.xp === 40 && a.picks === 2 && a.skills.big === 2 && a.size > 1.29,
    'skills, power and waiting picks carry into a new run',
  );
  const b = new Core({ skills: a.skills });
  b.skills.big = 4;
  ok(a.skills.big === 2, 'runs do not share the same list');
  const gain = (l) => {
    const g = new Core({ level: l, lv: 40 }),
      c = g.open('x', 0, 0);
    c.kills = 1;
    c.xp = 10;
    g.settle(c);
    return g.xp;
  };
  ok(gain(3) > gain(1) * 2.2, 'higher levels give more power');
}
{
  const go = (sec, sh) => {
    const g = lab();
    for (let t = 0; t < sec; t += 1 / 60) g.step(1 / 60, 1, 0, sh);
    return g;
  };
  const a = go(2, false),
    b = go(2, true),
    c = go(4, true),
    d = go(3.5, true);
  ok(
    b.p.x > a.p.x * 1.4 && a.p.stamina === 100,
    'Shift sprints: ' + a.p.x.toFixed(1) + ' m -> ' + b.p.x.toFixed(1) + ' m in 2 s',
  );
  ok(c.p.tired && !c.p.sprint, 'stamina runs out after 3 s');
  for (let i = 0; i < 180; i++) d.step(1 / 60, 0, 0, true);
  ok(d.p.stamina > 25 && !d.p.tired, 'and comes back when you rest: ' + d.p.stamina.toFixed(0));
}
const bolt = (sk, sec = 0.1, n = 160, hold = false) => {
  const g = inv(lab(sk));
  crowd(g, 20, 0, n, 11);
  for (let i = 0; i < g.n; i++) g.hp[i] = g.mhp[i] = 90;
  let shots = 0;
  for (let t = 0; t < sec; t += 1 / 60) {
    if ((hold || !shots) && !g.cast(0, 20, 0)) shots++;
    g.step(1 / 60);
  }
  run(g, 1.2);
  return { k: g.kills, shots, nano: g.p.nano };
};
{
  const a = bolt({}, 3, 0, true),
    b = bolt({ rapid: 5 }, 3, 0, true);
  ok(
    b.shots > a.shots * 2 && Math.abs(a.nano - b.nano) < 6,
    `Rapid fire: ${a.shots} -> ${b.shots} shots in 3 s for the same nano`,
  );
}
for (const [id, m] of [
  ['boom', 5],
  ['split', 3],
  ['bounce', 3],
]) {
  const a = bolt({}).k,
    b = bolt({ [id]: 1 }).k,
    c = bolt({ [id]: m }).k;
  ok(a > 0 && b > a && c > b, `${id}: one shot kills ${a} -> ${b} -> ${c}`);
}
{
  const f = (l) => {
      const g = lab({ charged: l });
      let n = 0;
      for (let t = 0; t < 8; t += 1 / 60) {
        g.p.nano = 100;
        g.cast(0, 20, 0);
        g.step(1 / 60);
        n = Math.max(n, 0);
        for (const b of g.bolts)
          if (b.big && !b.seen) {
            b.seen = 1;
            n++;
          }
      }
      return [n, g.shots];
    },
    a = f(1),
    b = f(3);
  ok(a[0] === ((a[1] / 8) | 0) && b[0] === ((b[1] / 4) | 0) && a[0] > 1, `Charged bolt: ${a} and ${b} (big, all)`);
}
ok(
  multFor(1) === 1 && multFor(500) > 14,
  `pack bonus 10: x${multFor(10).toFixed(1)}, 100: x${multFor(100).toFixed(1)}, 500: x${multFor(500).toFixed(1)}`,
);
ok(fmt(1.5e9) === '1.50 billion' && fmt(25300) === '25.3K', 'numbers');
// ---- prestige ----
{
  // a save from version 0.10, written here by hand. Keep this form as it is.
  const text =
    '{"credits":3200000000,"ups":{"dmg":46,"pool":20,"regen":20,"cast":12,"size":12,"hp":30,"boots":8,"pay":27},' +
    '"skills":{"over":7,"big":4,"corpse":3,"rapid":4},"lv":41,"xp":1234567.5,"picks":2,"level":9,"top":11,"best":795,' +
    '"runs":22,"tips":6,"shake":40,"glow":false,"binds":["KeyR","Space","Mouse2","KeyQ","KeyE"],"vol":55}';
  const old = JSON.parse(text),
    s = openSave(JSON.parse(text));
  const lost = Object.keys(old).filter((k) =>
    ['ups', 'skills'].includes(k)
      ? Object.keys(old[k]).some((q) => s[k][q] !== old[k][q])
      : JSON.stringify(s[k]) !== JSON.stringify(old[k]),
  );
  ok(!lost.length, 'an old save opens and nothing is lost ' + lost);
  ok(s.prestige === 0 && s.high === 11 && s.skills.boom === 0, 'and gets the new numbers');
  ok(openSave(null).top === 1 && openSave(null).prestige === 0, 'a new player starts from the beginning');
  const a = new Core({ seed: 1, ups: s.ups, skills: s.skills });
  ok(a.dmg === 100 * 1.22 ** 46 * (1 + 0.3 * 7) && a.maxHp === 700, 'and is as strong as before');

  ok(canPrestige(s) && !canPrestige({ ...s, top: 10 }), 'offered after level 10 is cleared, not before');
  ok([0, 1, 4, 5, 6, 50].map(prestigeAt).join() === '10,11,14,15,15,15', 'then one level later, never past 15');
  ok(canPrestige({ ...s, top: 40 }), 'and it waits for those who play on');
  const no = openSave({ ...old, top: 10 });
  ok(!prestige(no) && no.credits === old.credits && no.ups.dmg === 46, 'too early changes nothing');

  const before = structuredClone(s);
  ok(prestige(s) && s.prestige === 1, 'prestige 1');
  ok(!s.credits && s.level === 1 && s.top === 1 && Object.values(s.ups).every((v) => v === 0), 'these start over');
  const changed = Object.keys(before).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(s[k]));
  ok(changed.sort().join() === 'credits,level,prestige,top,ups', 'skills, power, picks, records and settings stay');
  ok(!canPrestige(s) && !prestige(s), 'a double tap does not prestige twice');
  s.top = 11;
  ok(!canPrestige(s), 'the second one needs level 11 cleared');
  s.top = 12;
  ok(prestige(s) && s.prestige === 2 && s.high === 12, 'prestige 2, and the highest level is remembered');
  ok(JSON.stringify(openSave(JSON.parse(JSON.stringify(s)))) === JSON.stringify(s), 'the same after a reload');
}
{
  const at = (p) => new Core({ seed: 1, prestige: p, ups: { dmg: 3, hp: 2, pay: 4 }, skills: { over: 2 } }),
    [a, b, c] = [0, 1, 3].map(at),
    same = (x, y) => Math.abs(x / y - 1) < 1e-9;
  ok(same(b.dmg, a.dmg * 2) && same(c.dmg, a.dmg * 8), 'damage x2 each time');
  ok(b.maxHp === 175 && c.maxHp === Math.round(140 * 1.25 ** 3) && b.p.hp === 175, 'health +25% each time');
  ok(same(b.payMul, a.payMul * 1.5) && same(c.payMul, a.payMul * 1.5 ** 3), 'credits +50% each time');
  const gain = (p) => {
    const g = new Core({ seed: 1, prestige: p, lv: 40 }),
      q = g.open('x', 0, 0);
    q.kills = 1;
    q.xp = 100;
    g.settle(q);
    return g.xp;
  };
  ok(same(gain(1), gain(0) * bonus(1).xp) && bonus(1).xp === 1.5, 'power from kills +50% each time');
  b.picks = 1;
  b.pick('over');
  ok(same(b.dmg, 200 * 1.22 ** 3 * 1.9), 'and the bonus stays when a skill is picked');
  const up = (id, p) => UPS.find((u) => u.id === id).text(2, p);
  ok(up('hp', 1) === '175 health' && up('hp') === '140 health', 'the shop shows the real numbers');
}
{
  const main = (s) => withPrestige(s.prestige, s.top);
  ok(main({ prestige: 0, top: 11 }) === 11, 'the leaderboard keeps old scores as they are');
  ok(
    possible('kite', main({ prestige: 1, top: 1 }), 795) && possible('kite', main({ prestige: 6, top: 16 }), 1200),
    'and takes scores with prestige, also right after it',
  );
  ok(
    better('kite', { main: main({ prestige: 1, top: 1 }), extra: 795 }, { main: 15, extra: 795 }),
    'prestige never drops you on the list',
  );
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
