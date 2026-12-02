// npm install && npm run build   →   ../store3d.js
// One file: three.js (only the parts scene.js uses) + the scene. fx.js loads it on capable devices only.
import { build } from 'esbuild';
const r = await build({
  stdin: { contents: "import { mount } from './scene.js'; window.KJStore3D = { mount };", resolveDir: new URL('.', import.meta.url).pathname, loader: 'js' },
  bundle: true, minify: true, format: 'iife', target: ['es2019'], legalComments: 'eof',
  outfile: new URL('../store3d.js', import.meta.url).pathname,
  nodePaths: process.env.KJ_NODE_PATH ? [process.env.KJ_NODE_PATH] : [],
  metafile: true,
});
const out = Object.values(r.metafile.outputs)[0];
console.log('store3d.js', (out.bytes / 1024).toFixed(0) + ' KB');
