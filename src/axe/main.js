import { Core, GOODS, BUILDS, UPS, FORESTS, SKILLS, ROAD, PRESTIGE, FW, FH, RAIL, DROP, GW, GH, fmt } from './core.js';
import * as art from './art.js';
import { Bot } from './bot.js';
import { sfx, start as soundOn, setVolume } from './sound.js';
import { Binds, same } from '../binds.js';
import { music, musicState } from '../music.js';
import { volume, volumeState } from '../volume.js';
import { touch, touchControls, touchAsMouse } from '../touch.js';
import { leaderboard } from '../shared/leaderboard.js';
import { withPrestige } from '../shared/ranks.js';
const KEY = 'kirves-incremental',
  VERSION = '0.06',
  $ = (id) => document.getElementById(id),
  { TILE, TW, TH, GX, GY, TRAIL } = art,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  money = (n) => '$' + fmt(n),
  // prestige makes halves, and those matter while the numbers are small
  logs = (n) => (n < 100 ? String(+n.toFixed(1)) : fmt(n)),
  times = (n) => (n < 100 ? String(+n.toFixed(2)) : fmt(n)),
  badge = (n) => `<span class="badge" style="background-image:url(${art.url.slice})">${n}</span>`;
const set = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  },
  el = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h) e.innerHTML = h;
    return e;
  },
  img = (k) => `<img src="${art.url[k]}" alt="">`;
let opt = { shake: true },
  saved = null;
try {
  saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.opt) opt = { ...opt, ...saved.opt };
} catch {
  saved = null;
}
let g = new Core(saved || {}),
  demo = new Core({ ups: { axe: 4, crew: 5, bag: 4 }, skills: { domino: 2 }, forest: 1, open: 1 }, 5),
  bot = new Bot(1),
  auto = null,
  playing = false,
  area = 'forest',
  tool = null,
  card = null,
  wipe = 0,
  shake = 0,
  clock = 0,
  uiT = 0,
  saveT = 0,
  bannerT = 0,
  hold = false,
  show = null, // the big moment of a prestige: every tree comes down
  begun = !!saved?.played,
  erase = 0;
bot.spend = () => {};
const keys = new Set(),
  mouse = { x: 0, y: 0, down: false },
  canvas = $('view'),
  cx = canvas.getContext('2d');
document.querySelectorAll('.ver').forEach((e) => set(e, 'v' + VERSION));
const store = () => {
  if (begun)
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...g.save(), opt, at: Date.now() }));
    } catch {
      /* storage may be blocked */
    }
};
const open = () => !!show || ['menu', 'pause', 'set', 'pick', 'pres'].some((i) => !$(i).hidden);

// ---------- view: everything is drawn small and then blown up, so pixels stay pixels ----------
let S = 3,
  W = 1,
  H = 1,
  buf,
  bx;
const cam = { x: 0, y: 0 };
let thin = false;
function size() {
  // an upright phone is narrow: the whole town has to fit, as it does not scroll
  const town = playing && area === 'town',
    z = touch.fit;
  thin = town && innerWidth < 784 * z;
  S = thin
    ? innerWidth / 392
    : town && z < 1
      ? Math.floor(Math.min((innerWidth - 320 * z) / 392, (innerHeight - 180 * z) / 190) * 4) / 4
      : Math.max(
          2,
          town
            ? Math.floor(Math.min((innerWidth - 320) / 392, (innerHeight - 250) / 190))
            : Math.round(Math.min(innerWidth / 430, innerHeight / 240)),
        );
  W = Math.ceil(innerWidth / S);
  H = Math.ceil(innerHeight / S);
  canvas.width = W * S;
  canvas.height = H * S;
  canvas.style.width = W * S + 'px';
  canvas.style.height = H * S + 'px';
  buf = art.mk(W, H);
  bx = buf.getContext('2d');
  bx.imageSmoothingEnabled = false;
}
addEventListener('resize', size);
size();
const woods = [],
  wood = (f) => (woods[f] ||= { ...art.trees(f), ground: art.forestGround(f) }),
  townG = art.townGround();
let bits = [],
  floats = [],
  smoke = [];
const bit = (a, x, y, vx, vy, c, life = 0.6, s = 1, gr = 160) => {
    if (bits.length < 500) bits.push({ a, x, y, vx, vy, c, life, t: 0, s, gr });
  },
  puff = (a, x, y, c = '#d8d4dc', s = 3) => {
    if (smoke.length < 90) smoke.push({ a, x, y, t: 0, c, s, vx: 3 + Math.random() * 5 });
  };
const float = (a, x, y, text, c = '#fff', big = 1) => {
  if (floats.length > 40) floats.shift();
  floats.push({ a, x, y, text, c, big, t: 0 });
};
const R = (n = 1) => (Math.random() - 0.5) * 2 * n,
  base = (q) => (q.gold ? wood(0).gold : null);
