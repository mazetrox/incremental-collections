import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/axe/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline' });
fs.writeFileSync('axe.html', fs.readFileSync('src/axe/page.html', 'utf8').replace('/*GAME*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'))); console.log('axe.html', (fs.statSync('axe.html').size / 1024 | 0) + ' KB');
