/* Browser entry point: mounts the App and exposes a single documented namespace `window.EOD`
   for debugging and automated tests (no scattered globals). */
import { App } from './app.js';
import * as DATA from './core/data.js';
import * as SAVE from './core/save.js';
import { BattleSim } from './battle/sim.js';
import { solveIK, damp, clamp, lerp } from './core/math.js';
import { setTheme, getThemeMode, PALETTES, T, contrastRatio } from './core/theme.js';

const VERSION = '2.3.0';

function preloadFonts() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return Promise.resolve();
  const specs = [
    '400 28px "Bangers"',
    '500 13px "Space Grotesk"',
    '600 13px "Space Grotesk"',
    '700 13px "Space Grotesk"'
  ];
  const timeout = new Promise(res => setTimeout(res, 1200));
  return Promise.race([
    Promise.all(specs.map(s => document.fonts.load(s).catch(() => null))).then(() => document.fonts.ready),
    timeout
  ]);
}

function boot() {
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  if (!canvas) throw new Error('#game canvas missing from document');

  const app = new App(canvas, stage || document.body);
  setTheme(app.save.settings.theme);

  const api = {
    VERSION,
    app,
    data: DATA,
    saveApi: SAVE,
    BattleSim,
    math: { solveIK, damp, clamp, lerp },
    theme: { setTheme: m => { app.save.settings.theme = m === 'dark' ? 'dark' : 'light'; setTheme(app.save.settings.theme); return getThemeMode(); }, getMode: getThemeMode, PALETTES, T, contrastRatio },
    createApp: (c, s, opts) => new App(c || canvas, s || stage || document.body, opts)
  };
  window.EOD = api;

  return preloadFonts().then(() => {
    app.start();
    return api;
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { boot().catch(err => { throw err; }); }, { once: true });
} else {
  boot().catch(err => { throw err; });
}