function events(s, live) {
  const w = wood(s.forest),
    leafs = (q) => (q.gold ? ['#ffca2e', '#fff3a8'] : [w.leaf[3], w.leaf2[4], w.leaf[2]]);
  for (const e of s.events) {
    const q = e.q,
      here = !live || area === 'forest';
    if (e.t === 'hit') {
      const mine = e.by === 'you',
        c = leafs(q);
      for (let i = 0; i < (mine ? 5 : 2); i++) {
        bit('forest', q.x + R(3), q.y - 8, R(45), -30 - Math.random() * 40, '#f0cd8c', 0.45);
        if (i < 3) bit('forest', q.x + R(16), q.y - 35 - Math.random() * 30, R(12), 5, c[i % c.length], 1.2, 2, 18);
      }
      if (live && here) mine ? sfx.chop() : sfx.far();
    } else if (e.t === 'swing') {
      if (e.wave) {
        bits.push({ a: 'forest', ring: e.r, x: e.x, y: e.y, t: 0, life: 0.35, c: '#fff3c4' });
        if (live) {
          sfx.wave();
          shake = 3;
        }
      } else if (!e.got && live) sfx.miss();
    } else if (e.t === 'fell') {
      if (live && here) sfx.fall();
    } else if (e.t === 'land') {
      const c = leafs(q);
      for (let i = 0; i < 22; i++)
        bit(
          'forest',
          q.x + q.dir * (10 + Math.random() * 50),
          q.y - Math.random() * 12,
          R(35),
          -15 - Math.random() * 45,
          c[i % c.length],
          0.9,
          2,
          90,
        );
      for (let i = 0; i < 4; i++) puff('forest', q.x + q.dir * (15 + i * 12), q.y, '#cbb793', 3);
      if (live && here) {
        sfx.land();
        if (opt.shake) shake = Math.max(shake, 2);
        if (q.gold) float('forest', q.x, q.y - 40, 'Golden tree!', '#ffd84a', 1.5);
        else if (q.twin) float('forest', q.x, q.y - 34, 'Double logs!', '#a9f08a', 1.1);
      }
    } else if (!live) continue;
    else if (e.t === 'pick') {
      if (here) sfx.pick();
    } else if (e.t === 'drop') {
      float('forest', DROP.x, DROP.y - 16, '+' + fmt(e.v) + ' logs', '#ffe3a8', 1.2);
      if (here) sfx.drop();
    } else if (e.t === 'leave') {
      if (here) sfx.whistle();
    } else if (e.t === 'arrive') {
      float('town', GX + (GW * TILE) / 2, TRAIL - 14, '+' + fmt(e.v) + ' logs', '#ffe3a8', 1.2);
      if (!here) sfx.drop();
    } else if (e.t === 'made') {
      const b = e.b;
      if ((b.shown || 0) < clock) {
        b.shown = clock + 0.7;
        float(
          'town',
          GX + b.x * TILE + 24,
          GY + b.y * TILE + 2,
          '+' + fmt(e.n) + ' ' + (e.n === 1 ? GOODS[e.g].one : GOODS[e.g].name.toLowerCase()),
          '#fff',
          0.9,
        );
      }
    } else if (e.t === 'sold') {
      const b = e.b;
      b.sum = (b.sum || 0) + e.v;
      if ((b.shown || 0) < clock) {
        b.shown = clock + 0.9;
        float('town', GX + b.x * TILE + 24, GY + b.y * TILE, '+' + money(b.sum), '#ffd84a');
        b.sum = 0;
        if (!here) sfx.cash();
      }
    } else if (e.t === 'level') sfx.level();
    else if (e.t === 'order') {
      sfx.order();
      banner(`Order ${g.order} done`, `You got ${money(e.v)}. ` + news());
    }
  }
  s.events.length = 0;
}
const news = () => {
  if (g.order === PRESTIGE.after) return 'You can prestige now, or play on';
  const n = Object.values(BUILDS)
    .filter((b) => b.after === g.order)
    .map((b) => b.name);
  return n.length ? 'New in town: ' + n.join(' and ') : '';
};
function banner(a, b) {
  set($('ba'), a);
  set($('bb'), b);
  const e = $('banner');
  e.className = '';
  void e.offsetWidth;
  e.className = 'go';
}

// ---------- drawing ----------
const trainX = (r, trip, inTown) => {
  const f = clamp(r.t / trip, 0, 1),
    i = (1 - f) ** 2 * -760,
    o = f * f * 760;
  return inTown
    ? r.at === 'go'
      ? i
      : r.at === 'town'
        ? 0
        : r.at === 'back'
          ? o
          : -9999
    : r.at === 'forest'
      ? 0
      : r.at === 'go'
        ? o
        : r.at === 'back'
          ? i
          : -9999;
};
function train(a, s, x, y, load, cap) {
  if (x < -900) return;
  const j = Math.floor(clock * 8) % 2 && s.train.at !== (a === 'town' ? 'town' : 'forest') ? 1 : 0;
  bx.drawImage(art.engine, x + 74, y - 17 + j);
  for (let i = 0; i < 3; i++) {
    const wx = x + 24 - i * 49,
      f = clamp((load / cap) * 3 - (2 - i), 0, 1);
    for (let k = 0; k < Math.ceil(f * 6); k++)
      bx.drawImage(art.icon.log, wx + 2 + (k % 3) * 13, y - 21 + (k < 3 ? 0 : -6));
    bx.drawImage(art.wagon, wx, y - 11 + j);
  }
  if (Math.random() < 0.25 && s.train.at !== 'x') puff(a, x + 124, y - 18, '#b9b4c0', 3);
}
function forest(s, dt, live) {
  const w = wood(s.forest),
    p = s.p,
    tx = clamp(p.x - W / 2, 0, Math.max(0, FW - W)),
    ty = clamp(p.y - H / 2 - 4, -26, Math.max(-26, FH - H + (live ? 34 : 0))),
    k = Math.min(1, dt * 7);
  if (wipe > 0.5 || !cam.f) {
    cam.x = tx;
    cam.y = ty;
    cam.f = 1;
  }
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const X = Math.round(FW < W ? (FW - W) / 2 : cam.x) + Math.round(R(shake)),
    Y = Math.round(cam.y) + Math.round(R(shake));
  view.x = X;
  view.y = Y;
  bx.fillStyle = w.leaf[1];
  bx.fillRect(0, 0, W, H);
  bx.save();
  bx.translate(-X, -Y);
  bx.drawImage(w.ground, 0, 0);
  for (const q of s.trees)
    if (q.dead > 0.45) {
      bx.globalAlpha = clamp(3 - q.dead / 2, 0, 1);
      bx.drawImage(art.stump, q.x - 8, q.y - 7);
    }
  bx.globalAlpha = 1;
  const n = Math.min(14, Math.ceil(Math.sqrt(s.pile)));
  for (let i = 0; i < n; i++) bx.drawImage(art.icon.log, DROP.x - 50 + (i % 7) * 13, DROP.y - 16 - ((i / 7) | 0) * 6);
  train(
    'forest',
    s,
    DROP.x - 60 + trainX(s.train, s.trip, false),
    RAIL + 4,
    s.train.at === 'back' ? 0 : s.train.load,
    s.trainCap,
  );
  if (live && !auto && !open()) {
    const c = s.chop(view.x + mouse.x / S, view.y + mouse.y / S);
    bx.strokeStyle = '#ffffffd0';
    bx.fillStyle = '#ffffff26';
    bx.beginPath();
    bx.ellipse(c.x, c.y, s.ring + 3, (s.ring + 3) * 0.8, 0, 0, 7);
    bx.fill();
    bx.stroke();
    view.c = c;
  }
  const list = [
    ...s.trees.map((q) => [q.y, 0, q]),
    ...s.pick.map((q) => [q.y, 1, q]),
    ...s.crew.map((q) => [q.y, 2, q]),
    [p.y, 3, p],
  ].sort((a, b) => a[0] - b[0]);
  for (const [, t, q] of list) {
    if (t === 0) {
      if (q.dead > 1.1) continue;
      const a = q.gold ? wood(s.forest).gold : w.look[q.look],
        sp = a[q.grow < 0.4 ? 0 : q.grow < 1 ? 1 : 2];
      if (!q.dead) {
        const sh = q.hurt > 0 ? Math.round(Math.sin(q.hurt * 70) * 2) : 0,
          hide = p.y < q.y - 2 && q.y - p.y < 66 && Math.abs(q.x - p.x) < 20;
        bx.globalAlpha = hide ? 0.42 : 1;
        bx.drawImage(sp, Math.round(q.x - 36 + sh), Math.round(q.y - 90));
        bx.globalAlpha = 1;
        if (q.hp < q.mhp && q.grow >= 1) {
          bx.fillStyle = '#1d140f';
          bx.fillRect((q.x - 11) | 0, (q.y + 4) | 0, 22, 4);
          bx.fillStyle = q.gold ? '#ffca2e' : '#8fd16a';
          bx.fillRect((q.x - 10) | 0, (q.y + 5) | 0, Math.max(1, ((20 * q.hp) / q.mhp) | 0), 2);
        }
      } else {
        const f = Math.min(1, q.dead / 0.45);
        bx.save();
        bx.translate(Math.round(q.x), Math.round(q.y));
        bx.rotate(q.dir * f * f * 1.5);
        bx.globalAlpha = q.dead > 0.55 ? clamp(1 - (q.dead - 0.55) / 0.5, 0, 1) : 1;
        bx.drawImage(sp, -36, -90);
        bx.restore();
      }
    } else if (t === 1) {
      bx.fillStyle = '#00000038';
      bx.fillRect((q.x - 6) | 0, q.y | 0, 12, 3);
      bx.drawImage(
        art.icon.log,
        Math.round(q.x - 8),
        Math.round(q.y - 11 - q.h - (q.t > 0.25 ? Math.abs(Math.sin(q.t * 5)) * 2 : 0)),
      );
    } else if (t === 2)
      art.man(bx, q.x, q.y, {
        look: art.LOOK[1 + q.look],
        dir: q.dir,
        step: q.step,
        moving: q.moving,
        axe: !q.carry,
        swing: q.swing,
        load: q.carry ? 2 : 0,
      });
    else
      art.man(bx, q.x, q.y, {
        look: art.LOOK[0],
        dir: q.dir,
        step: q.step,
        moving: q.moving,
        axe: true,
        swing: q.swing,
        load: Math.ceil((q.bag / s.bagCap) * 3),
      });
  }
  specks('forest', dt);
  bx.restore();
}
const folk = Array.from({ length: 7 }, (_, i) => ({ look: i % 6, c: null, x: 0, y: 0, step: 0, dir: 1, wait: i })),
  view = { x: 0, y: 0 };
