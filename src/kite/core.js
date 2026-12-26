// Kite the Swarm: the rules. No graphics here, so it also runs in Node for checks and bots.
export const R = 85,
  CAP = 1500,
  BOSS_AT = 200;
export const SPRINT = { fast: 1.5, drain: 100 / 3, back: 20, wait: 0.7, again: 25 }; // 3 seconds of sprint, about 6 to refill
export const TYPES = [
  { id: 'crawler', name: 'Crawler', hp: 100, speed: 4.7, r: 0.55, dmg: 7, pay: 1, acc: 6 },
  { id: 'runner', name: 'Runner', hp: 60, speed: 8.6, r: 0.45, dmg: 5, pay: 2, acc: 1.7 },
  { id: 'spitter', name: 'Spitter', hp: 150, speed: 4.4, r: 0.65, dmg: 14, pay: 3, acc: 5 },
  { id: 'boss', name: 'The Rockfather', hp: 100 * 185, speed: 5.4, r: 3, dmg: 24, pay: 250, acc: 2.5 },
];
export const NANOS = [
  {
    id: 'bolt',
    name: 'Bolt',
    key: '1',
    cost: 2,
    cd: 0.26,
    cast: 0,
    about: 'Cheap shot. Wakes a pack and makes it chase you.',
  },
  {
    id: 'nova',
    name: 'Nova',
    key: '2',
    cost: 22,
    cd: 1.6,
    cast: 0.15,
    r: 7.5,
    dmg: 1.5,
    speed: 42,
    about: 'A ball that flies to your cursor and blows up there. Throws them back.',
  },
  {
    id: 'meteor',
    name: 'Meteor',
    key: '3',
    cost: 34,
    cd: 2.2,
    cast: 0.8,
    r: 8.5,
    dmg: 4.2,
    about: 'Slow cast, giant hit. You run at half speed while casting.',
  },
  {
    id: 'root',
    name: 'Root',
    key: '4',
    cost: 14,
    cd: 5,
    cast: 0,
    r: 10,
    about: 'Freezes a group to the ground, then slows it.',
  },
  {
    id: 'hole',
    name: 'Singularity',
    key: '5',
    cost: 28,
    cd: 9,
    cast: 0.15,
    r: 17,
    about: 'Sucks everyone into one spot, ready for the Meteor.',
  },
];
export const SKILLS = [
  { id: 'over', name: 'Overload', max: 999, text: (l) => `All your nanos do ${30 * l}% more damage` },
  { id: 'big', name: 'Bigger blasts', max: 4, text: (l) => `Every blast is ${15 * l}% wider` },
  {
    id: 'corpse',
    name: 'Exploding corpses',
    max: 3,
    text: (l) => `${[14, 24, 34][l - 1]}% of the enemies you kill blow up`,
  },
  {
    id: 'arc',
    name: 'Chain lightning',
    max: 3,
    text: (l) => `Nova and Meteor jump to ${8 * l} more enemies outside the blast`,
  },
  { id: 'fire', name: 'Burning ground', max: 3, text: (l) => `Nova and Meteor leave fire for ${2 + l} seconds` },
  {
    id: 'twice',
    name: 'Double cast',
    max: 3,
    text: (l) => `${18 * l}% chance that Nova or Meteor hits twice, for free`,
  },
  { id: 'cluster', name: 'Meteor shower', max: 3, text: (l) => `${2 * l} small meteors land around the big one` },
  {
    id: 'leech',
    name: 'Nano leech',
    max: 3,
    text: (l) => `Every kill gives back ${(0.25 * l).toFixed(2).replace(/0$/, '')} nano`,
  },
  { id: 'shatter', name: 'Shatter', max: 3, text: (l) => `Frozen enemies take ${50 * l}% more damage` },
  {
    id: 'nova5',
    name: 'Collapse',
    max: 3,
    text: (l) => `Singularity ends in an explosion, ${60 * l}% as strong as a Meteor`,
  },
];
SKILLS.push(
  { id: 'rapid', name: 'Rapid fire', max: 5, text: (l) => `Bolts fire ${30 * l}% faster and each one costs less nano` },
  {
    id: 'boom',
    name: 'Explosive bolts',
    max: 5,
    text: (l) => `Bolts explode ${(1.7 + l * 0.9).toFixed(1)} m wide instead of 1.7 m`,
  },
  { id: 'split', name: 'Split bolt', max: 3, text: (l) => `Every shot fires ${1 + l} bolts` },
  {
    id: 'bounce',
    name: 'Bouncing bolts',
    max: 3,
    text: (l) => `A bolt jumps on to ${l} more enem${l > 1 ? 'ies' : 'y'} and explodes again`,
  },
  {
    id: 'charged',
    name: 'Charged bolt',
    max: 3,
    text: (l) => `Every ${[8, 6, 4][l - 1]}th shot is a big one: a 5 m blast with 3x damage`,
  },
);
export const UPS = [
  {
    id: 'dmg',
    name: 'Nuke damage',
    base: 150,
    grow: 1.42,
    max: 999,
    text: (n, p = 0) => `${fmt(100 * 1.22 ** n * bonus(p).dmg)} base damage`,
  },
  { id: 'pool', name: 'Nano pool', base: 120, grow: 1.5, max: 20, text: (n) => `${100 + 15 * n} nano` },
  {
    id: 'regen',
    name: 'Nano regen',
    base: 170,
    grow: 1.6,
    max: 20,
    text: (n) => `${(8 * (1 + 0.12 * n)).toFixed(1)} nano per second`,
  },
  {
    id: 'cast',
    name: 'Cast speed',
    base: 200,
    grow: 1.7,
    max: 12,
    text: (n) => `${Math.round((1 - 0.93 ** n) * 100)}% faster casts and cooldowns`,
  },
  { id: 'size', name: 'Blast size', base: 220, grow: 1.8, max: 12, text: (n) => `${n * 5}% wider blasts` },
  {
    id: 'hp',
    name: 'Body armour',
    base: 120,
    grow: 1.5,
    max: 30,
    text: (n, p = 0) => `${fmt(Math.round((100 + 20 * n) * bonus(p).hp))} health`,
  },
  {
    id: 'boots',
    name: 'Running boots',
    base: 200,
    grow: 1.9,
    max: 8,
    text: (n) => `${(7.4 * (1 + 0.025 * n)).toFixed(1)} m/s`,
  },
  { id: 'pay', name: 'Bounty', base: 250, grow: 1.75, max: 40, text: (n) => `${n * 15}% more credits` },
];
const NAMES = [
  '',
  'K',
  ' million',
  ' billion',
  ' trillion',
  ' quadrillion',
  ' quintillion',
  ' sextillion',
  ' septillion',
  ' octillion',
];
export function fmt(v) {
  v = Math.floor(v);
  if (v < 1e4) return v.toLocaleString('en-US');
  const k = Math.min(NAMES.length - 1, Math.floor(Math.log10(v) / 3 + 1e-9)),
    q = v / 1000 ** k;
  return (q < 10 ? q.toFixed(2) : q < 100 ? q.toFixed(1) : Math.floor(q)) + NAMES[k];
}
export const zero = (list) => Object.fromEntries(list.map((q) => [q.id, 0]));
export const upCost = (u, n) => Math.floor(u.base * u.grow ** n);
export const multFor = (k) => (k < 2 ? 1 : 1 + 0.32 * (k - 1) ** 0.62);
export const levelInfo = (lv) => ({
  hp: 2.75 ** (lv - 1),
  pay: 2.5 ** (lv - 1),
  xp: 1.5 ** (lv - 1),
  crowd: 1 + 0.16 * (lv - 1),
  hurt: 1.22 ** (lv - 1),
});
// Power and skills stay for good, so each pick costs more. Higher levels give more power per kill.
export const xpFor = (l) => Math.round(390 * 1.26 ** (l - 1) * Math.min(1, (l + 1) / 6));
export function rng(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ---- prestige: levels, credits and upgrades start over, everything else stays, and these bonuses are for good ----
export const PRESTIGE = { first: 10, last: 15, dmg: 2, hp: 1.25, pay: 1.5, xp: 1.5 };
export const bonus = (p) => ({
  dmg: PRESTIGE.dmg ** p,
  hp: PRESTIGE.hp ** p,
  pay: PRESTIGE.pay ** p,
  xp: PRESTIGE.xp ** p,
});
// the level to clear before the next prestige: one more each time, but never past the wall at 15
export const prestigeAt = (p) => Math.min(PRESTIGE.first + p, PRESTIGE.last);
export const canPrestige = (save) => save.top > prestigeAt(save.prestige);
export function prestige(save) {
  if (!canPrestige(save)) return false;
  save.high = Math.max(save.high, save.top);
  save.prestige++;
  save.credits = 0;
  save.ups = zero(UPS);
  save.level = save.top = 1;
  return true;
}
// Reads a save from any version. What an old one does not have gets the value it starts with.
export function openSave(old) {
  const save = {
    credits: 0,
    ups: {},
    skills: {},
    lv: 1,
    xp: 0,
    picks: 0,
    level: 1,
    top: 1, // the highest open level in this prestige
    high: 1, // and the highest ever
    prestige: 0,
    best: 0,
    runs: 0,
    tips: 0,
    shake: 100,
    glow: true,
    ...old,
  };
  save.ups = { ...zero(UPS), ...save.ups };
  save.skills = { ...zero(SKILLS), ...save.skills };
  save.high = Math.max(save.high, save.top);
  return save;
}
const F = () => new Float32Array(CAP),
  CELL = 2,
  G = Math.ceil(((R + 4) * 2) / CELL),
  HALF = (G * CELL) / 2;
const cellOf = (v) => Math.max(0, Math.min(G - 1, ((v + HALF) / CELL) | 0));

// Rocks stand in the same places every run, so you can learn the good circles.
export const ROCKS = (() => {
  const f = rng(77),
    out = [];
  for (let k = 0; k < 900 && out.length < 17; k++) {
    const a = f() * 6.283,
      d = 16 + Math.sqrt(f()) * 60,
      q = { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 1.6 + f() * f() * 2.8 };
    if (out.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > o.r + q.r + 11)) out.push(q);
  }
  return out;
})();

