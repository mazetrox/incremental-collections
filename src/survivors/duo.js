// Up to four players: the computer of the host plays the whole round and sends pictures of it ("shots"),
// the computers of the guests show them. Only a guest's own hero walks right away there, so it feels quick.
import { BOSSES, Core, HEROES, SKILLS } from './core.js';
export const SHOTS = 15; // every second
const DIRS = ['down', 'up', 'left', 'right'],
  ids = new WeakMap(),
  round = (v, n) => Math.round(v * n) / n;
let last = 0;
const id = (o) => ids.get(o) ?? (ids.set(o, ++last), last);
// what is sent of everything, in this order. More digits for angles and times than for places
const FIELDS = {
    gobs: [
      'x',
      'y',
      'dir',
      'age',
      'hp',
      'type',
      'near',
      'aims',
      'wait',
      'boss',
      'hurt',
      'full',
      'asleep',
      'leaf',
      'act',
      'left',
      'mark',
    ],
    rings: ['x', 'y', 'r', 't'],
    gems: ['x', 'y', 't'],
    axes: ['x', 'y', 'a', 't', 'tomato'],
    food: ['x', 'y'],
    magnets: ['x', 'y'],
    arrows: ['x', 'y', 'a', 'look'],
    leaves: ['x', 'y', 'a', 't', 'far', 'way'],
    spits: ['x', 'y', 'a', 't', 'far', 'way'],
    puddles: ['x', 'y', 'r', 'life', 't'],
    zones: ['x', 'y', 'what', 't', 'next', 'a'],
  },
  SHARED = ['rings', 'gobs', 'gems', 'axes', 'food', 'magnets'],
  OWN = ['arrows', 'leaves', 'spits', 'puddles', 'zones'],
  // these go smoothly from one shot to the next one
  SMOOTH = ['x', 'y', 'r', 't', 'far'],
  SPROUT = ['x', 'y', 'hp', 'full', 'safe', 'walk', 'dir', 'bite', 'moving'],
  HERO = ['x', 'y', 'hp', 'dir', 'walk', 'moving', 'safe', 'wait', 'dash', 'rest', 'way', 'dodges', 'glide', 'help'],
  // the guest knows these better about the own hero
  MINE = ['x', 'y', 'dir', 'walk', 'moving', 'dash', 'rest', 'way', 'dodges', 'glide'],
  NUMBERS = ['t', 'xp', 'lv', 'kills', 'beaten', 'waves'];
const small = (k, v, rough) => {
  if (k === 'dir' && typeof v === 'string') return DIRS.indexOf(v);
  if (typeof v === 'number') return round(v, k === 'x' || k === 'y' ? (rough ? 1 : 10) : 100);
  return typeof v === 'boolean' ? +v : v || 0;
};
const row = (o, fields, rough) => {
  const all = fields.map((k) => small(k, o[k], rough));
  while (all.length && !all.at(-1)) all.pop();
  return all;
};
const list = (name, all) =>
  all.map((o) => {
    // a goblin that walks around needs only a few numbers
    if (name === 'gobs')
      o = {
        ...o,
        id: id(o),
        age: Math.min(1, o.age),
        wait: o.boss || o.type === 'tomato' || o.type === 'bush' ? o.wait : 0,
      };
    return [o.id ?? id(o), ...row(o, FIELDS[name], name === 'gobs' || name === 'gems')];
  });
