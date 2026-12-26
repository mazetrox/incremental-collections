// Checks of this game's own rules. npm test runs them. ok(what, true or false)
import { FAST, FRESH, Game, MOST, RADIUS, RUN } from './core.js';
import { buildCity, EDGE, floorAt, inside, PITCH } from './city.js';

const DT = 1 / 60;
// the same city and the same luck every time
const luck = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const near = (a, b, d) => Math.abs(a - b) < d;
const clamp = (v) => Math.max(-EDGE, Math.min(EDGE, v));

export default function checks(ok) {
  const make = (seed = 5, saved) => new Game(saved && structuredClone(saved), luck(seed));
  // a game without zombies, with the hero in the air at the side of a tall tower, flying along it
  const atWall = (side = 1, speed = 12, saved) => {
    const g = make(5, saved),
      b = g.city.boxes.find((q) => q.kind === 'tower' && q.w > 25 && q.d > 25),
      p = g.p;
    g.spawn = () => {};
    Object.assign(p, { x: b.x + side * (b.w / 2 + RADIUS + 0.1), z: b.z + b.d / 2 - 1, y: 3, ground: false });
    Object.assign(p, { vx: -side * 3, vz: -speed, vy: 2 });
    return { g, b, p };
  };
  const steps = (g, seconds, input) => {
    for (let t = 0; t < seconds; t += DT) g.step(DT, typeof input === 'function' ? input(t) : input);
  };

  // ---------- walking ----------
  {
    const g = make();
    g.spawn = () => {};
    const z = g.p.z;
    steps(g, 1, { walk: { x: 0, y: -1 }, yaw: 0 });
    ok('forward is where the camera looks', g.p.z < z - 6 && near(g.p.x, 0, 0.01));
    ok('running has its own speed', near(g.speed, RUN, 0.5));
    steps(g, 1);
    ok('the hero stops without a button', g.speed < 0.1);
    g.step(DT, { dash: true });
    ok('a dash is fast', g.speed > FAST);
    g.step(DT, { jump: true });
    steps(g, 0.2);
    ok('a jump goes up', g.p.y > 1);
    steps(g, 2);
    ok('and comes down', g.p.y === 0 && g.p.ground);
  }
  // ---------- wall slides ----------
  for (const side of [-1, 1]) {
    const { g, p } = atWall(side);
    steps(g, 0.1, { walk: { x: 0, y: -1 } });
    ok(`touching a wall in the air starts a slide (side ${side})`, !!p.wall && p.wall.nx === side);
    const y = p.y;
    steps(g, 0.8, { walk: { x: 0, y: -1 } });
    ok('sliding gets faster than running', g.speed > FAST);
    ok('and does not drop at first', p.y > y);
    ok('fast hits are harder', g.force > 1.5);
    g.step(DT, { jump: true });
    ok('a jump leaves the wall', !p.wall && p.vx * side > 5 && p.vy > 8);
    ok('and keeps the speed', Math.abs(p.vz) > FAST - 1);
    ok('the slide was counted', g.slid > 5 && g.longest > 5);
  }
  {
    const { g, p, b } = atWall(1, 12);
    steps(g, 3, () => ({ walk: { x: 0, y: -1 } }));
    ok('at the end of the wall the hero flies on', !p.wall && p.z < b.z - b.d / 2);
    const back = atWall(1);
    steps(back.g, 0.3);
    ok('sliding goes on without holding a button', !!back.p.wall);
    steps(back.g, 0.1, { walk: { x: 1, y: 0 } });
    ok('pulling away lets go of the wall', !back.p.wall);
    const slick = atWall(1, 12, { ...FRESH, perks: { levels: { slide: 5 } } });
    ok('Slick gloves make slides faster', slick.g.wallTop > g.wallTop * 1.5);
  }
  // from wall to wall up an alley
  {
    const g = make();
    g.spawn = () => {};
    const [a, b] = [-1, 1].map((s) => ({ kind: 'tower', x: s * 10, z: 0, w: 13, d: 60, h: 40, seed: 0 }));
    Object.assign(g.city, { boxes: [a, b], near: () => [a, b] });
    const p = g.p;
    Object.assign(p, { x: 0, z: 28, y: 0 });
    let jumps = 0,
      top = 0;
    for (let t = 0; t < 3.5; t += DT) {
      const jump = p.ground || (p.wall && p.wall.t > 0.12);
      if (jump && p.wall) jumps++;
      g.step(DT, { walk: { x: jumps ? 0 : 0.7, y: -0.7 }, jump });
      top = Math.max(top, p.y);
    }
    ok(`wall jumps climb an alley (${jumps} jumps, ${top.toFixed(1)} m)`, jumps >= 3 && top > 10);
  }
  // ---------- the city ----------
  for (let seed = 1; seed < 15; seed++) {
    const city = buildCity(luck(seed)),
      kinds = city.boxes.map((b) => b.kind);
    ok(`city ${seed}: the start is open`, !inside(city, 0, 8, 1.5));
    ok(
      `city ${seed}: has low roofs, towers and signs`,
      ['low', 'tower', 'sign'].every((k) => kinds.includes(k)),
    );
    const g = make(seed);
    g.findWays();
    let open = 0,
      found = 0;
    city.free.forEach((v) => (open += v));
    g.flow.forEach((v) => (found += v >= 0));
    ok(
      `city ${seed}: zombies can come from everywhere`,
      found >= g.city.free.reduce((a, v) => a + v, 0) && open > 5000,
    );
  }
  // ---------- a bot plays ----------
  {
    const g = make(3);
    let runs = 0,
      worst = 0,
      stuck = 0,
      lost = 0,
      most = 0;
    // runs in circles around the square and jumps now and then
    for (let t = 0; t < 240; t += 1 / 30) {
      const yaw = t * 0.5;
      g.step(1 / 30, {
        walk: { x: 0, y: -1 },
        yaw,
        jump: Math.floor(t * 30) % 40 === 0,
        dash: Math.floor(t * 30) % 70 === 0,
      });
      const { p } = g;
      if (inside(g.city, p.x, p.z, -0.1, p.y)) stuck++;
      if (![p.x, p.y, p.z, p.vx, p.vy, p.vz].every(Number.isFinite) || Math.abs(p.x) > EDGE || p.y < 0) lost++;
      for (const e of g.zombies) if (inside(g.city, e.x, e.z, -0.2, e.y)) worst++;
      most = Math.max(most, g.zombies.length);
      while (g.perks.owed) g.perks.take(g.perks.deal()[0].id);
      if (g.events.splice(0).some((e) => e.type === 'dead')) runs++;
    }
    ok(`the hero never ends up inside a building (${stuck})`, stuck === 0);
    ok('or outside the city', lost === 0);
    ok(`zombies walk around buildings (${worst})`, worst < 60);
    ok(
      `the bot kills (${g.kills}), learns (level ${g.lv}, ${g.perks.total} skills)`,
      g.kills > 40 && g.perks.total > 3,
    );
    ok(`the horde grows (${most}), ${runs} runs lost`, most > 40);
    const { levels } = g.perks.save();
    g.nextRun();
    ok('a new run keeps every skill', JSON.stringify(levels) === JSON.stringify(g.perks.save().levels));
    if (process.env.SAY) console.log({ runs, worst, most, kills: g.kills, lv: g.lv, slid: g.slid | 0 });
  }
  // ---------- no wall carries for ever ----------
  const SKILLED = { ...FRESH, perks: { levels: { slide: 5, jump: 2 } } },
    quiet = (seed, saved) => {
      const g = make(seed, saved);
      g.spawn = () => {};
      return g;
    };
  for (const [who, saved] of [
    ['no skills', FRESH],
    ['all skills', SKILLED],
  ]) {
    // seconds in the air for a player who tries to stay up at the outer wall
    const air = (input) => {
      const g = quiet(5, saved),
        { p } = g;
      Object.assign(p, { x: EDGE - RADIUS - 0.3, y: 12, z: 80, vx: 3, vz: -15, ground: false });
      let t = 0;
      for (; t < 40 && !p.ground; t += DT) g.step(DT, { walk: { x: 0.8, y: -0.6 }, ...input(Math.round(t / DT), g) });
      return t;
    };
    const tries = [
      air(() => ({})),
      air((i) => ({ walk: { x: i % 20 < 10 ? 1 : -1, y: 0 } })),
      air((i) => ({ jump: i % 20 === 0, dash: i % 7 === 0 })),
      air((i, { p }) => ({ jump: p.vy < -3, dash: p.vy < -3 })),
      air((i, { p }) => ({ jump: p.wall ? p.vy < -1 : p.vy < -8, dash: p.vy < -6 })),
    ];
    ok(
      `the outer wall always lets go (${who}, ${tries.map((t) => t.toFixed(1)).join(', ')} s)`,
      Math.max(...tries) < 14,
    );
    // the same on one very long building
    const g = quiet(5, saved),
      { p } = g,
      b = { kind: 'tower', x: 0, z: 0, w: 20, d: 1e4, h: 1e3, seed: 0 };
    Object.assign(g.city, { boxes: [b], near: () => [b] });
    let t = 0;
    Object.assign(p, { x: 10.7, y: 12, vx: -3, vz: -15, ground: false });
    for (; t < 60 && !p.ground; t += DT) {
      p.z = 0;
      const jump = p.wall ? p.vy < 0.5 : p.vy < -4;
      g.step(DT, { walk: { x: -0.95, y: -0.3 }, jump, dash: !p.wall && p.vy < 0 });
    }
    ok(`and so does one building (${who}, ${t.toFixed(1)} s)`, t < 45);
  }
  // ---------- the blocks on the outer wall ----------
  {
    const { boxes } = buildCity(luck(5)),
      blocks = boxes.filter((b) => b.kind === 'block'),
      low = blocks.find((b) => b.h < 4.8 && b.w < 3 && b.x > 0),
      // the hero next to a block, or sliding towards it
      at = (b, more) => {
        const g = quiet(5);
        Object.assign(g.p, { x: b.x, z: b.z + 3.5, y: 0, ...more });
        return g;
      };
    ok('no block can be reached with one jump', blocks.length > 12 && Math.min(...blocks.map((b) => b.h)) > 4);
    for (const twice of [false, true]) {
      const g = at(low);
      let top = 0;
      steps(g, 1.2, (t) => {
        if (g.p.ground) top = Math.max(top, g.p.y);
        return { walk: { x: 0, y: -1 }, jump: !t || (twice && g.p.air === 0 && g.p.vy < 0.5) };
      });
      ok(twice ? 'a double jump gets on a low one' : 'one jump does not', twice === near(top, low.h, 0.1));
    }
    for (const speed of [15, 22, 30]) {
      const slide = { x: EDGE - RADIUS - 0.1, y: 3, z: low.z + speed * 0.9, vx: 2, vz: -speed, ground: false },
        g = at(low, slide),
        hits = at(low, slide);
      let bumps = 0,
        up = 0;
      steps(g, 1.8, () => {
        const { p } = g,
          jump = p.wall && p.z - low.z < speed * 0.45;
        return { walk: { x: 0, y: -1 }, jump };
      });
      ok(
        `jumping off the wall gets past a block at ${speed} m/s`,
        g.p.z < low.z - 2 && !g.events.some((e) => e.type === 'bump'),
      );
      steps(hits, 3.5, () => {
        for (const e of hits.events.splice(0)) bumps += e.type === 'bump';
        if (bumps) up = Math.max(up, hits.p.vy);
        return { walk: { x: 0.6, y: -0.8 } };
      });
      ok(`hitting it drops the hero to the ground (${speed} m/s)`, bumps === 1 && up < 2 && hits.p.ground);
    }
  }
  // ---------- the radar ----------
  {
    // on: which roof. Returns when the alarm came and when the hero died
    const stand = (kind, input, seconds = 45) => {
      const g = make(7),
        { p } = g,
        b = g.city.boxes.filter((q) => q.kind === kind).sort((a, c) => c.h * c.w * c.d - a.h * a.w * a.d)[0];
      Object.assign(p, { x: clamp(b.x), z: clamp(b.z) });
      g.time = 60;
      for (let i = 0; i < 59; i++) g.spawn();
      p.y = p.up = b.h;
      let alarm = 0,
        dead = 0,
        most = 0;
      for (let t = 0; t < seconds && !dead; t += 1 / 30) {
        g.step(1 / 30, input(t, g, b));
        for (const e of g.events.splice(0)) {
          if (e.type === 'exposed') alarm = t;
          if (e.type === 'dead') dead = t;
        }
        most = Math.max(most, g.zombies.length);
      }
      return { g, alarm, most, after: dead ? dead - alarm : Infinity };
    };
    for (const kind of ['low', 'tower', 'sign', 'block', 'edge']) {
      const { alarm, most, after } = stand(kind, () => ({}));
      ok(
        `standing on top is deadly: ${kind} (alarm ${alarm.toFixed(1)} s, dead ${after.toFixed(1)} s later, ${most} zombies)`,
        near(alarm, 4, 0.1) && after > 4 && after < 30 && most <= MOST,
      );
    }
    // running round and round on the biggest tower
    const { after } = stand('tower', (t, { p }, b) => {
      const x = b.x + 9 * Math.cos(t) - p.x,
        z = b.z + 9 * Math.sin(t) - p.z,
        l = Math.max(1, Math.hypot(x, z));
      return { walk: { x: x / l, y: z / l }, jump: Math.floor(t * 30) % 25 === 0 };
    });
    ok(`running about up there does not help (${after.toFixed(1)} s)`, after < 40);
    // down from the roof and away
    const leave = (when) =>
      stand(
        'low',
        (t, { p }, b) => {
          if (t < when) return {};
          // to the crossing next to the building, and on around the block
          const mid = [b.x, b.z].map((v) => Math.round(v / PITCH) * PITCH),
            first = Math.atan2(b.z - mid[1] || 1, b.x - mid[0] || 1),
            turn = Math.floor(first / (Math.PI / 2)) + Math.floor((t - when) / 4.5),
            a = (turn + 0.5) * (Math.PI / 2),
            x = mid[0] + Math.sign(Math.cos(a)) * (PITCH / 2) - p.x,
            z = mid[1] + Math.sign(Math.sin(a)) * (PITCH / 2) - p.z,
            l = Math.max(1, Math.hypot(x, z));
          return { walk: { x: x / l, y: z / l } };
        },
        when + 10,
      );
    ok('a short stop on a roof is fine', !leave(2).alarm);
    const { g, alarm, after: died } = leave(5.5);
    ok('leaving in time ends the alarm', alarm > 0 && !g.p.exposed && died === Infinity);
    const many = g.zombies.length,
      calm = g.crowd;
    steps(g, 12, () => {
      g.p.hp = 100;
      return {};
    });
    ok(`and the horde shrinks again (${many} to ${g.zombies.length})`, many > calm && g.zombies.length < many);
  }
  // roofs are not safe for long
  {
    const g = make(4),
      b = g.city.boxes.find((q) => q.kind === 'low' && q.h < 11);
    Object.assign(g.p, { x: b.x, z: b.z, y: b.h });
    g.shoot = () => {};
    let up = 0;
    steps(g, 40, () => {
      g.p.hp = 100;
      up = Math.max(up, g.zombies.filter((e) => e.y > b.h - 0.5).length);
      return {};
    });
    ok(`zombies climb up to a roof (${up})`, up > 2 && floorAt(g.city, b.x, b.z, b.h) === b.h);
  }
}
