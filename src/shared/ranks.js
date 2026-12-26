// What the leaderboard of each game ranks. Every game has its own line here, and a new game needs one too.
// The games, the start page and the score server (counter/) all read this list, so send the server again after a change.
// what: said above the list. first: what a player does to get on it. show(main, extra): the result in words.
// ok(main, extra): can the game really give this? main is always ranked highest first.
// extra settles a draw, highest first, or lowest first with low: true.
// grows: the number never stops, so it is sent only when it is this many times bigger.
const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max,
  many = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`,
  short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
export const clock = (s) => {
  const h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60,
    two = (n) => String(Math.floor(n)).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
export const RANKS = {
  giant: {
    what: 'Most levels finished on both maps, then the fastest time',
    first: 'finish a level',
    low: true,
    show: (n, time) => `${many(n, 'level')} in ${clock(time)}`,
    ok: (n, time) => whole(n, 1, 20) && time >= 5 * n && time < 1e7,
  },
  mountain: {
    what: 'The highest hill',
    first: 'reach hill 2',
    show: (n) => `Hill ${n}`,
    ok: (n) => whole(n, 2, 500),
  },
  kite: {
    what: 'The highest level, then the biggest nuke',
    first: 'open level 2',
    show: (n, kills) => `Level ${n}, ${many(kills, 'kill')} in one nuke`,
    ok: (n, kills) => whole(n, 2, 100) && whole(kills, 1, 100000),
  },
  axe: {
    what: 'The most orders delivered',
    first: 'deliver an order',
    show: (n) => many(n, 'order'),
    ok: (n) => whole(n, 1, 100),
  },
  caves: {
    what: 'The most ore ever mined',
    first: 'mine 1,000 ore',
    grows: 1.05,
    show: (n) => `${short.format(n)} ore`,
    ok: (n) => n >= 1000 && n < 1e21,
  },
  virus: {
    what: 'The most wins in a row against the Hard computer',
    first: 'win against Hard',
    show: (n) => `${many(n, 'win')} in a row`,
    ok: (n) => whole(n, 1, 1000),
  },
  liuku: {
    what: 'The furthest district in one run',
    first: 'reach district 2',
    show: (n) => `District ${n}`,
    ok: (n) => whole(n, 2, 500),
  },
  // only for developers: it is not on the live site
  starter: {
    hidden: true,
    what: 'The highest field',
    first: 'reach field 2',
    show: (n) => `Field ${n}`,
    ok: (n) => whole(n, 2, 1000),
  },
};
const good = (n) => typeof n === 'number' && Number.isFinite(n);
export const possible = (game, main, extra = 0) =>
  Object.hasOwn(RANKS, game) && good(main) && good(extra) && RANKS[game].ok(main, extra);
// is a better than b? Both are { main, extra }
export function better(game, a, b) {
  if (!b) return true;
  if (a.main !== b.main) return a.main > b.main;
  const more = (a.extra || 0) - (b.extra || 0);
  return RANKS[game].low ? more < 0 : more > 0;
}
