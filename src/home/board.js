// The big leaderboard on the start page: every game and who is winning it. A press opens the ten best.
import { clean as cleanJones, best as bestJones } from '../survivors/online.js';
import { showList, top } from '../shared/leaderboard.js';
import { clock, honest, RANKS } from '../shared/ranks.js';

// Jone's Survivors has a list of its own in Firebase, one for every version. tools/build.mjs reads these from the game
/* global JONES */
async function jones(limit) {
  const r = await fetch(
    `https://firestore.googleapis.com/v1/projects/${JONES.project}/databases/(default)/documents/boards/${JONES.version}:runQuery?key=${JONES.web}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'scores' }],
          orderBy: [{ field: { fieldPath: 'time' }, direction: 'DESCENDING' }],
          limit,
        },
      }),
      signal: AbortSignal.timeout(9000),
    },
  );
  if (!r.ok) throw new Error('leaderboard ' + r.status);
  const num = (f) => Number(f?.doubleValue ?? f?.integerValue);
  const rows = (await r.json())
    .filter((q) => q.document)
    .map(({ document: { fields: f = {} } }) => ({
      name: cleanJones(f.name?.stringValue),
      player: f.player?.stringValue ?? '',
      time: num(f.time),
      kills: num(f.kills),
      lv: num(f.lv),
      beaten: num(f.beaten),
    }));
  return bestJones(rows).map((q) => ({ name: q.name, text: `${clock(q.time)}, ${q.kills} goblins` }));
}
const own = {
  survivors: {
    what: `The longest time in version ${JONES.version}. Every update of the game starts a new list`,
    get: async () => ({ rows: (await jones(40)).slice(0, 10) }), // a player can be there more than once
  },
};

const tiles = {};
for (const a of document.querySelectorAll('main a')) {
  const game = a.getAttribute('href').replace(/(\/index)?\.html$/, ''),
    rank = own[game] || RANKS[game];
  if (!rank) continue;
  const title = a.querySelector('h2').textContent,
    b = document.createElement('button'),
    text = getComputedStyle(a.querySelector('.txt'));
  b.type = 'button';
  b.style.background = text.backgroundColor;
  b.style.color = text.color;
  for (const [tag, words] of [
    ['span', title],
    ['b', '...'],
    ['small', ''],
  ])
    b.append(Object.assign(document.createElement(tag), { textContent: words }));
  b.onclick = () => {
    const close = Object.assign(document.createElement('div'), { className: 'does' });
    close.append(
      Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'main',
        textContent: 'Play',
        onclick: () => (location.href = a.href),
      }),
      Object.assign(document.createElement('button'), {
        type: 'button',
        textContent: 'Close',
        onclick: () => document.getElementById('scoreboard').close(),
      }),
    );
    showList({
      title,
      about: rank.what + '.',
      get: rank.get || (async () => ({ rows: (await top(game)).rows })),
      below: [close],
    });
  };
  document.getElementById('winners').append(b);
  tiles[game] = b;
}
function put(game, name, text) {
  const b = tiles[game];
  if (!b) return;
  b.children[1].textContent = name;
  b.children[2].textContent = text;
}
// tops: { game: [{ name, main, extra }] } from the score server, the best first, or nothing when it did not answer
function showLeaders(tops) {
  for (const game of Object.keys(tiles)) {
    if (own[game]) continue;
    const [q] = honest(game, tops?.[game] || []);
    if (!tops) put(game, 'No answer', 'Try again later');
    else if (q) put(game, q.name, RANKS[game].show(q.main, q.extra));
    else put(game, 'Nobody yet', `Be the first: ${RANKS[game].first}`);
  }
}
window.showLeaders = showLeaders;
jones(1).then(
  ([q]) => put('survivors', q?.name || 'Nobody yet', q?.text || 'Be the first'),
  () => put('survivors', 'No answer', 'Try again later'),
);
// on the live site the answer comes with the visitor counter, see tools/build.mjs
if (location.hostname !== 'mazetrox.github.io')
  fetch('/counter/')
    .then((r) => r.json())
    .then((r) => showLeaders(r.tops))
    .catch(() => showLeaders(null));
