// Checks the rules of Kirves Incremental. Run: node tools/axe-checks.mjs
import { possible, withPrestige } from '../src/shared/ranks.js';
import { Core, PRESTIGE, BUILDS, GOODS, UPS, SKILLS, FORESTS, ROAD, GW, orderAt, fmt, DROP } from '../src/axe/core.js';
import { Bot } from '../src/axe/bot.js';
let n = 0,
  bad = 0;
const ok = (t, v) => {
    n++;
    if (!v) {
      bad++;
      console.log('FAIL', t);
    }
  },
  run = (g, s, i = {}) => {
    for (let k = 0; k < s * 60; k++) g.step(1 / 60, typeof i === 'function' ? i() : i);
  },
  near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
{
  const g = new Core({}, 1),
    q = g.trees[0];
  g.p.x = q.x - 10;
  g.p.y = q.y;
  run(g, 6, { chop: true, ax: q.x, ay: q.y });
  ok('holding chop fells a tree', g.felled > 0);
  ok('own trees give xp or a level', g.xp + g.picks > 0);
  ok('logs fly into the bag', g.p.bag > 0);
  const b = g.p.bag;
  g.p.x = DROP.x;
  g.p.y = DROP.y;
  run(g, 0.1);
  ok('the bag empties at the platform', g.p.bag === 0);
  ok('space sends the train', g.call());
  run(g, 9);
  ok('logs reach town', g.goods.log >= b - 1e-6);
}
{
  const g = new Core({}, 2),
    q = g.trees[5];
  g.p.x = 20;
  g.p.y = 440;
  q.x = 600;
  q.y = 200;
  const c = g.chop(q.x, q.y);
  ok('cannot chop from far away', Math.hypot(c.x - 20, c.y - 440) < 41);
}
{
  const g = new Core({}, 3);
  run(g, 10, { mx: 1, run: true });
  ok('running makes you tired', g.p.sta < 4);
  run(g, 6);
  ok('rest gives it back', g.p.sta === 4);
}
{
  const g = new Core({ ups: { crew: 3 } }, 4);
  run(g, 60);
  ok('workers bring logs without you', g.goods.log + g.pile + g.train.load > 0);
  ok('workers give no xp', g.xp === 0 && g.lv === 1);
}
for (const t in BUILDS) {
  const R = BUILDS[t];
  if (R.sells) continue;
  const goods = {};
  for (const k in R.in) goods[k] = R.in[k] * 3;
  const g = new Core({ goods, builds: [{ t, x: 0, y: 4, l: 1 }], roads: [] }, 5);
  run(g, R.time * 3 + 0.5);
  ok(t + ' makes 3', near(g.goods[R.out], 3));
  ok(
    t + ' uses exactly its material',
    Object.keys(R.in).every((k) => near(g.goods[k], 0)),
  );
  ok(
    t + ' output is worth more than its material',
    GOODS[R.out].price > Object.entries(R.in).reduce((a, [k, v]) => a + v * GOODS[k].price, 0),
  );
}
{
  const mk = (roads) => {
    const g = new Core({ goods: { log: 1e4 }, builds: [{ t: 'saw', x: 0, y: 0, l: 1 }], roads }, 6);
    run(g, 40);
    return g.goods.plank;
  };
  ok('a road makes it 25% faster', near(mk([2 * GW]) / mk([]), 1.25));
}
{
  const g = new Core(
    { order: 9, goods: { sauna: 5, chair: 10, log: 50 }, builds: [{ t: 'shop', x: 0, y: 0, l: 1 }] },
    7,
  );
  run(g, 30);
  ok('the shop keeps what the order needs', g.goods.sauna === 2);
  ok('the shop sells the rest', g.goods.chair === 0);
  ok('the shop leaves goods that are off', g.goods.log === 50);
  ok('money matches', near(g.money, 3 * 4200 + 320));
  ok('deliver works', g.deliver() > 0 && g.order === 10 && g.goods.sauna === 0);
  ok('cannot deliver twice', g.deliver() === 0);
}
{
  const g = new Core({ money: 100, order: 1 }, 8);
  ok('place', !!g.place('saw', 0, 0));
  ok('not on top', !g.fits(1, 1));
  ok('not on a road', !g.place('saw', 0, 2));
  ok('not outside', !g.fits(15, 0) && !g.fits(0, 5));
  ok('locked building refused', !g.can('sauna') && !g.place('sauna', 6, 0));
  const m = g.money;
  ok('too expensive refused', !g.place('saw', 4, 0) && g.money === m);
  ok('no road under a building', !g.road(0, 0));
  ok('road costs money', g.money < ROAD || (g.road(8, 2) && g.money === m - ROAD));
  const b = g.builds[0],
    w = g.money;
  g.remove(b);
  ok('tearing down gives back half', g.money === w + 20);
}
{
  const g = new Core({ picks: 1, money: 1e9 }, 9);
  ok('three different offers', new Set(g.offer().map((q) => q.id)).size === 3);
  ok(
    'no worker or factory skill before you have any',
    Array.from({ length: 60 }, () => g.offer())
      .flat()
      .every((q) => q.id !== 'crew' && q.id !== 'oil'),
  );
  ok('learn uses the pick', g.learn('wide') && g.picks === 0 && !g.learn('wide'));
  g.travel(1);
  ok('skills stay in a new forest', g.skills.wide === 1 && g.forest === 1);
  ok('cannot skip a forest', !g.travel(3));
  for (const k in UPS) for (let i = 0; i < 40; i++) g.buy(k);
  ok('worker and engine limits', g.ups.crew <= 20 && g.ups.engine <= 10);
}
{
  const g = new Core({}, 10),
    b = new Bot(1);
  for (let i = 0; i < 60 * 60 * 15; i++) {
    g.step(1 / 60, b.play(g, 1 / 60));
    g.events.length = 0;
  }
  ok('15 min of play reaches a new forest', g.open >= 1 && g.order >= 5);
  const d = g.save(),
    h = new Core(JSON.parse(JSON.stringify(d)), 11),
    e = h.save();
  ok('a save comes back the same', JSON.stringify(d) === JSON.stringify(e));
  const m = h.money;
  const r = h.skip(1800);
  ok('away time earns money', r.time > 0 && h.earned > d.earned && h.money >= m);
  ok(
    'nothing is broken',
    Object.values(h.goods).every((v) => v >= -1e-6 && isFinite(v)),
  );
}
for (const o of [
  {
    money: -5,
    lv: 'x',
    goods: { log: NaN },
    builds: [
      { t: 'nope', x: 0, y: 0 },
      { t: 'saw', x: 99, y: 0 },
    ],
    roads: 'x',
    forest: 9,
    open: 9,
  },
  {
    builds: [
      { t: 'saw', x: 0, y: 0 },
      { t: 'saw', x: 1, y: 1 },
    ],
  },
  {},
]) {
  let g;
  try {
    g = new Core(o, 12);
    run(g, 1);
  } catch (e) {
    console.log(e.message);
  }
  ok('a broken save still opens', g && g.money === 0 && g.lv === 1 && g.builds.length <= 1 && FORESTS[g.forest]);
}
{
  // a save from version 0.05, past order 12 and with something in every place
  const old = {
    money: 5e5,
    earned: 9e6,
    xp: 77,
    lv: 31,
    picks: 2,
    order: 13,
    forest: 2,
    open: 2,
    felled: 4321,
    played: 5000,
    goods: { log: 10, plank: 20, coal: 30, chair: 4, table: 5, bed: 6, sauna: 7 },
    ups: { axe: 23, bag: 17, crew: 17, crewAxe: 16, wagon: 13, engine: 8 },
    skills: { sharp: 5, wide: 4, domino: 3, gold: 2, crew: 1 },
    auto: { log: true, chair: false },
    pile: 99,
    roads: [32, 33, 34, 50],
    builds: [
      { t: 'saw', x: 0, y: 0, l: 9 },
      { t: 'sauna', x: 4, y: 0, l: 2 },
    ],
    opt: { shake: false },
    at: 1,
  };
  const g = new Core(JSON.parse(JSON.stringify(old)), 20),
    s = g.save();
  for (const k of ['money', 'earned', 'xp', 'lv', 'picks', 'order', 'forest', 'open', 'felled', 'played', 'pile'])
    ok('old save keeps ' + k, s[k] === old[k]);
  for (const k of ['goods', 'ups', 'skills', 'auto'])
    ok(
      'old save keeps ' + k,
      Object.entries(old[k]).every(([a, b]) => s[k][a] === b),
    );
  ok('old save keeps the town', JSON.stringify([s.builds, s.roads]) === JSON.stringify([old.builds, old.roads]));
  ok('old save has no prestige and no bonus', g.prestige === 0 && g.more === 1 && g.logs() === 42);
  ok('prestige is offered past order 12', g.canPrestige);
  g.p.bag = 50;
  g.train.load = 20;
  run(g, 3);
  const before = g.save();
  ok('prestige works', g.again() && g.prestige === 1);
  ok('no second one right away', !g.canPrestige && !g.again() && g.prestige === 1);
  const a = g.save();
  for (const k of ['skills', 'auto', 'roads'])
    ok('prestige keeps ' + k, JSON.stringify(a[k]) === JSON.stringify(before[k]));
  for (const k of ['xp', 'lv', 'picks', 'earned', 'felled', 'played']) ok('prestige keeps ' + k, a[k] === before[k]);
  ok(
    'the town starts over',
    !a.money && !a.pile && !a.order && !a.forest && !a.open && !a.builds.length && !g.crew.length && !g.train.load,
  );
  ok(
    'goods and upgrades start over',
    [...Object.values(a.goods), ...Object.values(a.ups)].every((v) => v === 0),
  );
  ok(
    'a prestige save comes back the same',
    JSON.stringify(new Core(JSON.parse(JSON.stringify(a))).save()) === JSON.stringify(a),
  );
  ok('leaderboard: before', possible('axe', withPrestige(0, 13)));
  ok('leaderboard: right after', possible('axe', withPrestige(1, 0)) && withPrestige(1, 0) > withPrestige(0, 100));
  run(g, 20);
  ok('no logs from the old round arrive', g.goods.log === 0);
}
for (const [n, k] of [
  [0, 1],
  [1, 1.5],
  [2, 2.25],
  [5, 7.59375],
]) {
  const g = new Core({ prestige: n, ups: { crew: 1 } }, 21),
    q = g.trees[0];
  g.fell(q, 'you');
  const v = g.events.find((e) => e.t === 'fell').v;
  ok(`prestige ${n} gives ${k} times the logs`, near(v, 2 * k));
  g.crew = [{ crew: true, carry: 0 }];
  g.fell(g.trees[1], g.crew[0]);
  ok('workers get the bonus too', near(g.events.at(-1).v, 2 * k));
  ok('bag and train grow with it', g.bagCap === Math.round(12 * k) && g.trainCap === Math.round(30 * k));
}
{
  const g = new Core({ order: PRESTIGE.after - 1, goods: { sauna: 100, bed: 1e4, table: 1e4 } }, 22);
  ok('not offered before order 12', !g.canPrestige && !g.again() && g.prestige === 0);
  g.deliver();
  ok('offered after order 12', g.canPrestige);
  ok('orders go on without it', g.deliver() > 0 && g.order === 13 && g.canPrestige && g.prestige === 0);
  for (const p of [-1, 'x', NaN, null]) ok('a broken prestige is none', new Core({ prestige: p }).prestige === 0);
}
{
  const b = new Bot(0.6),
    g = new Core({}, 23),
    at = [];
  b.again = true;
  for (let i = 0; i < 30 * 60 * 150 && at.length < 3; i++) {
    const n = g.prestige;
    g.step(1 / 30, b.play(g, 1 / 30));
    g.events.length = 0;
    if (g.prestige > n) at.push(g.t);
  }
  ok('the second round is clearly faster', at[1] - at[0] < at[0] * 0.75);
  ok('and the third again', at[2] - at[1] < at[1] - at[0]);
}
for (const q of SKILLS)
  for (let l = 1; l <= Math.min(5, q.max); l++) ok(q.id + ' text', !/undefined|NaN/.test(q.text(l)));
for (let i = 0; i < 60; i++)
  ok(
    'order ' + i,
    Object.values(orderAt(i)).every((v) => v > 0 && Number.isInteger(v)),
  );
ok('numbers', fmt(999.9) === '999' && fmt(1500) === '1.50K' && fmt(2e6) === '2.00 million');
console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} passed`);
process.exitCode = bad ? 1 : 0;
