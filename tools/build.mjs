#!/usr/bin/env node
/* Zero-dependency bundler for the game's ES modules.

   Why a bundler instead of raw <script type="module"> for dist/?
   - Opening dist/evolve-or-die.html directly from Android file storage (file://)
     is blocked by CORS for native ES modules.
   - Bundling into one self-contained IIFE works offline from file://, Capacitor and web.

   Source files use standard named ESM imports/exports, which are also served
   natively by root index.html on GitHub Pages and localhost. */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = 'src/main.js';

const toPosix = p => p.split(sep).join('/');

function resolveSpec(fromId, spec) {
  if (!spec.startsWith('./') && !spec.startsWith('../')) {
    throw new Error(`Non-relative import "${spec}" in ${fromId} (bare imports are not bundled)`);
  }
  return toPosix(relative(root, resolve(root, dirname(fromId), spec)));
}

/* Extract named imports/exports and transform them to CommonJS-like calls inside wrappers. */
function transformModule(id, source) {
  const imports = []; // { depId, bindings: [{ imported, local }] | null (namespace), nsName }
  const exportsMap = new Map(); // local name -> exported name

  // Validate only named `import { ... }` and namespace `import * as NS` syntax is used.
  const withoutSupported = source
    .replace(/^\s*import\s*\{[\s\S]*?\}\s*from\s*['"][^'"]+['"]\s*;?/gm, '')
    .replace(/^\s*import\s+\*\s+as\s+[A-Za-z_$][\w$]*\s+from\s*['"][^'"]+['"]\s*;?/gm, '');
  if (/^\s*import\s+/m.test(withoutSupported)) {
    throw new Error(`${id}: only named imports and namespace imports are supported by build.mjs`);
  }

  const deps = new Set();
  const importRe = /import\s*(?:\*\s+as\s+([A-Za-z_$][\w$]*)|\{([\s\S]*?)\})\s*from\s*['"]([^'"]+)['"]\s*;?/g;
  source = source.replace(importRe, (_, nsName, list, spec) => {
    const depId = resolveSpec(id, spec);
    deps.add(depId);
    if (nsName) {
      imports.push({ depId, namespace: nsName });
    } else {
      const bindings = list.split(',').map(s => s.trim()).filter(Boolean).map(part => {
        const m = part.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
        if (!m) throw new Error(`${id}: unsupported import binding "${part}"`);
        return { imported: m[1], local: m[2] || m[1] };
      });
      imports.push({ depId, bindings });
    }
    return ''; // imports hoisted to top of wrapper
  });

  // export function foo / export class Foo
  source = source.replace(/^export\s+(async\s+)?function\s+([A-Za-z_$][\w$]*)/gm, (_, asyncKw, name) => {
    exportsMap.set(name, name);
    return `${asyncKw || ''}function ${name}`;
  });
  source = source.replace(/^export\s+class\s+([A-Za-z_$][\w$]*)/gm, (_, name) => {
    exportsMap.set(name, name);
    return `class ${name}`;
  });
  source = source.replace(/^export\s+(const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (_, kw, name) => {
    exportsMap.set(name, name);
    return `${kw} ${name}`;
  });

  // export { a, b as c };
  source = source.replace(/^export\s*\{([\s\S]*?)\}\s*;?/gm, (_, list) => {
    for (const part of list.split(',').map(s => s.trim()).filter(Boolean)) {
      const m = part.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
      if (!m) throw new Error(`${id}: unsupported export specifier "${part}"`);
      exportsMap.set(m[1], m[2] || m[1]);
    }
    return '';
  });

  if (/^\s*export\s/m.test(source)) {
    throw new Error(`${id}: unsupported export syntax (default exports are not supported by build.mjs)`);
  }

  const importLines = imports.map(imp => {
    if (imp.namespace) return `  const ${imp.namespace} = __require(${JSON.stringify(imp.depId)});`;
    const props = imp.bindings.map(b => (b.imported === b.local ? b.imported : `${b.imported}: ${b.local}`));
    return `  const { ${props.join(', ')} } = __require(${JSON.stringify(imp.depId)});`;
  }).join('\n');

  const assignProps = [...exportsMap.entries()].map(([local, exported]) =>
    exported === local ? local : `${exported}: ${local}`
  );

  const code = `  'use strict';\n${importLines}\n${source}\n  Object.assign(__exports, { ${assignProps.join(', ')} });`;
  return { id, code, deps: [...deps], exports: new Set(exportsMap.values()), bindingsPerDep: imports };
}

async function loadGraph() {
  const modules = new Map();
  const visiting = new Set();
  const order = [];

  async function visit(id) {
    if (modules.has(id)) return;
    if (visiting.has(id)) throw new Error(`Circular dependency detected involving ${id}`);
    visiting.add(id);
    const abs = resolve(root, id);
    const src = await readFile(abs, 'utf8');
    const mod = transformModule(id, src);
    for (const dep of mod.deps) await visit(dep);
    visiting.delete(id);
    modules.set(id, mod);
    order.push(id);
  }

  await visit(ENTRY);

  // Cross-check every named import exists on its target module (fail loudly at build time).
  for (const mod of modules.values()) {
    for (const imp of mod.bindingsPerDep) {
      if (imp.namespace) continue;
      const target = modules.get(imp.depId);
      for (const b of imp.bindings) {
        if (!target.exports.has(b.imported)) {
          throw new Error(`${mod.id}: "${b.imported}" is not exported by ${imp.depId}`);
        }
      }
    }
  }

  return { modules, order };
}

function buildBundle(graph) {
  const entries = graph.order.map(id => {
    const code = graph.modules.get(id).code;
    return `${JSON.stringify(id)}: function(__exports, __require) {\n${code}\n}`;
  });

  const bundle = `(function() {
'use strict';
var __modules = {
${entries.join(',\n')}
};
var __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id].exports;
  var fn = __modules[id];
  if (!fn) throw new Error('Missing bundled module: ' + id);
  var exportsObj = {};
  __cache[id] = { exports: exportsObj };
  fn(exportsObj, __require);
  return exportsObj;
}
__require(${JSON.stringify(ENTRY)});
})();
`;

  // Syntax-check bundle before writing any file.
  new vm.Script(bundle, { filename: 'evolve-or-die.bundle.js' });
  return bundle;
}

export async function build() {
  const graph = await loadGraph();
  const bundle = buildBundle(graph);
  const css = await readFile(resolve(root, 'src/style.css'), 'utf8');
  const distDir = resolve(root, 'dist');
  const webDir = resolve(distDir, 'web');
  // Clean output dirs so stale files from older architectures never ship in Pages or Capacitor APKs.
  await rm(webDir, { recursive: true, force: true });
  await mkdir(webDir, { recursive: true });

  const meta = `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <meta name="theme-color" content="#0F7E80">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="description" content="Evolve or Die: Warrior Battle — HTML5 Canvas stickman army evolution game">
  <title>Evolve or Die: Warrior Battle</title>`;

  const markup = `<body>
  <div id="stage">
    <canvas id="game" width="360" height="640" aria-label="Evolve or Die game canvas"></canvas>
  </div>
  <noscript><p style="color:#fff;font-family:sans-serif;padding:16px;text-align:center">This game needs JavaScript enabled.</p></noscript>`;

  const singleHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  ${meta}
  <style>
${css}
  </style>
</head>
${markup}
  <script>
${bundle}
  </script>
</body>
</html>
`;

  const webHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  ${meta}
  <link rel="stylesheet" href="style.css">
</head>
${markup}
  <script src="game.js"></script>
</body>
</html>
`;

  await writeFile(resolve(distDir, 'evolve-or-die.html'), singleHtml, 'utf8');
  await writeFile(resolve(webDir, 'index.html'), webHtml, 'utf8');
  await writeFile(resolve(webDir, 'game.js'), bundle, 'utf8');
  await writeFile(resolve(webDir, 'style.css'), css, 'utf8');

  console.log(`Built ${graph.modules.size} ES modules -> dist/evolve-or-die.html (${(bundle.length / 1024).toFixed(1)} KiB JS) and dist/web/{index.html,game.js,style.css}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  build().catch(err => {
    console.error('Build failed:', err && err.message || err);
    process.exitCode = 1;
  });
}
