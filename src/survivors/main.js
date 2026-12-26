import {
  Core,
  BUSH,
  CUTS,
  DODGE,
  GRASS,
  POWER,
  POWERS,
  HEROES,
  HOLD,
  MAPS,
  PAIR,
  RAINBOW,
  RISE,
  VIEW,
  TROLL,
  need,
  skill,
} from './core.js';
import * as art from './art.js';
import { bot } from './bot.js';
import { sfx, start as soundOn, setVolume } from './sound.js';
import { menuSong, roundSong, songState, songs } from './songs.js';
import { volume, volumeState } from '../volume.js';
import { touch, touchControls } from '../touch.js';
import { ACTIONS, allowed, first, nameOf, put, read } from './keys.js';
import { GOALS, SINCE, isOpen, readDone } from './unlock.js';
import { addRound, readRounds } from './scores.js';
import { PLACES, clean, possible, send, top } from './online.js';
import { SHOTS, glide, guest, hand, isHero, look, shot as shotOf, theirs } from './duo.js';
import { base } from './relay.js';
import { Door, Link, goodCode, newCode, readCode, rooms } from './link.js';
const KEY = 'jones-survivors', // the first name of the game. It stays, or everybody would lose their save
  VERSION = '0.16',
  $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  set = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  },
  calm = matchMedia('(prefers-reduced-motion: reduce)');
// best: goblins, time: seconds, both on the farm. forest: the best time on the big map. wins is from the time when a round ended after a minute or two
// sent: the time of the best round on the leaderboard for everybody, in the version "sentIn"
// zoom: how many steps the camera is further away, see OUT
// mouse: 1 when the player aims with the mouse
// vol is the sound volume from before 0.07, now it is in volume.js
const save = { best: 0, time: 0, forest: 0, wins: 0, runs: 0, vol: 70, mouse: 0, sent: 0, zoom: 0 };
let who = 'sword',
  land = 'farm', // the map
  done = [], // the achievements
  binds = first(),
  rounds = [],
  nick = '',
  player = ''; // a random number, so the leaderboard shows every player once
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (HEROES.includes(s?.who)) who = s.who;
  if (Object.hasOwn(MAPS, s?.land)) land = s.land;
  binds = read(s?.keys);
  rounds = readRounds(s?.rounds);
  nick = clean(s?.nick);
  if (/^[\w-]{8,40}$/.test(s?.player)) player = s.player;
  for (const k in save) if (Number.isFinite(s?.[k]) && s[k] >= 0) save[k] = s[k];
  // a new version has an empty leaderboard, so the first round can be sent again
  if (s?.sentIn !== VERSION) save.sent = 0;
  done = readDone(s?.done, s?.since);
  if (!isOpen(who, done)) who = 'sword';
} catch {
  /* a new player */
}
const store = () => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...save, sentIn: VERSION, who, land, done, since: SINCE, keys: binds, rounds, nick, player }),
    );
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
  fx = [{ ghosts: [] }], // for every hero: swing, shot (the last arrow or ball of leaves), stab,
  // ghosts (where the hero was during a dodge) and cutAt (where the last dodge began)
  pops = [], // bursting leaves
  overIn = 0,
  sayT = 0,
  bits = [],
  puffs = [],
  wind = [],
  jump = false, // the player pressed space
  special = false; // or the key for the special attack
const keys = new Set(),
  grounds = {}, // a map is painted when somebody looks at it for the first time
  ground = (land) => (grounds[land] ||= art.ground(MAPS[land])),
  // with two players all drawing of a hero happens while g.me is that hero
  mine = () => g.me === g.heroes[g.home],
  its = () => fx[g.heroes.indexOf(g.me)],
  noFx = () => (fx = g.heroes.map(() => ({ ghosts: [] }))),
  everyHero = (fn) => {
    for (g.me of g.heroes) fn();
    g.me = g.heroes[g.home];
  };

// ---------- view: the picture is small and the browser blows it up, so pixels stay pixels ----------
const canvas = $('view'),
  bx = canvas.getContext('2d', { alpha: false, willReadFrequently: true }),
  cam = { x: g.p.x, y: g.p.y };
// the mouse wheel takes the camera away in this many steps; at the last one everything is half as big
const OUT = 4;
let W, H;
function size() {
  let S = Math.max(2, Math.round(Math.min(innerWidth / 440, innerHeight / 250)));
  // nobody may see more than VIEW, because enemies come up right outside of it
  const least = Math.max(S / 2, innerWidth / VIEW.w / 2, innerHeight / VIEW.h / 2);
  S = Math.max(least, S - ((S - least) * Math.min(OUT, Math.floor(save.zoom))) / OUT);
  // a very big screen must not see past the farm
  S = Math.max(S, (innerWidth / g.map.w) * 1.001, (innerHeight / g.map.h) * 1.001);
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
const zoomed = () => Math.min(OUT, Math.floor(save.zoom));
function zoom(to) {
  if (to === save.zoom) return;
  save.zoom = to;
  size();
  draw();
  store();
}
let rolled = 0;
addEventListener(
  'wheel',
  (e) => {
    // in the menu the wheel scrolls the page, and with Ctrl the browser zooms
    if (mode !== 'play' || e.ctrlKey || !e.deltaY) return;
    // a mouse sends one big step, a touchpad many small ones
    const step = e.deltaMode ? e.deltaY * 40 : e.deltaY;
    rolled = (rolled > 0 === step > 0 ? rolled : 0) + step;
    if (Math.abs(rolled) < 60) return;
    const to = clamp(zoomed() + Math.sign(rolled), 0, OUT);
    rolled = 0;
    zoom(to);
  },
  { passive: true },
);

// ---------- the signs on top ----------
const hearts = [];
const RED = art.heart.toDataURL(),
  GREY = art.heartGrey.toDataURL(),
  urls = (o) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, c.toDataURL()])),
  POWERPIC = urls(art.powers),
  ICON = Object.fromEntries(HEROES.map((k) => [k, urls(art.icons[k])]));
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let shown = '',
  bossHp = 0,
  powerSign = '',
  dodgeSign = '',
  matesNow = '',
  task = '',
  gems = '';
function hud() {
  // the page is only touched when something changed: that is slow without a graphics card
  const p = g.p;
  smallCards();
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
      set(
        $('bosses'),
        b.length > 1 ? `${b.length} bosses` : { purple: 'Purple giant', troll: 'Angry troll' }[b[0].boss] || 'Axe boss',
      );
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
  mates();
  const wait = Math.ceil(g.power),
    pet = g.sprout,
    key = touch.on ? 'Ready' : binds.power.name,
    sign = [g.who, wait, key, pet?.hp].join(' ');
  if (powerSign !== sign) {
    powerSign = sign;
    if ($('powerpic').src !== POWERPIC[g.who]) $('powerpic').src = POWERPIC[g.who];
    set($('powerkey'), pet ? `${pet.hp} hp` : wait ? String(wait) : key);
    $('power').classList.toggle('wait', wait > 0);
    $('power').style.setProperty('--part', (wait / POWER.wait) * 100 + '%');
  }
  // no dodge left: how long until the next one
  const rest = p.dodges > 0 ? 0 : Math.max(1, Math.ceil(p.rest)),
    more = p.dodges > 1 ? ` ×${p.dodges}` : '',
    dodge = [rest, more, touch.on, binds.dodge.name].join(' ');
  if (dodgeSign !== dodge) {
    dodgeSign = dodge;
    if (!$('dodgepic').src) $('dodgepic').src = ICON.sword.dodge;
    set($('dodgekey'), rest ? String(rest) : binds.dodge.name + more);
    // on a phone the round button is the sign
    const pad = document.querySelector('#t-pads > button');
    if (pad) set(pad, rest ? String(rest) : 'Dodge' + more);
    for (const e of [$('dodge'), pad]) {
      e?.classList.toggle('wait', rest > 0);
      e?.style.setProperty('--part', (rest / DODGE.wait) * 100 + '%');
    }
  }
  const h = g.hold,
    job = h
      ? h.got || h.inside
        ? `Stay in the circle: ${Math.floor(h.got)} of ${HOLD.stay}`
        : 'Go to the golden circle'
      : '';
  if (task !== job) {
    task = job;
    set($('task'), job);
    $('task').hidden = !job;
  }
  const have = g.xp + '/' + need(g.lv);
  if (gems !== g.lv + ' ' + have) {
    gems = g.lv + ' ' + have;
    set($('lv'), 'Level ' + g.lv);
    set($('xp'), have);
    $('fill').style.width = (g.xp / need(g.lv)) * 100 + '%';
  }
}
// a small sign for every friend
const TEAM = ['#5cc0ff', '#ffd84a', '#ff8ad0', '#8cf06a'];
function mates() {
  const others = g.heroes.map((h, i) => ({ h, i })).filter(({ h, i }) => i !== g.home && !h.gone),
    now = others.map(({ h, i }) => i + h.who + h.p.hp).join(' ');
  if (matesNow === now) return;
  matesNow = now;
  $('friends').hidden = !others.length;
  $('friends').innerHTML = others
    .map(
      ({ h, i }) =>
        `<div class="sign" role="img" aria-label="Friend: ${h.p.hp} hearts" style="border-left:8px solid ${TEAM[i]}"><img src="${PORTRAIT[h.who]}" alt=""><b>${h.p.hp > 0 ? Number(h.p.hp) : 'Down!'}</b>${h.p.hp > 0 ? `<img class="heart" src="${RED}" alt="">` : ''}</div>`,
    )
    .join('');
}
function say(t, s = 2) {
  set($('say'), t);
  $('say').hidden = false;
  sayT = s;
}
// a sign for an achievement, next to what is said in the middle
let newsT = 0;
function achieve(k) {
  if (!GOALS[k] || done.includes(k)) return;
  done.push(k);
  fresh.push(k);
  store();
  showHero();
  const { hero, name } = GOALS[k];
  $('newspic').src = PORTRAIT[hero];
  set($('newsname'), name);
  set($('newstext'), `${GOALS[k].secret ? 'Secret hero ' : ''}${ABOUT[hero][0]} unlocked!`);
  $('news').hidden = false;
  newsT = 6;
  sfx.prize();
}
let fresh = []; // the achievements of this round
// ---------- choosing a hero ----------
const ABOUT = {
  sword: ['Farmer', 'Pitchfork. Hits everything close in one big swing.'],
  bow: ['Archer', 'Bow. Shoots goblins from far away.'],
  staff: ['Leprechaun', 'Leaf staff. Slow big bursts, but never close to you.'],
  daggers: ['Rogue', 'Two daggers. Very quick stabs straight ahead.'],
  plant: ['Nightshade', 'A living plant. Spits poison puddles that stay on the ground.'],
};
// the hero with the weapon, for the button
const portrait = (k) =>
  art
    .mk(34, 32, (x) => {
      x.drawImage(art.heroes[k].down[0], 5, 3);
      if (k === 'plant') x.drawImage(art.drop, 21, 19);
      else if (k === 'bow') x.drawImage(art.bow[0], 18, 7);
      else if (k === 'staff') {
        x.translate(26, 30);
        x.rotate(-Math.PI / 2);
        x.drawImage(art.staff, 0, -6, 30, 12);
      } else if (k === 'daggers') {
        for (const [a, b, r] of [
          [6, 24, -1.9],
          [25, 24, -1.2],
        ]) {
          x.save();
          x.translate(a, b);
          x.rotate(r);
          x.drawImage(art.dagger, -3, -4);
          x.restore();
        }
      } else {
        x.translate(26, 30);
        x.rotate(-Math.PI / 2);
        x.drawImage(art.fork, 0, -6, 30, 12);
      }
    })
    .toDataURL();
