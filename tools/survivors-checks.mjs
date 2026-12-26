// Checks the rules of Farm Survivors. Run: node tools/survivors-checks.mjs
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import {
  Core,
  AREA,
  EDGE,
  BOSS,
  BOSSES,
  BOW,
  CUTS,
  DAGGERS,
  DODGE,
  HEROES,
  GRASS,
  HOLD,
  POISON,
  RAINBOW,
  FH,
  FW,
  HP,
  POWER,
  POWERS,
  PAIR,
  BUSH,
  MAPS,
  TILE,
  TROLL,
  MAGNET,
  RISE,
  SAFE,
  SKILLS,
  SOLIDS,
  STAFF,
  START,
  TOMATO,
  TYPES,
  crosses,
  gap,
  need,
  rate,
  skill,
  tough,
  wave,
} from '../src/survivors/core.js';
import { bot } from '../src/survivors/bot.js';
import { ACTIONS, allowed, first, nameOf, put, read } from '../src/survivors/keys.js';
import { GOALS, SINCE, isOpen, readDone } from '../src/survivors/unlock.js';
import { addRound, readRounds } from '../src/survivors/scores.js';
import { best, clean, possible, send, top } from '../src/survivors/online.js';
import { glide, guest, hand, look, shot, theirs } from '../src/survivors/duo.js';
import { MENU, SONGS, another } from '../src/survivors/songs.js';
import fs from 'node:fs';
import { goodCode, newCode, readCode } from '../src/survivors/link.js';
let n = 0,
  bad = 0;
const ok = (t, v) => {
    n++;
    if (!v) {
      bad++;
      console.log('FAIL', t);
    }
  },
  run = (g, s, input = () => ({})) => {
    for (let k = 0; k < s * 60 && g.state === 'play'; k++) {
      g.step(1 / 60, input(g));
      while (g.picks) g.pick(g.offer[0]);
    }
  },
  goblin = (x, y) => ({ x, y, age: RISE, r: 0, hp: 1, v: 40, walk: 0, dir: 'down', kx: 0, ky: 0 });
