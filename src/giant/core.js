import { withPrestige } from '../shared/ranks.js';
// Rules only, no rendering. Your mass M (kg) is the single number; height follows from it.
export const START = 10,
  WORLD = 980,
  HEAVIEST = 1e13; // nobody gets heavier than this: without an end the weight became Infinity and the game stopped
// The two rules the guide explains: one punch does .62 x your height in damage; things over 3.2 x your height do not budge.
export const punchesFor = (size, H) => (size > H * 3.2 ? Infinity : Math.max(1, Math.ceil(size / (H * 0.62) - 1e-9))),
  weightFor = (size, tough = 1) => START * ((size * tough) / 3.2 / 0.5) ** 3;
export const heightOf = (m) => 0.5 * Math.cbrt(m / START);
// s = "size": roughly the cube root of volume in metres. tall = height in metres. ring = distance from the start.
const CITY = [
  { id: 'stone', name: 'Stone', s: 0.27, tall: 0.25, n: 330, ring: [1, 26], j: 0.5 },
  { id: 'rock', name: 'Rock', s: 0.65, tall: 0.6, n: 260, ring: [4, 60], j: 0.4 },
  { id: 'crate', name: 'Crate', s: 0.8, tall: 0.8, n: 130, ring: [6, 70], j: 0.15 },
  { id: 'barrel', name: 'Barrel', s: 1, tall: 1.1, n: 130, ring: [9, 90], j: 0.05 },
  { id: 'bush', name: 'Bush', s: 1.4, tall: 1.4, n: 230, ring: [12, 180], j: 0.3 },
  { id: 'bale', name: 'Hay bale', s: 1.7, tall: 1.6, n: 130, ring: [20, 200], j: 0.1 },
  { id: 'car', name: 'Car', s: 2.4, tall: 1.6, n: 170, ring: [25, 420], j: 0.05, road: 1 },
  { id: 'truck', name: 'Truck', s: 4, tall: 3.6, n: 110, ring: [45, 600], j: 0.05, road: 1 },
  { id: 'tree', name: 'Tree', s: 4.6, tall: 9, n: 700, ring: [35, 900], j: 0.35 },
  { id: 'house', name: 'House', s: 8, tall: 8, n: 170, ring: [55, 600], j: 0.12, sq: 1 },
  { id: 'barn', name: 'Warehouse', s: 14, tall: 9, n: 80, ring: [120, 750], j: 0.15, sq: 1 },
  { id: 'silo', name: 'Water tower', s: 15, tall: 26, n: 60, ring: [120, 800], j: 0.15 },
  { id: 'flat', name: 'Apartment block', s: 26, tall: 34, n: 75, ring: [200, 850], j: 0.2, sq: 1 },
  { id: 'tower', name: 'Skyscraper', s: 44, tall: 95, n: 42, ring: [300, 850], j: 0.2, sq: 1 },
  { id: 'hill', name: 'Rocky hill', s: 60, tall: 42, n: 34, ring: [350, 940], j: 0.35 },
];
const CITY_STAGES = [
  [1e2, '100 kg', 'Rocks now break in 1 punch'],
  [1e3, '1 tonne', 'Cars now break in about 2 punches'],
  [1e4, '10 tonnes', 'Houses now break in about 3 punches'],
  [1e5, '100 tonnes', 'Tanks are coming for you'],
  [1e6, '1,000 tonnes', 'Apartment blocks now break in about 2 punches'],
  [1e7, '10,000 tonnes', 'Skyscrapers now break in about 2 punches'],
];
const DESERT = [
  { id: 'dstone', name: 'Stone', s: 0.27, tall: 0.25, n: 330, ring: [1, 26], j: 0.5 },
  { id: 'pot', name: 'Clay pot', s: 0.62, tall: 0.8, n: 260, ring: [4, 60], j: 0.3 },
  { id: 'block', name: 'Sandstone block', s: 0.85, tall: 0.7, n: 140, ring: [6, 75], j: 0.2 },
  { id: 'cactus', name: 'Cactus', s: 1.1, tall: 2.3, n: 170, ring: [9, 130], j: 0.25 },
  { id: 'shrub', name: 'Dry shrub', s: 1.4, tall: 1.1, n: 190, ring: [12, 200], j: 0.3 },
  { id: 'stall', name: 'Market stall', s: 1.9, tall: 2.4, n: 130, ring: [20, 200], j: 0.08, sq: 1 },
  { id: 'jeep', name: 'Jeep', s: 2.4, tall: 1.9, n: 130, ring: [25, 450], j: 0.05, road: 1 },
  { id: 'tent', name: 'Tent', s: 3.2, tall: 3, n: 110, ring: [35, 350], j: 0.2 },
  { id: 'tanker', name: 'Oil truck', s: 4.2, tall: 3.4, n: 110, ring: [45, 650], j: 0.05, road: 1 },
  { id: 'palm', name: 'Palm tree', s: 4.6, tall: 9, n: 480, ring: [35, 900], j: 0.3 },
  { id: 'mud', name: 'Mud house', s: 8, tall: 6.5, n: 180, ring: [55, 600], j: 0.15, sq: 1 },
  { id: 'columns', name: 'Ruined columns', s: 12, tall: 11, n: 70, ring: [110, 750], j: 0.15, sq: 1 },
  { id: 'derrick', name: 'Oil derrick', s: 15, tall: 28, n: 70, ring: [120, 850], j: 0.15 },
  { id: 'obelisk', name: 'Obelisk', s: 18, tall: 46, n: 45, ring: [160, 800], j: 0.2, sq: 1 },
  { id: 'temple', name: 'Temple ruin', s: 27, tall: 19, n: 55, ring: [200, 850], j: 0.15, sq: 1 },
  { id: 'colossus', name: 'Stone colossus', s: 32, tall: 60, n: 26, ring: [260, 850], j: 0.15, sq: 1 },
  { id: 'pyramid', name: 'Pyramid', s: 48, tall: 42, n: 34, ring: [300, 900], j: 0.25, sq: 1 },
  { id: 'mesa', name: 'Rock mesa', s: 60, tall: 48, n: 26, ring: [400, 940], j: 0.3 },
  { id: 'great', name: 'Great Pyramid', s: 82, tall: 72, n: 9, ring: [420, 860], j: 0.1, sq: 1 },
];
const DESERT_STAGES = [
  [1e2, '100 kg', 'Clay pots now break in 1 punch'],
  [1e3, '1 tonne', 'Jeeps now break in about 2 punches'],
  [1e4, '10 tonnes', 'Mud houses now break in about 3 punches'],
  [1e5, '100 tonnes', 'Tanks are coming for you'],
  [1e6, '1,000 tonnes', 'Temples now break in about 2 punches'],
  [1e7, '10,000 tonnes', 'Pyramids now break in about 2 punches'],
];
export const MAPS = {
  city: { name: 'City', types: CITY, stages: CITY_STAGES, road: 120, drop: 0.0001 },
  desert: { name: 'Desert', types: DESERT, stages: DESERT_STAGES, road: 240, drop: 0.001 },
};
// Skill tree. One pick of three at every 10x, drawn from skills whose parent (req) you own. d(n) = what level n gives in total.
export const POWERS = [
  {
    id: 'arms',
    branch: 'Fists',
    name: 'Long arms',
    max: 3,
    d: (n) => `Punch ${n + 1}x as far, and hit everything in front of you`,
  },
  {
    id: 'fast',
    branch: 'Fists',
    req: 'arms',
    name: 'Fast fists',
    max: 3,
    d: (n) => `Punch ${Math.round(40 * n)}% faster`,
  },
  {
    id: 'quake',
    branch: 'Fists',
    req: 'fast',
    name: 'Quake punch',
    max: 2,
    top: 4,
    d: (n) => `Every ${['4th ', '3rd ', '2nd '][n - 1] || ''}punch hits everything around you, like a landing`,
  },
  {
    id: 'runner',
    branch: 'Speed',
    name: 'Runner',
    max: 3,
    d: (n) => `Sprint at ${(1.6 + 0.4 * n).toFixed(1)}x speed, for ${3 + 1.5 * n} seconds`,
  },
  {
    id: 'dozer',
    branch: 'Speed',
    req: 'runner',
    name: 'Bulldozer',
    max: 2,
    d: (n) => `Sprint straight through things up to ${+(0.4 + 0.3 * n).toFixed(1)}x${''} your height`,
  },
  {
    id: 'meteor',
    branch: 'Jump',
    name: 'Meteor jump',
    max: 3,
    d: (n) => `Jump ${n + 1}x as high, and hit ${1 + 0.5 * n}x as far when you land`,
  },
  {
    id: 'double',
    branch: 'Jump',
    req: 'meteor',
    name: 'Air jump',
    max: 2,
    d: (n) =>
      `Jump again while you are in the air${['', ', twice'][n - 1] ?? `, ${n} times`}. Each one makes the landing harder`,
  },
  {
    id: 'magnet',
    branch: 'Hunger',
    name: 'Magnet',
    max: 3,
    d: (n) => `Small things within ${n + 1}x your height fly into you`,
  },
  {
    id: 'feast',
    branch: 'Hunger',
    req: 'magnet',
    name: 'Big appetite',
    max: 3,
    d: (n) => `Gain ${25 * n}% more weight from everything`,
  },
  {
    id: 'skin',
    branch: 'Armour',
    name: 'Thick skin',
    max: 3,
    d: (n) => `Tank shells knock off ${n === 1 ? 'half' : '1/' + 2 ** n} as much`,
  },
  {
    id: 'payback',
    branch: 'Armour',
    req: 'skin',
    name: 'Payback',
    max: 2,
    d: (n) =>
      (n === 1 ? 'Half the shells that hit you destroy' : 'Every shell that hits you destroys') +
      ' the tank that fired' +
      (n > 2 ? ` and ${n - 2} more` : ''),
  },
  { id: 'lucky', branch: 'Luck', name: 'Lucky', max: 3, d: (n) => `Hard drives are ${3 ** n}x more likely` },
  {
    id: 'chain',
    branch: 'Luck',
    req: 'lucky',
    name: 'Chain reaction',
    max: 3,
    top: 6,
    d: (n) => `${15 * n}% of what you smash explodes and hits what is next to it`,
  },
];
// Prestige lets a skill go over its max, one level each time. top = where that ends too, because more would do nothing
export const topOf = (q) => q.top || q.max + 5,
  maxOf = (q, over) => Math.min(topOf(q), q.max + (over?.[q.id] || 0)),
  raised = (over) => POWERS.reduce((a, q) => a + maxOf(q, over) - q.max, 0), // how many times a max was raised
  raisesOwed = (prestige, over) =>
    Math.min(
      prestige,
      POWERS.reduce((a, q) => a + topOf(q) - q.max, 0),
    ) - raised(over),
  GAIN = 0.1, // more weight from everything, for each prestige
  PRESTIGE_AT = 10, // the level that must be finished first, on either map
  HARDER = 3; // each prestige makes every level as hard as the level this many steps up