function walk(f, dt) {
  const rd = [...g.roads];
  f.moving = false;
  if (!rd.length) return;
  if (f.c === null || !g.roads.has(f.c)) {
    f.c = rd[(Math.random() * rd.length) | 0];
    f.x = (f.c % GW) * TILE + 12;
    f.y = ((f.c / GW) | 0) * TILE + 15;
  }
  if ((f.wait -= dt) > 0) return;
  const tx = (f.c % GW) * TILE + 12 + (f.look - 3) * 1.5,
    ty = ((f.c / GW) | 0) * TILE + 15 + ((f.look % 3) - 1) * 4,
    dx = tx - f.x,
    dy = ty - f.y,
    l = Math.hypot(dx, dy);
  if (l < 1.5) {
    const x = f.c % GW,
      n = [x > 0 && f.c - 1, x < GW - 1 && f.c + 1, f.c - GW, f.c + GW].filter(
        (k) => k !== false && g.roads.has(k) && (k !== f.last || Math.random() < 0.15),
      );
    f.last = f.c;
    if (n.length) f.c = n[(Math.random() * n.length) | 0];
    if (Math.random() < 0.2) f.wait = Math.random() * 2;
    return;
  }
  const v = Math.min(l, 26 * dt);
  f.x += (dx / l) * v;
  f.y += (dy / l) * v;
  f.step += v;
  f.moving = true;
  if (Math.abs(dx) > 1) f.dir = Math.sign(dx);
}
const cell = (big, b = { x: view.x + mouse.x / S - GX, y: view.y + mouse.y / S - GY }) => ({
  x: Math.floor(b.x / TILE - (big ? 0.5 : 0)),
  y: Math.floor(b.y / TILE - (big ? 0.5 : 0)),
});
function town(dt) {
  const X = Math.round(GX + (GW * TILE) / 2 - (innerWidth - (thin ? 0 : 310 * touch.fit)) / S / 2),
    Y = Math.round(GY - 16 - ((thin ? 370 : innerHeight > 800 ? 150 : 128) * touch.fit) / S);
  view.x = X;
  view.y = Y;
  bx.fillStyle = '#40703e';
  bx.fillRect(0, 0, W, H);
  bx.save();
  bx.translate(-X, -Y);
  bx.drawImage(townG, 0, 0);
  for (const k of g.roads) {
    const x = k % GW,
      y = (k / GW) | 0,
      has = (a, b) => a >= 0 && a < GW && b >= 0 && b < GH && g.roads.has(a + b * GW),
      m = [has(x - 1, y), has(x + 1, y), has(x, y - 1), has(x, y + 1)];
    const id = m.map(Number).join('');
    bx.drawImage((tiles[id] ||= art.road(...m)), GX + x * TILE, GY + y * TILE);
  }
  if (tool) {
    bx.strokeStyle = '#ffffff30';
    for (let i = 0; i <= GW; i++) {
      bx.beginPath();
      bx.moveTo(GX + i * TILE + 0.5, GY);
      bx.lineTo(GX + i * TILE + 0.5, GY + GH * TILE);
      bx.stroke();
    }
    for (let i = 0; i <= GH; i++) {
      bx.beginPath();
      bx.moveTo(GX, GY + i * TILE + 0.5);
      bx.lineTo(GX + GW * TILE, GY + i * TILE + 0.5);
      bx.stroke();
    }
  }
  const list = [
    ...g.builds.map((b) => [GY + b.y * TILE + 46, 0, b]),
    ...folk.slice(0, 2 + g.builds.length).map((f) => {
      walk(f, dt);
      return [GY + f.y, 1, f];
    }),
  ].sort((a, b) => a[0] - b[0]);
  for (const [, t, b] of list) {
    if (t) {
      if (b.c !== null)
        art.man(bx, GX + b.x, GY + b.y, {
          look: art.LOOK[b.look],
          dir: b.dir,
          step: b.step,
          moving: b.moving,
          load: b.look % 3 === 1 ? 2 : 0,
        });
      continue;
    }
    const x = GX + b.x * TILE,
      y = GY + b.y * TILE,
      busy = b.k > 0 || b.on > 0;
    if (card === b) {
      bx.fillStyle = '#ffffff50';
      bx.fillRect(x, y, 48, 48);
    }
    bx.globalAlpha = tool?.move === b ? 0.35 : 1;
    bx.drawImage(art.house[b.t], x, y - 16 + (busy && b.t !== 'shop' && Math.floor(clock * 9 + b.x) % 9 === 0 ? 1 : 0));
    if (b.t === 'saw') bx.drawImage(art.blade[busy ? Math.floor(clock * 18) % 2 : 0], x + 17, y + 23);
    bx.globalAlpha = 1;
    if (busy && Math.random() < dt * (b.t === 'kiln' || b.t === 'sauna' ? 5 : 1.2))
      puff(
        'town',
        x + (b.t === 'sauna' ? 35 : 24),
        y - (b.t === 'shop' ? 4 : 10),
        b.t === 'kiln' ? '#8d8794' : '#e6e2ea',
        b.t === 'kiln' ? 4 : 3,
      );
    if (b.k) {
      bx.fillStyle = '#1d140f';
      bx.fillRect(x + 8, y + 46, 32, 4);
      bx.fillStyle = '#ffc94a';
      bx.fillRect(x + 9, y + 47, Math.max(1, (30 * b.p) | 0), 2);
    }
    for (let i = 0; i < Math.min(8, b.l - 1); i++) {
      bx.fillStyle = '#5a3a08';
      bx.fillRect(x + 4 + i * 5, y - 17, 4, 4);
      bx.fillStyle = '#ffc94a';
      bx.fillRect(x + 4 + i * 5, y - 17, 3, 3);
    }
  }
  train(
    'town',
    g,
    GX + (GW * TILE) / 2 - 60 + trainX(g.train, g.trip, true),
    TRAIL + 4,
    g.train.at === 'go' ? g.train.load : 0,
    g.trainCap,
  );
  if (tool && !open()) {
    const big = tool.t !== 'road',
      c = cell(big),
      x = GX + c.x * TILE,
      y = GY + c.y * TILE,
      fine = big
        ? g.fits(c.x, c.y, tool.move) && (tool.move || g.money >= g.buildCost(tool.t))
        : c.x >= 0 && c.y >= 0 && c.x < GW && c.y < GH,
      n = big ? 48 : 24;
    bx.fillStyle = fine ? '#a9f08a70' : '#ff5a4a70';
    bx.fillRect(x, y, n, n);
    if (big) {
      bx.globalAlpha = 0.75;
      bx.drawImage(art.house[tool.t], x, y - 16);
      bx.globalAlpha = 1;
    }
  }
  specks('town', dt);
  bx.restore();
}
const tiles = {};
function specks(a, dt) {
  for (let i = smoke.length - 1; i >= 0; i--) {
    const q = smoke[i];
    q.t += dt;
    if (q.t > 1.6) {
      smoke.splice(i, 1);
      continue;
    }
    if (q.a !== a) continue;
    const s = (q.s + q.t * 4) | 0;
    bx.globalAlpha = 0.5 * (1 - q.t / 1.6);
    bx.fillStyle = q.c;
    bx.fillRect((q.x + q.vx * q.t - s / 2) | 0, (q.y - q.t * 16 - s / 2) | 0, s, s);
    bx.fillRect((q.x + q.vx * q.t - s / 2 + 1) | 0, (q.y - q.t * 16 - s / 2 - 1) | 0, s - 2, s + 2);
  }
  bx.globalAlpha = 1;
  for (let i = bits.length - 1; i >= 0; i--) {
    const q = bits[i];
    q.t += dt;
    if (q.t > q.life) {
      bits.splice(i, 1);
      continue;
    }
    if (q.a !== a) continue;
    if (q.ring) {
      bx.strokeStyle = q.c;
      bx.globalAlpha = 1 - q.t / q.life;
      bx.lineWidth = 3;
      bx.beginPath();
      const r = q.ring * (0.3 + 0.7 * Math.sqrt(q.t / q.life));
      bx.ellipse(q.x, q.y, r, r * 0.8, 0, 0, 7);
      bx.stroke();
      bx.lineWidth = 1;
      bx.globalAlpha = 1;
      continue;
    }
    q.vy += q.gr * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    bx.fillStyle = q.c;
    bx.fillRect(q.x | 0, q.y | 0, q.s, q.s);
  }
}
function write(text, x, y, px, c, a = 1) {
  cx.globalAlpha = a;
  cx.font = `700 ${px}px Bahnschrift, "DIN Alternate", "Roboto Condensed", sans-serif`;
  cx.textAlign = 'center';
  cx.lineJoin = 'round';
  cx.lineWidth = px * 0.28;
  cx.strokeStyle = '#1d140f';
  cx.strokeText(text, x, y);
  cx.fillStyle = c;
  cx.fillText(text, x, y);
  cx.globalAlpha = 1;
}
function labels(dt) {
  const at = (x, y) => [(x - view.x) * S, (y - view.y) * S];
  if (area === 'forest') {
    const p = g.p,
      r = g.train;
    if (r.at === 'forest') write(`${fmt(r.load)} / ${fmt(g.trainCap)}`, ...at(DROP.x - 12, RAIL - 24), 6.5 * S, '#fff');
    if (g.pile >= 1) write(`${fmt(g.pile)} waiting`, ...at(DROP.x, DROP.y + 17), 5.5 * S, '#ffe3a8');
    if (p.bag > 0)
      write(
        p.bag >= g.bagCap ? 'Bag full' : `${fmt(p.bag)} / ${fmt(g.bagCap)}`,
        ...at(p.x, p.y - 28),
        5.5 * S,
        p.bag >= g.bagCap ? '#ff9a7a' : '#fff',
      );
    const [ax, ay] = at(DROP.x, DROP.y);
    if (p.bag >= g.bagCap * 0.5 && (ay < 60 || ax < 20 || ax > innerWidth - 280 * touch.fit)) {
      const [px, py] = at(p.x, p.y - 12),
        a = Math.atan2(ay - py, ax - px),
        d = (34 + Math.sin(clock * 6) * 3) * S;
      cx.save();
      cx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d);
      cx.rotate(a);
      cx.fillStyle = '#ffc94a';
      cx.strokeStyle = '#1d140f';
      cx.lineWidth = S;
      cx.beginPath();
      cx.moveTo(7 * S, 0);
      cx.lineTo(-4 * S, -6 * S);
      cx.lineTo(-1 * S, 0);
      cx.lineTo(-4 * S, 6 * S);
      cx.closePath();
      cx.stroke();
      cx.fill();
      cx.restore();
    }
    if (p.sta < 3.95) {
      const [x, y] = at(p.x - 12, p.y + 5);
      cx.fillStyle = '#1d140f';
      cx.fillRect(x, y, 24 * S, 3 * S);
      cx.fillStyle = p.tired ? '#ff7a5a' : '#ffd84a';
      cx.fillRect(x + S, y + S, (22 * S * p.sta) / 4, S);
    }
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.t += dt;
    if (f.t > 1.3) {
      floats.splice(i, 1);
      continue;
    }
    if (f.a !== area) continue;
    write(f.text, ...at(f.x, f.y - f.t * 16), 6.2 * S * f.big, f.c, clamp((1.3 - f.t) * 3, 0, 1));
  }
}
function draw(dt) {
  shake = Math.max(0, shake - dt * 14);
  if (show) forest(show.s, dt, true);
  else if (playing) area === 'forest' ? forest(g, dt, true) : town(dt);
  else forest(demo, dt, false);
  cx.imageSmoothingEnabled = false;
  cx.drawImage(buf, 0, 0, W * S, H * S);
  if (playing && !show) labels(dt);
  if (wipe > 0) {
    wipe = Math.max(0, wipe - dt * 2.6);
    const k = wipe > 0.5 ? 1 : wipe * 2;
    cx.fillStyle = '#1d140f';
    cx.fillRect(area === 'forest' ? 0 : W * S * (1 - k), 0, W * S * k, H * S);
  }
}

