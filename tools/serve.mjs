// Builds the site, serves it at http://localhost:5178 and builds again when you save a file. Run: npm start
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import counter from '../counter/worker.js';
import { memory } from './counter-db.mjs';

const PORT = 5178;
const TYPE = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
};
const ROOT = path.resolve('dist');

let running = false;
let again = false;
function build() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  spawn(process.execPath, ['tools/build.mjs', '--dev'], { stdio: ['ignore', 'ignore', 'inherit'] }).on(
    'exit',
    (code) => {
      running = false;
      console.log(
        new Date().toLocaleTimeString(),
        code ? 'Build failed, see the error above' : 'Built. Refresh the page',
      );
      if (again) {
        again = false;
        build();
      }
    },
  );
}

let timer;
for (const place of ['src', 'caves', 'virus', 'tickets.html']) {
  fs.watch(place, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(build, 200);
  });
}
build();

// The leaderboards on this computer. They are only for trying things: they start empty every time and never reach the live ones
const env = {
  DB: memory().DB,
  SALT: 'only for testing',
  real: async (game) => [game + '.html', game + '/index.html'].some((f) => fs.existsSync(path.join(ROOT, f))),
};
async function scores(request, response) {
  const parts = [];
  for await (const part of request) parts.push(part);
  const body = request.method === 'POST' ? Buffer.concat(parts) : undefined,
    headers = { Origin: 'https://mazetrox.github.io', 'CF-Connecting-IP': '127.0.0.1' },
    answer = await counter.fetch(
      new Request('http://localhost' + request.url, { method: request.method, headers, body }),
      env,
    );
  response.writeHead(answer.status, { 'content-type': 'application/json' });
  response.end(await answer.text());
}

// only files inside dist/ are served
http
  .createServer((request, response) => {
    if (request.url.split('?')[0] === '/counter/')
      return scores(request, response).catch((error) => response.writeHead(500).end(String(error)));
    let file = ROOT;
    try {
      file = path.join(ROOT, path.posix.normalize(decodeURIComponent(request.url.split(/[?#]/)[0])));
    } catch {
      /* a broken address gets the start page */
    }
    const inside = file === ROOT || file.startsWith(ROOT + path.sep);
    if (inside && fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
      if (!request.url.split(/[?#]/)[0].endsWith('/')) {
        response.writeHead(302, { location: '/' + path.relative(ROOT, file).replaceAll('\\', '/') + '/' });
        return response.end();
      }
      file = path.join(file, 'index.html');
    }
    fs.readFile(inside ? file : '', (error, data) => {
      response.setHeader('cache-control', 'no-store');
      if (error) {
        response.statusCode = 404;
        return response.end('Not found');
      }
      response.setHeader('content-type', TYPE[path.extname(file)] || 'application/octet-stream');
      response.end(data);
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT}`));