// Levels: bigger goal, more tanks, better hard drive odds. Big buildings grow (size) and weigh more (dense) so the map always holds enough for the goal.
export const GOALS = [1e8, 1.5e8, 2.5e8, 4e8, 6e8, 9e8, 1.3e9, 2e9, 3e9, 4e9];
// tough: you hit as if you were this many times smaller.
const TOUGH = [1, 1.3, 1.6, 1.9, 2.2, 2.5, 2.7, 2.9, 3.1, 3.3];
// Levels never end. After level 10 the goal grows evenly, and what would make a level impossible (tough, size) stops.
export const levelInfo = (mapId, level, prestige = 0) => {
  level += HARDER * prestige;
  if (level > GOALS.length) return endless(mapId, level);
  const goal = GOALS[level - 1],
    r = goal / GOALS[0];
  return {
    start: START,
    goal,
    size: r ** 0.2333,
    dense: r ** 0.42,
    tough: TOUGH[level - 1],
    tankAt: Math.round(1e5 / 10 ** ((level - 1) / 3)),
    tankV: 1 + 0.3 * (level - 1),
    lead: Math.min(0.95, 0.16 * (level - 1)),
    snack: 0.012 / (1 + 0.25 * (level - 1)) ** 2,
    shell: 0.009 * (1 + 0.6 * (level - 1)),
    tanks: 1 + 0.25 * (level - 1),
    drop: MAPS[mapId].drop * 1.5 ** (level - 1),
  };
};
function endless(mapId, level) {
  const last = levelInfo(mapId, GOALS.length),
    n = level - GOALS.length,
    some = Math.min(n, 10), // grows until level 20
    more = Math.min(n, 50),
    slow = more / (more + 40), // grows slower and slower, until level 60. After that only the goal grows
    goal = Math.min(last.goal + 1e9 * n, HEAVIEST / 2),
    size = last.size * 1.03 ** some,
    tough = last.tough + 0.1 * some;
  return {
    goal,
    start: Math.round(START * (1 + 0.7 * slow) ** 3), // as much heavier as tough grows, so the first stones still break
    size,
    dense: ((goal / GOALS[0]) ** 1.1199 / size ** 3) * 1.3,
    tough: tough * (1 + 0.7 * slow),
    tankAt: Math.max(60, Math.round(100 - 4 * n)),
    tankV: last.tankV + 1.5 * slow,
    lead: 0.95,
    snack: last.snack * (1 - 0.6 * slow),
    shell: last.shell * (1 + 1.5 * slow),
    tanks: last.tanks + 1.5 * slow,
    drop: Math.min(0.05, last.drop * 1.1 ** n),
  };
}
const short = (n) => +n.toPrecision(3) + '';
// 1234567 tonnes and up: 1.23 million. unit goes after the number
export const huge = (t, unit) =>
  t >= 1e12
    ? short(t / 1e12) + ' trillion' + unit
    : t >= 1e9
      ? short(t / 1e9) + ' billion' + unit
      : short(t / 1e6) + ' million' + unit;