// Whole rounds take the longest, so several threads play them: every thread takes the next round when it is done with one
if (!isMainThread) {
  parentPort.on('message', ({ who, seed, plays }) => {
    const g = new Core(seed, who);
    run(g, 600, plays ? (g) => bot(g) : undefined);
    const { t, kills, lv, beaten, state } = g;
    parentPort.postMessage({ who, seed, plays, t, kills, lv, beaten, state });
  });
  // nothing else is for this thread
  await new Promise(() => {});
}
const rounds = [];
const played = (() => {
  const todo = [];
  // the staff has the longest rounds, so they come first
  for (const who of ['staff', ...HEROES.filter((k) => k !== 'staff')])
    for (const plays of [true, false]) for (let seed = 1; seed <= 8; seed++) todo.push({ who, seed, plays });
  return Promise.all(
    Array.from(
      { length: Math.max(2, Math.min(8, availableParallelism())) },
      () =>
        new Promise((done, fail) => {
          const w = new Worker(new URL(import.meta.url)),
            next = () => {
              const job = todo.shift();
              if (job) return w.postMessage(job);
              w.terminate();
              done();
            };
          w.on('message', (r) => {
            rounds.push(r);
            next();
          });
          w.on('error', fail);
          next();
        }),
    ),
  );
})();
const inside = (q) =>
  SOLIDS.some((s) =>
    s.w ? Math.abs(q.x - s.x) < s.w / 2 && Math.abs(q.y - s.y) < s.h / 2 : Math.hypot(q.x - s.x, q.y - s.y) < s.r - 1,
  );
{
  const g = new Core(1);
  g.step(1 / 60);
  ok('starts with 7 hearts', HP === 7 && g.p.hp === 7);
  ok('one goblin at the start', g.gobs.length === 1);
  ok('it does not start on the hero', Math.hypot(g.gobs[0].x - g.p.x, g.gobs[0].y - g.p.y) > 60);
  ok(
    'they come faster and faster',
    rate(20) < rate(60) && rate(60) < rate(90) && rate(90) < rate(120) && rate(120) < rate(300),
  );
  ok('the start is calm', rate(15) < 0.7);
  const x = g.p.x;
  run(g, 0.5, () => ({ mx: 1 }));
  ok('the hero walks', g.p.x > x + 30 && g.p.dir === 'right');
}
{
  const a = new Core(1),
    b = new Core(1);
  run(a, 0.5, () => ({ mx: 1 }));
  run(b, 0.5, () => ({ mx: 1, my: 1 }));
  const far = Math.hypot(b.p.x - START.x, b.p.y - START.y);
  ok('walking slantwise is not faster', Math.abs(far - (a.p.x - START.x)) < 1);
}
{
  const g = new Core(2);
  g.gobs = [goblin(g.p.x + 25, g.p.y), goblin(g.p.x - 30, g.p.y)];
  g.due = 0;
  g.step(1 / 60);
  ok('the sword hits the closest goblin by itself', g.kills === 1 && g.gobs.length === 1 && g.gobs[0].x < g.p.x);
  g.step(1 / 60);
  ok('the sword needs a moment before the next swing', g.kills === 1);
}
{
  const g = new Core(3);
  g.p.wait = 99;
  g.due = -99;
  g.gobs = [goblin(g.p.x + 5, g.p.y)];
  g.step(1 / 60);
  ok('a hug takes one heart', g.p.hp === 6);
  g.gobs = [goblin(g.p.x + 5, g.p.y), goblin(g.p.x - 5, g.p.y)];
  run(g, SAFE - 0.1);
  ok('no new hit right after a hug', g.p.hp === 6);
  g.p.hp = 1;
  g.p.safe = 0;
  g.gobs = [goblin(g.p.x, g.p.y)];
  g.step(1 / 60);
  ok('the last heart ends the game', g.state === 'lost' && g.p.hp === 0);
}
{
  const g = new Core(4);
  g.p.wait = 9999;
  g.p.safe = 9999;
  run(g, 59.5);
  ok('no boss in the first minute', !g.bosses.length);
  run(g, 1);
  const kinds = () =>
    g.bosses
      .map((b) => b.boss)
      .sort()
      .join(' ');
  ok('one red boss after one minute', kinds() === 'red' && g.bosses[0].hp === BOSSES.red.hp);
  run(g, 59.5);
  ok('the screen is full if nobody fights: ' + g.gobs.length, g.gobs.length > 200);
  ok(
    'everybody stays inside the fences',
    g.gobs.every((q) => q.x >= AREA.l && q.x <= AREA.r && q.y >= AREA.t && q.y <= AREA.b),
  );
  ok(
    'nobody stands inside a tree, a bush or a shed',
    g.gobs.every((q) => q.age < RISE || !inside(q)),
  );
  run(g, 30);
  ok('the game goes on after two minutes', g.state === 'play' && g.t > 149);
  ok('two more after two minutes', kinds() === 'red red red' && g.bosses[2].hp > g.bosses[0].hp);
  run(g, 31);
  ok('after three minutes two red ones and a purple giant', kinds() === 'purple red red red red red');
  ok('the giant is bigger and stronger', BOSSES.purple.hp > 2 * BOSSES.red.hp && BOSSES.purple.r > BOSSES.red.r);
  ok(
    'every minute brings one more',
    [1, 2, 3, 4, 5, 6, 7, 8].every((n) => wave(n).red + wave(n).purple === n && wave(n).purple >= 0),
  );
  ok('goblins get tougher much later', tough(200) === 1 && tough(220) === 2 && tough(400) === 3);
}
{
  const quiet = (who, kind = 'red') => {
    const g = new Core(12, who);
    g.due = -9999;
    g.next = {};
    g.solids = []; // an open field
    g.spawnBoss(kind);
    Object.assign(g.bosses[0], { wait: 1, age: RISE, x: g.p.x + 100, y: g.p.y });
    return g;
  };
  const g = quiet();
  let axes = 0;
  for (let i = 0; i < 60 * 3 && !axes; i++) {
    g.step(1 / 60);
    axes = g.axes.length;
  }
  ok('the boss throws an axe', axes === 1);
  run(g, 1.2);
  ok('an axe takes two hearts', g.p.hp === HP - 2);
  for (const far of [50, 90, 140]) {
    const w = quiet();
    let thrown = 0;
    // he stands still here, so that only axes can take hearts
    Object.assign(w.bosses[0], { x: w.p.x + far, v: 0 });
    w.p.wait = 9999;
    for (let i = 0; i < 60 * 8; i++) {
      const b = w.bosses[0],
        a = Math.atan2(w.p.y - b.y, w.p.x - b.x) + Math.PI / 2;
      w.step(1 / 60, { mx: Math.cos(a), my: Math.sin(a) });
      thrown += w.events.filter((e) => e.t === 'throw').length;
      w.events.length = 0;
    }
    ok(`walking around the boss dodges every axe from ${far} away`, thrown >= 3 && w.p.hp === HP);
  }
  const v = quiet('sword', 'purple');
  for (let i = 0; i < 180 && !v.axes.length; i++) v.step(1 / 60);
  ok('the giant throws many axes', v.axes.length === BOSSES.purple.axes && v.axes.length > 3);
  v.p.hp = 1;
  v.hurt('axe', BOSS.hit);
  ok('hearts never go below zero', v.p.hp === 0 && v.state === 'lost');
  const s = quiet();
  s.p.safe = 9999;
  const sb = s.bosses[0];
  sb.x = s.p.x + 40;
  s.step(1 / 60);
  ok('one swing does not beat the boss', s.bosses.length && sb.hp === BOSSES.red.hp - BOSS.sword);
  sb.hp = 1;
  s.p.hp = 3;
  s.p.wait = 0;
  s.step(1 / 60);
  ok(
    'a beaten boss leaves gems and a heart',
    !s.bosses.length && s.beaten === 1 && s.gems.length === BOSSES.red.gems && s.food.length === 1,
  );
  s.p.x = s.food[0].x;
  s.p.y = s.food[0].y;
  run(s, 0.6);
  ok('the heart heals', s.food.length === 0 && s.p.hp >= 3 + BOSSES.red.heal);
  const a = quiet('bow');
  a.p.safe = 9999;
  a.bosses[0].wait = 99;
  for (let i = 0; i < 25; i++) a.step(1 / 60);
  ok('one arrow hits the boss once', a.bosses[0].hp === BOSSES.red.hp - BOSS.arrow);
  for (let i = 0; i < 700; i++) a.gem(50, 100);
  ok('many gems melt together and none is lost', a.gems.length <= 300 && a.gems.reduce((v, m) => v + m.n, 0) === 700);
}
{
  const g = new Core(6);
  g.due = -99;
  g.gobs = [goblin(g.p.x + 20, g.p.y)];
  g.step(1 / 60);
  ok('a beaten goblin drops a gem', g.gems.length === 1);
  run(g, 1.5);
  ok('a gem close by flies to the hero', g.gems.length === 0 && g.xp === 1);
  g.gems = [{ x: g.p.x + 200, y: g.p.y, t: 1, n: 1 }];
  run(g, 1);
  ok('a gem far away stays', g.gems.length === 1 && g.xp === 1);
  g.gain(need(1) - 1);
  ok('enough gems give a level', g.lv === 2 && g.xp === 0 && g.picks === 1);
  ok('three different choices', g.offer.length === 3 && new Set(g.offer).size === 3);
  const other = Object.keys(SKILLS).find((k) => !g.offer.includes(k)),
    k = g.offer[1];
  ok('only an offered skill can be picked', !g.pick(other) && g.pick(k) && g.skills[k] === 1 && !g.picks);
  ok('no pick without a level', !g.pick(k));
  g.gain(need(2) + need(3));
  ok('two levels at once give two picks', g.picks === 2 && g.pick(g.offer[0]) && g.offer.length === 3);
  const next = new Core(7);
  ok('the next round starts from level 1', next.lv === 1 && next.xp === 0 && next.p.hp === HP);
  ok(
    'and without skills',
    Object.values(next.skills).every((v) => v === 0),
  );
}
{
  ok('the first levels are not too easy', need(1) === 8 && need(2) === 13 && need(5) > need(4));
  ok('bosses drop only a few gems', BOSSES.red.gems === 5 && BOSSES.purple.gems === 12);
  const g = new Core(18);
  g.due = -9999;
  g.next = {};
  g.gems = [
    [60, 100],
    [FW - 60, FH - 60],
  ].map(([x, y]) => ({ x, y, t: 1, n: 1 }));
  g.magnets = [{ x: g.p.x + 25, y: g.p.y, t: 1 }];
  run(g, 0.4);
  ok('a magnet close by flies to the hero', !g.magnets.length && g.events.some((e) => e.t === 'magnet'));
  run(g, 4);
  ok('and every gem on the farm comes', !g.gems.length && g.xp === 2);
  g.magnets = [{ x: g.p.x + 200, y: g.p.y, t: 1 }];
  run(g, 1);
  ok('a magnet far away waits', g.magnets.length === 1);
  // a magnet brings gems and nothing else, also with the skill
  const o = new Core(33);
  o.due = -9999;
  o.next = {};
  o.solids = [];
  o.skills.magnet = SKILLS.magnet.max;
  o.p.hp = 3;
  const lies = (x) => ({ x: o.p.x + x, y: o.p.y, t: 1, n: 1 });
  o.gems = [lies(300), lies(-300)];
  o.food = [lies(60)];
  o.magnets = [lies(5), lies(-60)];
  run(o, 5);
  ok(
    'a magnet brings only gems, no hearts and no other magnets',
    o.xp === 2 && o.p.hp === 3 && o.food[0]?.x === o.p.x + 60 && o.magnets[0]?.x === o.p.x - 60,
  );
  const m = new Core(19);
  for (let i = 0; i < 20000; i++) m.strike(goblin(100, 100), 0);
  ok(
    `about one goblin in a hundred drops a magnet: ${m.magnets.length} of 20000`,
    MAGNET === 0.01 && Math.abs(m.magnets.length - 200) < 50,
  );
}
{
  const field = (who, x) => {
    const g = new Core(20, who);
    g.due = -9999;
    g.next = {};
    g.solids = [];
    g.gobs = [goblin(g.p.x + x, g.p.y), goblin(g.p.x - x - 5, g.p.y)];
    return g;
  };
  const s = field('sword', 25);
  s.step(1 / 60, { aim: Math.PI, fire: true });
  ok('the sword swings where the player aims', s.kills === 1 && s.gobs[0].x > s.p.x);
  const b = field('bow', 60);
  b.step(1 / 60, { aim: Math.PI / 2, fire: true });
  ok('the bow shoots where the player aims', b.arrows.length === 1 && Math.abs(b.arrows[0].a - Math.PI / 2) < 1e-9);
  const n = field('bow', 400);
  n.step(1 / 60);
  ok('no attack while nobody is close', n.arrows.length === 0);
  for (const who of HEROES) {
    const h = field(who, 20),
      used = () => h.events.some((e) => ['swing', 'shoot', 'cast', 'stab', 'spit'].includes(e.t));
    run(h, 0.3, () => ({ aim: 0 }));
    ok(who + ': with the mouse nothing happens without the button', !used());
    h.gobs = [];
    h.p.hp = HP;
    h.step(1 / 60, { aim: 0, fire: true });
    ok(who + ': the button attacks, also when nobody is close', used());
    h.events.length = 0;
    h.step(1 / 60, { aim: 0, fire: true });
    ok(who + ': clicking faster does not attack faster', !used());
  }
}
{
  const open = () => {
      const g = new Core(21);
      g.due = -9999;
      g.next = {};
      g.solids = [];
      g.p.wait = 9999;
      return g;
    },
    once = (i) => {
      let used = false;
      return () => {
        const now = { ...i, dodge: !used };
        used = true;
        return now;
      };
    };
  const g = open();
  run(g, DODGE.time, once({ mx: 0.6, my: 0.8 }));
  const far = Math.hypot(g.p.x - START.x, g.p.y - START.y);
  ok(`a dodge is five metres: ${far.toFixed(1)}`, Math.abs(far - 5 * 16) < 3 && g.p.x > START.x && g.p.y > START.y);
  const at = g.p.x;
  run(g, 0.5, () => ({ dodge: true }));
  ok('no second dodge right away', g.p.x === at);
  ok('the rest is long', DODGE.wait >= 5);
  run(g, DODGE.wait - 1);
  ok('still resting', !g.dodge(1, 0));
  run(g, 1);
  ok('after a rest it works again', g.dodge(1, 0));
  const c = open();
  c.gain(need(1));
  c.offer = ['dodge'];
  ok('the skill gives one more dodge at once', c.pick('dodge') && c.p.dodges === 2 && c.most === 2);
  const again = () => {
    let n = 0;
    for (let i = 0; i < 60; i++) {
      n += c.dodge(1, 0) ? 1 : 0;
      c.step(1 / 60);
    }
    return n;
  };
  ok('two dodges right after each other, not three', again() === 2);
  run(c, DODGE.wait - 0.9);
  ok('they come back one after another', c.p.dodges === 1);
  run(c, DODGE.wait);
  ok('and never more than the skill allows', c.p.dodges === 2 && (run(c, 9), c.p.dodges === 2));
  for (const who of HEROES) {
    const d = new Core(23, who);
    d.due = -9999;
    d.next = {};
    d.solids = [];
    d.p.wait = 9999;
    d.spawnBoss('red');
    Object.assign(d.bosses[0], { x: d.p.x + 45, y: d.p.y + 14, age: 2, v: 0, wait: 99 });
    d.gobs.push(
      Object.assign(goblin(d.p.x + 30, d.p.y - 8), { v: 0 }),
      Object.assign(goblin(d.p.x + 40, d.p.y - 60), { v: 0 }),
    );
    run(d, 0.3, once({ mx: 1 }));
    ok(
      who + (CUTS.includes(who) ? ' hits everybody on the way, a boss once' : ' does not hit while dodging'),
      CUTS.includes(who)
        ? d.kills === 1 && d.gobs.length === 2 && d.bosses[0].hp === BOSSES.red.hp - BOSS.sword
        : d.kills === 0 && d.bosses[0].hp === BOSSES.red.hp,
    );
  }
  const s = open();
  s.p.dir = 'left';
  run(s, 0.3, once({}));
  ok('standing still it goes where the hero looks', s.p.x < START.x - 70 && s.p.y === START.y);
  const h = open();
  h.gobs = [20, 35, 50].map((x) => Object.assign(goblin(h.p.x + x, h.p.y), { v: 0 }));
  h.axes = [{ x: h.p.x + 60, y: h.p.y, a: Math.PI, t: 0 }];
  run(h, DODGE.time + 0.05, once({ mx: 1 }));
  ok('a dodge goes through goblins and axes unhurt', h.p.hp === HP && h.p.x > START.x + 70);
  const w = new Core(22),
    shed = SOLIDS.find((q) => q.kind === 'shed');
  let through = false;
  for (const q of SOLIDS.filter((o) => o.stops)) {
    Object.assign(w.p, { x: q.x - (q.w ? q.w / 2 : q.r) - 8, y: q.y, dodges: 1, rest: 0, dash: 0, safe: 99 });
    w.dodge(1, 0);
    for (let i = 0; i < 12; i++) {
      w.move(1 / 60, 0, 0);
      through ||= inside(w.p);
    }
  }
  ok('but not into trees, bushes and sheds', shed && !through);
}
{
  const k = first();
  ok(
    'WASD, Space, F and P at first',
    Object.values(k)
      .map((q) => q.name)
      .join(' ') === 'W A S D Space F P',
  );
  ok('a new key', put(k, 'dodge', 'ShiftLeft', nameOf('ShiftLeft', 'Shift')) === '' && k.dodge.name === 'Left Shift');
  ok('a key that is taken swaps', put(k, 'up', 'KeyS', 'S') === ACTIONS.down[0] && k.down.code === 'KeyW');
  ok('the keyboard names its own letters', nameOf('Semicolon', 'ö') === 'Ö' && nameOf('Space', ' ') === 'Space');
  ok(
    'keys that are needed elsewhere',
    ['Escape', 'Enter', 'Digit1', 'ArrowUp', 'F5', 'ControlLeft'].every((c) => !allowed(c)),
  );
  ok('the choice is kept', JSON.stringify(read(JSON.parse(JSON.stringify(k)))) === JSON.stringify(k));
  ok(
    'a broken choice gives the first keys',
    [
      undefined,
      null,
      5,
      {},
      { ...first(), up: { code: 'KeyA', name: 'A' } },
      { ...first(), up: { code: 'Escape', name: 'x' } },
    ].every((v) => JSON.stringify(read(v)) === JSON.stringify(first())),
  );
  const old = first();
  delete old.power;
  put(old, 'dodge', 'ShiftLeft', 'Left Shift');
  ok(
    'keys chosen before the special attack are kept',
    read(old).dodge.name === 'Left Shift' && read(old).power.name === 'F',
  );
  put(old, 'dodge', 'KeyF', 'F');
  ok('and it takes a free key when F is used', read(old).dodge.name === 'F' && read(old).power.name === 'E');
  const list = [],
    round = (time, kills = 1) => ({ time, kills, lv: 1, beaten: 0, who: 'bow' });
  for (let i = 1; i <= 10; i++) addRound(list, round(i * 10));
  ok('the longest round is first', list[0].time === 100 && list.length === 10);
  ok('a better round gets its place', addRound(list, round(95)) === 2 && list.length === 10);
  ok('a short round is not listed', addRound(list, round(5)) === 0 && list.length === 10);
  ok('more goblins win a tie', addRound(list, round(100, 9)) === 1);
  ok(
    'old saves have no rounds',
    readRounds(undefined).length === 0 && readRounds([{ time: 'x' }, round(3)]).length === 1,
  );
}
{
  // the leaderboard for everybody, with a pretend internet: a check never sends anything
  const real = globalThis.fetch,
    calls = [];
  let answer = [];
  globalThis.fetch = async (url, o) => {
    calls.push({ url, body: JSON.parse(o.body) });
    return { ok: answer !== null, status: 403, json: async () => answer };
  };
  const round = { name: 'Goblin fan', who: 'bow', time: 91.5, kills: 120, lv: 5, beaten: 1, player: 'abcdefgh' };
  await send(round, '0.09');
  const w = calls[0].body.writes[0];
  ok('a score is only added, never changed', calls[0].url.includes(':commit') && w.currentDocument.exists === false);
  ok('it goes to the list of this version', w.update.name.includes('/boards/0.09/scores/'));
  ok(
    'and has exactly what the rules ask for',
    [...Object.keys(w.update.fields), w.updateTransforms[0].fieldPath].sort().join() ===
      'at,beaten,kills,lv,name,player,time,who',
  );
  const doc = (q) => ({
    document: {
      fields: {
        time: { doubleValue: q.time },
        ...Object.fromEntries(['kills', 'lv', 'beaten'].map((k) => [k, { integerValue: String(q[k]) }])),
        ...Object.fromEntries(['name', 'who', 'player'].map((k) => [k, { stringValue: q[k] }])),
      },
    },
  });
  answer = [
    doc(round),
    doc({ ...round, time: 80 }),
    doc({ ...round, time: 100, player: 'other123' }),
    { readTime: 'x' },
  ];
  const list = await top('0.10');
  ok('the next version asks for a list of its own', calls.at(-1).url.includes('/boards/0.10:runQuery'));
  ok('every player once, the longest round first', list.length === 2 && list[0].time === 100 && list[1].time === 91.5);
  answer = [{ readTime: 'x' }];
  ok('an empty leaderboard is fine', (await top('0.09')).length === 0);
  answer = null;
  ok(
    'a closed database is an error, not a list',
    await top('0.09').then(
      () => false,
      () => true,
    ),
  );
  globalThis.fetch = real;
  ok('at most 100 places', best(Array.from({ length: 150 }, (_, i) => ({ ...round, player: 'p' + i }))).length === 100);
  ok(
    'names are cleaned',
    clean('  <b>Big   Goblin</b>  ') === 'bBig Goblin/b' && clean('x'.repeat(40)).length === 16 && clean(null) === '',
  );
  ok(
    'impossible rounds',
    !possible({ ...round, kills: 99999 }) &&
      !possible({ ...round, lv: 60 }) &&
      !possible({ ...round, beaten: 9 }) &&
      !possible({ ...round, time: 5 }),
  );
}
{
  const full = new Core(9);
  for (const k in SKILLS) full.skills[k] = SKILLS[k].max;
  full.gain(need(1));
  ok('nothing left to learn does not stop the game', full.lv === 2 && full.picks === 0);
  const h = new Core(10);
  h.p.hp = 3;
  h.gain(need(1));
  h.offer = ['heart'];
  ok('a new heart is full', h.pick('heart') && h.hearts === HP + 1 && h.p.hp === 4);
}
{
  const g = new Core(11, 'bow');
  g.due = -99;
  g.gobs = [0, 1, 2].map((i) => goblin(g.p.x + 90 + i * 14, g.p.y));
  g.step(1 / 60);
  ok('the archer shoots from far away', g.arrows.length === 1 && g.kills === 0);
  run(g, 0.4);
  ok('one arrow goes through several goblins', g.kills === 3);
  g.gobs = [goblin(g.p.x + BOW.range + 60, g.p.y)];
  g.arrows = [];
  g.p.wait = 0;
  g.step(1 / 60);
  ok('no shot at goblins that are too far', g.arrows.length === 0);
  g.skills.wide = 2;
  g.shoot(0);
  ok('more arrows with the skill', g.arrows.length === 3);
  run(g, 2);
  ok('arrows do not fly forever', g.arrows.length === 0);
  ok('an unknown hero becomes the first one', new Core(1, 'cow').who === 'sword');
  ok('skills are explained for each weapon', skill('wide', 'bow').name !== skill('wide', 'sword').name);
  ok(
    'the limits are the same',
    Object.keys(SKILLS).every((k) => skill(k, 'bow').max === SKILLS[k].max),
  );
}
{
  const count = (k) => SOLIDS.filter((s) => s.kind === k).length;
  ok('the farm is twice as wide and twice as high', FW === 1600 && FH === 1152);
  ok(
    'trees, bushes and sheds: ' + [count('tree'), count('bush'), count('shed')],
    count('tree') === 30 && count('bush') === 38 && count('shed') === 5,
  );
  const g = new Core(13);
  g.due = -9999;
  g.next = {};
  // walks straight at every thing from the left and never gets inside
  ok(
    'nobody walks through things',
    SOLIDS.every((s) => {
      Object.assign(g.p, { x: s.x - (s.w ? s.w / 2 : s.r) - 12, y: s.y, safe: 99 });
      for (let i = 0; i < 40; i++) {
        g.step(1 / 60, { mx: 1 });
        if (inside(g.p)) return false;
      }
      return true;
    }),
  );
  // from everywhere on the farm a goblin finds the hero, also around the sheds
  const off = (q) => q.x < AREA.l || q.x > AREA.r || q.y < AREA.t || q.y > AREA.b;
  let lost = 0,
    tries = 0;
  for (const s of SOLIDS.filter((q) => q.stops))
    for (const [dx, dy] of [
      [0, 60],
      [0, -60],
      [80, 0],
      [-80, 0],
    ]) {
      const h = new Core(14);
      h.due = -9999;
      h.next = {};
      h.p.wait = 9999;
      Object.assign(h.p, { x: s.x + dx, y: s.y + dy });
      const q = goblin(s.x - dx * 0.7, s.y - dy * 0.7);
      if (inside(h.p) || inside(q) || off(h.p) || off(q)) continue;
      h.gobs = [q];
      tries++;
      run(h, 9);
      if (h.p.hp === HP) lost++;
    }
  ok(`goblins find a way around things (${tries - lost} of ${tries})`, tries > 200 && !lost);
}
{
  const shed = SOLIDS.find((s) => s.kind === 'shed'),
    tree = SOLIDS.find((s) => s.kind === 'tree'),
    alone = (who) => {
      const g = new Core(15, who);
      g.due = -9999;
      g.next = {};
      return g;
    };
  for (const s of [shed, tree, SOLIDS.find((q) => q.kind === 'bush')]) {
    const g = alone('bow'),
      x = (s.w ? s.w / 2 : s.r) + 20;
    Object.assign(g.p, { x: s.x - x, y: s.y });
    g.gobs = [Object.assign(goblin(s.x + x, s.y), { v: 0 })];
    g.step(1 / 60);
    ok('no shot at a goblin behind a ' + s.kind, g.arrows.length === 0);
    g.shoot(0);
    run(g, 1);
    ok('an arrow stops at a ' + s.kind, g.arrows.length === 0 && g.kills === 0 && g.events.some((e) => e.t === 'thud'));
    g.axes = [{ x: s.x + x, y: s.y, a: Math.PI, t: 0 }];
    run(g, 1);
    ok('an axe stops at a ' + s.kind, g.axes.length === 0 && g.p.hp === HP);
  }
  ok('a line next to a shed is free', !crosses(shed, shed.x - 99, shed.y - 40, shed.x + 99, shed.y - 40));
  const far = alone();
  far.p.wait = 9999;
  far.gobs = [Object.assign(goblin(START.x - 600, START.y), { v: 40 })];
  run(far, 1);
  ok(
    'goblins that are left behind walk after the hero, and never jump',
    Math.abs(far.gobs[0].x - (START.x - 560)) < 3 && Math.abs(far.gobs[0].y - START.y) < 3,
  );
}
// Where goblins come up
for (const map of ['farm', 'forest']) {
  let seen = 0,
    late = 0,
    all = 0;
  for (let i = 0; i < 120; i++) {
    const g = new Core(i + 1, 'sword', map),
      n = 1 + (i % 4);
    for (let k = 1; k < n; k++) g.join('bow');
    for (const h of g.heroes) {
      Object.assign(
        h.p,
        g.free(8, () => true),
      );
    }
    for (const size of [0, 0, 0, 22]) {
      const q = g.place(size);
      all++;
      if (g.unseen(q.x, q.y) < EDGE + size * 2) seen++;
      // right outside of a screen, not at the other end of the map
      if (g.unseen(q.x, q.y) > EDGE + size * 2 + 32) late++;
    }
  }
  ok(`${map}: goblins come up outside of everybody's screen (${seen} of ${all} seen)`, seen === 0);
  ok(`${map}: and right behind the edge of it (${late} of ${all} further away)`, late < all * 0.05);
}
{
  const field = (who, spots) => {
    const g = new Core(40, who);
    g.due = -9999;
    g.next = {};
    g.solids = [];
    g.p.wait = 9999; // only the special attack
    g.p.safe = 9999;
    g.gobs = spots.map(([x, y]) => Object.assign(goblin(g.p.x + x, g.p.y + y), { v: 0 }));
    return g;
  };
  ok(
    'every special attack has a name',
    HEROES.every((k) => POWERS[k].name && POWERS[k].about && POWER[k]),
  );
  const s = field('sword', [
    [120, 0],
    [-100, 40],
    [300, 0],
  ]);
  ok('the Farmer can always plant', s.special() && !s.special() && s.power === POWER.wait);
  run(s, POWER.sword.grow - 0.1);
  ok('a plant has to grow first', s.kills === 0 && !s.arrows.length);
  run(s, 2.5, () => ({ my: 1 }));
  ok('then it shoots at goblins close to it', s.kills === 2 && s.gobs.length === 1);
  run(s, POWER.sword.life - 2);
  ok('and it is gone after ten seconds', !s.zones.length);
  run(s, POWER.wait - s.t - 0.2);
  ok('the special attack needs its time', s.power > 0 && !s.special());
  run(s, 0.4);
  ok('and is ready again', !s.power && s.events.some((e) => e.t === 'again'));

  const b = field('bow', [
    [100, 0],
    [110, 10],
    [120, -10],
    [-60, 0],
  ]);
  ok('the rain falls on the biggest crowd', b.special() && b.zones[0].x > b.p.x + 90);
  run(b, 1);
  ok('and hits only there', b.kills === 3 && b.gobs.length === 1);
  const far = field('bow', [[400, 0]]);
  ok('no rain is wasted when nobody is close', !far.special() && !far.power);
  ok(
    'with the mouse it falls where the player points',
    far.special(0, 50) && Math.round(far.zones[0].x - far.p.x) === 50,
  );

  const l = field('staff', [
    [30, 0],
    [-40, 10],
    [90, 0],
  ]);
  l.gobs.push(Object.assign(goblin(l.p.x, l.p.y + 30), { v: 0, hp: 5 }));
  l.special();
  run(l, 0.2);
  ok('the whirl hits everybody around the Leprechaun', l.kills === 2 && l.gobs.length === 2);
  ok(
    'and pushes away who is still there',
    l.gobs.some((q) => q.hp < 5 && q.y > l.p.y + 45),
  );
  run(l, 0.6, () => ({ mx: 1 }));
  ok('it walks with the hero', l.kills === 3 && l.zones[0].x === l.p.x);
  run(l, POWER.staff.life);
  ok('and ends', !l.zones.length);

  const v = field('plant', [
    [60, 0],
    [60, 10],
    [-60, 0],
  ]);
  v.spit(0, 60);
  run(v, 1);
  ok('poison hits everybody in the puddle', v.kills === 2 && v.puddles.length === 1);
  v.gobs.push(Object.assign(goblin(v.p.x + 60, v.p.y), { v: 0 }));
  run(v, 0.5);
  ok('and who walks in later', v.kills === 3);
  run(v, POISON.life);
  ok('then it is gone', !v.puddles.length && v.gobs.length === 1);
  v.skills.reach = SKILLS.reach.max;
  v.spit(0, 0);
  run(v, 0.5);
  ok('a puddle never covers the own feet', v.puddles[0].x - v.puddles[0].r > v.p.x + 5);
  const k = field('plant', [[60, 0]]);
  ok('the sprout comes when it is called', k.special() && !!k.sprout && !k.power);
  ok('there is only one', !k.special() && k.events.some((e) => e.t === 'alive'));
  run(k, 1.5);
  ok('it goes and bites', k.kills === 1);
  run(k, 2);
  ok('and comes back to the hero', Math.hypot(k.sprout.x - k.p.x, k.sprout.y - k.p.y) < 30);
  k.gobs.push(Object.assign(goblin(k.sprout.x + 8, k.sprout.y), { v: 0, hp: 999 }));
  run(k, 2);
  ok('goblins hurt it', k.sprout.hp < k.sprout.full && k.sprout.hp > 0);
  run(k, 12);
  ok('until it dies, then it needs time', !k.sprout && k.power > 0 && !k.special());
  k.gobs = [];
  run(k, POWER.wait);
  ok('and can be called again', k.special() && k.sprout.hp === POWER.plant.hp);
  const lure = field('plant', []);
  lure.special();
  Object.assign(lure.sprout, { x: lure.p.x + 60, y: lure.p.y });
  lure.gobs = [Object.assign(goblin(lure.p.x + 90, lure.p.y), { hp: 99 })];
  run(lure, 1);
  ok('goblins close to the sprout go for it', lure.gobs[0].x > lure.p.x + 30);

  const d = field('daggers', [
    [90, 0],
    [120, 3],
    [90, 40],
    [-60, 0],
  ]);
  ok('the Rogue throws at the closest goblin', d.special() && Math.abs(Math.abs(d.throws.a) - Math.PI) < 0.01);
  run(d, 1);
  ok('daggers fly that way only', d.kills === 1 && !d.throws && !d.arrows.length);
  d.power = 0;
  d.special(0, 100);
  run(d, 1);
  ok('a fan hits many goblins', d.kills === 4);
}
{
  ok('only the Farmer is there at the start', HEROES.filter((k) => isOpen(k, [])).join() === 'sword');
  ok(
    'every other hero has one achievement',
    HEROES.slice(1).every((k) => Object.values(GOALS).filter((q) => q.hero === k).length === 1),
  );
  ok(
    'all achievements open all heroes',
    HEROES.every((k) => isOpen(k, Object.keys(GOALS))),
  );
  ok(
    'strange saves are no problem',
    [null, 7, {}, ['x', 5]].every((v) => !readDone(v, SINCE).length),
  );
  ok('saves from before 0.10 start with the Farmer', !readDone(['time', 'pot'], undefined).length);
  ok('what is done stays done', readDone(['pot', 'hold', 'pot'], SINCE).length === 2);
  ok(
    'the secret hero needs the secret achievement',
    GOALS.grass.secret && isOpen('plant', ['grass']) && !isOpen('plant', ['time', 'hold', 'pot']),
  );
  // nobody around, only the events
  const quiet = (seed, t) => {
      const g = new Core(seed);
      g.due = -1e9;
      g.next = {};
      g.waves = 99;
      g.p.wait = 1e9;
      g.t = t;
      return g;
    },
    has = (g, k) => g.events.some((e) => e.t === 'goal' && e.k === k),
    clear = (q, m) =>
      SOLIDS.every((s) =>
        s.w
          ? Math.abs(q.x - s.x) > s.w / 2 + m || Math.abs(q.y - s.y) > s.h / 2 + m
          : Math.hypot(q.x - s.x, q.y - s.y) > s.r + m,
      );
  const all = Array.from({ length: 200 }, (_, i) => new Core(i));
  ok(
    'the circle comes between one and two minutes',
    all.every((g) => g.holdAt >= 60 && g.holdAt <= 120),
  );
  ok(
    'the rainbow comes between two and three minutes',
    all.every((g) => g.rainbowAt >= 120 && g.rainbowAt <= 180),
  );
  let spots = true;
  for (let i = 0; i < 60; i++) {
    const g = quiet(i, 200);
    g.p.x = AREA.l + (i % 10) * 170;
    g.p.y = AREA.t + Math.floor(i / 10) * 200;
    g.keepIn(g.p, 6);
    g.step(1 / 60);
    const h = Math.hypot(g.hold.x - g.p.x, g.hold.y - g.p.y),
      b = Math.hypot(g.rainbow.x - g.p.x, g.rainbow.y - g.p.y);
    if (h < 105 || h > 235 || b < 290 || b > 690 || !clear(g.hold, 15) || !clear(g.rainbow, 13)) spots = false;
  }
  ok('both land on free ground, not too close and not too far', spots);
  const g = quiet(3, 125);
  g.rainbowAt = Infinity;
  g.step(1 / 60);
  const into = () => Object.assign(g.p, { x: g.hold.x, y: g.hold.y });
  into();
  run(g, 6);
  ok('the circle counts the seconds', g.hold.got > 5.9 && g.hold.got < 6.1);
  g.p.x += HOLD.r + 20;
  run(g, 2);
  ok('outside the count stops', g.hold.got < 6.1 && !g.hold.inside);
  into();
  g.p.hp = 5;
  g.hurt('hug');
  ok('a hit starts it again', g.hold.got === 0);
  run(g, 9.5);
  ok('almost is not enough', !!g.hold && !has(g, 'hold'));
  run(g, 1.2);
  ok('it gives one free level', g.lv === 2 && g.xp === 0 && Object.values(g.skills).reduce((a, b) => a + b) === 1);
  ok('ten seconds without a hit are', !g.hold && has(g, 'hold') && g.p.hp === 5);
  ok('and another circle comes later', g.holdAt > g.t + HOLD.wait - 2);
  const miss = quiet(4, 125);
  miss.rainbowAt = Infinity;
  run(miss, HOLD.life + 0.5);
  ok('nobody came: the circle goes away', !miss.hold && !has(miss, 'hold'));
  const r = quiet(5, 175);
  r.holdAt = Infinity;
  r.rainbowAt = 0;
  run(r, 4.8);
  ok('three minutes are not over yet', !has(r, 'time') && !!r.rainbow);
  run(r, 0.4);
  ok('now they are', r.events.filter((e) => e.t === 'goal' && e.k === 'time').length === 1);
  Object.assign(r.p, { x: r.rainbow.x + 10, y: r.rainbow.y });
  r.step(1 / 60);
  ok('touching the pot is enough', !r.rainbow && has(r, 'pot'));
  run(r, 100);
  ok('there is one rainbow in a round', !r.rainbow && r.events.filter((e) => e.t === 'rainbow').length === 1);
  ok(
    'the strange grass is at the border, on free ground',
    all.every((g) => {
      const { x, y } = g.grass;
      return (
        Math.min(x - AREA.l, AREA.r - x, y - AREA.t, AREA.b - y) < 27 &&
        x > AREA.l &&
        x < AREA.r &&
        y > AREA.t &&
        y < AREA.b &&
        clear(g.grass, 5)
      );
    }),
  );
  ok(
    'and on all four sides',
    new Set(all.map(({ grass: { x, y } }) => [x - AREA.l, AREA.r - x, y - AREA.t, AREA.b - y].findIndex((d) => d < 27)))
      .size === 4,
  );
  const s = quiet(8, 10);
  Object.assign(s.p, { x: s.grass.x, y: s.grass.y });
  run(s, GRASS.stay - 0.2);
  ok('it needs three seconds', !!s.grass);
  s.step(1 / 60, { mx: 0.05 });
  s.step(1 / 60);
  ok('walking starts it again', s.grass.still < 0.1);
  run(s, GRASS.stay + 0.1);
  ok('standing still picks it up', !s.grass && has(s, 'grass'));
  const gone = quiet(6, 185);
  gone.holdAt = Infinity;
  run(gone, RAINBOW.life + 1);
  ok('the pot goes away with the rainbow', !gone.rainbow && !has(gone, 'pot'));
}
{
  const g = new Core(16);
  g.p.wait = 9999;
  g.p.safe = 9999;
  const when = [];
  run(g, 120, () => {
    if (g.gobs.filter((q) => q.type === 'quick').length > when.length) when.push(g.t);
    return {};
  });
  ok(
    `yellow goblins are rare: ${when.length} in two minutes`,
    when.length >= 4 && when.length <= 9 && when[0] >= TYPES.quick.first,
  );
  const a = new Core(17),
    b = new Core(17);
  a.spawn();
  b.spawn('quick');
  ok('and twice as fast', Math.abs(b.gobs[0].v - 2 * a.gobs[0].v) < 1e-9);
}
{
  const field = (who, spots) => {
    const g = new Core(30, who);
    g.due = -9999;
    g.next = {};
    g.solids = [];
    g.gobs = spots.map(([x, y]) => Object.assign(goblin(g.p.x + x, g.p.y + y), { v: 0 }));
    return g;
  };
  const s = field('staff', [
    [80, 0],
    [105, 15],
    [80, -25],
    [80, 85],
  ]);
  s.step(1 / 60);
  ok('the staff sends one ball of leaves', s.leaves.length === 1 && s.kills === 0);
  run(s, 0.4);
  ok('and the ball is slow', s.leaves.length === 1 && s.kills === 0 && STAFF.speed < BOW.speed / 2);
  run(s, 0.6);
  ok('it bursts and hits everybody around, but nobody further away', s.kills === 3 && s.gobs.length === 1);
  const over = field('staff', [
    [30, 0],
    [110, 0],
  ]);
  over.step(1 / 60, { aim: 0, far: 110, fire: true });
  run(over, 0.6);
  ok('the leaves fly over goblins and do not hurt them', over.kills === 0 && over.leaves.length === 1);
  run(over, 0.5);
  ok('they land where the mouse points', over.kills === 1 && over.gobs[0].x === over.p.x + 30);
  for (const level of [0, SKILLS.reach.max]) {
    const feet = field('staff', [
      [8, 0],
      [-8, 0],
      [0, 9],
      [80, 0],
    ]);
    feet.skills.reach = level;
    feet.p.safe = 99;
    feet.step(1 / 60, { aim: 0, far: 5, fire: true });
    run(feet, 1.4, () => ({ aim: 0, far: 5 }));
    ok(
      'the leaves never guard the feet of the hero, burst level ' + level,
      feet.kills === 1 && feet.gobs.length === 3 && !feet.leaves.length && feet.least < feet.reach,
    );
  }
  ok('the staff is the slowest weapon', STAFF.wait > BOW.wait && s.leaves.length === 0);
  const one = new Core(32, 'staff');
  let more = false;
  for (let i = 0; i < 60; i++) {
    one.gain(need(one.lv));
    more ||= one.offer.includes('wide');
    one.pick(one.offer[0]);
  }
  ok(
    'the Leprechaun never gets more balls',
    !more && !one.skills.wide && one.skills.fast === SKILLS.fast.max && !one.picks,
  );
  const d = field('daggers', [
    [20, 0],
    [45, 6],
    [30, 30],
    [-25, 0],
    [90, 0],
  ]);
  d.step(1 / 60);
  ok('a stab goes straight ahead through everybody in the line', d.kills === 2 && d.gobs.length === 3);
  ok('the daggers are the fastest weapon', DAGGERS.wait < 0.4 && d.p.wait <= DAGGERS.wait);
  d.gobs = [];
  d.spawnBoss('red');
  Object.assign(d.bosses[0], { x: d.p.x + 40, y: d.p.y, age: 2, v: 0, wait: 99 });
  run(d, 1);
  ok('daggers hurt a boss with many small stabs', d.bosses[0].hp <= BOSSES.red.hp - 3 * BOSS.stab);
  for (const who of HEROES)
    ok(
      who + ': every skill is explained',
      Object.keys(SKILLS).every((k) => skill(k, who).name && skill(k, who).about),
    );

  const pot = field('sword', []);
  pot.spawn('pot');
  Object.assign(pot.gobs[0], { x: pot.p.x + 20, y: pot.p.y, age: 2, v: 0 });
  pot.p.safe = 99;
  pot.step(1 / 60);
  ok('a pot goblin needs more than one hit', pot.kills === 0 && pot.gobs[0].hp === TYPES.pot.hp);
  run(pot, 2);
  ok('and leaves more gems', pot.kills === 1 && pot.gems.length + pot.xp === TYPES.pot.gems);
  const far = field('sword', []);
  far.spawn('tomato');
  Object.assign(far.gobs[0], { x: far.p.x + 160, y: far.p.y, age: 2 });
  far.p.wait = 9999;
  let thrown = 0;
  for (let i = 0; i < 60 * 4 && !thrown; i++) {
    far.step(1 / 60);
    thrown = far.axes.length;
  }
  ok('a tomato goblin stays away and throws', thrown === 1 && far.axes[0].tomato && far.gobs[0].x - far.p.x > 100);
  run(far, 1.6);
  ok('a tomato takes one heart', far.p.hp === HP - TOMATO.hit);
  // walks around the goblin
  run(far, 8, () => {
    const a = Math.atan2(far.p.y - far.gobs[0].y, far.p.x - far.gobs[0].x) + Math.PI / 2;
    return { mx: Math.cos(a), my: Math.sin(a) };
  });
  ok('walking on dodges the tomatoes', far.p.hp === HP - 1);
  const count = new Core(31);
  count.p.wait = 9999;
  count.p.safe = 9999;
  run(count, 39);
  ok('no pots and tomatoes at the start', !count.gobs.some((q) => q.type === 'pot' || q.type === 'tomato'));
  run(count, 80);
  ok(
    'later both come',
    ['pot', 'tomato'].every((k) => count.gobs.some((q) => q.type === k)),
  );
}
// Two players
{
  const pair = (seed = 1) => {
      const g = new Core(seed, 'sword');
      g.join('bow');
      return g;
    },
    still = [{}, {}];
  const g = pair();
  ok('two heroes start next to each other', g.heroes.length === 2 && g.heroes[1].p.x > g.heroes[0].p.x);
  ok('the first hero is at home', g.me === g.heroes[0] && g.who === 'sword');
  g.step(1 / 60, [
    { mx: -1, my: 0 },
    { mx: 1, my: 0 },
  ]);
  ok('they walk on their own', g.heroes[0].p.x < START.x && g.heroes[1].p.x > START.x + 26);
  g.gain(need(1));
  ok('a level is for both', g.lv === 2 && g.heroes.every((h) => h.picks === 1 && h.offer.length === 3));
  g.pick(g.offer[0]);
  ok('everybody picks alone', !g.heroes[0].picks && g.heroes[1].picks === 1);
  // falling and help
  const f = pair(2);
  f.gobs.length = 0;
  f.me = f.heroes[1];
  f.hurt('axe', 99);
  f.me = f.heroes[0];
  ok('one fallen hero is not the end', f.state === 'play' && f.up.length === 1);
  f.heroes[0].p.safe = 999;
  f.heroes[0].p.x = f.heroes[1].p.x + 200;
  for (let i = 0; i < 60 * (PAIR.help + 1); i++) f.step(1 / 60, still);
  ok('no help from far away', f.heroes[1].p.hp === 0);
  f.heroes[0].p.x = f.heroes[1].p.x + 10;
  for (let i = 0; i < 60 * (PAIR.help + 0.2); i++) f.step(1 / 60, still);
  ok('a friend who stands close helps', f.heroes[1].p.hp === PAIR.back || f.heroes[1].p.safe > 0);
  for (const h of f.heroes) {
    f.me = h;
    h.p.safe = 0;
    f.hurt('hug', 99);
  }
  ok('both down is the end', f.state === 'lost');
  // host and guest, with every message as text
  const a = pair(3),
    b = guest(['sword', 'bow']),
    done = { dodged: 0, used: 0 };
  let same = true;
  for (let i = 0; i < 60 * 40 && a.state === 'play'; i++) {
    const me = bot(b);
    glide(b, 1 / 60, me);
    const m = { ...JSON.parse(JSON.stringify(hand(b, me))), fresh: true };
    a.step(1 / 60, [bot(a), theirs(a, 1, m, done)]);
    a.events.length = b.events.length = 0;
    for (a.me of a.heroes) while (a.picks) a.pick(a.offer[0]);
    a.me = a.heroes[0];
    if (i % 4) continue;
    look(b, JSON.parse(JSON.stringify(shot(a))));
    same &&= b.gobs.length === a.gobs.length && b.gems.length === a.gems.length && b.kills === a.kills;
    same &&= b.lv === a.lv && b.heroes.every((h, k) => h.p.hp === a.heroes[k].p.hp);
  }
  ok('the guest sees what the host sees', same && b.kills > 0);
  ok('the guest hero is in the same place', Math.hypot(b.p.x - a.heroes[1].p.x, b.p.y - a.heroes[1].p.y) < 45);
  const spot = a.heroes[1].p.x;
  theirs(a, 1, { x: NaN, y: Infinity, mx: 'no', my: 1e9, dodged: 'x', fresh: true }, done);
  ok('odd messages do nothing bad', a.heroes[1].p.x === spot);
  look(b, {
    ...JSON.parse(JSON.stringify(shot(a))),
    heroes: a.heroes.map(() => ({ p: [], skills: {}, offer: ['<b>'] })),
  });
  ok('cards with odd names are not shown', !b.offer.length);
  const codes = Array.from({ length: 50 }, newCode);
  ok('codes are good', codes.every(goodCode) && new Set(codes).size === 50);
  ok('codes can be written in small letters', readCode(' ab-c 234 ') === 'ABC234' && !goodCode('ABC10'));
}
// The big map, bushes that are not bushes, and the troll
{
  const big = MAPS.forest,
    empty = (seed = 1) => {
      const g = new Core(seed, 'sword', 'forest');
      g.gobs.length = 0;
      g.rooted = 1e9;
      g.due = -1e9;
      g.solids = [];
      return g;
    },
    wait = (g, s, input = {}) => {
      for (let i = 0; i < s * 60; i++) g.step(1 / 60, input);
    },
    bush = (g, x) => {
      g.root(0);
      const b = g.gobs.at(-1);
      return Object.assign(b, { x: g.p.x + x, y: g.p.y });
    },
    heard = (g, k) => g.events.filter((e) => e.t === k).length;
  ok('the big map is much bigger', big.w * big.h > MAPS.farm.w * MAPS.farm.h * 2);
  const count = (kind, east) => big.solids.filter((s) => s.kind === kind && s.x > big.edge(s.y) === east).length;
  ok(
    'fields in the west, a forest in the east',
    big.fields.length > 9 && count('tree', true) > count('tree', false) * 6,
  );
  ok(
    'nothing stands where the heroes start',
    big.solids.every((s) => Math.hypot(s.x - big.start.x, s.y - big.start.y) > 60),
  );
  // from the start everybody can walk everywhere, bosses too
  {
    const size = 16,
      w = Math.floor(big.w / size),
      blocked = (i, j) => {
        const x = i * size + 8,
          y = j * size + 8;
        if (x < big.area.l || x > big.area.r || y < big.area.t || y > big.area.b) return true;
        return big.solids.some((s) => gap(s, x, y) < (s.w || s.kind === 'pond' ? 5 : 9));
      },
      seen = new Set(),
      todo = [[Math.floor(big.start.x / size), Math.floor(big.start.y / size)]];
    let free = 0;
    for (let j = 0; j < big.h / size; j++) for (let i = 0; i < w; i++) free += !blocked(i, j);
    while (todo.length) {
      const [i, j] = todo.pop();
      if (seen.has(i + j * w) || blocked(i, j)) continue;
      seen.add(i + j * w);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    ok('you can walk to every place in the forest', seen.size > free * 0.99);
    const there = (x, y) => seen.has(Math.floor(x / size) + Math.floor(y / size) * w);
    ok('also into the farm house', there(big.house.x, big.house.y));
    ok('and over every bridge', big.river.bridges.length === 3 && big.river.bridges.every((b) => there(b.x, b.y)));
  }
  // the house and the river
  {
    const quiet = () => {
        const g = new Core(1, 'sword', 'forest');
        g.gobs.length = 0;
        g.rooted = 1e9;
        g.due = -1e9;
        g.p.safe = 1e9;
        for (const k in g.next) g.next[k] = 1e9;
        return g;
      },
      { house, river } = big,
      door = house.y + house.h / 2;
    // how many seconds a goblin needs from one place to the hero in another place
    const comes = (hero, from, boss) => {
      const g = quiet(),
        q = { ...from, age: 2, v: 45, r: 0, hp: 1e6, type: '', walk: 0, dir: 'down', kx: 0, ky: 0, wait: 1e9 };
      if (boss) Object.assign(q, { boss, r: BOSSES[boss].r, full: 1e6, growl: 1e9 });
      Object.assign(g.p, hero);
      g.gobs.push(q);
      for (let i = 0; i < 60 * 25; i++) {
        const { age } = q;
        g.step(1 / 60, { aim: 0, fire: false });
        if (q.age < age) return 0; // it came out of the ground somewhere else
        if (Math.hypot(q.x - g.p.x, q.y - g.p.y) < (boss ? 46 : 14)) return i / 60;
      }
      return 0;
    };
    const room = { x: house.x - 50, y: house.y + 25 },
      north = { x: house.x, y: house.y - house.h / 2 - 70 };
    ok('goblins find the door', comes(room, north) > 5 && comes(north, room) > 5);
    ok(
      'every boss fits through the door',
      Object.keys(BOSSES).every((k) => comes(room, { x: house.x + 90, y: door + 60 }, k) > 0),
    );
    ok(
      'goblins and trolls find the bridges',
      river.bridges.every((b) =>
        ['', 'troll'].every((k) => comes({ x: b.x - 85, y: b.y + 110 }, { x: b.x + 90, y: b.y + 110 }, k) > 3),
      ),
    );
    const walk = (x, y, mx, my, s) => {
      const g = quiet();
      Object.assign(g.p, { x, y });
      for (let i = 0; i < s * 60; i++) g.step(1 / 60, { mx, my, aim: 0, fire: false, dodge: i === 20 });
      return g;
    };
    const y = 45 * TILE;
    ok(
      'nobody can cross the river without a bridge',
      walk(river.mid(y) - 60, y, 1, 0, 3).p.x < river.mid(y) - river.half,
    );
    const b = river.bridges[0];
    ok('over the bridge it works', walk(b.x - 60, b.y, 1, 0, 2).p.x > b.x + river.half);
    const along = walk(river.mid(y) - 40, y, 0.7, -0.7, 1.5).p;
    ok('walking along the water is not sticky', along.y < y - 70);
    ok(
      'the hero walks into the house',
      quiet().inside(house.x, house.y) && walk(house.x, door + 30, 0, -1, 1).p.y < door - 20,
    );
    ok('but not through a wall', walk(house.x + 60, door + 30, 0, -1, 2).p.y > door);
    const g = quiet();
    let out = true;
    Object.assign(g.p, { x: house.x, y: door + 60 });
    for (let i = 0; i < 400; i++) {
      const q = g.place();
      out &&= !g.inside(q.x, q.y) && !big.solids.some((s) => gap(s, q.x, q.y) < 5);
    }
    ok('nobody comes out of the floor of the house or out of the water', out);
  }
  ok('an unknown map is the farm', new Core(1, 'sword', 'constructor').land === 'farm');
  const start = new Core(4, 'sword', 'forest');
  ok('false bushes sleep all over the map', start.gobs.filter((q) => q.asleep).length === big.bushes);
  ok(
    'none of them right next to the hero',
    start.gobs.every((q) => Math.hypot(q.x - start.p.x, q.y - start.p.y) > 120),
  );
  // asleep: nothing hurts it, and it hurts nobody
  let g = empty(),
    b = bush(g, BUSH.wake + 8);
  const hp = b.hp;
  wait(g, 5, { aim: 0, far: 48, fire: true });
  ok('nothing hurts a bush that sleeps', b.asleep && b.hp === hp && g.gobs.includes(b));
  ok('it does nothing from far away', g.p.hp === HP);
  // awake
  g.p.x += 14;
  g.step(1 / 60, {});
  ok('it wakes up when a hero comes close', !b.asleep && heard(g, 'rustle') === 1);
  ok('it shakes first', b.age < RISE && g.p.hp === HP);
  g = empty(2);
  b = bush(g, 30);
  b.hp = 1e9;
  let first = 0;
  for (let i = 0; i < 180 && !first; i++) {
    g.step(1 / 60, { aim: Math.PI, fire: false });
    if (g.p.hp < HP) first = i / 60;
  }
  ok('then it stabs, but not at once', first > 0.7 && first < 2 && g.p.hp === HP - BUSH.hit);
  g = empty(3);
  b = bush(g, 30);
  wait(g, 6);
  ok('awake it can be beaten', g.kills === 1 && !g.gobs.includes(b));
  g = empty(4);
  b = bush(g, 30);
  b.hp = 1e9;
  wait(g, 0.6);
  g.p.x -= BUSH.sleep + 60;
  wait(g, 0.1);
  ok('it goes back to sleep when the hero is far away', b.asleep && b.age === 0);
  g = empty(5);
  g.rooted = 0;
  wait(g, 0.1);
  ok('new ones grow far away', g.gobs.length === 1 && Math.hypot(g.gobs[0].x - g.p.x, g.gobs[0].y - g.p.y) > 300);
  // the troll
  const troll = (seed, x, more) => {
    const g = empty(seed),
      t = { x: g.p.x + x, y: g.p.y, age: 2, v: 40, r: BOSSES.troll.r, boss: 'troll', hp: 1e6, full: 1e6 };
    g.gobs.push(Object.assign(t, { walk: 0, dir: 'left', kx: 0, ky: 0, wait: 0.1, growl: 99 }, more));
    return [g, t];
  };
  g = new Core(6, 'sword', 'forest');
  g.spawnWave();
  ok('the first boss in the forest is a troll', g.bosses.length === 1 && g.bosses[0].boss === 'troll');
  ok(
    'no trolls on the farm',
    [1, 2, 3, 4, 5, 6, 7].every((n) => !wave(n).troll),
  );
  g = troll(7, 50)[0];
  wait(g, 0.12);
  ok('he lifts his fists first', g.bosses[0].act === 'smash' && g.p.hp === HP);
  wait(g, TROLL.aim + 0.05);
  ok('then he smashes', heard(g, 'smash') === 1 && g.p.hp === HP - TROLL.hit);
  g = troll(7, 50)[0];
  wait(g, 0.12);
  g.p.x -= 80;
  wait(g, TROLL.aim + 0.05);
  ok('walking away helps against the fists', heard(g, 'smash') === 1 && g.p.hp === HP);
  const roar = (seed, dodge) => {
    const [g] = troll(seed, 120, { growl: 0, v: 0, wait: 99 });
    let near = false;
    for (let i = 0; i < 60 * 3.5; i++) {
      const w = g.rings[0],
        d = w && 120 - w.r;
      g.step(1 / 60, { mx: 0, my: 0, dodge: dodge && !near && w && d < 10 });
      near ||= !!w && d < 10;
    }
    return g;
  };
  g = roar(8, false);
  ok('the growl hits once', heard(g, 'growl') === 1 && g.p.hp === HP - TROLL.roar);
  g = roar(8, true);
  ok('a dodge goes through the growl', heard(g, 'growl') === 1 && g.p.hp === HP);
  ok('the wave ends', !g.rings.length);
}
// Four players
{
  const whos = ['sword', 'bow', 'staff', 'daggers'],
    all = (seed, land) => {
      const g = new Core(seed, whos[0], land);
      for (const who of whos.slice(1)) g.join(who);
      return g;
    },
    g = all(1);
  ok('four heroes start together', g.heroes.length === 4 && new Set(g.heroes.map((h) => h.p.x)).size === 4);
  ok('more players, more goblins', PAIR.more.length === PAIR.most + 1 && g.crowded === PAIR.more[4]);
  g.leave(2);
  ok('the others play on when a friend leaves', g.state === 'play' && g.up.length === 3 && g.crowded === PAIR.more[3]);
  g.heroes[0].p.x = g.heroes[2].p.x;
  g.heroes[0].p.safe = 999;
  for (let i = 0; i < 60 * (PAIR.help + 1); i++) g.step(1 / 60, [{}, {}, {}, {}]);
  ok('nobody can help a friend who left', g.heroes[2].p.hp === 0);
  g.gain(need(1));
  ok('no level for the one who left', !g.heroes[2].picks && g.heroes[3].picks > 0);
  for (const n of [0, 1, 3]) g.leave(n);
  ok('the round ends when everybody left', g.state === 'lost');
  // a host and the last of three guests, in the forest
  const a = all(5, 'forest'),
    b = guest(whos, 3, 'forest'),
    done = { dodged: 0, used: 0 };
  a.gobs.push(Object.assign({}, a.gobs[0], { x: a.p.x + 30, y: a.p.y + 30 }));
  let same = true,
    naps = 0;
  for (let i = 0; i < 60 * 20 && a.state === 'play'; i++) {
    const me = bot(b);
    glide(b, 1 / 60, me);
    const m = { ...JSON.parse(JSON.stringify(hand(b, me))), fresh: true };
    a.step(1 / 60, [{}, {}, {}, theirs(a, 3, m, done)]);
    a.events.length = b.events.length = 0;
    if (i % 4) continue;
    look(b, JSON.parse(JSON.stringify(shot(a))));
    naps = b.gobs.filter((q) => q.asleep && q.type === 'bush').length;
    same &&= b.gobs.length === a.gobs.length && naps === a.gobs.filter((q) => q.asleep).length;
    same &&= b.rings.length === a.rings.length && b.heroes.every((h, k) => h.p.hp === a.heroes[k].p.hp);
  }
  ok('the fourth player sees the same forest', same && naps > 0 && b.land === 'forest' && b.home === 3);
  a.leave(1);
  look(b, JSON.parse(JSON.stringify(shot(a))));
  ok('a guest sees who left', b.heroes[1].gone && !b.heroes[0].gone);
}
// The songs
{
  const names = Object.keys(SONGS),
    all = [...names, MENU],
    files = fs.readdirSync('src/survivors/music');
  ok('every song has its file', files.length === all.length && all.every((k) => files.includes(k + '.mp3')));
  let last = '',
    again = false;
  const heard = new Set();
  for (let i = 0; i < 300; i++) {
    const k = another(last);
    again ||= k === last || !SONGS[k];
    heard.add((last = k));
  }
  ok(
    'random songs, never the same one twice in a row, and never the one of the menu',
    !again && !heard.has(MENU) && heard.size === names.length,
  );
}
// The whole rounds from the threads
await played;
for (const who of HEROES) {
  const all = rounds.filter((r) => r.who === who).sort((a, b) => a.seed - b.seed),
    still = all.filter((r) => !r.plays),
    good = all.filter((r) => r.plays),
    mid = good.map((g) => g.t).sort((a, b) => a - b)[4];
  ok(who + ': every round was played', still.length === 8 && good.length === 8);
  console.log(
    `${who}: standing still lasts ${Math.round(Math.max(...still.map((g) => g.t)))}s at most, a careful player ${good.map((g) => Math.round(g.t) + 's').join(', ')}; bosses beaten ${good.map((g) => g.beaten).join(', ')}`,
  );
  ok(
    who + ': standing still does not last',
    still.every((g) => g.t < 90),
  );
  ok(who + ': a careful player meets the boss and lasts longer', mid > 100);
  ok(
    who + ': the boss can be beaten',
    good.some((g) => g.beaten > 0),
  );
  ok(
    who + ': the leaderboard accepts every real round',
    [...still, ...good].every((g) => possible({ time: g.t, kills: g.kills, lv: g.lv, beaten: g.beaten })),
  );
  ok(
    who + ': no round lasts forever',
    good.every((g) => g.state === 'lost'),
  );
}
console.log(`${n - bad} of ${n} checks passed`);
process.exit(bad ? 1 : 0);
