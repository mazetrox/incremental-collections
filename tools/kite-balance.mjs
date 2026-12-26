// Bot careers: node tools/kite-balance.mjs [runs] [greed] [seed] [start level, with about what a player owns by then] [nova, bolts or prestige]
// prestige: takes every prestige at once, for example node tools/kite-balance.mjs 40 30 0 0 prestige
import { Core, UPS, upCost, fmt, zero, prestigeAt } from '../src/kite/core.js';
import { Bot, BOLTS } from '../src/kite/bot.js';
const runs = +process.argv[2] || 14,
  greed = +process.argv[3] || 30;
let money = 0,
  level = 1,
  ups = zero(UPS),
  total = 0,
  keep = {},
  since = 0;
const buy = () => {
  let n = 0;
  for (;;) {
    const c = UPS.filter((u) => ups[u.id] < u.max)
        .map((u) => [upCost(u, ups[u.id]) * (u.id === 'dmg' ? 0.5 : u.id === 'hp' ? 0.8 : 1), u])
        .sort((a, b) => a[0] - b[0])[0][1],
      k = upCost(c, ups[c.id]);
    if (k > money) return n;
    money -= k;
    ups[c.id]++;
    n++;
  }
};
if (+process.argv[5]) {
  level = +process.argv[5];
  money = 9e4 * 2.7 ** (level - 1);
  buy();
  const lv = Math.round(17 + 3 * (level - 1));
  keep = { lv, picks: lv - 1 };
}
for (let r = 1; r <= runs; r++) {
  const g = new Core({ level, ups, ...keep, seed: r * 31 + greed + (+process.argv[4] || 0) }),
    b = Object.assign(new Bot(greed), {
      nova: process.argv[6] === 'nova',
      ...(process.argv[6] === 'bolts' && { want: BOLTS }),
    });
  let worst = 0,
    maxN = 0,
    maxT = 0;
  let after = 0;
  while (after < 3 && g.t < 600) {
    if (g.over) after += 1 / 30;
    const m = b.play(g, 1 / 30),
      a = performance.now();
    g.step(1 / 30, m.x, m.y, b.run);
    worst = Math.max(worst, performance.now() - a);
    maxN = Math.max(maxN, g.n);
    maxT = Math.max(maxT, g.train);
    g.events.length = 0;
  }
  g.settleAll();
  keep = { prestige: keep.prestige || 0, skills: g.skills, lv: g.lv, xp: g.xp, picks: g.picks };
  money += g.credits;
  total += g.t;
  const bought = buy();
  console.log(
    `run ${r} L${level} ${g.over || 'timeout'} ${g.t | 0}s kills ${g.kills} best ${g.best} hit ${fmt(g.bestHit)} lv ${g.lv} +${fmt(g.credits)} bought ${bought} (dmg ${ups.dmg}) crowd ${maxN} train ${maxT} worst ${worst.toFixed(1)}ms`,
  );
  if (g.over === 'win') level++;
  if (process.argv[6] === 'prestige' && level > prestigeAt(keep.prestige)) {
    keep.prestige++;
    console.log(`prestige ${keep.prestige} after ${((total - since) / 60).toFixed(0)} minutes`);
    since = total;
    level = 1;
    money = 0;
    ups = zero(UPS);
  }
}
console.log('minutes', (total / 60).toFixed(1));
