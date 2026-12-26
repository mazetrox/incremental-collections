// Counts how many different people have visited, and how many have opened each game, by IP address. Runs on Cloudflare Workers, see README.md here.
// The address itself is never saved: only a scrambled form of it, which cannot be turned back without the secret SALT.
// It also keeps the leaderboards, see scores.js.
import { GAME, scores, tops } from './scores.js';

const SITE = 'https://mazetrox.github.io',
  // Anybody can send any name here, so only so many different ones are taken in
  MOST_GAMES = 60;
// a game has a page of its own on the site. null: it could not be checked now
async function onSite(game) {
  for (const page of [game + '.html', game + '/']) {
    try {
      const r = await fetch(`${SITE}/incremental-collections/${page}`, { method: 'HEAD' });
      if (r.ok) return true;
      if (r.status !== 404) return null;
    } catch {
      return null;
    }
  }
  return false;
}

// Home networks with IPv6 give every device many addresses that change all the time. The first half is the home.
export function home(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::'),
    left = a ? a.split(':') : [],
    right = b ? b.split(':') : [],
    all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all
    .slice(0, 4)
    .map((q) => q.replace(/^0+(?=.)/, ''))
    .join(':');
}

async function scramble(words, salt) {
  const text = new TextEncoder(),
    key = await crypto.subtle.importKey('raw', text.encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
    out = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(words)));
  return [...out.slice(0, 16)].map((n) => n.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store', Vary: 'Origin' },
      ip = request.headers.get('CF-Connecting-IP');
    if (request.method !== 'GET' && request.method !== 'POST')
      return new Response('Only GET and POST', { status: 405, headers });
    if (!env.SALT) return new Response('SALT is missing', { status: 500, headers });
    if (request.method === 'POST') {
      if (!ip || request.headers.get('Origin') !== SITE) return new Response('Not from here', { status: 403, headers });
      let ask = null;
      try {
        const text = await request.text();
        if (text.length < 1000) ask = JSON.parse(text);
      } catch {
        /* answered below */
      }
      const { status = 200, body } = await scores(
        env.DB,
        ask,
        (words) => scramble(words, env.SALT),
        home(ip),
        env.real || onSite, // the checks and npm start have their own
      );
      return Response.json(body, { status, headers });
    }
    // only visits from the site are counted, not somebody opening this address
    if (ip && request.headers.get('Origin') === SITE) {
      const id = await scramble(home(ip), env.SALT),
        game = new URL(request.url).searchParams.get('game');
      await env.DB.prepare('INSERT OR IGNORE INTO visitors (id) VALUES (?)').bind(id).run();
      if (game && GAME.test(game))
        await env.DB.prepare(
          'INSERT OR IGNORE INTO plays (game, id) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM players WHERE game = ?1) OR (SELECT COUNT(*) FROM players) < ?3',
        )
          .bind(game, id, MOST_GAMES)
          .run();
    }
    // n goes up by one for each new visitor, so the biggest n is how many there are
    const row = await env.DB.prepare('SELECT MAX(n) AS n FROM visitors').first();
    const { results } = await env.DB.prepare('SELECT game, n FROM players').all(),
      players = Object.fromEntries(results.map((q) => [q.game, q.n]));
    const best = await tops(env.DB),
      // only the first one of each, for pages that were opened before there were tops
      leaders = Object.fromEntries(Object.entries(best).map(([game, [first]]) => [game, first]));
    return Response.json({ visitors: row?.n || 0, players, leaders, tops: best }, { headers });
  },
};
