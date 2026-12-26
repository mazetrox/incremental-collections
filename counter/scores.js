// The leaderboards of all games but Jone's Survivors, which has its own. What each game ranks is in src/shared/ranks.js.
import { clean, rude } from '../src/shared/names.js';
import { possible, RANKS } from '../src/shared/ranks.js';

const SHOWN = 10, // how many places are shown
  KEPT = 500, // and how many are kept for each game
  HOMES = 10, // so many different players from one home, so that nobody fills a list alone
  ID = /^[\w-]{20,40}$/,
  ORDER = 'ORDER BY main DESC, extra DESC, at',
  side = (game) => (RANKS[game].low ? -1 : 1),
  open = (game, { name, main, extra }) => ({ name, main, extra: side(game) * extra || 0 });

// who is winning each game
export async function leaders(db) {
  const all = await Promise.all(
    Object.keys(RANKS)
      .filter((game) => !RANKS[game].hidden)
      .map(async (game) => {
        const row = await db
          .prepare(`SELECT name, main, extra FROM scores WHERE game = ? ${ORDER} LIMIT 1`)
          .bind(game)
          .first();
        return row && [game, open(game, row)];
      }),
  );
  return Object.fromEntries(all.filter(Boolean));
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
export async function scores(db, ask, scramble, ip, now = Date.now()) {
  const no = (error, status = 400) => ({ status, body: { error } });
  if (!ask || typeof ask !== 'object') return no('What?');
  const { do: what, game } = ask,
    known = typeof ask.id === 'string' && ID.test(ask.id),
    player = known ? await scramble('player|' + ask.id) : '';

  if (what === 'list') {
    if (!Object.hasOwn(RANKS, game)) return no('No such game');
    const { results } = await db
      .prepare(`SELECT player, name, main, extra FROM scores WHERE game = ? ${ORDER}, player LIMIT ?`)
      .bind(game, SHOWN)
      .all();
    const rows = results.map((q) => ({ ...open(game, q), ...(q.player === player && { you: true }) }));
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
  const { main, extra = 0 } = ask;
  if (!possible(game, main, extra)) return no('That score is not possible');
  const home = await scramble(`home|${game}|${ip}`),
    old = await db.prepare('SELECT 1 AS n FROM scores WHERE game = ? AND player = ?').bind(game, player).first();
  if (!old) {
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
    .bind(game, player, home, name, main, side(game) * extra, now)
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
