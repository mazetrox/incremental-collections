// Kirves Incremental, the rules. No drawing here, so the same file runs in the browser and in the test bot.
export const FW = 720,
  FH = 460,
  RAIL = 74,
  DROP = { x: 372, y: 104 },
  GW = 16,
  GH = 6;
export const GOODS = {
  log: { name: 'Logs', one: 'log', price: 1 },
  plank: { name: 'Planks', one: 'plank', price: 3 },
  coal: { name: 'Charcoal', one: 'charcoal', price: 9 },
  chair: { name: 'Chairs', one: 'chair', price: 32 },
  table: { name: 'Tables', one: 'table', price: 105 },
  bed: { name: 'Beds', one: 'bed', price: 420 },
  sauna: { name: 'Saunas', one: 'sauna', price: 4200 },
};
// after = how many orders must be done before you may build it
export const BUILDS = {
  saw: { name: 'Sawmill', cost: 40, after: 1, in: { log: 1 }, out: 'plank', time: 1 },
  shop: { name: 'Shop', cost: 150, after: 2, sells: 1.5 },
  chair: { name: 'Chair maker', cost: 260, after: 2, in: { plank: 4 }, out: 'chair', time: 3 },
  kiln: { name: 'Charcoal kiln', cost: 500, after: 4, in: { log: 3 }, out: 'coal', time: 2 },
  table: { name: 'Table maker', cost: 1800, after: 5, in: { plank: 12 }, out: 'table', time: 5 },
  bed: { name: 'Bed maker', cost: 14e3, after: 7, in: { plank: 30, coal: 3 }, out: 'bed', time: 8 },
  sauna: { name: 'Sauna factory', cost: 9e4, after: 9, in: { plank: 150, coal: 25, chair: 6 }, out: 'sauna', time: 16 },
};
export const ROAD = 15;
// Prestige: after this many orders you may start over with your skills, and every tree gives more logs for good
export const PRESTIGE = { after: 12, more: 1.5 };
export const UPS = {
  axe: { name: 'Axe', cost: 12, grow: 1.5, text: (n) => `${fmt(1.35 ** n)}x damage` },
  bag: { name: 'Backpack', cost: 18, grow: 1.7, text: (n, g) => `Holds ${fmt(g.bagCap)} logs` },
  crew: { name: 'Hire worker', cost: 60, grow: 1.55, max: 20, text: (n) => (n === 1 ? '1 worker' : n + ' workers') },
  crewAxe: { name: 'Crew axes', cost: 120, grow: 1.55, text: (n) => `${fmt(1.35 ** n)}x damage` },
  wagon: { name: 'Wagons', cost: 70, grow: 1.8, text: (n, g) => `Train takes ${fmt(g.trainCap)}` },
  engine: { name: 'Engine', cost: 150, grow: 2.2, max: 10, text: (n, g) => `${g.trip.toFixed(1)} s to town` },
};
export const FORESTS = [
  { name: 'Pine Hills', hp: 5, logs: 2, cost: 0 },
  { name: 'Autumn Woods', hp: 38, logs: 9, cost: 2500 },
  { name: 'Frost Ridge', hp: 300, logs: 42, cost: 7e4 },
  { name: 'Elder Grove', hp: 2600, logs: 210, cost: 5e6 },
];
export const SKILLS = [
  { id: 'sharp', name: 'Sharp edge', max: 999, text: (l) => `Your axe hits ${40 * l}% harder` },
  { id: 'wide', name: 'Wide swing', max: 4, text: (l) => `The chop circle is ${25 * l}% wider` },
  { id: 'quick', name: 'Quick hands', max: 5, text: (l) => `You swing ${18 * l}% faster` },
  { id: 'twin', name: 'Double logs', max: 5, text: (l) => `${12 * l}% chance that a tree gives twice the logs` },
  {
    id: 'domino',
    name: 'Domino',
    max: 3,
    text: (l) => `A falling tree hits the trees under it with ${[70, 130, 220][l - 1]}% of its own health`,
  },
  {
    id: 'wave',
    name: 'Shockwave',
    max: 3,
    text: (l) => `Every ${[6, 5, 4][l - 1]}th swing hits a huge circle with double damage`,
  },
  {
    id: 'magnet',
    name: 'Log magnet',
    max: 3,
    text: (l) => `Logs fly to you from ${60 * l}% further, and you walk ${8 * l}% faster`,
  },
  { id: 'gold', name: 'Golden trees', max: 4, text: (l) => `${l}% of new trees are golden and give 20 times the logs` },
  { id: 'grow', name: 'Green thumb', max: 3, text: (l) => `Trees grow back ${40 * l}% faster` },
  { id: 'crew', name: 'Good boss', max: 5, text: (l) => `Workers walk and chop ${25 * l}% faster` },
  { id: 'oil', name: 'Oiled machines', max: 5, text: (l) => `Factories work ${20 * l}% faster` },
  { id: 'price', name: 'Sales talk', max: 5, text: (l) => `Everything sells for ${15 * l}% more` },
  { id: 'rail', name: 'Full steam', max: 3, text: (l) => `The train is ${25 * l}% faster` },
];
const ORDERS = [
  { log: 15 },
  { plank: 25 },
  { chair: 8 },
  { plank: 200, chair: 20 },
  { coal: 40 },
  { table: 15 },
  { chair: 150, table: 40 },
  { bed: 12 },
  { bed: 30, coal: 150 },
  { sauna: 2 },
  { sauna: 8, bed: 120 },
  { sauna: 25 },
];
export function orderAt(n) {
  if (n < ORDERS.length) return ORDERS[n];
  const k = 1.7 ** (n - ORDERS.length + 1);
  return n % 3 === 0
    ? { sauna: Math.round(25 * k), table: Math.round(900 * k) }
    : n % 3 === 1
      ? { sauna: Math.round(28 * k) }
      : { sauna: Math.round(22 * k), bed: Math.round(300 * k) };
}
export const fmt = (n) => {
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1).replace('.0', '') : String(Math.floor(n));
  const u = ['', 'K', ' million', ' billion', ' trillion', ' quadrillion', ' quintillion', ' sextillion'];
  let i = 0;
  while (n >= 999.5 && i < u.length - 1) {
    n /= 1000;
    i++;
  }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)) + u[i];
};
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const zero = (o) => Object.fromEntries((Array.isArray(o) ? o.map((q) => q.id) : Object.keys(o)).map((k) => [k, 0])),
  num = (o, d) => {
    const r = { ...d };
    for (const k in d) if (typeof o?.[k] === 'number' && o[k] >= 0 && isFinite(o[k])) r[k] = o[k];
    return r;
  };

