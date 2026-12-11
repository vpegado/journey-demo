// Bundles the Rad 98 elements, with Lit, into design-system/dist/rad.js for the browser.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const here = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

await build({
  entryPoints: [here('../design-system/src/index.ts')],
  outfile: here('../design-system/dist/rad.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: true,
  legalComments: 'linked',
  logLevel: 'info',
});
