#!/usr/bin/env node
/* Builds two distributables from src/:
   1. dist/evolve-or-die.html  — single self-contained offline HTML5 file (ideal for Android)
   2. dist/web/                — multi-file site for static hosting (GitHub Pages, etc.) */
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');
const web = join(dist, 'web');

const ORDER = ['data.js', 'audio.js', 'draw.js', 'battle.js', 'game.js'];

const css = await readFile(join(src, 'style.css'), 'utf8');
const scripts = await Promise.all(ORDER.map(f => readFile(join(src, f), 'utf8')));

const head = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <meta name="theme-color" content="#0F7E80">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="description" content="Evolve or Die: Warrior Battle — HTML5 Canvas stickman army evolution game">
  <title>Evolve or Die: Warrior Battle</title>
`;

const body = `<body>
  <canvas id="game" width="360" height="640" aria-label="Evolve or Die game canvas"></canvas>
`;

// 1. Single-file standalone build
const bundle = head + `  <style>\n${css}\n  </style>\n</head>\n` + body +
  `  <script>\n${scripts.join('\n\n/* ===== next module ===== */\n\n')}\n  </script>\n</body>\n</html>\n`;

await mkdir(web, { recursive: true });
await writeFile(join(dist, 'evolve-or-die.html'), bundle, 'utf8');

// 2. Multi-file web build
await writeFile(join(web, 'index.html'),
  head + `  <link rel="stylesheet" href="style.css">\n</head>\n` + body +
  ORDER.map(f => `  <script src="${f}"></script>`).join('\n') + '\n</body>\n</html>\n', 'utf8');
await copyFile(join(src, 'style.css'), join(web, 'style.css'));
for (const f of ORDER) await copyFile(join(src, f), join(web, f));

console.log(`Built dist/evolve-or-die.html (${(bundle.length / 1024).toFixed(1)} KiB) and dist/web/ (${ORDER.length} modules)`);