export class Core {
  constructor({
    level = 1,
    ups = {},
    skills = {},
    lv = 1,
    xp = 0,
    picks = 0,
    prestige = 0,
    seed = (Math.random() * 2 ** 31) | 0,
  } = {}) {
    this.rand = rng(seed);
    this.level = level;
    this.info = levelInfo(level);
    this.bonus = bonus(prestige);
    this.ups = { ...zero(UPS), ...ups };
    this.skills = { ...zero(SKILLS), ...skills };
    this.t = 0;
    this.n = 0;
    this.events = [];
    this.jobs = [];
    this.fires = [];
    this.holes = [];
    this.orbs = [];
    this.casts = [];
    this.packs = [];
    this.over = null;
    this.credits = 0;
    this.kills = 0;
    this.best = 0;
    this.bestHit = 0;
    this.xp = xp;
    this.lv = lv;
    this.picks = picks;
    this.train = 0;
    this.spawnT = 0;
    this.orbN = 0;
    this.dealt = 0;
    this.type = new Uint8Array(CAP);
    this.awake = new Uint8Array(CAP);
    this.dead = new Uint8Array(CAP);
    this.pack = new Int32Array(CAP);
    this.num = {};
    for (const k of ['x', 'y', 'vx', 'vy', 'kx', 'ky', 'hp', 'mhp', 'root', 'slow', 'atk', 'flash', 'ph'])
      this.num[k] = this[k] = F();
    this.head = new Int32Array(G * G);
    this.next = new Int32Array(CAP);
    this.cd = NANOS.map(() => 0);
    this.casting = null;
    this.queued = null;
    this.bossIn = false;
    this.boss = null;
    this.stats();
    this.p = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: this.maxHp,
      nano: this.maxNano,
      hurtT: 9,
      face: 0,
      stamina: 100,
      tired: false,
      rest: 0,
      sprint: false,
    };
    for (let i = 0; i < 9; i++) this.spawnPack(22 + i * 6);
    this.grid();
  }
  stats() {
    const u = this.ups,
      s = this.skills;
    this.dmg = 100 * 1.22 ** u.dmg * (1 + 0.3 * s.over) * this.bonus.dmg;
    this.maxNano = 100 + 15 * u.pool;
    this.regen = 8 * (1 + 0.12 * u.regen);
    this.haste = 0.93 ** u.cast;
    this.size = (1 + 0.05 * u.size) * (1 + 0.15 * s.big);
    this.maxHp = Math.round((100 + 20 * u.hp) * this.bonus.hp);
    this.speed = 7.4 * (1 + 0.025 * u.boots);
    this.payMul = this.info.pay * (1 + 0.15 * u.pay) * this.bonus.pay;
  }
  costOf(n) {
    return NANOS[n].cost / (n ? 1 : 1 + 0.3 * this.skills.rapid);
  }
  cdOf(n) {
    return (NANOS[n].cd * this.haste) / (n ? 1 : 1 + 0.3 * this.skills.rapid);
  }
  get bossHp() {
    return this.boss == null ? 0 : Math.max(0, this.hp[this.boss] / this.mhp[this.boss]);
  }
  crowd() {
    return Math.min(CAP - 120, (150 + this.t * 1.7) * this.info.crowd);
  }
  add(type, x, y, pack, awake) {
    if (this.n >= CAP) return -1;
    const i = this.n++,
      T = TYPES[type];
    for (const k in this.num) this.num[k][i] = 0;
    this.type[i] = type;
    this.dead[i] = 0;
    this.awake[i] = awake ? 1 : 0;
    this.pack[i] = pack;
    this.x[i] = x;
    this.y[i] = y;
    this.ph[i] = this.rand() * 6.28;
    this.hp[i] = this.mhp[i] = T.hp * this.info.hp * (1 + this.t / 150);
    return i;
  }
  spawnPack(min = 40) {
    const f = this.rand,
      P = this.p || { x: 0, y: 0 };
    let x = 0,
      y = 0;
    for (let k = 0; k < 30; k++) {
      const a = f() * 6.283,
        d = Math.sqrt(f()) * (R - 8);
      x = Math.cos(a) * d;
      y = Math.sin(a) * d;
      if (Math.hypot(x - P.x, y - P.y) > min && ROCKS.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + 3)) break;
    }
    const n = Math.round((11 + f() * 9 + this.t * 0.07) * Math.sqrt(this.info.crowd)),
      kind = f(),
      id = this.packs.length;
    this.packs.push({ awake: false, hunt: this.t + 35 + f() * 40 });
    const run = this.t > 25 || this.level > 1 ? 0.3 : 0,
      spit = this.t > 55 || this.level > 1 ? 0.2 : 0;
    for (let i = 0; i < n; i++) {
      const a = f() * 6.283,
        d = Math.sqrt(f()) * (1.5 + Math.sqrt(n) * 0.62),
        q = f();
      let ty = 0;
      if (kind < run) ty = q < 0.75 ? 1 : 0;
      else if (kind < run + spit) ty = q < 0.3 ? 2 : 0;
      else ty = q < run * 0.25 ? 1 : 0;
      this.add(ty, x + Math.cos(a) * d, y + Math.sin(a) * d, id, false);
    }
  }
  wake(pk) {
    const q = this.packs[pk];
    if (!q || q.awake) return;
    q.awake = true;
    let x = 0,
      y = 0,
      c = 0;
    for (let i = 0; i < this.n; i++)
      if (this.pack[i] === pk) {
        this.awake[i] = 1;
        x += this.x[i];
        y += this.y[i];
        c++;
      }
    if (c) this.events.push({ t: 'wake', x: x / c, y: y / c, n: c });
  }
  grid() {
    this.head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      const c = cellOf(this.y[i]) * G + cellOf(this.x[i]);
      this.next[i] = this.head[c];
      this.head[c] = i;
    }
  }
  near(x, y, r, fn) {
    const a = cellOf(x - r - 3),
      b = cellOf(x + r + 3),
      c = cellOf(y - r - 3),
      d = cellOf(y + r + 3);
    for (let q = c; q <= d; q++)
      for (let p = a; p <= b; p++)
        for (let i = this.head[q * G + p]; i >= 0; i = this.next[i]) {
          if (this.dead[i]) continue;
          const dx = this.x[i] - x,
            dy = this.y[i] - y,
            l = Math.hypot(dx, dy);
          if (l < r + TYPES[this.type[i]].r) fn(i, dx, dy, l);
        }
  }
  count(x, y, r) {
    let c = 0;
    this.near(x, y, r, () => c++);
    return c;
  }
  open(kind, x, y, hold = 0) {
    const c = { kind, x, y, sx: 0, sy: 0, kills: 0, dmg: 0, pay: 0, xp: 0, last: this.t + hold };
    this.casts.push(c);
    return c;
  }
  hit(i, d, c) {
    if (this.dead[i]) return;
    if (this.root[i] > 0 && this.skills.shatter) d *= 1 + 0.5 * this.skills.shatter;
    if (this.pack[i] >= 0) this.wake(this.pack[i]);
    c.dmg += Math.min(d, this.hp[i]);
    this.hp[i] -= d;
    this.flash[i] = 1;
    if (this.hp[i] <= 0) this.kill(i, c);
  }
  kill(i, c) {
    const ty = this.type[i],
      T = TYPES[ty],
      x = this.x[i],
      y = this.y[i];
    this.dead[i] = 1;
    this.kills++;
    c.kills++;
    c.pay += T.pay;
    c.xp += T.pay;
    c.sx += x;
    c.sy += y;
    c.last = Math.max(c.last, this.t);
    const p = this.p;
    if (this.skills.leech) p.nano = Math.min(this.maxNano, p.nano + 0.25 * this.skills.leech);
    this.events.push({ t: 'kill', x, y, type: ty, bx: c.x, by: c.y, ice: this.root[i] > 0 });
    if (ty === 3) {
      this.over = 'win';
      this.boss = null;
      this.events.push({ t: 'win', x, y });
      const fin = this.open('finale', x, y, 2.2);
      for (let k = 1; k <= 18; k++)
        this.jobs.push({ at: this.t + 0.3 + k * 0.1, do: () => this.blast(x, y, k * 10, 1e30, fin, 'finale', 14) });
      return;
    }
    if (this.skills.corpse && this.rand() < [0.14, 0.24, 0.34][this.skills.corpse - 1]) {
      c.last = this.t + 0.2;
      const d = Math.max(this.dmg * 1.3, this.mhp[i] * 0.85);
      this.jobs.push({
        at: this.t + 0.08 + this.rand() * 0.16,
        do: () => this.blast(x, y, 3.2 * this.size, d, c, 'corpse'),
      });
    }
    if (++this.orbN >= 55) {
      this.orbN = 0;
      if (this.orbs.length < 6) this.orbs.push({ x, y, t: 25 });
    }
  }
  blast(x, y, r, d, c, kind, push = 0) {
    this.events.push({ t: 'boom', kind, x, y, r });
    this.near(x, y, r, (i, dx, dy, l) => {
      const k = (this.type[i] === 3 ? 0.1 : 1) * push * (1 - (l / (r + 3)) * 0.6);
      if (l > 0.01) {
        this.kx[i] += (dx / l) * k;
        this.ky[i] += (dy / l) * k;
      }
      this.hit(i, d * (l > r * 0.7 ? 0.75 : 1), c);
    });
  }
  arcs(x, y, r, d, c) {
    const m = 8 * this.skills.arc;
    if (!m) return;
    const got = [];
    this.near(x, y, r + 13, (i, dx, dy, l) => {
      if (l > r) got.push([l, i]);
    });
    got.sort((a, b) => a[0] - b[0]);
    for (const [, i] of got.slice(0, m)) {
      this.events.push({ t: 'arc', x, y, x2: this.x[i], y2: this.y[i] });
      this.hit(i, d * 0.7, c);
    }
  }
  nuke(kind, x, y, c, again) {
    const N = NANOS[kind === 'nova' ? 1 : 2],
      r = N.r * this.size,
      d = this.dmg * N.dmg,
      s = this.skills;
    this.blast(x, y, r, d, c, kind, kind === 'nova' ? 17 : 11);
    this.arcs(x, y, r, d, c);
    if (s.fire) this.fires.push({ x, y, r: r * 0.85, t: 2 + s.fire, tick: 0, c: this.open('fire', x, y, 2 + s.fire) });
    if (again) return;
    if (kind === 'meteor')
      for (let k = 0; k < 2 * s.cluster; k++) {
        const a = this.rand() * 6.283,
          q = r * (0.6 + this.rand() * 0.8),
          bx = x + Math.cos(a) * q,
          by = y + Math.sin(a) * q,
          at = 0.15 + this.rand() * 0.45;
        c.last = this.t + 0.7;
        this.events.push({ t: 'fall', x: bx, y: by, in: at, small: true });
        this.jobs.push({ at: this.t + at, do: () => this.blast(bx, by, 4.2 * this.size, d * 0.45, c, 'mini', 7) });
      }
    if (s.twice && this.rand() < 0.18 * s.twice) {
      c.last = this.t + 0.6;
      this.events.push({ t: 'twice', x, y });
      if (kind === 'meteor') this.events.push({ t: 'fall', x, y, in: 0.4 });
      this.jobs.push({
        at: this.t + 0.4,
        do: () => {
          this.nuke(kind, x, y, c, true);
        },
      });
    }
  }
  // Ask for a nano. Returns '' when it went off, or the reason it could not.
  cast(n, x, y) {
    if (this.over) return 'over';
    const N = NANOS[n];
    if (this.casting) {
      if (n) this.queued = { n, x, y, t: this.casting.t + 0.5 };
      return 'busy';
    }
    if (this.cd[n] > 0) {
      if (n && this.cd[n] < 0.4) this.queued = { n, x, y, t: 0.5 };
      return 'wait';
    }
    if (this.p.nano < this.costOf(n)) return 'nano';
    const l = Math.hypot(x, y),
      m = l > R ? R / l : 1;
    x *= m;
    y *= m;
    this.p.nano -= this.costOf(n);
    this.cd[n] = this.cdOf(n);
    const T = N.cast * this.haste;
    if (T > 0) {
      this.casting = { n, x, y, t: T, T };
      this.events.push({ t: 'cast', n, x, y, in: T, r: N.r * this.size });
    } else {
      this.grid();
      this.fire(n, x, y);
    }
    return '';
  }
  fire(n, x, y) {
    const p = this.p;
    if (n === 0) {
      const a = Math.atan2(y - p.y, x - p.x),
        k = this.skills,
        n = 1 + k.split;
      this.shots = (this.shots || 0) + 1;
      const big = !!k.charged && this.shots % [8, 6, 4][k.charged - 1] === 0;
      for (let i = 0; i < n; i++) this.shoot(p.x, p.y, a + (i - (n - 1) / 2) * 0.13, big && i === n >> 1, k.bounce);
      this.events.push({ t: 'bolt', x: p.x, y: p.y, a });
    } else if (n === 1) {
      const T = Math.hypot(x - p.x, y - p.y) / NANOS[1].speed,
        c = this.open('nova', x, y, T + 0.1);
      this.events.push({ t: 'ball', x: p.x, y: p.y, x2: x, y2: y, in: T, r: NANOS[1].r * this.size });
      this.jobs.push({ at: this.t + T, do: () => this.nuke('nova', x, y, c) });
    } else if (n === 2) {
      const c = this.open('meteor', x, y, 0.55);
      this.events.push({ t: 'fall', x, y, in: 0.5, r: NANOS[2].r * this.size });
      this.jobs.push({ at: this.t + 0.5, do: () => this.nuke('meteor', x, y, c) });
    } else if (n === 3) {
      const r = NANOS[3].r * this.size;
      this.events.push({ t: 'boom', kind: 'root', x, y, r });
      this.near(x, y, r, (i) => {
        const b = this.type[i] === 3 ? 0.35 : 1;
        this.root[i] = 2.6 * b;
        this.slow[i] = 6 * b;
        if (this.pack[i] >= 0) this.wake(this.pack[i]);
      });
    } else {
      const h = { x, y, r: NANOS[4].r * this.size, t: 2.3 };
      this.holes.push(h);
      this.events.push({ t: 'hole', x, y, r: h.r, in: 2.3 });
    }
  }
  shoot(x, y, a, big, hops, c, skip = 0) {
    (this.bolts ||= []).push({
      x: x + Math.cos(a) * 0.8,
      y: y + Math.sin(a) * 0.8,
      vx: Math.cos(a) * 46,
      vy: Math.sin(a) * 46,
      t: 0.85,
      big,
      hops,
      c,
      skip,
    });
  }
  hurt(d, x, y) {
    const p = this.p;
    if (this.over) return;
    d *= this.info.hurt;
    p.hp -= d;
    p.hurtT = 0;
    this.events.push({ t: 'hurt', d, x, y });
    if (p.hp <= 0) {
      p.hp = 0;
      this.over = 'dead';
      this.events.push({ t: 'dead' });
    }
  }
  settle(c) {
    if (!c.kills) return;
    const m = multFor(c.kills),
      pay = c.pay * m * this.payMul,
      x = c.sx / c.kills,
      y = c.sy / c.kills;
    this.credits += pay;
    if (c.kind !== 'finale') {
      this.best = Math.max(this.best, c.kills);
      this.bestHit = Math.max(this.bestHit, c.dmg);
    }
    this.xp += c.xp * m * this.info.xp * this.bonus.xp;
    while (this.xp >= xpFor(this.lv)) {
      this.xp -= xpFor(this.lv);
      this.lv++;
      this.picks++;
      this.events.push({ t: 'level', lv: this.lv });
    }
    this.events.push({ t: 'pay', kind: c.kind, kills: c.kills, mult: m, pay, dmg: c.dmg, x, y });
  }
  settleAll() {
    for (const c of this.casts) this.settle(c);
    this.casts.length = 0;
  }
  offerable() {
    return SKILLS.filter((q) => this.skills[q.id] < q.max);
  }
  offer() {
    const a = this.offerable(),
      out = [];
    while (a.length && out.length < 3) out.push(a.splice((this.rand() * a.length) | 0, 1)[0]);
    if (!out.length) this.picks = 0;
    return out;
  }
  pick(id) {
    const q = SKILLS.find((s) => s.id === id);
    if (!q || this.picks < 1 || this.skills[id] >= q.max) return false;
    this.skills[id]++;
    this.picks--;
    this.stats();
    return true;
  }

  // mx,my = where you want to run (length up to 1)
  step(dt, mx = 0, my = 0, shift = false) {
    const p = this.p;
    this.t += dt;
    const L = Math.hypot(mx, my);
    if (L > 1) {
      mx /= L;
      my /= L;
    }
    p.sprint = shift && L > 0.1 && !p.tired && this.over !== 'dead';
    if (p.sprint) {
      p.rest = 0;
      p.stamina -= SPRINT.drain * dt;
      if (p.stamina <= 0) {
        p.stamina = 0;
        p.tired = true;
        p.sprint = false;
      }
    } else {
      p.rest += dt;
      if (p.rest > SPRINT.wait) p.stamina = Math.min(100, p.stamina + SPRINT.back * dt);
      if (p.stamina >= SPRINT.again) p.tired = false;
    }
    const sp = this.speed * (p.sprint ? SPRINT.fast : 1) * (this.casting && this.casting.n === 2 ? 0.5 : 1),
      e = 1 - Math.exp(-dt * 14);
    if (this.over === 'dead') {
      mx = my = 0;
    }
    p.vx += (mx * sp - p.vx) * e;
    p.vy += (my * sp - p.vy) * e;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (L > 0.1) p.face = Math.atan2(my, mx);
    {
      const l = Math.hypot(p.x, p.y);
      if (l > R - 1) {
        p.x *= (R - 1) / l;
        p.y *= (R - 1) / l;
      }
    }
    for (const o of ROCKS) {
      const dx = p.x - o.x,
        dy = p.y - o.y,
        l = Math.hypot(dx, dy) || 0.01,
        m = o.r + 0.5;
      if (l < m) {
        p.x = o.x + (dx / l) * m;
        p.y = o.y + (dy / l) * m;
      }
    }
    p.nano = Math.min(this.maxNano, p.nano + this.regen * dt);
    p.hurtT += dt;
    if (p.hurtT > 4 && !this.over) p.hp = Math.min(this.maxHp, p.hp + this.maxHp * 0.025 * dt);
    this.grid();
    for (let i = 0; i < 5; i++) this.cd[i] = Math.max(0, this.cd[i] - dt);
    if (this.casting) {
      this.casting.t -= dt;
      if (this.casting.t <= 0) {
        const c = this.casting;
        this.casting = null;
        if (this.over !== 'dead') this.fire(c.n, c.x, c.y);
      }
    }
    if (this.queued) {
      this.queued.t -= dt;
      const q = this.queued;
      if (q.t <= 0) this.queued = null;
      else if (!this.casting && this.cd[q.n] <= 0) {
        this.queued = null;
        this.cast(q.n, q.x, q.y);
      }
    }
    for (let k = 0; k < this.jobs.length; k++)
      if (this.jobs[k].at <= this.t) {
        const j = this.jobs[k];
        this.jobs.splice(k--, 1);
        j.do();
      }
    for (const b of [...(this.bolts || [])]) {
      b.t -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.skip -= dt;
      let hit = false;
      if (b.skip <= 0)
        this.near(b.x, b.y, 0.7, () => {
          hit = true;
        });
      if (ROCKS.some((o) => Math.hypot(b.x - o.x, b.y - o.y) < o.r)) {
        b.t = 0;
        this.events.push({ t: 'fizz', x: b.x, y: b.y });
      }
      if (hit && b.t > 0) {
        b.t = 0;
        const c = b.c || this.open('bolt', b.x, b.y),
          r = (b.big ? Math.max(5, 1.7 + this.skills.boom * 0.9) : 1.7 + this.skills.boom * 0.9) * this.size;
        c.last = this.t;
        this.blast(b.x, b.y, r, this.dmg * (b.big ? 3 : 1.1), c, b.big ? 'charged' : 'bolt', b.big ? 8 : 3);
        if (b.hops > 0) {
          let q = -1,
            ql = 1e9;
          this.near(b.x, b.y, r + 9, (i, dx, dy, l) => {
            if (l > r * 0.8 && l < ql) {
              ql = l;
              q = i;
            }
          });
          if (q >= 0) {
            c.last = this.t + ql / 46 + 0.1;
            this.shoot(
              b.x,
              b.y,
              Math.atan2(this.y[q] - b.y, this.x[q] - b.x),
              false,
              b.hops - 1,
              c,
              Math.max(0, ql - 2) / 46,
            );
          }
        }
      }
    }
    if (this.bolts) this.bolts = this.bolts.filter((b) => b.t > 0);
    for (const f of this.fires) {
      f.t -= dt;
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.4;
        this.near(f.x, f.y, f.r, (i) => this.hit(i, this.dmg * 0.22, f.c));
      }
    }
    this.fires = this.fires.filter((f) => f.t > 0);
    for (const h of this.holes) {
      h.t -= dt;
      this.near(h.x, h.y, h.r, (i, dx, dy, l) => {
        if (this.pack[i] >= 0) this.wake(this.pack[i]);
        if (l < 0.3) return;
        const s = (this.type[i] === 3 ? 2 : 15) * Math.min(1, l / 2.5);
        this.x[i] -= (dx / l) * Math.min(l, s * dt);
        this.y[i] -= (dy / l) * Math.min(l, s * dt);
        this.slow[i] = Math.max(this.slow[i], 0.3);
      });
      if (h.t <= 0 && this.skills.nova5)
        this.blast(
          h.x,
          h.y,
          8 * this.size,
          this.dmg * 4.2 * 0.6 * this.skills.nova5,
          this.open('collapse', h.x, h.y),
          'collapse',
          13,
        );
    }
    this.holes = this.holes.filter((h) => h.t > 0);
    for (const o of this.orbs) {
      o.t -= dt;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < 5) {
        o.x += (p.x - o.x) * dt * 6;
        o.y += (p.y - o.y) * dt * 6;
      }
      if (d < 1.3 && !this.over) {
        o.t = 0;
        p.hp = Math.min(this.maxHp, p.hp + this.maxHp * 0.2);
        this.events.push({ t: 'orb', x: o.x, y: o.y });
      }
    }
    this.orbs = this.orbs.filter((o) => o.t > 0);
    this.move(dt);
    // dead ones leave the lists here, after nothing points at them any more
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.dead[i]) continue;
      if (w !== i) {
        for (const k in this.num) this.num[k][w] = this.num[k][i];
        this.type[w] = this.type[i];
        this.awake[w] = this.awake[i];
        this.pack[w] = this.pack[i];
        this.dead[w] = 0;
      }
      if (this.type[w] === 3) this.boss = w;
      w++;
    }
    this.n = w;
    for (let k = 0; k < this.casts.length; k++) {
      const c = this.casts[k];
      if (this.t - c.last > 0.35) {
        this.casts.splice(k--, 1);
        this.settle(c);
      }
    }
    if (this.over) return;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.8;
      if (this.n < this.crowd()) this.spawnPack();
      for (let k = 0; k < this.packs.length; k++) if (!this.packs[k].awake && this.packs[k].hunt < this.t) this.wake(k);
    }
    if (!this.bossIn && this.t >= BOSS_AT) {
      this.bossIn = true;
      const l = Math.hypot(p.x, p.y) || 1,
        x = l < 5 ? 0 : (-p.x / l) * 55,
        y = l < 5 ? -55 : (-p.y / l) * 55,
        i = this.add(3, x, y, -1, true);
      if (i >= 0) {
        this.boss = i;
        this.atk[i] = 3;
        this.events.push({ t: 'boss', x, y });
      } else this.bossIn = false;
    }
  }
  move(dt) {
    const p = this.p,
      { x, y, vx, vy, kx, ky, root, slow, atk, flash, ph } = this;
    let train = 0;
    const kd = Math.exp(-dt * 5);
    for (let i = 0; i < this.n; i++) {
      if (this.dead[i]) continue;
      const ty = this.type[i],
        T = TYPES[ty];
      flash[i] = Math.max(0, flash[i] - dt * 6);
      root[i] = Math.max(0, root[i] - dt);
      slow[i] = Math.max(0, slow[i] - dt);
      atk[i] -= dt;
      const dx = p.x - x[i],
        dy = p.y - y[i],
        d = Math.hypot(dx, dy) || 0.01;
      let gx = 0,
        gy = 0;
      if (!this.awake[i]) {
        if (d < 9 && this.over !== 'dead') this.wake(this.pack[i]);
        const a = Math.sin(this.t * 0.3 + ph[i]) * 3 + ph[i];
        gx = Math.cos(a) * 0.5;
        gy = Math.sin(a) * 0.5;
      } else {
        train++;
        let s = T.speed * (slow[i] > 0 ? 0.5 : 1) * (0.92 + 0.16 * (ph[i] / 6.28));
        gx = (dx / d) * s;
        gy = (dy / d) * s;
        if (ty === 2) {
          if (d < 13) {
            gx *= -0.25;
            gy *= -0.25;
          }
          if (d < 17 && atk[i] <= 0 && !this.over) {
            atk[i] = 3.2 + this.rand() * 2;
            const q = this.rand() * 0.9,
              tx = p.x + p.vx * q + (this.rand() - 0.5) * 3,
              ty2 = p.y + p.vy * q + (this.rand() - 0.5) * 3;
            this.events.push({ t: 'spit', x: x[i], y: y[i], x2: tx, y2: ty2, r: 2.3, in: 1.15 });
            this.jobs.push({
              at: this.t + 1.15,
              do: () => {
                this.events.push({ t: 'splat', x: tx, y: ty2 });
                if (Math.hypot(p.x - tx, p.y - ty2) < 2.6) this.hurt(T.dmg, tx, ty2);
              },
            });
          }
        } else if (ty === 3 && atk[i] <= 0 && d < 22 && !this.over) {
          atk[i] = 4.2;
          const tx = p.x + p.vx * 0.5,
            ty2 = p.y + p.vy * 0.5;
          this.events.push({ t: 'slam', x: x[i], y: y[i], x2: tx, y2: ty2, r: 6.5, in: 1.2 });
          this.jobs.push({
            at: this.t + 1.2,
            do: () => {
              this.events.push({ t: 'slammed', x: tx, y: ty2, r: 6.5 });
              if (Math.hypot(p.x - tx, p.y - ty2) < 6.8) this.hurt(T.dmg * 1.4, tx, ty2);
            },
          });
        }
        if (d < T.r + 0.75 && !this.over && ty !== 2) {
          if (ty === 3 ? this.t > (this.touchT || 0) : atk[i] <= 0) {
            if (ty === 3) this.touchT = this.t + 0.8;
            else atk[i] = 0.8;
            this.hurt(T.dmg, x[i], y[i]);
          }
        }
      }
      if (root[i] > 0) {
        gx = gy = vx[i] = vy[i] = 0;
      }
      const e = Math.min(1, T.acc * dt);
      vx[i] += (gx - vx[i]) * e;
      vy[i] += (gy - vy[i]) * e;
      let px = 0,
        py = 0;
      const cx = cellOf(x[i]),
        cy = cellOf(y[i]);
      let c = 0;
      for (let b = Math.max(0, cy - 1); b <= Math.min(G - 1, cy + 1); b++)
        for (let a = Math.max(0, cx - 1); a <= Math.min(G - 1, cx + 1); a++)
          for (let j = this.head[b * G + a]; j >= 0 && c < 26; j = this.next[j]) {
            if (j === i || this.dead[j]) continue;
            const ex = x[i] - x[j],
              ey = y[i] - y[j],
              m = (T.r + TYPES[this.type[j]].r) * 0.95,
              l2 = ex * ex + ey * ey;
            if (l2 < m * m) {
              c++;
              const l = Math.sqrt(l2) || 0.01,
                q = ((m - l) / l) * (this.type[j] === 3 ? 1 : ty === 3 ? 0.02 : 0.5);
              px += ex * q;
              py += ey * q;
            }
          }
      const pl = Math.hypot(px, py),
        pm = pl > 6 * dt ? (6 * dt) / pl : 1;
      x[i] += (vx[i] + kx[i]) * dt + px * pm;
      y[i] += (vy[i] + ky[i]) * dt + py * pm;
      kx[i] *= kd;
      ky[i] *= kd;
      for (const o of ROCKS) {
        const ox = x[i] - o.x,
          oy = y[i] - o.y,
          m = o.r + T.r * 0.8;
        if (ox * ox + oy * oy < m * m) {
          const l = Math.hypot(ox, oy) || 0.01;
          x[i] = o.x + (ox / l) * m;
          y[i] = o.y + (oy / l) * m;
        }
      }
      const l = Math.hypot(x[i], y[i]);
      if (l > R) {
        x[i] *= R / l;
        y[i] *= R / l;
      }
    }
    this.train = train;
  }
}
