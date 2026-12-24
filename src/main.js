/* Browser entry point: mounts the App and exposes a single documented namespace `window.EOD`
   for debugging and automated tests (no scattered globals). */
import { App } from './app.js';
import * as DATA from './core/data.js';
import * as SAVE from './core/save.js';
import { BattleSim } from './battle/sim.js';
import { solveIK, damp, clamp, lerp } from './core/math.js';

const VERSION = '2.2.0';

function boot() {
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  if (!canvas) throw new Error('#game canvas missing from document');

  const app = new App(canvas, stage || document.body);
  app.start();

  const api = {
    VERSION,
    app,
    data: DATA,
    saveApi: SAVE,
    BattleSim,
    math: { solveIK, damp, clamp, lerp },
    createApp: (c, s, opts) => new App(c || canvas, s || stage || document.body, opts)
  };

  window.EOD = api;
  return api;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
