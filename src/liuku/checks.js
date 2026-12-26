// Checks of this game's own rules. npm test runs them. ok(what, true or false)
import { FAST, FRESH, Game, RADIUS, RUN } from './core.js';
import { buildCity, EDGE, floorAt, inside } from './city.js';

const DT = 1 / 60;
// the same city and the same luck every time
const luck = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const near = (a, b, d) => Math.abs(a - b) < d;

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
