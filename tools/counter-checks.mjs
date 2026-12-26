// Checks the visitor counter with a real database in memory. Run: npm test
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { home } from '../counter/worker.js';

let bad = 0;
const say = (what, ok) => {
  console.log((ok ? 'ok   ' : 'WRONG') + ' ' + what);
  if (!ok) bad++;
};
const db = new DatabaseSync(':memory:');
const SCHEMA = fs.readFileSync('counter/schema.sql', 'utf8');
db.exec(SCHEMA);
// the same calls as Cloudflare's database has
const DB = {
  prepare(sql) {
    const q = db.prepare(sql);
    let values = [];
    return {
      bind(...v) {
        values = v;
        return this;
      },
      run: async () => q.run(...values),
      first: async () => q.get(...values),
      all: async () => ({ results: q.all(...values) }),
    };
  },
};
const env = { DB, SALT: 'test' },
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
const none = await worker.fetch(new Request('https://counter.test/'), { DB });
say('refuses to run without the secret', none.status === 500);
process.exit(bad ? 1 : 0);
