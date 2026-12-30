// Gói three.js + mô hình .glb vào một script thường để index.html mở được bằng file://
import { build } from 'esbuild';
import { statSync } from 'node:fs';
await build({ entryPoints: ['src/field3d.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', loader: { '.glb': 'binary' }, outfile: 'js/field3d.js', charset: 'utf8', legalComments: 'eof' });
console.log('js/field3d.js', (statSync('js/field3d.js').size / 1e6).toFixed(1) + ' MB');
