import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('mountain.html', fs.readFileSync('src/page.html', 'utf8').replace('/*GAME*/', () => js));
console.log('mountain.html', (fs.statSync('mountain.html').size / 1024 | 0) + ' KB');