// ---------- the loop ----------
// on a phone the axe finds the closest tree by itself
function nearTree() {
  let best = null,
    d = 75;
  for (const q of g.trees) {
    const l = Math.hypot(q.x - g.p.x, q.y - g.p.y);
    if (l < d && g.up(q)) {
      d = l;
      best = q;
    }
  }
  return best || { x: g.p.x + g.p.dir * 24, y: g.p.y };
}
function input() {
  if (auto) return auto.play(g, 1 / 60);
  if (area !== 'forest') return {};
  const k = (c) => (keys.has(c) ? 1 : 0),
    c = (touch.on && nearTree()) || view.c || g.p;
  return {
    mx: touch.x || clamp(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), -1, 1),
    my: touch.y || clamp(k('KeyS') + k('ArrowDown') - (keyB.noW ? 0 : k('KeyW')) - k('ArrowUp'), -1, 1),
    run: keyB.on(1),
    chop: keyB.on(0),
    ax: c.x,
    ay: c.y,
  };
}
function frame(real) {
  const dt = Math.min(real, 0.05);
  clock += dt;
  if (show) timber(dt);
  else if (playing && !open()) {
    g.step(dt, input());
    events(g, true);
    if (g.picks && !auto) showPick();
    if ((saveT += dt) > 5) {
      saveT = 0;
      store();
    }
  } else if (!playing) {
    demo.step(dt, bot.play(demo, dt));
    if (demo.p.bag > 20) demo.p.bag = 0;
    events(demo, false);
  }
  draw(dt);
  if (playing && (uiT -= dt) < 0) {
    uiT = 0.12;
    hud();
  }
}
let prev = 0;
function tick(t) {
  requestAnimationFrame(tick);
  const d = (t - prev) / 1000;
  prev = t;
  if (!hold && d > 0) frame(d);
}
// Prestige: a wave goes out from you and takes down the whole forest, then a young one grows in Pine Hills
function again() {
  const was = g.forest;
  if (!g.again()) return sfx.no();
  store();
  $('pres').hidden = $('pause').hidden = true;
  if (area !== 'forest') go('forest');
  tool = card = null;
  bits = [];
  floats = [];
  smoke = [];
  keys.clear();
  mouse.down = false;
  for (const q of g.trees) q.grow = 0.45 + Math.random() * 0.4;
  $('crown').innerHTML =
    `${badge(g.prestige)}<b>Prestige ${g.prestige}</b><span>Every tree now gives ${times(g.more)} times the logs</span>`;
  $('crown').className = '';
  void $('crown').offsetWidth;
  $('crown').className = 'go';
  sfx.prestige();
  cam.f = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show = { t: 0, s: new Core({ forest: was, open: was }) };
    document.body.classList.add('show');
    bits.push({ a: 'forest', ring: 520, x: g.p.x, y: g.p.y, t: 0, life: 1.5, c: '#fff3c4' });
    if (opt.shake) shake = 6;
  }
  hud();
}
function timber(dt) {
  const { s } = show,
    p = s.p;
  show.t += dt;
  for (const q of s.trees)
    if (s.up(q) && Math.hypot(q.x - p.x, q.y - p.y) < show.t * 330) {
      s.fell(q, {});
      q.dir = q.x >= p.x ? 1 : -1;
      sfx.fall();
    }
  s.step(dt);
  if (s.events.some((e) => e.t === 'land')) {
    sfx.land();
    if (opt.shake) shake = Math.max(shake, 3);
  }
  events(s, false);
  if (show.t < 3.2) return;
  show = null;
  document.body.classList.remove('show');
  wipe = 1;
  cam.f = 0;
}
function go(a) {
  if (a === area) return;
  area = a;
  tool = card = null;
  wipe = 1;
  mouse.down = false;
  keys.clear();
  size();
  document.body.dataset.area = a;
  uiT = 0;
  hud();
}

