// Checks the rules of Jone's Survivors. Run: node tools/survivors-checks.mjs
import { Core, AREA, HP, LEVEL, RISE, SAFE, SOLIDS, rate } from '../src/survivors/core.js';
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
    for (let k = 0; k < s * 60 && g.state === 'play'; k++) g.step(1 / 60, input(g));
  },
  goblin = (x, y) => ({ x, y, age: RISE, v: 40, walk: 0, dir: 'down', kx: 0, ky: 0 });
{
  const g = new Core(1);
  g.step(1 / 60);
  ok('starts with 7 hearts', HP === 7 && g.p.hp === 7);
  ok('one goblin at the start', g.gobs.length === 1);
  ok('it does not start on the hero', Math.hypot(g.gobs[0].x - g.p.x, g.gobs[0].y - g.p.y) > 60);
  ok('they come faster and faster', rate(10) < rate(30) && rate(30) < rate(50) && rate(50) < rate(60));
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
  g.p.wait = 999;
  g.p.safe = 999;
  run(g, LEVEL - 0.1);
  ok('the screen is full in the end if nobody fights: ' + g.gobs.length, g.gobs.length > 280);
  ok(
    'everybody stays inside the fences',
    g.gobs.every((q) => q.x >= AREA.l && q.x <= AREA.r && q.y >= AREA.t && q.y <= AREA.b),
  );
  ok(
    'nobody stands inside a scarecrow',
    g.gobs.every((q) => q.age < RISE || SOLIDS.every((s) => Math.hypot(q.x - s.x, q.y - s.y) > s.r)),
  );
  run(g, 1);
  ok('one minute wins the level', g.state === 'won');
}
{
  let still = 0,
    wins = 0;
  const left = [];
  for (let s = 1; s <= 10; s++) {
    const a = new Core(s),
      b = new Core(s);
    run(a, 61);
    still += a.state === 'won';
    run(b, 61, bot);
    wins += b.state === 'won';
    left.push(b.state === 'won' ? b.p.hp : `lost at ${b.t.toFixed(0)}s`);
  }
  console.log(`standing still wins ${still} of 10, a careful player ${wins} of 10 (hearts left: ${left.join(', ')})`);
  ok('standing still is not enough', still === 0);
  ok('a careful player can win', wins >= 5);
}
console.log(`${n - bad} of ${n} checks passed`);
process.exit(bad ? 1 : 0);