export const tonnes = (kg) =>
  kg >= 1e9 ? huge(kg / 1000, ' tonnes') : (kg / 1000).toLocaleString('en-US') + ' tonnes';
const LATE = [
  [1e8, '100,000 tonnes', 'You weigh as much as an aircraft carrier'],
  [1e9, '1 million tonnes', 'You are heavier than any ship ever built'],
  [1e10, '10 million tonnes', 'You are heavier than the Great Pyramid of Giza'],
  [1e11, '100 million tonnes', 'You weigh as much as 16 Great Pyramids'],
  [1e12, '1 billion tonnes', 'You are heavier than all people on Earth together'],
];
const EAT = 14,
  TANK_S = 4;
export const newSkills = () => Object.fromEntries(POWERS.map((q) => [q.id, 0])),
  SKILL_LEVELS = POWERS.reduce((a, q) => a + q.max, 0);
// ---- the save. Everything that stays between runs is in here ----
const ids = Object.keys(MAPS),
  perMap = (make) => Object.fromEntries(ids.map((id) => [id, make(id)])),
  whole = (v, min, max = 1e5) => Math.max(min, Math.min(max, Math.floor(v) || min)),
  times = (d) => Object.fromEntries(Object.entries(d || {}).filter(([L, t]) => +L >= 1 && t > 0));
