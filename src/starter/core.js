// The rules of the game. No drawing, sound or browser here, so the checks can play it too.
import { Perks } from '../shared/perks.js';

export const W = 1280,
  H = 720;

export const PERKS = [
  { id: 'reach', name: 'Long reach', max: 6, text: (n) => `Your hit reaches ${20 * n}% further` },
  { id: 'power', name: 'Heavy hit', max: 8, text: (n) => `Hits do ${1 + n} damage` },
  { id: 'speed', name: 'Quick feet', max: 5, text: (n) => `You walk ${15 * n}% faster` },
  { id: 'rate', name: 'Fast hands', max: 5, text: (n) => `You hit ${20 * n}% more often` },
  { id: 'pay', name: 'Bright crystals', max: 6, text: (n) => `Crystals pay ${50 * n}% more` },
  {
    id: 'boom',
    name: 'Burst',
    max: 3,
    needs: { power: 2 },
    text: (n) => `A broken crystal does ${2 * n} damage to the ones near it`,
  },
];

// What a new player starts with. Everything that is saved must be listed here.
export const FRESH = { money: 0, xp: 0, lv: 1, field: 1, broken: 0, perks: {} };

export class Game {
  constructor(saved = structuredClone(FRESH), rand = Math.random) {
    this.rand = rand;
    for (const k of ['money', 'xp', 'lv', 'field']) this[k] = saved[k];
    this.perks = new Perks(PERKS, saved.perks, rand);
    this.build();
    this.broken = Math.min(saved.broken, this.goal - 1);
  }
  save() {
    const { money, xp, lv, field, broken, perks } = this;
    return { money, xp, lv, field, broken, perks: perks.save() };
  }
  // a new field. The perks are not touched
  build() {
    this.p = { x: W / 2, y: H / 2, cool: 0 };
    this.crystals = Array.from({ length: 26 }, () => this.crystal());
    this.broken = 0;
    this.events = [];
  }
  nextRun() {
    this.field++;
    this.build();
  }

  // ---------- numbers ----------
  get goal() {
    return 20 + 10 * this.field;
  }
  get need() {
    return Math.round(6 * 1.35 ** (this.lv - 1));
  }
  get reach() {
    return 80 * (1 + 0.2 * this.perks.level('reach'));
  }
  get damage() {
    return 1 + this.perks.level('power');
  }
  get speed() {
    return 260 * (1 + 0.15 * this.perks.level('speed'));
  }
  get rest() {
    return 0.45 / (1 + 0.2 * this.perks.level('rate'));
  }

  crystal() {
    const big = this.rand() < 0.15,
      max = Math.round((big ? 5 : 2) * 1.5 ** (this.field - 1));
    return {
      x: 40 + this.rand() * (W - 80),
      y: 90 + this.rand() * (H - 130),
      r: big ? 26 : 15,
      hp: max,
      max,
      pay: (big ? 4 : 1) * 1.6 ** (this.field - 1),
      flash: 0,
    };
  }
  hit(c, damage) {
    c.hp -= damage;
    c.flash = 1;
  }
  sweep() {
    for (let again = true; again;) {
      again = false;
      for (const c of this.crystals) {
        if (c.hp > 0 || c.gone) continue;
        c.gone = again = true;
        this.broken++;
        this.money += c.pay * (1 + 0.5 * this.perks.level('pay'));
        this.xp += c.r > 20 ? 3 : 1;
        this.events.push({ type: 'break', x: c.x, y: c.y, r: c.r });
        const boom = 2 * this.perks.level('boom');
        if (boom)
          for (const d of this.crystals) if (!d.gone && Math.hypot(d.x - c.x, d.y - c.y) < 90) this.hit(d, boom);
      }
    }
    this.crystals = this.crystals.map((c) => (c.gone ? this.crystal() : c));
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.lv++;
      this.perks.give();
      this.events.push({ type: 'level' });
    }
  }
  // dt: seconds. walk: { x, y } at most 1 long. hitting: is the button held down
  step(dt, { walk = { x: 0, y: 0 }, hitting = false } = {}) {
    const p = this.p;
    p.x = Math.min(W - 20, Math.max(20, p.x + walk.x * this.speed * dt));
    p.y = Math.min(H - 20, Math.max(70, p.y + walk.y * this.speed * dt));
    p.cool = Math.max(0, p.cool - dt);
    for (const c of this.crystals) c.flash = Math.max(0, c.flash - dt * 6);
    if (hitting && !p.cool) {
      p.cool = this.rest;
      this.events.push({ type: 'swing', x: p.x, y: p.y, r: this.reach });
      for (const c of this.crystals) if (Math.hypot(c.x - p.x, c.y - p.y) < this.reach + c.r) this.hit(c, this.damage);
      this.sweep();
    }
    if (this.broken >= this.goal) {
      this.nextRun();
      this.events.push({ type: 'field' });
    }
  }
}
