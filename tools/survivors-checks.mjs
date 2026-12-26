// Checks the rules of Jone's Survivors. Run: node tools/survivors-checks.mjs
import {
  Core,
  AREA,
  BOSS,
  BOSSES,
  BOW,
  HP,
  RISE,
  SAFE,
  SKILLS,
  SOLIDS,
  need,
  rate,
  skill,
  tough,
  wave,
} from '../src/survivors/core.js';
import { bot } from '../src/survivors/bot.js';
let n = 0,
  bad = 0;
const ok = (t, v) => {
    n++;
    if (!v) {
      bad++;
      console.log('FAIL', t);
    }
  },
  run = (g, s, input = () => ({})) => {
    for (let k = 0; k < s * 60 && g.state === 'play'; k++) {
      g.step(1 / 60, input(g));
      while (g.picks) g.pick(g.offer[0]);
    }
  },
  goblin = (x, y) => ({ x, y, age: RISE, r: 0, hp: 1, v: 40, walk: 0, dir: 'down', kx: 0, ky: 0 });
{
  const g = new Core(1);
  g.step(1 / 60);
  ok('starts with 7 hearts', HP === 7 && g.p.hp === 7);
  ok('one goblin at the start', g.gobs.length === 1);
  ok('it does not start on the hero', Math.hypot(g.gobs[0].x - g.p.x, g.gobs[0].y - g.p.y) > 60);
  ok(
    'they come faster and faster',
    rate(20) < rate(60) && rate(60) < rate(90) && rate(90) < rate(120) && rate(120) < rate(300),
  );
  ok('the start is calm', rate(15) < 0.7);
  const x = g.p.x;
  run(g, 0.5, () => ({ mx: 1 }));
  ok('the hero walks', g.p.x > x + 30 && g.p.dir === 'right');
}
{
  const a = new Core(1),
    b = new Core(1);
  run(a, 0.5, () => ({ mx: 1 }));
  run(b, 0.5, () => ({ mx: 1, my: 1 }));
  const far = Math.hypot(b.p.x - 400, b.p.y - 288);
  ok('walking slantwise is not faster', Math.abs(far - (a.p.x - 400)) < 1);
}
{
  const g = new Core(2);
  g.gobs = [goblin(g.p.x + 25, g.p.y), goblin(g.p.x - 30, g.p.y)];
  g.due = 0;
  g.step(1 / 60);
  ok('the sword hits the closest goblin by itself', g.kills === 1 && g.gobs.length === 1 && g.gobs[0].x < g.p.x);
  g.step(1 / 60);
  ok('the sword needs a moment before the next swing', g.kills === 1);
}
{
  const g = new Core(3);
  g.p.wait = 99;
  g.due = -99;
  g.gobs = [goblin(g.p.x + 5, g.p.y)];
  g.step(1 / 60);
  ok('a hug takes one heart', g.p.hp === 6);
  g.gobs = [goblin(g.p.x + 5, g.p.y), goblin(g.p.x - 5, g.p.y)];
  run(g, SAFE - 0.1);
  ok('no new hit right after a hug', g.p.hp === 6);
  g.p.hp = 1;
  g.p.safe = 0;
  g.gobs = [goblin(g.p.x, g.p.y)];
  g.step(1 / 60);
  ok('the last heart ends the game', g.state === 'lost' && g.p.hp === 0);
}
{
  const g = new Core(4);
  g.p.wait = 9999;
  g.p.safe = 9999;
  run(g, 59.5);
  ok('no boss in the first minute', !g.bosses.length);
  run(g, 1);
  const kinds = () =>
    g.bosses
      .map((b) => b.boss)
      .sort()
      .join(' ');
  ok('one red boss after one minute', kinds() === 'red' && g.bosses[0].hp === BOSSES.red.hp);
  run(g, 59.5);
  ok('the screen is full if nobody fights: ' + g.gobs.length, g.gobs.length > 200);
  ok(
    'everybody stays inside the fences',
    g.gobs.every((q) => q.x >= AREA.l && q.x <= AREA.r && q.y >= AREA.t && q.y <= AREA.b),
  );
  ok(
    'nobody stands inside a scarecrow',
    g.gobs.every((q) => q.age < RISE || SOLIDS.every((s) => Math.hypot(q.x - s.x, q.y - s.y) > s.r)),
  );
  run(g, 30);
  ok('the game goes on after two minutes', g.state === 'play' && g.t > 149);
  ok('two more after two minutes', kinds() === 'red red red' && g.bosses[2].hp > g.bosses[0].hp);
  run(g, 31);
  ok('after three minutes two red ones and a purple giant', kinds() === 'purple red red red red red');
  ok('the giant is bigger and stronger', BOSSES.purple.hp > 2 * BOSSES.red.hp && BOSSES.purple.r > BOSSES.red.r);
  ok(
    'every minute brings one more',
    [1, 2, 3, 4, 5, 6, 7, 8].every((n) => wave(n).red + wave(n).purple === n && wave(n).purple >= 0),
  );
  ok('goblins get tougher much later', tough(200) === 1 && tough(220) === 2 && tough(400) === 3);
}
{
  const quiet = (who, kind = 'red') => {
    const g = new Core(12, who);
    g.due = -9999;
    g.spawnBoss(kind);
    Object.assign(g.bosses[0], { wait: 1, age: RISE, x: g.p.x + 100, y: g.p.y });
    return g;
  };
  const g = quiet();
  let axes = 0;
  for (let i = 0; i < 60 * 3 && !axes; i++) {
    g.step(1 / 60);
    axes = g.axes.length;
  }
  ok('the boss throws an axe', axes === 1);
  run(g, 1.2);
  ok('an axe takes two hearts', g.p.hp === HP - 2);
  for (const far of [50, 90, 140]) {
    const w = quiet();
    let thrown = 0;
    // he stands still here, so that only axes can take hearts
    Object.assign(w.bosses[0], { x: w.p.x + far, v: 0 });
    w.p.wait = 9999;
    for (let i = 0; i < 60 * 8; i++) {
      const b = w.bosses[0],
        a = Math.atan2(w.p.y - b.y, w.p.x - b.x) + Math.PI / 2;
      w.step(1 / 60, { mx: Math.cos(a), my: Math.sin(a) });
      thrown += w.events.filter((e) => e.t === 'throw').length;
      w.events.length = 0;
    }
    ok(`walking around the boss dodges every axe from ${far} away`, thrown >= 3 && w.p.hp === HP);
  }
  const v = quiet('sword', 'purple');
  for (let i = 0; i < 180 && !v.axes.length; i++) v.step(1 / 60);
  ok('the giant throws many axes', v.axes.length === BOSSES.purple.axes && v.axes.length > 3);
  v.p.hp = 1;
  v.hurt('axe', BOSS.hit);
  ok('hearts never go below zero', v.p.hp === 0 && v.state === 'lost');
  const s = quiet();
  s.p.safe = 9999;
  const sb = s.bosses[0];
  sb.x = s.p.x + 40;
  s.step(1 / 60);
  ok('one swing does not beat the boss', s.bosses.length && sb.hp === BOSSES.red.hp - BOSS.sword);
  sb.hp = 1;
  s.p.hp = 3;
  s.p.wait = 0;
  s.step(1 / 60);
  ok(
    'a beaten boss leaves gems and a heart',
    !s.bosses.length && s.beaten === 1 && s.gems.length === BOSSES.red.gems && s.food.length === 1,
  );
  s.p.x = s.food[0].x;
  s.p.y = s.food[0].y;
  run(s, 0.6);
  ok('the heart heals', s.food.length === 0 && s.p.hp >= 3 + BOSSES.red.heal);
  const a = quiet('bow');
  a.p.safe = 9999;
  a.bosses[0].wait = 99;
  for (let i = 0; i < 25; i++) a.step(1 / 60);
  ok('one arrow hits the boss once', a.bosses[0].hp === BOSSES.red.hp - BOSS.arrow);
  for (let i = 0; i < 700; i++) a.gem(50, 100);
  ok('many gems melt together and none is lost', a.gems.length <= 300 && a.gems.reduce((v, m) => v + m.n, 0) === 700);
}
{
  const g = new Core(6);
  g.due = -99;
  g.gobs = [goblin(g.p.x + 20, g.p.y)];
  g.step(1 / 60);
  ok('a beaten goblin drops a gem', g.gems.length === 1);
  run(g, 1.5);
  ok('a gem close by flies to the hero', g.gems.length === 0 && g.xp === 1);
  g.gems = [{ x: g.p.x + 200, y: g.p.y, t: 1, n: 1 }];
  run(g, 1);
  ok('a gem far away stays', g.gems.length === 1 && g.xp === 1);
  g.gain(need(1) - 1);
  ok('enough gems give a level', g.lv === 2 && g.xp === 0 && g.picks === 1);
  ok('three different choices', g.offer.length === 3 && new Set(g.offer).size === 3);
  const other = Object.keys(SKILLS).find((k) => !g.offer.includes(k)),
    k = g.offer[1];
  ok('only an offered skill can be picked', !g.pick(other) && g.pick(k) && g.skills[k] === 1 && !g.picks);
  ok('no pick without a level', !g.pick(k));
  g.gain(need(2) + need(3));
  ok('two levels at once give two picks', g.picks === 2 && g.pick(g.offer[0]) && g.offer.length === 3);
  const next = new Core(7);
  ok('the next round starts from level 1', next.lv === 1 && next.xp === 0 && next.p.hp === HP);
  ok(
    'and without skills',
    Object.values(next.skills).every((v) => v === 0),
  );
}
{
  const full = new Core(9);
  for (const k in SKILLS) full.skills[k] = SKILLS[k].max;
  full.gain(need(1));
  ok('nothing left to learn does not stop the game', full.lv === 2 && full.picks === 0);
  const h = new Core(10);
  h.p.hp = 3;
  h.gain(need(1));
  h.offer = ['heart'];
  ok('a new heart is full', h.pick('heart') && h.hearts === HP + 1 && h.p.hp === 4);
}
{
  const g = new Core(11, 'bow');
  g.due = -99;
  g.gobs = [0, 1, 2].map((i) => goblin(g.p.x + 90 + i * 14, g.p.y));
  g.step(1 / 60);
  ok('the archer shoots from far away', g.arrows.length === 1 && g.kills === 0);
  run(g, 0.4);
  ok('one arrow goes through several goblins', g.kills === 3);
  g.gobs = [goblin(g.p.x + BOW.range + 60, g.p.y)];
  g.arrows = [];
  g.p.wait = 0;
  g.step(1 / 60);
  ok('no shot at goblins that are too far', g.arrows.length === 0);
  g.skills.wide = 2;
  g.shoot(0);
  ok('more arrows with the skill', g.arrows.length === 3);
  run(g, 2);
  ok('arrows do not fly forever', g.arrows.length === 0);
  ok('an unknown hero becomes the first one', new Core(1, 'cow').who === 'sword');
  ok('skills are explained for each weapon', skill('wide', 'bow').name !== skill('wide', 'sword').name);
  ok(
    'the limits are the same',
    Object.keys(SKILLS).every((k) => skill(k, 'bow').max === SKILLS[k].max),
  );
}
for (const who of ['sword', 'bow']) {
  const time = (move) =>
      Array.from({ length: 8 }, (_, i) => {
        const g = new Core(i + 1, who);
        run(g, 600, move);
        return g;
      }),
    still = time(),
    good = time(bot),
    mid = good.map((g) => g.t).sort((a, b) => a - b)[4];
  console.log(
    `${who}: standing still lasts ${Math.round(Math.max(...still.map((g) => g.t)))}s at most, a careful player ${good.map((g) => Math.round(g.t) + 's').join(', ')}; bosses beaten ${good.map((g) => g.beaten).join(', ')}`,
  );
  ok(
    who + ': standing still does not last',
    still.every((g) => g.t < 90),
  );
  ok(who + ': a careful player meets the boss and lasts longer', mid > 100);
  ok(
    who + ': the boss can be beaten',
    good.some((g) => g.beaten > 0),
  );
  ok(
    who + ': no round lasts forever',
    good.every((g) => g.state === 'lost'),
  );
}
console.log(`${n - bad} of ${n} checks passed`);
process.exit(bad ? 1 : 0);
