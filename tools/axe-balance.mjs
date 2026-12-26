// node tools/axe-balance.mjs [minutes] [seed] [how much of the time the bot chops, -1..1] [1: prestige after order 12]
import { Core, fmt, FORESTS } from '../src/axe/core.js';
import { Bot } from '../src/axe/bot.js';
const [min = 40, seed = 1, skill = 0.6, again = 0] = process.argv.slice(2).map(Number),
  g = new Core({}, seed),
  b = new Bot(skill);
let worst = 0,
  shown = 0;
b.again = !!again;
const t0 = Date.now();
for (let i = 0; i < min * 60 * 30; i++) {
  const t = performance.now();
  g.step(1 / 30, b.play(g, 1 / 30));
  worst = Math.max(worst, performance.now() - t);
  g.events.length = 0;
  while (shown < b.log.length) {
    const [t, s] = b.log[shown++];
    console.log(`${(t / 60).toFixed(1).padStart(5)} min  ${s}`);
  }
  if (i && i % (30 * 300) === 0)
    console.log(
      `${(g.t / 60).toFixed(1).padStart(5)} min  -- prestige ${g.prestige} $${fmt(g.money)} (${fmt(g.income)}/s) order ${g.order} lv ${g.lv} ${FORESTS[g.forest].name} ups ${Object.values(g.ups)} goods ${Object.values(g.goods).map(fmt)} b ${g.builds.map((b) => b.t + b.l)}`,
    );
}
console.log('worst step', worst.toFixed(1) + ' ms, took', Date.now() - t0, 'ms');
