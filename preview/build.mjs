import { build } from 'esbuild';

await build({
  entryPoints: ['../vendor/universal-embed-player/src/index.js'],
  outfile: './player.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  packages: 'external',
  minify: true,
  sourcemap: false,
  legalComments: 'none',
});

console.log('Built same-origin preview/player.js');