// ---------- screens ----------
const upB = {},
  buB = {},
  maB = {},
  foB = [];
for (const k in UPS) {
  const b = (upB[k] = el('button', 'it', `${img(k)}<b>${UPS[k].name}</b><span></span><i></i>`));
  b.onclick = () => {
    g.buy(k) ? sfx.buy() : sfx.no();
    hud();
  };
  $('ups').append(b);
}
for (const k of [...Object.keys(BUILDS), 'road']) {
  const r = BUILDS[k],
    b = (buB[k] = el(
      'button',
      'it',
      `${img(r ? 'b_' + k : 'road')}<b>${r ? r.name : 'Road'}</b><span>${r ? (r.sells ? 'Sells goods for you' : recipe(r, 1)) : '25% faster next to it'}</span><i></i>`,
    ));
  b.onclick = () => {
    if (r && !g.can(k)) return sfx.no();
    tool = tool && tool.t === k && !tool.move ? null : { t: k };
    card = null;
    hud();
  };
  $('builds').append(b);
}
for (const k in GOODS) {
  const d = (maB[k] = el(
    'div',
    'good',
    `${img(k)}<b>${GOODS[k].name}</b><span></span><button class="sell"></button><button class="auto" aria-pressed="false">Auto</button>`,
  ));
  d.children[3].onclick = () => {
    const v = g.sell(k, Infinity, true);
    if (v) {
      sfx.cash();
      float('town', view.x + W * 0.78, view.y + H * 0.4, '+' + money(v), '#ffd84a', 1.3);
    }
    hud();
  };
  d.children[4].onclick = () => {
    g.auto[k] = !g.auto[k];
    hud();
  };
  $('goods').append(d);
}
FORESTS.forEach((F, i) => {
  const b = (foB[i] = el('button', 'place', '<b></b><span></span>'));
  b.onclick = () => {
    const was = g.open;
    if (!g.travel(i)) return sfx.no();
    sfx.whistle();
    wipe = 1;
    cam.f = 0;
    if (g.open > was) banner(F.name, `Every tree here gives ${logs(g.logs(i))} logs. You need a sharper axe`);
    hud();
    store();
  };
  $('places').append(b);
});
function recipe(r, n) {
  return (
    Object.entries(r.in)
      .map(([k, v]) => fmt(v * n) + ' ' + (v * n === 1 ? GOODS[k].one : GOODS[k].name.toLowerCase()))
      .join(' + ') +
    ' = ' +
    fmt(n) +
    ' ' +
    (n === 1 ? GOODS[r.out].one : GOODS[r.out].name.toLowerCase())
  );
}
function hint() {
  const c = keyB.name(0),
    has = (t) => g.builds.some((b) => b.t === t),
    f = area === 'forest';
  if (g.ready) return 'Your order is ready. Press Deliver';
  if (tool)
    return tool.t === 'road'
      ? touch.on
        ? 'Drag to draw road. Tap a road to remove it'
        : 'Hold the button and drag to draw road. Right click stops'
      : touch.on
        ? 'Tap a free place. Next to a road it works 25% faster'
        : 'Click a free place. Next to a road it works 25% faster. Right click stops';
  if (!g.felled)
    return f
      ? touch.on
        ? 'Walk to a tree and hold Chop'
        : `Walk to a tree, point at it and hold ${c}`
      : touch.on
        ? 'Tap Forest to go chopping'
        : 'Press Tab to go to the forest';
  if (f && g.p.bag >= g.bagCap) return 'Your bag is full. Carry the logs to the platform by the train';
  if (g.order === 0)
    return f
      ? g.pick.length > 3 && !g.p.bag
        ? 'Walk over the logs to pick them up'
        : g.p.bag
          ? 'Carry the logs to the platform by the train'
          : g.pile + g.train.load > 0
            ? `The train takes them to town. ${touch.on ? 'Tap' : 'Press'} ${keyB.name(2)} to send it now`
            : ''
      : '';
  const n = Object.keys(BUILDS).find((t) => g.can(t) && !has(t));
  if (n)
    return g.money >= g.buildCost(n)
      ? f
        ? `You can build a ${BUILDS[n].name}. ${touch.on ? 'Tap Town' : 'Press Tab'} to go to town`
        : `Pick the ${BUILDS[n].name} below and place it`
      : `Next: a ${BUILDS[n].name} for ${money(g.buildCost(n))}. ${has('shop') ? 'Chop, make and sell' : 'Sell logs in town to get money'}`;
  if (f && !g.ups.crew && g.money >= g.upCost('crew')) return 'You can hire a worker. They chop while you are in town';
  if (!f && g.money < 30 && g.goods.log > 40 && g.order < 3)
    return 'You can sell raw logs, but planks and chairs pay much better';
  return '';
}
function hud() {
  set($('cash'), money(g.money));
  const inc = g.income;
  set($('inc'), inc > 0.05 ? money(inc) + ' per second' : '');
  set($('lvt'), (g.prestige ? 'Level ' : 'Chopping level ') + g.lv);
  $('me').classList.toggle('has', g.prestige > 0);
  if ($('bdg').dataset.n !== String(g.prestige)) {
    $('bdg').dataset.n = g.prestige;
    $('bdg').innerHTML = g.prestige ? badge(g.prestige) : '';
  }
  $('again').hidden = !g.canPrestige;
  $('xpb').style.width = Math.min(1, g.xp / g.xpNeed) * 100 + '%';
  $('low').hidden = !!tool;
  $('stop').hidden = !tool || !touch.on;
  const N = Object.entries(g.need),
    key = g.order + ':' + N.length;
  if ($('need').dataset.k !== key) {
    $('need').dataset.k = key;
    $('need').replaceChildren(...N.map(([k]) => el('div', '', img(k) + '<span></span>')));
  }
  set($('on'), `Order ${g.order + 1}`);
  set($('op'), `Pays ${money(g.pay)}`);
  N.forEach(([k, n], i) => {
    const e = $('need').children[i],
      h = Math.floor(g.goods[k] + 1e-9);
    set(e.lastChild, `${fmt(Math.min(h, n))} / ${fmt(n)} ${GOODS[k].name.toLowerCase()}`);
    e.className = h >= n ? 'ok' : '';
  });
  $('del').disabled = !g.ready;
  $('order').classList.toggle('ready', g.ready);
  set($('hint'), hint());
  if (area === 'forest') {
    for (const k in UPS) {
      const b = upB[k],
        c = g.upCost(k),
        top = g.ups[k] >= (UPS[k].max || 1e9);
      set(b.children[2], UPS[k].text(g.ups[k], g));
      set(b.children[3], top ? 'Max' : money(c));
      b.classList.toggle('can', !top && g.money >= c);
    }
    FORESTS.forEach((F, i) => {
      const b = foB[i];
      b.hidden = i > g.open + 1;
      set(b.children[0], F.name);
      set(
        b.children[1],
        i === g.forest
          ? `${logs(g.logs(i))} logs a tree. You are here`
          : i <= g.open
            ? `${logs(g.logs(i))} logs a tree`
            : `${logs(g.logs(i))} logs a tree. Opens for ${money(F.cost)}`,
      );
      b.classList.toggle('here', i === g.forest);
      b.classList.toggle('can', i > g.open && g.money >= F.cost);
    });
    set(
      $('send'),
      g.train.at === 'forest' ? (touch.on ? 'Send train' : `Send train (${keyB.name(2)})`) : 'Train is away',
    );
    $('send').disabled = g.train.at !== 'forest' || g.pile + g.train.load <= 0;
  } else {
    for (const k in buB) {
      const r = BUILDS[k],
        b = buB[k],
        ok = !r || g.can(k);
      b.classList.toggle('locked', !ok);
      set(b.children[3], ok ? money(r ? g.buildCost(k) : ROAD) : `After order ${r.after}`);
      b.classList.toggle('can', ok && g.money >= (r ? g.buildCost(k) : ROAD));
      b.classList.toggle('sel', tool?.t === k && !tool.move);
    }
    const shop = g.builds.some((b) => b.t === 'shop'),
      seen = Object.keys(GOODS).filter(
        (k) => k === 'log' || g.goods[k] >= 1 || g.need[k] || g.builds.some((b) => BUILDS[b.t].out === k),
      );
    for (const k in GOODS) {
      const d = maB[k],
        n = Math.floor(g.goods[k] + 1e-9);
      d.hidden = !seen.includes(k);
      set(d.children[2], fmt(n));
      set(d.children[3], `Sell ${money(g.price(k) * n)}`);
      d.children[3].disabled = !n;
      set(d.children[1], `${GOODS[k].name}, ${money(g.price(k))} each`);
      d.children[4].hidden = !shop;
      d.children[4].setAttribute('aria-pressed', g.auto[k]);
    }
    set(
      $('mnote'),
      shop ? 'The shop sells the green Auto goods, but keeps what your order needs.' : 'A shop will sell for you.',
    );
  }
  const b = card;
  $('card').hidden = !b;
  if (b) {
    const r = BUILDS[b.t],
      n = 2 ** (b.l - 1),
      sp = g.speed(b),
      c = g.levelCost(b),
      rt = r.sells ? r.sells * n * sp : (n * sp) / r.time;
    set($('ct'), `${r.name}, level ${b.l}`);
    set($('cr'), r.sells ? `Sells ${fmt(rt)} things per second` : recipe(r, n));
    set($('cs'), r.sells ? '' : `${fmt(rt * 60)} per minute` + (b.k ? '' : '. Waiting for material'));
    set($('cp'), g.onRoad(b) ? 'Next to a road: 25% faster' : 'Not next to a road');
    set($('cu'), `Double it for ${money(c)}`);
    $('cu').disabled = g.money < c;
    const e = $('card'),
      z = touch.fit,
      x = ((GX + b.x * TILE + 52 - view.x) * S) / z,
      y = ((GY + b.y * TILE - 10 - view.y) * S) / z,
      w = e.offsetWidth;
    e.style.left = (x + w > innerWidth / z - 320 ? Math.max(8, x - w - (56 * S) / z) : x) + 'px';
    e.style.top =
      clamp(y, touch.on ? 12 : 70, innerHeight / z - e.offsetHeight - (touch.on ? $('low').offsetHeight + 24 : 130)) +
      'px';
  }
}
let offer = [],
  lockT = 0;
