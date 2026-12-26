// The rules of Jone's Survivors. No pictures or sounds here, so the rules can be checked without a browser.
import { LONG } from './unlock.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const TILE = 16,
  FW = 100 * TILE,
  FH = 72 * TILE,
  START = { x: FW / 2, y: FH / 2 },
  // the hero and the goblins stay inside the fences
  AREA = { l: 26, r: FW - 26, t: 84, b: FH - 34 },
  HP = 7,
  SPEED = 82,
  REACH = 38,
  SWING = 0.55,
  HALF = 1.25, // half of the swing's width, in radians
  RISE = 0.7, // a goblin climbs out of the ground this long and can not hug yet
  SAFE = 1.1, // after a hug nobody can hurt the hero for this long
  MOST = 420,
  AWAY = 460; // whoever is left this far behind digs down and comes up again near the hero
// The archer: weaker up close, but hits from far away.
export const BOW = {
  range: 150, // how far an arrow flies
  wait: 0.9, // seconds between shots
  speed: 330,
  pierce: 5, // goblins one arrow goes through
  fan: 0.17, // radians between arrows
};
// The leaf staff: a slow ball of leaves flies over the goblins, and hits everybody around the place where it lands.
export const STAFF = {
  range: 140,
  wait: 1.4,
  speed: 120,
  burst: 62, // how far the burst reaches
  hit: 2, // hp a goblin loses
  feet: 10, // the burst always stays this far away from the hero's feet
  near: 40, // whoever is closer than this has walked under the leaves before they land
};
// Two daggers: very quick stabs in a narrow line straight ahead.
export const DAGGERS = {
  reach: 50,
  wait: 0.3,
  wide: 10, // half of the width of the line
};
// Nightshade spits poison. The puddles stay on the ground and hurt every goblin inside
export const POISON = {
  range: 105, // how far it can spit
  wait: 1.1,
  speed: 170,
  r: 22.5, // size of a puddle
  life: 3, // seconds a puddle stays
  every: 0.4, // seconds between two hits of a puddle
  feet: 6, // a puddle always lands this far away from the feet
};
// The strange grass at the edge of the farm: stand still on it for so many seconds
export const GRASS = { stay: 3, touch: 14 };
// Every hero has one special attack. wait: seconds until it can be used again
// hard: hp a boss loses from one hit
export const POWER = {
  wait: 20,
  // a plant that shoots seeds
  sword: { grow: 0.8, life: 10, every: 0.4, far: 170, speed: 230, hits: 2, hard: 2 },
  // arrows rain on one place
  bow: { r: 58, life: 2.6, every: 0.3, far: 190, hard: 3 },
  // leaves whirl around the hero and push goblins away
  staff: { r: 56, life: 3, every: 0.25, push: 230, hard: 2 },
  // three quick fans of daggers
  daggers: { times: 3, gap: 0.14, count: 5, fan: 0.2, speed: 300, far: 180, hits: 3, hard: 3 },
  // a sprout that fights. see: it goes for goblins this close to the hero, bait: goblins this close go for the sprout
  plant: { hp: 14, see: 100, bait: 48, speed: 86, reach: 17, every: 0.45, safe: 0.6, hard: 3 },
};
export const POWERS = {
  sword: { name: 'Seed plant', about: 'Plants a seed. It grows and shoots at goblins for 10 seconds.' },
  bow: { name: 'Arrow rain', about: 'Arrows fall on the biggest crowd, or where you point with the mouse.' },
  staff: { name: 'Leaf whirl', about: 'Leaves whirl around you for 3 seconds and push goblins away.' },
  daggers: { name: 'Dagger throw', about: 'Throws three quick fans of daggers.' },
  plant: {
    name: 'Little sprout',
    about: 'Calls a small plant that bites goblins. If it dies, you can call a new one after 20 seconds.',
  },
};
// A golden circle: the hero has to stay in it. A hit starts the count again, walking out only stops it.
// first, more: it comes after first to first + more seconds. wait: the same for the next one. life: then it is gone
export const HOLD = { first: 60, more: 60, wait: 80, r: 52, stay: 10, life: 45 };
// A rainbow, once in a round. A pot of gold stands where it lands
export const RAINBOW = { first: 120, more: 60, life: 50, wide: 300, far: 680, touch: 17 };
// The dodge: a quick dash the way the hero walks. Nothing can hurt the hero during it.
// One tile is about a metre, so this is five metres.
// wait: seconds until one used dodge is back. hit: how close the Farmer or the Rogue must pass to hit somebody
export const DODGE = { far: 5 * TILE, time: 0.17, wait: 6, after: 0.15, hit: 17 };
// Bosses throw axes. They come every minute, and every time there are more of them.
export const BOSS = {
  every: 60,
  aim: 0.6, // a boss lifts the axe this long before it flies
  lock: 0.3, // and this long before it he stops following the hero, so a step aside helps
  far: 260,
  axe: 230, // speed of an axe
  hit: 2, // hearts one axe takes
  sword: 4, // a boss loses this much hp from one swing
  arrow: 4, // and this much from one arrow
  leaf: 10, // one burst of leaves
  stab: 2, // one stab
  poison: 2, // one hit of a puddle
  calm: 0.5, // this part of the goblins comes while new bosses are alive
  rest: 40, // but only for so many seconds
};
// hp grows by "more" every minute. axes: how many fly at once, fan: radians between them
export const BOSSES = {
  red: { hp: 75, more: 20, r: 13, v: 36, wait: 2, axes: 1, fan: 0, gems: 5, heal: 2 },
  purple: { hp: 220, more: 50, r: 20, v: 30, wait: 2.4, axes: 5, fan: 0.3, gems: 12, heal: 4 },
};
// 1st minute: one red. 2nd: two red. 3rd: two red and a purple giant. Then one more every minute, in turns
export const wave = (n) => ({ red: n < 4 ? Math.min(n, 2) : 1 + Math.floor(n / 2), purple: Math.floor((n - 1) / 2) });
// sword: the Farmer, who has a pitchfork now. bow: the Archer. staff: the Leprechaun. daggers: the Rogue. plant: Nightshade
// These short names are in saves and on the leaderboard, so they stay as they are
export const HEROES = ['sword', 'bow', 'staff', 'daggers', 'plant'];
// who hits everybody on the way of a dodge
export const CUTS = ['sword', 'daggers'];
// All heroes can learn the same skills. Some of them mean something else for another weapon.
const DODGES = { about: 'One more dodge before you have to wait' },
  OTHER = {
    bow: {
      dodge: DODGES,
      reach: { name: 'Stronger bow', about: 'Arrows fly 10% further and hit one more goblin' },
      wide: { name: 'More arrows', about: 'One more arrow with every shot' },
      fast: { about: 'Shoots 10% faster' },
    },
    staff: {
      dodge: DODGES,
      reach: { name: 'Bigger burst', about: 'The leaves burst 7% wider' },
      fast: { about: 'Casts 10% faster' },
    },
    daggers: {
      reach: { name: 'Longer daggers', about: 'Stabs reach 10% further' },
      wide: { name: 'Wide stabs', about: 'Hits goblins further to the side' },
      fast: { about: 'Stabs 10% faster' },
    },
    plant: {
      dodge: DODGES,
      reach: { name: 'Bigger puddles', about: 'Poison puddles get 8% bigger' },
      wide: { name: 'Sticky poison', about: 'Puddles stay half a second longer' },
      fast: { name: 'Upset stomach', about: 'Spits 10% faster' },
    },
  };