const PORTRAIT = Object.fromEntries(HEROES.map((k) => [k, portrait(k)])),
  // a secret that nobody may know about yet
  hidden = (k) => !!GOALS[k]?.secret && !done.includes(k),
  goalOf = (hero) => Object.keys(GOALS).find((k) => GOALS[k].hero === hero),
  // a secret one only gives a hint
  howTo = (k) => (done.includes(k) ? GOALS[k].how : GOALS[k].hint || GOALS[k].how);
const showHero = () => {
  $('heroes').innerHTML = HEROES.filter((k) => !hidden(goalOf(k)))
    .map((k) => {
      const free = isOpen(k, done);
      return `<button type="button" data-hero="${k}"${free ? '' : ' disabled'}><img src="${PORTRAIT[k]}" alt=""><b>${ABOUT[k][0]}</b><span>${free ? ABOUT[k][1] : 'Locked. ' + howTo(goalOf(k))}</span></button>`;
    })
    .join('');
  for (const b of $('heroes').children) b.setAttribute('aria-pressed', b.dataset.hero === who);
  set($('phonespecial'), `${POWERS[who].name}: ${POWERS[who].about}`);
  set(
    $('special'),
    `${POWERS[who].name}. ${POWERS[who].about}${who === 'plant' ? '' : ` Then wait ${POWER.wait} seconds.`}`,
  );
};
showHero();
$('heroes').onclick = (e) => {
  const b = e.target.closest('[data-hero]');
  if (!b || b.dataset.hero === who || !isOpen(b.dataset.hero, done)) return;
  who = b.dataset.hero;
  if (net?.host) lobby();
  else net?.link.send({ who });
  showHero();
  $('heroes').querySelector(`[data-hero="${who}"]`).focus();
  store();
  sfx.pick();
  // the demo behind the menu shows the chosen hero
  if (mode === 'menu') demo();
};
function showMaps() {
  for (const e of document.querySelectorAll('.maps')) {
    e.innerHTML = Object.keys(MAPS)
      .map(
        (k) =>
          `<button type="button" data-map="${k}" aria-pressed="${k === land}"><b>${MAPS[k].name}</b><span>${MAPS[k].about}</span></button>`,
      )
      .join('');
  }
}
showMaps();
function pickMap(k) {
  if (k === land) return;
  land = k;
  store();
  showMaps();
  if (net?.host) lobby();
  sfx.pick();
  if (mode === 'menu') demo();
}
function showGoals() {
  const all = Object.keys(GOALS).filter((k) => !hidden(k));
  set($('goalnote'), `You have ${done.length} of ${all.length}. Each one unlocks a hero.`);
  $('goals').innerHTML = all
    .map((k) => {
      const { hero, name, hint } = GOALS[k],
        have = done.includes(k);
      return `<li class="${have ? 'have' : ''}"><img src="${PORTRAIT[hero]}" alt=""><b>${have || !hint ? name : '???'}</b><span>${howTo(k)}</span><small>${have ? `${GOALS[k].secret ? 'Secret found! ' : 'Done. '}${ABOUT[hero][0]} unlocked.` : `Unlocks the ${ABOUT[hero][0]}.`}</small></li>`;
    })
    .join('');
}
function demo() {
  g = new Core((Math.random() * 1e9) | 0, who, land);
  size();
  noFx();
}
// ---------- the pages of the menu ----------
const ROOT = {
  get menu() {
    return net?.on ? 'duo' : 'main';
  },
  pause: 'paused',
  over: 'over',
};
let open = 'main';
function page(name) {
  open = name;
  let now;
  for (const e of document.querySelectorAll('[data-page]')) {
    e.hidden = e.dataset.page !== name;
    if (!e.hidden) now = e;
  }
  if (name === 'scores') showScores();
  if (name === 'keys') showKeys();
  if (name === 'goals') showGoals();
  if (name === 'duo') showDuo();
  // in a round with friends the host chooses the map
  for (const e of document.querySelectorAll('.solo')) e.hidden = !!net && !net.host;
  $('cover').hidden = false;
  $('cover').scrollTop = 0;
  const seen = (q) => [...now.querySelectorAll(q)].find((e) => e.offsetParent);
  (seen('.menu .green, .row .green') || seen('button, input'))?.focus({ preventScroll: true });
}
// the keys are a page inside the settings
const back = () => page(open === 'keys' ? 'settings' : ROOT[mode]);
function menu() {
  leave();
  mode = 'menu';
  keys.clear();
  $('hud').hidden = true;
  menuSong();
  demo();
  page('main');
}
let latest = null,
  list = 'all',
  online = null, // the answer from the leaderboard, and when it came
  asked = 0;