function showPick() {
  offer = g.offer();
  lockT = performance.now() + 350;
  keys.clear();
  mouse.down = false;
  $('cards').replaceChildren(
    ...offer.map((q, i) => {
      const l = g.skills[q.id],
        b = el(
          'button',
          '',
          `<b>${q.name}</b><i>${l ? `Level ${l} to ${l + 1}` : 'New skill'}</i><span>${q.text(l + 1)}</span><kbd>Press ${i + 1}</kbd>`,
        );
      b.onclick = () => choose(i);
      return b;
    }),
  );
  $('pick').hidden = false;
}
function choose(i) {
  if ($('pick').hidden || !offer[i] || performance.now() < lockT) return;
  g.learn(offer[i].id);
  sfx.buy();
  $('pick').hidden = true;
  store();
  hud();
}
function list() {
  const o = SKILLS.filter((q) => g.skills[q.id]);
  $('psk').innerHTML = o.length
    ? o.map((q) => `<li><b>${q.name} ${g.skills[q.id]}</b>${q.text(g.skills[q.id])}</li>`).join('')
    : '<li>None yet. Chop trees to level up and pick one.</li>';
}
function askAgain() {
  if (!g.canPrestige) return;
  const n = g.prestige + 1;
  keys.clear();
  mouse.down = false;
  tool = card = null;
  $('ptop').innerHTML = `${badge(n)}<h1>Prestige ${n}</h1>`;
  set(
    $('pwhat'),
    `Start over with your skills. Every tree will give ${times(PRESTIGE.more ** n)} times the logs` +
      (g.prestige ? `. Now it is ${times(g.more)}.` : '.'),
  );
  set($('pyes'), `Yes, start prestige ${n}`);
  lockT = performance.now() + 500;
  $('pres').hidden = false;
  $('pno').focus({ preventScroll: true });
}
function begin() {
  soundOn();
  $('menu').hidden = $('pause').hidden = true;
  $('hud').hidden = false;
  document.body.dataset.area = area;
  if (!playing) {
    playing = true;
    size();
    cam.f = 0;
    const away = saved?.at ? (Date.now() - saved.at) / 1000 : 0;
    saved = null;
    if (away > 60 && g.ups.crew) {
      const r = g.skip(away);
      if (r.time > 60)
        banner(
          'Welcome back',
          `Your workers kept going for ${Math.round(r.time / 60)} min` +
            (r.money >= 1 ? ` and earned ${money(r.money)}` : ''),
        );
    }
  }
  begun = true;
  uiT = 0;
  hud();
}
function pause() {
  if (!playing || open()) return;
  keys.clear();
  mouse.down = false;
  tool = null;
  list();
  $('pline').hidden = !g.prestige;
  $('pline').innerHTML =
    `${badge(g.prestige)}<span>Prestige ${g.prestige}. Every tree gives ${times(g.more)} times the logs.</span>`;
  $('pagain').hidden = !g.canPrestige;
  $('pause').hidden = false;
  $('resume').focus();
  store();
}
function settings(v) {
  $('set').hidden = !v;
  keyB.close();
  erase = 0;
  set($('wipe'), 'Erase my save');
  if (v) $('sback').focus({ preventScroll: true });
}
const keyB = new Binds({
  store: 'kirves-buttons',
  actions: ['Chop', 'Run', 'Send train'],
  def: ['Mouse0', 'ShiftLeft', 'Space'],
  keys,
  list: $('binds'),
  note: $('bnote'),
  reset: $('breset'),
  button: 'g',
});
music({ game: 'axe', track: 'lofi', el: $('music'), button: 'g' });
function showOpt() {
  $('shk').checked = opt.shake;
}
showOpt();
volume({
  game: 'axe',
  old: opt.vol === 70 ? undefined : opt.vol, // 70 was the old default
  el: $('volume'),
  apply: setVolume,
  test: () => {
    soundOn();
    sfx.chop();
  },
});
$('shk').onchange = () => {
  opt.shake = $('shk').checked;
  store();
};
$('go').onclick = $('resume').onclick = begin;
set($('go'), begun ? 'Continue' : 'Play');
document.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => settings(true)));
$('sback').onclick = () => settings(false);
document.querySelectorAll('[data-all]').forEach(
  (b) =>
    (b.onclick = () => {
      store();
      location.href = 'index.html';
    }),
);
document.querySelectorAll('[data-tickets]').forEach(
  (b) =>
    (b.onclick = () => {
      store();
      location.href = 'tickets.html';
    }),
);
// orders of this prestige. The list takes at most 100 of them
const best = () => ({ main: withPrestige(g.prestige, Math.min(100, g.order)) });
leaderboard({
  game: 'axe',
  title: 'Kirves Incremental',
  buttons: document.querySelectorAll('[data-scores]'),
  calm: () => (!$('menu').hidden || !$('pause').hidden) && $('set').hidden && $('pres').hidden,
  best,
});
$('wipe').onclick = () => {
  if (!erase) {
    erase = 1;
    set($('wipe'), 'Sure? This cannot be undone');
    return;
  }
  begun = false;
  localStorage.removeItem(KEY);
  location.reload();
};
$('again').onclick = $('pagain').onclick = askAgain;
$('pno').onclick = () => ($('pres').hidden = true);
$('pyes').onclick = () => performance.now() > lockT && again();
$('stop').onclick = () => {
  tool = card = null;
  hud();
};
$('swap').onclick = () => go(area === 'forest' ? 'town' : 'forest');
$('esc').onclick = pause;
$('send').onclick = () => {
  g.call() ? 0 : sfx.no();
};
$('del').onclick = () => {
  if (!g.deliver()) sfx.no();
  else {
    events(g, true);
    hud();
    store();
  }
};
$('cu').onclick = () => {
  if (card && g.raise(card)) {
    sfx.build();
    float('town', GX + card.x * TILE + 24, GY + card.y * TILE - 8, 'Level ' + card.l, '#ffd84a', 1.3);
  } else sfx.no();
  hud();
};
$('cm').onclick = () => {
  tool = { t: card.t, move: card };
  card = null;
  hud();
};
$('cx').onclick = () => {
  card = null;
  hud();
};
let sure = null;
$('cd').onclick = () => {
  if (sure !== card) {
    sure = card;
    set($('cd'), 'Sure? You get half back');
    return;
  }
  const v = g.remove(card);
  sfx.cash();
  float('town', GX + card.x * TILE + 24, GY + card.y * TILE, '+' + money(v), '#ffd84a');
  card = sure = null;
  set($('cd'), 'Tear down');
  hud();
};
// ---------- buttons ----------
function press(c) {
  if (area === 'forest' && keyB.of(c) === 2) {
    if (!g.call()) sfx.no();
    return;
  }
  keys.add(c);
}
let from = null,
  tapped = null; // a finger went down on this piece of road
