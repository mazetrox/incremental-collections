// Pure game rules: no rendering here, so tools/balance.mjs and tools/mountain-checks.mjs can run it headless.
export const N = 161,
  CELL = 0.5,
  HALF = 40,
  RHO = 2.2;
export const HOPPER = { x: 0, z: 41 },
  DOCK = { x: 11, z: 41 },
  MARKET = { x: 27, z: 43, r: 6.5 }; // the tavern where the player sells ore. r: how close is close enough
export const MATS = [
  { name: 'Gravel', price: 10, color: [0.47, 0.42, 0.35] },
  { name: 'Stone', price: 18, color: [0.42, 0.43, 0.45] },
  { name: 'Coal', price: 35, color: [0.07, 0.07, 0.08] },
  { name: 'Iron', price: 70, color: [0.42, 0.17, 0.09] },
  { name: 'Copper', price: 130, color: [0.13, 0.42, 0.34] },
  { name: 'Gold', price: 500, color: [0.95, 0.62, 0.12] },
];
// Gravel and stone sell by themselves. Everything from here on is ore, and it waits until the player sells it
export const ORE = 2;
// power = tonnes per hit, chunk = tonnes that break loose when the crack is full
export const TOOLS = [
  { name: 'Pickaxe', power: 0.8, every: 0.42, r: 1, reach: 5, chunk: 14 },
  { name: 'Sledgehammer', power: 2.4, every: 0.42, r: 1.2, reach: 5.5, chunk: 34 },
  { name: 'Jackhammer', power: 1.6, every: 0.13, r: 1.2, reach: 6, chunk: 75 },
  { name: 'Rock drill', power: 4, every: 0.13, r: 1.8, reach: 8, chunk: 170 },
];
export const UPS = [
  {
    id: 'tool',
    g: 'You',
    name: 'Better tool',
    desc: (s) => (TOOLS[s.up.tool + 1] ? 'Next: ' + TOOLS[s.up.tool + 1].name : 'Best tool owned'),
    costs: [2500, 70000, 1500000],
    max: 3,
  },
  {
    id: 'tech',
    g: 'You',
    name: 'Stronger arms',
    desc: () => 'Your hits and chunks are 25% bigger',
    base: 200,
    grow: 2.15,
    max: 99,
  },
  { id: 'dyn', g: 'You', name: 'Bigger dynamite', desc: () => 'Blasts are 30% bigger', base: 400, grow: 2.35, max: 99 },
  {
    id: 'worker',
    g: 'Crew',
    name: 'Hire a worker',
    desc: () => 'Digs and earns on their own',
    base: 500,
    grow: 1.45,
    max: 40,
  },
  {
    id: 'crew',
    g: 'Crew',
    name: 'Crew training',
    desc: () => 'Workers move 40% more rock',
    base: 3000,
    grow: 2.6,
    max: 99,
    req: (s) => s.up.worker > 0,
  },
  {
    id: 'exc',
    g: 'Crew',
    name: 'Excavator',
    desc: (s) => (s.up.exc ? 'One more digger' : 'A big machine that never stops digging'),
    base: 25000,
    grow: 2.7,
    max: 8,
  },
  {
    id: 'bucket',
    g: 'Crew',
    name: 'Bigger buckets',
    desc: () => 'Excavators dig 40% more',
    base: 80000,
    grow: 2.7,
    max: 99,
    req: (s) => s.up.exc > 0,
  },
  {
    id: 'crush',
    g: 'Business',
    name: 'Better prices',
    desc: () => 'Everything sells for 20% more',
    base: 900,
    grow: 2.8,
    max: 99,
  },
];
// Pick one of three at 5% of a hill, then at every 10% more. req = needs that skill first. d(n) = what level n gives in total.
// ENDLESS skills never fill up, so there is always something to pick.
export const ENDLESS = 999;
export const HITS = [5, 4, 3, 2, 1.75, 1.5]; // hits until a chunk breaks off, for each level of Weak spots
// The first levels give the most: a each up to level `old`, then b each. The cards and the rules both read these.
const grow = (old, a, b) => (n) => a * Math.min(n, old) + b * Math.max(0, n - old);
export const GIVES = {
  big: grow(3, 50, 20), // % bigger chunks
  fast: grow(3, 30, 10), // % faster hits
  stick: grow(3, 25, 10), // % faster new sticks
  boss: grow(3, 60, 20), // % more from the crew
  slide: grow(2, 1, 0.5), // times as big
  stomp: grow(2, 1, 0.5),
  nose: grow(8, 2, 0), // m deeper, nothing is buried deeper than that
};
export const SKILLS = [
  {
    id: 'fault',
    name: 'Weak spots',
    max: HITS.length - 1,
    d: (n) => `Chunks break off ${+(HITS[0] / HITS[n]).toFixed(n > 1 ? 1 : 2)}x as fast`,
  },
  { id: 'big', name: 'Huge chunks', max: ENDLESS, d: (n) => `Chunks are ${GIVES.big(n)}% bigger` },
  {
    id: 'snow',
    name: 'Snowball',
    req: 'big',
    max: 2,
    d: (n) => `Rolling chunks tear up the hill and grow${n > 1 ? ` ${n}x as fast` : ''}`,
  },
  { id: 'fast', name: 'Fast hands', max: 10, d: (n) => `Hit ${GIVES.fast(n)}% faster` },
  {
    id: 'stick',
    name: 'More dynamite',
    max: 8,
    d: (n) => `Carry ${3 + n} sticks, and get new ones ${GIVES.stick(n)}% faster`,
  },
  {
    id: 'cluster',
    name: 'Cluster bomb',
    req: 'stick',
    max: 2,
    d: (n) => `Every stick splits into ${1 + 2 * n} blasts`,
  },
  {
    id: 'chain',
    name: 'Exploding chunks',
    req: 'stick',
    max: 3, // at 4 the chain feeds itself
    d: (n) => `${20 * n}% of chunks explode when they land`,
  },
  { id: 'slide', name: 'Landslide', max: 4, d: (n) => `Blasts start landslides ${1 + GIVES.slide(n)}x as big` },
  {
    id: 'stomp',
    name: 'Earthquake boots',
    max: 4,
    d: (n) => `Landing a jump on the hill breaks off a chunk${n > 1 ? `, ${GIVES.stomp(n)}x as big` : ''}`,
  },
  {
    id: 'nose',
    name: 'Treasure nose',
    max: ENDLESS,
    d: (n) => `See hidden finds ${GIVES.nose(n)} m deeper, and they pay ${50 * n}% more`,
  },
  { id: 'gold', name: 'Gold fever', req: 'nose', max: 8, d: (n) => `${8 * n}% of chunks are solid gold` },
  { id: 'boss', name: 'Good boss', max: ENDLESS, d: (n) => `Workers and excavators dig ${GIVES.boss(n)}% more` },
];
export const newSkills = () => Object.fromEntries(SKILLS.map((q) => [q.id, 0])),
  SKILL_LEVELS = SKILLS.reduce((a, q) => a + q.max, 0);
