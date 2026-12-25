import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/giant/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline' });
fs.writeFileSync('giant.html', fs.readFileSync('src/giant/page.html', 'utf8').replace('/*GAME*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'))); console.log('giant.html', (fs.statSync('giant.html').size / 1024 | 0) + ' KB');
