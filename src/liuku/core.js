// The rules of the game. No drawing, sound or browser here, so the checks can play it too.
// Metres and seconds. y is up. The player walks towards -z when yaw is 0, and a bigger yaw turns left.
import { Perks } from '../shared/perks.js';
import { buildCity, CELL, EDGE, floorAt, inside, sees } from './city.js';

export const RUN = 11, // walking speed
  FAST = 17, // from this speed on the hero knocks zombies over
  RADIUS = 0.6,
  TALL = 2,
  MOST = 220; // zombies at the same time
const HIGH = 3, // metres: standing higher than this is standing on a roof
  HIDE = 4, // seconds on roofs before the radar finds the hero
  GRIP = 3, // seconds one side of the wall around the city holds, until the hero has stood on something again
  HOLD = 6; // the same for one building. A tired wall can still be caught, but it only goes down
const GRAVITY = 30,
  GRAB = 0.35, // how far from a wall the hero still catches it
  JUMP = 12.5,
  FALL = 11; // the fastest way down along a tired wall

export const PERKS = [
  { id: 'power', name: 'Hot bullets', max: 8, text: (n) => `Bullets do ${40 * n}% more damage` },
  { id: 'rate', name: 'Fast trigger', max: 6, text: (n) => `You shoot ${25 * n}% more often` },
  { id: 'slide', name: 'Slick gloves', max: 5, text: (n) => `Wall slides get ${12 * n}% faster and drop slower` },
  { id: 'sparks', name: 'Hot sparks', max: 6, text: (n) => `Sparks from walls do ${60 * n}% more damage` },
  { id: 'jump', name: 'Air jump', max: 2, text: (n) => `${n + 1} jumps in the air` },
  { id: 'health', name: 'Thick jacket', max: 6, text: (n) => `${20 * n} more health` },
  { id: 'magnet', name: 'Magnet', max: 4, text: (n) => `Crystals come from ${60 * n}% further away` },
];

