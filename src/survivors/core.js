// The rules of Jone's Survivors. No pictures or sounds here, so the rules can be checked without a browser.
export const TILE = 16,
  FW = 50 * TILE,
  FH = 36 * TILE,
  // the hero and the goblins stay inside the fences
  AREA = { l: 26, r: FW - 26, t: 84, b: FH - 34 },
  LEVEL = 60,
  HP = 7,
  SPEED = 82,
  REACH = 38,
  SWING = 0.55,
  HALF = 1.25, // half of the swing's width, in radians
  RISE = 0.7, // a goblin climbs out of the ground this long and can not hug yet
  SAFE = 1.1, // after a hug nobody can hurt the hero for this long
  MOST = 420;
export const FIELDS = [
  { x: 5, y: 9, w: 13, h: 8, crop: 'cabbage' },
  { x: 31, y: 10, w: 14, h: 7, crop: 'corn' },
  { x: 6, y: 23, w: 14, h: 8, crop: 'tomato' },
  { x: 32, y: 22, w: 12, h: 9, crop: 'cabbage' },
];
// round things nobody can walk through
export const SOLIDS = [
  { kind: 'scarecrow', x: 11.5 * TILE, y: 13 * TILE, r: 6 },
  { kind: 'scarecrow', x: 38 * TILE, y: 26.5 * TILE, r: 6 },
  { kind: 'torch', x: 21.5 * TILE, y: 12 * TILE, r: 4 },
  { kind: 'torch', x: 28.5 * TILE, y: 12 * TILE, r: 4 },
  { kind: 'torch', x: 21.5 * TILE, y: 25 * TILE, r: 4 },
  { kind: 'torch', x: 28.5 * TILE, y: 25 * TILE, r: 4 },
];
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
// goblins per second: a trickle first, a flood in the end
export const rate = (t) => 0.4 + 15 * Math.min(1, t / LEVEL) ** 2.2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Core {
  constructor(seed = 1) {
    this.r = rng(seed);
    this.p = { x: 25 * TILE, y: 18 * TILE, hp: HP, dir: 'down', walk: 0, moving: false, safe: 0, wait: 0 };
    this.gobs = [];
    this.t = 0;
    this.due = 1; // the first goblin comes at once
    this.kills = 0;
    this.state = 'play';
    this.events = [];
  }
  get left() {
    return Math.max(0, LEVEL - this.t);
  }
  spawn() {
    if (this.gobs.length >= MOST) return;
    const { p, r } = this;
    let x, y;
    // somewhere near the hero, but never right on top of the hero
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2,
        d = 105 + r() * 165;
      x = p.x + Math.cos(a) * d;
      y = p.y + Math.sin(a) * d * 0.8;
      if (x > AREA.l && x < AREA.r && y > AREA.t && y < AREA.b) break;
    }
    x = clamp(x, AREA.l, AREA.r);
    y = clamp(y, AREA.t, AREA.b);
    const g = { x, y, age: 0, v: 30 + r() * 16, walk: r() * 4, dir: 'down', kx: 0, ky: 0 };
    this.gobs.push(g);
    this.events.push({ t: 'spawn', x, y });
  }
  // i: { mx, my } from -1 to 1
  step(dt, i = {}) {
    if (this.state !== 'play') return;
    this.t += dt;
    this.due += rate(this.t) * dt;
    while (this.due >= 1) {
      this.due--;
      this.spawn();
    }
    this.move(dt, i.mx || 0, i.my || 0);
    this.goblins(dt);
    this.sword(dt);
    this.hugs(dt);
    if (this.state === 'play' && this.t >= LEVEL) {
      this.state = 'won';
      this.events.push({ t: 'won' });
    }
  }
  move(dt, mx, my) {
    const p = this.p,
      l = Math.hypot(mx, my);
    p.moving = l > 0.01;
    if (!p.moving) return;
    const k = 1 / Math.max(1, l);
    p.x += mx * k * SPEED * dt;
    p.y += my * k * SPEED * dt;
    p.walk += dt * 9;
    p.dir = Math.abs(mx) >= Math.abs(my) ? (mx < 0 ? 'left' : 'right') : my < 0 ? 'up' : 'down';
    this.keepIn(p, 5);
  }
  keepIn(o, r) {
    for (const s of SOLIDS) {
      const dx = o.x - s.x,
        dy = o.y - s.y,
        d = Math.hypot(dx, dy) || 0.01,
        m = s.r + r;
      if (d < m) {
        // a small step sideways, so nobody gets stuck behind it
        o.x = s.x + (dx / d) * m - (dy / d) * 0.4;
        o.y = s.y + (dy / d) * m + (dx / d) * 0.4;
      }
    }
    o.x = clamp(o.x, AREA.l, AREA.r);
    o.y = clamp(o.y, AREA.t, AREA.b);
  }
  goblins(dt) {
    const { p, gobs } = this,
      cell = 15,
      grid = new Map();
    for (const g of gobs) {
      g.age += dt;
      const k = Math.floor(g.x / cell) + Math.floor(g.y / cell) * 1000;
      g.cell = k;
      const list = grid.get(k);
      if (list) list.push(g);
      else grid.set(k, [g]);
    }
    for (const g of gobs) {
      if (g.age < RISE) continue;
      const dx = p.x - g.x,
        dy = p.y - g.y,
        d = Math.hypot(dx, dy) || 1;
      g.near = d < 46;
      if (d > 7) {
        g.x += (dx / d) * g.v * dt;
        g.y += (dy / d) * g.v * dt;
      }
      g.x += g.kx * dt;
      g.y += g.ky * dt;
      g.kx *= 1 - Math.min(1, dt * 7);
      g.ky *= 1 - Math.min(1, dt * 7);
      g.walk += dt * g.v * 0.17;
      g.dir = Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      // goblins push each other, so the crowd spreads out
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++)
          for (const o of grid.get(g.cell + i + j * 1000) || []) {
            if (o === g) continue;
            const ax = g.x - o.x,
              ay = g.y - o.y,
              q = Math.hypot(ax, ay);
            if (q >= 15) continue;
            const f = (15 - q) * 0.25;
            g.x += q ? (ax / q) * f : 0.3;
            g.y += q ? (ay / q) * f : 0;
          }
      this.keepIn(g, 4);
    }
  }
  nearest() {
    let best = null,
      bd = REACH;
    for (const g of this.gobs) {
      const d = Math.hypot(g.x - this.p.x, g.y - this.p.y);
      if (g.age >= RISE && d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }
  sword(dt) {
    const p = this.p;
    p.wait = Math.max(0, p.wait - dt);
    if (p.wait) return;
    const aim = this.nearest();
    if (!aim) return;
    p.wait = SWING;
    const a = Math.atan2(aim.y - p.y, aim.x - p.x);
    let hits = 0;
    this.gobs = this.gobs.filter((g) => {
      const dx = g.x - p.x,
        dy = g.y - p.y;
      if (g.age < RISE || Math.hypot(dx, dy) > REACH + 4 || (g !== aim && turn(Math.atan2(dy, dx), a) > HALF))
        return true;
      hits++;
      this.events.push({ t: 'kill', x: g.x, y: g.y, a: Math.atan2(dy, dx) });
      return false;
    });
    this.kills += hits;
    this.events.push({ t: 'swing', a, hits });
  }
  hugs(dt) {
    const p = this.p;
    p.safe = Math.max(0, p.safe - dt);
    if (p.safe) return;
    if (!this.gobs.some((g) => g.age >= RISE && Math.hypot(g.x - p.x, g.y - p.y) < 11)) return;
    p.hp--;
    p.safe = SAFE;
    this.events.push({ t: 'hug', hp: p.hp });
    // the hero shakes them off
    for (const g of this.gobs) {
      const dx = g.x - p.x,
        dy = g.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      if (d > 40) continue;
      g.kx = (dx / d) * 190;
      g.ky = (dy / d) * 190;
    }
    if (p.hp <= 0) {
      this.state = 'lost';
      this.events.push({ t: 'lost' });
    }
  }
}
