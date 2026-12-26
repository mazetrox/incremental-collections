// Plays by itself: tries a few directions and walks where the fewest goblins will be. Used by the checks and behind the menu.
import { HOLD, TROLL, around, pace } from './core.js';
// wants: 'hold' or 'rainbow' to go for these too. That is dangerous, so it only does it when asked
export function bot(g, wants = '') {
  const p = g.p,
    cx = (g.map.area.l + g.map.area.r) / 2,
    cy = (g.map.area.t + g.map.area.b) / 2;
  // goes for the closest boss (but not too close) and for gems
  const near = (all) =>
      all.reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a), all[0]),
    boss = near(g.bosses),
    gem = near(g.gems),
    keep = { sword: 28, bow: 95, staff: 80, daggers: 32, plant: 65 }[g.who];
  // only goblins that are close enough to matter for the next steps
  const close = (q, d) => Math.hypot(q.x - p.x, q.y - p.y) - (q.r || 0) < d,
    // the leaf staff can not hit anybody at the hero's feet, so that hero stays further away
    room = g.who === 'staff' ? 100 : 60,
    fear = g.who === 'staff' ? 32 : 18,
    gobs = g.gobs.filter((q) => !q.asleep && close(q, room + 56));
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
      if (x < g.map.area.l || x > g.map.area.r || y < g.map.area.t || y > g.map.area.b) bad += 3;
      for (const q of around(g.solids, x, y)) {
        const a = Math.abs(q.x - x) - (q.w || q.r * 2) / 2,
          b = Math.abs(q.y - y) - (q.h || q.r * 2) / 2;
        if (a < 8 && b < 8) bad += 3;
      }
      for (const q of gobs) {
        const d = Math.max(0, Math.hypot(q.x - x, q.y - y) - q.r);
        if (d < room) bad += ((q.boss ? 16 : fear) / (d + 5)) ** 2;
      }
      // axes: look where they will be by then
      for (const m of g.axes) {
        const t = s / 82,
          d = Math.hypot(m.x + Math.cos(m.a) * pace(m) * t - x, m.y + Math.sin(m.a) * pace(m) * t - y);
        if (d < 40) bad += (22 / (d + 3)) ** 2;
      }
      // the troll's fist
      for (const b of g.bosses)
        if (b.act === 'smash') {
          const d = Math.hypot(b.x + Math.cos(b.mark) * TROLL.far - x, b.y + Math.sin(b.mark) * TROLL.far - y);
          if (d < TROLL.smash + 14) bad += 6;
        }
      if (boss) bad += Math.abs(Math.hypot(boss.x - x, boss.y - y) - boss.r - keep) / 50;
      if (gem) bad += Math.hypot(gem.x - x, gem.y - y) / 60;
      if (g.rainbow && wants.includes('rainbow')) bad += Math.hypot(g.rainbow.x - x, g.rainbow.y - y) / 25;
      else if (g.hold && wants.includes('hold'))
        bad += Math.max(0, Math.hypot(g.hold.x - x, g.hold.y - y) - HOLD.r * 0.6) / 12;
      bad += Math.hypot(x - cx, (y - cy) * 1.4) / 900;
    }
    if (bad < low) {
      low = bad;
      best = { mx, my };
    }
  }
  // dodges away when somebody is about to touch the hero
  best.dodge =
    !p.safe &&
    p.dodges > 0 &&
    (gobs.some((q) => q.age > 0.7 && close(q, 15)) ||
      g.axes.some((m) => close(m, 26)) ||
      g.rings.some((w) => Math.abs(Math.hypot(p.x - w.x, p.y - w.y) - w.r - 10) < 12));
  // the special attack when many goblins or a boss are close
  best.power =
    g.who === 'plant'
      ? !g.power && !g.sprout
      : !g.power && (gobs.filter((q) => close(q, 70)).length > 4 || (!!boss && close(boss, 110)));
  return best;
}