export function shot(g) {
  const s = { state: g.state };
  for (const k of NUMBERS) s[k] = round(g[k], 100);
  // bushes that sleep need only a place and a look
  const naps = g.gobs.filter((q) => q.asleep);
  s.naps = naps.map((q) => [id(q), q.x, q.y, q.leaf]);
  for (const k of SHARED) s[k] = list(k, k === 'gobs' ? g.gobs.filter((q) => !q.asleep) : g[k]);
  for (const k of ['hold', 'rainbow', 'grass']) s[k] = g[k];
  s.heroes = g.heroes.map((h) => {
    const q = {
      p: row(h.p, HERO),
      skills: h.skills,
      picks: h.picks,
      offer: h.offer,
      power: round(h.power, 10),
      sprout: h.sprout && row(h.sprout, SPROUT),
      gone: h.gone,
    };
    for (const k of OWN) if (h[k].length) q[k] = list(k, h[k]);
    return q;
  });
  return s;
}
// the round as the guest sees it
export function guest(whos, home = 1, land = 'farm') {
  const g = new Core(1, whos[0], land);
  g.gobs = [];
  g.home = home;
  for (const who of whos.slice(1)) g.join(who);
  g.me = g.heroes[home];
  g.watch = true;
  g.grass = null;
  g.left = 0;
  return g;
}
const read = (o, fields, values, skip = []) => {
  fields.forEach((k, i) => {
    if (skip.includes(k)) return;
    let v = values[i] ?? 0;
    if (k === 'dir' && fields !== SPROUT) v = DIRS[v] || 'down';
    // far jumps are not walked
    if (o.go && SMOOTH.includes(k) && Math.abs(v - o[k]) < 60 && !(k === 't' && v < o.t)) o.go[k] = v;
    else o[k] = v;
  });
  return o;
};
const merge = (name, before, rows = []) => {
  const old = new Map(before.map((o) => [o.id, o]));
  return rows.map(([id, ...values]) => {
    const was = old.get(id);
    if (was) was.go = {};
    const o = read(was || { id, walk: Math.random() * 4 }, FIELDS[name], values);
    if (name === 'gobs') o.r = BOSSES[o.boss]?.r ?? 0;
    return o;
  });
};
export function look(g, s) {
  for (const k of NUMBERS) g[k] = Number(s[k]) || 0;
  g.state = s.state === 'lost' ? 'lost' : 'play';
  const naps = (s.naps || []).map(([id, x, y, leaf]) => [
    id,
    ...row({ x, y, leaf, type: 'bush', asleep: true, dir: 'down', hp: 1 }, FIELDS.gobs),
  ]);
  for (const k of SHARED) g[k] = merge(k, g[k], k === 'gobs' ? [...s.gobs, ...naps] : s[k]);
  for (const k of ['hold', 'rainbow', 'grass']) g[k] = s[k] || null;
  g.heroes.forEach((h, i) => {
    const q = s.heroes[i],
      mine = i === g.home;
    if (!q) return;
    const dodges = h.skills.dodge;
    for (const k in SKILLS) h.skills[k] = Number(q.skills[k]) || 0;
    if (mine) h.p.dodges += h.skills.dodge - dodges;
    else h.p.go = {};
    read(h.p, HERO, q.p, mine ? MINE : []);
    h.gone = !!q.gone;
    h.picks = Number(q.picks) || 0;
    h.offer = q.offer.filter((k) => Object.hasOwn(SKILLS, k));
    h.power = Number(q.power) || 0;
    if (h.sprout) h.sprout.go = {};
    h.sprout = q.sprout ? read(h.sprout || {}, SPROUT, q.sprout) : null;
    for (const k of OWN) h[k] = merge(k, h[k], q[k]);
  });
  g.left = 1.15 / SHOTS; // the next one should be here by then
}
// between two shots
export function glide(g, dt, i) {
  if (g.state !== 'play') return;
  const { p } = g,
    k = Math.min(1, dt / Math.max(dt, g.left)),
    move = (o) => {
      for (const f in o.go) o[f] += (o.go[f] - o[f]) * k;
    };
  g.left -= dt;
  g.t += dt;
  for (const name of SHARED) for (const o of g[name]) move(o);
  for (const q of g.gobs) if (!q.aims && !q.asleep && q.age >= 0.7) q.walk += dt * (q.boss ? 5 : 7);
  if (g.hold) g.hold.t += dt;
  if (g.rainbow) g.rainbow.t += dt;
  for (const h of g.heroes) {
    if (h.p !== p) move(h.p);
    if (h.sprout) move(h.sprout);
    for (const name of OWN) for (const o of h[name]) move(o);
  }
  p.safe = Math.max(0, p.safe - dt);
  if (p.hp <= 0) return;
  const from = g.events.length;
  if (i.dodge && g.dodge(i.mx, i.my)) g.dodged = (g.dodged || 0) + 1;
  g.move(dt, i.mx, i.my);
  for (const e of g.events.slice(from)) e.by = g.home;
  for (const z of g.zones) if (z.what === 'whirl') Object.assign(z, { x: p.x, y: p.y, go: { t: z.go?.t ?? z.t } });
}
// what the guest tells the host. dodged and used count up, so a lost message does not lose them
export const hand = (g, i) => ({
  mx: round(i.mx, 100),
  my: round(i.my, 100),
  aim: i.aim,
  far: i.far,
  fire: i.fire,
  x: round(g.p.x, 10),
  y: round(g.p.y, 10),
  dodged: g.dodged || 0,
  used: g.used || 0,
});
const num = (v, max = 1) => (Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);
// what the host does with it: the input for the hero of guest n in the next step
export function theirs(g, n, m, done) {
  const h = g.heroes[n],
    i = { mx: num(m.mx), my: num(m.my), fire: !!m.fire };
  if (Number.isFinite(m.aim)) {
    i.aim = m.aim;
    i.far = num(m.far, 2000);
  }
  if (m.dodged > done.dodged) i.dodge = true;
  if (m.used > done.used) i.power = true;
  done.dodged = Math.max(done.dodged, num(m.dodged, 1e6));
  done.used = Math.max(done.used, num(m.used, 1e6));
  if (m.fresh && h.p.hp > 0 && Number.isFinite(m.x) && Number.isFinite(m.y)) {
    const k = Math.hypot(m.x - h.p.x, m.y - h.p.y) > 40 ? 1 : 0.4;
    h.p.x += (m.x - h.p.x) * k;
    h.p.y += (m.y - h.p.y) * k;
    g.keepIn(h.p, 5);
  }
  m.fresh = false;
  return i;
}
export const isHero = (who) => HEROES.includes(who);
