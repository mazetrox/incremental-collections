// Start screen, pause, settings and skill picks, shared by new games. The markup is in page.html.
// A part that game.json calls "manual" is left out here, and the game adds its own.
import { Binds, same } from '../binds.js';
import { graphics } from '../graphics.js';
import { music, muteMusic, musicState } from '../music.js';
import { touch, touchControls } from '../touch.js';
import { volume, volumeState } from '../volume.js';
import { ink } from './ink.js';
import { leaderboard } from './leaderboard.js';
import { RANKS } from './ranks.js';

const $ = (id) => document.getElementById(id);

// o.game: game.json
// o.save: the Save. o.data(): what to save now. o.note(): a few words of progress for the start page
// o.actions: [{ name, button, help }], in the order of the number keys
// o.help: [[keys, what they do]] for anything else worth telling
// o.walks: true if the player walks with W A S D or the arrow keys
// o.look(dx, dy): for first person games on a phone, a finger moved on the right side
// o.sound: from makeSound(). o.test(): plays one sound, to try the volume
// o.perks(): the Perks the player has now
// o.livePicks: true: the game goes on while the skill cards are up, at the bottom of the screen. Left out: it stops.
//   Can be a function: is there room for the cards now. Then 1, 2 and 3 only choose a skill, `at` stays 'play', and
//   <html> has the class "picking", so the game can move what is at the bottom. --picks-up in its CSS lifts the cards
// o.picked(id): called when a skill was chosen, for a sound or an effect
// o.frame(dt, playing): called for every picture, dt in seconds
// o.graphics: { renderer, sun, scene, size, ... } for a 3D game, see graphics.js
// o.best(): the record for the leaderboard as { main, extra }. What it means is in ranks.js
// o.extra(el): puts the game's own settings at the top of the settings screen
// o.started(): called when the game starts or continues
export function menus(o) {
  const { game } = o,
    general = (part) => game.choices[part] === 'general',
    keys = new Set(),
    canvas = $('view'),
    mouse = { x: 0, y: 0 };
  let at = 'start', // start, play, pause or pick
    settings = false,
    sure = false,
    muted = false,
    saveIn = 5,
    pickedAt = 0, // when the skill cards came up
    up = false, // live cards are on the screen
    chosenAt = 0; // when one of them was chosen, 0 if none

  document.documentElement.style.setProperty('--main', game.colour);
  document.documentElement.style.setProperty('--on-main', ink(game.colour));
  document.querySelectorAll('.ver').forEach((e) => (e.textContent = 'v' + game.version));
  $('title').textContent = game.name;
  $('about').textContent = game.about;

  const store = () => {
    if (general('saving') && at !== 'start') o.save.write(o.data(), o.note?.() || '');
  };
  function show(next) {
    at = next;
    keys.clear();
    if (up) lower();
    for (const id of ['start', 'pause', 'pick']) $(id).hidden = at !== id;
    $('hud').hidden = at === 'start';
  }
  function play() {
    o.sound?.start();
    show('play');
    document.activeElement?.blur();
    o.started?.();
  }
  function pause() {
    if (at !== 'play') return;
    show('pause');
    o.sound?.pause();
    if (general('perks')) {
      const p = o.perks();
      $('perklist').innerHTML =
        p.list
          .filter((q) => p.level(q.id))
          .map((q) => `<li><b>${q.name} ${p.level(q.id)}</b>${q.text(p.level(q.id))}</li>`)
          .join('') || '<li>None yet.</li>';
    }
    store();
    $('resume').focus();
  }
  function openSettings(v) {
    settings = v;
    sure = false;
    $('erase').textContent = 'Erase my save';
    $('savetext').value = '';
    $('savenote').textContent =
      'Export gives you a text. Paste it here on another device and press Import to continue there.';
    $('settings').hidden = !v;
    buttons?.close();
    if (v) $('back').focus({ preventScroll: true });
    else {
      if (at !== 'play') o.sound?.pause();
      $(at === 'pause' ? 'resume' : 'play').focus();
    }
  }

  // ---------- skill picks ----------
  function deal(list) {
    pickedAt = performance.now();
    $('cards').innerHTML = list
      .map((q, i) => {
        const now = o.perks().level(q.id);
        return `<button data-pick="${q.id}"><b>${q.name}</b><i>${now ? `Level ${now} to ${now + 1}` : 'New'}</i><span>${q.text(now + 1)}</span><kbd class="no-touch">${o.livePicks ? '' : 'Press '}${i + 1}</kbd></button>`;
      })
      .join('');
  }
  function pick() {
    const list = o.perks().deal();
    if (!list.length) return show('play');
    show('pick');
    deal(list);
  }
  function choose(id) {
    if ((at !== 'pick' && !up) || chosenAt || !o.perks().take(id)) return;
    store();
    o.picked?.(id);
    if (up) {
      // the cards stay for a moment to show which one it was
      chosenAt = performance.now();
      $('pick').classList.add('done');
      $('cards').querySelector(`[data-pick="${id}"]`)?.classList.add('chosen');
    } else if (o.perks().owed) pick();
    else show('play');
  }
  // a press this soon was meant for the game
  const early = () => performance.now() - pickedAt < (o.livePicks ? 350 : 400);
  $('cards').onclick = (e) => {
    const b = e.target.closest('[data-pick]');
    if (b && !(up && early())) choose(b.dataset.pick);
  };

  // ---------- the same while the game goes on ----------
  function lower() {
    up = false;
    chosenAt = 0;
    $('pick').hidden = true;
    document.documentElement.classList.remove('picking');
  }
  // called for every picture of the game
  function livePicks() {
    if (chosenAt) {
      if (performance.now() - chosenAt < 400) return;
      lower();
    }
    const { owed } = o.perks(),
      room = o.livePicks === true || o.livePicks();
    if (up && !(owed && room)) lower();
    if (!owed || !room) return;
    const more = owed > 1 ? `${owed - 1} more` : '';
    if ($('pickmore').textContent !== more) $('pickmore').textContent = more;
    if (up) return;
    up = true;
    $('pick').classList.remove('done');
    $('pick').hidden = false;
    document.documentElement.classList.add('picking');
    deal(o.perks().deal());
  }
  if (o.livePicks) {
    const cards = $('cards');
    let tap = null;
    $('pick').classList.add('live');
    $('picktitle').hidden = false;
    $('pick').querySelector('h1').hidden = true;
    // Space and Enter belong to the game, so a card never gets the focus
    cards.addEventListener('mousedown', (e) => e.preventDefault());
    cards.addEventListener('focusin', (e) => e.target.blur());
    // browsers make no click of a tap while another finger is on the stick
    cards.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !early()) tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    cards.addEventListener('pointerup', (e) => {
      const b = e.target.closest('[data-pick]');
      if (b && tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24) choose(b.dataset.pick);
      if (tap?.id === e.pointerId) tap = null;
    });
  }

  // ---------- settings ----------
  for (const part of ['graphics', 'audio', 'buttons', 'saving']) $('s-' + part).hidden = !general(part);
  $('s-buttons').classList.add('no-touch');
  $('myperks').hidden = !general('perks');
  let buttons = null;
  if (general('buttons'))
    buttons = new Binds({
      store: `maze-buttons-${game.id}`,
      actions: o.actions.map((a) => a.name),
      def: o.actions.map((a) => a.button),
      keys,
      list: $('binds'),
      note: $('bnote'),
      reset: $('breset'),
      button: '',
    });
  if (general('audio')) {
    volume({
      game: game.id,
      el: $('volume'),
      apply: (level) => o.sound.setVolume(muted ? 0 : level),
      test: () => {
        o.sound.start();
        // the sound system may need a moment to wake up
        setTimeout(o.test, 60);
      },
    });
    music({ game: game.id, track: game.music || 'lofi', el: $('music') });
  }
  if (general('graphics')) graphics({ game: game.id, el: $('graphics'), ...o.graphics });
  o.extra?.($('extra'));
  $('help').insertAdjacentHTML(
    'beforebegin',
    `<p class="only-touch">${o.walks ? '<b>Left thumb:</b> walk. <b>Right thumb:</b> the buttons on the screen.' : 'Tap the screen to play.'}</p>`,
  );
  $('help').classList.add('no-touch');
  $('help').innerHTML =
    (o.walks ? `<dt data-walk>W A S D</dt><dd>Walk</dd>` : '') +
    (buttons ? o.actions.map((a, i) => `<dt data-btn="${i}" data-num></dt><dd>${a.help}</dd>`).join('') : '') +
    [...(o.help || []), ...(general('audio') ? [['M', 'Sound on or off']] : []), ['Esc', 'Pause']]
      .map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`)
      .join('');
  buttons?.draw();

  // ---------- save ----------
  if (general('saving')) {
    $('play').textContent = o.save.found ? 'Continue' : 'Play';
    $('export').onclick = async () => {
      if (at === 'start' && !o.save.found) return ($('savenote').textContent = 'Nothing to export yet. Play first.');
      store();
      const text = o.save.export();
      $('savetext').value = text;
      $('savetext').select();
      try {
        await navigator.clipboard.writeText(text);
        $('savenote').textContent = 'Copied. Keep this text somewhere safe.';
      } catch {
        $('savenote').textContent = 'Copy this text and keep it somewhere safe.';
      }
    };
    $('import').onclick = () => {
      if (!$('savetext').value.trim()) {
        $('savenote').textContent = 'Paste your save text here first.';
        return $('savetext').focus();
      }
      const problem = o.save.import($('savetext').value);
      if (problem) $('savenote').textContent = problem;
      else location.reload();
    };
    $('erase').onclick = () => {
      if (!sure) {
        sure = true;
        $('erase').textContent = 'Sure? This cannot be undone';
        return;
      }
      o.save.erase();
      location.reload();
    };
    addEventListener('pagehide', store);
  }

  // ---------- keys and mouse ----------
  $('play').onclick = $('resume').onclick = play;
  $('back').onclick = () => openSettings(false);
  document.querySelectorAll('[data-settings]').forEach((b) => (b.onclick = () => openSettings(true)));
  document.querySelectorAll('[data-home]').forEach((b) => (b.onclick = () => (location.href = 'index.html')));
  if (o.best && RANKS[game.id]) {
    const scores = document.querySelectorAll('[data-scores]');
    scores.forEach((b) => (b.hidden = false));
    leaderboard({
      game: game.id,
      title: game.name,
      best: o.best,
      calm: () => (at === 'start' || at === 'pause') && !settings,
      buttons: scores,
    });
  }
  document.querySelectorAll('[data-tickets]').forEach((b) => (b.onclick = () => (location.href = 'tickets.html')));
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && !e.repeat) {
      if (settings) openSettings(false);
      else if (at === 'play') pause();
      else if (at === 'pause') play();
      return;
    }
    if (settings) return;
    if (at === 'pick') {
      // a key pressed for the game a moment ago must not choose a skill
      if (e.repeat || early()) return;
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0) $('cards').children[i]?.click();
      return;
    }
    if (at !== 'play') return;
    if (/^(Space|Tab|Arrow)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    // the round buttons on a phone send the same keys, but those are not trusted and keep their own job
    if (up && e.isTrusted) {
      const i = /^(Digit|Numpad)[123]$/.test(e.code) ? +e.code.at(-1) - 1 : -1;
      if (i >= 0) {
        if (!early()) $('cards').children[i]?.click();
        return;
      }
    }
    if (e.code === 'KeyM' && general('audio')) {
      muted = !muted;
      muteMusic(muted);
      o.sound.setVolume(muted ? 0 : volumeState().gameLevel);
      return;
    }
    keys.add(same(e.code));
  });
  addEventListener('keyup', (e) => keys.delete(same(e.code)));
  const move = (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };
  addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', (e) => {
    move(e);
    if (at === 'play') keys.add('Mouse' + e.button);
  });
  // with a second mouse button down, browsers send these instead of pointer events
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault();
    if (at === 'play') keys.add('Mouse' + e.button);
  });
  addEventListener('mouseup', (e) => keys.delete('Mouse' + e.button));
  addEventListener('contextmenu', (e) => {
    if (e.target === canvas) e.preventDefault();
  });
  // phones: a stick to walk with and a button on the screen for each action. A game without walking gets taps as the mouse
  if (o.walks)
    touchControls({
      canvas,
      playing: () => at === 'play' && !settings,
      buttons: buttons ? o.actions.map((a, i) => ({ name: a.name, code: 'Digit' + (i + 1) })) : [],
      menu: [{ name: 'Menu', code: 'Escape' }],
      menuAt: 'top:14px;right:14px',
      look: o.look,
      point(x, y) {
        mouse.x = x;
        mouse.y = y;
      },
      changed: () => buttons?.draw(),
    });
  addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  // ---------- every picture ----------
  let last = performance.now();
  function step(dt) {
    if (at === 'play' && general('perks') && o.livePicks) livePicks();
    else if (at === 'play' && general('perks') && o.perks().owed) pick();
    o.frame(dt, at === 'play');
    if (at === 'play' && (saveIn -= dt) <= 0) {
      saveIn = 5;
      store();
    }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (dt > 0) step(dt);
  }
  show('start');
  requestAnimationFrame(frame);

  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    keys,
    mouse,
    buttons,
    play,
    pause,
    choose,
    step,
    store,
    get at() {
      return at;
    },
    // are the cards of livePicks up
    get picking() {
      return up;
    },
    // is action number i held down
    on: (i) => !!buttons?.on(i),
    // which way the player wants to walk, at most 1 long
    walk() {
      if (touch.x || touch.y) return { x: touch.x, y: touch.y };
      const x = down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'),
        // the player may have given W another job
        y = down('ArrowDown', 'KeyS') - down('ArrowUp', buttons?.noW ? '' : 'KeyW'),
        n = Math.hypot(x, y) || 1;
      return { x: x / n, y: y / n };
    },
    state: () => ({ at, settings, muted, music: musicState(), volume: volumeState() }),
  };
}