export const newSave = () => ({
  skills: newSkills(),
  runs: {},
  last: 'city',
  top: perMap(() => 1), // the highest open level
  sel: perMap(() => 1), // the level picked in the menu
  best: perMap(() => ({})), // best times ever
  prestige: 0,
  over: {}, // how many levels over its max each skill may go
  now: perMap(() => ({})), // best times in this prestige
  raise: null, // the cards on the table after a prestige
});
// d: what was saved, from any version. first: { map: time }, from before there were levels
export function readSave(d, first = {}) {
  const p = newSave();
  if (d && typeof d === 'object') {
    p.prestige = whole(d.prestige, 0);
    for (const q of POWERS) {
      const n = whole(d.over?.[q.id], 0, topOf(q) - q.max);
      if (n) p.over[q.id] = n;
      p.skills[q.id] = whole(d.skills?.[q.id], 0, maxOf(q, p.over));
    }
    for (const id of ids) {
      if (d.runs?.[id]?.v === 1 && (d.runs[id].prestige || 0) === p.prestige) p.runs[id] = d.runs[id];
      p.best[id] = times(d.best?.[id]);
      p.top[id] = whole(d.top?.[id], 1);
      p.sel[id] = whole(d.sel?.[id], 1);
      if (d.now) p.now[id] = times(d.now[id]);
    }
    if (ids.includes(d.last)) p.last = d.last;
    if (Array.isArray(d.raise)) p.raise = d.raise;
  }
  for (const id of ids) {
    if (first[id] && !p.best[id][1]) p.best[id][1] = first[id];
    if (!d?.now && !p.prestige) p.now[id] = { ...p.best[id] }; // saves from before prestige
    // level 10 was the last one once, so players who finished it have 11 open now
    for (const old = p.top[id]; p.now[id][p.top[id]]; p.top[id]++) if (p.sel[id] === old) p.sel[id] = p.top[id] + 1;
    p.sel[id] = Math.min(p.sel[id], p.top[id]);
  }
  return p;
}
export const canPrestige = (p) => ids.some((id) => p.now[id][PRESTIGE_AT] > 0);
// Back to level 1 on every map. Skills, records and everything else stay.
export function prestige(p) {
  if (!canPrestige(p)) return false;
  p.prestige++;
  p.runs = {};
  p.raise = null;
  for (const id of ids) {
    p.top[id] = p.sel[id] = 1;
    p.now[id] = {};
  }
  return true;
}
// Three skills to choose from, the same three until one is taken. null when there is nothing to choose
export function dealRaise(p, rand = Math.random) {
  if (raisesOwed(p.prestige, p.over) < 1) return (p.raise = null);
  const can = POWERS.filter((q) => maxOf(q, p.over) < topOf(q)).map((q) => q.id);
  if (!p.raise?.length || p.raise.some((id) => !can.includes(id))) {
    p.raise = [];
    while (p.raise.length < 3 && can.length) p.raise.push(...can.splice(Math.floor(rand() * can.length), 1));
  }
  return p.raise;
}
export function takeRaise(p, id) {
  if (raisesOwed(p.prestige, p.over) < 1 || !p.raise?.includes(id)) return false;
  p.over[id] = (p.over[id] || 0) + 1;
  p.raise = null;
  return true;
}
// For the leaderboard: levels finished in this prestige, and their best times together
export function score(p) {
  const t = ids
    .flatMap((id) => Object.values(p.now[id]))
    .sort((a, b) => a - b)
    .slice(0, 400);
  return t.length || p.prestige
    ? { main: withPrestige(Math.min(p.prestige, 999), t.length), extra: t.reduce((a, b) => a + b, 0) }
    : null;
}
export class Core {
  snapshot() {
    const { seed, level, peak, t, stage, picks, offer, done, smashed, tanksDown, drive, p } = this;
    return {
      v: 1,
      seed,
      level,
      prestige: this.prestige,
      M: this.M + this.pay.reduce((a, q) => a + q.m, 0),
      peak,
      t,
      stage,
      picks,
      offer,
      done,
      smashed,
      tanksDown,
      drive,
      x: p.x,
      z: p.z,
      dead: this.objs.flatMap((o, i) => (o.st === 2 ? [i] : [])),
    };
  }
  static restore(mapId, d, skills, over) {
    const c = new Core(mapId, { seed: d.seed, skills, over, level: d.level || 1, prestige: d.prestige || 0 });
    for (const k of ['M', 'peak', 't', 'stage', 'picks', 'offer', 'done', 'smashed', 'tanksDown', 'drive']) c[k] = d[k];
    for (const k of ['M', 'peak']) if (c[k] === null || !(c[k] <= HEAVIEST)) c[k] = HEAVIEST; // Infinity was saved as null
    c.met = c.peak >= c.lv.tankAt;
    c.p.x = d.x;
    c.p.z = d.z;
    for (const i of d.dead) if (c.objs[i]) c.objs[i].st = 2;
    if (
      c.offer &&
      c.offer.some((id) => {
        const q = POWERS.find((q) => q.id === id);
        return !q || !c.open(q);
      })
    )
      c.offer = null;
    return c; // skills may have changed on another map
  }
  // seed: same seed, same town, so a saved run only stores what is broken. skills: shared by every map and kept between runs.
  constructor(
    mapId = 'city',
    { seed = Math.floor(Math.random() * 2 ** 31), skills, over, empty, level = 1, prestige = 0 } = {},
  ) {
    let sd = seed;
    const rand = () => {
      sd = (sd + 0x6d2b79f5) | 0;
      let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.seed = seed;
    this.picks = 0;
    const lv = (this.lv = levelInfo(mapId, level, prestige));
    this.level = level;
    this.prestige = prestige;
    this.gain = 1 + GAIN * prestige;
    this.goal = lv.goal;
    const TYPES = (this.T = MAPS[mapId].types.map((q) => {
        const g = q.s >= 8 ? lv.size : 1;
        return { ...q, s: q.s * g, tall: q.tall * g, g };
      })),
      ROAD = MAPS[mapId].road,
      HR = ROAD / 2;
    this.mapId = mapId;
    this.stages = [...MAPS[mapId].stages, ...LATE.filter((q) => q[0] < lv.goal)].map((q) => {
      if (q[0] === lv.tankAt) return [q[0], q[1], 'Tanks are coming for you'];
      if (level + prestige === 1 || q[0] >= 1e8) return q; // level 1 has hand-written lines; tougher levels need the real numbers
      const h = heightOf(q[0]) / lv.tough,
        b = this.T.findLast((o) => punchesFor(o.s, h) <= 4);
      return [
        q[0],
        q[1],
        b ? `${b.name} breaks in ${punchesFor(b.s, h)} punch${punchesFor(b.s, h) > 1 ? 'es' : ''}` : 'Keep growing',
      ];
    });
    this.drop = lv.drop;
    this.drive = null; // drop = chance per smashed thing that the lost hard drive falls out, at most once per run
    this.rand = Math.random;
    this.pw = skills || newSkills();
    this.over = over || {}; // levels over the max, from prestige
    this.booms = [];
    this.punches = 0;
    this.energy = 1;
    this.tired = false;
    this.sprinting = false;
    this.offer = null;
    this.M = this.peak = lv.start;
    this.t = 0;
    this.stage = 0;
    this.done = false;
    this.met = false;
    this.objs = [];
    this.tanks = [];
    this.shells = [];
    this.pay = [];
    this.ev = [];
    this.combo = 0;
    this.comboT = 0;
    this.tankT = 0;
    this.smashed = 0;
    this.tanksDown = 0;
    this.p = { x: 0, y: 0, z: 0, vy: 0, air: false, g: 1, boost: 1, charge: 0, dive: false, cool: 0 };
    const cell = new Map(),
      key = (x, z) => Math.floor(x / 30) + ',' + Math.floor(z / 30);
    for (let ti = empty ? -1 : TYPES.length - 1; ti >= 0; ti--) {
      // big things first, small ones fill the gaps
      const T = TYPES[ti];
      for (let n = 0, tries = 0; n < T.n && tries < T.n * 60; tries++) {
        const a = rand() * Math.PI * 2,
          r = T.ring[0] + (T.ring[1] - T.ring[0]) * rand() ** 0.85;
        let x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          rot = rand() * 6.283;
        const s = T.s * (1 + (rand() * 2 - 1) * T.j),
          rad = s * 0.55;
        const off = (v) => Math.abs(((((v + ROAD / 2) % ROAD) + ROAD) % ROAD) - ROAD / 2); // distance to nearest road centre
        if (T.road) {
          if (rand() < 0.5) {
            x = Math.round((x - HR) / ROAD) * ROAD + HR + (rand() < 0.5 ? -2.4 : 2.4);
            rot = rand() < 0.5 ? 0 : Math.PI;
          } else {
            z = Math.round((z - HR) / ROAD) * ROAD + HR + (rand() < 0.5 ? -2.4 : 2.4);
            rot = (Math.PI / 2) * (rand() < 0.5 ? 1 : -1);
          }
        } else {
          if (T.sq) rot = (Math.floor(rand() * 4) * Math.PI) / 2;
          if (s > 0.9 && T.id !== 'hill' && T.id !== 'mesa' && (off(x - HR) < 6 + rad || off(z - HR) < 6 + rad))
            continue;
        }
        if (Math.hypot(x, z) < 1 + rad) continue;
        let hit = false;
        const R = Math.ceil((rad + 50 * lv.size) / 30),
          cx = Math.floor(x / 30),
          cz = Math.floor(z / 30);
        const reach = s > 20 ? R : 2;
        for (let i = -reach; i <= reach && !hit; i++)
          for (let j = -reach; j <= reach && !hit; j++)
            for (const o of cell.get(cx + i + ',' + (cz + j)) || [])
              if (Math.hypot(o.x - x, o.z - z) < (o.rad + rad) * 1.15) {
                hit = true;
                break;
              }
        if (hit) continue;
        const k = (s / T.s) * T.g,
          o = { ti, i: n, x, z, y: 0, rot, k, s, rad, tall: (T.tall / T.g) * k, hp: s, st: 0, shake: 0, tilt: 0 };
        this.objs.push(o);
        (cell.get(key(x, z)) || cell.set(key(x, z), []).get(key(x, z))).push(o);
        n++;
      }
    }
  }
  get H() {
    return heightOf(this.M);
  }
  get S() {
    return this.H / this.lv.tough;
  } // height as far as strength goes
  get speed() {
    return 3.4 * (this.H / 0.5) ** 0.62;
  }
  get sprintMul() {
    return 1.6 + 0.4 * this.pw.runner;
  }
  get sprintTime() {
    return 3 + 1.5 * this.pw.runner;
  }
  get swing() {
    return (0.27 + 0.035 * Math.log10(this.M / START)) / (1 + 0.4 * this.pw.fast);
  }
  get owed() {
    return POWERS.some((q) => this.open(q)) ? this.stage - this.picks : 0;
  } // picks earned but not used
  get dropNow() {
    return Math.min(1, this.drop * 3 ** this.pw.lucky);
  }
  open(q) {
    return this.pw[q.id] < maxOf(q, this.over) && (!q.req || this.pw[q.req] > 0);
  }
  deal() {
    if (this.offer) return this.offer;
    const a = POWERS.filter((q) => this.open(q));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    const fresh = a.findIndex((q) => q.req && !this.pw[q.id]);
    if (fresh > 2) {
      const j = Math.floor(this.rand() * 3);
      [a[j], a[fresh]] = [a[fresh], a[j]];
    } // a newly opened skill is always on offer
    return (this.offer = a.slice(0, 3).map((q) => q.id));
  }
  take(id) {
    if (this.owed < 1 || !this.offer?.includes(id)) return false;
    this.pw[id]++;
    this.picks++;
    this.offer = null;
    return true;
  }
  // ---- damage ----
  kill(o, how = 0) {
    if (o.st === 2) return;
    o.st = 2;
    this.smashed++;
    this.combo++;
    this.comboT = 1.6;
    const more = (1 + 0.25 * this.pw.feast) * this.gain,
      m =
        Math.min(EAT * (o.s >= 5 ? this.lv.dense : 1) * o.s ** 3, this.M * 0.22) * (o.tank ? 0 : 1) * more +
        (o.tank ? this.M * this.lv.snack * more : 0),
      q = o.s / this.H,
      n = q < 0.12 ? 2 : Math.min(16, 4 + Math.round(q * 9));
    if (o.tank) this.tanksDown++;
    else if (this.pw.chain && this.booms.length < 60 && this.rand() < 0.15 * this.pw.chain)
      this.booms.push({ x: o.x, z: o.z, s: o.s, t: 0.14 });
    if (!this.drive && this.rand() < this.dropNow) {
      this.drive = { x: o.x, z: o.z, got: false, age: 0 };
      this.ev.push({ t: 'drop' });
    }
    const list = [];
    for (let i = 0; i < n; i++) {
      const t = 0.55 + this.rand() * 0.55;
      list.push(t);
      this.pay.push({ t, m: m / n });
    }
    this.ev.push({ t: 'kill', o, life: list, m });
  }
  hurt(o, d) {
    if (o.st === 2) return false;
    if (o.s > this.S * 3.2) {
      this.ev.push({ t: 'clank', o });
      return false;
    }
    o.hp -= d;
    o.shake = 1;
    if (o.hp <= 0) {
      this.kill(o);
      return true;
    }
    o.tilt += (this.rand() - 0.5) * 0.16;
    this.ev.push({ t: 'crack', o });
    return true;
  }
  launch(o, dx, dz, up) {
    const H = this.H;
    o.st = 1;
    const T = 0.9 + this.rand() * 0.5;
    o.g = (2 * H * up) / ((T * T) / 2) / 2;
    o.vy = ((o.g * T) / 2) * 1.2;
    o.vx = dx * H * 1.1;
    o.vz = dz * H * 1.1;
    o.y0 = 0;
    o.sx = (this.rand() - 0.5) * 9;
    o.sz = (this.rand() - 0.5) * 9;
    o.rx = o.rz = 0;
  }
  target(fx, fz) {
    // what the crosshair is on
    const p = this.p,
      H = this.H;
    let best = null,
      bs = 1e9;
    for (const o of this.all()) {
      if (o.st) continue;
      const dx = o.x - p.x,
        dz = o.z - p.z,
        d = Math.hypot(dx, dz) || 0.01,
        e = d - o.rad;
      if (e > H * 1.5 * (1 + this.pw.arms)) continue;
      const dot = (dx * fx + dz * fz) / d;
      if (dot < 0.55 && e > H * 0.1) continue;
      const v = e + (1 - dot) * H * 1.5 - o.s * 0.15;
      if (v < bs) {
        bs = v;
        best = o;
      }
    }
    return best;
  }
  *all() {
    yield* this.objs;
    yield* this.tanks;
  }
  punch(fx, fz) {
    const p = this.p,
      H = this.H;
    if (p.cool > 0) return false;
    p.cool = this.swing;
    let hits = 0;
    this.ev.push({ t: 'swing' });
    for (const o of this.all()) {
      if (o.st) continue;
      const dx = o.x - p.x,
        dz = o.z - p.z,
        d = Math.hypot(dx, dz) || 0.01,
        e = d - o.rad;
      if (e > H * 1.25 * (1 + this.pw.arms) || ((dx * fx + dz * fz) / d < (this.pw.arms ? 0.2 : 0.62) && e > H * 0.15))
        continue;
      if (this.hurt(o, this.S * 0.62)) hits++;
    }
    if (hits) {
      this.ev.push({ t: 'hit', n: hits });
      if (this.pw.quake && ++this.punches % (this.pw.quake === 1 ? 4 : 3) === 0) this.blast(0.5, H * 1.9);
    }
    return true;
  }
  jump(c) {
    const p = this.p,
      H = this.H;
    if (p.air) {
      if (p.jumps >= this.pw.double) return;
      p.jumps++;
    } else p.jumps = 0;
    const again = p.air,
      mt = 1 + this.pw.meteor,
      a = H * (0.7 + 2 * c) * mt,
      T = (0.3 + 0.14 * c) * (H / 0.5) ** 0.19 * mt ** 0.35;
    p.g = (2 * a) / (T * T);
    p.vy = p.g * T;
    p.air = true;
    p.boost = 1 + 1.6 * c;
    p.power = again ? Math.min(1.5, p.power + 0.25) : 0.35 + 0.65 * c;
    p.dive = false;
    p.apex = a + p.y;
    this.ev.push({ t: 'jump', c });
  }
  dive() {
    const p = this.p;
    if (!p.air || p.dive) return;
    p.dive = true;
    p.vy = -Math.sqrt(2 * p.g * p.apex) * 1.7;
    p.power = Math.min(1.8, p.power + 0.3);
    this.ev.push({ t: 'dive' });
  }
  slam() {
    const c = this.p.power;
    this.blast(c, this.H * (0.7 + 2.3 * c) * (1 + 0.5 * this.pw.meteor));
  }
  blast(c, R) {
    const p = this.p,
      H = this.H;
    let n = 0;
    for (const o of this.all()) {
      if (o.st) continue;
      const dx = o.x - p.x,
        dz = o.z - p.z,
        d = Math.hypot(dx, dz) || 0.01,
        e = d - o.rad;
      if (e > R) continue;
      const near = 1 - Math.max(0, e) / R;
      if (o.s < this.S * 0.95 && near < 0.62 && o.s > H * 0.04) {
        this.launch(o, dx / d, dz / d, 0.5 + near * 1.3 + this.rand() * 0.5);
        n++;
      } else if (this.hurt(o, this.S * 1.5 * c * (0.45 + near))) n++;
    }
    this.ev.push({ t: 'slam', R, c, n });
  }
  // ---- per frame. wish = desired direction in world space ----
  tick(dt, wx = 0, wz = 0, sprint = false) {
    const p = this.p,
      H = this.H;
    this.t += this.done ? 0 : dt;
    p.cool -= dt;
    if ((this.comboT -= dt) < 0) this.combo = 0;
    const moving = !!(wx || wz),
      x0 = p.x,
      z0 = p.z;
    if (this.tired && this.energy > 0.3) this.tired = false;
    this.sprinting = sprint && moving && !this.tired && this.energy > 0;
    if (this.sprinting) {
      this.energy -= dt / this.sprintTime;
      if (this.energy <= 0) {
        this.energy = 0;
        this.tired = true;
      }
    } else this.energy = Math.min(1, this.energy + dt / 3.5);
    for (let i = Math.min(this.booms.length, 12) - 1; i >= 0; i--) {
      const b = this.booms[i];
      if ((b.t -= dt) > 0) continue;
      this.booms.splice(i, 1);
      this.ev.push({ t: 'boom', x: b.x, z: b.z, s: b.s });
      const r = b.s * 2.5;
      for (const o of this.objs)
        if (
          !o.st &&
          Math.abs(o.x - b.x) < r + o.rad &&
          Math.abs(o.z - b.z) < r + o.rad &&
          Math.hypot(o.x - b.x, o.z - b.z) < r + o.rad &&
          o.s < b.s * 6
        )
          this.hurt(o, b.s * 1.5);
    }
    const v = this.speed * (p.air ? p.boost : 1) * (this.sprinting ? this.sprintMul : 1),
      ram = this.S * (this.sprinting && this.pw.dozer ? 0.4 + 0.3 * this.pw.dozer : 0.34);
    p.x += wx * v * dt;
    p.z += wz * v * dt;
    const pr = Math.hypot(p.x, p.z);
    if (pr > WORLD) {
      p.x *= WORLD / pr;
      p.z *= WORLD / pr;
    }
    if (p.air) {
      p.vy -= p.g * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.air = false;
        this.slam();
        p.dive = false;
      }
    }
    if (this.pw.magnet) {
      const mr = H * (1 + this.pw.magnet);
      for (const o of this.objs)
        if (
          !o.st &&
          o.s < this.S * 0.34 &&
          Math.abs(o.x - p.x) < mr &&
          Math.abs(o.z - p.z) < mr &&
          Math.hypot(o.x - p.x, o.z - p.z) < mr
        )
          this.kill(o);
    }
    const f = Math.min(1, dt * 5);
    p.vx = (p.vx || 0) * (1 - f) + ((p.x - x0) / dt) * f;
    p.vz = (p.vz || 0) * (1 - f) + ((p.z - z0) / dt) * f; // smoothed speed, for tanks that aim ahead
    const rad = H * 0.28,
      hd = this.drive;
    if (hd && !hd.got && (hd.age += dt) > 1 && p.y < H && Math.hypot(hd.x - p.x, hd.z - p.z) < H * 0.9 + 1) {
      hd.got = true;
      this.ev.push({ t: 'found' });
    }
    for (const o of this.all()) {
      if (o.st === 1) {
        o.vy -= o.g * dt;
        o.x += o.vx * dt;
        o.z += o.vz * dt;
        o.y += o.vy * dt;
        o.rx += o.sx * dt;
        o.rz += o.sz * dt;
        if (o.y <= 0) {
          o.y = 0;
          this.kill(o);
        }
        continue;
      }
      if (o.st === 2) continue;
      if (o.shake > 0) o.shake -= dt * 3;
      const dx = p.x - o.x,
        dz = p.z - o.z,
        D = rad + o.rad * 0.85;
      if (Math.abs(dx) > D || Math.abs(dz) > D || p.y > o.tall) continue;
      const d = Math.hypot(dx, dz) || 0.01;
      if (d > D) continue;
      if (o.s < ram) this.kill(o);
      else if (!p.air) {
        p.x = o.x + (dx / d) * D;
        p.z = o.z + (dz / d) * D;
      }
    }
    for (let i = this.pay.length - 1; i >= 0; i--) {
      const q = this.pay[i];
      if ((q.t -= dt) <= 0) {
        this.M += q.m;
        this.pay[i] = this.pay[this.pay.length - 1];
        this.pay.pop();
      }
    }
    this.M = Math.min(this.M, HEAVIEST);
    this.peak = Math.min(HEAVIEST, Math.max(this.peak, this.M));
    if (this.stage < this.stages.length && this.M >= this.stages[this.stage][0])
      this.ev.push({ t: 'stage', i: this.stage++ });
    if (!this.done && this.M >= this.goal) {
      this.done = true;
      this.ev.push({ t: 'goal' });
    }
    if (this.peak >= this.lv.tankAt) {
      if (!this.met) {
        this.met = true;
        this.ev.push({ t: 'tanks' });
      }
      this.army(dt);
    }
  }
  army(dt) {
    const p = this.p,
      H = this.H,
      lv = Math.max(0, Math.log10(this.peak / this.lv.tankAt)),
      want = Math.min(48, 7 + lv * 17) * this.lv.tanks;
    this.tanks = this.tanks.filter((k) => k.st !== 2);
    this.tankT -= dt;
    if (this.tanks.length < want && this.tankT <= 0) {
      this.tankT = 1.6 - Math.min(1, lv * 0.4);
      const a = this.rand() * 6.283,
        r = 70 + H * 6;
      for (let i = 0; i < (3 + lv) * this.lv.tanks; i++) {
        let x = p.x + Math.cos(a) * r + i * 9,
          z = p.z + Math.sin(a) * r + (this.rand() - 0.5) * 14;
        const q = Math.hypot(x, z);
        if (q > WORLD) {
          x *= WORLD / q;
          z *= WORLD / q;
        }
        this.tanks.push({
          tank: 1,
          x,
          z,
          y: 0,
          rot: a,
          tur: a,
          s: TANK_S,
          rad: 2.6,
          tall: 2.6,
          hp: TANK_S,
          st: 0,
          shake: 0,
          tilt: 0,
          cool: 1.5 + this.rand() * 3,
          keep: 26 + H * (1.8 + this.rand() * 2),
          id: Math.floor(this.rand() * 1e9),
        });
      }
    }
    for (const k of this.tanks) {
      if (k.st) continue;
      const dx = p.x - k.x,
        dz = p.z - k.z,
        d = Math.hypot(dx, dz) || 1,
        to = Math.atan2(dx, dz);
      k.tur = to;
      if (d > k.keep) {
        let da = Math.atan2(Math.sin(to - k.rot), Math.cos(to - k.rot));
        k.rot += da * Math.min(1, dt * 2);
        const v = (11 + H * 0.12) * this.lv.tankV;
        k.x += Math.sin(k.rot) * v * dt;
        k.z += Math.cos(k.rot) * v * dt;
      }
      if ((k.cool -= dt) < 0 && d < k.keep * 1.7) {
        k.cool = 3.2 + this.rand() * 2.5;
        const T = 1.15;
        const ty = p.y + H * (0.3 + this.rand() * 0.4),
          sy = 2.4;
        this.shells.push({
          x: k.x,
          y: sy,
          z: k.z,
          vx: dx / T + (p.vx || 0) * this.lv.lead,
          vy: (ty - sy) / T,
          vz: dz / T + (p.vz || 0) * this.lv.lead,
          t: T * 1.5,
          k,
        });
        this.ev.push({ t: 'shot', k, d });
      }
    }
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const b = this.shells[i];
      b.t -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const hit = Math.hypot(b.x - p.x, b.z - p.z) < H * 0.26 + 1 && b.y > p.y - 1 && b.y < p.y + H;
      if (hit) {
        const l = this.M * this.lv.shell * 0.5 ** this.pw.skin;
        this.M = Math.max(this.peak * 0.5, this.M - l);
        this.ev.push({ t: 'ouch', x: b.x, y: b.y, z: b.z, m: l });
        if (b.k && this.pw.payback && this.rand() < 0.5 * this.pw.payback) {
          this.kill(b.k);
          for (let n = this.pw.payback - 2; n > 0; n--) {
            const next = this.tanks.find((k) => !k.st);
            if (next) this.kill(next);
          }
        }
      }
      if (hit || b.t <= 0 || b.y < -2) this.shells.splice(i, 1);
    }
  }
}
