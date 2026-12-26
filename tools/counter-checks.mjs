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
db.exec(fs.readFileSync('counter/schema.sql', 'utf8'));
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
    };
  },
};
const env = { DB, SALT: 'test' },
  SITE = 'https://mazetrox.github.io';
async function visit(ip, Origin = SITE) {
  const request = new Request('https://counter.test/', { headers: { 'CF-Connecting-IP': ip, Origin } });
  return (await (await worker.fetch(request, env)).json()).visitors;
}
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
const saved = JSON.stringify(db.prepare('SELECT * FROM visitors').all());
say('no address is saved', !saved.includes('10.0.0') && !saved.includes('2001'));
const none = await worker.fetch(new Request('https://counter.test/'), { DB });
say('refuses to run without the secret', none.status === 500);
process.exit(bad ? 1 : 0);
