// Checks the visitor counter with a real database in memory. Run: npm test
import fs from 'node:fs';
import worker, { home } from '../counter/worker.js';
import { clean, rude } from '../src/shared/names.js';
import { better, honest, possible, RANKS, withPrestige } from '../src/shared/ranks.js';
import { memory } from './counter-db.mjs';
import { newGames } from './games.mjs';

let bad = 0;
const say = (what, ok) => {
  console.log((ok ? 'ok   ' : 'WRONG') + ' ' + what);
  if (!ok) bad++;
};
const { db, DB } = memory(),
  SCHEMA = fs.readFileSync('counter/schema.sql', 'utf8');
// a pretend site: null means that it does not answer
let asked = 0,
  site = ['giant', 'mountain', 'kite', 'axe', 'caves', 'virus'];
const env = {
    DB,
    SALT: 'test',
    async real(game) {
      asked++;
      return site && site.includes(game);
    },
  },
  SITE = 'https://mazetrox.github.io';
async function ask(ip, query = '', Origin = SITE) {
  const request = new Request('https://counter.test/' + query, { headers: { 'CF-Connecting-IP': ip, Origin } });
  return (await worker.fetch(request, env)).json();
}
const visit = async (ip, Origin) => (await ask(ip, '', Origin)).visitors;
const play = async (ip, game, Origin) => (await ask(ip, '?game=' + encodeURIComponent(game), Origin)).players;
say('nobody yet', (await visit('10.0.0.1', 'https://other.test')) === 0);
say('the first visitor', (await visit('10.0.0.1')) === 1);
say('the same one again', (await visit('10.0.0.1')) === 1);
say('another one', (await visit('10.0.0.2')) === 2);
say('the first one comes back', (await visit('10.0.0.1')) === 2);
say(
  'two devices of one IPv6 home',
  (await visit('2001:db8:1:2:aaaa::1')) === 3 && (await visit('2001:db8:1:2::9')) === 3,
);
say('another IPv6 home', (await visit('2001:db8:1:3::9')) === 4);
await Promise.all(Array.from({ length: 50 }, (_, i) => visit('10.1.0.' + (i % 25))));
say('many at the same time', (await visit('10.0.0.1')) === 29);
say('short IPv6 addresses', home('2001:db8::1') === '2001:db8:0:0' && home('2001:0db8:0:0:1:2:3:4') === '2001:db8:0:0');

// players of each game
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const before = await ask('10.0.0.1');
say('opening the start page is not playing', before.visitors === 29 && same(before.players, {}));
say('a player of a game', same(await play('10.0.0.1', 'giant'), { giant: 1 }));
say('the same one again in the same game', same(await play('10.0.0.1', 'giant'), { giant: 1 }));
say('the same one in another game', same(await play('10.0.0.1', 'kite'), { giant: 1, kite: 1 }));
say('another player', same(await play('10.0.0.2', 'giant'), { giant: 2, kite: 1 }));
say('a player who was not here before is a visitor too', (await ask('10.0.0.3', '?game=giant')).visitors === 30);
say('other sites cannot add players', (await play('10.0.0.4', 'giant', 'https://other.test')).giant === 3);
for (const junk of ['', 'Giant', '1giant', 'a b', "x'; DROP TABLE plays; --", '../giant', 'a'.repeat(31), 'giant\n'])
  await play('10.0.0.1', junk);
say('names that no game can have are left out', same(await play('10.0.0.1', 'kite'), { giant: 3, kite: 1 }));
await Promise.all(Array.from({ length: 50 }, (_, i) => play('10.2.0.' + (i % 25), 'axe')));
say('many players at the same time', (await play('10.2.0.0', 'axe')).axe === 25);
db.exec(SCHEMA);
say('running schema.sql again changes nothing', same(await play('10.0.0.1', 'giant'), { giant: 3, kite: 1, axe: 25 }));
say('and does not count twice after it', (await play('10.0.0.5', 'giant')).giant === 4);
for (let i = 0; i < 80; i++) await play('10.0.0.1', 'junk-' + i);
const full = await play('10.0.0.6', 'giant');
say('there is a limit to how many games there can be', Object.keys(full).length === 60);
say('and the real games still count when it is full', full.giant === 5);
const rows = db.prepare('SELECT game, COUNT(*) AS n FROM plays GROUP BY game ORDER BY game').all();
say('the numbers match the list', same(rows, db.prepare('SELECT game, n FROM players ORDER BY game').all()));

