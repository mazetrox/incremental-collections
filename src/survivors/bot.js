// Plays by itself: tries a few directions and walks where the fewest goblins will be. Used by the checks and behind the menu.
import { AREA, BOSS } from './core.js';
export function bot(g) {
  const p = g.p,
    cx = (AREA.l + AREA.r) / 2,
    cy = (AREA.t + AREA.b) / 2;
  // goes for the closest boss (but not too close) and for gems
  const near = (all) =>
      all.reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a), all[0]),
    boss = near(g.bosses),
    gem = near(g.gems),
    keep = g.who === 'bow' ? 95 : 28;
  let best = { mx: 0, my: 0 },
    low = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      mx = Math.cos(a),
      my = Math.sin(a);
    let bad = 0;
    for (const s of [14, 30, 55]) {
      const x = p.x + mx * s,
        y = p.y + my * s;
      if (x < AREA.l || x > AREA.r || y < AREA.t || y > AREA.b) bad += 3;
      for (const q of g.gobs) {
        const d = Math.max(0, Math.hypot(q.x - x, q.y - y) - q.r);
        if (d < 60) bad += ((q.boss ? 16 : 18) / (d + 5)) ** 2;
      }
      // axes: look where they will be by then
      for (const m of g.axes) {
        const t = s / 82,
          d = Math.hypot(m.x + Math.cos(m.a) * BOSS.axe * t - x, m.y + Math.sin(m.a) * BOSS.axe * t - y);
        if (d < 40) bad += (22 / (d + 3)) ** 2;
      }
      if (boss) bad += Math.abs(Math.hypot(boss.x - x, boss.y - y) - boss.r - keep) / 110;
      if (gem) bad += Math.hypot(gem.x - x, gem.y - y) / 260;
      bad += Math.hypot(x - cx, (y - cy) * 1.4) / 900;
    }
    if (bad < low) {
      low = bad;
      best = { mx, my };
    }
  }
  return best;
}