const safe = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`),
  // the leaderboard must not give the secret hero away
  heroName = (q) => (hidden(goalOf(q.who)) ? '???' : ABOUT[HEROES.includes(q.who) ? q.who : 'sword'][0]),
  // columns: [title, what to show]
  table = (rows, columns, mine) =>
    `<table><thead><tr><th></th>${columns.map(([name]) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${rows
      .map(
        (q, i) =>
          `<tr${mine(q) ? ' class="new"' : ''}><td>${i + 1}</td>${columns.map(([, show]) => `<td>${show(q)}</td>`).join('')}</tr>`,
      )
      .join('')}</tbody></table>`,
  NUMBERS = [
    ['Time', (q) => clockText(q.time)],
    ['Goblins', (q) => Math.floor(q.kills)],
    ['Bosses', (q) => Math.floor(q.beaten)],
    ['Level', (q) => Math.floor(q.lv)],
  ];
function showScores() {
  for (const b of document.querySelectorAll('[data-list]')) b.setAttribute('aria-pressed', b.dataset.list === list);
  if (list === 'all') return showAll();
  set($('scorenote'), 'Your own best rounds on this computer.');
  $('scores').innerHTML = rounds.length
    ? table(rounds, [['Hero', heroName], ...NUMBERS], (q) => q === latest)
    : `<p>${save.time ? `Your best time so far is ${clockText(save.time)}, and your most goblins ${save.best}. New rounds are listed here.` : 'Play a round and it is listed here.'}</p>`;
}
async function showAll() {
  const me = ++asked,
    here = () => me === asked && open === 'scores' && list === 'all';
  // every look costs the free database something, so an answer is good for a minute
  if (!online || Date.now() - online.at > 60000) {
    set($('scorenote'), 'Getting the scores...');
    $('scores').innerHTML = '';
    try {
      online = { rows: await top(VERSION), at: Date.now() };
    } catch {
      if (here()) set($('scorenote'), 'The leaderboard does not answer right now. Try again later.');
      return;
    }
  }
  if (!here()) return;
  const { rows } = online;
  set(
    $('scorenote'),
    rows.length
      ? `The ${PLACES} longest rounds of all players in version ${VERSION}. Every update starts a new list.`
      : `No scores in version ${VERSION} yet. Yours can be the first!`,
  );
  $('scores').innerHTML = rows.length
    ? table(
        rows,
        [['Name', (q) => safe(q.name)], ['Hero', heroName], ...NUMBERS],
        (q) => !!player && q.player === player,
      )
    : '';
  $('scores').querySelector('.new')?.scrollIntoView({ block: 'nearest' });
}
// ---------- sending a score ----------
const told = (t) => {
  set($('sent'), t);
  $('sent').hidden = !t;
};
$('send').onsubmit = async (e) => {
  e.preventDefault();
  const round = latest,
    button = $('send').querySelector('button'),
    name = clean($('nick').value);
  if (!name) {
    told('Write a nickname first.');
    return $('nick').focus();
  }
  nick = name;
  player ||= crypto.randomUUID();
  store();
  button.disabled = true;
  told('Sending...');
  try {
    await send({ ...round, name, player }, VERSION);
    save.sent = Math.max(save.sent, round.time);
    store();
    online = null;
    if (latest !== round) return;
    $('send').hidden = true;
    told('Your score is on the leaderboard!');
    const place = (await top(VERSION)).findIndex((q) => q.player === player) + 1;
    if (latest === round && place) told(`You are number ${place} on the leaderboard!`);
  } catch {
    if (latest === round && !$('send').hidden) told('The score did not go through. Check the internet and try again.');
  } finally {
    button.disabled = false;
  }
};
// ---------- choosing keys ----------
let grab = '';
function showKeys(note) {
  $('binds').innerHTML = Object.entries(ACTIONS)
    .map(
      ([k, [name]]) =>
        `<div><b>${name}</b><button type="button" data-bind="${k}"${grab === k ? ' class="on"' : ''}></button></div>`,
    )
    .join('');
  for (const b of $('binds').querySelectorAll('button')) {
    const k = b.dataset.bind;
    b.textContent = grab === k ? 'Press a key' : binds[k].name;
    b.setAttribute('aria-label', `${ACTIONS[k][0]}: ${b.textContent}`);
  }
  set(
    $('keynote'),
    note ||
      (grab
        ? 'Press the key you want. Esc cancels.'
        : 'Click a key to change it. The arrow keys and Esc always work too.'),
  );
  for (const e of document.querySelectorAll('[data-keys]'))
    set(
      e,
      e.dataset.keys
        .split(' ')
        .map((k) => binds[k].name)
        .join(' '),
    );
}
showKeys();
$('binds').onclick = (e) => {
  const b = e.target.closest('[data-bind]');
  if (!b) return;
  grab = b.dataset.bind;
  showKeys();
  $('binds').querySelector('.on').focus();
};
$('firstkeys').onclick = () => {
  binds = first();
  grab = '';
  keys.clear();
  store();
  showKeys('Back to the first keys.');
};
// while a key is being chosen, the next press belongs to that and to nothing else
addEventListener(
  'keydown',
  (e) => {
    if (!grab) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const k = grab;
    let note = '';
    if (e.code !== 'Escape') {
      if (!allowed(e.code)) return showKeys('That key can not be used. Try another one, or press Esc.');
      const other = put(binds, k, e.code, nameOf(e.code, e.key));
      if (other) note = `${other} had that key, so they swapped.`;
      keys.clear();
      store();
    }
    grab = '';
    showKeys(note);
    $('binds').querySelector(`[data-bind=${k}]`).focus();
  },
  true,
);
// a click somewhere else cancels
addEventListener('pointerdown', (e) => {
  if (!grab || e.target.closest?.('[data-bind]')) return;
  grab = '';
  showKeys();
});
function play() {
  soundOn();
  // with two players the host starts the rounds
  if (net && !(net.host ? guests().length : net.on)) leave(); // nobody came yet
  // with more players the host starts the rounds
  if (net) return net.host ? startPair() : net.link.send({ again: 1 });
  begin(new Core((Math.random() * 2 ** 31) | 0, who, land));
}
function begin(round) {
  g = round;
  roundSong();
  size();
  Object.assign(cam, { x: g.p.x, y: g.p.y });
  keys.clear();
  bits = [];
  puffs = [];
  noFx();
  wind = [];
  jump = special = held = false;
  tapped = 0;
  pops = [];
  shake = ouch = overIn = 0;
  shown = '';
  fresh = [];
  newsT = 0;
  $('news').hidden = true;
  mode = 'play';
  $('pick').hidden = true;
  mates();
  $('cover').hidden = true;
  $('hud').hidden = false;
  document.activeElement?.blur();
  say(g.heroes.length > 1 ? 'Here they come! Stay together!' : 'Here they come!');
}
// ---------- choosing an upgrade: the game waits ----------
let dealt = 0;
function offer() {
  mode = 'pick';
  dealt = performance.now();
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
  if (net) return take(k);
  if (mode !== 'pick') return;
  if (!g.pick(k)) return;
  sfx.pick();
  mode = 'play';
  if (g.picks) return offer();
  $('pick').hidden = true;
  document.activeElement?.blur();
}
$('offer').onclick = (e) => {
  const b = e.target.closest('[data-skill]');
  // somebody who is still clicking at goblins must not pick a card by accident
  if (e.detail && save.mouse && performance.now() - dealt < 500) return;
  if (b) choose(b.dataset.skill);
};
function pause() {
  if (mode !== 'play' || g.state !== 'play') return;
  if (net) return setPause(g.home);
  mode = 'pause';
  set($('lasted'), `You have lasted ${clockText(g.t)}.`);
  page('paused');
}
function resume() {
  if (net) return setPause(-1);
  mode = 'play';
  $('cover').hidden = true;
  document.activeElement?.blur();
}
let killer = 'hug';
function over() {
  mode = 'over';
  if (g.pair) return overPair();
  // the leaderboard and the list of rounds are for the farm
  const home = g.land === 'farm',
    best = home ? 'time' : 'forest',
    record = Math.floor(g.t) > Math.floor(save[best]);
  save.runs++;
  save[best] = Math.max(save[best], g.t);
  latest = { time: g.t, kills: g.kills, lv: g.lv, beaten: g.beaten, who: g.who };
  if (home) {
    save.best = Math.max(save.best, g.kills);
    addRound(rounds, latest);
  }
  store();
  set(
    $('title'),
    {
      axe: 'An axe got you',
      tomato: 'Hit by a tomato',
      bush: 'That was not a bush',
      troll: 'Smashed by a troll',
      growl: 'Growled off your feet',
    }[killer] || 'Hugged to pieces',
  );
  set(
    $('text'),
    `You lasted ${clockText(g.t)}, beat ${g.kills} goblins${g.beaten ? ` and ${g.beaten} boss${g.beaten === 1 ? '' : 'es'}` : ''}, and reached level ${g.lv}. ` +
      (record ? 'That is your new best time!' : `Your best time here is ${clockText(save[best])}.`) +
      (home ? '' : ' The leaderboard is only for the farm.') +
      (fresh.length
        ? ` You unlocked ${fresh.map((k) => (GOALS[k].secret ? '' : 'the ') + ABOUT[GOALS[k].hero][0]).join(' and ')}! Press Change hero to try.`
        : ''),
  );
  told('');
  $('send').hidden = !(home && latest.time > save.sent && possible(latest));
  $('nick').value = nick;
  page('over');
}

// ---------- more players ----------
// net, for the host: { host, code, door, team (one for every guest: link, who, on, home (which hero), input, done) ... }
// and for a guest: { link, on, whos (the heroes of everybody), you (which one) ... }
let net = null,
  duoNote = '';
const cards = () => g.lv + ':' + g.picks,
  guests = () => (net?.host ? net.team.filter((q) => q.on) : []),
  // to everybody on the other side
  tell = (m) => (net.host ? guests().forEach((q) => q.link.send(m)) : net.link.send(m)),
  WHY = {
    asleep: 'The game of the host did not answer. The host has to keep the page with the code open. Try again.',
    lost: 'The connection is gone.',
    nobody: 'Nobody came. Start again for a new code.',
    nocode: 'There is no open game with this code. Look at the code again.',
    full: 'You can not join now: a round is going on, or 4 players are there already. Try again after the round.',
    blocked:
      'The two computers could not reach each other. Some networks do not allow it. Try another internet connection.',
    version: 'You have different versions of the game. Everybody needs the newest one.',
    left: 'The host closed the game.',
    error: 'That did not work. Check the internet and try again.',
  };
function showDuo() {
  const step = net?.on ? 'ready' : net ? 'busy' : 'first';
  for (const e of document.querySelectorAll('[data-step]')) e.hidden = e.dataset.step !== step;
  set($('duonote'), duoNote);
  $('duonote').hidden = !duoNote;
  $('duonote').classList.toggle('bad', !net);
  if (step !== 'ready') return;
  const whos = net.host ? [who, ...guests().map((q) => q.who)] : net.whos,
    you = net.host ? 0 : net.you;
  for (const e of document.querySelectorAll('[data-host]')) e.hidden = (e.dataset.host === 'yes') !== net.host;
  set($('duocode'), net.code);
  set(
    $('duotext'),
    net.host
      ? whos.length === 4
        ? 'Everybody is here!'
        : 'Give this code to your friends. Up to 3 can join with it. Keep this page open.'
      : `You are in! The host starts the round. Map: ${MAPS[net.land]?.name || ''}.`,
  );
  $('both').innerHTML = [0, 1, 2, 3]
    .map((i) =>
      whos[i]
        ? `<div style="border-top:6px solid ${TEAM[i]}"><img src="${PORTRAIT[whos[i]]}" alt=""><b>${i === you ? 'You' : i ? 'Friend' : 'Host'}</b><span>${i !== you && hidden(goalOf(whos[i])) ? '???' : ABOUT[whos[i]][0]}</span></div>`
        : '<div class="free"><b>Free</b></div>',
    )
    .join('');
  $('go').disabled = whos.length < 2;
  set($('go'), whos.length < 2 ? 'Waiting for friends...' : `Play with ${whos.length} players`);
}
const roundOn = () => g.pair && ['play', 'pause'].includes(mode);
function hostGame() {
  leave();
  duoNote = '';
  const me = (net = {
    host: true,
    on: true,
    code: newCode(),
    team: [],
    news: [],
    paused: -1,
    since: 0,
    n: 0,
    round: 0,
  });
  me.door = new Door(me.code, {
    wanted: (n) => net === me && !roundOn() && me.team.length + n < 3,
    guest() {
      const q = { who: 'sword', on: false, home: -1, input: {}, done: {}, last: 0 };
      q.link = new Link(true, {
        open() {
          me.team.push(q);
          q.link.send({ hello: VERSION, who });
        },
        message: (m) => net === me && heard(m, q),
        quick: (m) => net === me && quick(m, q),
        close: () => net === me && lostGuest(q),
      });
      return q.link;
    },
    fail(why) {
      // with friends here the game goes on, only nobody else can come
      if (net === me && !guests().length) gone(why);
    },
  });
  showDuo();
}
async function joinGame() {
  const code = readCode($('code').value);
  if (!goodCode(code)) {
    duoNote = 'A code has 6 letters and numbers.';
    showDuo();
    return $('code').focus();
  }
  leave();
  duoNote = 'Looking for the game. This can take half a minute...';
  const me = (net = { host: false, on: false, whos: [], you: 1, paused: -1, since: 0, last: 0, n: 0 });
  me.link = new Link(false, {
    open: () => net === me && me.link.send({ hello: VERSION, who }),
    message: (m) => net === me && heard(m),
    quick: (m) => net === me && quick(m),
    close: (why) => net === me && gone(why),
  });
  showDuo();
  try {
    await me.link.join(code);
  } catch {
    if (net === me) gone('error');
  }
}
function leave() {
  if (!net) return;
  tell({ bye: 1 });
  const was = net;
  net = null;
  was.door?.close();
  for (const q of was.team || [was]) q.link.close();
}
// the host has a new list of players or another map
function lobby() {
  net.land = land;
  const whos = [who, ...guests().map((q) => q.who)];
  guests().forEach((q, i) => q.link.send({ whos, you: i + 1, land }));
  if (open === 'duo' && mode === 'menu') showDuo();
}
// a guest is not there anymore: the others play on
function lostGuest(q) {
  if (!net.team.includes(q)) return;
  net.team.splice(net.team.indexOf(q), 1);
  q.link.close();
  if (q.on && q.home > 0 && roundOn()) {
    g.leave(q.home);
    if (net.paused === q.home) net.paused = -1;
    say('A friend left. You play on.', 3);
  }
  if (q.on) lobby();
}
// the way to the host is closed
function gone(why) {
  const was = net;
  net = null;
  was.door?.close();
  for (const q of was.team || [was]) q.link.close();
  duoNote = WHY[why] || WHY.lost;
  if (mode === 'menu') {
    if (['duo', 'start'].includes(open)) page('duo');
    return;
  }
  if (mode === 'over') return told(duoNote);
  mode = 'menu';
  keys.clear();
  $('hud').hidden = $('pick').hidden = true;
  menuSong();
  demo();
  page('duo');
}
function startPair() {
  const all = guests(),
    whos = [who, ...all.map((q) => q.who)];
  if (!all.length) return;
  const round = new Core((Math.random() * 2 ** 31) | 0, who, land);
  for (const q of all) round.join(q.who);
  round.pair = true;
  Object.assign(net, { news: [], paused: -1, round: net.round + 1 });
  all.forEach((q, i) => {
    Object.assign(q, { home: i + 1, input: {}, done: { dodged: 0, used: 0 } });
    q.link.send({ go: whos, you: i + 1, land, round: net.round });
  });
  begin(round);
}
// q: the guest who said it, or nothing when the host said it
function heard(m, q) {
  if (m.hello) {
    if (m.hello !== VERSION) {
      (q || net).link.send({ wrong: 1 });
      return q ? lostGuest(q) : gone('version');
    }
    if ((q || net).on) return;
    (q || net).on = true;
    duoNote = '';
    sfx.prize();
    if (!q) return mode === 'menu' && page('duo');
    if (isHero(m.who)) q.who = m.who;
    return lobby();
  }
  if (m.wrong) return q ? lostGuest(q) : gone('version');
  if (m.bye) return q ? lostGuest(q) : gone('left');
  if (!(q || net).on) return;
  if (q) {
    if (isHero(m.who)) {
      q.who = m.who;
      lobby();
    } else if (m.again) {
      if (mode === 'over' || mode === 'pause') startPair();
    } else if (m.pick && g.pair && g.heroes[q.home]) {
      g.me = g.heroes[q.home];
      g.pick(m.pick);
      g.me = g.heroes[g.home];
    } else if (Number.isInteger(m.paused) && q.home > 0) setPause(m.paused < 0 ? -1 : q.home);
    return;
  }
  const four = (all) => Array.isArray(all) && all.length < 5 && all.every(isHero);
  if (four(m.whos)) {
    Object.assign(net, { whos: m.whos, you: m.you, land: m.land });
    if (open === 'duo' && mode === 'menu') showDuo();
  } else if (Number.isInteger(m.paused)) net.paused = m.paused;
  else if (four(m.go) && m.go[m.you] && m.you > 0) {
    Object.assign(net, { round: m.round, last: 0, picked: '', paused: -1 });
    const round = guest(m.go, m.you, m.land);
    round.pair = true;
    begin(round);
  } else if (Array.isArray(m.news) && g.pair)
    // the guest's own dodges are already on the screen
    g.events.push(...m.news.filter((e) => !(e.by === g.home && (e.t === 'dodge' || e.t === 'ready'))));
}
// what comes many times every second
function quick(m, q) {
  if (m.round !== net.round) return;
  if (q) {
    if (!(m.n > q.last)) return;
    q.last = m.n;
    q.input = { ...m, fresh: true };
    q.at = clock;
  } else if (m.s && m.n > net.last && g.pair && mode !== 'menu') {
    net.last = m.n;
    net.paused = m.paused;
    look(g, m.s);
  }
}
function setPause(by) {
  if (net.host) net.paused = by;
  // the host too: a hidden page sends no shots
  tell({ paused: by });
}
// after every step: tell the others, and see if somebody stopped the round
function exchange(dt) {
  if (!net.on || !g.pair) return;
  net.since += dt;
  net.n++;
  if (net.host) {
    const all = guests().filter((q) => q.home > 0);
    // a friend is not answering: that hero stands still
    for (const q of all) if (clock - q.at > 0.6) Object.assign(q.input, { mx: 0, my: 0, fire: false });
    if (net.since >= 1 / SHOTS) {
      net.since = 0;
      const m = { n: net.n, round: net.round, paused: net.paused, s: shotOf(g) };
      for (const q of all) {
        if (net.news.length) q.link.send({ news: net.news });
        q.link.quick(m);
      }
      net.news = [];
    }
  } else if (net.since >= 1 / (net.link.around ? SHOTS : 30) && net.hand) {
    net.since = 0;
    net.link.quick({ n: net.n, round: net.round, ...hand(g, net.hand) });
  }
  together();
}
function together() {
  if (g.state !== 'play' || (mode !== 'play' && mode !== 'pause')) return;
  const to = net.paused >= 0 ? 'pause' : 'play';
  if (to === mode) return;
  mode = to;
  if (to === 'pause') {
    set(
      $('lasted'),
      `${net.paused === g.home ? 'You' : 'A friend'} stopped the game after ${clockText(g.t)}. Everybody can continue.`,
    );
    return page('paused');
  }
  $('cover').hidden = true;
  document.activeElement?.blur();
}
// With more players nobody waits for the others to choose: the cards are small, and the round goes on
let quickNow = '';
function smallCards() {
  const show = net && g.state === 'play' && g.picks && g.offer.length && net.picked !== cards(),
    now = show ? cards() + g.offer : '';
  if (quickNow === now) return;
  quickNow = now;
  $('quick').hidden = !show;
  if (!show) return;
  $('quicktitle').textContent =
    `Level up! ${touch.on ? 'Tap one' : 'Press 1, 2 or 3'}${g.picks > 1 ? ` (${g.picks} to choose)` : ''}`;
  $('quickcards').innerHTML = g.offer
    .map((k, i) => {
      const s = skill(k, g.who);
      return `<button type="button" tabindex="-1" data-skill="${k}"><b class="no-touch">${i + 1}</b><img src="${ICON[g.who][k]}" alt=""><span><b>${s.name}</b><small>${s.about}</small></span></button>`;
    })
    .join('');
}
function take(k) {
  if (mode !== 'play' || !g.picks || net.picked === cards()) return;
  if (net.host) {
    if (!g.pick(k)) return;
  } else {
    // the host does it, and the next shot shows it
    if (!g.offer.includes(k)) return;
    net.picked = cards();
    net.link.send({ pick: k });
  }
  sfx.pick();
  smallCards();
}
// a click on a card is not an attack
$('quick').addEventListener('pointerdown', (e) => e.stopPropagation());
$('quick').onclick = (e) => {
  const b = e.target.closest('[data-skill]');
  if (b) take(b.dataset.skill);
};
function overPair() {
  set($('title'), g.heroes.length > 2 ? 'The goblins got you all' : 'The goblins got you both');
  set(
    $('text'),
    `Together you lasted ${clockText(g.t)}, beat ${g.kills} goblins${g.beaten ? ` and ${g.beaten} boss${g.beaten === 1 ? '' : 'es'}` : ''}, and reached level ${g.lv}. Rounds with friends are not on the leaderboard.` +
      (fresh.length ? ` You unlocked ${fresh.map((k) => ABOUT[GOALS[k].hero][0]).join(' and ')}!` : ''),
  );
  told('');
  $('send').hidden = true;
  page('over');
}
$('join').onsubmit = (e) => {
  e.preventDefault();
  soundOn();
  joinGame();
};
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(net.code);
    set($('copy'), 'Copied');
    setTimeout(() => set($('copy'), 'Copy'), 1500);
  } catch {
    /* the code is on the screen too */
  }
};
addEventListener('pagehide', leave);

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
// wind behind a dodge: long lines along the way, two curls at the start and some dust and leaves
function gust(x, y, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  for (let i = 0; i < 9; i++) {
    const side = (i - 4) * 3.4 + R(1.5),
      back = -8 + Math.random() * 34;
    wind.push({
      x: x + c * back - s * side,
      y: y - 11 + s * back + c * side,
      a,
      len: 26 + Math.random() * 30,
      t: -i * 0.008,
      v: 150,
    });
  }
  for (const side of [-1, 1]) wind.push({ x: x - s * side * 9, y: y - 9 + c * side * 9, a, curl: side, t: 0, v: 40 });
  for (let i = 0; i < 4; i++) puffs.push({ x: x + R(6), y: y - 2 + R(4), t: -i * 0.03 });
  burst(x, y, ['#94d455', '#4f9a3c', '#f2be66', '#fff'], 14, 55, 35);
}
const ALONE = ['ready', 'again', 'nobody', 'alive'];
function events() {
  const live = mode === 'play';
  for (const e of g.events) {
    const by = g.heroes[e.by] ? e.by : g.home;
    // some things only matter to the player they happen to
    if (by !== g.home && ALONE.includes(e.t)) continue;
    g.me = g.heroes[by];
    const f = fx[by];
    if (e.t === 'spawn') {
      // most of them come up where nobody sees or hears it
      if (Math.abs(e.x - cam.x) > W / 2 || Math.abs(e.y - cam.y) > H / 2) continue;
      burst(e.x, e.y, ['#8c4a28', '#c88c3c', '#6a3420'], 8, 26);
      if (live) sfx.spawn();
    } else if (e.t === 'swing') {
      f.swing = { a: e.a, t: 0 };
      if (live) sfx.swing();
    } else if (e.t === 'shoot') {
      f.shot = { a: e.a, t: 0 };
      if (live) sfx.shoot();
    } else if (e.t === 'cast') {
      f.shot = { a: e.a, t: 0 };
      if (live) sfx.cast();
    } else if (e.t === 'burst') {
      pops.push({ x: e.x, y: e.y - 6, r: e.r, t: 0, turn: Math.random() * 6 });
      burst(e.x, e.y, ['#84c850', '#4ca044', '#c8dc58', '#2f7c3c'], 16, 75, 40);
      if (live) sfx.burst();
    } else if (e.t === 'stab') {
      f.stab = { a: e.a, side: e.side, t: 0 };
      if (live) sfx.stab();
    } else if (e.t === 'power') {
      const at = g.zones.at(-1) || g.p;
      if (e.who === 'sword') burst(at.x, at.y, ['#8c4a28', '#c88c3c', '#84c850'], 18, 45, 40);
      if (e.who === 'staff') burst(g.p.x, g.p.y, ['#84c850', '#4ca044', '#c8dc58'], 24, 90, 40);
      if (e.who === 'plant') burst(g.p.x + 14, g.p.y + 4, ['#8c4a28', '#84c850', '#4ca044'], 18, 50, 45);
      if (live) ({ plant: sfx.sprout, sword: sfx.plant, bow: sfx.rain, staff: sfx.whirl, daggers: () => {} })[e.who]();
    } else if (e.t === 'fan') {
      if (live) sfx.fan();
    } else if (e.t === 'seed') {
      if (live) sfx.seed();
    } else if (e.t === 'again') {
      if (live) sfx.again();
    } else if (e.t === 'nobody') {
      if (live) say('Nobody is close enough', 1.2);
    } else if (e.t === 'spit') {
      f.shot = { a: e.a, t: 0 };
      burst(g.p.x + Math.cos(e.a) * 8, g.p.y - 8 + Math.sin(e.a) * 8, ['#b4f03c', '#8a3cc0'], 6, 35, 20);
      if (live) sfx.spit();
    } else if (e.t === 'puddle') {
      burst(e.x, e.y, ['#b4f03c', '#8a3cc0', '#6a2ca0'], 12, 55, 30);
      if (live) sfx.puddle();
    } else if (e.t === 'bite') {
      if (live) sfx.bite();
    } else if (e.t === 'alive') {
      if (live) say('Your sprout is still alive', 1.2);
    } else if (e.t === 'sproutdown') {
      burst(e.x, e.y, ['#84d85c', '#4ca044', '#28643a'], 20, 60, 45);
      puffs.push({ x: e.x, y: e.y - 6, t: 0 });
      if (live) {
        sfx.sproutdown();
        if (mine()) say('Your sprout is gone', 1.5);
      }
    } else if (e.t === 'grass') {
      burst(e.x, e.y, ['#46b088', '#7cdcb0', '#a05cd8', '#fff'], 50, 90, 70);
    } else if (e.t === 'goal') {
      if (live) achieve(e.k);
    } else if (e.t === 'hold') {
      if (live) {
        sfx.hold();
        say(`Stay in the golden circle for ${HOLD.stay} seconds!`, 3);
      }
    } else if (e.t === 'count') {
      if (live) sfx.count(e.n);
    } else if (e.t === 'restart') {
      if (live) {
        sfx.restart();
        say(g.heroes.length > 1 ? 'Somebody got hit. Start again!' : 'You got hit. Start again!', 1.5);
      }
    } else if (e.t === 'held') {
      burst(e.x, e.y, ['#ffd45c', '#fff3a0', '#f0a02c', '#fff'], 50, 100, 60);
      if (live) {
        sfx.level();
        say('You did it! Free level!', 2);
      }
    } else if (e.t === 'holdover') {
      if (live) say('The golden circle is gone', 1.5);
    } else if (e.t === 'rainbow') {
      if (live) {
        sfx.rainbow();
        say('Look, a rainbow!', 3);
      }
    } else if (e.t === 'pot') {
      burst(e.x, e.y, ['#ffd45c', '#fff3a0', '#f0a02c', '#fff'], 70, 110, 80);
      if (live) {
        sfx.pot();
        say('You found the pot of gold!', 2.5);
      }
    } else if (e.t === 'toss') {
      if (live) sfx.toss();
    } else if (e.t === 'rustle') {
      burst(e.x, e.y, ['#84c850', '#4ca044', '#2f7c3c'], 18, 60, 45);
      if (live) sfx.rustle();
    } else if (e.t === 'poke') {
      if (live) sfx.poke();
    } else if (e.t === 'lift') {
      /* the red circle shows it */
    } else if (e.t === 'breath') {
      if (live) sfx.breath();
    } else if (e.t === 'growl') {
      if (live) {
        sfx.growl();
        if (Math.hypot(g.p.x - e.x, g.p.y - e.y) < 400) shake = calm.matches ? 0 : 5;
      }
    } else if (e.t === 'smash') {
      burst(e.x, e.y, ['#8c4a28', '#c88c3c', '#6a3420', '#f0e4c8'], 30, 90, 50);
      for (let i = 0; i < 7; i++) puffs.push({ x: e.x + R(28), y: e.y + R(20), t: -i * 0.02 });
      if (live) {
        sfx.smash();
        if (Math.hypot(g.p.x - e.x, g.p.y - e.y) < 260) shake = calm.matches ? 0 : 4;
      }
    } else if (e.t === 'splat') {
      burst(e.x, e.y, ['#e8402c', '#b02430', '#ffa080', '#ffe08a'], 16, 60, 35);
      if (live) sfx.splat();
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
      if (live && mine()) {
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
        const n = e.red + e.purple + (e.troll || 0);
        say(
          n === 1
            ? e.troll
              ? 'An angry troll! Dodge through his growl!'
              : 'Here comes the axe boss!'
            : g.waves === 3 && e.purple
              ? 'Watch out for the purple giant!'
              : `${n} bosses are coming!`,
          2.5,
        );
      }
    } else if (e.t === 'throw') {
      if (live) sfx.throw();
    } else if (e.t === 'thud') {
      burst(e.x, e.y, ['#c8844a', '#84c850', '#7a4628'], 5, 40, 30);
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
    } else if (e.t === 'dodge') {
      gust(e.x, e.y, e.a);
      f.cutAt = { x: e.x, y: e.y };
      if (live) sfx.dodge();
    } else if (e.t === 'ready') {
      if (live) sfx.ready();
    } else if (e.t === 'magnet') {
      burst(g.p.x, g.p.y, ['#e8483c', '#f4fbff', '#8fe0ff'], 24, 70, 50);
      if (live) {
        sfx.magnet();
        say('All gems come to you!', 1.8);
      }
    } else if (e.t === 'heal') {
      burst(g.p.x, g.p.y, ['#f43c48', '#ffc0b8', '#fff'], 14, 40, 50);
      if (live) sfx.heal();
    } else if (e.t === 'fallen') {
      burst(g.p.x, g.p.y, ['#f43c48', '#ffc0b8', '#fff'], 30, 80, 60);
      if (live) {
        sfx.lost();
        say(mine() ? 'You are down! A friend can help you up' : 'A friend is down! Stand next to them', 3.5);
      }
    } else if (e.t === 'back') {
      burst(e.x, e.y, ['#8fe0ff', '#fff', '#f43c48'], 30, 70, 70);
      if (live) {
        sfx.heal();
        say(mine() ? 'You are back!' : 'Your friend is back!', 2);
      }
    } else if (e.t === 'lost') {
      killer = e.from;
      if (live) sfx.lost();
    }
  }
  g.me = g.heroes[g.home];
  g.events.length = 0;
}

// ---------- drawing ----------
function draw() {
  const p = g.p,
    tx = clamp(p.x, W / 2, g.map.w - W / 2),
    ty = clamp(p.y - 6, H / 2, g.map.h - H / 2);
  cam.x = clamp(cam.x + (tx - cam.x) * 0.14, W / 2, g.map.w - W / 2);
  cam.y = clamp(cam.y + (ty - cam.y) * 0.14, H / 2, g.map.h - H / 2);
  const ox = Math.round(cam.x - W / 2 + R(shake)),
    oy = Math.round(cam.y - H / 2 + R(shake));
  bx.setTransform(1, 0, 0, 1, 0, 0);
  bx.fillStyle = '#2f6a34';
  bx.fillRect(0, 0, W, H);
  bx.translate(-ox, -oy);
  bx.drawImage(ground(g.land), 0, 0);
  if (g.hold) circle(g.hold);
  const every = (k) => g.heroes.flatMap((h) => h[k]),
    zones = every('zones'),
    sprouts = every('sprout').filter(Boolean);
  for (const q of every('puddles')) puddle(q);
  // shadows
  bx.fillStyle = 'rgba(60,20,30,.32)';
  const shadow = (x, y, w) => {
    x = Math.round(x);
    y = Math.round(y);
    bx.fillRect(x - w, y - 1, w * 2, 3);
    bx.fillRect(x - w + 2, y - 2, w * 2 - 4, 5);
  };
  for (const q of g.gobs)
    if (q.type === 'bush') shadow(q.x, q.y, 12);
    else if (q.age > RISE) shadow(q.x, q.y, q.boss ? q.r + 3 : 7);
  for (const m of g.axes) shadow(m.x, m.y, 5);
  // only what is on the screen gets drawn. Pictures are up to 72 high
  const seen = [...g.solids, ...(g.map.decor || [])].filter((s) => {
    // the house is much bigger than everything else, and walls and water are a part of the ground
    const m = s.kind === 'house' ? 130 : 0;
    if (!art.prop[s.kind] && s.kind !== 'picket') return false;
    return s.x > ox - 60 - m && s.x < ox + W + 60 + m && s.y > oy - 60 && s.y < oy + H + 85 + m;
  });
  ripples(ox, oy);
  bx.fillStyle = 'rgba(60,20,30,.32)';
  for (const s of seen)
    if (!['house', 'rail', 'picket'].includes(s.kind))
      shadow(s.x, s.w ? s.y + s.h / 2 : s.y, s.w ? s.w / 2 + 3 : s.r + 2);
  const present = g.heroes.filter((h) => !h.gone);
  for (const h of present) shadow(h.p.x, h.p.y, 7);
  for (const q of sprouts) shadow(q.x, q.y, 6);
  for (const q of g.gobs) if (q.act) warning(q);
  for (const w of g.rings) wave(w);
  for (const h of present) if (g.heroes.length > 1 && h.p.hp <= 0 && g.state === 'play') helpRing(h.p);
  if (g.grass) strange(g.grass);
  for (const m of g.gems) {
    if (m.x < ox - 9 || m.x > ox + W + 9 || m.y < oy - 9 || m.y > oy + H + 20) continue;
    const i = art.gem[Math.floor(clock * 4 + m.x) % 2],
      hop = m.t < 0.25 ? Math.sin((m.t / 0.25) * Math.PI) * 8 : 0;
    bx.drawImage(i, Math.round(m.x - 4), Math.round(m.y - 8 - hop));
  }
  for (const m of g.magnets) {
    // it blinks a little, so it is easy to find between the gems
    const x = Math.round(m.x),
      y = Math.round(m.y - 14 + Math.sin(clock * 5) * 2),
      r = Math.floor(clock * 6) % 2 ? 13 : 11;
    bx.fillStyle = 'rgba(255,246,200,.5)';
    bx.fillRect(x - r, y - 6, r * 2, 12);
    bx.fillRect(x - 6, y - r, 12, r * 2);
    bx.drawImage(art.icons.sword.magnet, x - 12, y - 10);
  }
  for (const f of g.food) bx.drawImage(art.heart, Math.round(f.x - 6), Math.round(f.y - 14 + Math.sin(clock * 5) * 2));
  // everybody who stands lower on the screen stands in front, but a crowd must not hide the hero
  const heroOf = new Map(present.map((h) => [h.p, h])),
    low = (q) => (heroOf.has(q) ? q.y + 13 : q.w ? q.y + q.h / 2 : q.y),
    here = (q) => q.x > ox - 50 && q.x < ox + W + 50 && q.y > oy - 20 && q.y < oy + H + 90,
    all = [
      ...g.gobs.filter(here),
      ...seen,
      ...zones.filter((z) => z.what === 'plant'),
      ...sprouts,
      ...heroOf.keys(),
    ].sort((a, b) => low(a) - low(b));
  for (const q of all) {
    if (heroOf.has(q)) {
      g.me = heroOf.get(q);
      farmer();
      g.me = g.heroes[g.home];
    } else if (sprouts.includes(q)) helper(q);
    else if (q.what) flower(q);
    else if (q.kind) {
      const c = q.kind === 'picket' ? [art.picket(q.w, q.h)] : art.prop[q.kind],
        i = c[q.look ?? Math.floor(clock * (q.kind === 'swing' ? 5 : 8) + q.x) % c.length],
        foot = q.w ? q.y + q.h / 2 : q.y;
      // a tree or a shed is see-through while the hero is behind it
      const hides = q.stops && p.y < foot && p.y > foot - i.height && Math.abs(p.x - q.x) < i.width / 2 + 6;
      if (hides) bx.globalAlpha = 0.45;
      if (q.kind === 'house') {
        // the roof goes away when the hero is in the house, and lets the hero shine through behind it
        const behind = p.y < foot && p.y > foot - i.height && Math.abs(p.x - q.x) < i.width / 2,
          to = g.inside(p.x, p.y) ? 0 : behind ? 0.5 : 1;
        roof += Math.max(-0.06, Math.min(0.06, to - roof));
        bx.globalAlpha = roof;
      }
      if (bx.globalAlpha > 0.01) bx.drawImage(i, Math.round(q.x - i.width / 2), Math.round(foot - i.height + 3));
      if (q.kind === 'house') smoke(q.x - 57, foot - i.height + 3);
      if (q.kind === 'mill') turned(art.sails, q.x, foot - i.height + 30, clock * 0.7, -41, -41);
      bx.globalAlpha = 1;
    } else q.boss ? theBoss(q) : q.type === 'bush' ? falseBush(q) : goblin(q);
  }
  for (const m of g.axes) {
    const a = m.t * 13 * (Math.cos(m.a) < 0 ? -1 : 1);
    m.tomato ? turned(art.tomatoBall, m.x, m.y - 10, a * 0.5, -5, -5) : turned(art.axe, m.x, m.y - 12, a, -10, -10);
  }
  for (const m of every('spits'))
    turned(art.drop, m.x, m.y - 8 - Math.sin((1 - m.far / m.way) * Math.PI) * m.way * 0.14, m.a, -6, -5);
  for (const m of every('leaves')) {
    // up in a low bow and down again, with a mark on the ground where it lands
    const up = 9 + Math.sin((1 - m.far / m.way) * Math.PI) * m.way * 0.16;
    bx.fillStyle = 'rgba(60,20,30,.3)';
    bx.fillRect(Math.round(m.x - 5), Math.round(m.y - 1), 10, 3);
    const lx = m.x + Math.cos(m.a) * m.far,
      ly = m.y + Math.sin(m.a) * m.far;
    bx.fillStyle = 'rgba(255,255,255,.95)';
    for (let i = 0; i < 10; i++) {
      const q = i * 0.628 + m.t * 2;
      bx.fillRect(Math.round(lx + Math.cos(q) * 10), Math.round(ly + Math.sin(q) * 7), 2, 2);
    }
    turned(art.leaves, m.x, m.y - up, m.t * 7, -10, -10);
    // a few loose leaves behind it
    for (let i = 1; i < 5; i++) {
      const w = Math.sin(m.t * 11 + i * 2) * 5;
      bx.fillStyle = i % 2 ? '#84c850' : '#4ca044';
      bx.fillRect(
        Math.round(m.x - Math.cos(m.a) * (6 + i * 5) - Math.sin(m.a) * w),
        Math.round(m.y - up - Math.sin(m.a) * (6 + i * 5) + Math.cos(m.a) * w),
        3,
        2,
      );
    }
  }
  for (const m of every('arrows')) {
    if (m.look === 'dagger') turned(art.dagger, m.x, m.y - 9, m.a, -10, -4);
    else if (m.look === 'seed') turned(art.seed, m.x, m.y - 14, m.a, -4, -3);
    else turned(art.arrow, m.x, m.y - 9, m.a, -10, -3);
  }
  for (const z of zones)
    if (z.what === 'rain') rain(z);
    else if (z.what === 'whirl') whirl(z);
  everyHero(() => {
    if (g.p.hp > 0)
      ({
        sword: blade,
        bow: bowInHand,
        staff: staffInHand,
        plant: () => {},
        daggers: g.p.glide > 0 ? () => {} : twoDaggers,
      })[g.who]();
  });
  for (const q of pops) leafRing(q);
  for (const w of wind) breeze(w);
  everyHero(through);
  friendly(ox, oy);
  // under the hero: one small bar for every dodge, while they are not all ready
  if (g.state !== 'lost' && p.dodges < g.most) {
    const w = g.most > 2 ? 7 : 10,
      x = Math.round(p.x - (g.most * (w + 1)) / 2),
      y = Math.round(p.y) + 5;
    bx.fillStyle = '#3a1a24';
    bx.fillRect(x - 1, y, g.most * (w + 1) + 1, 4);
    for (let q = 0; q <= p.dodges; q++) {
      const full = q < p.dodges;
      bx.fillStyle = full ? '#8fe0ff' : '#4a86b8';
      bx.fillRect(x + q * (w + 1), y + 1, full ? w : Math.round(w * (1 - p.rest / DODGE.wait)), 2);
    }
  }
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
  if (g.rainbow) {
    sky(g.rainbow);
    goldPot(g.rainbow); // in front of the rainbow, so it is easy to see
  }
  // the way to the circle, when it is not on the screen
  if (g.hold) {
    const { x, y } = g.hold,
      ax = clamp(x, ox + 24, ox + W - 24),
      ay = clamp(y, oy + 52, oy + H - 48),
      far = Math.hypot(x - ax, y - ay);
    if (far > 30) {
      const a = Math.atan2(y - ay, x - ax),
        hop = Math.sin(clock * 8) * 2;
      turned(art.way, ax + Math.cos(a) * hop, ay + Math.sin(a) * hop, a, -9, -9);
    }
  }
  // warm light around the torches
  bx.globalCompositeOperation = 'soft-light';
  for (const s of seen) {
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
// the pitchfork or the daggers cut all the way through a dodge
function through() {
  const { p } = g,
    { cutAt } = its();
  if (CUTS.includes(g.who) && p.glide > 0 && cutAt) {
    const c = Math.cos(p.way),
      s = Math.sin(p.way),
      len = Math.hypot(p.x - cutAt.x, p.y - cutAt.y),
      k = p.glide / (DODGE.time + DODGE.after);
    for (let q = 0; q < len; q++) {
      // thin at the start, wide in the middle
      const w = Math.sin((q / (len || 1)) * Math.PI) * 5 * k;
      bx.fillStyle = q % 9 < 7 ? '#fff' : '#9ccdf4';
      bx.fillRect(
        Math.round(cutAt.x + c * q - Math.abs(s) * w),
        Math.round(cutAt.y - 9 + s * q - Math.abs(c) * w),
        1 + Math.abs(s) * w * 2,
        1 + Math.abs(c) * w * 2,
      );
    }
    if (g.who === 'sword') turned(art.fork, p.x, p.y - 8, p.way, 1, -6);
    else for (const side of [-9, 1]) turned(art.dagger, p.x, p.y - 8, p.way, 7, side);
  }
}
// next to a fallen hero: how far the help is
function helpRing(p) {
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
    bx.fillStyle = i < 40 * (p.help / PAIR.help) ? '#8fe0ff' : i % 2 ? '#fff' : '#f43c48';
    bx.fillRect(Math.round(p.x + Math.cos(a) * PAIR.touch - 1), Math.round(p.y + Math.sin(a) * PAIR.touch - 1), 3, 3);
  }
}
// a small mark over every friend, or at the edge of the screen when the friend is somewhere else
function friendly(ox, oy) {
  for (const h of g.heroes) {
    if (h === g.me || h.gone) continue;
    const { x, y, hp } = h.p,
      ax = clamp(x, ox + 20, ox + W - 20),
      ay = clamp(y, oy + 48, oy + H - 44),
      hop = Math.round(Math.sin(clock * 5) * 1.5);
    bx.fillStyle = hp > 0 || clock % 0.6 < 0.3 ? TEAM[g.heroes.indexOf(h)] : '#f43c48';
    if (Math.hypot(x - ax, y - ay) < 14) {
      for (let i = 0; i < 4; i++) bx.fillRect(Math.round(x) - 4 + i, Math.round(y) - 42 + hop + i, 8 - i * 2, 1);
      continue;
    }
    const a = Math.atan2(y - ay, x - ax);
    for (let i = 0; i < 12; i++)
      for (let s = -(12 - i) / 2; s <= (12 - i) / 2; s++)
        bx.fillRect(
          Math.round(ax + Math.cos(a) * (i + hop) - Math.sin(a) * s),
          Math.round(ay + Math.sin(a) * (i + hop) + Math.cos(a) * s),
          2,
          2,
        );
  }
}
function goblin(q) {
  q.look ??= { quick: 4, pot: 5, tomato: 6 }[q.type] ?? (q.hp > 1 ? 3 : (Math.random() * 3) | 0);
  const f = Math.floor(q.walk) % 4,
    set = art.goblins[q.look],
    i = (q.near ? set.hug : set.walk)[q.dir][f],
    x = Math.round(q.x - art.GOW / 2),
    y = Math.round(q.y - art.GOH + 2);
  if (q.age >= RISE) {
    bx.drawImage(i, x, y);
    // a tomato: in the hand, or high up just before the throw
    if (q.type === 'tomato' && (q.aims || q.wait < 2))
      bx.drawImage(art.tomatoBall, Math.round(q.x + (q.dir === 'left' ? -15 : 5)), q.aims ? y - 9 : y + 9);
    return;
  }
  // climbing out of the ground
  const h = Math.max(1, Math.round((q.age / RISE) * (art.GOH - 2)));
  bx.fillStyle = '#6a3420';
  bx.fillRect(x + 4, y + art.GOH - 5, 16, 5);
  bx.fillStyle = '#3f1c18';
  bx.fillRect(x + 6, y + art.GOH - 4, 12, 3);
  bx.drawImage(i, 0, 0, art.GOW, h, x, y + art.GOH - 2 - h, art.GOW, h);
}
let roof = 1; // how much of the roof of the farm house is there
function smoke(x, y) {
  for (let k = 0; k < 5; k++) {
    const t = (clock * 0.35 + k / 5) % 1,
      r = Math.round(2 + t * 5);
    bx.globalAlpha = roof * (1 - t) * 0.6;
    bx.fillStyle = '#f4f0ec';
    bx.fillRect(Math.round(x + Math.sin(t * 5 + k) * 3 + t * 12) - r, Math.round(y - t * 34) - r + 1, r * 2, r * 2 - 2);
    bx.fillRect(Math.round(x + Math.sin(t * 5 + k) * 3 + t * 12) - r + 1, Math.round(y - t * 34) - r, r * 2 - 2, r * 2);
  }
  bx.globalAlpha = 1;
}
// light lines swim down the river, but not over the bridges
function ripples(ox, oy) {
  const { river } = g.map;
  if (!river) return;
  bx.fillStyle = 'rgba(214,244,250,.75)';
  const span = g.map.h - 110;
  for (let k = 0; k < span / 13; k++) {
    const y = 76 + ((k * 13 + clock * 22) % span),
      x = river.mid(y) + Math.sin(k * 7.3) * 23;
    if (y < oy - 4 || y > oy + H + 4 || x < ox - 20 || x > ox + W + 20) continue;
    if (river.bridges.some((b) => Math.abs(y - b.y) < b.h / 2 + 6)) continue;
    const w = 5 + (k % 3) * 3;
    bx.fillRect(Math.round(x - w / 2), Math.round(y), w, 1);
    bx.fillRect(Math.round(x - w / 2) + 2, Math.round(y) + 2, w - 3, 1);
  }
}
// It looks exactly like a real bush. Only sometimes two eyes shine for a moment
function falseBush(q) {
  const i = art.prop.bush[q.leaf],
    up = q.age < RISE ? 0 : Math.abs(Math.sin(q.walk * 1.6)) * 3,
    shake = !q.asleep && (q.age < RISE || q.aims) ? R(1.3) : 0,
    x = Math.round(q.x - i.width / 2 + shake),
    y = Math.round(q.y - i.height + 3 - up);
  if (q.asleep) {
    bx.drawImage(i, x, y);
    if ((clock + q.x * 0.37) % 9 < 0.22) {
      bx.fillStyle = '#ffe054';
      for (const e of [-5, 3]) bx.fillRect(Math.round(q.x) + e, y + 14, 2, 1);
    }
    return;
  }
  const a = q.aims || q.wait > BUSH.wait - 0.2 ? q.mark : { right: 0, down: 1.57, left: 3.14, up: -1.57 }[q.dir],
    // back before the stab, then far out
    far = q.wait > BUSH.wait - 0.2 ? 20 : q.aims ? -3 : 6,
    sticks = () => {
      for (const s of [-1, 1])
        turned(
          art.stick,
          q.x + Math.cos(a) * far - Math.sin(a) * s * 8,
          q.y - 9 - up + Math.sin(a) * far + Math.cos(a) * s * 6,
          a + (q.aims ? s * -0.12 : 0),
          -2,
          -3,
        );
    };
  if (q.dir === 'up') sticks();
  bx.drawImage(i, x, y);
  if (q.dir !== 'up') {
    const o = { left: -4, right: 4 }[q.dir] || 0;
    for (const [e, k] of [
      [-7, 1],
      [2, -1],
    ]) {
      bx.fillStyle = '#1f2a20';
      bx.fillRect(Math.round(q.x) + e + o - 1, y + 11, 7, 6);
      bx.fillStyle = '#ffe054';
      bx.fillRect(Math.round(q.x) + e + o, y + 13, 5, 3);
      bx.fillRect(Math.round(q.x) + e + o + (k > 0 ? 0 : 2), y + 12, 3, 1);
      bx.fillStyle = '#c21c30';
      bx.fillRect(Math.round(q.x) + e + o + 2, y + 13, 2, 3);
    }
    bx.fillStyle = '#1f2a20';
    bx.fillRect(Math.round(q.x) - 5 + o, y + 19, 11, 3);
    bx.fillStyle = '#fff';
    for (const e of [-4, 0, 4]) bx.fillRect(Math.round(q.x) + e + o, y + 19, 2, 2);
  }
  if (q.dir !== 'up') sticks();
}
// where the fist of the troll lands, and the breath before a growl
function warning(q) {
  const smash = q.act === 'smash',
    k = 1 - q.left / (smash ? TROLL.aim : TROLL.breath),
    x = q.x + (smash ? Math.cos(q.mark) * TROLL.far : 0),
    y = q.y + (smash ? Math.sin(q.mark) * TROLL.far : 0),
    r = smash ? TROLL.smash : 90 - k * 60;
  if (smash) {
    bx.fillStyle = `rgba(216,40,40,${0.14 + k * 0.26})`;
    for (let j = -r; j <= r; j++) {
      const w = Math.sqrt(r * r - j * j);
      bx.fillRect(Math.round(x - w), Math.round(y + j), Math.round(w * 2), 1);
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + k;
    bx.fillStyle = smash ? '#e8402c' : i % 2 ? '#ffe054' : '#fff';
    bx.fillRect(Math.round(x + Math.cos(a) * r - 1), Math.round(y + Math.sin(a) * r - 1), 3, 2);
  }
}
// the growl: rings that get wider
function wave(w) {
  const end = Math.min(1, (TROLL.wave - w.r) / 60);
  for (const [back, c, s] of [
    [0, '255,255,255', 4],
    [5, '255,224,84', 3],
    [11, '240,130,40', 2],
  ]) {
    const r = w.r - back,
      n = Math.ceil(r * 2.2);
    if (r < 4) continue;
    bx.fillStyle = `rgba(${c},${0.9 * end})`;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      bx.fillRect(
        Math.round(w.x + Math.cos(a) * (r + Math.sin(a * 14 + w.t * 20) * 1.5) - s / 2),
        Math.round(w.y + Math.sin(a) * (r + Math.sin(a * 14 + w.t * 20) * 1.5) - s / 2),
        s,
        s,
      );
    }
  }
}
function theBoss(q) {
  const troll = q.boss === 'troll',
    f = q.aims ? 0 : Math.floor(q.walk) % 4,
    pose = troll ? { smash: 'lift', growl: 'growl' }[q.act] || 'walk' : q.aims || q.near ? 'hug' : 'walk',
    i = art.boss[q.boss][q.hurt ? 'hurt' : pose][q.dir][f],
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
  if (troll) {
    /* only his fists */
  } else if (q.aims) turned(art.axe, q.x + s * 12 * k + R(1), y - 3, s * 0.5, -w / 2, -w / 2, w, w);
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
// the hero leaves pale copies behind
function ghost(q) {
  bx.globalAlpha = 0.5 * (1 - q.t / 0.28);
  bx.drawImage(art.ghosts[g.who][q.dir][q.f], Math.round(q.x - art.HW / 2), Math.round(q.y - art.HH + 3));
  bx.globalAlpha = 1;
}
function breeze(w) {
  if (w.t < 0) return;
  const k = w.t / 0.38,
    c = Math.cos(w.a),
    s = Math.sin(w.a);
  bx.fillStyle = `rgba(255,255,255,${(1 - k) * 0.85})`;
  if (w.curl) {
    // a curl that rolls up
    for (let i = 0; i < 30 * Math.min(1, k * 2.5); i++) {
      const b = w.a + Math.PI + w.curl * i * 0.2,
        r = 10 - i * 0.27;
      bx.fillRect(Math.round(w.x + Math.cos(b) * r), Math.round(w.y + Math.sin(b) * r), i < 18 ? 2 : 1, 1);
    }
    return;
  }
  // a line gets drawn quickly and its tail follows
  const from = w.len * Math.max(0, k * 1.6 - 0.6),
    to = w.len * Math.min(1, k * 3);
  for (let i = from; i < to; i++)
    bx.fillRect(
      Math.round(w.x + c * i),
      Math.round(w.y + s * i + Math.sin(i / 7 + w.len) * 1.2),
      1,
      i > w.len * 0.4 ? 2 : 1,
    );
}
function farmer() {
  const p = g.p,
    x = Math.round(p.x - art.HW / 2),
    y = Math.round(p.y - art.HH + 3);
  if (g.state === 'lost' || p.hp <= 0) {
    // lies down on the ground
    bx.save();
    bx.translate(Math.round(p.x), Math.round(p.y));
    bx.rotate(Math.PI / 2);
    bx.drawImage(art.heroes[g.who].down[0], -14, -10);
    return bx.restore();
  }
  for (const q of its().ghosts) ghost(q);
  // no blinking during a dodge
  if (p.glide > 0 || !(p.safe > 0 && Math.floor(clock * 14) % 2))
    bx.drawImage(art.heroes[g.who][p.dir][p.moving ? Math.floor(p.walk) % 4 : 0], x, y);
}
function turned(c, x, y, a, dx, dy, w = c.width, h = c.height) {
  bx.save();
  bx.translate(Math.round(x), Math.round(y));
  bx.rotate(a);
  bx.drawImage(c, dx, dy, w, h);
  bx.restore();
}
// with the mouse the bow points at the mouse. Otherwise the bow points where the last arrow went, and after a while where the hero walks
const facing = (last) =>
  mode === 'play' && mine() && Number.isFinite(aimed())
    ? aimed()
    : last
      ? last.a
      : { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[g.p.dir];
function bowInHand() {
  const p = g.p,
    { shot } = its(),
    a = facing(shot);
  turned(art.bow[shot && shot.t > 0.12 ? 1 : 0], p.x + Math.cos(a) * 9, p.y - 8 + Math.sin(a) * 7, a, -8, -12);
}
// the staff stands next to the hero and tips forward when the leaves fly
function staffInHand() {
  const p = g.p,
    { shot } = its(),
    a = facing(shot),
    side = Math.cos(a) < 0 ? -1 : 1,
    k = shot ? Math.max(0, 1 - shot.t / 0.35) : 0;
  turned(art.staff, p.x + side * 9, p.y - 5, -Math.PI / 2 + side * (0.12 + k * 0.9), -12, -6);
}
const STAB = 0.16;
// one dagger flies forward, the other one waits at the side
function twoDaggers() {
  const p = g.p,
    { stab } = its(),
    a = facing(stab),
    c = Math.cos(a),
    s = Math.sin(a),
    k = stab ? Math.sin(clamp(stab.t / STAB, 0, 1) * Math.PI) : 0;
  for (const side of [-1, 1]) {
    const on = stab?.side === side ? k : 0,
      far = 6 + on * (g.reach - 22),
      off = side * (6 - on * 3),
      x = p.x + c * far - s * off,
      y = p.y - 7 + s * far + c * off;
    if (on > 0.1) {
      // a sharp white line along the stab, as wide as the stab hits
      for (let q = 10; q < far + 14; q++) {
        const w = (q / (far + 14)) * (g.line - 5) * on * (q > far + 6 ? (far + 14 - q) / 8 : 1);
        bx.fillStyle = q > far * 0.6 ? 'rgba(255,255,255,.8)' : 'rgba(214,190,255,.5)';
        for (const e of [-1, 1])
          bx.fillRect(Math.round(p.x + c * q - s * w * e), Math.round(p.y - 7 + s * q + c * w * e), 1, 1);
      }
    }
    turned(art.dagger, x, y, a, -3, -4);
  }
}
// a poison puddle: a wobbly edge and bubbles that pop. It dries out at the end
function puddle(q) {
  const size = Math.min(1, q.t * 8, (q.life - q.t) * 2.5),
    r = q.r * size;
  for (const [grow, c] of [
    [0, 'rgba(51,25,79,.75)'],
    [-2, 'rgba(138,60,192,.78)'],
    [-r * 0.45, 'rgba(172,96,220,.7)'],
  ])
    for (let y = -Math.floor(r + grow); y <= r + grow; y++) {
      const w = Math.sqrt((r + grow) ** 2 - y * y) + Math.sin(y * 0.7 + q.x + q.t * 3) * 1.4;
      bx.fillStyle = c;
      if (w > 0) bx.fillRect(Math.round(q.x - w), Math.round(q.y + y), Math.round(w * 2), 1);
    }
  for (let i = 0; i < 7; i++) {
    const k = (q.t * 1.3 + i * 0.37) % 1,
      a = i * 2.4 + q.x,
      d = r * (0.25 + ((i * 5) % 7) * 0.09),
      s = k < 0.7 ? 1 + Math.round(k * 3) : 1;
    bx.fillStyle = i % 3 ? '#b4f03c' : '#e4ff70';
    bx.fillRect(Math.round(q.x + Math.cos(a) * d), Math.round(q.y + Math.sin(a) * d), s, s);
  }
}
// Nightshade's sprout, with a small bar for its hp
function helper(s) {
  const x = Math.round(s.x),
    y = Math.round(s.y);
  bx.save();
  bx.translate(x, y + 2);
  if (s.dir < 0) bx.scale(-1, 1);
  if (!(s.safe > 0 && Math.floor(clock * 14) % 2))
    bx.drawImage(art.sprout[s.bite < 0.2 ? 2 : s.moving ? Math.floor(s.walk) % 2 : 0], -9, -19);
  bx.restore();
  bx.fillStyle = '#3a1a24';
  bx.fillRect(x - 9, y - 23, 18, 4);
  bx.fillStyle = '#84d85c';
  bx.fillRect(x - 8, y - 22, Math.ceil((16 * s.hp) / s.full), 2);
}
// the strange grass. Nobody tells the player about it; it only moves a little and glints now and then
function strange(q) {
  bx.drawImage(art.grass[Math.floor(clock * 1.5) % 2], Math.round(q.x - 8), Math.round(q.y - 10));
  const k = clock % 3;
  bx.fillStyle = '#fff';
  if (k < 0.3) bx.fillRect(Math.round(q.x + 2), Math.round(q.y - 9), 2, 2);
  for (let i = 0; i < 20 * (q.still / GRASS.stay); i++) {
    const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
    bx.fillStyle = '#7cdcb0';
    bx.fillRect(Math.round(q.x + Math.cos(a) * 14 - 1), Math.round(q.y - 2 + Math.sin(a) * 12 - 1), 3, 3);
  }
}
// the golden circle on the ground. It fills up while the hero stays in it
function circle(h) {
  const r = HOLD.r * Math.min(1, h.t * 3),
    part = h.got / HOLD.stay;
  // it blinks before it goes away
  if (!h.inside && HOLD.life - h.t < 5 && Math.floor(h.t * 5) % 2) return;
  for (let y = -r; y <= r; y++) {
    const w = Math.sqrt(r * r - y * y);
    bx.fillStyle = y > r - part * r * 2 ? 'rgba(255,224,96,.62)' : 'rgba(255,224,96,.26)';
    bx.fillRect(Math.round(h.x - w), Math.round(h.y + y), Math.round(w * 2), 1);
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + h.t * 0.5;
    bx.fillStyle = i % 4 < 2 ? '#fff3a0' : '#f0a02c';
    bx.fillRect(Math.round(h.x + Math.cos(a) * r - 2), Math.round(h.y + Math.sin(a) * r - 1), 4, 3);
  }
}
function goldPot(q) {
  if (q.t < 1.2) return; // the rainbow has to land first
  bx.fillStyle = 'rgba(60,20,30,.32)';
  bx.fillRect(Math.round(q.x - 11), Math.round(q.y - 1), 22, 4);
  bx.drawImage(art.pot[Math.floor(clock * 4) % 2], Math.round(q.x - 13), Math.round(q.y - 22));
  for (let i = 0; i < 5; i++) {
    const k = (clock * 0.9 + i / 5) % 1;
    bx.fillStyle = i % 2 ? '#fff' : '#ffe27a';
    bx.fillRect(
      Math.round(q.x + Math.sin(i * 2.4) * 13),
      Math.round(q.y - 12 - k * 24),
      k < 0.6 ? 2 : 1,
      k < 0.6 ? 2 : 1,
    );
  }
}
// The rainbow is far up in the sky and over everything. It grows from the hero to the pot
const COLORS = ['#f0503c', '#f8963c', '#ffe05c', '#6cc850', '#4a9cf0', '#a05cd8'];
function sky(q) {
  const dx = q.x - q.fx,
    dy = q.y - q.fy,
    up = Math.hypot(dx, dy) * 0.36,
    grown = Math.min(1, q.t / 1.2),
    N = 60,
    spots = [];
  for (let i = 0; i <= N * grown; i++) {
    const k = i / N,
      // which way the bow goes here, so all colours stay next to each other
      a = Math.atan2(dy - up * 4 * (1 - 2 * k), dx);
    spots.push([q.fx + dx * k, q.fy + dy * k - up * 4 * k * (1 - k), Math.sin(a), -Math.cos(a)]);
  }
  bx.save();
  bx.globalAlpha = 0.62 * Math.min(1, (RAINBOW.life - q.t) / 3);
  bx.lineWidth = 5;
  COLORS.forEach((c, j) => {
    const side = (dx > 0 ? 1 : -1) * (12.5 - j * 5);
    bx.strokeStyle = c;
    bx.beginPath();
    for (const [x, y, nx, ny] of spots) bx.lineTo(x + nx * side, y + ny * side);
    bx.stroke();
  });
  bx.restore();
}
// the Farmer's plant: grows, looks around, opens its mouth to shoot, and blinks before it is gone
function flower(z) {
  const { grow, life, every } = POWER.sword,
    age = z.t / grow,
    left = grow + life - z.t;
  if (left < 1.5 && Math.floor(left * 8) % 2) return;
  const i = art.plant[age < 0.5 ? 0 : age < 1 ? 1 : z.next > every * 0.55 ? 3 : 2],
    lean = age < 1 ? 0 : Math.round(Math.sin(z.t * 4));
  bx.fillStyle = 'rgba(60,20,30,.32)';
  bx.fillRect(Math.round(z.x - 9), Math.round(z.y - 1), 18, 3);
  bx.save();
  bx.translate(Math.round(z.x) + lean, Math.round(z.y) + 2);
  // it looks at the goblins
  if (Math.cos(z.a) < 0) bx.scale(-1, 1);
  bx.drawImage(i, -14, -33);
  bx.restore();
}
// arrows that fall from the sky; each of them has its own place and moment
function rain(z) {
  const { r, life } = POWER.bow,
    end = Math.min(1, (life - z.t) * 3);
  bx.fillStyle = `rgba(60,20,30,${0.16 * end})`;
  for (let y = -r; y <= r; y += 2) {
    const w = Math.sqrt(r * r - y * y);
    bx.fillRect(Math.round(z.x - w), Math.round(z.y + y), Math.round(w * 2), 1);
  }
  for (let i = 0; i < 40; i++) {
    const a = i * 0.157 + z.t * 0.6;
    bx.fillStyle = i % 2 ? '#fff' : '#ffd45c';
    if (end > 0.3) bx.fillRect(Math.round(z.x + Math.cos(a) * r), Math.round(z.y + Math.sin(a) * r), 2, 1);
  }
  for (let i = 0; i < 26; i++) {
    const clockwork = z.t / 0.42 + i / 26,
      turn = Math.floor(clockwork),
      k = clockwork - turn,
      a = i * 2.4 + turn * 1.7,
      d = r * 0.94 * Math.sqrt(((i * 7 + turn * 11) % 26) / 26),
      x = z.x + Math.cos(a) * d,
      y = z.y + Math.sin(a) * d;
    if (z.t - k * 0.42 < 0 || (k < 0.75 && life - z.t < (0.75 - k) * 0.42)) continue;
    // falls first, then sticks in the ground for a moment
    turned(art.arrow, x + 10 * Math.max(0, 0.75 - k), y - 5 - Math.max(0, 0.75 - k) * 170, Math.PI / 2 + 0.12, -10, -3);
  }
}
// rings of leaves around the Leprechaun, as wide as they hit
function whirl(z) {
  const { r, life } = POWER.staff,
    size = Math.min(1, z.t * 5, (life - z.t) * 4);
  // wind: white curved lines that chase each other
  for (let i = 0; i < 6; i++) {
    const from = i * 1.047 + z.t * 9,
      d = r * size * (i % 2 ? 0.95 : 0.6);
    for (let q = 0; q < 24; q++) {
      bx.fillStyle = `rgba(255,255,255,${(q / 24) * 0.8})`;
      const a = from + q * 0.03;
      bx.fillRect(Math.round(z.x + Math.cos(a) * d), Math.round(z.y - 6 + Math.sin(a) * d), 2, q > 14 ? 2 : 1);
    }
  }
  for (let i = 0; i < 30; i++) {
    const ring = i % 3,
      a = i * 0.628 + ring * 0.4 + z.t * (8 - ring * 1.6),
      d = r * size * (1 - ring * 0.28) + Math.sin(i * 3 + z.t * 9) * 3;
    turned(art.leaf[(i + ring) % 3], z.x + Math.cos(a) * d, z.y - 6 + Math.sin(a) * d, a + 1.8, -6, -4);
  }
}
// the leaves fly out in a ring as wide as the burst hits
function leafRing(q) {
  const k = q.t / 0.35,
    far = q.r * (1 - (1 - k) ** 2);
  for (let i = 0; i < 34; i++) {
    const a = q.turn + i * 0.185 + k * 1.3,
      d = far * (i % 3 ? 1 : 0.65),
      w = k > 0.7 ? 2 : 4;
    bx.fillStyle = ['#84c850', '#4ca044', '#c8dc58', '#2f7c3c'][i % 4];
    bx.fillRect(Math.round(q.x + Math.cos(a) * d - 2), Math.round(q.y + Math.sin(a) * d - 1), w, w - 1);
  }
}
const CUT = 0.2;
function blade() {
  const { swing } = its();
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
  turned(art.fork, x, y, now, 4, -6, Math.round(far - 5), 13);
}

// ---------- the loop ----------
const on = (...c) => c.some((k) => keys.has(k)),
  walk = () => ({
    mx: touch.x || on(binds.right.code, 'ArrowRight') - on(binds.left.code, 'ArrowLeft'),
    my: touch.y || on(binds.down.code, 'ArrowDown') - on(binds.up.code, 'ArrowUp'),
  });
// the angle from the hero to the mouse; undefined when the game aims
let mouse = null,
  held = false, // the left button is down
  tapped = 0; // a quick click counts for this long, so none gets lost while the weapon rests
const follow = (e) => {
  if (e.pointerType !== 'touch') mouse = { x: e.clientX, y: e.clientY };
};
addEventListener('pointermove', follow);
addEventListener('pointerdown', (e) => {
  if (e.button || e.pointerType === 'touch') return;
  follow(e);
  if (mode !== 'play') return;
  held = true;
  tapped = 0.2;
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => e.button > 0 || (held = false));
// no marked text while the player clicks around
addEventListener('mousedown', (e) => mode === 'play' && e.preventDefault());
// from the hero to the mouse
function pointer() {
  const k = W / canvas.offsetWidth;
  return [mouse.x * k + cam.x - W / 2 - g.p.x, mouse.y * k + cam.y - H / 2 - g.p.y];
}
function aimed() {
  if (!save.mouse || !mouse || touch.on) return undefined;
  const [x, y] = pointer();
  // the leaves land on the ground, everything else flies as high as the hero's hands
  return Math.atan2(g.who === 'staff' || g.who === 'plant' ? y : y + 8, x);
}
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
    if (net) exchange(1 / 60);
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
  } else {
    const ready = g.p.wait,
      me = {
        ...walk(),
        aim: aimed(),
        far: mouse ? Math.hypot(...pointer()) : undefined,
        fire: held || tapped > 0,
        dodge: jump,
        power: special,
      };
    if (!net) g.step(dt, me);
    else if (net.host)
      g.step(
        dt,
        g.heroes.map((h, i) => {
          const q = i && guests().find((q) => q.home === i);
          return i ? (q ? theirs(g, i, q.input, q.done) : {}) : me;
        }),
      );
    else {
      if (special) g.used = (g.used || 0) + 1;
      glide(g, dt, me);
      net.hand = me;
    }
    if (net?.host) net.news.push(...g.events);
    special = false;
    tapped = g.p.wait > ready ? 0 : tapped - dt;
    jump = false;
  }
  everyHero(() => {
    const { p } = g,
      f = its();
    if (p.dash > 0) f.ghosts.push({ x: p.x, y: p.y, dir: p.dir, f: Math.floor(p.walk) % 4, t: 0 });
    for (const q of f.ghosts) q.t += dt;
    f.ghosts = f.ghosts.filter((q) => q.t < 0.28);
  });
  for (const w of wind) {
    w.t += dt;
    if (w.t < 0) continue;
    w.x += Math.cos(w.a) * w.v * dt;
    w.y += Math.sin(w.a) * w.v * dt;
  }
  wind = wind.filter((w) => w.t < 0.38);
  events();
  for (const f of fx) {
    if (f.swing && (f.swing.t += dt) > CUT) f.swing = null;
    if (f.shot && (f.shot.t += dt) > 0.7) f.shot = null;
    if (f.stab && (f.stab.t += dt) > 0.5) f.stab = null;
  }
  for (const q of pops) q.t += dt;
  pops = pops.filter((q) => q.t < 0.35);
  shake = Math.max(0, shake - dt * 14);
  ouch = Math.max(0, ouch - dt * 2.4);
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true;
  if (newsT > 0 && (newsT -= dt) <= 0) $('news').hidden = true;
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
  if (net && g.state === 'play') return; // see together()
  if (g.state === 'play' ? g.picks : (overIn += dt) > 1.4) g.state === 'play' ? offer() : over();
}

// ---------- buttons ----------
const DO = {
  play,
  resume,
  menu,
  back,
  home: () => (location.href = 'index.html'),
  tickets: () => (location.href = 'tickets.html'),
  host: () => {
    soundOn();
    hostGame();
  },
  leave: () => {
    leave();
    duoNote = '';
    page('duo');
  },
  // out of the menu for two players, back to the first page
  out: () => {
    leave();
    duoNote = '';
    page('main');
  },
};
$('card').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go], [data-do], [data-list], [data-map]');
  if (!b) return;
  if (b.dataset.map) return pickMap(b.dataset.map);
  if (b.dataset.list) {
    list = b.dataset.list;
    return showScores();
  }
  if (b.dataset.go) page(b.dataset.go);
  else DO[b.dataset.do]();
});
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
const aiming = () => document.body.classList.toggle('aim', !!save.mouse);
$('mouse').checked = !!save.mouse;
$('mouse').onchange = () => {
  save.mouse = $('mouse').checked ? 1 : 0;
  aiming();
  store();
};
aiming();
songs(document.querySelectorAll('[data-music]'));
// on a phone: a stick to walk, a button for the dodge, and the sign of the special attack is a button too
touchControls({
  canvas,
  playing: () => mode === 'play',
  buttons: [
    { name: 'Dodge', code: 'TouchDodge' },
    { el: $('power'), code: 'TouchPower' },
  ],
  menu: [
    { name: 'Menu', code: 'Escape' },
    { name: 'Zoom', code: 'TouchZoom' },
  ],
  menuAt: 'left:14px;top:58px',
});
const plain = (e) => !e.ctrlKey && !e.metaKey && !e.altKey,
  isWalk = (e) =>
    plain(e) && (/^Arrow/.test(e.code) || ['up', 'left', 'down', 'right'].some((k) => binds[k].code === e.code));
addEventListener('keydown', (e) => {
  // somebody writes a name
  if (e.target.id === 'nick' && e.code !== 'Escape') return;
  // remember what is held down also while the cards or the pause are open, so the hero walks on right after it
  if (isWalk(e) && mode !== 'menu') keys.add(e.code);
  if (e.target.id === 'code' && e.code !== 'Escape') return;
  if (mode === 'pick') {
    // space is the dodge, so it must not choose a card by accident
    if (e.code === 'Space') return e.preventDefault();
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code),
      all = [...$('offer').children],
      to = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
    if (n && !e.repeat && g.offer[n[1] - 1]) choose(g.offer[n[1] - 1]);
    else if (to && !e.repeat) all[(all.indexOf(document.activeElement) + to + all.length) % all.length].focus();
    return;
  }
  const stop = e.code === 'Escape' || (plain(e) && e.code === binds.pause.code);
  if (mode === 'play') {
    if (!plain(e)) return;
    const n = net && g.picks && /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    if (n) {
      e.preventDefault();
      if (!e.repeat && g.offer[n[1] - 1]) take(g.offer[n[1] - 1]);
    } else if (stop) {
      e.preventDefault();
      if (!e.repeat) pause();
    } else if (isWalk(e)) e.preventDefault();
    else if (e.code === 'TouchZoom') zoom((zoomed() + 1) % (OUT + 1));
    else if (e.code === binds.dodge.code || e.code === 'TouchDodge') {
      e.preventDefault();
      if (!e.repeat) jump = true;
    } else if (e.code === binds.power.code || e.code === 'TouchPower') {
      e.preventDefault();
      if (!e.repeat) special = true;
    }
    return;
  }
  // in the menu: Esc goes back, up and down walk through the buttons
  if (stop && !e.repeat) {
    if (open !== ROOT[mode]) back();
    else if (mode === 'pause') resume();
    return;
  }
  const to = { ArrowDown: 1, ArrowUp: -1 }[e.code],
    all = [...document.querySelectorAll('[data-page]:not([hidden]) .menu button')].filter((e) => e.offsetParent);
  if (!to || !all.length) return;
  e.preventDefault();
  all[(all.indexOf(document.activeElement) + to + all.length) % all.length].focus();
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space' && (mode === 'pick' || mode === 'play')) e.preventDefault();
});
addEventListener('blur', () => {
  keys.clear();
  held = false;
  // two players can not see each other, so only a hidden page stops the round for both
  if (!net) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
menu();
requestAnimationFrame(frame);
// for testing in the browser console
window.__survivors = {
  volumeState,
  songState,
  ground,
  get g() {
    return g;
  },
  get mode() {
    return mode;
  },
  tick,
  draw: () => (draw(), hud()),
  bot,
  rooms,
  base,
  get net() {
    return net;
  },
  keys,
  get AREA() {
    return g.map.area;
  },
};
