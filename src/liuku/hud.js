// The numbers on the screen while playing. The looks are in style.css.
import { FAST } from './core.js';

const FULL = 38, // m/s when the speed meter is full
  FAR = 15, // metres: a shorter wall slide is not worth a word
  DASH = 1.6; // seconds between dashes, see step() in core.js

const calm = matchMedia('(prefers-reduced-motion: reduce)'),
  clock = (s) => [s / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');

const HTML = `
<div class="h-edge"></div>
<div class="h-me h-box">
  <div class="h-line"><b>Health</b><span data-h="hp"></span></div>
  <div class="h-bar h-hp"><i data-h="hpbar"></i></div>
  <div class="h-line"><b data-h="lv"></b><span data-h="xp"></span></div>
  <div class="h-bar h-xp"><i data-h="xpbar"></i></div>
</div>
<div class="h-top">
  <div class="h-time h-box"><b data-h="time"></b><span>District 1</span></div>
  <p class="h-hint" data-h="hint" role="status"></p>
</div>
<div class="h-kills h-box">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 2h14l3 4v8l-4 3v5h-3v-3h-2v3h-2v-3H9v3H6v-5l-4-3V6zm1 6v4l4 1V9zm12 0-4 1v4l4-1z"/></svg>
  <b data-h="kills"></b><span>kills</span>
</div>
<div class="h-slide" data-h="slide" hidden><span>Wall slide</span><b data-h="far"></b></div>
<div class="h-speed" data-h="meter">
  <div class="h-now"><b data-h="kmh"></b><span>km/h</span></div>
  <div class="h-force"><span>Damage</span><b data-h="force"></b></div>
  <div class="h-meter" style="--fast:${(FAST / FULL) * 100}%"><i data-h="speedbar"></i></div>
  <div class="h-dash" data-h="dash"><span>Dash</span><div><i data-h="dashbar"></i></div></div>
</div>
<div class="h-dead" data-h="dead" role="status"></div>`;

export function hud(el) {
  el.innerHTML = HTML;
  const $ = {},
    shown = {},
    edge = el.querySelector('.h-edge'),
    me = el.querySelector('.h-me');
  for (const e of el.querySelectorAll('[data-h]')) $[e.dataset.h] = e;
  let game = null,
    hint = 0, // seconds left of each of these
    slide = 0,
    dead = 0,
    kmhIn = 0,
    hurt = 0; // 1 right after a bite, then fades

  // the page is touched only when what it shows changes
  const put = (id, v, draw) => {
    if (shown[id] === v) return;
    shown[id] = v;
    draw(v);
  };
  const text = (id, v) => put(id, v, () => ($[id].textContent = v)),
    // k: 0 to 1, in steps too small to see
    bar = (id, k) =>
      put(id, Math.round(Math.min(1, Math.max(0, k)) * 200) / 200, (v) => $[id].style.setProperty('--k', v)),
    flag = (e, name, v) => put(name, v, () => e.classList.toggle(name, v)),
    show = (id, v) => put(id, v, () => ($[id].hidden = !v));

  // ---------- level pips on the skill cards ----------
  // the shared cards say the level only in words, and the pips need to know the highest one
  const cards = document.getElementById('cards');
  function pips() {
    if (!game) return;
    for (const b of cards.querySelectorAll('[data-pick]')) {
      if (b.querySelector('.pips')) continue;
      const id = b.dataset.pick,
        now = game.perks.level(id),
        box = document.createElement('div');
      box.className = 'pips';
      box.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < game.perks.find(id).max; i++) {
        const pip = document.createElement('i');
        pip.className = i < now ? 'has' : i === now ? 'next' : '';
        box.append(pip);
      }
      b.querySelector('span').after(box);
    }
  }
  if (cards) new MutationObserver(pips).observe(cards, { childList: true });

  return {
    update(dt, g) {
      game = g;
      const { p } = g,
        { speed, force, health } = g,
        hp = Math.max(0, Math.ceil(p.hp));
      text('hp', `${hp} / ${health}`);
      bar('hpbar', p.hp / health);
      text('lv', `LV ${g.lv}`);
      text('xp', `${g.xp} / ${g.need}`);
      bar('xpbar', g.xp / g.need);
      text('time', clock(g.time));
      text('kills', g.runKills.toLocaleString('en'));

      // the number would only flicker if it changed in every picture
      if ((kmhIn -= dt) <= 0) {
        kmhIn = 0.07;
        text('kmh', String(Math.round(speed * 3.6)));
        text('force', 'x' + force.toFixed(1));
      }
      bar('speedbar', speed / FULL);
      flag($.meter, 'hot', speed >= FAST);
      bar('dashbar', 1 - p.rest / DASH);
      flag($.dash, 'ready', p.rest <= 0);

      if (p.wall) {
        slide = 0;
        text('far', `${Math.floor(p.wall.far)} m`);
        show('slide', true);
      } else if (slide > 0) slide -= dt;
      else show('slide', false);

      if (hint > 0 && (hint -= dt) <= 0) text('hint', '');
      if (dead > 0 && (dead -= dt) <= 0) $.dead.replaceChildren();

      flag(edge, 'low', p.hp < health * 0.3);
      hurt = Math.max(0, hurt - dt * 1.8);
      put('hurt', Math.round(hurt * 30) / 30, (v) => edge.style.setProperty('--hurt', v));
    },
    event(e) {
      if (e.type === 'hurt') hurt = calm.matches ? 0.5 : 1;
      if (e.type === 'leave' && e.far > FAR) {
        slide = 1.1;
        text('far', `${Math.floor(e.far)} m`);
        show('slide', true);
        if (!calm.matches)
          $.slide.animate(
            [{ scale: 1 }, { scale: 1.35, offset: 0.12 }, { scale: 1.2, offset: 0.7 }, { opacity: 0 }],
            1100,
          );
      }
      if (e.type === 'level' && !calm.matches)
        me.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], 600);
      if (e.type === 'dead') {
        dead = 3;
        slide = hurt = 0;
        const line = (tag, words) => Object.assign(document.createElement(tag), { textContent: words });
        $.dead.replaceChildren(
          line('strong', 'Wiped out'),
          line('span', `${clock(e.time)} and ${e.kills.toLocaleString('en')} kill${e.kills === 1 ? '' : 's'}`),
          line('em', 'Your skills stay. Go again!'),
        );
      }
    },
    // the words about the last run are on the screen
    get ended() {
      return dead > 0;
    },
    // a hint under the clock for 5 seconds
    say(words) {
      hint = 5;
      text('hint', words);
    },
  };
}