const saved = JSON.stringify([db.prepare('SELECT * FROM visitors').all(), db.prepare('SELECT * FROM plays').all()]);
say('no address is saved', !saved.includes('10.0.0') && !saved.includes('10.2.0') && !saved.includes('2001'));
// ---------- leaderboards ----------
async function post(what, ip = '10.0.0.1', Origin = SITE) {
  const body = typeof what === 'string' ? what : JSON.stringify(what),
    request = new Request('https://counter.test/', {
      method: 'POST',
      body,
      headers: { 'CF-Connecting-IP': ip, Origin },
    });
  const r = await worker.fetch(request, env);
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}
const id = (n) => 'player-secret-number-' + String(n).padStart(4, '0');
const score = (n, name, game, main, extra, ip) => post({ do: 'score', id: id(n), name, game, main, extra }, ip);
const list = (game, n) => post({ do: 'list', game, id: n ? id(n) : '' });
say('nobody is winning at first', same((await ask('10.0.0.1')).leaders, {}));
say('the first score is number 1', (await score(1, 'Anna', 'mountain', 5)).place === 1);
say('a lower one is number 2', (await score(2, 'Ben', 'mountain', 3)).place === 2);
say('a worse score later changes nothing', (await score(1, 'Anna', 'mountain', 2)).place === 1);
say('a better one moves up', (await score(2, 'Ben', 'mountain', 9)).place === 1);
say('in a draw the first one stays first', (await score(3, 'Cid', 'mountain', 9)).place === 2);
{
  const { rows, place } = await list('mountain', 3);
  say('the list is in order', rows.map((q) => q.name + q.main).join() === 'Ben9,Cid9,Anna5');
  say('and shows which one is you', place === 2 && rows[1].you && !rows[0].you);
  say('nobody gets the secrets of others', !/secret|player|home/.test(JSON.stringify(rows)));
}
await score(1, 'Anna', 'giant', 3, 900);
await score(2, 'Ben', 'giant', 3, 700);
await score(3, 'Cid', 'giant', 2, 60);
say(
  'in Nyrkki the faster time wins a draw',
  (await list('giant')).rows.map((q) => q.name + q.extra).join() === 'Ben700,Anna900,Cid60',
);
say(
  'a slower time does not replace a faster one',
  (await score(2, 'Ben', 'giant', 3, 800), (await list('giant')).rows[0].extra === 700),
);
await score(1, 'Anna', 'kite', 4, 100);
await score(2, 'Ben', 'kite', 4, 300);
say('in Kite the bigger nuke wins a draw', (await list('kite')).rows[0].name === 'Ben');
say(
  'every game has its own winner',
  same((await ask('10.0.0.1')).leaders, {
    giant: { name: 'Ben', main: 3, extra: 700 },
    kite: { name: 'Ben', main: 4, extra: 300 },
    mountain: { name: 'Ben', main: 9, extra: 0 },
  }),
);
for (const [what, bad] of Object.entries({
  'a number without an end': ['mountain', 1e30],
  'less than nothing': ['mountain', -5],
  'a strange second number': ['giant', 3, -900],
  'words as the second number': ['giant', 3, '1'],
  'words as a score': ['mountain', '9'],
  'a game that is not a word': [{}, 3],
  'a path as a game': ['../kite', 3],
  'no score': ['mountain'],
}))
  say('refused: ' + what, (await score(4, 'Dan', ...bad)).status === 400);
for (const game of ['chess', 'constructor'])
  say('refused game: ' + game, (await score(4, 'Dan', game, 3)).status === 404);
for (const name of ['', '   ', '<>', 'sh1t', 'F u c k', 'VITTU'])
  say('refused name: ' + name, (await score(4, name, 'mountain', 3)).status === 400);
for (const name of ['MaZe', 'Jone991', 'Grape', 'Peacock', 'Äijä 77', 'Shiva'])
  say('fine name: ' + name, !rude(clean(name)) && clean(name) === name);
say('long names are cut', clean('a'.repeat(40)).length === 16);
say(
  'refused: a short secret',
  (await post({ do: 'score', id: 'abc', name: 'Eve', game: 'mountain', main: 3 })).status === 400,
);
for (const junk of ['', 'null', '[]', '{"do":"list"}', '{', 'x'.repeat(5000)])
  say('junk is refused', (await post(junk)).status === 400);
say(
  'other sites cannot send',
  (await post({ do: 'list', game: 'mountain' }, '10.0.0.1', 'https://other.test')).status === 403,
);
await post({ do: 'name', id: id(2), name: 'Benny' });
say(
  'a new name is changed in every game',
  Object.values((await ask('10.0.0.1')).leaders).every((q) => q.name === 'Benny'),
);
for (let i = 0; i < 12; i++) await score(100 + i, 'Many' + i, 'axe', 5, 0, '10.9.0.1');
say(
  'one home can add only 10 players',
  (await list('axe')).rows.length === 10 && (await score(200, 'More', 'axe', 5, 0, '10.9.0.1')).status === 429,
);
say('but the ones who are there can go on', (await score(100, 'Many0', 'axe', 6, 0, '10.9.0.1')).place === 1);
say('and another home can join', (await score(201, 'Other', 'axe', 5, 0, '10.9.0.2')).place === 11);
for (let i = 0; i < 510; i++)
  await score(1000 + i, 'P' + i, 'virus', 1 + (i % 400), 0, '10.8.' + (i >> 6) + '.' + (i % 64));