export const FINDS = {
  gold: 'Gold nest',
  crate: 'Dynamite crate',
  cave: 'Hidden cave',
  chest: 'Old tool chest',
  bones: 'Dinosaur skull',
  drive: 'Lost Bitcoin hard drive',
};
const STEP = [8, 5, 4, 3.5, 3.2],
  weight = (hill) => {
    let w = 1;
    for (let i = 0; i < hill - 1; i++) w *= STEP[i] || 3;
    return w;
  };
// Hills soon grow faster than anybody can buy dynamite. After hill 5 every new one makes the blasts bigger too.
// After BLAST_END it is exactly what the upgrades miss, so the hills stop getting faster or slower.
export const BLAST_FROM = 5,
  BLAST_STEP = 2.4,
  BLAST_END = 16,
  BLAST_LATE = 2;
export const blastStep = (hill) => (hill <= BLAST_FROM ? 1 : hill <= BLAST_END ? BLAST_STEP : BLAST_LATE);
export const DRIVE_ODDS = 0.05;
// Prestige: after this hill the player may start again from hill 1, stronger for good. Nobody has to.
// Skills, strikes and records stay. Money and upgrades start over. money and blast: how many times bigger each prestige makes them
export const PRESTIGE = { hill: 15, money: 2, blast: 1.5 };
// Help from the sky. It opens on a hill, stays for good, and can be used again when the timer is at 0.
// share: how much of the whole hill it takes. at: seconds until it lands
export const STRIKES = {
  air: { name: 'Airstrike', hill: 5, wait: 45, share: 0.15, at: 3.2, does: 'Planes blow up 15% of the hill' },
  nuke: { name: 'Atom bomb', hill: 10, wait: 180, share: 0.5, at: 4.6, does: 'One bomb takes half of the hill' },
};
export const nextStrike = (hill) => Object.keys(STRIKES).find((id) => STRIKES[id].hill > hill);
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
}
const zeros = () => MATS.map(() => 0),
  sum = (a) => a.reduce((x, y) => x + y, 0),
  rnd = () => Math.random();

