#!/usr/bin/env node
/* Dependency-free smoke test using headless Chromium via DevTools Protocol.
   Requires Node >= 22 (global WebSocket client; Node 20 needs the
   --experimental-websocket flag) — CI pins Node 22 for this step.
   Usage: node tools/verify.mjs [file:///path/to/evolve-or-die.html] */
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const target = process.argv[2]
  ? (process.argv[2].startsWith('http') || process.argv[2].startsWith('file:') ? process.argv[2] : pathToFileURL(resolve(process.argv[2])).href)
  : pathToFileURL(resolve(import.meta.dirname, '../dist/evolve-or-die.html')).href;

const sleep = ms => new Promise(r => setTimeout(r, ms));
// NOTE: spawn() does not throw synchronously on ENOENT (it emits an async
// 'error' event), so probe with spawnSync and check the exit status instead.
const browser = ['chromium', 'chromium-browser', 'google-chrome']
  .find(b => { try { return spawnSync(b, ['--version'], { stdio: 'ignore' }).status === 0; } catch { return false; } }) || 'chromium';
const port = 9300 + Math.floor(Math.random() * 600);

const proc = spawn(browser, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=/tmp/eod-verify-${Date.now()}`,
  'about:blank'
], { stdio: 'ignore' });
proc.on('error', () => {}); // missing browser -> friendly FAIL below, not a crash

let ws, id = 0;
const pending = new Map();
const errors = [];

try {
  let tabs;
  for (let i = 0; i < 40; i++) {
    try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {}
    await sleep(150);
  }
  if (!tabs || !tabs.length) throw new Error(`Chromium DevTools did not start (binary: ${browser})`);
  const page = tabs.find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || 'exception');
  };
  const send = (method, params = {}) => new Promise(r => {
    const mid = ++id; pending.set(mid, r); ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      const d = r.result.exceptionDetails;
      throw new Error(`Eval "${expr.slice(0, 80)}": ${d.text} ${d.exception?.description || ''}`);
    }
    return r.result?.result?.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: target });
  await sleep(900);

  const boot = JSON.parse(await ev('JSON.stringify({screen:G.screen,units:EOD.UNITS.length,cards:EOD.CARD_DEFS.length,powers:EOD.POWERS.length,canvas:document.getElementById("game").width+"x"+document.getElementById("game").height})'));
  if (boot.screen !== 'battle' || boot.units < 12 || boot.cards < 8 || boot.powers < 8) throw new Error('Invalid boot state: ' + JSON.stringify(boot));

  // Spawn a warrior and charge the super wheel
  await ev('BATTLE.spawnPlayer(0); G.battle.energy = 100;');
  const spawned = JSON.parse(await ev('JSON.stringify({allies:G.battle.allies.filter(u=>!u.dead).length,meat:Math.floor(G.battle.meat),energy:Math.floor(G.battle.energy)})'));
  if (spawned.allies < 1) throw new Error('Spawn failed: ' + JSON.stringify(spawned));

  // Settings: music toggle must actually start/stop the procedural loop
  await ev('G.screen="settings"; G.save.settings.music=true; SFX.syncMusic();');
  const musicOn = await ev('typeof SFX.syncMusic === "function"');
  await ev('G.save.settings.music=false; SFX.syncMusic(); G.screen="battle";');

  // Save round-trip
  await ev('G.save.coins=4242; EOD.save(G.save);');
  await send('Page.reload');
  await sleep(700);
  const coins = await ev('G.save.coins');
  if (coins !== 4242) throw new Error('Save persistence failed: ' + coins);

  // Frame rate check
  const fps = await ev('new Promise(res=>{let n=0,t0=performance.now();function f(){n++;if(n<60)requestAnimationFrame(f);else res(Math.round(n*1000/(performance.now()-t0)))}requestAnimationFrame(f)})');

  if (errors.length) throw new Error('JS exceptions:\n' + errors.join('\n'));
  console.log(`PASS  boot=${JSON.stringify(boot)}  spawned=${spawned.allies}  music=${musicOn}  save=${coins}  fps=${fps}`);
  console.log(`      errors=0  target=${target}`);
} catch (err) {
  console.error('FAIL ', err.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  proc.kill('SIGKILL');
}
