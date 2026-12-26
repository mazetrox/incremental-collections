// Counts how many different people have visited, by IP address. Runs on Cloudflare Workers, see README.md here.
// The address itself is never saved: only a scrambled form of it, which cannot be turned back without the secret SALT.
const SITE = 'https://mazetrox.github.io';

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

async function scramble(ip, salt) {
  const text = new TextEncoder(),
    key = await crypto.subtle.importKey('raw', text.encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
    out = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(home(ip))));
  return [...out.slice(0, 16)].map((n) => n.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store', Vary: 'Origin' },
      ip = request.headers.get('CF-Connecting-IP');
    if (request.method !== 'GET') return new Response('Only GET', { status: 405, headers });
    if (!env.SALT) return new Response('SALT is missing', { status: 500, headers });
    // only visits from the site are counted, not somebody opening this address
    if (ip && request.headers.get('Origin') === SITE)
      await env.DB.prepare('INSERT OR IGNORE INTO visitors (id) VALUES (?)')
        .bind(await scramble(ip, env.SALT))
        .run();
    // n goes up by one for each new visitor, so the biggest n is how many there are
    const row = await env.DB.prepare('SELECT MAX(n) AS n FROM visitors').first();
    return Response.json({ visitors: row?.n || 0 }, { headers });
  },
};
