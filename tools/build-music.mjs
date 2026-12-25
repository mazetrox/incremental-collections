import { build } from 'esbuild'; import fs from 'node:fs';
await build({ entryPoints: ['src/music-corner.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: 'music.js' }); console.log('music.js', (fs.statSync('music.js').size / 1024).toFixed(1) + ' KB');
