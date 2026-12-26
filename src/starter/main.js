// Drawing, sound and input. The rules are in core.js.
import game from './game.json';
import { FRESH, Game, H, W } from './core.js';
import { menus } from '../shared/menus.js';
import { Save } from '../shared/save.js';
import { makeSound } from '../shared/sound.js';

const save = new Save({ id: game.id, fresh: FRESH, version: 1 });
const g = new Game(save.load());

const sound = makeSound(),
  sfx = {
    swing: () => sound.ready('swing', 60) && sound.noise({ from: 900, to: 300, time: 0.12, volume: 0.15 }),
    break: () => {
      if (!sound.ready('break', 35)) return;
      const f = 700 + Math.random() * 500;
      sound.tone({ from: f, to: f * 1.5, time: 0.14, volume: 0.22, type: 'triangle' });
      sound.noise({ from: 5000, time: 0.08, volume: 0.2, type: 'bandpass' });
    },
    level: () =>
      sound.ready('level', 200) &&
      [523, 659, 784].forEach((f, i) => sound.tone({ from: f, time: 0.2, volume: 0.22, wait: i * 0.08 })),
    field: () =>
      sound.ready('field', 200) &&
      [392, 523, 659, 1047].forEach((f, i) => sound.tone({ from: f, time: 0.35, volume: 0.25, wait: i * 0.1 })),
  };

// ---------- picture ----------
const canvas = document.getElementById('view'),
  c = canvas.getContext('2d'),
  bits = [],
  rings = [];
let scale = 1,
  banner = 0;
function size() {
  const d = Math.min(devicePixelRatio, 2);
  canvas.width = innerWidth * d;
  canvas.height = innerHeight * d;
  scale = Math.min(canvas.width / W, canvas.height / H);
}
addEventListener('resize', size);
size();

function draw(dt) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#10151a';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  c.fillStyle = '#18232a';
  c.fillRect(0, 50, W, H - 50);
  for (const q of g.crystals) {
    const r = q.r * (0.65 + 0.35 * (q.hp / q.max)) + q.flash * 4;
    c.fillStyle = q.flash > 0.4 ? '#ffffff' : q.r > 20 ? '#f0a35e' : '#5fd0b5';
    c.beginPath();
    c.moveTo(q.x, q.y - r * 1.3);
    c.lineTo(q.x + r * 0.8, q.y);
    c.lineTo(q.x, q.y + r * 1.3);
    c.lineTo(q.x - r * 0.8, q.y);
    c.fill();
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const o = rings[i];
    if ((o.t += dt * 5) >= 1) {
      rings.splice(i, 1);
      continue;
    }
    c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - o.t)})`;
    c.lineWidth = 8 * (1 - o.t) + 1;
    c.beginPath();
    c.arc(o.x, o.y, o.r * (0.4 + 0.6 * o.t), 0, 7);
    c.stroke();
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const o = bits[i];
    if ((o.t += dt * 1.8) >= 1) {
      bits.splice(i, 1);
      continue;
    }
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    c.globalAlpha = 1 - o.t;
    c.fillStyle = o.colour;
    c.fillRect(o.x - 3, o.y - 3, 6, 6);
  }
  c.globalAlpha = 1;
  c.fillStyle = '#ffd24a';
  c.beginPath();
  c.arc(g.p.x, g.p.y, 16, 0, 7);
  c.fill();

  // numbers on top
  c.font = '700 22px Bahnschrift, "Segoe UI", sans-serif';
  c.fillStyle = '#f4f2ec';
  c.fillText(`Field ${g.field}`, 20, 33);
  c.fillText(`${g.broken} / ${g.goal} crystals`, 140, 33);
  c.fillText(`Money ${Math.floor(g.money).toLocaleString('en')}`, 380, 33);
  c.fillText(`Level ${g.lv}`, W - 400, 33);
  c.fillStyle = '#323d45';
  c.fillRect(W - 300, 18, 280, 16);
  c.fillStyle = '#5fd0b5';
  c.fillRect(W - 300, 18, 280 * Math.min(1, g.xp / g.need), 16);
  if (banner > 0) {
    banner -= dt;
    c.globalAlpha = Math.min(1, banner);
    c.font = '700 64px Bahnschrift, "Segoe UI", sans-serif';
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.fillText(`Field ${g.field}`, W / 2, H / 2 - 60);
    c.textAlign = 'left';
    c.globalAlpha = 1;
  }
}

function show(e) {
  sfx[e.type]?.();
  if (e.type === 'swing') rings.push({ x: e.x, y: e.y, r: e.r, t: 0 });
  if (e.type === 'field') banner = 2;
  if (e.type === 'break' && bits.length < 400)
    for (let i = 0; i < e.r / 2; i++) {
      const a = Math.random() * 7,
        v = 60 + Math.random() * 220;
      const colour = e.r > 20 ? '#f0a35e' : '#5fd0b5';
      bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: Math.random() * 0.3, colour });
    }
}

// ---------- everything together ----------
const ui = menus({
  game,
  save,
  data: () => g.save(),
  note: () => `Field ${g.field}, ${g.perks.total} skill level${g.perks.total === 1 ? '' : 's'}`,
  best: () => ({ main: g.field }),
  walks: true,
  actions: [{ name: 'Hit', button: 'Mouse0', help: 'Hold to hit the crystals around you' }],
  sound,
  test: sfx.break,
  perks: () => g.perks,
  frame(dt, playing) {
    if (playing) g.step(dt, { walk: ui.walk(), hitting: ui.on(0) });
    g.events.splice(0).forEach(show);
    draw(dt);
  },
});
window.__game = { g, ui, save }; // for trying things in the browser console