function build() {
  if (!tool) return;
  if (tool.t === 'road') {
    const c = cell(false),
      a = from || c,
      n = Math.max(1, Math.abs(c.x - a.x) * 2, Math.abs(c.y - a.y) * 2);
    let ok = false;
    for (let i = 0; i <= n; i++)
      ok = g.road(Math.round(a.x + ((c.x - a.x) * i) / n), Math.round(a.y + ((c.y - a.y) * i) / n)) || ok;
    from = c;
    if (ok) sfx.build();
    return;
  }
  const c = cell(true);
  if (tool.move) {
    if (g.move(tool.move, c.x, c.y)) {
      sfx.build();
      card = tool.move;
      tool = null;
    } else sfx.no();
  } else {
    const b = g.place(tool.t, c.x, c.y);
    if (b) {
      sfx.build();
      for (let i = 0; i < 14; i++)
        puff('town', GX + b.x * TILE + 24 + R(24), GY + b.y * TILE + 40 + R(8), '#cbb793', 4);
      if (g.money < g.buildCost(tool.t)) tool = null;
      store();
    } else sfx.no();
  }
  hud();
}
touchControls({
  canvas,
  playing: () => playing && !open(),
  stick: () => area === 'forest',
  buttons: [{ name: 'Chop', code: 'Digit1' }],
  run: 'Digit2',
  height: 600,
  lift: 58,
  changed() {
    keyB.draw();
    size();
  },
});
// how high the strip at the bottom is, so that the rest can stay above it
new ResizeObserver(() => $('hud').style.setProperty('--low', $('low').offsetHeight + 'px')).observe($('low'));
touchAsMouse(canvas, () => playing && !open() && area === 'town');
canvas.addEventListener('mousedown', (e) => {
  if (!playing || open()) return;
  if (e.button === 1) e.preventDefault();
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (area === 'forest') return press('Mouse' + e.button);
  if (e.button === 2) {
    if (tool?.t === 'road') {
      const c = cell(false);
      if (g.unroad(c.x, c.y)) {
        sfx.no();
        return;
      }
    }
    tool = card = null;
    hud();
    return;
  }
  if (e.button) return;
  mouse.down = true;
  from = null;
  if (touch.on && tool?.t === 'road') {
    const c = cell(false);
    tapped = g.hasRoad(c.x, c.y) ? c : null;
  }
  if (tool) return build();
  const x = (view.x + e.clientX / S - GX) / TILE,
    y = (view.y + e.clientY / S - GY) / TILE;
  card = g.builds.find((b) => x >= b.x && x < b.x + 2 && y >= b.y - 0.5 && y < b.y + 2) || null;
  sure = null;
  set($('cd'), 'Tear down');
  hud();
});
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (mouse.down && tool?.t === 'road' && area === 'town') build();
});
addEventListener('mouseup', (e) => {
  if (tapped && tool?.t === 'road') {
    const c = cell(false);
    if (c.x === tapped.x && c.y === tapped.y && g.unroad(c.x, c.y)) sfx.no();
  }
  tapped = null;
  mouse.down = false;
  keys.delete('Mouse' + e.button);
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => {
  keys.clear();
  mouse.down = false;
});
addEventListener('keydown', (e) => {
  if (!$('set').hidden) {
    if (e.code === 'Escape') settings(false);
    return;
  }
  if (!$('pick').hidden) {
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0 && !e.repeat) choose(i);
    if (e.code === 'Tab') e.preventDefault();
    return;
  }
  if (!$('pres').hidden) {
    if (e.code === 'Escape' && !e.repeat) $('pres').hidden = true;
    return;
  }
  if (!$('pause').hidden) {
    if (e.code === 'Escape' && !e.repeat) begin();
    return;
  }
  if (show) return e.preventDefault();
  if (!playing || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Tab') {
    e.preventDefault();
    if (!e.repeat) go(area === 'forest' ? 'town' : 'forest');
    return;
  }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (tool || card) {
      tool = card = null;
      hud();
    } else pause();
    return;
  }
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') return $('del').click();
  press(same(e.code));
});
addEventListener('keyup', (e) => keys.delete(same(e.code)));
document.addEventListener('focusin', (e) => {
  if (playing && !open() && e.target.tagName === 'BUTTON') e.target.blur();
}); // so Space never presses the last button again
let hid = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hid = Date.now();
    store();
  } else if (hid && playing && !open()) {
    const s = (Date.now() - hid) / 1000;
    if (s > 5 && g.ups.crew) g.skip(s);
    hid = 0;
  }
});
addEventListener('pagehide', store);
window.__axe = {
  get g() {
    return g;
  },
  demo,
  best,
  get show() {
    return show;
  },
  frame,
  keys,
  mouse,
  view,
  musicState,
  volumeState,
  keyB,
  go,
  get area() {
    return area;
  },
  get tool() {
    return tool;
  },
  hold: (v) => {
    hold = v;
  },
  bot: (v) => {
    auto = v ? new Bot(1) : null;
  },
  load: (o) => {
    g = new Core(o);
    uiT = 0;
    cam.f = 0;
  },
};
requestAnimationFrame(tick);
