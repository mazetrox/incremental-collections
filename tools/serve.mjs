// Builds the site, serves it at http://localhost:5178 and builds again when you save a file. Run: npm start
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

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

// only files inside dist/ are served
http
  .createServer((request, response) => {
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
