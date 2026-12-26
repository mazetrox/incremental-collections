// What the leaderboard of each game ranks. Every game has its own line here, and a new game needs one too.
// The games and the start page read this list. The score server (counter/) does not, so it needs no update after a change here.
// what: said above the list. first: what a player does to get on it. show(main, extra): the result in words.
// ok(main, extra): can the game really give this? main is always ranked highest first.
// extra settles a draw, highest first, or lowest first with low: true.
// grows: the number never stops, so it is sent only when it is this many times bigger.
// Games with prestige: a higher prestige always ranks first. Both go in one number, so a score without prestige stays what it was
const STEP = 1000;
export const withPrestige = (prestige, n) => (prestige || 0) * STEP + n;
const split = (main) => [Math.floor(main / STEP), main % STEP],
  // show and ok get only the part after the prestige
  prestige = (rank) => ({
    ...rank,
    what: 'The highest prestige. Then: ' + rank.what[0].toLowerCase() + rank.what.slice(1),
    show(main, extra) {
      const [p, n] = split(main),
        text = n || !p ? rank.show(n, extra) : 'just started again';
      return p ? `Prestige ${p}, ${text[0].toLowerCase() + text.slice(1)}` : text;
    },
    ok(main, extra) {
      const [p, n] = split(main);
      return whole(main, 1, 1e6) && (rank.ok(n, extra) || (p > 0 && n <= 1 && extra >= 0 && extra < 1e7));
    },
  });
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
  giant: prestige({
    what: 'Most levels finished on both maps, then the fastest time',
    first: 'finish a level',
    low: true,
    show: (n, time) => `${many(n, 'level')} in ${clock(time)}`,
    ok: (n, time) => whole(n, 1, 400) && time >= 5 * n && time < 1e7,
  }),
  mountain: prestige({
    what: 'The highest hill',
    first: 'reach hill 2',
    show: (n) => `Hill ${n}`,
    ok: (n) => whole(n, 2, 500),
  }),
  kite: prestige({
    what: 'The highest level, then the biggest nuke',
    first: 'open level 2',
    show: (n, kills) => `Level ${n}, ${many(kills, 'kill')} in one nuke`,
    ok: (n, kills) => whole(n, 2, 100) && whole(kills, 1, 100000),
  }),
  axe: prestige({
    what: 'The most orders delivered',
    first: 'deliver an order',
    show: (n) => many(n, 'order'),
    ok: (n) => whole(n, 1, 100),
  }),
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
// the scores that the game can really give, the best first. The score server does not know the games, so the pages do this
export const honest = (game, rows) =>
  rows
    .filter((q) => possible(game, q.main, q.extra))
    .sort((a, b) => (better(game, a, b) ? -1 : better(game, b, a) ? 1 : 0));
// is a better than b? Both are { main, extra }
export function better(game, a, b) {
  if (!b) return true;
  if (a.main !== b.main) return a.main > b.main;
  const more = (a.extra || 0) - (b.extra || 0);
  return RANKS[game].low ? more < 0 : more > 0;
}
