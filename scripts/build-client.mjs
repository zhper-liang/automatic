import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const packageName = typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim() : 'dsh-autopilot';
const entryFile = resolve(rootDir, 'src/client/index.tsx');
const outFile = resolve(rootDir, 'lib/client.js');

const result = await esbuild.build({
  entryPoints: [entryFile],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  define: {
    'process.env.NODE_ENV': '"production"',
    __DSH_PLUGIN_ID__: JSON.stringify(packageName),
  },
  logLevel: 'info',
});

const bundled = result.outputFiles?.[0]?.text;
if (!bundled) {
  throw new Error('esbuild produced no output for src/client/index.tsx');
}

const wrapped = `// Built by scripts/build-client.mjs from src/client/index.tsx — do not edit manually.
window.__ModuleLoader__.load({
  id: ${JSON.stringify(packageName)},
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
${bundled}
    return module.exports;
  },
});
`;

mkdirSync(dirname(outFile), { recursive: true });
const tmpFile = `${outFile}.${process.pid}.tmp`;
writeFileSync(tmpFile, wrapped, 'utf8');
renameSync(tmpFile, outFile);
console.log(`[build-client] wrote ${outFile} (${Buffer.byteLength(wrapped, 'utf8')} bytes)`);
