import { Core, AREA, FW, FH, HP, LEVEL, RISE, REACH, HALF, SOLIDS } from './core.js';
import * as art from './art.js';
import { bot } from './bot.js';
import { sfx, start as soundOn, setVolume } from './sound.js';
import { music } from '../music.js';
const KEY = 'jones-survivors',
  VERSION = '0.01',
  $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  set = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  },
  calm = matchMedia('(prefers-reduced-motion: reduce)');
const save = { best: 0, wins: 0, runs: 0, vol: 70 };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  for (const k in save) if (Number.isFinite(s?.[k]) && s[k] >= 0) save[k] = s[k];
} catch {
  /* a new player */
}
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* storage may be blocked */
  }
};
$('card').querySelector('.ver').textContent = 'v' + VERSION;

// mode: menu (a demo plays behind it), play, pause, over
let mode = 'menu',
  g = new Core(5),
  clock = 0,
  shake = 0,
  ouch = 0,
  swing = null,
  overIn = 0,
  sayT = 0,
  bits = [],
  puffs = [];
const keys = new Set(),
  farm = art.farm();

// ---------- view: the picture is small and the browser blows it up, so pixels stay pixels ----------
const canvas = $('view'),
  bx = canvas.getContext('2d', { alpha: false, willReadFrequently: true }),
  cam = { x: g.p.x, y: g.p.y };
let W, H;
function size() {
  let S = Math.max(2, Math.round(Math.min(innerWidth / 440, innerHeight / 250)));
  // a very big screen must not see past the farm
  while (Math.ceil(innerWidth / S) > FW || Math.ceil(innerHeight / S) > FH) S++;
  W = Math.ceil(innerWidth / S);
  H = Math.ceil(innerHeight / S);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = W * S + 'px';
  canvas.style.height = H * S + 'px';
  bx.imageSmoothingEnabled = false;
}
addEventListener('resize', size);
size();

// ---------- the signs on top ----------
const hearts = Array.from({ length: HP }, () => {
  const i = new Image();
  i.alt = '';
  $('hearts').append(i);
  return i;
});
const RED = art.heart.toDataURL(),
  GREY = art.heartGrey.toDataURL();
let shown = -1,
  late = false;