export class Sim {
  // Every hill is far heavier than the last. Money, upgrades and skills all come with you.
  constructor(keep = {}) {
    this.hill = keep.hill || 1;
    this.rho = RHO * weight(this.hill);
    this.cm = CELL * CELL * this.rho; // cm = tonnes per metre of height at one grid point
    this.orig = new Float32Array(N * N);
    this.n1 = new Float32Array(N * N);
    this.n2 = new Float32Array(N * N);
    const o = (this.hill - 1) * 13.7;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i * CELL - HALF,
          z = j * CELL - HALF,
          k = j * N + i;
        const r = Math.hypot(x, z) / (30 + 5 * noise(x * 0.08 + 9 + o, z * 0.08));
        const f = r < 1 ? (Math.cos(Math.PI * r) + 1) / 2 : 0;
        this.orig[k] = Math.max(
          0,
          f * (15 + 3 * noise(x * 0.1 + o, z * 0.1)) + f * (1 - f) * 5 * (noise(x * 0.3 + o, z * 0.3) - 0.5),
        );
        this.n1[k] = noise(x * 0.22 + 40 + o, z * 0.22);
        this.n2[k] = noise(x * 0.5 + 80 + o, z * 0.5 + 7);
      }
    this.h = this.orig.slice();
    this.total = this.mass();
    this.dirty = new Uint8Array(N * N).fill(1);
    this.anyDirty = true;
    this.s = {
      money: keep.money || 0,
      earned: 0,
      time: 0,
      up: { ...Object.fromEntries(UPS.map((u) => [u.id, 0])), ...keep.up },
      skills: { ...newSkills(), ...keep.skills },
      stock: zeros(),
      ore: keep.ore || zeros(), // tonnes that are not sold yet
      sales: keep.sales || 0,
      cleared: false,
      picks: keep.picks || 0,
      offer: null,
      sticks: 3,
      charge: 0,
      found: {},
      drives: keep.drives || 0,
      best: 0,
      wait: { air: 0, nuke: 0, ...keep.wait }, // seconds until each strike is ready
      used: { air: 0, nuke: 0, ...keep.used },
      prestige: keep.prestige || 0,
      high: keep.high || 0, // the highest hill before the last prestige
    };
    this.strikes = []; // on their way now
    this.s.sticks = this.maxSticks;
    this.finds = this.hide();
    this.crack = { x: 0, z: 0, v: 0 };
    this.mk = MATS.map(() => ({ w: (rnd() - 0.5) * 0.3, boom: 1, boomT: 0 }));
    this.newsT = 45;
    this.workers = [];
    this.excs = [];
    this.trucks = [];
    this.chunks = [];
    this.bombs = [];
    this.slides = [];
    this.queue = [];
    this.events = [];
    this.income = 0;
    this.sold = 0;
    this.left = this.total;
    this.sync();
  }
  // what is the player's for good. Skills that were not picked yet come along too
  get mine() {
    const s = this.s;
    return {
      skills: s.skills,
      drives: s.drives,
      picks: -this.owed,
      wait: this.waits,
      used: s.used,
      prestige: s.prestige,
      high: this.high,
      sales: s.sales,
    };
  }
  next() {
    const { money, up, ore } = this.s;
    return new Sim({ ...this.mine, hill: this.hill + 1, money, up, ore });
  }
  // the highest hill ever
  get high() {
    return Math.max(this.hill, this.s.high);
  }
  get canPrestige() {
    return this.hill > PRESTIGE.hill || (this.hill === PRESTIGE.hill && this.s.cleared);
  }
  prestige() {
    return this.canPrestige ? new Sim({ ...this.mine, prestige: this.s.prestige + 1 }) : null;
  }
  hide() {
    const list = [
      ...'gold '.repeat(8).trim().split(' '),
      ...'crate '.repeat(5).trim().split(' '),
      ...'cave '.repeat(4).trim().split(' '),
      'chest',
      'chest',
      'chest',
      'bones',
      'bones',
    ];
    if (rnd() < DRIVE_ODDS) list.push('drive');
    return list.map((id, n) => {
      let x, z, h;
      do {
        const a = rnd() * 6.283,
          r = Math.sqrt(rnd()) * 23;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        h = this.height(x, z);
      } while (h < 2.5);
      return {
        id,
        x,
        z,
        y: n % 4 === 0 && id !== 'drive' ? h - 0.9 - rnd() * 0.5 : h * (0.12 + 0.7 * rnd()),
        got: false,
      };
    }); // every fourth one lies just under the grass
  }
  mass() {
    let t = 0;
    for (const v of this.h) t += v;
    return t * this.cm;
  }
  L(id) {
    return this.s.up[id] || 0;
  }
  K(id) {
    return this.s.skills[id];
  }
  get tool() {
    return TOOLS[this.L('tool')];
  }
  get arms() {
    return 1.25 ** this.L('tech');
  }
  get every() {
    return this.tool.every / (1 + GIVES.fast(this.K('fast')) / 100);
  }
  get power() {
    return this.tool.power * this.arms;
  }
  get chunkT() {
    return this.tool.chunk * this.arms * (1 + GIVES.big(this.K('big')) / 100);
  }
  // what the hill adds to the dynamite
  get boost() {
    const late = Math.max(0, this.hill - BLAST_END);
    return BLAST_STEP ** Math.max(0, this.hill - late - BLAST_FROM) * BLAST_LATE ** late;
  }
  get blast() {
    return 55 * 1.3 ** this.L('dyn') * this.boost * PRESTIGE.blast ** this.s.prestige;
  }
  get maxSticks() {
    return 3 + this.K('stick');
  }
  get stickTime() {
    return 7 / (1 + GIVES.stick(this.K('stick')) / 100);
  }
  get bossMul() {
    return 1 + GIVES.boss(this.K('boss')) / 100;
  }
  get workerLoad() {
    return 5 * 1.4 ** this.L('crew') * this.bossMul;
  }
  get excRate() {
    return 9 * 1.4 ** this.L('bucket') * this.bossMul;
  }
  get speed() {
    return 7;
  }
  get sense() {
    return 1.6 + GIVES.nose(this.K('nose'));
  }
  get done() {
    return 1 - this.left / this.total;
  }
  // ---------- skill picks ----------
  open(q) {
    return this.K(q.id) < q.max && (!q.req || this.K(q.req) > 0);
  }
  get owed() {
    return SKILLS.some((q) => this.open(q)) ? Math.min(10, Math.floor(this.done * 10 + 0.5 + 1e-6)) - this.s.picks : 0;
  }
  deal() {
    if (this.s.offer) return this.s.offer;
    const a = SKILLS.filter((q) => this.open(q));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return (this.s.offer = a.slice(0, 3).map((q) => q.id));
  }
  take(id) {
    if (this.owed <= 0 || !this.s.offer?.includes(id)) return false;
    this.s.skills[id]++;
    this.s.picks++;
    this.s.offer = null;
    if (id === 'stick') this.s.sticks++;
    return true;
  }
  height(x, z) {
    const u = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL)),
      v = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL));
    const i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * N + i,
      h = this.h;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b;
  }
  mat(k, h) {
    const d = this.orig[k] - h,
      n = this.n1[k],
      m = this.n2[k];
    let t = d + (n - 0.5) * 5 + Math.sin(h * 1.7 + n * 9) * 0.7;
    let id = t < 1.8 ? 0 : t < 4.6 ? 1 : t < 6.6 ? 2 : t < 9.5 ? 3 : t < 12.5 ? 4 : 5;
    if (d > 0.6 && id < 4 && m + 0.12 * Math.sin(h * 3 + n * 20) > 0.8) id++;
    return id;
  }
  // Remove up to `tonnes` around a point. Returns tonnes per material.
  dig(x, z, r, tonnes) {
    const out = zeros(),
      i0 = Math.round((x + HALF) / CELL),
      j0 = Math.round((z + HALF) / CELL);
    let leftT = tonnes;
    const step = Math.max(0.03, tonnes / this.cm / (Math.PI * (r / CELL) ** 2) / 4);
    for (let pass = 0; pass < 14 && leftT > 1e-6; pass++) {
      const R = Math.ceil(r / CELL);
      let ws = 0;
      const cs = [];
      for (let j = Math.max(1, j0 - R); j <= Math.min(N - 2, j0 + R); j++)
        for (let i = Math.max(1, i0 - R); i <= Math.min(N - 2, i0 + R); i++) {
          const k = j * N + i;
          if (this.h[k] <= 0) continue;
          const q = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z) / r;
          if (q >= 1) continue;
          const w = 1 - q * q;
          ws += w;
          cs.push(k, w);
        }
      if (!ws) {
        r *= 1.4;
        if (r > 14) break;
        continue;
      }
      const want = Math.min(leftT, step * this.cm * ws);
      for (let c = 0; c < cs.length; c += 2) {
        const k = cs[c],
          dh = Math.min(this.h[k], ((want / this.cm) * cs[c + 1]) / ws, step * 2);
        out[this.mat(k, this.h[k])] += dh * this.cm;
        this.h[k] -= dh;
        if (this.h[k] < 0.04) {
          out[0] += this.h[k] * this.cm;
          leftT -= this.h[k] * this.cm;
          this.h[k] = 0;
        }
        leftT -= dh * this.cm;
        this.dirty[k] = 1;
      }
    }
    this.anyDirty = true;
    this.slump(i0, j0, Math.ceil(r / CELL) + 3);
    const got = sum(out);
    this.left = Math.max(0, this.left - got);
    this.dug += got;
    return out;
  }
  slump(i0, j0, R) {
    const h = this.h,
      max = 0.62;
    for (let p = 0; p < 3; p++)
      for (let j = Math.max(1, j0 - R); j <= Math.min(N - 2, j0 + R); j++)
        for (let i = Math.max(1, i0 - R); i <= Math.min(N - 2, i0 + R); i++) {
          const k = j * N + i;
          for (const o of [1, -1, N, -N]) {
            const d = h[k] - h[k + o];
            if (d > max) {
              const m = (d - max) * 0.5;
              h[k] -= m;
              h[k + o] += m;
              this.dirty[k] = this.dirty[k + o] = 1;
            }
          }
        }
  }
  // ---------- money ----------
  mult(i) {
    const m = this.mk[i];
    return Math.exp(m.w) * (m.boomT > 0 ? m.boom : 1);
  }
  price(i) {
    return MATS[i].price * 1.2 ** this.L('crush') * this.mult(i) * PRESTIGE.money ** this.s.prestige;
  }
  cash(v) {
    this.s.money += v;
    this.s.earned += v;
    this.sold += v;
    return v;
  }
  // Pays for gravel and stone, and puts the ore away. mul: a smashed chunk gives more of both
  pay(a, mul = 1) {
    let v = 0;
    a.forEach((q, i) => {
      if (i < ORE) v += q * this.price(i);
      else this.s.ore[i] += q * mul;
      this.s.stock[i] += q;
    });
    return this.cash(v * mul);
  }
  // What the market pays now. pct: 100 is the normal price. good: 100 or more, so it is time to sell
  // value: of all the ore, green: of the ore with a good price, sell: is there any of that
  quote() {
    const rows = [];
    let value = 0,
      green = 0;
    for (let i = ORE; i < MATS.length; i++) {
      const pct = Math.round(this.mult(i) * 100),
        t = this.s.ore[i],
        v = t * this.price(i),
        good = pct >= 100;
      value += v;
      if (good) green += v;
      rows.push({ i, name: MATS[i].name, price: this.price(i), pct, good, t, v, boom: Math.max(0, this.mk[i].boomT) });
    }
    return { rows, value, green, sell: green >= 1 };
  }
  // Sells these ores, or all of them
  sell(list = this.quote().rows.map((q) => q.i)) {
    let v = 0;
    for (const i of list) {
      if (!(i >= ORE) || !this.s.ore[i]) continue;
      v += this.s.ore[i] * this.price(i);
      this.s.ore[i] = 0;
    }
    if (!v) return 0;
    this.s.sales++;
    this.s.money += v;
    this.s.earned += v;
    this.events.push({ t: 'sold', v });
    return v;
  }
  // ---------- you ----------
  size(t) {
    return Math.cbrt((t / this.rho) * 0.239);
  } // radius of a ball of rock weighing t
  hit(x, z, dx = 0, dz = 0) {
    const C = this.crack,
      got = this.dig(x, z, Math.max(this.tool.r, this.size(this.power) * 1.3), this.power),
      v = this.pay(got);
    if (Math.hypot(C.x - x, C.z - z) > 4 + this.size(this.chunkT)) C.v *= 0.5;
    C.x = x;
    C.z = z;
    C.v += this.tool.every / 0.42 / HITS[Math.min(this.K('fault'), HITS.length - 1)];
    if (C.v >= 0.999) {
      C.v = Math.max(0, C.v - 1);
      const r = this.size(this.chunkT);
      this.shear(x + dx * r * 0.7, z + dz * r * 0.7, this.chunkT, -dx, -dz);
    }
    return { got, v };
  }
  shear(x, z, t, ox, oz, up = 4) {
    const y = this.height(x, z),
      m = this.dig(x, z, this.size(t) * 1.25, t),
      q = sum(m);
    if (q < 0.01) return null;
    if (this.K('gold') && rnd() < 0.08 * this.K('gold')) {
      m.fill(0);
      m[5] = q;
    }
    const a = Math.atan2(oz, ox) + (rnd() < 0.5 ? -1 : 1) * (0.75 + rnd() * 0.5), // past you, not into your face
      c = this.throwChunk(m, x, y, z, Math.cos(a) * (2 + rnd() * 2), up + rnd() * 2, Math.sin(a) * (2 + rnd() * 2));
    this.events.push({ t: 'crack', x, y, z, r: c.r, m });
    return c;
  }
  throwChunk(m, x, y, z, vx, vy, vz) {
    if (this.chunks.length >= 40) this.burst(this.chunks[0], 1);
    const c = {
      m,
      x,
      y: y + 0.5,
      z,
      vx,
      vy,
      vz,
      r: this.size(sum(m)),
      age: 0,
      rest: 0,
      roll: 0,
      fuse: rnd() < 0.2 * this.K('chain'),
      gold: m[5] > sum(m) * 0.7,
    };
    this.chunks.push(c);
    return c;
  }
  burst(c, mul) {
    const i = this.chunks.indexOf(c);
    if (i < 0) return 0;
    this.chunks.splice(i, 1);
    const v = this.pay(c.m, mul);
    this.events.push({ t: 'burst', x: c.x, y: c.y, z: c.z, r: c.r, m: c.m, v, mul });
    return v;
  }
  smash(c) {
    return this.burst(c, 2);
  } // hitting a chunk yourself pays double
  stomp(x, z) {
    const n = this.K('stomp');
    if (!n || this.height(x, z) < 0.4) return false;
    this.shear(x, z, this.chunkT * GIVES.stomp(n), rnd() - 0.5, rnd() - 0.5, 5);
    this.slide({ x, z, r: 4, t: 0.6, a: 1 });
    return true;
  }
  // ---------- dynamite ----------
  throwStick(x, y, z, vx, vy, vz) {
    if (this.s.sticks < 1) return false;
    this.s.sticks--;
    this.bombs.push({ x, y, z, vx, vy, vz, t: 1.7, k: 1 });
    return true;
  }
  explode(x, z, t = this.blast, main = true) {
    const y = this.height(x, z),
      R = this.size(t),
      got = this.dig(x, z, Math.max(1.6, R * 1.5), t),
      q = sum(got),
      v = this.pay(got.map((a) => a * 0.5));
    const n = q > 0.01 ? (main ? 4 : 2) : 0;
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283,
        w = 3 + rnd() * 5;
      this.throwChunk(
        got.map((a) => (a * 0.5) / n),
        x,
        y,
        z,
        Math.cos(a) * w,
        7 + rnd() * 5,
        Math.sin(a) * w,
      );
    }
    this.slide({
      x,
      z,
      // as wide as the blast, but it gets only a part of the boost. Levels after 2 dig deeper, not wider
      r: (this.size(t / this.boost ** 0.5) * 2.6 + Math.min(1.5, R * 1.5)) * (1 + 0.5 * Math.min(2, this.K('slide'))),
      t: main ? 1.4 : 0.7,
      a: 1 + GIVES.slide(this.K('slide')),
    });
    this.events.push({ t: 'boom', x, y, z, r: R, m: got, v, main });
    return got;
  }
  // Big slides are slow to work out, so the oldest stop when there are too many
  slide(o) {
    this.slides.push(o);
    let q = 0;
    for (let i = this.slides.length - 1; i >= 0; i--)
      if ((q += Math.min(this.slides[i].r, HALF) ** 2) > 2000 && i < this.slides.length - 1) {
        this.slides.splice(0, i + 1);
        break;
      }
  }
  // Loose rock flows downhill for a moment, and some of it breaks up and sells on the way
  slip(o, dt) {
    const h = this.h,
      i0 = Math.round((o.x + HALF) / CELL),
      j0 = Math.round((o.z + HALF) / CELL),
      R = Math.ceil(o.r / CELL),
      got = zeros(),
      f = Math.min(0.24, dt * 5);
    for (let j = Math.max(1, j0 - R); j <= Math.min(N - 2, j0 + R); j++)
      for (let i = Math.max(1, i0 - R); i <= Math.min(N - 2, i0 + R); i++) {
        if ((i - i0) ** 2 + (j - j0) ** 2 > R * R) continue;
        const k = j * N + i;
        if (h[k] <= 0.05) continue;
        let b = k,
          d = 0.46 / o.a ** 0.5;
        for (const q of [1, -1, N, -N])
          if (h[k] - h[k + q] > d) {
            d = h[k] - h[k + q];
            b = k + q;
          }
        if (b === k) continue;
        const m = Math.min(h[k], (d - 0.46 / o.a ** 0.5) * f),
          l = m * 0.12;
        got[this.mat(k, h[k])] += l * this.cm;
        h[k] -= m;
        h[b] += m - l;
        this.dirty[k] = this.dirty[b] = 1;
      }
    const q = sum(got);
    if (q > 0) {
      this.left = Math.max(0, this.left - q);
      this.anyDirty = true;
      this.pay(got);
    }
    return q;
  }
  // ---------- airstrike and atom bomb ----------
  has(id) {
    return this.high >= STRIKES[id].hill;
  }
  // The timers to keep. A strike that has not landed yet can be called again
  get waits() {
    const w = { ...this.s.wait };
    for (const o of this.strikes) if (o.id === 'nuke' || o.bombs.length === 12) w[o.id] = 0;
    return w;
  }
  // the middle of the rock that is left
  middle() {
    let x = 0,
      z = 0,
      q = 0;
    for (let k = 0; k < N * N; k++) {
      const h = this.h[k];
      if (!h) continue;
      q += h;
      x += h * ((k % N) * CELL - HALF);
      z += h * (((k / N) | 0) * CELL - HALF);
    }
    return q ? { x: x / q, z: z / q } : { x: 0, z: 0 };
  }
  call(id) {
    const s = this.s;
    if (!this.has(id) || s.wait[id] > 0 || s.cleared) return false;
    const { wait, at } = STRIKES[id],
      { x, z } = this.middle(),
      a = rnd() * 6.283,
      o = { id, x, z, a, t: 0, bombs: [] };
    s.wait[id] = wait;
    s.used[id]++;
    if (id === 'air') {
      o.due = this.total * STRIKES.air.share;
      // three planes with four bombs each
      for (let i = 0; i < 12; i++) {
        const side = ((i % 3) - 1) * 9,
          on = (((i / 3) | 0) - 1.5) * 9,
          b = { x: x + Math.cos(a) * on - Math.sin(a) * side, z: z + Math.sin(a) * on + Math.cos(a) * side };
        if (this.height(b.x, b.z) < 1) Object.assign(b, this.pick(x, z, 40));
        o.bombs.push({ ...b, at: at + on / 30 + (i % 3) * 0.09 });
      }
      o.bombs.sort((p, q) => p.at - q.at);
    }
    this.strikes.push(o);
    this.events.push({ t: 'call', id, o });
    return true;
  }
  fly(dt) {
    const w = this.s.wait;
    for (const id in STRIKES) w[id] = Math.max(0, w[id] - dt);
    for (const o of [...this.strikes]) {
      o.t += dt;
      if (o.id === 'nuke') {
        if (o.t < STRIKES.nuke.at) continue;
        this.nuke(o);
        this.strikes.splice(this.strikes.indexOf(o), 1);
        continue;
      }
      while (o.bombs.length && o.t >= o.bombs[0].at) {
        const b = o.bombs.shift();
        this.bomb(o, b.x, b.z, o.due / (o.bombs.length + 1));
      }
      if (o.bombs.length) continue;
      this.strikes.splice(this.strikes.indexOf(o), 1);
      // what did not fit where the bombs fell
      for (let i = 0; i < 12 && o.due > this.total * 0.002; i++) {
        const b = this.pick(o.x, o.z, 40);
        if (!b) break;
        this.bomb(o, b.x, b.z, o.due);
      }
    }
  }
  bomb(o, x, z, t) {
    const y = this.height(x, z),
      r = this.size(t),
      got = this.dig(x, z, Math.max(2, r * 1.6), t),
      q = sum(got);
    o.due -= q;
    if (q < 0.01) return;
    const v = this.pay(got.map((m) => m * 0.94));
    for (let i = 0; i < 2; i++) {
      const a = rnd() * 6.283,
        w = 4 + rnd() * 6;
      this.throwChunk(
        got.map((m) => m * 0.03),
        x,
        y,
        z,
        Math.cos(a) * w,
        8 + rnd() * 5,
        Math.sin(a) * w,
      );
    }
    this.events.push({ t: 'boom', x, y, z, r, m: got, v, main: true, air: true });
  }
  // One crater, as wide as it takes to get half of the hill
  nuke({ x, z }) {
    const want = Math.min(this.mass(), this.total * STRIKES.nuke.share) / this.cm,
      far = (k) => Math.hypot((k % N) * CELL - HALF - x, ((k / N) | 0) * CELL - HALF - z),
      gone = (d, R) => Math.max(0, Math.min(1, (R * 1.25 - d) / (R * 0.5))), // all of it in the middle, less at the edge
      got = zeros(),
      y = this.height(x, z);
    let a = 0,
      b = 120;
    for (let n = 0; n < 18; n++) {
      const R = (a + b) / 2;
      let q = 0;
      for (let k = 0; k < N * N; k++) if (this.h[k]) q += this.h[k] * gone(far(k), R);
      if (q < want) a = R;
      else b = R;
    }
    for (let k = 0; k < N * N; k++) {
      if (!this.h[k]) continue;
      const d = this.h[k] * gone(far(k), b);
      if (!d) continue;
      // half of it from the top layer and half from deeper, so the good rock pays too
      got[this.mat(k, this.h[k])] += (d / 2) * this.cm;
      got[this.mat(k, this.h[k] - d / 2)] += (d / 2) * this.cm;
      this.h[k] -= d;
      this.dirty[k] = 1;
    }
    this.anyDirty = true;
    this.left = Math.max(0, this.left - sum(got));
    const v = this.pay(got.map((m) => m * 0.95));
    for (let i = 0; i < 10; i++) {
      const c = (i / 10) * 6.283 + rnd() * 0.4,
        w = 9 + rnd() * 9;
      this.throwChunk(
        got.map((m) => m * 0.005),
        x + Math.cos(c) * b * 0.6,
        y + 2,
        z + Math.sin(c) * b * 0.6,
        Math.cos(c) * w,
        12 + rnd() * 8,
        Math.sin(c) * w,
      );
    }
    this.events.push({ t: 'nuke', x, y, z, r: b, m: got, v });
  }
  // ---------- hidden things ----------
  worth(share) {
    return (
      this.total * share * 45 * 1.2 ** this.L('crush') * (1 + 0.5 * this.K('nose')) * PRESTIGE.money ** this.s.prestige
    );
  } // a share of what the whole hill is worth
  check() {
    for (const f of this.finds) {
      if (f.got || this.height(f.x, f.z) > f.y + 0.15) continue;
      f.got = true;
      this.s.found[f.id] = (this.s.found[f.id] || 0) + 1;
      const e = { t: 'find', id: f.id, x: f.x, y: f.y, z: f.z, v: 0 };
      if (f.id === 'gold') e.v = this.cash(this.worth(0.0025));
      else if (f.id === 'bones') e.v = this.cash(this.worth(0.012));
      else if (f.id === 'crate') this.s.sticks = this.maxSticks + 3;
      else if (f.id === 'cave')
        for (let i = 0; i < 5; i++)
          this.queue.push({
            t: 0.3 + i * 0.22,
            x: f.x + (rnd() - 0.5) * 9,
            z: f.z + (rnd() - 0.5) * 9,
            w: this.total * 0.0035,
          });
      else if (f.id === 'chest') {
        const u = UPS.filter((u) => this.L(u.id) < u.max && this.avail(u) && u.id !== 'tool')
            .sort((a, b) => this.cost(b) - this.cost(a))
            .slice(0, 4),
          p = u[(rnd() * u.length) | 0];
        this.s.up[p.id]++;
        this.sync();
        e.up = p.name;
      } else if (f.id === 'drive') this.s.drives++;
      this.events.push(e);
    }
  }
  cost(u) {
    const l = this.L(u.id);
    return u.costs ? u.costs[l] : Math.round(u.base * u.grow ** l);
  }
  avail(u) {
    return !u.req || u.req(this.s);
  }
  buy(id) {
    const u = UPS.find((u) => u.id === id);
    if (this.L(id) >= u.max || !this.avail(u)) return false;
    const c = this.cost(u);
    if (this.s.money < c) return false;
    this.s.money -= c;
    this.s.up[id]++;
    this.sync();
    return true;
  }
  sync() {
    while (this.workers.length < this.L('worker'))
      this.workers.push({ x: -5 + rnd() * 10, z: 43 + rnd() * 3, st: 0, t: 0, v: 1.3 + rnd() * 0.4, load: null, a: 0 });
    while (this.excs.length < this.L('exc'))
      this.excs.push({ x: 14 + this.excs.length * 2, z: 36, st: 0, t: 0, a: Math.PI });
  }
  pick(hx, hz, few, others = []) {
    let b = null,
      bs = -1e9;
    for (let n = 0; n < few; n++) {
      const x = (rnd() * 2 - 1) * 36,
        z = (rnd() * 2 - 1) * 36,
        h = this.height(x, z);
      if (h < 0.25) continue;
      const s =
        -Math.hypot(x - hx, z - hz) +
        h * 0.8 +
        rnd() * 8 -
        others.reduce((q, o) => q + (o.to ? Math.max(0, 11 - Math.hypot(o.to.x - x, o.to.z - z)) * 4 : 0), 0);
      if (s > bs) {
        bs = s;
        b = { x, z };
      }
    }
    return b;
  }
  go(o, x, z, v, dt, stop = 0.3) {
    const dx = x - o.x,
      dz = z - o.z,
      d = Math.hypot(dx, dz);
    if (d <= stop) return true;
    const m = Math.min(d, v * dt);
    o.x += (dx / d) * m;
    o.z += (dz / d) * m;
    let da = Math.atan2(dx, dz) - o.a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    o.a += da * Math.min(1, dt * 6);
    return false;
  }
  tick(dt) {
    const s = this.s;
    if (s.cleared) return;
    s.time += dt;
    if (this.left < this.total * 0.03) {
      // the last thin layer goes by itself
      const f = Math.exp(-dt * 1.6),
        got = zeros();
      let rest = 0;
      for (let k = 0; k < N * N; k++)
        if (this.h[k] > 0) {
          let d = this.h[k] * (1 - f);
          if (this.h[k] < 0.03) d = this.h[k];
          got[this.mat(k, this.h[k])] += d * this.cm;
          this.h[k] -= d;
          rest += this.h[k];
          this.dirty[k] = 1;
        }
      this.anyDirty = true;
      this.pay(got);
      this.left = rest * this.cm;
      if (rest < 1) {
        this.left = 0;
        this.h.fill(0);
        for (const c of [...this.chunks]) this.burst(c, 1);
        this.check();
        s.cleared = true;
        this.events.push({ t: 'cleared' });
        return;
      }
    }
    if (s.sticks < this.maxSticks) {
      if ((s.charge += dt / this.stickTime) >= 1) {
        s.charge = 0;
        s.sticks++;
      }
    } else s.charge = 0;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.t -= dt;
      b.vy -= 16 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const g = this.height(b.x, b.z) + 0.08;
      if (b.y < g) {
        b.y = g;
        b.vx = b.vy = b.vz = 0;
        if (b.k) b.t = Math.min(b.t, 0.45);
      }
      if (b.t > 0) continue;
      this.bombs.splice(i, 1);
      this.explode(b.x, b.z, this.blast * (b.k ? 1 : 0.5 / this.boost ** 0.5), !!b.k);
      if (b.k)
        for (let n = 0; n < 2 * this.K('cluster'); n++) {
          const a = rnd() * 6.283,
            w = 5 + rnd() * 4;
          this.bombs.push({
            x: b.x,
            y: b.y + 1,
            z: b.z,
            vx: Math.cos(a) * w,
            vy: 8,
            vz: Math.sin(a) * w,
            t: 0.9 + n * 0.16,
            k: 0,
          });
        }
    }
    this.fly(dt);
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      if ((q.t -= dt) <= 0) {
        this.queue.splice(i, 1);
        this.explode(q.x, q.z, q.w);
      }
    }
    for (let i = this.slides.length - 1; i >= 0; i--) {
      const o = this.slides[i];
      if ((o.t -= dt) <= 0) this.slides.splice(i, 1);
      else if (this.slip(o, dt) > 0 && rnd() < dt * 20) {
        const a = rnd() * 6.283,
          r = Math.sqrt(rnd()) * o.r;
        this.events.push({ t: 'slip', x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, r: o.r });
      }
    }
    for (const c of [...this.chunks]) this.roll(c, dt);
    this.check();
    for (const w of this.workers) {
      if (w.st === 0) {
        if (!w.to || this.height(w.to.x, w.to.z) < 0.15) w.to = this.pick(HOPPER.x, HOPPER.z, 25);
        if (w.to && this.go(w, w.to.x, w.to.z, 4 * w.v, dt, 1)) {
          w.st = 1;
          w.t = 2.5;
        }
      } else if (w.st === 1) {
        w.t -= dt;
        if (w.t <= 0) {
          w.load = this.dig(w.to.x, w.to.z, Math.max(0.8, this.size(this.workerLoad) * 1.3), this.workerLoad);
          w.st = 2;
          this.events.push({ t: 'chip', x: w.to.x, z: w.to.z, m: w.load });
        }
      } else if (this.go(w, HOPPER.x, HOPPER.z, 3.6 * w.v, dt, 2.5)) {
        this.pay(w.load);
        w.load = null;
        w.to = null;
        w.st = 0;
      }
    }
    for (const e of this.excs) {
      if (!e.to || this.height(e.to.x, e.to.z) < 0.25)
        e.to = this.pick(
          DOCK.x,
          DOCK.z,
          60,
          this.excs.filter((o) => o !== e),
        );
      if (!e.to) continue;
      e.dig = this.go(e, e.to.x, e.to.z, 4, dt, 4.5);
      if (e.dig && (e.t += dt) > 3) {
        e.t = 0;
        const g = this.dig(e.to.x, e.to.z, Math.max(1.8, this.size(this.excRate * 3) * 1.3), this.excRate * 3);
        this.pay(g);
        this.events.push({ t: 'chip', x: e.to.x, z: e.to.z, m: g, big: 1 });
      }
    }
    this.income += (this.sold / dt - this.income) * Math.min(1, dt / 12);
    this.sold = 0;
    this.mk.forEach((m) => {
      m.w += (-m.w * dt) / 50 + (rnd() + rnd() + rnd() - 1.5) * 0.1 * Math.sqrt(dt);
      m.w = Math.max(-0.5, Math.min(0.5, m.w));
      if (m.boomT > 0) m.boomT -= dt;
    });
    if ((this.newsT -= dt) <= 0) {
      this.newsT = 60 + rnd() * 40;
      const i = ORE + ((rnd() * (MATS.length - ORE)) | 0);
      this.mk[i].boom = 3;
      this.mk[i].boomT = 40; // long enough to run to the market
      this.events.push({ t: 'news', text: `${MATS[i].name} shortage: 3x the price for 40 seconds` });
    }
  }
  roll(c, dt) {
    c.age += dt;
    c.vy -= 15 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    const lim = 60,
      d = Math.hypot(c.x, c.z);
    if (d > lim) {
      c.x *= lim / d;
      c.z *= lim / d;
      c.vx = c.vz = 0;
    }
    const g = this.height(c.x, c.z) + c.r * 0.75;
    if (c.y > g + 0.05) return;
    if (c.vy < -5) {
      this.events.push({ t: 'thud', x: c.x, y: g, z: c.z, r: c.r });
      // tiny ones do not explode, or it would never end
      if (c.fuse && sum(c.m) > this.blast * 0.02) {
        const t = Math.min(this.blast * 0.6, sum(c.m) * 1.5);
        this.burst(c, 1.5);
        return void this.explode(c.x, c.z, t, false);
      }
      c.vy *= -0.35;
    } else c.vy = Math.max(0, c.vy * 0.5);
    c.y = g;
    const gx = this.height(c.x + 0.7, c.z) - this.height(c.x - 0.7, c.z),
      gz = this.height(c.x, c.z + 0.7) - this.height(c.x, c.z - 0.7),
      sl = Math.hypot(gx, gz),
      f = Math.exp(-dt * (sl > 0.15 ? 0.5 : 1.3));
    c.vx = (c.vx - gx * 9 * dt) * f;
    c.vz = (c.vz - gz * 9 * dt) * f;
    const v = Math.hypot(c.vx, c.vz);
    c.roll += (v / c.r) * dt;
    if (this.K('snow') && v > 1.5 && sl > 0.12 && sum(c.m) < this.chunkT * 6) {
      const got = this.dig(c.x, c.z, Math.max(0.8, c.r * 0.8), sum(c.m) * 2.2 * this.K('snow') * dt);
      got.forEach((q, i) => (c.m[i] += q));
      c.r = this.size(sum(c.m));
    }
    if ((v < 0.8 && (c.rest += dt) > 5) || c.age > 25) this.burst(c, 1);
  }
  save() {
    const q = new Uint16Array(this.h.length);
    this.h.forEach((v, i) => (q[i] = Math.min(65535, Math.round(v * 2000))));
    let b = '',
      u = new Uint8Array(q.buffer);
    for (let i = 0; i < u.length; i += 4096) b += String.fromCharCode(...u.subarray(i, i + 4096));
    // rock still in the air is paid out, and its ore is put away
    const ore = [...this.s.ore];
    let w = 0;
    for (const m of [...this.chunks.map((c) => c.m), ...this.workers.filter((w) => w.load).map((w) => w.load)])
      m.forEach((q, i) => (i < ORE ? (w += q * this.price(i)) : (ore[i] += q)));
    return JSON.stringify({
      v: 2,
      hill: this.hill,
      s: {
        ...this.s,
        money: this.s.money + w,
        ore,
        wait: this.waits,
      },
      finds: this.finds,
      h: btoa(b),
    });
  }
  static load(txt) {
    const d = JSON.parse(txt),
      m = new Sim({ hill: d.hill, up: d.s.up, skills: d.s.skills });
    Object.assign(m.s, d.s, { up: m.s.up, skills: m.s.skills });
    m.finds = d.finds;
    const b = atob(d.h),
      u = Uint8Array.from(b, (c) => c.charCodeAt(0));
    new Uint16Array(u.buffer).forEach((v, i) => (m.h[i] = v / 2000));
    m.left = m.mass();
    m.sync();
    return m;
  }
}
