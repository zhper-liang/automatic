import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entryFile = resolve(rootDir, 'src/index.ts');
const outFile = resolve(rootDir, 'lib/index.js');

const result = await esbuild.build({
  entryPoints: [entryFile],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: ['node22'],
  packages: 'external',
  banner: {
    js: '// Built by scripts/build-host.mjs from src/index.ts — do not edit manually.',
  },
  logLevel: 'info',
});

const bundled = result.outputFiles?.[0]?.text;
if (!bundled) {
  throw new Error('esbuild produced no output for src/index.ts');
}

mkdirSync(dirname(outFile), { recursive: true });
const tmpFile = `${outFile}.${process.pid}.tmp`;
writeFileSync(tmpFile, bundled, 'utf8');
renameSync(tmpFile, outFile);
console.log(`[build-host] wrote ${outFile} (${Buffer.byteLength(bundled, 'utf8')} bytes)`);
