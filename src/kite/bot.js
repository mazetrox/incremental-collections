// A simple player: runs in a circle, waits for a good pack, then Singularity, Root, Meteor. greed = how many enemies it waits for.
import { NANOS, R, ROCKS, SKILLS } from './core.js';
const WANT = [
  'big',
  'over',
  'corpse',
  'leech',
  'twice',
  'cluster',
  'fire',
  'nova5',
  'rapid',
  'boom',
  'arc',
  'split',
  'bounce',
  'charged',
  'shatter',
];
export const BOLTS = [
  'rapid',
  'boom',
  'split',
  'bounce',
  'charged',
  ...WANT.filter((q) => !['rapid', 'boom', 'split', 'bounce', 'charged'].includes(q)),
];
export class Bot {
  constructor(greed = 25) {
    this.greed = greed;
    this.dir = 1;
    this.think = 0;
    this.want = WANT;
    this.m = { x: 1, y: 0 };
  }
  play(g, dt) {
    while (g.picks > 0) {
      const o = g.offer();
      if (!o.length) break;
      o.sort((a, b) => this.want.indexOf(a.id) - this.want.indexOf(b.id));
      g.pick(o[0].id);
    }
    this.think -= dt;
    if (this.think > 0) return this.m;
    this.think = 0.1;
    const p = g.p;
    g.grid();
    this.run = false;
    let bx = 0,
      by = 0,
      best = 0,
      close = 0,
      ni = -1,
      nd = 1e9,
      sx = 0,
      sy = 0,
      si = -1,
      sd = 1e9;
    for (let i = 0; i < g.n; i++) {
      const dx = g.x[i] - p.x,
        dy = g.y[i] - p.y,
        d = Math.hypot(dx, dy) || 0.1;
      if (g.awake[i]) {
        if (d < nd) {
          nd = d;
          ni = i;
        }
        if (d < 7) close++;
        if (d < 14) {
          const w = g.root[i] > 0 ? 0.3 : 1;
          sx -= (dx / d / d) * w;
          sy -= (dy / d / d) * w;
        }
      } else if (d < sd) {
        sd = d;
        si = i;
      }
    }
    for (let k = 0; k < 14; k++) {
      const i = (Math.random() * g.n) | 0;
      if (i >= g.n || !g.awake[i]) continue;
      const d = Math.hypot(g.x[i] - p.x, g.y[i] - p.y);
      if (d > 26) continue;
      const c = g.count(g.x[i], g.y[i], NANOS[2].r * g.size * 0.85);
      if (c > best) {
        best = c;
        bx = g.x[i];
        by = g.y[i];
      }
    }
    this.run = nd < 3.5 || close > 6;
    const want = Math.min(this.greed, this.greed * 0.4 + g.t * 0.15);
    if (nd < 5 && best > 5 && g.cd[3] <= 0) g.cast(3, p.x + (bx - p.x) * 0.6, p.y + (by - p.y) * 0.6);
    else if (close > 9 && g.p.nano > 22)
      g.cast(1, p.x - (sx / (Math.hypot(sx, sy) || 1)) * 4, p.y - (sy / (Math.hypot(sx, sy) || 1)) * 4);
    else if (this.nova && best >= 14 && p.nano > 22)
      g.cast(1, bx, by); // spams Nova instead of saving for the big one
    else if (best >= want * 0.6 && g.train > want && g.cd[4] <= 0 && p.nano > 64) g.cast(4, bx, by);
    else if (g.holes[0] && g.holes[0].t < 1.5) g.cast(2, g.holes[0].x, g.holes[0].y);
    else if ((best >= want || (g.boss != null && g.cd[4] > 2)) && p.nano > 34 && !g.holes.length) g.cast(2, bx, by);
    else if (ni >= 0 && nd < 26 && p.nano > 12) {
      const q = g.boss != null && Math.hypot(g.x[g.boss] - p.x, g.y[g.boss] - p.y) < 30 ? g.boss : ni;
      g.cast(0, g.x[q], g.y[q]);
    } else if (si >= 0 && sd < 34 && g.train < this.greed * 1.6 && p.nano > 60) g.cast(0, g.x[si], g.y[si]);
    // run round the middle, lean away from what is close, go and fetch packs when nobody follows
    const l = Math.hypot(p.x, p.y) || 1,
      ring = 42,
      ox = p.x / l,
      oy = p.y / l;
    let mx = -oy * this.dir + (ox * (ring - l)) / 14,
      my = ox * this.dir + (oy * (ring - l)) / 14;
    mx += sx * 2.2;
    my += sy * 2.2;
    if (g.train < 12 && si >= 0) {
      mx = g.x[si] - p.x;
      my = g.y[si] - p.y;
      if (sd < 13) mx = my = 0;
    }
    for (const o of g.orbs) {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < 16 && p.hp < g.maxHp * 0.8) {
        mx += (o.x - p.x) / d;
        my += (o.y - p.y) / d;
      }
    }
    for (const o of ROCKS) {
      const dx = p.x - o.x,
        dy = p.y - o.y,
        d = Math.hypot(dx, dy);
      if (d < o.r + 4) {
        mx += (dx / d) * 1.2 - (dy / d) * 0.6 * this.dir;
        my += (dy / d) * 1.2 + (dx / d) * 0.6 * this.dir;
      }
    }
    const q = Math.hypot(mx, my) || 1;
    this.m = { x: mx / q, y: my / q };
    return this.m;
  }
}
