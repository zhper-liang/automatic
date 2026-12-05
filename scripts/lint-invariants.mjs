#!/usr/bin/env node
/**
 * Zero-dependency architectural & documentation invariant linter for dsh-autopilot.
 * Replaces prose engineering rules with executable CI checks.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function fail(rule, detail) {
  errors.push(`[${rule}] ${detail}`);
}

function walk(dir, filter) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, filter));
    } else if (!filter || filter(full)) {
      out.push(full);
    }
  }
  return out;
}

function stripBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function stripJsComments(text) {
  return stripBlockComments(text).replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function extractImportSpecifiers(code) {
  const clean = stripJsComments(code);
  const specs = [];
  const staticRe = /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const re of [staticRe, dynamicRe]) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      specs.push(m[1]);
    }
  }
  return specs;
}

// 1. package.json packaging & zero-runtime-dependency invariants
const pkgPath = join(rootDir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));

if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
  fail('zero-runtime-deps', `package.json must have 0 runtime dependencies, found: ${Object.keys(pkg.dependencies).join(', ')}`);
}
if (pkg.main !== './lib/index.js' || pkg.exports?.['.'] !== './lib/index.js') {
  fail('prebuilt-entry', 'package.json main and exports["."] must point to ./lib/index.js (Node 24 node_modules safety)');
}
if (pkg.exports?.['./client'] !== './lib/client.js') {
  fail('prebuilt-entry', 'package.json exports["./client"] must point to ./lib/client.js');
}
for (const [binName, binPath] of Object.entries(pkg.bin ?? {})) {
  if (typeof binPath === 'string' && binPath.startsWith('./')) {
    fail('pkg-bin-format', `package.json bin["${binName}"] must not have a leading "./" (got "${binPath}")`);
  }
}

// 2. Host & client import boundaries + naming conventions
const hostFiles = readdirSync(join(rootDir, 'src'), { withFileTypes: true })
  .filter((d) => d.isFile() && d.name.endsWith('.ts'))
  .map((d) => join(rootDir, 'src', d.name));

for (const file of hostFiles) {
  const rel = relative(rootDir, file);
  const base = file.split('/').pop();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.ts$/.test(base)) {
    fail('file-naming', `Host module ${rel} must use kebab-case.ts`);
  }
  const code = readFileSync(file, 'utf8');
  for (const spec of extractImportSpecifiers(code)) {
    if (!spec.startsWith('node:') && !spec.startsWith('./') && !spec.startsWith('../')) {
      fail('host-boundary', `${rel} imports non-builtin runtime package "${spec}" (host must stay zero-dependency)`);
    }
  }
}

const clientFiles = walk(join(rootDir, 'src/client'), (p) => p.endsWith('.ts') || p.endsWith('.tsx'));
const ALLOWED_CLIENT_EXTERNALS = new Set(['react', 'react-dom', 'react/jsx-runtime']);

for (const file of clientFiles) {
  const rel = relative(rootDir, file);
  const base = file.split('/').pop();
  if (rel.startsWith('src/client/components/') && base.endsWith('.tsx') && !/^[A-Z][A-Za-z0-9]*\.tsx$/.test(base)) {
    fail('file-naming', `React component ${rel} must use PascalCase.tsx`);
  }
  const raw = readFileSync(file, 'utf8');
  const code = stripJsComments(raw);
  for (const spec of extractImportSpecifiers(raw)) {
    if (spec.startsWith('node:')) {
      fail('client-boundary', `${rel} must not import Node built-in "${spec}"`);
    } else if (!spec.startsWith('./') && !spec.startsWith('../') && !ALLOWED_CLIENT_EXTERNALS.has(spec)) {
      fail('client-boundary', `${rel} imports disallowed client dependency "${spec}"`);
    }
  }
  if (file.endsWith('.tsx')) {
    if (/<select\b/.test(code)) {
      fail('dsh-native-ui', `${rel} uses native <select>; use DshSelect from DshPrimitives.tsx`);
    }
    if (/<fieldset\b/.test(code)) {
      fail('dsh-native-ui', `${rel} uses native <fieldset>; use DshFormCard/DshFormRow`);
    }
    if (/type\s*=\s*['"]checkbox['"]/.test(code)) {
      fail('dsh-native-ui', `${rel} uses raw <input type="checkbox">; use DshSwitch from DshPrimitives.tsx`);
    }
  }
}

// 3. No backdrop-filter in client styles (60fps compositing)
const stylesPath = join(rootDir, 'src/client/styles.ts');
if (existsSync(stylesPath)) {
  const cssNoComments = stripBlockComments(readFileSync(stylesPath, 'utf8'));
  if (/\bbackdrop-filter\s*:/.test(cssNoComments)) {
    fail('client-perf', 'src/client/styles.ts must not use CSS backdrop-filter');
  }
}

// 4. Cordis 4 lifecycle guard: never register bare ctx.on('dispose') without ctx.effect primary path
for (const file of walk(join(rootDir, 'src'), (p) => p.endsWith('.ts') || p.endsWith('.tsx'))) {
  const rel = relative(rootDir, file);
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (/ctx\.on\(\s*['"]dispose['"]/.test(lines[i])) {
      const windowText = lines.slice(Math.max(0, i - 5), i + 1).join('\n');
      if (!/typeof\s+ctx\.effect\s*===\s*['"]function['"]/.test(windowText)) {
        fail('cordis-effect', `${rel}:${i + 1} uses ctx.on('dispose') without a typeof ctx.effect === 'function' primary guard`);
      }
    }
  }
}

// 5. Built client bundle ID matches package.json name
const clientBundlePath = join(rootDir, 'lib/client.js');
if (existsSync(clientBundlePath)) {
  const head = readFileSync(clientBundlePath, 'utf8').slice(0, 400);
  const expectedId = `id: ${JSON.stringify(pkg.name)}`;
  if (!head.includes(expectedId)) {
    fail('client-bundle-id', `lib/client.js module loader id does not match package.json name (${expectedId})`);
  }
}

// 6. Markdown relative link & line-anchor integrity across repo docs & skills
// Legacy docs/CONVENTIONS.md is kept intact pending user approval to replace with AGENTS.md.
const LEGACY_FROZEN_DOCS = new Set(['docs/CONVENTIONS.md']);
const mdFiles = walk(rootDir, (p) => p.endsWith('.md'));
const mdLinkRe = /\[([^\]]*)\]\(([^)\s]+)\)/g;
const imgSrcRe = /<img\b[^>]*\bsrc=['"]([^'"]+)['"]/g;

for (const file of mdFiles) {
  const rel = relative(rootDir, file);
  if (LEGACY_FROZEN_DOCS.has(rel)) continue;
  const content = readFileSync(file, 'utf8');
  const baseDir = dirname(file);
  const lines = content.split(/\r?\n/);
  let inFence = false;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    for (const re of [mdLinkRe, imgSrcRe]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line)) !== null) {
        const href = (re === mdLinkRe ? m[2] : m[1]).trim();
        if (!href || /^(?:https?:|mailto:|#)/.test(href)) continue;
        const [rawPath, frag] = href.split('#');
        if (!rawPath) continue;
        const targetAbs = normalize(resolve(baseDir, rawPath));
        if (!existsSync(targetAbs)) {
          fail('doc-link', `${rel}:${idx + 1} broken relative link "${href}"`);
          continue;
        }
        if (frag && /^L\d+/.test(frag) && statSync(targetAbs).isFile()) {
          const lineCount = readFileSync(targetAbs, 'utf8').split(/\r?\n/).length;
          const nums = [...frag.matchAll(/L(\d+)/g)].map((x) => Number(x[1]));
          if (nums.some((n) => n < 1 || n > lineCount)) {
            fail('doc-link-line', `${rel}:${idx + 1} line anchor "${href}" out of range (target has ${lineCount} lines)`);
          }
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`[lint-invariants] FAILED with ${errors.length} violation(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[lint-invariants] OK (${hostFiles.length} host modules, ${clientFiles.length} client files, ${mdFiles.length} markdown files checked)`);