// What a new player starts with. Everything that is saved must be listed here.
export const FRESH = { xp: 0, lv: 1, best: 1, kills: 0, slid: 0, longest: 0, perks: {} };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Game {
  constructor(saved = structuredClone(FRESH), rand = Math.random) {
    this.rand = rand;
    for (const k of ['xp', 'lv', 'best', 'kills', 'slid', 'longest']) this[k] = saved[k];
    this.perks = new Perks(PERKS, saved.perks, rand);
    this.run = 0;
    this.nextRun();
  }
  save() {
    const { xp, lv, best, kills, slid, longest, perks } = this;
    return { xp, lv, best, kills, slid, longest, perks: perks.save() };
  }
  // a new city. The perks are not touched
  nextRun() {
    this.run++;
    this.district = 1;
    this.city = buildCity(this.rand);
    this.time = 0;
    this.runKills = 0;
    this.p = {
      x: 0,
      y: 0,
      z: 8,
      vx: 0,
      vy: 0,
      vz: 0,
      face: 0, // the way the hero looks, like yaw
      ground: true,
      wall: null, // { nx, nz, tx, tz, top, box, t, far } while sliding. n: away from the wall. t: along it
      last: null, // the wall that was left a moment ago
      used: {}, // seconds on each wall since the hero stood on something, so that no wall carries for ever
      seen: 0, // seconds on roofs, up to HIDE. It goes down again on the ground
      exposed: false, // the radar sees the hero, and a lot more zombies come, faster
      up: 0, // how high the hero last stood
      air: 0, // air jumps used
      hp: this.health,
      safe: 2, // seconds before a bite can hurt again
      dash: 0, // seconds left of a dash
      rest: 0, // seconds until the next dash
      cool: 0,
      kick: 0, // seconds after a wall jump when the hero mostly flies straight
      late: 0, // time since the hero stood on something: a late jump still counts
    };
    this.alarm = 0; // seconds since the radar found the hero
    this.want = 0; // a jump that was pressed a moment too early
    this.zombies = [];
    this.bullets = [];
    this.gems = [];
    this.events = [];
    this.spawnIn = 1.5;
    this.sparkIn = 0;
    this.flowIn = 0;
    this.flow = null;
    this.id = 0;
  }

  // ---------- numbers ----------
  get need() {
    return Math.round(8 * 1.3 ** (this.lv - 1));
  }
  get health() {
    return 100 + 20 * this.perks.level('health');
  }
  get wallTop() {
    return 25 * (1 + 0.12 * this.perks.level('slide'));
  }
  get speed() {
    return Math.hypot(this.p.vx, this.p.vz);
  }
  // the faster, the harder every hit
  get force() {
    return 1 + Math.max(0, this.speed - RUN) / 10;
  }
  get damage() {
    return 2 * (1 + 0.4 * this.perks.level('power'));
  }
  get reload() {
    return 0.42 / (1 + 0.25 * this.perks.level('rate'));
  }
  // 0 to 1: how angry the horde is after the radar found the hero. They get faster for about 12 seconds
  get rush() {
    return this.p.exposed ? clamp((this.alarm - 2) / 10, 0, 1) : 0;
  }
  // how many zombies there should be now
  get crowd() {
    return Math.min(MOST, 14 + this.time * 0.75 + (this.p.exposed ? 30 + this.alarm * 12 : 0));
  }

  // ---------- the hero ----------
  jump() {
    const p = this.p;
    if (p.wall) {
      const w = p.wall;
      p.vx += w.nx * 11;
      p.vz += w.nz * 11;
      // jumping from the same wall again and again does not climb it
      const tired = w.again || this.tired(w);
      p.vy = JUMP * (tired && (w.box.kind === 'edge' || this.tired(w)) ? 0.6 : 1);
      this.leave();
      if (!tired) p.air = 0;
      p.kick = 0.5;
      this.events.push({ type: 'walljump', x: p.x, y: p.y, z: p.z, nx: w.nx, nz: w.nz });
    } else if (p.ground || p.late < 0.12) {
      p.vy = JUMP;
      p.ground = false;
      p.late = 1;
      this.events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
    } else if (p.air <= this.perks.level('jump')) {
      p.air++;
      p.vy = JUMP * 0.95;
      this.events.push({ type: 'jump', air: true, x: p.x, y: p.y, z: p.z });
    } else return false;
    this.want = 0;
    return true;
  }
  leave() {
    const p = this.p,
      w = p.wall;
    if (!w) return;
    p.wall = null;
    p.last = { box: w.box, nx: w.nx, nz: w.nz, t: 0.25, slid: w.t };
    this.longest = Math.max(this.longest, Math.round(w.far));
    this.events.push({ type: 'leave', far: w.far });
  }
  // has this wall held the hero for too long?
  tired({ box, key }) {
    return this.p.used[key] > (box.kind === 'edge' ? GRIP : HOLD);
  }
  // the hero hit the side of a building in the air: slide along it
  attach(box, nx, nz) {
    const p = this.p,
      again = p.last && p.last.box === box && p.last.nx === nx && p.last.nz === nz;
    if (again && p.last.t > 0) return;
    if (box.h - p.y < 0.4 || box.kind === 'block') return;
    // one side of the city is one wall, however many towers it is made of
    const edge = box.kind === 'edge',
      key = edge ? `edge${nx},${nz}` : `${box.x},${box.z}`,
      same = edge ? key in p.used : again,
      t = !same ? 0 : edge ? p.used[key] : p.last.slid;
    let tx = -nz,
      tz = nx,
      along = p.vx * tx + p.vz * tz;
    // straight at the wall: go the way the hero looks
    const way = Math.abs(along) > 2 ? along : -Math.sin(this.yaw) * tx - Math.cos(this.yaw) * tz;
    if (way < 0) {
      tx = -tx;
      tz = -tz;
      along = -along;
    }
    // no use catching it with a block right ahead
    if (edge && inside(this.city, p.x + tx * 2, p.z + tz * 2, 0.3, p.y)) return;
    // every catch counts a little, and more on the same wall as before, so hops do not last for ever
    p.used[key] = (p.used[key] || 0) + (p.last?.box === box ? 1 : 0.3);
    const tired = this.tired({ box, key });
    const v = Math.max(9, along);
    p.vx = tx * v;
    p.vz = tz * v;
    p.vy = tired ? clamp(p.vy, -FALL, -6) : same ? clamp(p.vy, -6, 0) : clamp(p.vy, 1.5, 6);
    p.wall = { nx, nz, tx, tz, box, key, t, far: 0, again: same || tired };
    p.dash = 0;
    this.events.push({ type: 'wall', x: p.x, y: p.y, z: p.z, nx, nz });
  }
  walk(dt, wish) {
    const p = this.p;
    if (p.wall) {
      const w = p.wall,
        slick = this.perks.level('slide');
      w.t += dt;
      p.used[w.key] += dt;
      let v = p.vx * w.tx + p.vz * w.tz;
      // a fast start is kept, and a slow one grows
      if (v < this.wallTop) v = Math.min(this.wallTop, v + 15 * dt);
      p.vx = w.tx * v;
      p.vz = w.tz * v;
      w.far += v * dt;
      this.slid += v * dt;
      // it climbs a little first, and then slowly comes down
      const hold = 0.9 + 0.2 * slick,
        late = this.tired(w) ? FALL : w.box.kind === 'edge' ? 4 * (w.t - hold) : 0,
        drop = w.t < hold && !this.tired(w) ? 0 : Math.max(-FALL, -3.5 + 0.5 * slick - late);
      p.vy += (drop - p.vy) * Math.min(1, 3.5 * dt);
      if (wish.x * w.nx + wish.z * w.nz > 0.75) {
        p.vx += w.nx * 5;
        p.vz += w.nz * 5;
        this.leave();
      }
      return;
    }
    p.vy -= GRAVITY * dt;
    if (p.dash > 0) {
      p.dash -= dt;
      p.vy = Math.max(p.vy, -2);
      return;
    }
    const now = this.speed,
      go = Math.hypot(wish.x, wish.z);
    if (go < 0.1) {
      const k = Math.exp(-(p.ground ? 9 : 0.6) * dt);
      p.vx *= k;
      p.vz *= k;
      return;
    }
    // turns quickly on the ground. In the air a fast hero is hard to stop, so wall jumps reach the other wall
    const top = Math.max(RUN * go, now - (p.ground ? 9 : 1.5) * dt),
      k = Math.min(1, (p.ground ? 12 : p.kick > 0 ? 0.4 : now > RUN ? 2 : 4) * dt);
    p.vx += (wish.x * (top / go) - p.vx) * k;
    p.vz += (wish.z * (top / go) - p.vz) * k;
  }
  move(dt, wish) {
    const p = this.p,
      { boxes } = this.city,
      was = p.y;
    // sideways: push out of every building
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    for (const b of boxes) {
      if (p.y > b.h - 0.35) continue;
      const dx = p.x - b.x,
        dz = p.z - b.z,
        ox = b.w / 2 + RADIUS - Math.abs(dx),
        oz = b.d / 2 + RADIUS - Math.abs(dz);
      if (ox <= -GRAB || oz <= -GRAB) continue;
      const nx = ox < oz ? Math.sign(dx) || 1 : 0,
        nz = ox < oz ? 0 : Math.sign(dz) || 1;
      if (ox <= 0 || oz <= 0) {
        // flying along a wall, almost touching it: that is enough to catch it, unless the player steers away
        const away = Math.max(wish.x * nx + wish.z * nz, (p.vx * nx + p.vz * nz) / 20);
        if (!p.wall && !p.ground && p.y > 0.8 && away < 0.15 && Math.abs(p.vx * nz) + Math.abs(p.vz * nx) > 7)
          this.attach(b, nx, nz);
        continue;
      }
      if (nx) p.x += nx * ox;
      else p.z += nz * oz;
      const into = p.vx * nx + p.vz * nz;
      if (into < 0 && p.wall && p.wall.box !== b) {
        const bump = b.kind === 'block';
        if (bump) this.events.push({ type: 'bump', x: p.x, y: p.y, z: p.z, hard: -into });
        this.leave();
        if (bump) p.last.t = 0.6;
      }
      if (!p.wall && into < 0) {
        if (!p.ground && p.y > 0.3) this.attach(b, nx, nz);
        if (!p.wall) {
          p.vx -= into * nx;
          p.vz -= into * nz;
        }
      }
    }
    // is the wall still there?
    if (p.wall) {
      const w = p.wall,
        beside = (b) => (w.nx ? Math.abs(p.z - b.z) <= b.d / 2 : Math.abs(p.x - b.x) <= b.w / 2);
      // from one tower to the next around the city
      if (w.box.kind === 'edge' && !beside(w.box))
        w.box =
          boxes.find((b) => b.kind === 'edge' && beside(b) && (w.nx ? b.x === w.box.x : b.z === w.box.z)) || w.box;
      const { box: b, nx, nz } = w,
        off = nx ? Math.abs(p.z - b.z) > b.d / 2 + 0.2 : Math.abs(p.x - b.x) > b.w / 2 + 0.2;
      if (p.y > b.h - 0.4) {
        // over the top edge, with a small hop onto the roof
        p.vy = Math.max(p.vy, 5);
        p.vx -= nx * 5;
        p.vz -= nz * 5;
        this.leave();
      } else if (off) {
        p.vy = Math.max(p.vy, 4);
        if (!p.wall.again) p.air = 0;
        this.leave();
      } else {
        // right against it
        if (nx) p.x = b.x + nx * (b.w / 2 + RADIUS);
        else p.z = b.z + nz * (b.d / 2 + RADIUS);
      }
    }
    // up and down
    p.y += p.vy * dt;
    const floor = floorAt(this.city, p.x, p.z, was + 0.4, RADIUS * 0.8);
    if (p.y <= floor && p.vy <= 0) {
      if (!p.ground) this.events.push({ type: 'land', x: p.x, y: floor, z: p.z, hard: -p.vy });
      p.y = floor;
      p.vy = 0;
      p.ground = true;
      p.air = 0;
      p.late = 0;
      this.leave();
      p.last = null;
      p.used = {};
      p.up = floor;
    } else if (p.y > floor + 0.05) p.ground = false;
    p.x = clamp(p.x, -EDGE, EDGE);
    p.z = clamp(p.z, -EDGE, EDGE);
  }

  // ---------- the radar ----------
  // standing on a roof is fine for a moment, but not a place to stay
  radar(dt) {
    const { p } = this,
      roof = p.up > HIGH && !p.wall && p.y > p.up - 1; // jumping up there counts, falling off does not
    p.seen = clamp(p.seen + (roof ? dt : -2 * dt), 0, HIDE);
    if (p.exposed) this.alarm += dt;
    if (!p.exposed && p.seen >= HIDE) {
      p.exposed = true;
      this.alarm = 0;
      this.events.push({ type: 'exposed', x: p.x, y: p.y, z: p.z });
    } else if (p.exposed && p.seen <= 0) {
      p.exposed = false;
      this.events.push({ type: 'hidden' });
    }
  }

  // ---------- zombies ----------
  spawn() {
    const { p } = this;
    for (let i = 0; i < 12; i++) {
      const a = this.rand() * 7,
        d = p.exposed ? 18 + this.rand() * 16 : 26 + this.rand() * 24,
        x = p.x + Math.cos(a) * d,
        z = p.z + Math.sin(a) * d;
      if (Math.abs(x) > EDGE - 2 || Math.abs(z) > EDGE - 2 || inside(this.city, x, z, 1)) continue;
      const hp = 3 * (1 + this.time / 80);
      this.zombies.push({
        id: ++this.id,
        x,
        y: 0,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        face: 0,
        hp,
        max: hp,
        pace: 4 + this.rand() * 2.8 + Math.min(3, this.time / 100),
        bite: 0,
        flash: 0,
        climb: false,
        born: 0,
      });
      return;
    }
  }
  // the shortest way to the hero from every open cell of the city, so the horde comes around the buildings
  findWays() {
    const { free, n } = this.city,
      far = (this.flow ||= new Int16Array(n * n)),
      cell = (v) => clamp(Math.floor((v + EDGE) / CELL), 0, n - 1),
      line = [];
    far.fill(-1);
    const px = cell(this.p.x),
      pz = cell(this.p.z);
    // on a roof: start from the open cells closest to the building
    for (let r = 0; r < 14 && !line.length; r++)
      for (let j = pz - r; j <= pz + r; j++)
        for (let i = px - r; i <= px + r; i++) {
          if (i < 0 || j < 0 || i >= n || j >= n || Math.max(Math.abs(i - px), Math.abs(j - pz)) !== r) continue;
          if (free[j * n + i]) {
            far[j * n + i] = r;
            line.push(j * n + i);
          }
        }
    for (let k = 0; k < line.length; k++) {
      const c = line[k],
        i = c % n;
      for (const [d, ok] of [
        [c - 1, i > 0],
        [c + 1, i < n - 1],
        [c - n, c >= n],
        [c + n, c < n * n - n],
      ])
        if (ok && free[d] && far[d] < 0) {
          far[d] = far[c] + 1;
          line.push(d);
        }
    }
  }
  // which way to walk from here, 1 long
  way(x, z) {
    const { n } = this.city,
      i = clamp(Math.floor((x + EDGE) / CELL), 0, n - 1),
      j = clamp(Math.floor((z + EDGE) / CELL), 0, n - 1),
      here = this.flow[j * n + i];
    let best = here < 0 ? 1e9 : here,
      bx = 0,
      bz = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const u = i + a,
          v = j + b;
        if ((!a && !b) || u < 0 || v < 0 || u >= n || v >= n) continue;
        const f = this.flow[v * n + u];
        // not across the corner of a building
        if (f < 0 || (a && b && (this.flow[j * n + u] < 0 || this.flow[v * n + i] < 0))) continue;
        if (f < best) {
          best = f;
          bx = a;
          bz = b;
        }
      }
    const l = Math.hypot(bx, bz) || 1;
    return { x: bx / l, z: bz / l };
  }
  horde(dt) {
    const { p, rush } = this,
      grid = new Map(),
      key = (x, z) => Math.floor(x / 1.4) * 1000 + Math.floor(z / 1.4);
    if ((this.flowIn -= dt) <= 0) {
      this.flowIn = 0.3;
      this.findWays();
    }
    for (const e of this.zombies) {
      const k = key(e.x, e.z);
      if (grid.has(k)) grid.get(k).push(e);
      else grid.set(k, [e]);
    }
    for (const e of this.zombies) {
      e.flash = Math.max(0, e.flash - dt * 6);
      e.bite -= dt;
      e.born += dt;
      const dx = p.x - e.x,
        dz = p.z - e.z,
        d = Math.hypot(dx, dz) || 1,
        high = p.y - e.y;
      // close by, or right under the hero: straight at them. Otherwise around the buildings
      // One that is already up on something does not give up on a hero the radar has found
      const near = d < 7 || (d < (p.exposed && e.y > 1 ? 50 : 18) && (high > 2 || e.y > 1)),
        go = near ? { x: dx / d, z: dz / d } : this.way(e.x, e.z),
        k = Math.min(1, 5 * dt);
      // they stop at arm's length, so the hero can be seen in a crowd
      const pace = d < 1.7 ? (d < 1.4 ? -2 : 0) : e.pace * (1 + 0.7 * rush);
      e.vx += (go.x * pace - e.vx) * k;
      e.vz += (go.z * pace - e.vz) * k;
      // room around each one
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const o of grid.get(key(e.x + a * 1.4, e.z + b * 1.4)) || []) {
            if (o === e || Math.abs(o.y - e.y) > 1.5) continue;
            const sx = e.x - o.x,
              sz = e.z - o.z,
              s = Math.hypot(sx, sz) || 0.01;
            if (s < 1.1) {
              e.vx += (sx / s) * (1.1 - s) * 30 * dt;
              e.vz += (sz / s) * (1.1 - s) * 30 * dt;
            }
          }
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vy -= GRAVITY * dt;
      const held = e.climb;
      e.climb = false;
      for (const b of this.city.near(e.x, e.z)) {
        if (e.y > b.h - 0.3) continue;
        const bx = e.x - b.x,
          bz = e.z - b.z,
          ox = b.w / 2 + 0.5 - Math.abs(bx),
          oz = b.d / 2 + 0.5 - Math.abs(bz);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) e.x += (Math.sign(bx) || 1) * ox;
        else e.z += (Math.sign(bz) || 1) * oz;
        // roofs are not safe for long
        if (near && high > (held ? 0.2 : 1.5)) {
          e.climb = true;
          e.vy = 3.2 + 8 * rush;
          if (e.y + 0.4 > b.h - 0.3) {
            e.y = b.h;
            e.x -= ox < oz ? Math.sign(bx) * 0.9 : 0;
            e.z -= ox < oz ? 0 : Math.sign(bz) * 0.9;
          }
        }
      }
      const was = e.y;
      e.y += e.vy * dt;
      const floor = floorAt(this.city, e.x, e.z, was + 0.4, 0.2);
      if (e.y <= floor) {
        e.y = floor;
        e.vy = 0;
      }
      if (e.vx || e.vz) e.face = Math.atan2(-e.vx, -e.vz);

      if (d < 2 && Math.abs(high) < 1.9) {
        if (this.speed >= FAST) {
          if (!(e.rammed > this.time)) {
            e.rammed = this.time + 0.4;
            e.vy = 6;
            e.vx = p.vx * 0.9;
            e.vz = p.vz * 0.9;
            this.hurt(e, 3 * this.force, 'ram');
          }
        } else if (e.bite <= 0 && p.safe <= 0 && e.born > 0.6) {
          e.bite = 1;
          p.safe = 0.35;
          p.hp -= 7 + this.time / 40;
          this.events.push({ type: 'hurt', x: e.x, z: e.z });
        }
      }
    }
  }
  hurt(e, n, how) {
    if (e.hp <= 0) return;
    e.hp -= n;
    e.flash = 1;
    this.events.push({ type: 'hit', how, x: e.x, y: e.y + 1.6, z: e.z, n });
    if (e.hp > 0) return;
    this.kills++;
    this.runKills++;
    this.gems.push({ id: ++this.id, x: e.x, y: e.y + 0.6, z: e.z, t: 0, pull: false });
    this.events.push({ type: 'kill', how, x: e.x, y: e.y, z: e.z, vx: e.vx, vz: e.vz });
  }

  // ---------- weapons ----------
  shoot(dt) {
    const { p } = this;
    if ((p.cool -= dt) <= 0) {
      const all = this.zombies
          .map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) }))
          .filter((q) => q.d < 30)
          .sort((a, b) => a.d - b.d)
          .slice(0, 10),
        t = all.find(({ e }) => sees(this.city, p.x, p.y + 1.4, p.z, e.x, e.y + 1, e.z));
      p.cool = 0;
      if (t) {
        p.cool = this.reload;
        const { e, d } = t,
          soon = d / 60,
          dx = e.x + e.vx * soon - p.x,
          dy = e.y - p.y - 0.3,
          dz = e.z + e.vz * soon - p.z,
          l = Math.hypot(dx, dy, dz) || 1;
        this.bullets.push({
          id: ++this.id,
          x: p.x,
          y: p.y + 1.4,
          z: p.z,
          vx: (dx / l) * 60,
          vy: (dy / l) * 60,
          vz: (dz / l) * 60,
          t: 0,
          n: this.damage * this.force,
        });
        this.events.push({ type: 'shot', x: p.x, y: p.y + 1.4, z: p.z, dx: dx / l, dz: dz / l });
      }
    }
    for (const b of this.bullets) {
      // in short steps, so that nothing is jumped over
      for (let i = 0; i < 3 && !b.gone; i++) {
        b.x += (b.vx * dt) / 3;
        b.y += (b.vy * dt) / 3;
        b.z += (b.vz * dt) / 3;
        if (b.y < 0 || inside(this.city, b.x, b.z, 0, b.y)) {
          b.gone = true;
          this.events.push({ type: 'miss', x: b.x, y: b.y, z: b.z });
        }
        for (const e of this.zombies)
          if (!b.gone && e.hp > 0 && Math.hypot(e.x - b.x, e.z - b.z) < 0.9 && b.y > e.y - 0.2 && b.y < e.y + 2.3) {
            b.gone = true;
            e.vx += b.vx * 0.08;
            e.vz += b.vz * 0.08;
            this.hurt(e, b.n, 'gun');
          }
      }
      if ((b.t += dt) > 0.7) b.gone = true;
    }
    this.bullets = this.bullets.filter((b) => !b.gone);
    // sliding on a wall throws sparks at everything close
    if (p.wall && (this.sparkIn -= dt) <= 0) {
      this.sparkIn = 0.15;
      const n = 0.9 * (1 + 0.6 * this.perks.level('sparks')) * this.force;
      for (const e of this.zombies)
        if (Math.hypot(e.x - p.x, e.z - p.z) < 5 && Math.abs(e.y - p.y) < 6) this.hurt(e, n, 'spark');
    }
  }
  collect(dt) {
    const { p } = this,
      reach = 4 * (1 + 0.6 * this.perks.level('magnet'));
    for (const q of this.gems) {
      q.t += dt;
      const dx = p.x - q.x,
        dy = p.y + 1 - q.y,
        dz = p.z - q.z,
        d = Math.hypot(dx, dy, dz) || 1;
      if (d < reach || Math.hypot(dx, dz) < reach * 0.7) q.pull = true;
      if (!q.pull) continue;
      const v = Math.min(d, (this.speed + 16) * dt);
      q.x += (dx / d) * v;
      q.y += (dy / d) * v;
      q.z += (dz / d) * v;
      if (d - v < 0.8) {
        q.gone = true;
        this.xp++;
        this.events.push({ type: 'gem' });
      }
    }
    // the oldest ones fly to the player by themselves when there are too many
    if (this.gems.length > 300) this.gems.slice(0, 50).forEach((q) => (q.pull = true));
    this.gems = this.gems.filter((q) => !q.gone);
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.lv++;
      this.perks.give();
      this.p.hp = Math.min(this.health, this.p.hp + 15);
      this.events.push({ type: 'level' });
    }
  }

  // dt: seconds. walk: { x, y } at most 1 long, y is towards the camera. yaw: where the camera looks
  // jump, dash: true only when the button went down
  step(dt, { walk = { x: 0, y: 0 }, yaw = 0, jump = false, dash = false } = {}) {
    const p = this.p,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      wish = { x: walk.x * cos + walk.y * sin, z: walk.y * cos - walk.x * sin };
    this.yaw = yaw;
    this.time += dt;
    p.safe -= dt;
    p.rest -= dt;
    p.kick -= dt;
    p.late += dt;
    if (p.last) p.last.t -= dt;
    if (jump) this.want = 0.15;
    if (this.want > 0) {
      this.jump();
      this.want -= dt;
    }
    if (dash && p.rest <= 0 && !p.wall) {
      const l = Math.hypot(wish.x, wish.z),
        x = l > 0.1 ? wish.x / l : -sin,
        z = l > 0.1 ? wish.z / l : -cos,
        v = Math.max(24, this.speed + 6);
      p.vx = x * v;
      p.vz = z * v;
      p.dash = 0.18;
      p.rest = 1.6;
      p.safe = Math.max(p.safe, 0.3);
      this.events.push({ type: 'dash', x: p.x, y: p.y, z: p.z });
    }
    this.walk(dt, wish);
    this.move(dt, wish);
    if (this.speed > 1) p.face = Math.atan2(-p.vx, -p.vz);

    this.radar(dt);
    if ((this.spawnIn -= dt) <= 0) {
      this.spawnIn = p.exposed ? 0.04 : 0.12;
      if (this.zombies.length < this.crowd) this.spawn();
    }
    this.horde(dt);
    this.shoot(dt);
    // the ones that were left far behind come back closer
    this.zombies = this.zombies.filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < 75);
    // too many after an alarm: they give up one by one, far away and out of sight
    if (this.zombies.length > this.crowd + 1) {
      const i = Math.floor(this.rand() * this.zombies.length),
        e = this.zombies[i];
      if (Math.hypot(e.x - p.x, e.z - p.z) > 40 && !sees(this.city, p.x, p.y + 3, p.z, e.x, e.y + 1.5, e.z))
        this.zombies.splice(i, 1);
    }
    this.collect(dt);
    if (p.hp <= 0) {
      const { time, runKills } = this;
      this.leave();
      this.nextRun();
      // time to read how it went
      this.spawnIn = 3;
      this.events.push({ type: 'dead', time, kills: runKills });
    }
  }
}
