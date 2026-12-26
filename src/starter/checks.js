// Checks of this game's own rules. npm test runs them. ok(what, true or false)
import { FRESH, Game, H, W } from './core.js';

export default function checks(ok) {
  const g = new Game();
  // walks to the nearest crystal and hits
  const play = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      const near = g.crystals.reduce((a, c) =>
        Math.hypot(c.x - g.p.x, c.y - g.p.y) < Math.hypot(a.x - g.p.x, a.y - g.p.y) ? c : a,
      );
      const d = Math.hypot(near.x - g.p.x, near.y - g.p.y) || 1;
      const walk = d > 40 ? { x: (near.x - g.p.x) / d, y: (near.y - g.p.y) / d } : { x: 0, y: 0 };
      g.step(1 / 30, { walk, hitting: true });
      while (g.perks.owed) g.perks.take(g.perks.deal()[0].id);
    }
  };
  play(30);
  ok('crystals break and pay', g.money > 0);
  ok('the first skill comes within half a minute', g.perks.total > 0);
  play(270);
  ok(`five minutes gets past the first field (field ${g.field})`, g.field > 1);
  ok('the player stays on the field', g.p.x >= 0 && g.p.x <= W && g.p.y >= 0 && g.p.y <= H);
  const idle = new Game(structuredClone(FRESH));
  for (let i = 0; i < 100; i++) idle.step(0.1);
  ok('nothing happens without the player', idle.money === 0);
}