// The Leprechaun always has one ball of leaves: more of them were much too strong
export const learns = (k, who) => !(who === 'staff' && k === 'wide');
export const skill = (k, who) => ({ ...SKILLS[k], ...OTHER[who]?.[k] });
// Skills last until the round ends.
export const SKILLS = {
  reach: { name: 'Longer pitchfork', about: 'Reaches 10% further', max: 5 },
  fast: { name: 'Quick hands', about: 'Swings 10% faster', max: 6 },
  wide: { name: 'Wide swing', about: 'Hits more goblins at once', max: 4 },
  boots: { name: 'Good boots', about: 'Walk 6% faster', max: 5 },
  dodge: { name: 'Extra dodge', about: 'One more dodge, and every dodge hits', max: 3 },
  magnet: { name: 'Gem magnet', about: 'Pulls gems from further away', max: 5 },
  heart: { name: 'Big heart', about: 'One more heart, full right away', max: 3 },
  tough: { name: 'Thick shirt', about: 'Safe for longer after a hug', max: 4 },
};
// gems needed to get from this level to the next one
export const need = (lv) => 3 + lv * 5;
// gems and magnets this close come to the hero. The skill "Gem magnet" is only for gems
const NEAR = 30;
// the chance that a goblin drops a magnet, which pulls in every gem on the farm
export const MAGNET = 0.01;
// Special goblins come one by one: the first after "first" seconds, then every "wait" to "wait + more" seconds.
export const TYPES = {
  // yellow, twice as fast as the others
  quick: { first: 25, wait: 11, more: 11, speed: 2, hp: 0, gems: 1 },
  // a cooking pot on the head: slow, but needs two hits more
  pot: { first: 40, wait: 9, more: 8, speed: 0.75, hp: 2, gems: 3 },
  // stays away and throws tomatoes
  tomato: { first: 80, wait: 13, more: 11, speed: 1, hp: 0, gems: 2 },
};
// how the tomato goblin throws. stay: stops this far from the hero. A tomato is slow, so a hero can walk away from it
export const TOMATO = { stay: 115, far: 170, wait: 3, aim: 0.6, speed: 100, hit: 1 };
// how fast something thrown flies
export const pace = (m) => (m.tomato ? TOMATO.speed : BOSS.axe);
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
export const FIELDS = [
  { x: 5, y: 10, w: 14, h: 8, crop: 'cabbage' },
  { x: 27, y: 9, w: 13, h: 7, crop: 'corn' },
  { x: 60, y: 10, w: 14, h: 7, crop: 'tomato' },
  { x: 81, y: 9, w: 13, h: 9, crop: 'cabbage' },
  { x: 32, y: 25, w: 12, h: 7, crop: 'tomato' },
  { x: 57, y: 25, w: 13, h: 7, crop: 'corn' },
  { x: 5, y: 30, w: 12, h: 9, crop: 'corn' },
  { x: 83, y: 31, w: 12, h: 9, crop: 'tomato' },
  { x: 31, y: 40, w: 13, h: 8, crop: 'cabbage' },
  { x: 58, y: 41, w: 12, h: 8, crop: 'cabbage' },
  { x: 8, y: 54, w: 14, h: 9, crop: 'tomato' },
  { x: 35, y: 57, w: 13, h: 8, crop: 'corn' },
  { x: 61, y: 57, w: 14, h: 8, crop: 'tomato' },
  { x: 82, y: 54, w: 12, h: 9, crop: 'cabbage' },
];
const at = (kind, r, spots) => spots.map(([x, y]) => ({ kind, x: x * TILE, y: y * TILE, r }));
// the ground under a shed is a box: x and y are its middle
export const SHEDS = [
  [23, 24],
  [76, 23],
  [24, 48],
  [77, 48],
  [53, 60],
].map(([x, y]) => ({ kind: 'shed', x: x * TILE, y: y * TILE, w: 66, h: 28, stops: true }));
// how far a point is from a solid thing; below 0 it is inside
const gap = (s, x, y) => {
  if (!s.w) return Math.hypot(x - s.x, y - s.y) - s.r;
  const a = Math.abs(x - s.x) - s.w / 2,
    b = Math.abs(y - s.y) - s.h / 2;
  return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
};
// Things nobody can walk through. "stops": arrows and axes can not fly through it either
export const SOLIDS = [
  ...at('scarecrow', 6, [
    [12.5, 14],
    [87.5, 13.5],
    [37, 44],
    [89, 35.5],
    [15, 58.5],
    [41, 61],
  ]),
  ...at('torch', 4, [
    [46.5, 30],
    [53.5, 30],
    [46.5, 43],
    [53.5, 43],
    [22, 35],
    [78, 35],
    [50, 12],
    [28, 63],
    [72, 53],
  ]),
  ...SHEDS,
];
// trees and bushes: always in the same places, never in a field, and there is always room to walk between them
{
  const r = rng(5);
  let trees = 30,
    bushes = 38;
  for (let i = 0; i < 9000 && trees + bushes; i++) {
    const tree = trees > 0,
      size = tree ? 8 : 10,
      x = Math.round(AREA.l + 45 + r() * (AREA.r - AREA.l - 90)),
      y = Math.round(AREA.t + 50 + r() * (AREA.b - AREA.t - 95));
    if (Math.hypot(x - START.x, y - START.y) < 95) continue;
    if (
      FIELDS.some(
        (q) => gap({ x: (q.x + q.w / 2) * TILE, y: (q.y + q.h / 2) * TILE, w: q.w * TILE, h: q.h * TILE }, x, y) < 14,
      )
    )
      continue;
    if (SOLIDS.some((s) => gap(s, x, y) < size + (s.w ? 50 : 38))) continue;
    SOLIDS.push({ kind: tree ? 'tree' : 'bush', x, y, r: size, look: Math.floor(r() * 3), stops: true });
    tree ? trees-- : bushes--;
  }
}
// Only the things close to a point, so nobody has to look at the whole farm
const CELL = 64,
  maps = new WeakMap();