function hud() {
  // the page is only touched when something changed: that is slow without a graphics card
  const p = g.p;
  set($('kills'), `Goblins ${g.kills}`);
  const left = Math.ceil(g.left);
  set($('time'), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  if (late !== left <= 10) $('time').classList.toggle('late', (late = left <= 10));
  if (shown !== p.hp) {
    hearts.forEach((e, i) => {
      e.src = i < p.hp ? RED : GREY;
      e.className = i >= p.hp && i < shown ? 'hit' : '';
    });
    $('hearts').setAttribute('aria-label', `${p.hp} of ${HP} hearts`);
    shown = p.hp;
  }
}
function say(t, s = 2) {
  set($('say'), t);
  $('say').hidden = false;
  sayT = s;
}
function card(title, text, go, again) {
  set($('title'), title);
  set($('text'), text);
  set($('go'), go);
  $('again').hidden = !again;
  $('cover').hidden = false;
  $('go').focus();
}
function menu() {
  mode = 'menu';
  $('hud').hidden = true;
  card(
    "Jone's Survivors",
    'The goblins found your farm, and all they want is a hug. A hug costs you a heart. Stay alive for one minute.' +
      (save.runs ? ` Your best: ${save.best} goblins.` : ''),
    'Play',
  );
}
function play() {
  soundOn();
  g = new Core((Math.random() * 2 ** 31) | 0);
  Object.assign(cam, { x: g.p.x, y: g.p.y });
  keys.clear();
  bits = [];
  puffs = [];
  swing = null;
  shake = ouch = overIn = 0;
  shown = -1;
  mode = 'play';
  $('cover').hidden = true;
  $('hud').hidden = false;
  $('go').blur();
  say('Here they come!');
}
function pause() {
  if (mode !== 'play' || g.state !== 'play') return;
  mode = 'pause';
  keys.clear();
  card('Paused', `${Math.ceil(g.left)} seconds left.`, 'Continue', true);
}
function resume() {
  mode = 'play';
  $('cover').hidden = true;
  $('go').blur();
}
function over() {
  mode = 'over';
  const won = g.state === 'won',
    record = g.kills > save.best;
  save.runs++;
  save.wins += won;
  save.best = Math.max(save.best, g.kills);
  store();
  const best = record ? 'That is your new best!' : `Your best is ${save.best}.`;
  won
    ? card('You survived!', `${g.kills} goblins beaten and ${g.p.hp} of ${HP} hearts left. ${best}`, 'Play again')
    : card(
        'Hugged to pieces',
        `You lasted ${Math.floor(g.t)} of ${LEVEL} seconds and beat ${g.kills} goblins. ${best}`,
        'Try again',
      );
}

// ---------- what happens on the screen when something happens in the game ----------
const R = (n) => (Math.random() - 0.5) * 2 * n;
function burst(x, y, colors, n, v, up = 30) {
  for (let i = 0; i < n && bits.length < 600; i++)
    bits.push({
      x,
      y,
      z: 6,
      vx: R(v),
      vy: R(v * 0.6),
      vz: up + Math.random() * up,
      t: 0.4 + Math.random() * 0.4,
      c: colors[i % colors.length],
    });
}
function events() {
  const live = mode === 'play';
  for (const e of g.events) {
    if (e.t === 'spawn') {
      burst(e.x, e.y, ['#8c4a28', '#c88c3c', '#6a3420'], 8, 26);
      if (live) sfx.spawn();
    } else if (e.t === 'swing') {
      swing = { a: e.a, t: 0 };
      if (live) sfx.swing();
    } else if (e.t === 'kill') {
      burst(e.x + Math.cos(e.a) * 4, e.y, ['#8ad04a', '#4f9a3c', '#d8f088'], 7, 50);
      puffs.push({ x: e.x, y: e.y - 7, t: 0 });
      if (live) sfx.kill();
    } else if (e.t === 'hug') {
      burst(g.p.x, g.p.y, ['#f43c48', '#ffc0b8'], 14, 60, 45);
      if (live) {
        ouch = 1;
        shake = calm.matches ? 0 : 5;
        sfx.hug();
      }
    } else if (e.t === 'won') {
      for (const q of g.gobs) {
        puffs.push({ x: q.x, y: q.y - 7, t: -Math.random() * 0.5 });
        burst(q.x, q.y, ['#8ad04a', '#d8f088'], 2, 30);
      }
      g.gobs = [];
      if (live) {
        sfx.won();
        say('You did it!');
      }
    } else if (e.t === 'lost' && live) sfx.lost();
  }
  g.events.length = 0;
}

// ---------- drawing ----------
function draw() {
  const p = g.p,
    tx = clamp(p.x, W / 2, FW - W / 2),
    ty = clamp(p.y - 6, H / 2, FH - H / 2);
  cam.x = clamp(cam.x + (tx - cam.x) * 0.14, W / 2, FW - W / 2);
  cam.y = clamp(cam.y + (ty - cam.y) * 0.14, H / 2, FH - H / 2);
  const ox = Math.round(cam.x - W / 2 + R(shake)),
    oy = Math.round(cam.y - H / 2 + R(shake));
  bx.setTransform(1, 0, 0, 1, 0, 0);
  bx.fillStyle = '#2f6a34';
  bx.fillRect(0, 0, W, H);
  bx.translate(-ox, -oy);
  bx.drawImage(farm, 0, 0);
  // shadows
  bx.fillStyle = 'rgba(60,20,30,.32)';
  const shadow = (x, y, w) => {
    x = Math.round(x);
    y = Math.round(y);
    bx.fillRect(x - w, y - 1, w * 2, 3);
    bx.fillRect(x - w + 2, y - 2, w * 2 - 4, 5);
  };
  for (const q of g.gobs) if (q.age > RISE) shadow(q.x, q.y, 7);
  for (const s of SOLIDS) shadow(s.x, s.y, s.r + 2);
  shadow(p.x, p.y, 7);
  // everybody who stands lower on the screen stands in front, but a crowd must not hide the hero
  const low = (q) => (q === p ? q.y + 13 : q.y),
    all = [...g.gobs, ...SOLIDS, p].sort((a, b) => low(a) - low(b));
  for (const q of all) {
    if (q === p) hero();
    else if (q.kind) {
      const c = art.prop[q.kind],
        i = c[Math.floor(clock * 8 + q.x) % c.length];
      bx.drawImage(i, Math.round(q.x - i.width / 2), Math.round(q.y - i.height + 3));
    } else goblin(q);
  }
  if (g.state !== 'lost') blade();
  for (const b of bits) {
    bx.fillStyle = b.c;
    bx.fillRect(Math.round(b.x), Math.round(b.y - b.z), b.t > 0.25 ? 2 : 1, b.t > 0.25 ? 2 : 1);
  }
  for (const q of puffs) {
    if (q.t < 0) continue;
    const r = 3 + q.t * 22;
    bx.fillStyle = q.t < 0.08 ? '#fff' : '#f0e4c8';
    for (let i = 0; i < 6; i++) {
      const s = Math.max(1, Math.round(5 - q.t * 13));
      bx.fillRect(
        Math.round(q.x + Math.cos(i * 1.05) * r - s / 2),
        Math.round(q.y + Math.sin(i * 1.05) * r * 0.8 - s / 2),
        s,
        s,
      );
    }
  }
  // warm light around the torches
  bx.globalCompositeOperation = 'soft-light';
  for (const s of SOLIDS) {
    if (s.kind !== 'torch') continue;
    const r = 52 + Math.sin(clock * 9 + s.x) * 2,
      l = bx.createRadialGradient(s.x, s.y - 18, 4, s.x, s.y - 18, r);
    l.addColorStop(0, 'rgba(255,220,120,.75)');
    l.addColorStop(1, 'rgba(255,200,90,0)');
    bx.fillStyle = l;
    bx.fillRect(s.x - r, s.y - 18 - r, r * 2, r * 2);
  }
  bx.globalCompositeOperation = 'source-over';
  // red edges after a hug
  if (ouch > 0) {
    bx.setTransform(1, 0, 0, 1, 0, 0);
    bx.fillStyle = `rgba(208,24,48,${ouch * 0.16})`;
    for (let i = 0; i < 6; i++) {
      const w = (i + 1) * 5;
      bx.fillRect(0, 0, W, w);
      bx.fillRect(0, H - w, W, w);
      bx.fillRect(0, w, w, H - w * 2);
      bx.fillRect(W - w, w, w, H - w * 2);
    }
  }
}
function goblin(q) {
  q.look ??= (Math.random() * art.goblins.length) | 0;
  const f = Math.floor(q.walk) % 4,
    set = art.goblins[q.look],
    i = (q.near ? set.hug : set.walk)[q.dir][f],
    x = Math.round(q.x - art.GOW / 2),
    y = Math.round(q.y - art.GOH + 2);
  if (q.age >= RISE) return bx.drawImage(i, x, y);
  // climbing out of the ground
  const h = Math.max(1, Math.round((q.age / RISE) * (art.GOH - 2)));
  bx.fillStyle = '#6a3420';
  bx.fillRect(x + 4, y + art.GOH - 5, 16, 5);
  bx.fillStyle = '#3f1c18';
  bx.fillRect(x + 6, y + art.GOH - 4, 12, 3);
  bx.drawImage(i, 0, 0, art.GOW, h, x, y + art.GOH - 2 - h, art.GOW, h);
}
function hero() {
  const p = g.p,
    x = Math.round(p.x - art.HW / 2),
    y = Math.round(p.y - art.HH + 3);
  if (g.state === 'lost') {
    // lies down on the ground
    bx.save();
    bx.translate(Math.round(p.x), Math.round(p.y));
    bx.rotate(Math.PI / 2);
    bx.drawImage(art.hero.down[0], -14, -10);
    return bx.restore();
  }
  if (!(p.safe > 0 && Math.floor(clock * 14) % 2))
    bx.drawImage(art.hero[p.dir][p.moving ? Math.floor(p.walk) % 4 : 0], x, y);
}
const CUT = 0.2;
function blade() {
  if (!swing) return;
  const p = g.p,
    x = p.x,
    y = p.y - 8,
    k = clamp(swing.t / CUT, 0, 1),
    now = swing.a - HALF + HALF * 2 * (1 - (1 - k) ** 2),
    tail = Math.max(swing.a - HALF, now - 1.5);
  for (let a = tail; a < now; a += 0.025) {
    const v = (a - tail) / (now - tail || 1);
    for (let r = REACH - 1 - v * 13; r <= REACH; r++) {
      bx.fillStyle = r > REACH - 3 ? `rgba(255,255,255,${v})` : `rgba(190,226,255,${v * 0.6})`;
      bx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
  }
  bx.save();
  bx.translate(Math.round(x), Math.round(y));
  bx.rotate(now);
  bx.drawImage(art.sword, 6, -4);
  bx.restore();
}

// ---------- the loop ----------
const on = (...c) => c.some((k) => keys.has(k)),
  walk = () => ({
    mx: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
    my: on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'),
  });
let before = performance.now(),
  rest = 0;
function frame(now) {
  requestAnimationFrame(frame);
  rest = Math.min(0.1, rest + Math.max(0, now - before) / 1000);
  before = now;
  let moved = false;
  while (rest >= 1 / 60) {
    rest -= 1 / 60;
    if (mode !== 'pause') tick(1 / 60);
    moved = true;
  }
  if (!moved) return;
  draw();
  if (mode !== 'menu') hud();
}
function tick(dt) {
  clock += dt;
  if (mode === 'menu') {
    g.step(dt, bot(g));
    if (g.state !== 'play') g = new Core((Math.random() * 1e9) | 0);
  } else g.step(dt, walk());
  events();
  if (swing && (swing.t += dt) > CUT) swing = null;
  shake = Math.max(0, shake - dt * 14);
  ouch = Math.max(0, ouch - dt * 2.4);
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true;
  for (const b of bits) {
    b.t -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vz -= 190 * dt;
    b.z = Math.max(0, b.z + b.vz * dt);
  }
  bits = bits.filter((b) => b.t > 0);
  for (const q of puffs) q.t += dt;
  puffs = puffs.filter((q) => q.t < 0.32);
  if (mode === 'play' && g.state !== 'play' && (overIn += dt) > 1.4) over();
}

// ---------- buttons ----------
$('go').onclick = () => (mode === 'pause' ? resume() : play());
$('again').onclick = play;
$('home').onclick = () => (location.href = 'index.html');
$('vol').value = save.vol;
$('vol').oninput = () => {
  save.vol = +$('vol').value;
  setVolume(save.vol / 100);
  set($('volout'), save.vol + '%');
  store();
};
setVolume(save.vol / 100);
set($('volout'), save.vol + '%');
music({ game: 'survivors', track: 'drums', el: $('music') });
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) return mode === 'pause' ? resume() : pause();
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(Key[WASD]|Arrow)/.test(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
menu();
requestAnimationFrame(frame);
// for testing in the browser console
window.__survivors = {
  get g() {
    return g;
  },
  get mode() {
    return mode;
  },
  tick,
  draw: () => (draw(), hud()),
  bot,
  keys,
  AREA,
};