export class Core {
  constructor(o = {}, seed = (Math.random() * 2 ** 31) | 0) {
    this.rand = rng(seed);
    this.events = [];
    this.jobs = [];
    this.t = 0;
    Object.assign(
      this,
      num(o, {
        money: 0,
        earned: 0,
        xp: 0,
        lv: 1,
        picks: 0,
        order: 0,
        forest: 0,
        open: 0,
        felled: 0,
        pile: 0,
        played: 0,
        prestige: 0,
      }),
    );
    this.prestige = Math.min(Math.floor(this.prestige), 999);
    this.open = Math.min(this.open, 3);
    this.forest = Math.min(this.forest, this.open);
    this.goods = num(o.goods, zero(GOODS));
    this.ups = num(o.ups, zero(UPS));
    this.skills = num(o.skills, zero(SKILLS));
    this.auto = { log: false, plank: false, coal: false, chair: true, table: true, bed: true, sauna: true };
    for (const k in this.auto) if (typeof o.auto?.[k] === 'boolean') this.auto[k] = o.auto[k];
    this.roads = new Set(
      Array.isArray(o.roads)
        ? o.roads.filter((k) => typeof k === 'number' && k >= 0 && k < GW * GH)
        : [0, 1, 2, 3, 4, 5].map((x) => x + 2 * GW),
    );
    this.builds = [];
    for (const b of Array.isArray(o.builds) ? o.builds : [])
      if (BUILDS[b.t] && this.fits(b.x, b.y))
        this.builds.push({ t: b.t, x: b.x, y: b.y, l: Math.max(1, b.l | 0), p: 0, k: 0, acc: 0 });
    this.p = { x: DROP.x, y: DROP.y + 46, bag: 0, cd: 0, swing: 0, dir: 1, step: 0, sta: 4, tired: false, run: false };
    this.crew = [];
    this.pick = [];
    this.train = { at: 'forest', t: 0, load: 0, call: false };
    this.swings = 0;
    this.sales = [];
    this.plant();
  }
  save() {
    const { money, earned, xp, lv, picks, order, forest, open, felled, goods, ups, skills, auto, played, prestige } =
      this;
    return {
      money,
      earned,
      xp,
      lv,
      picks,
      order,
      forest,
      open,
      felled,
      played,
      prestige,
      goods,
      ups,
      skills,
      auto,
      pile: this.pile + this.p.bag + this.train.load + this.crew.reduce((a, w) => a + w.carry, 0),
      roads: [...this.roads],
      builds: this.builds.map(({ t, x, y, l }) => ({ t, x, y, l })),
    };
  }
  // ---- numbers ----
  get F() {
    return FORESTS[this.forest];
  }
  // how many times the logs, thanks to prestige
  get more() {
    return PRESTIGE.more ** this.prestige;
  }
  logs(n = this.forest) {
    return FORESTS[n].logs * this.more;
  }
  get dmg() {
    return 1.35 ** this.ups.axe * (1 + 0.4 * this.skills.sharp);
  }
  get crewDmg() {
    return 0.9 * 1.35 ** this.ups.crewAxe;
  }
  get ring() {
    return 17 * (1 + 0.25 * this.skills.wide);
  }
  get swingTime() {
    return 0.42 / (1 + 0.18 * this.skills.quick);
  }
  get bagCap() {
    return Math.round((12 * 1.4 ** this.ups.bag * this.logs()) / 2);
  }
  get trainCap() {
    return Math.round((30 * 1.5 ** this.ups.wagon * this.logs()) / 2);
  }
  get trip() {
    return 5 / 1.12 ** this.ups.engine / (1 + 0.25 * this.skills.rail);
  }
  get xpNeed() {
    return Math.round(6 * 1.24 ** (this.lv - 1) + this.lv * 2);
  }
  price(g) {
    return GOODS[g].price * (1 + 0.15 * this.skills.price);
  }
  upCost(k) {
    return Math.ceil(UPS[k].cost * UPS[k].grow ** this.ups[k]);
  }
  buildCost(t) {
    return Math.ceil(BUILDS[t].cost * 1.7 ** this.builds.filter((b) => b.t === t).length);
  }
  levelCost(b) {
    return Math.ceil(BUILDS[b.t].cost * 2.6 ** b.l);
  }
  can(t) {
    return this.order >= BUILDS[t].after;
  }
  onRoad(b) {
    for (let i = 0; i < 2; i++)
      for (const [x, y] of [
        [b.x + i, b.y - 1],
        [b.x + i, b.y + 2],
        [b.x - 1, b.y + i],
        [b.x + 2, b.y + i],
      ])
        if (x >= 0 && x < GW && y >= 0 && y < GH && this.roads.has(x + y * GW)) return true;
    return false;
  }
  speed(b) {
    return (1 + 0.2 * this.skills.oil) * (this.onRoad(b) ? 1.25 : 1);
  }
  get income() {
    const a = this.sales.filter((q) => q[0] > this.t - 20);
    this.sales = a;
    return a.reduce((s, q) => s + q[1], 0) / Math.min(20, Math.max(5, this.t));
  }
  earn(v, quiet) {
    this.money += v;
    this.earned += v;
    if (!quiet) {
      const q = this.sales.at(-1);
      if (q && this.t - q[0] < 0.5) q[1] += v;
      else this.sales.push([this.t, v]);
    }
  }
  // ---- things you can do ----
  buy(k) {
    const U = UPS[k],
      c = this.upCost(k);
    if (this.money < c || this.ups[k] >= (U.max || 1e9)) return false;
    this.money -= c;
    this.ups[k]++;
    return true;
  }
  fits(x, y, skip) {
    if (!(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x <= GW - 2 && y <= GH - 2)) return false;
    for (let i = 0; i < 4; i++) if (this.roads.has(x + (i % 2) + (y + (i >> 1)) * GW)) return false;
    return !this.builds.some((b) => b !== skip && Math.abs(b.x - x) < 2 && Math.abs(b.y - y) < 2);
  }
  place(t, x, y) {
    const c = this.buildCost(t);
    if (!this.can(t) || this.money < c || !this.fits(x, y)) return false;
    this.money -= c;
    const b = { t, x, y, l: 1, p: 0, k: 0, acc: 0 };
    this.builds.push(b);
    return b;
  }
  move(b, x, y) {
    if (!this.fits(x, y, b)) return false;
    b.x = x;
    b.y = y;
    return true;
  }
  remove(b) {
    const i = this.builds.indexOf(b);
    if (i < 0) return 0;
    const R = BUILDS[b.t];
    this.builds.splice(i, 1);
    let back = this.buildCost(b.t) / 2;
    for (let l = 1; l < b.l; l++) back += (R.cost * 2.6 ** l) / 2;
    if (b.k) for (const g in R.in) this.goods[g] += R.in[g] * b.k;
    back = Math.floor(back);
    this.money += back;
    return back;
  }
  raise(b) {
    const c = this.levelCost(b);
    if (this.money < c) return false;
    this.money -= c;
    b.l++;
    return true;
  }
  road(x, y) {
    const k = x + y * GW;
    if (
      x < 0 ||
      y < 0 ||
      x >= GW ||
      y >= GH ||
      this.roads.has(k) ||
      this.money < ROAD ||
      this.builds.some((b) => x - b.x >= 0 && x - b.x < 2 && y - b.y >= 0 && y - b.y < 2)
    )
      return false;
    this.money -= ROAD;
    this.roads.add(k);
    return true;
  }
  hasRoad(x, y) {
    return this.roads.has(x + y * GW);
  }
  unroad(x, y) {
    return this.roads.delete(x + y * GW);
  }
  sell(g, n = Infinity, quiet) {
    n = Math.min(n, Math.floor(this.goods[g] + 1e-9));
    if (!(n > 0)) return 0;
    const v = n * this.price(g);
    this.goods[g] -= n;
    this.earn(v, quiet);
    return v;
  }
  get need() {
    return orderAt(this.order);
  }
  get pay() {
    let v = 0;
    for (const g in this.need) v += this.need[g] * GOODS[g].price;
    return Math.round(v * 2.5 + 20);
  }
  get ready() {
    return Object.entries(this.need).every(([g, n]) => this.goods[g] >= n);
  }
  deliver() {
    if (!this.ready) return 0;
    const v = this.pay;
    for (const g in this.need) this.goods[g] -= this.need[g];
    this.order++;
    this.earn(v, true);
    this.events.push({ t: 'order', v });
    return v;
  }
  get canPrestige() {
    return this.order >= PRESTIGE.after;
  }
  // The town and the forests start over. Skills, level, xp, waiting picks, roads and the Auto choices stay
  again() {
    if (!this.canPrestige) return false;
    this.prestige++;
    this.money = this.order = this.forest = this.open = this.pile = 0;
    this.goods = zero(GOODS);
    this.ups = zero(UPS);
    this.builds = [];
    this.crew = [];
    this.pick = [];
    this.sales = [];
    this.events = [];
    this.train = { at: 'forest', t: 0, load: 0, call: false };
    Object.assign(this.p, { x: DROP.x, y: DROP.y + 46, bag: 0, sta: 4, tired: false });
    this.plant();
    return true;
  }
  offer() {
    const l = SKILLS.filter(
        (q) =>
          this.skills[q.id] < q.max && (q.id !== 'crew' || this.ups.crew) && (q.id !== 'oil' || this.builds.length),
      ),
      out = [];
    while (out.length < 3 && l.length) out.push(l.splice((this.rand() * l.length) | 0, 1)[0]);
    return out;
  }
  learn(id) {
    const q = SKILLS.find((q) => q.id === id);
    if (!this.picks || !q || this.skills[id] >= q.max) return false;
    this.picks--;
    this.skills[id]++;
    return true;
  }
  travel(n) {
    const F = FORESTS[n];
    if (!F || n > this.open + 1) return false;
    if (n > this.open) {
      if (this.money < F.cost) return false;
      this.money -= F.cost;
      this.open = n;
    }
    if (n !== this.forest) {
      for (const q of this.pick) this.pile += q.v;
      this.pick = [];
      this.forest = n;
      this.plant();
    }
    return true;
  }
  // ---- the forest ----
  plant() {
    this.trees = [];
    this.jobs = [];
    for (const w of this.crew || []) w.tree = null;
    for (let i = 0; i < 84; i++) this.trees.push(this.seed({ id: i }, 1));
  }
  seed(q, grow) {
    let x, y;
    for (let i = 0; i < 40; i++) {
      x = 24 + this.rand() * (FW - 48);
      y = 128 + this.rand() * (FH - 144);
      if (
        Math.hypot(x - DROP.x, y - DROP.y) < 48 ||
        (this.p && grow < 1 && Math.hypot(x - this.p.x, y - this.p.y) < 14)
      )
        continue;
      if (!this.trees.some((o) => o !== q && Math.abs(o.x - x) < 19 && Math.abs(o.y - y) < 13)) break;
    }
    const gold = this.rand() < 0.01 * this.skills.gold;
    return Object.assign(q, {
      x,
      y,
      hp: this.F.hp * (gold ? 2 : 1),
      mhp: this.F.hp * (gold ? 2 : 1),
      gold,
      look: (this.rand() * 4) | 0,
      grow,
      dead: 0,
      hurt: 0,
      claim: null,
    });
  }
  up(q) {
    return !q.dead && q.grow >= 1;
  }
  hit(q, d, by) {
    if (!this.up(q)) return;
    q.hp -= d;
    q.hurt = 0.18;
    this.events.push({ t: 'hit', q, by });
    if (q.hp <= 1e-6) this.fell(q, by);
  }
  fell(q, by) {
    q.dead = 1e-6;
    q.dir = by === 'you' ? (q.x >= this.p.x ? 1 : -1) : this.rand() < 0.5 ? 1 : -1;
    q.claim = null;
    const mine = by === 'you';
    let v = this.logs() * (q.gold ? 20 : 1);
    if (mine && this.rand() < 0.12 * this.skills.twin) {
      v *= 2;
      q.twin = true;
    } else q.twin = false;
    this.felled++;
    this.events.push({ t: 'fell', q, v, mine });
    if (mine) {
      this.xp += 2 ** this.forest;
      while (this.xp >= this.xpNeed) {
        this.xp -= this.xpNeed;
        this.lv++;
        this.picks++;
        this.events.push({ t: 'level' });
      }
    }
    this.jobs.push({
      at: this.t + 0.45,
      do: () => {
        this.events.push({ t: 'land', q });
        if (mine) {
          const n = Math.min(6, Math.max(2, v));
          for (let i = 0; i < n; i++)
            this.pick.push({
              x: q.x + q.dir * (8 + (30 * (i + this.rand())) / n),
              y: q.y + (this.rand() - 0.5) * 10,
              v: v / n,
              t: 0,
              h: 6 + this.rand() * 8,
            });
        } else if (by.crew) by.carry += v;
        if (mine && this.skills.domino) {
          const d = q.mhp * [0.7, 1.3, 2.2][this.skills.domino - 1];
          for (const o of this.trees) {
            const dx = (o.x - q.x) * q.dir;
            if (o !== q && dx > 0 && dx < 52 && Math.abs(o.y - q.y) < 13) this.hit(o, d, 'you');
          }
        }
      },
    });
  }
  chop(ax, ay) {
    const p = this.p;
    let dx = ax - p.x,
      dy = ay - p.y;
    const l = Math.hypot(dx, dy),
      m = 40;
    if (l > m) {
      dx *= m / l;
      dy *= m / l;
    }
    return { x: p.x + dx, y: p.y + dy };
  }
  step(dt, i = {}) {
    this.t += dt;
    this.played += dt;
    const p = this.p;
    for (let k = 0; k < this.jobs.length; k++) if (this.jobs[k].at <= this.t) this.jobs.splice(k--, 1)[0].do();
    // you
    const n = Math.hypot(i.mx || 0, i.my || 0);
    p.run = !!(i.run && n && !p.tired);
    if (p.run) {
      p.sta -= dt;
      if (p.sta <= 0) {
        p.sta = 0;
        p.tired = true;
      }
    } else {
      p.sta = Math.min(4, p.sta + dt * 1.2);
      if (p.sta > 1.2) p.tired = false;
    }
    if (n) {
      const v = (66 * (1 + 0.08 * this.skills.magnet) * (p.run ? 1.6 : 1) * dt) / Math.max(1, n);
      p.x = Math.max(10, Math.min(FW - 10, p.x + i.mx * v));
      p.y = Math.max(DROP.y - 6, Math.min(FH - 8, p.y + i.my * v));
      p.step += v;
      if (i.mx) p.dir = Math.sign(i.mx);
    }
    p.moving = !!n;
    p.cd -= dt;
    p.swing = Math.max(0, p.swing - dt);
    if (i.chop && p.cd <= 0) {
      const c = this.chop(i.ax, i.ay),
        wave = this.skills.wave && ++this.swings % [6, 5, 4][this.skills.wave - 1] === 0,
        r = this.ring * (wave ? 2.4 : 1);
      p.cd = this.swingTime;
      p.swing = 0.2;
      if (Math.abs(c.x - p.x) > 2) p.dir = Math.sign(c.x - p.x);
      let got = 0;
      for (const q of this.trees)
        if (this.up(q) && Math.hypot(q.x - c.x, (q.y - c.y) * 1.25) < r + 3) {
          this.hit(q, this.dmg * (wave ? 2 : 1), 'you');
          got++;
        }
      this.events.push({ t: 'swing', x: c.x, y: c.y, r, wave, got });
    }
    for (const q of this.trees) {
      if (q.hurt > 0) q.hurt -= dt;
      if (q.dead) {
        q.dead += dt;
        if (q.dead > 7 / (1 + 0.4 * this.skills.grow)) this.seed(q, 0);
      } else if (q.grow < 1) q.grow = Math.min(1, q.grow + (dt / 7) * (1 + 0.4 * this.skills.grow));
    }
    const reach = 30 * (1 + 0.6 * this.skills.magnet),
      full = p.bag >= this.bagCap;
    for (let k = 0; k < this.pick.length; k++) {
      const q = this.pick[k];
      q.t += dt;
      q.h = Math.max(0, q.h - dt * 40);
      if (full || q.t < 0.25) continue;
      const dx = p.x - q.x,
        dy = p.y - q.y,
        l = Math.hypot(dx, dy);
      if (l < 9) {
        if (p.bag < this.bagCap) {
          p.bag += q.v;
          this.pick.splice(k--, 1);
          this.events.push({ t: 'pick', v: q.v });
        }
      } else if (l < reach) {
        const v = Math.min(l, (90 + 160 * (1 - l / reach)) * dt);
        q.x += (dx / l) * v;
        q.y += (dy / l) * v;
      }
    }
    if (p.bag > 0 && Math.hypot(p.x - DROP.x, (p.y - DROP.y) * 1.3) < 40) {
      this.pile += p.bag;
      this.events.push({ t: 'drop', v: p.bag });
      p.bag = 0;
    }
    this.work(dt);
    this.rails(dt);
    this.town(dt);
  }
  work(dt) {
    while (this.crew.length < this.ups.crew)
      this.crew.push({
        crew: true,
        x: DROP.x + (this.rand() - 0.5) * 60,
        y: DROP.y + 10,
        tree: null,
        carry: 0,
        cd: 0,
        step: 0,
        dir: 1,
        look: this.crew.length % 5,
        swing: 0,
        wait: 0,
      });
    const k = 1 + 0.25 * this.skills.crew,
      go = (w, x, y, near) => {
        const dx = x - w.x,
          dy = y - w.y,
          l = Math.hypot(dx, dy);
        if (l <= near) return true;
        const v = Math.min(l - near + 0.01, 44 * k * dt);
        w.x += (dx / l) * v;
        w.y += (dy / l) * v;
        w.step += v;
        w.moving = true;
        if (Math.abs(dx) > 1) w.dir = Math.sign(dx);
        return false;
      };
    for (const w of this.crew) {
      w.moving = false;
      w.swing = Math.max(0, w.swing - dt);
      if (w.wait > 0) {
        w.wait -= dt;
        continue;
      }
      if (w.carry > 0) {
        if (go(w, DROP.x + (w.look - 2) * 9, DROP.y + 2, 4)) {
          this.pile += w.carry;
          w.carry = 0;
        }
        continue;
      }
      if (!w.tree || !this.up(w.tree) || w.tree.claim !== w) {
        let b = null,
          bl = 1e9;
        for (const q of this.trees)
          if (this.up(q) && !q.claim) {
            const l = Math.hypot(q.x - w.x, q.y - w.y) + Math.hypot(q.x - DROP.x, q.y - DROP.y) * 0.6;
            if (l < bl) {
              bl = l;
              b = q;
            }
          }
        if (w.tree?.claim === w) w.tree.claim = null;
        w.tree = b;
        if (!b) {
          w.wait = 0.4;
          continue;
        }
        b.claim = w;
      }
      const q = w.tree;
      if (go(w, q.x - (w.x < q.x ? 9 : -9), q.y + 1, 2)) {
        w.dir = Math.sign(q.x - w.x) || 1;
        w.cd -= dt * k;
        if (w.cd <= 0) {
          w.cd = 0.8;
          w.swing = 0.2;
          this.hit(q, this.crewDmg, w);
          if (q.dead) {
            w.tree = null;
            w.wait = 0.5;
          }
        }
      }
    }
  }
  rails(dt) {
    const r = this.train,
      cap = this.trainCap;
    r.t += dt;
    if (r.at === 'forest') {
      const v = Math.min(this.pile, cap - r.load, (cap * dt) / 1.2);
      if (v > 0) {
        this.pile -= v;
        r.load += v;
      }
      if (r.load >= cap - 1e-6 || (r.load > 0 && (r.call || r.t > 14))) {
        r.at = 'go';
        r.t = 0;
        r.call = false;
        this.events.push({ t: 'leave' });
      }
    } else if (r.at === 'go') {
      if (r.t >= this.trip) {
        r.at = 'town';
        r.t = 0;
        this.goods.log += r.load;
        this.events.push({ t: 'arrive', v: r.load });
        r.load = 0;
      }
    } else if (r.at === 'town') {
      if (r.t > 0.9) {
        r.at = 'back';
        r.t = 0;
      }
    } else if (r.t >= this.trip) {
      r.at = 'forest';
      r.t = 0;
    }
  }
  call() {
    const r = this.train;
    if (r.at !== 'forest' || this.pile + r.load <= 0) return false;
    r.call = true;
    return true;
  }
  // ---- the town ----
  town(dt) {
    for (const b of this.builds) {
      const R = BUILDS[b.t],
        most = 2 ** (b.l - 1);
      if (R.sells) {
        this.trade(b, dt * R.sells * most * this.speed(b));
        continue;
      }
      let left = (dt * this.speed(b)) / R.time;
      for (let n = 0; n < 4; n++) {
        if (!b.k) {
          let k = most;
          for (const g in R.in) k = Math.min(k, Math.floor((this.goods[g] + 1e-9) / R.in[g]));
          if (k < 1) {
            b.p = 0;
            break;
          }
          for (const g in R.in) this.goods[g] -= R.in[g] * k;
          b.k = k;
        }
        const v = Math.min(left, 1 - b.p);
        b.p += v;
        left -= v;
        if (b.p < 1 - 1e-9) break;
        this.goods[R.out] += b.k;
        this.events.push({ t: 'made', b, g: R.out, n: b.k });
        b.p = 0;
        b.k = 0;
      }
    }
  }
  trade(b, v) {
    // the shop never sells what the open order still needs
    b.acc = Math.min(b.acc + v, Math.max(3, v * 3));
    let sum = 0;
    for (const g of Object.keys(GOODS).reverse()) {
      if (!this.auto[g] || b.acc < 1) continue;
      const n = Math.min(Math.floor(b.acc), Math.floor(this.goods[g] - (this.need[g] || 0)));
      if (n > 0) {
        b.acc -= n;
        sum += this.sell(g, n);
      }
    }
    b.on = sum > 0 ? 1 : Math.max(0, (b.on || 0) - v);
    if (sum) this.events.push({ t: 'sold', b, v: sum });
  }
  skip(sec) {
    const a = this.earned,
      w = this.goods.log,
      n = Math.min(sec, 7200),
      dt = 0.1;
    for (let t = 0; t < n; t += dt) {
      this.step(dt);
      this.events.length = 0;
    }
    return { time: n, money: this.earned - a };
  }
}
