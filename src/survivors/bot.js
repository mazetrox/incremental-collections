// Plays by itself: tries a few directions and walks where the fewest goblins will be. Used by the checks and behind the menu.
import { AREA } from './core.js';
export function bot(g) {
  const p = g.p,
    cx = (AREA.l + AREA.r) / 2,
    cy = (AREA.t + AREA.b) / 2;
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
        const d = Math.hypot(q.x - x, q.y - y);
        if (d < 60) bad += (18 / (d + 5)) ** 2;
      }
      bad += Math.hypot(x - cx, (y - cy) * 1.4) / 900;
    }
    if (bad < low) {
      low = bad;
      best = { mx, my };
    }
  }
  return best;
}
