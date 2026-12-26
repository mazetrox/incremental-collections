// The leaderboards of all games but Jone's Survivors, which has its own.
// This program knows nothing about the games: a new game needs no change here, and it does not have to be sent again.
// What each game ranks, and which scores are possible, is in src/shared/ranks.js. The pages of the site use that.
import { clean, rude } from '../src/shared/names.js';

export const GAME = /^[a-z][a-z0-9-]{0,29}$/;
const SHOWN = 10, // how many places are shown
  SENT = 100, // the pages get more than they show, because they leave out scores that the game cannot give
  FIRST = 12, // the same for the start page, from each game. More than HOMES, so one home cannot hide the winner
  MOST = 1e21, // no number is bigger than this
  KEPT = 500, // and how many are kept for each game
  HOMES = 10, // so many different players from one home, so that nobody fills a list alone
  ID = /^[\w-]{20,40}$/,
  ORDER = 'ORDER BY main DESC, extra DESC, at',
  // extra is never below zero. Where less is better it is saved with a minus, so that bigger is always better here
  open = ({ name, main, extra }) => ({ name, main, extra: Math.abs(extra) }),
  number = (n) => typeof n === 'number' && n >= 0 && n < MOST;

// the best ones of each game, the first one first: { game: [{ name, main, extra }] }
export async function tops(db) {
  // jumps from one game to the next in the index, so it does not read every score
  const { results } = await db
    .prepare(
      `WITH RECURSIVE g(game) AS (SELECT MIN(game) FROM scores
        UNION ALL SELECT (SELECT MIN(game) FROM scores WHERE game > g.game) FROM g WHERE g.game IS NOT NULL)
       SELECT game FROM g WHERE game IS NOT NULL`,
    )
    .all();
  const all = await Promise.all(
    results.map(async ({ game }) => {
      const best = await db
        .prepare(`SELECT name, main, extra FROM scores WHERE game = ? ${ORDER}, player LIMIT ?`)
        .bind(game, FIRST)
        .all();
      return [game, best.results.map(open)];
    }),
  );
  return Object.fromEntries(all);
}

async function place(db, game, player) {
  const row = await db
    .prepare(
      `SELECT 1 + (SELECT COUNT(*) FROM scores b WHERE b.game = a.game
        AND (b.main > a.main OR (b.main = a.main AND (b.extra > a.extra OR (b.extra = a.extra AND (b.at < a.at OR (b.at = a.at AND b.player < a.player)))))))
        AS n FROM scores a WHERE a.game = ? AND a.player = ?`,
    )
    .bind(game, player)
    .first();
  return row?.n || 0;
}

// ask: what the browser sent. id is a random secret of that browser. Only a scrambled form is saved and nobody is shown it
// scramble(text): cannot be turned back. ip: of the player, saved only scrambled together with the name of the game
// real(game): is there such a game on the site? null if nobody knows now. It is asked only for the first score of a game
export async function scores(db, ask, scramble, ip, real, now = Date.now()) {
  const no = (error, status = 400) => ({ status, body: { error } });
  if (!ask || typeof ask !== 'object') return no('What?');
  const { do: what, game } = ask,
    named = typeof game === 'string' && GAME.test(game),
    known = typeof ask.id === 'string' && ID.test(ask.id),
    player = known ? await scramble('player|' + ask.id) : '';

  if (what === 'list') {
    if (!named) return no('No such game');
    const { results } = await db
      .prepare(`SELECT player, name, main, extra FROM scores WHERE game = ? ${ORDER}, player LIMIT ?`)
      .bind(game, ask.more === true ? SENT : SHOWN)
      .all();
    const rows = results.map((q) => ({ ...open(q), ...(q.player === player && { you: true }) }));
    return { body: { rows, place: player ? await place(db, game, player) : 0 } };
  }
  if (!known) return no('Who?');
  if (what === 'forget') {
    await db.prepare('DELETE FROM scores WHERE player = ?').bind(player).run();
    return { body: { ok: true } };
  }
  const name = clean(ask.name);
  if (!name) return no('Write a nickname first.');
  if (rude(name)) return no('Pick a nicer name.');
  if (what === 'name') {
    await db.prepare('UPDATE scores SET name = ? WHERE player = ?').bind(name, player).run();
    return { body: { ok: true } };
  }
  if (what !== 'score') return no('What?');
  if (!named) return no('No such game');
  const { main, extra = 0 } = ask;
  if (!number(main) || !number(extra)) return no('That score is not possible');
  // pages from before this was sent along are still open somewhere, and then Nyrkki was the only such game
  const low = ask.low === undefined ? game === 'giant' : ask.low === true;
  const home = await scramble(`home|${game}|${ip}`),
    old = await db.prepare('SELECT 1 AS n FROM scores WHERE game = ? AND player = ?').bind(game, player).first();
  if (!old) {
    const first = !(await db.prepare('SELECT 1 AS n FROM scores WHERE game = ? LIMIT 1').bind(game).first());
    const there = !first || (await real(game));
    // not 400: then the page would never send it again, and a game that was just published may not be found yet
    if (!there) return there === null ? no('Try again later.', 503) : no('No such game', 404);
    const { n } = await db
      .prepare('SELECT COUNT(*) AS n FROM scores WHERE game = ? AND home = ?')
      .bind(game, home)
      .first();
    if (n >= HOMES) return no('Too many players from one place', 429);
  }
  await db
    .prepare(
      `INSERT INTO scores (game, player, home, name, main, extra, at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (game, player) DO UPDATE SET home = excluded.home, name = excluded.name, main = excluded.main,
         extra = excluded.extra, at = excluded.at
       WHERE excluded.main > scores.main OR (excluded.main = scores.main AND excluded.extra > scores.extra)`,
    )
    .bind(game, player, home, name, main, low ? -extra : extra, now)
    .run();
  if (!old)
    await db
      .prepare(
        `DELETE FROM scores WHERE game = ?1 AND player IN (SELECT player FROM scores WHERE game = ?1 ${ORDER}, player LIMIT -1 OFFSET ?2)`,
      )
      .bind(game, KEPT)
      .run();
  return { body: { ok: true, place: await place(db, game, player) } };
}
