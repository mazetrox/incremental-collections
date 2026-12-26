import { Core, AREA, FW, FH, HEROES, RISE, SOLIDS, need, skill } from './core.js';
import * as art from './art.js';
import { bot } from './bot.js';
import { sfx, start as soundOn, setVolume } from './sound.js';
import { music } from '../music.js';
import { volume, volumeState } from '../volume.js';
import { touch, touchControls } from '../touch.js';
const KEY = 'jones-survivors',
  VERSION = '0.09',
  $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  set = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  },
  calm = matchMedia('(prefers-reduced-motion: reduce)');
// best: goblins, time: seconds. wins is from the time when a round ended after a minute or two
// vol is the sound volume from before 0.07, now it is in volume.js
const save = { best: 0, time: 0, wins: 0, runs: 0, vol: 70 };
let who = 'sword';
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (HEROES.includes(s?.who)) who = s.who;
  for (const k in save) if (Number.isFinite(s?.[k]) && s[k] >= 0) save[k] = s[k];
} catch {
  /* a new player */
}
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...save, who }));
  } catch {
    /* storage may be blocked */
  }
};
$('card').querySelector('.ver').textContent = 'v' + VERSION;

// mode: menu (a demo plays behind it), play, pick (choosing an upgrade), pause, over
let mode = 'menu',
  g = new Core(5, who),
  clock = 0,
  shake = 0,
  ouch = 0,
  swing = null,
  shot = null,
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
const hearts = [];
const RED = art.heart.toDataURL(),
  GREY = art.heartGrey.toDataURL(),
  urls = (o) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, c.toDataURL()])),
  ICON = { sword: urls(art.icons), bow: urls({ ...art.icons, ...art.bowIcons }) };
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let shown = '',
  bossHp = 0,
  gems = '';
function hud() {
  // the page is only touched when something changed: that is slow without a graphics card
  const p = g.p;
  set($('kills'), `Goblins ${g.kills}`);
  set($('time'), clockText(g.t));
  // one bar for all bosses together; each one also has a small bar over the head
  const b = g.bosses,
    sum = (k) => b.reduce((a, q) => a + q[k], 0),
    full = b.length ? sum('hp') / sum('full') : 0;
  if (bossHp !== full) {
    if (!bossHp !== !full) {
      $('boss').hidden = !full;
      $('time').classList.toggle('late', !!full);
    }
    bossHp = full;
    $('bossfill').style.width = full * 100 + '%';
    if (full)
      set($('bosses'), b.length > 1 ? `${b.length} bosses` : b[0].boss === 'purple' ? 'Purple giant' : 'Axe boss');
  }
  const now = p.hp + '/' + g.hearts;
  if (shown !== now) {
    const before = parseInt(shown) || 0;
    while (hearts.length < g.hearts) {
      const i = new Image();
      i.alt = '';
      $('hearts').append(i);
      hearts.push(i);
    }
    hearts.forEach((e, i) => {
      e.src = i < p.hp ? RED : GREY;
      e.className = i >= p.hp && i < before ? 'hit' : '';
    });
    $('hearts').setAttribute('aria-label', `${p.hp} of ${g.hearts} hearts`);
    shown = now;
  }
  const have = g.xp + '/' + need(g.lv);
  if (gems !== g.lv + ' ' + have) {
    gems = g.lv + ' ' + have;
    set($('lv'), 'Level ' + g.lv);
    set($('xp'), have);
    $('fill').style.width = (g.xp / need(g.lv)) * 100 + '%';
  }
}
function say(t, s = 2) {
  set($('say'), t);
  $('say').hidden = false;
  sayT = s;
}
// ---------- choosing a hero ----------
const ABOUT = {
  sword: ['Male', 'Sword. Hits everything close in one big swing.'],
  bow: ['Female', 'Bow. Shoots goblins from far away.'],
};
// the hero with the weapon, for the button
const portrait = (k) =>
  art
    .mk(34, 32, (x) => {
      x.drawImage(art.heroes[k].down[0], 5, 3);
      if (k === 'bow') x.drawImage(art.bow[0], 18, 7);
      else {
        x.translate(23, 24);
        x.rotate(-1.2);
        x.drawImage(art.sword, -4, -4, 24, 9);
      }
    })
    .toDataURL();
