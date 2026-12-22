// cd site/trade/logo3d && npm install      (three.js and esbuild live there, shared with the emblem)
// node site/home/film/build.mjs           →  site/home/film.js, the homepage's two 3D pieces
import { createRequire } from 'node:module';
const here = new URL('.', import.meta.url).pathname;
const { build } = createRequire(new URL('../../trade/logo3d/package.json', import.meta.url))('esbuild');
const r = await build({
  stdin: { contents: "import { locker, jhumka } from './scene.js'; window.KJFilm = { locker, jhumka };", resolveDir: here, loader: 'js' },
  bundle: true, minify: true, format: 'iife', target: ['es2019'], legalComments: 'eof',
  outfile: here + '../film.js', nodePaths: [here + '../../trade/logo3d/node_modules'], metafile: true,
});
console.log('film.js', (Object.values(r.metafile.outputs)[0].bytes / 1024).toFixed(0) + ' KB');
