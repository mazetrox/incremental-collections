// Builds the whole site into dist/. Run: npm run build
// Never edit files in dist/ by hand and never add them to git: GitHub builds them itself.
import { build } from 'esbuild';
import fs from 'node:fs';
import { newGames, TYPES, VIEWS } from './games.mjs';
import { ink } from '../src/shared/ink.js';

const OUT = 'dist/';
const GAMES = {
  giant: 'src/giant/',
  mountain: 'src/',
  kite: 'src/kite/',
  axe: 'src/axe/',
  survivors: 'src/survivors/',
};
const options = { bundle: true, minify: true, format: 'iife', target: 'es2022', legalComments: 'inline' };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

// each game becomes one html file with all of its code inside
async function game([name, folder]) {
  const result = await build({ ...options, entryPoints: [folder + 'main.js'], write: false });
  const code = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const page = fs.readFileSync(folder + 'page.html', 'utf8');
  if (!page.includes('/*GAME*/')) throw new Error(folder + 'page.html has lost its /*GAME*/ mark');
  fs.writeFileSync(
    OUT + name + '.html',
    page.replace('/*GAME*/', () => code),
  );
}

// games made from src/starter: found by their game.json, and shown on the start page unless they are hidden
const NEW = newGames();
// hidden games, like the starter, are for developers: npm start shows them, the live site does not have them
const DEV = process.argv.includes('--dev');
const safe = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
async function newGame({ id, name, folder, hidden }) {
  const result = await build({ ...options, entryPoints: [folder + 'main.js'], write: false });
  const code = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const read = (file, other = '') => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : other);
  if (hidden && !DEV) return; // it was still built above, so a mistake in it is noticed
  // a game with menus of its own brings its own page.html
  const page = read(folder + 'page.html') || read('src/shared/page.html');
  const parts = { NAME: safe(name), STYLE: read(folder + 'style.css'), GAME: code };
  fs.writeFileSync(
    OUT + id + '.html',
    page.replace(/\/\*(NAME|STYLE|GAME)\*\//g, (_, part) => parts[part]),
  );
}
function card({ id, name, about, colour, folder, types, view }) {
  const file = folder + 'picture.jpg';
  const picture = fs.existsSync(file)
    ? `<i style="background-image: url(data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')})"></i>`
    : '';
  return `<a id="game-${id}" data-game="${id}" data-types="${types.join()}" data-view="${view}" href="${id}.html"><div class="pic" style="background: ${colour}">${picture}</div>
        <div class="txt" style="background: ${colour}; color: ${ink(colour)}">
          <h2>${safe(name)}</h2>
          <p>${safe(about)}</p>
          <p class="save"></p>
          <span class="go">Play</span>
        </div></a>`;
}

// the songs of a game go next to its page
for (const [name, folder] of Object.entries(GAMES))
  if (fs.existsSync(folder + 'music')) fs.cpSync(folder + 'music', OUT + name + '-music', { recursive: true });

// where Farm Survivors keeps its own leaderboard: the start page shows who is winning there too
function jones() {
  const find = (file, what) => {
    const found = fs.readFileSync('src/survivors/' + file, 'utf8').match(what)?.[1];
    if (!found) throw new Error(`src/survivors/${file}: could not find ${what}, which the big leaderboard needs`);
    return found;
  };
  return {
    project: find('online.js', /PROJECT = '([^']+)'/),
    web: find('online.js', /WEB = '([^']+)'/),
    version: find('main.js', /VERSION = '([^']+)'/),
  };
}

// the start page, with its pictures inside
async function home() {
  const board = await build({
    ...options,
    entryPoints: ['src/home/board.js'],
    define: { JONES: JSON.stringify(jones()) },
    write: false,
  });
  const page = fs.readFileSync('src/home/page.html', 'utf8').replace(/\/\*([A-Z]+)\*\//g, (_, name) => {
    return 'data:image/jpeg;base64,' + fs.readFileSync(`src/home/${name.toLowerCase()}.jpg`).toString('base64');
  });
  const cards = NEW.filter((g) => !g.hidden).map(card);
  fs.writeFileSync(
    OUT + 'index.html',
    page
      .replace('<!--NEW GAMES-->', () => cards.join('\n'))
      .replace('/*board*/', () => board.outputFiles[0].text.replace(/<\/script/g, '<\\/script'))
      .replace("'TYPES'", () => JSON.stringify(TYPES))
      .replace("'VIEWS'", () => JSON.stringify(VIEWS)),
  );
}

// every page tells the visitor counter that somebody came, and which game was opened. The start page shows the numbers. See counter/README.md
function visitors() {
  const { url } = JSON.parse(fs.readFileSync('counter/address.json', 'utf8'));
  if (!url) return;
  // only on the live site, so that our own testing is not counted
  const script = (address, then = '') =>
    `<script>if(location.hostname==='mazetrox.github.io')fetch(${JSON.stringify(address)})${then}.catch(()=>{})</script>`;
  const pages = fs.readdirSync(OUT).filter((f) => f.endsWith('.html'));
  for (const file of [...pages, 'caves/index.html', 'virus/index.html']) {
    const page = fs.readFileSync(OUT + file, 'utf8'),
      end = page.lastIndexOf('</body>'),
      name = file.replace(/(\/index)?\.html$/, ''),
      // the start page and the tickets are not games
      code =
        name === 'index'
          ? script(
              url,
              '.then((r)=>r.json()).then((r)=>{showVisitors(r);showLeaders(r.tops)}).catch(()=>showLeaders(null))',
            )
          : script(name === 'tickets' ? url : url + '?game=' + name);
    if (end < 0) throw new Error(file + ' has no </body>');
    fs.writeFileSync(OUT + file, page.slice(0, end) + code + page.slice(end));
  }
}

await Promise.all([...Object.entries(GAMES).map(game), ...NEW.map(newGame)]);
await build({ ...options, entryPoints: ['src/music-corner.js'], outfile: OUT + 'music.js' });
await build({ ...options, entryPoints: ['src/scores-corner.js'], outfile: OUT + 'scores.js' });
await home();
fs.copyFileSync('tickets.html', OUT + 'tickets.html');
for (const folder of ['caves', 'virus']) fs.cpSync(folder, OUT + folder, { recursive: true });
visitors();
for (const file of fs.readdirSync(OUT, { withFileTypes: true }).filter((f) => f.isFile())) {
  console.log(file.name, Math.ceil(fs.statSync(OUT + file.name).size / 1024) + ' KB');
}
