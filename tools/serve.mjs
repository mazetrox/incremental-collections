import http from 'node:http'; import fs from 'node:fs';
http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.setHeader('cache-control', 'no-store'); fs.createReadStream(q.url.startsWith('/giant') ? 'giant.html' : q.url.startsWith('/kite') ? 'kite.html' : q.url.startsWith('/mountain') ? 'mountain.html' : 'index.html').pipe(r); }).listen(5178, '127.0.0.1');
