// The leaderboard of a game: asks once for a nickname, sends new records by itself and shows the list.
// The nickname is the same in every game. The scores are kept by counter/, and what a game ranks is in ranks.js.
import address from '../../counter/address.json';
import { clean, LONGEST } from './names.js';
import { better, honest, possible, RANKS } from './ranks.js';

const KEY = 'maze-scores', // never rename: the player's nickname and place depend on it
  LIVE = 'mazetrox.github.io',
  REST = 60000; // at most one record a minute from each game
// player: { id, name, no: asked and did not want to, sent: { game: { main, extra } } }
const player = () => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    if (p && typeof p === 'object') return { ...p, name: clean(p.name), sent: p.sent || {} };
  } catch {
    /* a new player */
  }
  return { id: '', name: '', no: false, sent: {} };
};
const keep = (change) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...player(), ...change }));
  } catch {
    /* storage may be blocked */
  }
};
// Jone's Survivors has a leaderboard and a nickname of its own. The same name is offered here
const otherName = () => {
  try {
    return clean(JSON.parse(localStorage.getItem('jones-survivors'))?.nick);
  } catch {
    return '';
  }
};
async function ask(what) {
  const r = await fetch(location.hostname === LIVE ? address.url : '/counter/', {
    method: 'POST',
    body: JSON.stringify(what), // sent as plain text, so the browser does not have to ask first
    signal: AbortSignal.timeout(9000),
  });
  const body = await r.json();
  if (!r.ok) throw Object.assign(new Error(body.error), { status: r.status });
  return body;
}

const make = (tag, props = {}, ...inside) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside);
  return e;
};
const CSS = `
#scoreboard { border: 0; padding: 0; margin: auto; width: min(560px, calc(100vw - 24px)); max-height: calc(100vh - 24px); max-height: calc(100dvh - 24px); overflow: auto; background: #1a2226; color: #f3f1ea; font: 17px/1.4 Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif; text-align: left; user-select: none; -webkit-user-select: none; touch-action: pan-y; }
#scoreboard::backdrop { background: rgb(8 12 14 / 0.72); }
#scoreboard > div { padding: 24px 26px; }
#scoreboard h2 { margin: 0; font-size: 28px; line-height: 1.1; color: inherit; text-transform: none; letter-spacing: 0; }
#scoreboard p { margin: 6px 0 0; max-width: none; color: #b8c4ca; font-size: 16px; }
#scoreboard table { width: 100%; margin: 16px 0 0; border-collapse: collapse; font-variant-numeric: tabular-nums; }
#scoreboard td { padding: 7px 10px; border: 0; border-top: 1px solid #33424a; text-align: left; color: inherit; background: none; }
#scoreboard td:first-child { width: 2.4em; color: #b8c4ca; }
#scoreboard td:nth-child(2) { font-weight: 700; overflow-wrap: anywhere; }
#scoreboard td:last-child { text-align: right; }
#scoreboard tr.you td { background: #ffd24a; color: #1a1505; }
#scoreboard form { margin: 18px 0 0; }
#scoreboard label { display: block; margin: 0 0 6px; font-weight: 700; color: inherit; }
#scoreboard input { font: inherit; width: 100%; height: 44px; margin: 0; padding: 0 12px; border: 0; border-radius: 0; background: #f3f1ea; color: #1a2226; user-select: text; -webkit-user-select: text; }
#scoreboard .does { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; }
#scoreboard button { font: inherit; font-weight: 700; width: auto; min-height: 44px; margin: 0; padding: 8px 18px; border: 0; border-radius: 0; box-shadow: none; background: #33424a; color: #fff; cursor: pointer; text-transform: none; }
#scoreboard button:hover { background: #465962; }
#scoreboard button.main { background: #ff8a4d; color: #1a1005; }
#scoreboard button.main:hover { background: #ffa06d; }
#scoreboard button:disabled { opacity: 0.5; }
#scoreboard :is(input, button):focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
#scoreboard [role='status'] { min-height: 1.4em; color: #ffd24a; }
@media (max-height: 420px) { #scoreboard > div { padding: 14px 20px; } #scoreboard td { padding: 4px 10px; } }`;
let box = null;
function dialog() {
  if (box) return box;
  document.head.append(make('style', { textContent: CSS }));
  box = make('dialog', { id: 'scoreboard' });
  // the game under it must not hear what is typed or pressed here
  for (const type of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'pointerdown', 'touchstart', 'wheel'])
    box.addEventListener(type, (e) => e.stopPropagation());
  box.addEventListener('mousedown', (e) => e.target === box && !box.dataset.asks && box.close());
  document.body.append(box);
  return box;
}
const line = (text = '') => make('p', { textContent: text });
const button = (text, onclick, className = '') =>
  make('button', { type: 'button', textContent: text, onclick, className });

// rows: [{ name, text, you }]
export const table = (rows) =>
  make(
    'table',
    {},
    make(
      'tbody',
      {},
      ...rows.map((q, i) =>
        make(
          'tr',
          { className: q.you ? 'you' : '' },
          make('td', { textContent: q.place || i + 1 }),
          make('td', { textContent: q.name }),
          make('td', { textContent: q.text }),
        ),
      ),
    ),
  );
