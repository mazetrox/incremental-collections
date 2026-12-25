// Builds the whole site into dist/. Run: npm run build
// Never edit files in dist/ by hand and never add them to git: GitHub builds them itself.
import { build } from 'esbuild';
import fs from 'node:fs';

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

// the start page, with its pictures inside
function home() {
  const page = fs.readFileSync('src/home/page.html', 'utf8').replace(/\/\*([A-Z]+)\*\//g, (_, name) => {
    return 'data:image/jpeg;base64,' + fs.readFileSync(`src/home/${name.toLowerCase()}.jpg`).toString('base64');
  });
  fs.writeFileSync(OUT + 'index.html', page);
}

await Promise.all(Object.entries(GAMES).map(game));
await build({ ...options, entryPoints: ['src/music-corner.js'], outfile: OUT + 'music.js' });
home();
fs.copyFileSync('tickets.html', OUT + 'tickets.html');
for (const folder of ['caves', 'virus']) fs.cpSync(folder, OUT + folder, { recursive: true });
for (const file of fs.readdirSync(OUT, { withFileTypes: true }).filter((f) => f.isFile())) {
  console.log(file.name, Math.ceil(fs.statSync(OUT + file.name).size / 1024) + ' KB');
}
