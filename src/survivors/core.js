// The rules of Jone's Survivors. No pictures or sounds here, so the rules can be checked without a browser.
export const TILE = 16,
  FW = 50 * TILE,
  FH = 36 * TILE,
  // the hero and the goblins stay inside the fences
  AREA = { l: 26, r: FW - 26, t: 84, b: FH - 34 },
  HP = 7,
  SPEED = 82,
  REACH = 38,
  SWING = 0.55,
  HALF = 1.25, // half of the swing's width, in radians
  RISE = 0.7, // a goblin climbs out of the ground this long and can not hug yet
  SAFE = 1.1, // after a hug nobody can hurt the hero for this long
  MOST = 420;
// The archer: weaker up close, but hits from far away.
export const BOW = {
  range: 150, // how far an arrow flies
  wait: 0.9, // seconds between shots
  speed: 330,
  pierce: 5, // goblins one arrow goes through
  fan: 0.17, // radians between arrows
};
// Bosses throw axes. They come every minute, and every time there are more of them.
export const BOSS = {
  every: 60,
  aim: 0.6, // a boss lifts the axe this long before it flies
  lock: 0.3, // and this long before it he stops following the hero, so a step aside helps
  far: 260,
  axe: 230, // speed of an axe
  hit: 2, // hearts one axe takes
  sword: 4, // a boss loses this much hp from one swing
  arrow: 2, // and this much from one arrow
  calm: 0.5, // this part of the goblins comes while new bosses are alive
  rest: 40, // but only for so many seconds
};
// hp grows by "more" every minute. axes: how many fly at once, fan: radians between them
export const BOSSES = {
  red: { hp: 75, more: 20, r: 13, v: 36, wait: 2, axes: 1, fan: 0, gems: 15, heal: 2 },
  purple: { hp: 220, more: 50, r: 20, v: 30, wait: 2.4, axes: 5, fan: 0.3, gems: 40, heal: 4 },
};
// 1st minute: one red. 2nd: two red. 3rd: two red and a purple giant. Then one more every minute, in turns
export const wave = (n) => ({ red: n < 4 ? Math.min(n, 2) : 1 + Math.floor(n / 2), purple: Math.floor((n - 1) / 2) });
export const HEROES = ['sword', 'bow'];
// Both heroes can learn the same skills. Some of them mean something else for a bow.
const FOR_BOW = {
  reach: { name: 'Stronger bow', about: 'Arrows fly 10% further and hit one more goblin' },
  wide: { name: 'More arrows', about: 'One more arrow with every shot' },
  fast: { about: 'Shoots 10% faster' },
};
export const skill = (k, who) => ({ ...SKILLS[k], ...(who === 'bow' && FOR_BOW[k]) });
// Skills last until the round ends.
export const SKILLS = {
  reach: { name: 'Longer sword', about: 'Reaches 10% further', max: 5 },
  fast: { name: 'Quick hands', about: 'Swings 10% faster', max: 6 },
  wide: { name: 'Wide swing', about: 'Hits more goblins at once', max: 4 },
  boots: { name: 'Good boots', about: 'Walk 6% faster', max: 5 },
  magnet: { name: 'Gem magnet', about: 'Pulls gems from further away', max: 5 },
  heart: { name: 'Big heart', about: 'One more heart, full right away', max: 3 },
  tough: { name: 'Thick shirt', about: 'Safe for longer after a hug', max: 4 },
};
// gems needed to get from this level to the next one
export const need = (lv) => lv * 4;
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
// goblins per second: calm first, a flood after two minutes, and it never stops growing
export const WAVE = { calm: 0.4, flood: 10, bend: 2.4, more: 0.04, full: 120 };
export const rate = (t, lv = 1) => {
  const k = t / WAVE.full;
  return (WAVE.calm + WAVE.flood * (k < 1 ? k ** WAVE.bend : k)) * Math.min(3, 1 + (lv - 1) * WAVE.more);
};
// after 3:30 new goblins need two hits, and one more every two and a half minutes
export const tough = (t) => 1 + Math.max(0, Math.floor((t - 60) / 150));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Core {
  constructor(seed = 1, who = 'sword') {
    this.who = HEROES.includes(who) ? who : 'sword';
    this.arrows = [];
    this.axes = []; // thrown by the boss
    this.food = []; // hearts the boss leaves behind
    this.waves = 0; // how many times bosses have come
    this.beaten = 0;
    this.r = rng(seed);
    // every round starts from level 1 without skills. The other games keep skills, this one does not
    this.skills = {};
    for (const k in SKILLS) this.skills[k] = 0;
    this.lv = 1;
    this.xp = 0;
    this.picks = 0; // level-ups waiting for a choice
    this.offer = [];
    this.gems = [];
    this.p = { x: 25 * TILE, y: 18 * TILE, hp: this.hearts, dir: 'down', walk: 0, moving: false, safe: 0, wait: 0 };
    this.gobs = [];
    this.t = 0;
    this.due = 1; // the first goblin comes at once
    this.kills = 0;
    this.state = 'play';
    this.events = [];
  }
  get bosses() {
    return this.gobs.filter((g) => g.boss);
  }
  get hearts() {
    return HP + this.skills.heart;
  }
  // the sword's length, or how far an arrow flies
  get reach() {
    return (this.who === 'bow' ? BOW.range : REACH) * (1 + this.skills.reach * 0.1);
  }
  get half() {
    return HALF + this.skills.wide * 0.45;
  }
  get pull() {
    return 30 + this.skills.magnet * 14;
  }
  gain(n) {
    this.xp += n;
    while (this.xp >= need(this.lv)) {
      this.xp -= need(this.lv);
      this.lv++;
      this.picks++;
      this.events.push({ t: 'level' });
    }
    this.deal();
  }
  // three different skills that still have room
  deal() {
    if (!this.picks || this.offer.length) return;
    const free = Object.keys(SKILLS).filter((k) => this.skills[k] < SKILLS[k].max);
    while (free.length && this.offer.length < 3) this.offer.push(free.splice(Math.floor(this.r() * free.length), 1)[0]);
    if (!this.offer.length) this.picks = 0;
  }
  pick(k) {
    if (!this.picks || !this.offer.includes(k)) return false;
    this.skills[k]++;
    if (k === 'heart' && this.p.hp > 0) this.p.hp++;
    this.p.safe = Math.max(this.p.safe, 0.5); // a moment to look around again
    this.picks--;
    this.offer = [];
    this.deal();
    return true;
  }
  collect(dt) {
    const p = this.p;
    let got = 0;
    this.gems = this.gems.filter((m) => {
      m.t += dt;
      const dx = p.x - m.x,
        dy = p.y - m.y,
        d = Math.hypot(dx, dy);
      if (m.t < 0.25) return true;
      if (d < 9) {
        got += m.n;
        return false;
      }
      if (d < this.pull) m.fly = true;
      if (m.fly) {
        // faster and faster, so nobody can outrun a gem
        m.v = (m.v || 60) + 420 * dt;
        const s = Math.min(d, m.v * dt);
        m.x += (dx / d) * s;
        m.y += (dy / d) * s;
      }
      return true;
    });
    this.food = this.food.filter((f) => {
      f.t += dt;
      if (f.t < 0.4 || Math.hypot(p.x - f.x, p.y - f.y) > 16) return true;
      p.hp = Math.min(this.hearts, p.hp + f.n);
      this.events.push({ t: 'heal' });
      return false;
    });
    if (!got) return;
    this.events.push({ t: 'gem', n: got });
    this.gain(got);
  }
  gem(x, y) {
    let n = 1;
    // in a long round old gems melt into the new ones, so there are never too many
    if (this.gems.length >= 300) n += this.gems.shift().n;
    this.gems.push({ x, y, t: 0, n });
  }
  // somewhere near the hero, but never right on top of the hero
  place() {
    const { p, r } = this;
    let x, y;
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2,
        d = 105 + r() * 165;
      x = p.x + Math.cos(a) * d;
      y = p.y + Math.sin(a) * d * 0.8;
      if (x > AREA.l && x < AREA.r && y > AREA.t && y < AREA.b) break;
    }
    x = clamp(x, AREA.l, AREA.r);
    y = clamp(y, AREA.t, AREA.b);
    return { x, y };
  }
  spawn() {
    if (this.gobs.length >= MOST) return;
    const { x, y } = this.place(),
      // slowly faster, but a hero with good boots can always run away
      v = Math.min(74, 30 + this.r() * 16 + Math.min(18, this.lv - 1) + Math.max(0, this.t - 120) / 12);
    this.gobs.push({ x, y, age: 0, v, r: 0, hp: tough(this.t), walk: this.r() * 4, dir: 'down', kx: 0, ky: 0 });
    this.events.push({ t: 'spawn', x, y });
  }
  spawnWave() {
    const all = wave(++this.waves);
    for (const kind in all) for (let i = 0; i < all[kind]; i++) this.spawnBoss(kind);
    this.events.push({ t: 'wave', ...all });
  }
  spawnBoss(kind) {
    const { x, y } = this.place(),
      b = BOSSES[kind],
      hp = b.hp + b.more * Math.max(0, this.waves - (kind === 'purple' ? 3 : 1));
    this.gobs.push({
      x,
      y,
      age: 0,
      v: b.v,
      r: b.r,
      walk: 0,
      dir: 'down',
      kx: 0,
      ky: 0,
      boss: kind,
      hp,
      full: hp,
      wait: b.wait * (0.6 + this.r() * 0.6), // so they do not all throw together
      hurt: 0,
    });
    this.events.push({ t: 'boss', x, y });
  }
  // i: { mx, my } from -1 to 1
  step(dt, i = {}) {
    if (this.state !== 'play') return;
    this.t += dt;
    const fresh = this.waves && this.t < this.waves * BOSS.every + BOSS.rest && this.bosses.length;
    this.due += rate(this.t, this.lv) * (fresh ? BOSS.calm : 1) * dt;
    while (this.due >= 1) {
      this.due--;
      this.spawn();
    }
    if (this.t >= BOSS.every * (this.waves + 1)) this.spawnWave();
    this.move(dt, i.mx || 0, i.my || 0);
    this.goblins(dt);
    this.attack(dt);
    this.fly(dt);
    this.collect(dt);
    this.throwing(dt);
    this.hugs(dt);
  }
  // the boss stops, lifts an axe and throws it at the hero.
  throwing(dt) {
    const p = this.p;
    for (const b of this.gobs) {
      if (!b.boss || b.age < RISE) continue;
      b.hurt = Math.max(0, b.hurt - dt);
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (b.wait > BOSS.aim || d < BOSS.far) b.wait -= dt;
      b.aims = b.wait < BOSS.aim && d < BOSS.far;
      if (b.wait > BOSS.lock || b.mark === undefined) b.mark = Math.atan2(p.y - b.y, p.x - b.x);
      if (b.wait > 0) continue;
      const { wait, axes, fan } = BOSSES[b.boss];
      b.wait = wait;
      b.aims = false;
      const a = b.mark;
      for (let i = 0; i < axes; i++) this.axes.push({ x: b.x, y: b.y, a: a + (i - (axes - 1) / 2) * fan, t: 0 });
      this.events.push({ t: 'throw' });
    }
    for (const m of this.axes) {
      m.t += dt;
      m.x += Math.cos(m.a) * BOSS.axe * dt;
      m.y += Math.sin(m.a) * BOSS.axe * dt;
    }
    this.axes = this.axes.filter((m) => {
      if (!p.safe && Math.hypot(m.x - p.x, m.y - p.y) < 11) {
        this.hurt('axe', BOSS.hit);
        return false;
      }
      return m.t < 4 && m.x > 0 && m.x < FW && m.y > AREA.t - 30 && m.y < FH;
    });
  }
  move(dt, mx, my) {
    const p = this.p,
      l = Math.hypot(mx, my);
    p.moving = l > 0.01;
    if (!p.moving) return;
    const k = (SPEED * (1 + this.skills.boots * 0.06)) / Math.max(1, l);
    p.x += mx * k * dt;
    p.y += my * k * dt;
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
      grid = new Map(),
      bosses = gobs.filter((g) => g.boss);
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
      if (d > 7 && !g.aims) {
        g.x += (dx / d) * g.v * dt;
        g.y += (dy / d) * g.v * dt;
      }
      g.x += g.kx * dt;
      g.y += g.ky * dt;
      g.kx *= 1 - Math.min(1, dt * 7);
      g.ky *= 1 - Math.min(1, dt * 7);
      g.walk += dt * g.v * 0.17;
      g.dir = Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      if (g.boss) {
        // two bosses do not stand in the same place
        for (const b of bosses) {
          if (b === g) continue;
          const ax = g.x - b.x,
            ay = g.y - b.y,
            q = Math.hypot(ax, ay),
            f = (b.r + g.r + 6 - q) / 2;
          if (f <= 0) continue;
          g.x += q ? (ax / q) * f : f;
          g.y += q ? (ay / q) * f : 0;
        }
        this.keepIn(g, 9);
        continue;
      }
      // everybody makes room for the boss
      for (const b of bosses) {
        const ax = g.x - b.x,
          ay = g.y - b.y,
          q = Math.hypot(ax, ay) || 1;
        if (q > b.r + 9) continue;
        g.x = b.x + (ax / q) * (b.r + 9);
        g.y = b.y + (ay / q) * (b.r + 9);
      }
      // goblins push each other, so the crowd spreads out
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++)
          for (const o of grid.get(g.cell + i + j * 1000) || []) {
            if (o === g || o.boss) continue;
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
      bd = this.reach;
    for (const g of this.gobs) {
      const d = Math.hypot(g.x - this.p.x, g.y - this.p.y) - g.r;
      if (g.age >= RISE && d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }
  attack(dt) {
    const p = this.p;
    p.wait = Math.max(0, p.wait - dt);
    if (p.wait) return;
    const aim = this.nearest();
    if (!aim) return;
    p.wait = (this.who === 'bow' ? BOW.wait : SWING) * 0.9 ** this.skills.fast;
    const a = Math.atan2(aim.y - p.y, aim.x - p.x);
    if (this.who === 'bow') return this.shoot(a);
    this.gobs = this.gobs.filter((g) => {
      const dx = g.x - p.x,
        dy = g.y - p.y;
      if (
        g.age < RISE ||
        Math.hypot(dx, dy) - g.r > this.reach + 4 ||
        (g !== aim && turn(Math.atan2(dy, dx), a) > this.half)
      )
        return true;
      return !this.strike(g, Math.atan2(dy, dx));
    });
    this.events.push({ t: 'swing', a });
  }
  // one hit: beats a goblin, but a boss needs many. True when it is beaten
  strike(g, a) {
    g.hp -= g.boss ? (this.who === 'bow' ? BOSS.arrow : BOSS.sword) : 1;
    if (g.hp > 0) {
      g.hurt = 0.12;
      this.events.push({ t: 'clang', x: g.x, y: g.y });
      return false;
    }
    this.kills++;
    this.events.push({ t: g.boss ? 'bossdown' : 'kill', x: g.x, y: g.y, a });
    if (!g.boss) this.gem(g.x, g.y);
    else {
      const { gems, heal } = BOSSES[g.boss];
      this.beaten++;
      this.food.push({ x: g.x, y: g.y, t: 0, n: heal });
      for (let i = 0; i < gems; i++) {
        const q = (i / gems) * Math.PI * 2,
          far = 16 + (i % 3) * 7;
        this.gem(g.x + Math.cos(q) * far, g.y + Math.sin(q) * far * 0.8);
      }
    }
    return true;
  }
  shoot(aim) {
    const n = 1 + this.skills.wide;
    for (let i = 0; i < n; i++)
      this.arrows.push({
        x: this.p.x,
        y: this.p.y,
        was: [],
        a: aim + (i - (n - 1) / 2) * BOW.fan,
        far: this.reach + 12,
        hits: BOW.pierce + this.skills.reach,
      });
    this.events.push({ t: 'shoot', a: aim });
  }
  fly(dt) {
    if (!this.arrows.length) return;
    const s = BOW.speed * dt;
    for (const m of this.arrows) {
      m.x += Math.cos(m.a) * s;
      m.y += Math.sin(m.a) * s;
      m.far -= s;
      this.gobs = this.gobs.filter((g) => {
        if (m.hits <= 0 || g.age < RISE || m.was.includes(g) || Math.hypot(g.x - m.x, g.y - m.y) - g.r > 9) return true;
        m.hits--;
        m.was.push(g); // one arrow hits the same goblin only once
        return !this.strike(g, m.a);
      });
    }
    this.arrows = this.arrows.filter(
      (m) => m.hits > 0 && m.far > 0 && m.x > 0 && m.x < FW && m.y > AREA.t - 20 && m.y < FH,
    );
  }
  hugs(dt) {
    const p = this.p;
    p.safe = Math.max(0, p.safe - dt);
    if (p.safe) return;
    if (!this.gobs.some((g) => g.age >= RISE && Math.hypot(g.x - p.x, g.y - p.y) - g.r < 11)) return;
    this.hurt('hug');
  }
  hurt(by, n = 1) {
    const p = this.p;
    p.hp = Math.max(0, p.hp - n);
    p.safe = SAFE + this.skills.tough * 0.3;
    this.events.push({ t: 'hug', by });
    // the hero shakes them off
    for (const g of this.gobs) {
      const dx = g.x - p.x,
        dy = g.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      if (d > 40 || g.boss) continue;
      g.kx = (dx / d) * 190;
      g.ky = (dy / d) * 190;
    }
    if (p.hp <= 0) {
      this.state = 'lost';
      this.events.push({ t: 'lost', by });
    }
  }
}