say(
  'a list keeps the best 500',
  db.prepare("SELECT COUNT(*) AS n, MAX(main) AS top FROM scores WHERE game = 'virus'").get().n === 500,
);
const secret = JSON.stringify(db.prepare('SELECT * FROM scores').all());
say('no address or secret is saved with a score', !/10\.[089]\.|secret/.test(secret));
const visitorIds = db.prepare('SELECT id FROM visitors').all();
say(
  'a score cannot be joined with a visitor',
  visitorIds.every((q) => !secret.includes(q.id)),
);
await post({ do: 'forget', id: id(2) });
say(
  'leaving takes the player off every list',
  !JSON.stringify(db.prepare('SELECT name FROM scores').all()).includes('Benny'),
);
say(
  'sending scores does not count visitors',
  (await ask('10.0.0.1')).visitors === db.prepare('SELECT COUNT(*) AS n FROM visitors').get().n,
);
say(
  'the pages know what is possible in each game',
  !possible('giant', 401, 5000) && !possible('giant', 5, 1) && !possible('mountain', 3.5) && !possible('chess', 3),
);
say(
  'possible() and better() agree with the list',
  possible('mountain', 9) &&
    !possible('mountain', NaN) &&
    better('giant', { main: 3, extra: 5 }, { main: 3, extra: 9 }) &&
    !better('kite', { main: 3, extra: 5 }, { main: 3, extra: 9 }),
);

{
  const g = (p, n, extra = 0) => ({ main: withPrestige(p, n), extra });
  say('prestige ranks before hills', better('mountain', g(1, 1), g(0, 400)) && better('mountain', g(1, 5), g(1, 4)));
  say(
    'prestige is shown',
    RANKS.mountain.show(withPrestige(2, 14)) === 'Prestige 2, hill 14' &&
      RANKS.mountain.show(14) === 'Hill 14' &&
      RANKS.axe.show(withPrestige(1, 0)) === 'Prestige 1, just started again' &&
      RANKS.giant.show(withPrestige(3, 2), 65) === 'Prestige 3, 2 levels in 1:05',
  );
  say(
    'a fresh start after prestige is a score in every game',
    ['giant', 'mountain', 'kite', 'axe'].every(
      (q) => possible(q, withPrestige(1, 0)) && possible(q, withPrestige(1, 1)),
    ),
  );
  say(
    'but not without prestige',
    !possible('mountain', 1) && !possible('axe', 0) && !possible('kite', withPrestige(1, 200)),
  );
}
// new games need no change in the program
{
  site = null;
  say(
    'when the site does not answer, the score can come again later',
    (await score(1, 'Anna', 'brand-new', 7)).status === 503,
  );
  site = ['brand-new'];
  asked = 0;
  say('a new game on the site gets a list by itself', (await score(1, 'Anna', 'brand-new', 7)).place === 1);
  await score(3, 'Cid', 'brand-new', 8);
  say('and the site is asked only once', asked === 1);
  const low = (n, name, extra) => post({ do: 'score', id: id(n), name, game: 'brand-new', main: 9, extra, low: true });
  await low(301, 'Slow', 90);
  await low(302, 'Fast', 30);
  await low(301, 'Slow', 95);
  const { rows } = await list('brand-new');
  say('less can be better in any game', rows[0].name === 'Fast' && rows[0].extra === 30 && rows[1].extra === 90);
  const { tops, leaders } = await ask('10.0.0.1');
  say('the start page gets it too', tops['brand-new'][0].name === 'Fast' && leaders['brand-new'].name === 'Fast');
  say('at most twelve of each game', tops.virus.length === 12 && tops.virus[0].main >= tops.virus[11].main);
  // one home fills a list with scores that the game cannot give
  for (let i = 0; i < 12; i++) await score(400 + i, 'Fake' + i, 'mountain', 1e15 + i, 0, '10.7.0.1');
  const won = honest('mountain', (await ask('10.0.0.1')).tops.mountain);
  say('fakes from one home do not hide the winner', won[0]?.name === 'Cid' && won[0].main === 9);
  const many = await post({ do: 'list', game: 'virus', more: true });
  say('a page can ask for more places', many.rows.length === 100 && (await list('virus')).rows.length === 10);
  say('a game without scores has an empty list', same((await list('nothing-here')).rows, []));
}
// every game on the start page has a leaderboard
const page = fs.readFileSync('src/home/page.html', 'utf8');
for (const [, file] of page.matchAll(/<a id="\w+"[^>]*href="([^"]+)"/g)) {
  const game = file.replace(/(\/index)?\.html$/, '');
  say('has a leaderboard: ' + game, game === 'survivors' || !!RANKS[game]);
}
for (const { id: game } of newGames()) say('has a line in src/shared/ranks.js: ' + game, !!RANKS[game]);

const none = await worker.fetch(new Request('https://counter.test/'), { DB });
say('refuses to run without the secret', none.status === 500);
process.exit(bad ? 1 : 0);