$('heroes').innerHTML = HEROES.map(
  (k) =>
    `<button type="button" data-hero="${k}"><img src="${portrait(k)}" alt=""><b>${ABOUT[k][0]}</b><span>${ABOUT[k][1]}</span></button>`,
).join('');
const showHero = () => {
  for (const b of $('heroes').children) b.setAttribute('aria-pressed', b.dataset.hero === who);
};
showHero();
$('heroes').onclick = (e) => {
  const b = e.target.closest('[data-hero]');
  if (!b || b.dataset.hero === who) return;
  who = b.dataset.hero;
  showHero();
  store();
  sfx.pick();
  // the demo behind the menu shows the chosen hero
  if (mode === 'menu') demo();
};
function demo() {
  g = new Core((Math.random() * 1e9) | 0, who);
  swing = shot = null;
}
function card(title, text, go, again) {
  $('heroes').hidden = !!again;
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
    'The goblins found your farm, and all they want is a hug. A hug costs you a heart. Every minute more bosses come, and one axe takes two hearts. How long can you stay alive?' +
      (save.time ? ` Your best: ${clockText(save.time)}.` : ''),
    'Play',
  );
}
function play() {
  soundOn();
  g = new Core((Math.random() * 2 ** 31) | 0, who);
  Object.assign(cam, { x: g.p.x, y: g.p.y });
  keys.clear();
  bits = [];
  puffs = [];
  swing = shot = null;
  shake = ouch = overIn = 0;
  shown = '';
  mode = 'play';
  $('cover').hidden = true;
  $('hud').hidden = false;
  $('go').blur();
  say('Here they come!');
}
// ---------- choosing an upgrade: the game waits ----------
function offer() {
  mode = 'pick';
  set($('up'), `Level ${g.lv - g.picks + 1}!`);
  $('offer').innerHTML = g.offer
    .map((k, i) => {
      const s = skill(k, g.who);
      return `<button type="button" data-skill="${k}"><img src="${ICON[g.who][k]}" alt=""><b>${s.name}</b><span>${s.about}</span><small><span class="no-touch">${i + 1} · </span>Has ${g.skills[k]} of ${s.max}</small></button>`;
    })
    .join('');
  $('pick').hidden = false;
  $('offer').firstChild.focus();
}
function choose(k) {
  if (mode !== 'pick' || !g.pick(k)) return;
  sfx.pick();
  mode = 'play';
  if (g.picks) return offer();
  $('pick').hidden = true;
  document.activeElement?.blur();
}
$('offer').onclick = (e) => {
  const b = e.target.closest('[data-skill]');
  if (b) choose(b.dataset.skill);
};
function pause() {
  if (mode !== 'play' || g.state !== 'play') return;
  mode = 'pause';
  keys.clear();
  card('Paused', `You have lasted ${clockText(g.t)}.`, 'Continue', true);
}
function resume() {
  mode = 'play';
  $('cover').hidden = true;
  $('go').blur();
}
let killer = 'hug';
function over() {
  mode = 'over';
  const record = Math.floor(g.t) > Math.floor(save.time);
  save.runs++;
  save.time = Math.max(save.time, g.t);
  save.best = Math.max(save.best, g.kills);
  store();
  card(
    killer === 'axe' ? 'An axe got you' : 'Hugged to pieces',
    `You lasted ${clockText(g.t)}, beat ${g.kills} goblins${g.beaten ? ` and ${g.beaten} boss${g.beaten === 1 ? '' : 'es'}` : ''}, and reached level ${g.lv}. ` +
      (record ? 'That is your new best time!' : `Your best time is ${clockText(save.time)}.`),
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
    } else if (e.t === 'shoot') {
      shot = { a: e.a, t: 0 };
      if (live) sfx.shoot();
    } else if (e.t === 'kill') {
      burst(e.x + Math.cos(e.a) * 4, e.y, ['#8ad04a', '#4f9a3c', '#d8f088'], 7, 50);
      puffs.push({ x: e.x, y: e.y - 7, t: 0 });
      if (live) sfx.kill();
    } else if (e.t === 'gem') {
      if (live) sfx.gem();
    } else if (e.t === 'level') {
      burst(g.p.x, g.p.y, ['#8fe0ff', '#2f8fe0', '#fff'], 18, 60, 50);
      if (live) sfx.level();
    } else if (e.t === 'hug') {
      burst(g.p.x, g.p.y, ['#f43c48', '#ffc0b8'], 14, 60, 45);
      if (live) {
        ouch = 1;
        shake = calm.matches ? 0 : 5;
        sfx.hug();
      }
    } else if (e.t === 'boss') {
      burst(e.x, e.y, ['#8c4a28', '#c88c3c', '#6a3420'], 40, 70, 60);
    } else if (e.t === 'wave') {
      if (live) {
        shake = calm.matches ? 0 : 5;
        sfx.boss();
        const n = e.red + e.purple;
        say(
          n === 1
            ? 'Here comes the axe boss!'
            : g.waves === 3
              ? 'Watch out for the purple giant!'
              : `${n} bosses are coming!`,
          2.5,
        );
      }
    } else if (e.t === 'throw') {
      if (live) sfx.throw();
    } else if (e.t === 'clang') {
      burst(e.x, e.y - 10, ['#fff', '#ffd850'], 4, 50, 40);
      if (live) sfx.clang();
    } else if (e.t === 'bossdown') {
      burst(e.x, e.y, ['#f0583c', '#b82c34', '#ffd850', '#fff'], 60, 110, 70);
      for (let i = 0; i < 8; i++) puffs.push({ x: e.x + R(20), y: e.y - 14 + R(18), t: -i * 0.05 });
      if (live) {
        shake = calm.matches ? 0 : 6;
        sfx.down();
        say(g.bosses.length ? `Boss beaten! ${g.bosses.length} left` : 'Boss beaten!', 2.5);
      }
    } else if (e.t === 'heal') {
      burst(g.p.x, g.p.y, ['#f43c48', '#ffc0b8', '#fff'], 14, 40, 50);
      if (live) sfx.heal();
    } else if (e.t === 'lost') {
      killer = e.by;
      if (live) sfx.lost();
    }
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
  for (const q of g.gobs) if (q.age > RISE) shadow(q.x, q.y, q.boss ? q.r + 3 : 7);
  for (const m of g.axes) shadow(m.x, m.y, 5);
  for (const s of SOLIDS) shadow(s.x, s.y, s.r + 2);
  shadow(p.x, p.y, 7);
  for (const m of g.gems) {
    if (m.x < ox - 9 || m.x > ox + W + 9 || m.y < oy - 9 || m.y > oy + H + 20) continue;
    const i = art.gem[Math.floor(clock * 4 + m.x) % 2],
      hop = m.t < 0.25 ? Math.sin((m.t / 0.25) * Math.PI) * 8 : 0;
    bx.drawImage(i, Math.round(m.x - 4), Math.round(m.y - 8 - hop));
  }
  for (const f of g.food) bx.drawImage(art.heart, Math.round(f.x - 6), Math.round(f.y - 14 + Math.sin(clock * 5) * 2));
  // everybody who stands lower on the screen stands in front, but a crowd must not hide the hero
  const low = (q) => (q === p ? q.y + 13 : q.y),
    all = [...g.gobs, ...SOLIDS, p].sort((a, b) => low(a) - low(b));
  for (const q of all) {
    if (q === p) farmer();
    else if (q.kind) {
      const c = art.prop[q.kind],
        i = c[Math.floor(clock * 8 + q.x) % c.length];
      bx.drawImage(i, Math.round(q.x - i.width / 2), Math.round(q.y - i.height + 3));
    } else q.boss ? theBoss(q) : goblin(q);
  }
  for (const m of g.axes) turned(art.axe, m.x, m.y - 12, m.t * 13 * (Math.cos(m.a) < 0 ? -1 : 1), -10, -10);
  for (const m of g.arrows) turned(art.arrow, m.x, m.y - 9, m.a, -10, -3);
  if (g.state !== 'lost') g.who === 'bow' ? bowInHand() : blade();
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
  q.look ??= q.hp > 1 ? 3 : (Math.random() * 3) | 0;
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
function theBoss(q) {
  const f = q.aims ? 0 : Math.floor(q.walk) % 4,
    i = art.boss[q.boss][q.hurt ? 'hurt' : q.aims || q.near ? 'hug' : 'walk'][q.dir][f],
    x = Math.round(q.x - i.width / 2),
    y = Math.round(q.y - i.height + 5);
  if (q.age < RISE) {
    const h = Math.max(1, Math.round((q.age / RISE) * (i.height - 4)));
    bx.fillStyle = '#3f1c18';
    bx.fillRect(x + 8, y + i.height - 9, i.width - 16, 7);
    return bx.drawImage(i, 0, 0, i.width, h, x, y + i.height - 4 - h, i.width, h);
  }
  bx.drawImage(i, x, y);
  // the axe: at the side, or high up just before the throw. The giant holds a bigger one
  const s = q.dir === 'left' ? -1 : 1,
    k = i.width / 48,
    w = Math.round(20 * k);
  if (q.aims) turned(art.axe, q.x + s * 12 * k + R(1), y - 3, s * 0.5, -w / 2, -w / 2, w, w);
  else if (q.wait < 1.6) turned(art.axe, q.x + s * 19 * k, y + 28 * k, s > 0 ? 0.9 : -0.9, -w / 2, -w / 2, w, w);
  if (q.hp === q.full && g.bosses.length < 2) return;
  const l = Math.round(q.r * 2.4),
    a = Math.round(q.x - l / 2),
    top = y - 12;
  bx.fillStyle = '#3a1a24';
  bx.fillRect(a - 1, top - 1, l + 2, 5);
  bx.fillStyle = '#e8402c';
  bx.fillRect(a, top, Math.ceil((q.hp / q.full) * l), 3);
}
function farmer() {
  const p = g.p,
    x = Math.round(p.x - art.HW / 2),
    y = Math.round(p.y - art.HH + 3);
  if (g.state === 'lost') {
    // lies down on the ground
    bx.save();
    bx.translate(Math.round(p.x), Math.round(p.y));
    bx.rotate(Math.PI / 2);
    bx.drawImage(art.heroes[g.who].down[0], -14, -10);
    return bx.restore();
  }
  if (!(p.safe > 0 && Math.floor(clock * 14) % 2))
    bx.drawImage(art.heroes[g.who][p.dir][p.moving ? Math.floor(p.walk) % 4 : 0], x, y);
}
function turned(c, x, y, a, dx, dy, w = c.width, h = c.height) {
  bx.save();
  bx.translate(Math.round(x), Math.round(y));
  bx.rotate(a);
  bx.drawImage(c, dx, dy, w, h);
  bx.restore();
}
// the bow points where the last arrow went, and after a while where the hero walks
function bowInHand() {
  const p = g.p,
    a = shot ? shot.a : { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[p.dir];
  turned(art.bow[shot && shot.t > 0.12 ? 1 : 0], p.x + Math.cos(a) * 9, p.y - 8 + Math.sin(a) * 7, a, -8, -12);
}
const CUT = 0.2;
function blade() {
  if (!swing) return;
  const p = g.p,
    x = p.x,
    y = p.y - 8,
    k = clamp(swing.t / CUT, 0, 1),
    half = g.half,
    far = g.reach,
    now = swing.a - half + half * 2 * (1 - (1 - k) ** 2),
    tail = Math.max(swing.a - half, now - half * 1.2);
  for (let a = tail; a < now; a += 0.9 / far) {
    const v = (a - tail) / (now - tail || 1);
    for (let r = far - 1 - v * 13; r <= far; r++) {
      bx.fillStyle = r > far - 3 ? `rgba(255,255,255,${v})` : `rgba(190,226,255,${v * 0.6})`;
      bx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
  }
  turned(art.sword, x, y, now, 6, -4, Math.round(far - 8), 9);
}

// ---------- the loop ----------
const on = (...c) => c.some((k) => keys.has(k)),
  walk = () => ({
    mx: touch.x || on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
    my: touch.y || on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'),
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
    if (mode !== 'pause' && mode !== 'pick') tick(1 / 60);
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
    if (g.state !== 'play') demo();
  } else g.step(dt, walk());
  events();
  if (swing && (swing.t += dt) > CUT) swing = null;
  if (shot && (shot.t += dt) > 0.7) shot = null;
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
  if (mode !== 'play') return;
  if (g.state === 'play' ? g.picks : (overIn += dt) > 1.4) g.state === 'play' ? offer() : over();
}

// ---------- buttons ----------
$('go').onclick = () => (mode === 'pause' ? resume() : play());
$('again').onclick = play;
$('home').onclick = () => (location.href = 'index.html');
$('tickets').onclick = () => (location.href = 'tickets.html');
volume({
  game: 'survivors',
  old: save.vol === 70 ? undefined : save.vol, // from saves before 0.07. 70 was the old default
  el: $('volume'),
  apply: setVolume,
  test: () => {
    soundOn();
    sfx.kill();
  },
});
music({ game: 'survivors', track: 'drums', el: $('music') });
touchControls({
  canvas,
  playing: () => mode === 'play',
  menu: [{ name: 'Menu', code: 'Escape' }],
  menuAt: 'right:14px;bottom:14px',
});
addEventListener('keydown', (e) => {
  if (mode === 'pick') {
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code),
      all = [...$('offer').children],
      to = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
    if (n && !e.repeat && g.offer[n[1] - 1]) choose(g.offer[n[1] - 1]);
    else if (to && !e.repeat) all[(all.indexOf(document.activeElement) + to + all.length) % all.length].focus();
    return;
  }
  if (e.code === 'Escape' && !e.repeat) return mode === 'pause' ? resume() : pause();
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(Key[WASD]|Arrow)/.test(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
menu();
requestAnimationFrame(frame);
// for testing in the browser console
window.__survivors = {
  volumeState,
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
