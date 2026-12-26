import { BUILDS, UPS, GOODS, FORESTS, GW, GH, DROP } from './core.js';
// Plays like a sensible person: chops, carries, and once a second spends the money. Used for balance and for the picture behind the menu.
const SPOTS = [];
for (const y of [0, 3]) for (let x = 0; x < GW; x += 2) SPOTS.push([x, y]);
SPOTS.sort((a, b) => a[0] - b[0]);
export class Bot {
  constructor(skill = 1) {
    this.skill = skill;
    this.th = 0;
    this.log = [];
  }
  move(g) {
    const p = g.p;
    if (
      p.bag >= g.bagCap * 0.95 ||
      (p.bag > 0 && !g.pick.length && g.pile < 1 && g.train.at === 'forest' && g.t < 40)
    ) {
      const dx = DROP.x - p.x,
        dy = DROP.y + 8 - p.y,
        l = Math.hypot(dx, dy) || 1;
      return { mx: dx / l, my: dy / l, run: true };
    }
    if (!this.q || !g.up(this.q) || !g.trees.includes(this.q)) {
      let bl = 1e9;
      this.q = null;
      for (const q of g.trees)
        if (g.up(q)) {
          const l = Math.hypot(q.x - p.x, q.y - p.y) - (q.gold ? 200 : 0);
          if (l < bl) {
            bl = l;
            this.q = q;
          }
        }
    }
    let near = null,
      nl = 1e9;
    for (const q of g.pick) {
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      if (l < nl) {
        nl = l;
        near = q;
      }
    }
    const q = this.q,
      go = near && nl < 70 ? near : q;
    if (!go) return {};
    const dx = go.x - p.x,
      dy = go.y - p.y,
      l = Math.hypot(dx, dy) || 1,
      mv = go === near ? l > 6 : l > 24;
    return {
      mx: mv ? dx / l : 0,
      my: mv ? dy / l : 0,
      chop: !!q && Math.hypot(q.x - p.x, q.y - p.y) < 48 && Math.sin(g.t * 1.3) < this.skill,
      ax: q?.x,
      ay: q?.y,
    };
  }
  spend(g) {
    const say = (s) => this.log.push([g.t, s]);
    while (g.picks) {
      const o = g.offer();
      g.learn(o[(g.rand() * o.length) | 0].id);
    }
    if (g.ready) {
      say(`order ${g.order + 1} +${Math.round(g.pay)}`);
      g.deliver();
      if (this.again && g.canPrestige && g.again()) return say('PRESTIGE ' + g.prestige);
    }
    const own = (t) => g.builds.filter((b) => b.t === t),
      need = g.need;
    // raw goods with no use yet are sold by hand
    const used = (t) => own(t).length;
    g.sell('log', g.goods.log - (need.log || 0) - (used('saw') || (g.can('saw') && g.money >= 40) ? 60 * g.logs() : 0));
    g.sell('plank', g.goods.plank - (need.plank || 0) - (used('chair') ? (1500 * g.logs()) / 9 + 60 : 0));
    g.sell('coal', g.goods.coal - (need.coal || 0) - (used('bed') ? 800 : 0));
    if (!used('shop')) for (const k of ['chair', 'table']) g.sell(k, g.goods[k] - (need[k] || 0));
    for (let i = g.open + 1; i < 4; i++)
      if (g.money >= FORESTS[i].cost && g.dmg * 9 > FORESTS[i].hp) {
        if (g.travel(i)) say('forest ' + FORESTS[i].name);
      } else break;
    for (const t of Object.keys(BUILDS))
      if (g.can(t) && !used(t)) {
        if (g.money >= g.buildCost(t)) {
          const s = SPOTS.find(([x, y]) => g.fits(x, y));
          if (s && g.place(t, ...s)) say('build ' + t);
        } else if (g.buildCost(t) < g.money * 4) return;
      }
    for (let n = 0; n < 6; n++) {
      // cheapest useful thing first
      const l = [];
      for (const k in UPS)
        if (g.ups[k] < (UPS[k].max || 1e9))
          l.push([g.upCost(k) * (k === 'axe' ? 0.8 : k === 'engine' ? 1.6 : 1), () => g.buy(k), g.upCost(k)]);
      for (const b of g.builds) {
        const R = BUILDS[b.t],
          full = R.sells
            ? Object.keys(GOODS).some((k) => g.auto[k] && g.goods[k] > (need[k] || 0) + 20)
            : Object.keys(R.in).every((k) => g.goods[k] > R.in[k] * 2 ** b.l * 2);
        if (full) l.push([g.levelCost(b) * 0.5, () => g.raise(b), g.levelCost(b)]);
      }
      l.sort((a, b) => a[0] - b[0]);
      if (!l.length || l[0][2] > g.money) break;
      l[0][1]();
    }
  }
  play(g, dt) {
    if ((this.th -= dt) < 0) {
      this.th = 1;
      this.spend(g);
    }
    return this.move(g);
  }
}
