import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
// only the start page and the games are served, never anything else in the folder
http.createServer((q, r) => {
  let p = '/'; try { p = path.posix.normalize(decodeURIComponent(q.url.split(/[?#]/)[0])); } catch { /* start page */ }
  if (/^\/(caves|virus)$/.test(p)) { r.writeHead(302, { location: p + '/' }); return r.end(); }
  let f = 'index.html'; if (p === '/music.js') f = 'music.js'; else if (/^\/(caves|virus)\/[\w./-]*$/.test(p)) f = p.slice(1) + (p.endsWith('/') ? 'index.html' : ''); else for (const g of ['giant', 'kite', 'mountain', 'axe', 'tickets']) if (p.startsWith('/' + g)) f = g + '.html';
  r.setHeader('cache-control', 'no-store'); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('Not found'); } r.setHeader('content-type', TYPE[path.extname(f)] || 'application/octet-stream'); r.end(d); });
}).listen(5178, '127.0.0.1');