// Shows a list. get(): gives { rows, note }
export async function showList({ title, about, get, below = [] }) {
  delete dialog().dataset.asks;
  const d = dialog(),
    place = make('div', {}, line('Getting the scores...')),
    page = make('div', {}, make('h2', { textContent: title }), line(about), place, ...below);
  d.replaceChildren(page);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  try {
    const { rows, note } = await get();
    place.replaceChildren(
      ...(rows.length ? [table(rows)] : [line('Nobody is on this list yet.')]),
      ...(note ? [line(note)] : []),
    );
  } catch {
    place.replaceChildren(line('The leaderboard does not answer right now. Try again later.'));
  }
}
export const top = async (game) => {
  const { rows, place } = await ask({ do: 'list', game, id: player().id, more: true }),
    good = honest(game, rows),
    mine = good.findIndex((q) => q.you);
  return {
    rows: good.slice(0, 10).map((q) => ({ ...q, text: RANKS[game].show(q.main, q.extra) })),
    // the ones that were left out do not count
    place: mine >= 0 ? mine + 1 : place && place - (rows.length - good.length),
  };
};

// game: the name of its page. title: the name of the game
// best(): the player's record now as { main, extra }, or null
// calm(): is it a good moment to ask, so not in the middle of playing
// buttons: elements that open the list
export function leaderboard({ game, title, best, calm, buttons = [] }) {
  const rank = RANKS[game];
  let busy = false,
    tried = 0;
  const record = () => {
    const b = best();
    return b && possible(game, b.main, b.extra) ? { main: b.main, extra: b.extra || 0 } : null;
  };
  async function send(now) {
    const p = player(),
      b = record(),
      old = p.sent[game];
    if (!p.name || !p.id || !b || busy || (!now && Date.now() - tried < REST)) return;
    if (old && (!better(game, b, old) || (rank.grows && b.main < old.main * rank.grows && !now))) return;
    busy = true;
    tried = Date.now();
    const done = () => keep({ sent: { ...player().sent, [game]: b } });
    try {
      await ask({ do: 'score', id: p.id, name: p.name, game, low: !!rank.low, ...b });
      done();
    } catch (e) {
      if (e.status === 400) done(); // it would say no again
      if (now) throw e;
    } finally {
      busy = false;
    }
  }

  // the part where the player joins, changes the name or leaves
  function me(first) {
    const p = player(),
      said = make('p', { role: 'status' });
    said.setAttribute('role', 'status');
    const input = make('input', { id: 'scorename', maxLength: LONGEST, autocomplete: 'off', spellcheck: false });
    input.value = p.name || otherName();
    const go = make('button', {
      type: 'submit',
      className: 'main',
      textContent: p.name ? 'Save the name' : 'Put me on it',
    });
    const form = make(
      'form',
      {
        async onsubmit(e) {
          e.preventDefault();
          const name = clean(input.value);
          if (!name) {
            said.textContent = 'Write a nickname first.';
            return input.focus();
          }
          go.disabled = true;
          said.textContent = 'Sending...';
          const before = player(),
            id = before.id || crypto.randomUUID();
          try {
            await ask({ do: 'name', id, name });
            keep({ id, name, no: false });
            await send(true);
            open();
          } catch (e2) {
            said.textContent = e2.status ? e2.message : 'It did not go through. Check the internet and try again.';
            go.disabled = false;
          }
        },
      },
      make('label', { htmlFor: 'scorename', textContent: 'Your nickname' }),
      input,
      line(
        'Everybody can see it, so do not use your real name. It is the same in all games, and new records are sent by themselves.',
      ),
      make(
        'div',
        { className: 'does' },
        go,
        first
          ? button('No thanks', () => {
              keep({ no: true });
              dialog().close();
            })
          : button(p.name ? 'Back' : 'Close', () => (p.name ? open() : dialog().close())),
      ),
      said,
    );
    return form;
  }
  function open() {
    const p = player();
    let below;
    if (p.name) {
      let sure = false;
      const said = line(),
        leave = button('Take me off', async () => {
          if (!sure) {
            sure = true;
            leave.textContent = 'Sure? Off the lists of all these games';
            return;
          }
          leave.disabled = true;
          try {
            await ask({ do: 'forget', id: player().id });
            keep({ name: '', no: true, sent: {} });
            open();
          } catch {
            said.textContent = 'It did not go through. Check the internet and try again.';
            leave.disabled = false;
          }
        });
      below = [
        said,
        make(
          'div',
          { className: 'does' },
          button('Close', () => dialog().close(), 'main'),
          button('Change my name', () => {
            dialog().replaceChildren(make('div', {}, make('h2', { textContent: 'Change your name' }), me()));
            document.getElementById('scorename').select();
          }),
          leave,
        ),
      ];
    } else below = [me()];
    showList({
      title: 'Leaderboard',
      about: `${title}. ${rank.what}.`,
      below,
      async get() {
        if (p.name) await send(true).catch(() => {});
        const { rows, place } = await top(game);
        return {
          rows,
          note: place
            ? rows.some((q) => q.you)
              ? ''
              : `You are number ${place}.`
            : `To get on the list, ${record() ? 'write a nickname' : rank.first}.`,
        };
      },
    });
  }
  function invite() {
    const b = record();
    const d = dialog();
    d.replaceChildren(
      make(
        'div',
        {},
        make('h2', { textContent: 'Put yourself on the leaderboard?' }),
        line(`Your record: ${rank.show(b.main, b.extra)}.`),
        me(true),
      ),
    );
    d.dataset.asks = 1;
    d.showModal();
    // it came up by itself, so a press that was meant for the game must not answer it
    d.style.pointerEvents = 'none';
    setTimeout(() => (d.style.pointerEvents = ''), 700);
    // closing it any other way is also an answer
    d.addEventListener('close', () => player().name || keep({ no: true }), { once: true });
  }
  for (const b of buttons)
    b.addEventListener('click', () => {
      b.blur();
      open();
    });
  const look = () => {
    if (document.hidden || box?.open) return;
    const p = player();
    if (p.name) send();
    else if (!p.no && calm() && record()) invite();
  };
  setInterval(look, 1500);
  return { open, look };
}