export const around = (solids, x, y) => {
  let map = maps.get(solids);
  if (!map) maps.set(solids, (map = new Map()));
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL),
    k = i + j * 1000;
  if (!map.has(k)) {
    const box = { x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, w: CELL, h: CELL };
    map.set(
      k,
      solids.filter((s) => gap(box, s.x, s.y) < (s.w ? s.w / 2 : s.r) + 30),
    );
  }
  return map.get(k);
};
// does a straight line from a to b go through it? m makes it a bit bigger
export const crosses = (s, ax, ay, bx, by, m = 0) => {
  const dx = bx - ax,
    dy = by - ay;
  if (!s.w) {
    const l = dx * dx + dy * dy || 1,
      k = clamp(((s.x - ax) * dx + (s.y - ay) * dy) / l, 0, 1);
    return Math.hypot(ax + dx * k - s.x, ay + dy * k - s.y) < s.r + m;
  }
  let from = 0,
    to = 1;
  for (const [p, d, c, half] of [
    [ax, dx, s.x, s.w / 2 + m],
    [ay, dy, s.y, s.h / 2 + m],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p - c) >= half) return false;
      continue;
    }
    const u = (c - half - p) / d,
      v = (c + half - p) / d;
    from = Math.max(from, Math.min(u, v));
    to = Math.min(to, Math.max(u, v));
  }
  return from < to;
};
// goblins per second: calm first, a flood after two minutes, and it never stops growing
export const WAVE = { calm: 0.4, flood: 10, bend: 2.4, more: 0.04, full: 120 };
export const rate = (t, lv = 1) => {
  const k = t / WAVE.full;
  return (WAVE.calm + WAVE.flood * (k < 1 ? k ** WAVE.bend : k)) * Math.min(3, 1 + (lv - 1) * WAVE.more);
};
// after 3:30 new goblins need two hits, and one more every two and a half minutes
export const tough = (t) => 1 + Math.max(0, Math.floor((t - 60) / 150));
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Core {
  constructor(seed = 1, who = 'sword') {
    this.who = HEROES.includes(who) ? who : 'sword';
    this.arrows = [];
    this.leaves = []; // balls of leaves from the staff
    this.spits = []; // poison in the air
    this.puddles = [];
    this.sprout = null; // the little plant of Nightshade
    this.power = 0; // seconds until the special attack is ready
    this.zones = []; // plants, arrow rain and leaf whirls
    this.throws = null; // the fans of daggers that still come
    this.side = 1; // which dagger stabs next
    this.axes = []; // thrown by a boss, and also the tomatoes
    this.food = []; // hearts the boss leaves behind
    this.magnets = [];
    this.waves = 0; // how many times bosses have come
    this.beaten = 0;
    this.r = rng(seed);
    this.luck = rng(seed + 7919); // the events have their own dice
    this.hold = null;
    this.holdAt = HOLD.first + this.luck() * HOLD.more;
    this.rainbow = null;
    this.rainbowAt = RAINBOW.first + this.luck() * RAINBOW.more;
    this.solids = SOLIDS;
    this.grass = this.border();
    this.next = {}; // when the next special goblin of every type comes
    for (const k in TYPES) this.next[k] = TYPES[k].first;
    // every round starts from level 1 without skills. The other games keep skills, this one does not
    this.skills = {};
    for (const k in SKILLS) this.skills[k] = 0;
    this.lv = 1;
    this.xp = 0;
    this.picks = 0; // level-ups waiting for a choice
    this.offer = [];
    this.gems = [];
    this.p = {
      ...START,
      hp: this.hearts,
      dir: 'down',
      walk: 0,
      moving: false,
      safe: 0,
      wait: 0,
      dash: 0,
      rest: 0,
      way: 0,
      dodges: 1,
      glide: 0,
    };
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
  // how many dodges the hero can save up
  get most() {
    return 1 + this.skills.dodge;
  }
  // how far the weapon reaches. The staff's skill makes the burst bigger instead
  get reach() {
    if (this.who === 'plant') return POISON.range;
    if (this.who === 'staff') return STAFF.range;
    return { sword: REACH, bow: BOW.range, daggers: DAGGERS.reach }[this.who] * (1 + this.skills.reach * 0.1);
  }
  get burst() {
    return STAFF.burst * (1 + this.skills.reach * 0.07);
  }
  get puddle() {
    return POISON.r * (1 + this.skills.reach * 0.08);
  }
  // The leaves never land closer than this, so the staff can not guard the hero's own feet
  get least() {
    return this.burst + STAFF.feet;
  }
  // half of the width of a stab
  get line() {
    return DAGGERS.wide + this.skills.wide * 4;
  }
  get half() {
    return HALF + this.skills.wide * 0.45;
  }
  get pull() {
    return NEAR + this.skills.magnet * 14;
  }
  gain(n) {
    this.xp += n;
    while (this.xp >= need(this.lv)) {
      this.xp -= need(this.lv);
      this.levelUp();
    }
    this.deal();
  }
  levelUp() {
    this.lv++;
    this.picks++;
    this.events.push({ t: 'level' });
  }
  // three different skills that still have room
  deal() {
    if (!this.picks || this.offer.length) return;
    const free = Object.keys(SKILLS).filter((k) => learns(k, this.who) && this.skills[k] < SKILLS[k].max);
    while (free.length && this.offer.length < 3) this.offer.push(free.splice(Math.floor(this.r() * free.length), 1)[0]);
    if (!this.offer.length) this.picks = 0;
  }
  pick(k) {
    if (!this.picks || !this.offer.includes(k)) return false;
    this.skills[k]++;
    if (k === 'heart' && this.p.hp > 0) this.p.hp++;
    if (k === 'dodge') this.p.dodges++;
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
    this.magnets = this.magnets.filter((m) => {
      m.t += dt;
      const dx = p.x - m.x,
        dy = p.y - m.y,
        d = Math.hypot(dx, dy);
      if (m.t < 0.4) return true;
      if (d < 12) {
        for (const q of this.gems) q.fly = true;
        this.events.push({ t: 'magnet' });
        return false;
      }
      if (d < NEAR) {
        const s = Math.min(d, 130 * dt);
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
      if (
        x > AREA.l &&
        x < AREA.r &&
        y > AREA.t &&
        y < AREA.b &&
        !around(this.solids, x, y).some((s) => gap(s, x, y) < 12)
      )
        break;
    }
    x = clamp(x, AREA.l, AREA.r);
    y = clamp(y, AREA.t, AREA.b);
    return { x, y };
  }
  // type: '' for a normal goblin, or one of TYPES
  spawn(type = '') {
    if (this.gobs.length >= MOST) return;
    const { x, y } = this.place(),
      // slowly faster, but a hero with good boots can always run away
      v =
        Math.min(74, 30 + this.r() * 16 + Math.min(18, this.lv - 1) + Math.max(0, this.t - 120) / 12) *
        (TYPES[type]?.speed ?? 1);
    this.gobs.push({
      x,
      y,
      age: 0,
      v,
      type,
      r: 0,
      hp: tough(this.t) + (TYPES[type]?.hp ?? 0),
      walk: this.r() * 4,
      dir: 'down',
      kx: 0,
      ky: 0,
      wait: TOMATO.wait / 2,
    });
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
  // i: { mx, my } from -1 to 1, dodge: true to dash, and if the player aims:
  // aim: the angle to attack at, far: how far away the mouse is, fire: true while the button is down.
  // power: true for the special attack
  step(dt, i = {}) {
    if (this.state !== 'play') return;
    if (this.t < LONG && this.t + dt >= LONG) this.events.push({ t: 'goal', k: 'time' });
    this.t += dt;
    const fresh = this.waves && this.t < this.waves * BOSS.every + BOSS.rest && this.bosses.length;
    this.due += rate(this.t, this.lv) * (fresh ? BOSS.calm : 1) * dt;
    while (this.due >= 1) {
      this.due--;
      this.spawn();
    }
    for (const k in this.next) {
      if (this.t < this.next[k]) continue;
      this.next[k] = this.t + TYPES[k].wait + this.r() * TYPES[k].more;
      this.spawn(k);
    }
    if (this.t >= BOSS.every * (this.waves + 1)) this.spawnWave();
    if (i.dodge) this.dodge(i.mx || 0, i.my || 0);
    this.move(dt, i.mx || 0, i.my || 0);
    this.goblins(dt);
    this.attack(dt, i.aim, i.far, i.fire);
    this.fly(dt);
    this.drift(dt);
    this.poison(dt);
    if (i.power) this.special(i.aim, i.far);
    this.powers(dt);
    this.grow(dt);
    this.collect(dt);
    this.throwing(dt);
    this.hugs(dt);
    if (this.state === 'play') this.extras(dt);
  }
  // a free place right at the fence, anywhere around the farm
  border() {
    const q = { still: 0 };
    for (let i = 0; i < 200; i++) {
      const side = Math.floor(this.luck() * 4),
        in_ = 10 + this.luck() * 16,
        k = this.luck();
      q.x = side < 2 ? AREA.l + 70 + k * (AREA.r - AREA.l - 140) : side === 2 ? AREA.l + in_ : AREA.r - in_;
      q.y = side < 2 ? (side ? AREA.b - in_ : AREA.t + in_) : AREA.t + 70 + k * (AREA.b - AREA.t - 140);
      if (this.solids.every((s) => gap(s, q.x, q.y) > 16)) break;
    }
    return q;
  }
  // a free place on the farm that is good enough for the test, or the last one that was tried
  free(room, good) {
    let q;
    for (let i = 0; i < 400; i++) {
      q = {
        x: AREA.l + 50 + this.luck() * (AREA.r - AREA.l - 100),
        y: AREA.t + 50 + this.luck() * (AREA.b - AREA.t - 100),
      };
      if (good(q.x - this.p.x, q.y - this.p.y) && this.solids.every((s) => gap(s, q.x, q.y) > room)) break;
    }
    return q;
  }
  // the golden circle and the rainbow
  extras(dt) {
    const p = this.p,
      w = this.grass;
    if (w) {
      w.still = !p.moving && Math.hypot(p.x - w.x, p.y - w.y) < GRASS.touch ? w.still + dt : 0;
      if (w.still >= GRASS.stay) {
        this.grass = null;
        p.hp = Math.min(this.hearts, p.hp + 1);
        this.events.push({ t: 'grass', x: w.x, y: w.y }, { t: 'goal', k: 'grass' });
      }
    }
    if (!this.hold && this.t >= this.holdAt) {
      const far = (x, y) => Math.hypot(x, y) > 110 && Math.hypot(x, y) < 230;
      this.hold = { ...this.free(24, far), t: 0, got: 0, inside: false };
      this.events.push({ t: 'hold' });
    }
    const h = this.hold;
    if (h) {
      h.t += dt;
      h.inside = Math.hypot(p.x - h.x, p.y - h.y) < HOLD.r;
      if (h.inside) {
        const before = Math.floor(h.got);
        h.got += dt;
        if (Math.floor(h.got) > before) this.events.push({ t: 'count', n: Math.floor(h.got) });
      }
      const done = h.got >= HOLD.stay;
      if (done) {
        this.food.push({ x: h.x, y: h.y, t: 0, n: 1 });
        this.events.push({ t: 'held', x: h.x, y: h.y }, { t: 'goal', k: 'hold' });
        // a free level; the gems for the next one stay
        this.levelUp();
        this.deal();
      } else if (h.t > HOLD.life && !h.inside) this.events.push({ t: 'holdover' });
      if (done || (h.t > HOLD.life && !h.inside)) {
        this.hold = null;
        this.holdAt = this.t + HOLD.wait + this.luck() * HOLD.more;
      }
    }
    if (!this.rainbow && this.t >= this.rainbowAt) {
      const { wide, far } = RAINBOW,
        to = this.free(22, (x, y) => Math.abs(x) > wide && Math.hypot(x, y) < far),
        a = Math.atan2(to.y - p.y, to.x - p.x);
      // it begins next to the hero, so everybody sees it, and lands far away
      this.rainbow = { ...to, fx: p.x + Math.cos(a) * 60, fy: p.y + Math.sin(a) * 60, t: 0 };
      this.rainbowAt = Infinity;
      this.events.push({ t: 'rainbow' });
    }
    const b = this.rainbow;
    if (!b) return;
    b.t += dt;
    if (Math.hypot(p.x - b.x, p.y - b.y) < RAINBOW.touch) {
      p.hp = Math.min(this.hearts, p.hp + 2);
      this.events.push({ t: 'pot', x: b.x, y: b.y }, { t: 'goal', k: 'pot' });
      this.rainbow = null;
    } else if (b.t > RAINBOW.life) this.rainbow = null;
  }
  // the boss stops, lifts an axe and throws it at the hero.
  throwing(dt) {
    const p = this.p;
    for (const b of this.gobs) {
      if (b.age < RISE) continue;
      if (b.hurt) b.hurt = Math.max(0, b.hurt - dt);
      if (b.type === 'tomato') this.tomato(b, dt);
      if (!b.boss) continue;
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
      m.x += Math.cos(m.a) * pace(m) * dt;
      m.y += Math.sin(m.a) * pace(m) * dt;
    }
    this.axes = this.axes.filter((m) => {
      if (!p.safe && Math.hypot(m.x - p.x, m.y - p.y) < 11) {
        if (m.tomato) this.events.push({ t: 'splat', x: m.x, y: m.y });
        m.tomato ? this.hurt('tomato', TOMATO.hit) : this.hurt('axe', BOSS.hit);
        return false;
      }
      return !this.thud(m) && m.t < 4 && m.x > 0 && m.x < FW && m.y > AREA.t - 30 && m.y < FH;
    });
  }
  // the tomato goblin stops, lifts a tomato and throws it where the hero is now
  tomato(b, dt) {
    const p = this.p,
      d = Math.hypot(p.x - b.x, p.y - b.y);
    if (b.wait > TOMATO.aim || d < TOMATO.far) b.wait -= dt;
    b.aims = b.wait < TOMATO.aim && d < TOMATO.far;
    if (b.wait > 0) return;
    b.wait = TOMATO.wait;
    b.aims = false;
    this.axes.push({ x: b.x, y: b.y, a: Math.atan2(p.y - b.y, p.x - b.x), t: 0, tomato: true });
    this.events.push({ t: 'toss' });
  }
  // an arrow, a ball of leaves, an axe or a tomato flew into something
  thud(m) {
    if (!around(this.solids, m.x, m.y).some((s) => s.stops && gap(s, m.x, m.y) < 0)) return false;
    this.events.push({ t: 'thud', x: m.x, y: m.y });
    return true;
  }
  // a hero who stands still dodges the way the face points
  dodge(mx, my) {
    const p = this.p;
    if (!p.dodges || p.dash > 0) return false;
    if (!mx && !my) [mx, my] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.dir];
    p.way = Math.atan2(my, mx);
    p.dash = DODGE.time;
    p.glide = DODGE.time + DODGE.after;
    if (p.dodges-- === this.most) p.rest = DODGE.wait;
    p.cut = [];
    this.events.push({ t: 'dodge', x: p.x, y: p.y, a: p.way });
    return true;
  }
  move(dt, mx, my) {
    const p = this.p,
      l = Math.hypot(mx, my);
    p.glide = Math.max(0, p.glide - dt);
    // used dodges come back one after another
    if (p.dodges < this.most && (p.rest -= dt) <= 0) {
      p.dodges++;
      p.rest = p.dodges < this.most ? DODGE.wait : 0;
      this.events.push({ t: 'ready' });
    }
    if (p.dash > 0) {
      // the last step may be shorter, so it is always the same distance
      const s = (DODGE.far * Math.min(dt, p.dash)) / DODGE.time;
      p.x += Math.cos(p.way) * s;
      p.y += Math.sin(p.way) * s;
      p.dash = p.dash - dt < 1e-6 ? 0 : p.dash - dt;
      p.moving = true;
      p.safe = Math.max(p.safe, p.dash + DODGE.after);
      this.keepIn(p, 5);
      if (CUTS.includes(this.who)) this.cut();
      return;
    }
    p.moving = l > 0.01;
    if (!p.moving) return;
    const k = (SPEED * (1 + this.skills.boots * 0.06)) / Math.max(1, l);
    p.x += mx * k * dt;
    p.y += my * k * dt;
    p.walk += dt * 9;
    p.dir = Math.abs(mx) >= Math.abs(my) ? (mx < 0 ? 'left' : 'right') : my < 0 ? 'up' : 'down';
    this.keepIn(p, 5);
  }
  // the Farmer and the Rogue hit everybody on the way, each of them once and equally hard
  cut() {
    const p = this.p;
    this.gobs = this.gobs.filter((g) => {
      if (g.age < RISE || p.cut.includes(g) || Math.hypot(g.x - p.x, g.y - p.y) - g.r > DODGE.hit) return true;
      p.cut.push(g);
      return !this.strike(g, p.way, BOSS.sword);
    });
  }
  keepIn(o, r) {
    for (const s of around(this.solids, o.x, o.y)) {
      if (s.w) {
        const a = o.x - s.x,
          b = o.y - s.y,
          w = s.w / 2 + r - Math.abs(a),
          h = s.h / 2 + r - Math.abs(b);
        if (w <= 0 || h <= 0) continue;
        if (w < h) o.x += a < 0 ? -w : w;
        else o.y += b < 0 ? -h : h;
        continue;
      }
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
  // For every shed: how far it is to the hero from each corner, around the shed if it is in the way.
  corners() {
    const p = this.p;
    return this.solids
      .filter((s) => s.w)
      .map((s) => {
        const a = s.w / 2 + 14,
          b = s.h / 2 + 14,
          c = [
            [-a, -b],
            [a, -b],
            [a, b],
            [-a, b],
          ].map(([x, y]) => ({ x: s.x + x, y: s.y + y }));
        for (const q of c) q.far = crosses(s, q.x, q.y, p.x, p.y, 10) ? Infinity : Math.hypot(q.x - p.x, q.y - p.y);
        for (let n = 0; n < 2; n++)
          c.forEach((q, i) => {
            for (const o of [c[(i + 1) % 4], c[(i + 3) % 4]])
              q.far = Math.min(q.far, o.far + Math.hypot(q.x - o.x, q.y - o.y));
          });
        return { s, c };
      });
  }
  // where a goblin should walk to: the hero, or the corner of a shed that is in the way
  way(g, sheds) {
    const p = this.p;
    let best = p,
      low = Infinity;
    for (const { s, c } of sheds) {
      if (!crosses(s, g.x, g.y, p.x, p.y, 10)) continue;
      for (const q of c) {
        const d = Math.hypot(q.x - g.x, q.y - g.y);
        if (d + q.far < low && !crosses(s, g.x, g.y, q.x, q.y, 8.5)) {
          low = d + q.far;
          best = q;
        }
      }
    }
    return best;
  }
  goblins(dt) {
    const { p, gobs } = this,
      sheds = this.corners(),
      cell = 15,
      grid = new Map(),
      bosses = gobs.filter((g) => g.boss),
      pet = this.sprout;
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
      if (d > AWAY) {
        Object.assign(g, this.place(), { age: 0, aims: false });
        this.events.push({ t: g.boss ? 'boss' : 'spawn', x: g.x, y: g.y });
        continue;
      }
      g.near = d < 46;
      // whoever is close to the sprout fights it instead of the hero
      const near = pet && !g.boss ? Math.hypot(pet.x - g.x, pet.y - g.y) : Infinity,
        bait = near < d && near < POWER.plant.bait;
      if ((bait ? near > 7 : d > (g.type === 'tomato' ? TOMATO.stay : 7)) && !g.aims) {
        const to = bait ? pet : this.way(g, sheds),
          ax = to.x - g.x,
          ay = to.y - g.y,
          q = Math.hypot(ax, ay) || 1;
        g.x += (ax / q) * g.v * dt;
        g.y += (ay / q) * g.v * dt;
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
    const p = this.p,
      walls = ['bow', 'staff', 'plant'].includes(this.who)
        ? this.solids.filter((s) => s.stops && gap(s, p.x, p.y) < bd)
        : [];
    for (const g of this.gobs) {
      let d = Math.hypot(g.x - this.p.x, g.y - this.p.y) - g.r;
      // the staff would rather hit somebody who is not too close
      if (this.who === 'staff' && d < bd && d < STAFF.near) d = this.reach - 1 + d / 1000;
      // no arrows at goblins behind a tree or a shed
      if (g.age >= RISE && d < bd && !walls.some((s) => crosses(s, p.x, p.y, g.x, g.y))) {
        bd = d;
        best = g;
      }
    }
    return best;
  }
  attack(dt, hand, far, fire) {
    const p = this.p;
    p.wait = Math.max(0, p.wait - dt);
    if (p.wait) return;
    // it attacks by itself when a goblin is close enough. A player who aims also decides when
    const own = Number.isFinite(hand),
      aim = own ? null : this.nearest();
    if (own ? !fire : !aim) return;
    p.wait =
      { sword: SWING, bow: BOW.wait, staff: STAFF.wait, daggers: DAGGERS.wait, plant: POISON.wait }[this.who] *
      0.9 ** this.skills.fast;
    const a = own ? hand : Math.atan2(aim.y - p.y, aim.x - p.x);
    if (this.who === 'bow') return this.shoot(a);
    if (this.who === 'plant') {
      if (own) return this.spit(a, far ?? this.reach);
      const d = Math.hypot(aim.x - p.x, aim.y - p.y);
      return this.spit(a, (d * POISON.speed) / (POISON.speed + (aim.aims ? 0 : aim.v)));
    }
    if (this.who === 'staff') {
      if (own) return this.cast(a, far ?? this.reach);
      // goblins walk while the leaves fly, so they land a bit closer
      const d = Math.hypot(aim.x - p.x, aim.y - p.y),
        v = aim.aims || (aim.type === 'tomato' && d <= TOMATO.stay) ? 0 : aim.v;
      return this.cast(a, (d * STAFF.speed) / (STAFF.speed + v));
    }
    if (this.who === 'daggers') return this.stab(a);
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
  // a stab hits everybody in a narrow line in front of the hero
  stab(a) {
    const p = this.p,
      c = Math.cos(a),
      s = Math.sin(a);
    this.side = -this.side;
    this.gobs = this.gobs.filter((g) => {
      const dx = g.x - p.x,
        dy = g.y - p.y,
        far = dx * c + dy * s;
      if (g.age < RISE || far < -4 || far - g.r > this.reach || Math.abs(dy * c - dx * s) - g.r > this.line)
        return true;
      return !this.strike(g, a);
    });
    this.events.push({ t: 'stab', a, side: this.side });
  }
  // the closest goblin to a place, without a tree or a shed in between
  closest(x, y, far) {
    const walls = this.solids.filter((s) => s.stops && gap(s, x, y) < far);
    let best = null;
    for (const g of this.gobs) {
      const d = Math.hypot(g.x - x, g.y - y) - g.r;
      if (g.age < RISE || d >= far || walls.some((s) => crosses(s, x, y, g.x, g.y))) continue;
      far = d;
      best = g;
    }
    return best;
  }
  // the goblin with the most others around, not too far away
  crowd(far, r) {
    const p = this.p,
      near = this.gobs.filter((g) => g.age >= RISE && Math.hypot(g.x - p.x, g.y - p.y) < far);
    let best = null,
      most = 0;
    for (const g of near) {
      let n = 0;
      for (const o of near) if (Math.hypot(g.x - o.x, g.y - o.y) < r) n += o.boss ? 5 : 1;
      if (n > most) {
        most = n;
        best = g;
      }
    }
    return best;
  }
  // the special attack. False when it is not ready, or when the game aims and nobody is close enough
  special(aim, far) {
    if (this.power > 0) return false;
    if (this.sprout) {
      this.events.push({ t: 'alive' });
      return false;
    }
    const p = this.p,
      w = this.who,
      q = POWER[w],
      own = Number.isFinite(aim),
      nobody = () => {
        this.events.push({ t: 'nobody' });
        return false;
      };
    if (w === 'plant') {
      // no waiting here: that begins when the sprout dies
      this.sprout = { x: p.x + 14, y: p.y + 4, hp: q.hp, full: q.hp, wait: 0, safe: 0, walk: 0, dir: 1, t: 0, bite: 9 };
      this.keepIn(this.sprout, 5);
      this.events.push({ t: 'power', who: w });
      return true;
    }
    if (w === 'daggers') {
      const g = own ? null : this.closest(p.x, p.y, q.far);
      if (!own && !g) return nobody();
      this.throws = { left: q.times, next: 0, a: own ? aim : Math.atan2(g.y - p.y, g.x - p.x) };
    } else if (w === 'bow') {
      let at;
      if (own) {
        const d = clamp(far ?? q.far, 0, q.far);
        at = { x: p.x + Math.cos(aim) * d, y: p.y + Math.sin(aim) * d };
      } else at = this.crowd(q.far, q.r);
      if (!at) return nobody();
      this.zones.push({ what: 'rain', x: at.x, y: at.y, t: 0, next: 0.25 });
    } else if (w === 'staff') this.zones.push({ what: 'whirl', x: p.x, y: p.y, t: 0, next: 0 });
    else this.zones.push({ what: 'plant', x: p.x, y: p.y, t: 0, next: q.grow, a: 0 });
    this.power = POWER.wait;
    this.events.push({ t: 'power', who: w });
    return true;
  }
  powers(dt) {
    const p = this.p;
    if (this.power > 0 && (this.power -= dt) <= 0) {
      this.power = 0;
      this.events.push({ t: 'again' });
    }
    const f = this.throws;
    if (f && (f.next -= dt) <= 0) {
      const q = POWER.daggers;
      f.next += q.gap;
      for (let i = 0; i < q.count; i++)
        this.arrows.push({
          x: p.x,
          y: p.y,
          was: [],
          look: 'dagger',
          a: f.a + (i - (q.count - 1) / 2) * q.fan,
          far: q.far,
          hits: q.hits,
          speed: q.speed,
          hard: q.hard,
        });
      this.events.push({ t: 'fan' });
      if (!--f.left) this.throws = null;
    }
    for (const z of this.zones) {
      z.t += dt;
      z.next -= dt;
      if (z.what === 'whirl') {
        z.x = p.x;
        z.y = p.y;
      }
      if (z.next > 0) continue;
      if (z.what === 'plant') {
        const q = POWER.sword,
          g = this.closest(z.x, z.y, q.far);
        if (!g) continue;
        z.next = q.every;
        z.a = Math.atan2(g.y - z.y, g.x - z.x);
        const { far, hits, speed, hard } = q;
        this.arrows.push({ x: z.x, y: z.y, was: [], look: 'seed', a: z.a, far, hits, speed, hard });
        this.events.push({ t: 'seed' });
        continue;
      }
      const q = z.what === 'rain' ? POWER.bow : POWER.staff;
      z.next += q.every;
      this.gobs = this.gobs.filter((g) => {
        const dx = g.x - z.x,
          dy = g.y - z.y,
          d = Math.hypot(dx, dy) || 1;
        if (g.age < RISE || d - g.r > q.r) return true;
        if (q.push && !g.boss) {
          g.kx = (dx / d) * q.push;
          g.ky = (dy / d) * q.push;
        }
        return !this.strike(g, Math.atan2(dy, dx), q.hard);
      });
    }
    const life = { plant: POWER.sword.grow + POWER.sword.life, rain: POWER.bow.life, whirl: POWER.staff.life };
    this.zones = this.zones.filter((z) => z.t < life[z.what]);
  }
  // the sprout walks to goblins close to the hero and bites. Goblins bite back
  grow(dt) {
    const s = this.sprout,
      p = this.p,
      q = POWER.plant;
    if (!s) return;
    s.t += dt;
    s.bite += dt;
    s.wait = Math.max(0, s.wait - dt);
    s.safe = Math.max(0, s.safe - dt);
    const from = (g) => Math.hypot(g.x - s.x, g.y - s.y) - g.r;
    let to = null,
      low = Infinity,
      hit = 0;
    for (const g of this.gobs) {
      if (g.age < RISE || Math.hypot(g.x - p.x, g.y - p.y) - g.r > q.see) continue;
      const d = from(g);
      if (d < 11) hit = Math.max(hit, g.boss ? 2 : 1);
      if (d < low) {
        low = d;
        to = g;
      }
    }
    // nobody to fight: it stays next to the hero
    const goal = to || p,
      dx = goal.x - s.x,
      dy = goal.y - s.y,
      d = Math.hypot(dx, dy) || 1;
    s.moving = to ? low > 9 : d > 24;
    if (s.moving) {
      const step = q.speed * (d > 90 && !to ? 1.6 : 1) * dt;
      s.x += (dx / d) * step;
      s.y += (dy / d) * step;
      s.walk += dt * 10;
    }
    if (Math.abs(dx) > 2) s.dir = dx < 0 ? -1 : 1;
    if (Math.hypot(p.x - s.x, p.y - s.y) > 260) Object.assign(s, { x: p.x + 14, y: p.y + 4 });
    this.keepIn(s, 5);
    if (to && !s.wait && low < q.reach) {
      s.wait = q.every;
      s.bite = 0;
      this.gobs = this.gobs.filter(
        (g) => g.age < RISE || from(g) > q.reach || !this.strike(g, Math.atan2(g.y - s.y, g.x - s.x), q.hard),
      );
      this.events.push({ t: 'bite' });
    }
    if (!hit || s.safe) return;
    s.hp -= hit;
    s.safe = q.safe;
    if (s.hp > 0) return;
    this.sprout = null;
    this.power = POWER.wait;
    this.events.push({ t: 'sproutdown', x: s.x, y: s.y });
  }
  spit(a, far) {
    far = clamp(far, this.puddle + POISON.feet, this.reach);
    this.spits.push({ x: this.p.x, y: this.p.y, a, far, way: far, t: 0 });
    this.events.push({ t: 'spit', a });
  }
  poison(dt) {
    this.spits = this.spits.filter((m) => {
      const s = Math.min(m.far, POISON.speed * dt);
      m.t += dt;
      m.x += Math.cos(m.a) * s;
      m.y += Math.sin(m.a) * s;
      m.far -= s;
      if (m.far > 0 && !this.thud(m)) return true;
      const life = POISON.life + this.skills.wide * 0.5;
      this.puddles.push({ x: m.x, y: m.y, r: this.puddle, t: 0, life, next: 0 });
      this.events.push({ t: 'puddle', x: m.x, y: m.y });
      return false;
    });
    this.puddles = this.puddles.filter((q) => {
      q.t += dt;
      if ((q.next -= dt) <= 0) {
        q.next += POISON.every;
        this.gobs = this.gobs.filter(
          (g) =>
            g.age < RISE ||
            Math.hypot(g.x - q.x, g.y - q.y) - g.r > q.r ||
            !this.strike(g, Math.atan2(g.y - q.y, g.x - q.x)),
        );
      }
      return q.t < q.life;
    });
  }
  // far: where the leaves land
  cast(a, far) {
    far = clamp(far, this.least, this.reach);
    this.leaves.push({ x: this.p.x, y: this.p.y, a, far, way: far, t: 0 });
    this.events.push({ t: 'cast', a });
  }
  // the leaves fly slowly over everybody and burst on the ground, or at a tree or a shed
  drift(dt) {
    this.leaves = this.leaves.filter((m) => {
      const s = Math.min(m.far, STAFF.speed * dt);
      m.t += dt;
      m.x += Math.cos(m.a) * s;
      m.y += Math.sin(m.a) * s;
      m.far -= s;
      if (m.far > 0 && !this.thud(m)) return true;
      this.gobs = this.gobs.filter((g) => {
        const dx = g.x - m.x,
          dy = g.y - m.y;
        if (g.age < RISE || Math.hypot(dx, dy) - g.r >= this.burst) return true;
        return !this.strike(g, Math.atan2(dy, dx));
      });
      this.events.push({ t: 'burst', x: m.x, y: m.y, r: this.burst });
      return false;
    });
  }
  // one hit: beats a goblin, but a boss needs many. True when it is beaten
  strike(g, a, hard) {
    const w = this.who;
    if (g.boss)
      g.hp -=
        hard ?? { sword: BOSS.sword, bow: BOSS.arrow, staff: BOSS.leaf, daggers: BOSS.stab, plant: BOSS.poison }[w];
    else g.hp -= w === 'staff' ? STAFF.hit : 1;
    if (g.hp > 0) {
      g.hurt = 0.12;
      this.events.push({ t: 'clang', x: g.x, y: g.y });
      return false;
    }
    this.kills++;
    this.events.push({ t: g.boss ? 'bossdown' : 'kill', x: g.x, y: g.y, a });
    if (!g.boss) {
      const n = TYPES[g.type]?.gems ?? 1;
      for (let i = 0; i < n; i++) this.gem(g.x + (i - (n - 1) / 2) * 9, g.y + (i % 2) * 5);
      if (this.r() < MAGNET) this.magnets.push({ x: g.x, y: g.y + 6, t: 0 });
    } else {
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
    for (const m of this.arrows) {
      const s = (m.speed || BOW.speed) * dt;
      m.x += Math.cos(m.a) * s;
      m.y += Math.sin(m.a) * s;
      m.far -= s;
      if (this.thud(m)) {
        m.far = 0;
        continue;
      }
      this.gobs = this.gobs.filter((g) => {
        if (m.hits <= 0 || g.age < RISE || m.was.includes(g) || Math.hypot(g.x - m.x, g.y - m.y) - g.r > 9) return true;
        m.hits--;
        m.was.push(g); // one arrow hits the same goblin only once
        return !this.strike(g, m.a, m.hard);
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
    if (this.hold?.got) {
      this.hold.got = 0;
      this.events.push({ t: 'restart' });
    }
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
