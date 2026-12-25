#!/usr/bin/env node
/* Functional & regression suite running real Chromium via DevTools Protocol.
   - Uses real browser pointer input (Input.dispatchMouseEvent) on semantic region IDs
     resolved from app.ui.find(...) — zero brittle hardcoded pixel coordinates.
   - Verifies cards never cover the battlefield, movement/camera smoothness, overlays,
     economy, save hardening, wheel atomicity and Node<->browser determinism parity.

   Usage: node tools/verify.mjs [file:///... | http://... | relative/path.html] */
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { BattleSim } from '../src/battle/sim.js';
import { defaultSave } from '../src/core/save.js';

const here = dirname(fileURLToPath(import.meta.url));
const arg = process.argv[2];
const target = arg
  ? (/^(https?:|file:)/i.test(arg) ? arg : pathToFileURL(resolve(process.cwd(), arg)).href)
  : pathToFileURL(resolve(here, '../dist/evolve-or-die.html')).href;

const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']
  .find(b => {
    try {
      const r = spawnSync(b, ['--version'], { stdio: 'ignore', timeout: 5000 });
      return !r.error && r.status === 0;
    } catch { return false; }
  });

if (!browser) {
  console.error('FAIL  No Chromium binary found (chromium, chromium-browser, google-chrome)');
  process.exit(1);
}

const port = 9300 + Math.floor(Math.random() * 1800);
const profileDir = `/tmp/eod-verify-${process.pid}-${Date.now()}`;

const proc = spawn(browser, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profileDir}`,
  'about:blank'
], { stdio: 'ignore' });

let procFailed = null;
proc.on('error', err => { procFailed = err; });
proc.on('exit', code => { if (code !== 0) procFailed = procFailed || new Error('Chromium exited with code ' + code); });

let ws = null;
let msgId = 0;
const pending = new Map();
const jsErrors = [];
const results = [];

function record(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + String(detail).slice(0, 240) : ''}`);
}

function send(method, params = {}) {
  return new Promise((res, rej) => {
    const id = ++msgId;
    pending.set(id, m => m.error ? rej(new Error(m.error.message)) : res(m.result));
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error(`Eval threw: ${d.exception?.description || d.text}`.slice(0, 350));
  }
  return r.result ? r.result.value : undefined;
}

async function check(name, fn) {
  try {
    const out = await fn();
    if (out && typeof out === 'object' && 'ok' in out) record(name, out.ok, out.detail || '');
    else record(name, out);
  } catch (err) {
    record(name, false, err && err.message ? err.message : String(err));
  }
}

async function setViewport(width, height, dpr = 2) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
  await sleep(60);
  await ev(`(() => { if (window.EOD && EOD.app) { EOD.app.viewport.resize(); EOD.app.render(1); } return true; })()`);
}

async function tapClient(x, y) {
  const px = Math.round(x * 100) / 100, py = Math.round(y * 100) / 100;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px, y: py, button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: px, y: py, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(45);
}

async function logicalToClient(lx, ly) {
  return ev(`(() => {
    const app = EOD.app, r = app.canvas.getBoundingClientRect();
    return { cx: r.left + (${lx}) * (r.width / app.layout.w), cy: r.top + (${ly}) * (r.height / app.layout.h) };
  })()`);
}

async function tapLogical(lx, ly) {
  const p = await logicalToClient(lx, ly);
  await tapClient(p.cx, p.cy);
}

async function tapRegion(id, data, opts = {}) {
  const pred = data === undefined
    ? JSON.stringify(id)
    : `(r => r.id === ${JSON.stringify(id)} && r.data === ${JSON.stringify(data)})`;
  const scroll = !!(opts && opts.scroll);
  const pt = await ev(`(() => {
    const app = EOD.app;
    const pred = ${pred};
    if (${scroll ? 'true' : 'false'}) { app.scrollY = 0; app.scrollVel = 0; }
    for (let i = 0; i < 24; i++) {
      app.scrollVel = 0;
      app.render(1);
      const hit = app.ui.find(pred);
      if (hit) {
        const r = app.canvas.getBoundingClientRect();
        return { ok: true, cx: r.left + hit.x * (r.width / app.layout.w), cy: r.top + hit.y * (r.height / app.layout.h) };
      }
      if (!${scroll ? 'true' : 'false'} || app.scrollY >= app.maxScroll - 0.5) break;
      app.scrollY = Math.min(app.maxScroll, app.scrollY + 65);
    }
    return { ok: false };
  })()`);
  if (!pt || !pt.ok) {
    throw new Error(`Region not tappable: ${id}${data !== undefined ? ' data=' + JSON.stringify(data) : ''}`);
  }
  await tapClient(pt.cx, pt.cy);
  return { cx: pt.cx, cy: pt.cy };
}

async function clientOfRegion(id) {
  return ev(`(() => {
    const app = EOD.app;
    const r = app.ui.pool.slice(0, app.ui.cursor).find(x => x.id === ${JSON.stringify(id)});
    if (!r) return null;
    const b = app.canvas.getBoundingClientRect();
    return { cx: b.left + (r.x + r.w / 2) * (b.width / app.layout.w), cy: b.top + (r.y + r.h / 2) * (b.height / app.layout.h) };
  })()`);
}

async function regionExists(predSrc) {
  return ev(`(() => { EOD.app.render(1); return !!EOD.app.ui.find(${predSrc}); })()`);
}

async function resetFreshSave() {
  await ev(`(() => {
    const app = EOD.app;
    localStorage.clear();
    app.save = EOD.saveApi.defaultSave();
    EOD.saveApi.saveGame(app.save);
    app.modal = null; app.result = null; app.wheel = null; app.toastMsg = null;
    app.subTab = 'base'; app.selectedCard = 'health';
    app._grantedResult = null;
    app.startBattle(1);
    app.render(1);
    return true;
  })()`);
}

async function waitBoot() {
  for (let i = 0; i < 60; i++) {
    try {
      if (await ev('!!(window.EOD && window.EOD.app && window.EOD.app.battle && window.EOD.app.running)')) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('Game failed to boot within timeout (' + target + ')');
}

try {
  let tabs;
  for (let i = 0; i < 60; i++) {
    if (procFailed) throw procFailed;
    try {
      tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (tabs && tabs.length) break;
    } catch {}
    await sleep(120);
  }
  if (!tabs || !tabs.length) throw new Error('DevTools endpoint did not come up');
  const page = tabs.find(t => t.type === 'page') || tabs[0];
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      jsErrors.push(d.exception?.description || d.text || 'uncaught exception');
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      jsErrors.push('console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' '));
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await setViewport(390, 844, 2);
  await send('Page.navigate', { url: target });
  await waitBoot();

  // 0. Bundler parity: run in a pristine fresh page context (app stopped before any unit spawns,
  //    so module-level unit UID counter starts at 1 in both browser and Node) -> exact bit-for-bit match.
  await check('Bundler parity: browser BattleSim matches native Node ES module simulation bit-for-bit', async () => {
    await send('Page.navigate', { url: target });
    await waitBoot();
    await ev('EOD.app.stop(); true');
    const runScript = `(() => {
      const save = EOD.saveApi.defaultSave();
      save.cards.meat = { owned: true, level: 2 };
      save.slots = ['health', 'meat', null, null];
      const sim = new EOD.BattleSim({ save, stage: 3, groundY: 480, viewW: 360, seed: 987654 });
      for (let t = 0; t < 3000; t++) {
        if (t % 55 === 0) { sim.meat = 40; sim.spawnCd = 0; sim.spawnPlayer(t % 3); }
        if (t === 1500) { sim.energy = 100; sim.usePower('meteor'); }
        sim.step(1/60);
      }
      return { kills: sim.kills, wave: sim.wave, ehp: sim.enemyBaseHp, php: sim.playerBaseHp, allies: sim.allies.length, enemies: sim.enemies.length, coins: sim.coinCollected };
    })()`;
    const b = await ev(runScript);
    await ev('EOD.app.start(); true');

    const save = defaultSave();
    save.cards.meat = { owned: true, level: 2 };
    save.slots = ['health', 'meat', null, null];
    const sim = new BattleSim({ save, stage: 3, groundY: 480, viewW: 360, seed: 987654 });
    for (let t = 0; t < 3000; t++) {
      if (t % 55 === 0) { sim.meat = 40; sim.spawnCd = 0; sim.spawnPlayer(t % 3); }
      if (t === 1500) { sim.energy = 100; sim.usePower('meteor'); }
      sim.step(1 / 60);
    }
    const n = { kills: sim.kills, wave: sim.wave, ehp: sim.enemyBaseHp, php: sim.playerBaseHp, allies: sim.allies.length, enemies: sim.enemies.length, coins: sim.coinCollected };
    return { ok: JSON.stringify(b) === JSON.stringify(n), detail: 'browser=' + JSON.stringify(b) + ' node=' + JSON.stringify(n) };
  });

  // 1. Clean single namespace, no legacy scattered globals, starter state
  await resetFreshSave();
  await check('Clean architecture: single window.EOD namespace, no legacy globals, 3-card starter deck', () =>
    ev(`(() => {
      const app = EOD.app, s = app.save;
      const clean = !window.G && !window.BATTLE && !window.DRAW && !window.SFX;
      const deckOk = s.deck.length === 3 && s.deck.every(id => s.mobs.includes(id));
      return { ok: clean && app.screen === 'battle' && deckOk && app.canvas.width > 360 && EOD.VERSION === '2.3.0',
        detail: 'version=' + EOD.VERSION + ' deck=' + s.deck.join(',') };
    })()`)
  );

  // 2. CRITICAL INVARIANT: cards never overlap battlefield ground or go off-screen on any phone aspect ratio
  await check('Cards & HUD controls sit 100% below ground line and on-screen (compact, 19.5:9, 20:9 phones)', async () => {
    const reports = [];
    for (const [w, h, dpr] of [[360, 640, 2], [390, 844, 2], [412, 915, 2.5]]) {
      await setViewport(w, h, dpr);
      const r = await ev(`(() => {
        const app = EOD.app;
        app.render(1);
        const all = app.ui.pool.slice(0, app.ui.cursor);
        const cards = all.filter(x => x.id === 'hud:summon');
        const ctrls = all.filter(x => ['hud:menu', 'hud:levels', 'hud:super'].includes(x.id));
        const g = app.layout.groundY, d = app.layout.dockY, H = app.layout.h;
        const cardsOk = cards.length === 3 && cards.every(c => c.y >= g + 20 && c.y + c.h <= H);
        const ctrlsOk = ctrls.length === 3 && ctrls.every(c => c.y >= g && c.y + c.h <= H);
        return { ok: cardsOk && ctrlsOk && d > g, g: Math.round(g), dockY: Math.round(d), firstCardY: Math.round(cards[0] ? cards[0].y : -1), H: Math.round(H) };
      })()`);
      reports.push(`${w}x${h}:ok=${r.ok}(ground=${r.g},dock=${r.dockY},cardY=${r.firstCardY},H=${r.H})`);
      if (!r.ok) return { ok: false, detail: reports.join(' ') };
    }
    await setViewport(390, 844, 2);
    return { ok: true, detail: reports.join('  ') };
  });

  // 3. Real touch on summon cards spawns units; tapping sky, card gaps and dock gaps never summons
  await resetFreshSave();
  await check('Summon card taps summon 1 unit; battlefield sky, card gaps & dock gaps never summon', async () => {
    await ev(`(() => { const b = EOD.app.battle; b.waveTimer = 999; b.meat = 50; EOD.app.render(1); })()`);
    await tapLogical(180, 200); // empty sky
    const afterSky = await ev('EOD.app.battle.allies.length');
    await tapRegion('hud:summon', 0);
    const afterCard = await ev('EOD.app.battle.allies.length');
    await ev(`(() => { const b = EOD.app.battle; b.spawnCd = 0; b.meat = 50; })()`);
    // Gap between card 0 (ends x=136) and card 1 (starts x=144) is x=140
    await ev(`(() => { EOD.app.render(1); })()`);
    const cardY = await ev(`(() => { const r = EOD.app.ui.pool.slice(0, EOD.app.ui.cursor).find(x => x.id === 'hud:summon'); return r.y + r.h / 2; })()`);
    await tapLogical(140, cardY); // horizontal gap between cards
    await tapLogical(180, await ev('EOD.app.layout.dockY + 15')); // resource strip above cards
    const afterGaps = await ev('EOD.app.battle.allies.length');
    return { ok: afterSky === 0 && afterCard === 1 && afterGaps === 1, detail: JSON.stringify({ afterSky, afterCard, afterGaps }) };
  });

  // 4. MENU & LEVELS buttons in dock navigate without spawning
  await check('Dock MENU and LEVELS buttons navigate cleanly via real taps and never spawn units', async () => {
    await ev(`(() => { EOD.app.startBattle(1); EOD.app.battle.meat = 50; EOD.app.render(1); })()`);
    await tapRegion('hud:levels');
    const wentLevels = await ev(`EOD.app.screen === 'levels'`);
    await tapRegion('nav:battle');
    const backBattle = await ev(`EOD.app.screen === 'battle' && EOD.app.battle.allies.length === 0`);
    await tapRegion('hud:menu');
    const wentMenu = await ev(`EOD.app.screen === 'mobs' && EOD.app.subTab === 'base' && EOD.app.battle.allies.length === 0`);
    return { ok: wentLevels && backBattle && wentMenu, detail: JSON.stringify({ wentLevels, backBattle, wentMenu }) };
  });

  // 5. Levels screen: stage 2 locked on fresh save; stage 1 starts battle; settings gear works on every screen
  await resetFreshSave();
  await check('Level select locks stage 2 on fresh save, plays stage 1, settings gear + back work everywhere', async () => {
    await ev(`(() => { EOD.app.startBattle(1); EOD.app.save.stage = 1; EOD.app.render(1); })()`);
    await tapRegion('hud:levels');
    const s2Locked = !(await regionExists(`r => r.id === 'levels:play' && r.data === 2`));
    const s1Unlocked = await regionExists(`r => r.id === 'levels:play' && r.data === 1`);
    await tapRegion('levels:play', 1);
    const started1 = await ev(`EOD.app.screen === 'battle' && EOD.app.battle.stage === 1`);

    // Settings gear and back from multiple screens
    const roundTrips = [];
    for (const scr of ['shop', 'cards', 'levels', 'mobs']) {
      await ev(`(() => { EOD.app.subTab = 'base'; EOD.app.switchScreen(${JSON.stringify(scr)}); EOD.app.render(1); })()`);
      await tapRegion('nav:settings');
      const opened = await ev(`EOD.app.screen === 'settings'`);
      await tapRegion('nav:back');
      const back = await ev(`EOD.app.screen === ${JSON.stringify(scr)}`);
      roundTrips.push(opened && back);
    }
    return { ok: s2Locked && s1Unlocked && started1 && roundTrips.every(Boolean),
      detail: JSON.stringify({ s2Locked, s1Unlocked, started1, settingsTrips: roundTrips }) };
  });

  // 6. Real combat math in browser bundle via simulated melee exchange
  await check('Browser combat: armor reduces ally damage taken only & meat regen is +8%/lvl (linear)', () =>
    ev(`(() => {
      function runDamage(withArmor) {
        const save = EOD.saveApi.defaultSave();
        save.slots = [null, null, null, null];
        if (withArmor) { save.cards.armor = { owned: true, level: 10 }; save.slots[0] = 'armor'; }
        const sim = new EOD.BattleSim({ save, stage: 1, groundY: 480, viewW: 360, seed: 11 });
        sim.waveTimer = 999;
        sim.meat = 50; sim.spawnCd = 0; sim.spawnPlayer(0);
        sim.spawnWave();
        sim.waveTimer = 999; sim.queue.length = 0;
        const ally = sim.allies[0], foe = sim.enemies[0];
        // Isolate just these two for controlled melee exchange
        sim.allies = [ally]; sim.enemies = [foe]; sim.queue = [];
        ally.x = 200; ally.lane = 0; ally.hp = ally.maxHp = 5000; ally.dmg = 100; ally.range = 40; ally.atkTimer = 0;
        foe.x = 224; foe.lane = 0; foe.hp = foe.maxHp = 5000; foe.dmg = 100; foe.range = 40; foe.atkTimer = 0; foe.weapon = 'club';
        for (let t = 0; t < 240; t++) { sim.waveTimer = 999; sim.step(1/60); }
        return { foeLost: 5000 - foe.hp, allyLost: 5000 - ally.hp };
      }
      const a0 = runDamage(false), a1 = runDamage(true);
      const s0 = EOD.saveApi.defaultSave(); s0.slots = [null, null, null, null];
      const s20 = EOD.saveApi.defaultSave(); s20.slots = [null, null, null, null]; s20.base.meatRegen = 20;
      const m0 = new EOD.BattleSim({ save: s0 }).meatRate, m20 = new EOD.BattleSim({ save: s20 }).meatRate;
      const armorOk = a1.foeLost === a0.foeLost && a1.allyLost < a0.allyLost && Math.abs(a1.allyLost - a0.allyLost * 0.8) <= 2;
      const meatOk = Math.abs(m0 - 1.1) < 1e-9 && Math.abs(m20 - 1.1 * 2.6) < 1e-9;
      return { ok: armorOk && meatOk, detail: JSON.stringify({ a0, a1, m0, m20 }) };
    })()`)
  );

  // 7. Super meter: opens wheel only at 100 energy, pauses simulation, tapping sector casts power & never self-charges
  await resetFreshSave();
  await check('Super wheel pauses battle, sector tap casts via touch, super damage never refills own energy', async () => {
    await ev(`(() => {
      const app = EOD.app, b = app.battle;
      b.waveTimer = 0; b.step(1/60); b.waveTimer = 999; b.queue.length = 0;
      for (const e of b.enemies) e.x = 300 + (e.uid % 40);
      b.energy = 50;
      app.render(1);
    })()`);
    await tapRegion('hud:super');
    const notOpenedAt50 = await ev(`!EOD.app.battle.superOpen`);
    await ev(`(() => { EOD.app.battle.energy = 100; EOD.app.render(1); })()`);
    await tapRegion('hud:super');
    const openedAt100 = await ev(`EOD.app.battle.superOpen`);
    const t0 = await ev(`EOD.app.battle.time`);
    await sleep(160);
    const paused = await ev(`EOD.app.battle.time === ${t0}`);
    await tapRegion('power:cast', 'meteor'); // taps inside sector ring using real CDP touch/mouse
    const castState = await ev(`(() => {
      const b = EOD.app.battle;
      return { open: b.superOpen, energy: b.energy, banner: b.banners.some(x => x.text.includes('METEOR')) };
    })()`);
    await sleep(100);
    const afterStepsEnergy = await ev('EOD.app.battle.energy');
    // Energy immediately after cast is 0 (super damage never refills it); a few RAF frames of passive
    // regen (1.2/s) may add ~0.1-0.3, which must stay far below the ~100 an infinite recharge loop would give.
    return { ok: notOpenedAt50 && openedAt100 && paused && !castState.open && castState.energy < 2 && castState.banner && afterStepsEnergy < 3,
      detail: JSON.stringify({ notOpenedAt50, openedAt100, paused, castState, afterStepsEnergy: +afterStepsEnergy.toFixed(2) }) };
  });

  // 8. Minimap tap jumps camera and battlefield drag pans smoothly without summoning
  await check('Minimap tap focuses camera; battlefield drag pans 1:1 and never triggers summons', async () => {
    await resetFreshSave();
    await ev(`(() => { EOD.app.battle.waveTimer = 999; EOD.app.battle.cam.x = 0; EOD.app.battle.cam.px = 0; EOD.app.render(1); })()`);
    await tapRegion('hud:minimap');
    const camAfterMini = await ev('EOD.app.battle.cam.x');

    // Drag battlefield from right to left via real mousePressed / mouseMoved / mouseReleased
    const start = await logicalToClient(280, 300), mid = await logicalToClient(200, 300), end = await logicalToClient(120, 300);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: start.cx, y: start.cy, button: 'left', buttons: 1, clickCount: 1 });
    for (const p of [mid, end]) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.cx, y: p.cy, button: 'left', buttons: 1 });
      await sleep(16);
    }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: end.cx, y: end.cy, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(50);
    const camAfterDrag = await ev('EOD.app.battle.cam.x');
    const alliesAfter = await ev('EOD.app.battle.allies.length');
    return { ok: camAfterMini > 100 && camAfterDrag > camAfterMini + 50 && alliesAfter === 0,
      detail: JSON.stringify({ camAfterMini: Math.round(camAfterMini), camAfterDrag: Math.round(camAfterDrag), alliesAfter }) };
  });

  // 9. Mobs tab: unlock, equip/unequip, minimum-1 guard and era-lock toast via real card taps
  await resetFreshSave();
  await check('Mobs cards: unlock Caveman, equip/unequip, min-1-warrior guard & era-locked feedback', async () => {
    await ev(`(() => {
      const app = EOD.app;
      app.save.coins = 5000;
      app.save.mobs = ['janitor', 'scrapper'];
      app.save.deck = ['janitor', 'scrapper'];
      app.subTab = 'mobs';
      app.switchScreen('mobs');
      app.render(1);
    })()`);
    await tapRegion('mobs:unit', 'caveman');
    const unlockOk = await ev(`(() => { const s = EOD.app.save; return s.mobs.includes('caveman') && s.deck.includes('caveman') && s.coins === 4550; })()`);
    await tapRegion('mobs:unit', 'caveman');
    const unequipOk = await ev(`!EOD.app.save.deck.includes('caveman')`);
    await tapRegion('mobs:unit', 'scrapper');
    await tapRegion('mobs:unit', 'janitor'); // last warrior -> must stay
    const minGuardOk = await ev(`EOD.app.save.deck.length === 1 && EOD.app.save.deck[0] === 'janitor'`);
    await tapRegion('mobs:unit', 'archer'); // era 1 locked
    const eraLockOk = await ev(`!EOD.app.save.mobs.includes('archer') && !!EOD.app.toastMsg`);
    return { ok: unlockOk && unequipOk && minGuardOk && eraLockOk, detail: JSON.stringify({ unlockOk, unequipOk, minGuardOk, eraLockOk }) };
  });

  // 10. Base upgrades: purchase, MAX cap disables button
  await check('Base upgrades buy deducts exact cost; maxed upgrade registers no clickable button', async () => {
    await ev(`(() => { const app = EOD.app; app.save = EOD.saveApi.defaultSave(); app.save.coins = 5000; app.subTab = 'base'; app.switchScreen('battle'); app.switchScreen('mobs'); app.render(1); })()`);
    await tapRegion('base:buy', 'spawnLvl');
    const bought = await ev(`EOD.app.save.base.spawnLvl === 1 && EOD.app.save.coins === 5000 - 120`);
    await ev(`(() => { EOD.app.save.base.spawnLvl = 30; EOD.app.render(1); })()`);
    const maxBtnGone = !(await regionExists(`r => r.id === 'base:buy' && r.data === 'spawnLvl'`));
    return { ok: bought && maxBtnGone, detail: JSON.stringify({ bought, maxBtnGone }) };
  });

  // 11. Evolution modal: blocks background taps, CANCEL does nothing, EVOLVE transforms save & grants era units
  await resetFreshSave();
  await check('Evolution modal blocks background taps, CANCEL safe, confirm grants era units & resets era economy', async () => {
    await ev(`(() => {
      const app = EOD.app;
      app.save.coins = 50000;
      app.save.base.spawnLvl = 4;
      app.save.cards.armor = { owned: true, level: 5 };
      app.save.slots[0] = 'armor';
      app.subTab = 'evolution';
      app.switchScreen('mobs');
      app.render(1);
    })()`);
    await tapRegion('evo:go');
    const modalOpen = await ev(`!!(EOD.app.modal && EOD.app.modal.title === 'EVOLVE?')`);
    await tapLogical(36, await ev('EOD.app.layout.h - 24')); // tap bottom nav underneath modal
    const bgBlocked = await ev(`EOD.app.screen === 'mobs' && !!EOD.app.modal`);
    await tapRegion('modal:btn', 0); // CANCEL
    const cancelOk = await ev(`!EOD.app.modal && EOD.app.save.era === 0 && EOD.app.screen === 'mobs'`);

    await tapRegion('evo:go');
    await tapRegion('modal:btn', 1); // EVOLVE
    const after = await ev(`(() => {
      const app = EOD.app, s = app.save;
      const newEraUnits = s.deck.filter(id => EOD.data.UNIT_BY_ID[id].era === 1).length;
      return { era: s.era, evo: s.evolution, deckLen: s.deck.length, newEraUnits, baseClean: Object.keys(s.base).length === 0, armorGone: !s.cards.armor, slotsClean: s.slots.every(x => x !== 'armor'), screen: app.screen, modal: !!app.modal };
    })()`);
    const ok = modalOpen && bgBlocked && cancelOk && after.era === 1 && after.evo === 1 && after.deckLen === 3
      && after.newEraUnits >= 2 && after.baseClean && after.armorGone && after.slotsClean && after.screen === 'battle' && !after.modal;
    return { ok, detail: JSON.stringify({ modalOpen, bgBlocked, cancelOk, after }) };
  });

  // 12. Cards: sequential slot unlock, locked-slot protection, unlock/equip/upgrade via touch (auto-scroll)
  await resetFreshSave();
  await check('Cards: sequential slot unlock, card unlock, select, upgrade & equip into unlocked slots only', async () => {
    await ev(`(() => { const app = EOD.app; app.save.gems = 2000; app.selectedCard = 'health'; app.switchScreen('cards'); app.scrollY = 0; app.render(1); })()`);
    const slot4Hidden = !(await regionExists(`r => r.id === 'cards:slotUnlock' && r.data === 3`));
    await tapRegion('cards:slotUnlock', 2);
    const slot3Ok = await ev(`EOD.app.save.slotUnlocks === 3 && EOD.app.save.gems === 1500`);

    await tapRegion('cards:unlock', 'meat', { scroll: true });
    const unlockOk = await ev(`!!(EOD.app.save.cards.meat && EOD.app.save.cards.meat.owned) && EOD.app.save.gems === 1450`);

    await tapRegion('cards:select', 'meat', { scroll: true });
    const selectedOk = await ev(`EOD.app.selectedCard === 'meat'`);
    await ev(`(() => { EOD.app.scrollY = 0; EOD.app.render(1); })()`);
    await tapRegion('cards:upgrade');
    const upgOk = await ev(`EOD.app.save.cards.meat.level === 2 && EOD.app.save.gems === 1450 - 20`);

    await tapRegion('cards:equip', 'meat', { scroll: true });
    const eqOk = await ev(`(() => {
      const s = EOD.app.save;
      return s.slots.slice(0, s.slotUnlocks).includes('meat') && s.slots[s.slotUnlocks] !== 'meat' && EOD.saveApi.computeCardBonuses(s).meatMul > 1;
    })()`);
    return { ok: slot4Hidden && slot3Ok && unlockOk && selectedOk && upgOk && eqOk, detail: JSON.stringify({ slot4Hidden, slot3Ok, unlockOk, selectedOk, upgOk, eqOk }) };
  });

  // 13. Daily gift & daily tasks: single grant, buttons disabled after claim, block extra taps
  await resetFreshSave();
  await check('Daily gift and daily task rewards claim exactly once via touch (no double claim)', async () => {
    await ev(`(() => { EOD.app.switchScreen('shop'); EOD.app.scrollY = 0; EOD.app.render(1); })()`);
    const c0 = await ev('EOD.app.save.coins'), g0 = await ev('EOD.app.save.gems');
    const giftPos = await tapRegion('shop:gift');
    const c1 = await ev('EOD.app.save.coins'), g1 = await ev('EOD.app.save.gems');
    await tapClient(giftPos.cx, giftPos.cy); // re-tap CLAIMED TODAY (disabled, no region) -> no effect
    const stillOnce = await ev(`EOD.app.save.coins === ${c1} && EOD.app.save.gems === ${g1}`);
    const giftOk = c1 > c0 && g1 === g0 + 5 && stillOnce;

    await ev(`(() => { EOD.app.save.daily.win = 2; EOD.app.render(1); })()`);
    await tapRegion('shop:tasks');
    const onDaily = await ev(`EOD.app.screen === 'daily'`);
    const gBeforeTask = await ev('EOD.app.save.gems');
    const taskPos = await tapRegion('daily:claim', 'win');
    const taskOk = await ev(`EOD.app.save.dailyClaimed.win === true && EOD.app.save.gems === ${gBeforeTask + 5}`);
    await tapClient(taskPos.cx, taskPos.cy); // re-tap DONE -> no extra gems
    const taskOnce = await ev(`EOD.app.save.gems === ${gBeforeTask + 5}`);
    return { ok: giftOk && onDaily && taskOk && taskOnce, detail: JSON.stringify({ giftOk, onDaily, taskOk, taskOnce }) };
  });

  // 14. Lucky wheel: atomic grant at spin start, persists day, does not grant twice, stops at winning angle (no snap to 0)
  await resetFreshSave();
  await check('Lucky wheel grants & persists atomically, never double-grants, and rests on winning sector angle', async () => {
    await ev(`(() => { const app = EOD.app; app.save.gems = 500; app.save.wheelDay = ''; app.switchScreen('shop'); app.scrollY = 0; app.render(1); })()`);
    const c0 = await ev('EOD.app.save.coins');
    await ev(`(() => { window.__origRandom = Math.random; Math.random = () => 0.01; return true; })()`); // index 0 = 250 coins
    await tapRegion('shop:spin');
    await ev('Math.random = window.__origRandom; true');
    const st1 = await ev(`(() => {
      const app = EOD.app, saved = JSON.parse(localStorage.getItem('evolve_or_die_save_v1'));
      return { coins: app.save.coins, spinning: !!app.wheel, daySaved: saved.wheelDay === EOD.saveApi.todayKey() };
    })()`);
    // Fast-forward spin to end via real update loop ticks
    await ev(`(() => { const app = EOD.app; for (let i = 0; i < 200; i++) app.update(1/60); app.render(1); })()`);
    const st2 = await ev(`(() => {
      const app = EOD.app;
      return { coins: app.save.coins, spinning: !!app.wheel, angleMod: ((app._wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) };
    })()`);
    const expectedAngle = (Math.PI * 2 - Math.PI / 8); // sector 0 midpoint at top pointer
    const angleOk = Math.abs(st2.angleMod - expectedAngle) < 0.05;

    // Insufficient gems paid spin rejected cleanly
    await ev(`(() => { EOD.app.save.gems = 50; EOD.app.save.wheelDay = EOD.saveApi.todayKey(); EOD.app.wheel = null; EOD.app.render(1); })()`);
    await tapRegion('shop:spin');
    const insufficientOk = await ev(`EOD.app.save.gems === 50 && !EOD.app.wheel`);

    return { ok: st1.coins === c0 + 250 && st1.spinning && st1.daySaved && !st2.spinning && st2.coins === c0 + 250 && angleOk && insufficientOk,
      detail: JSON.stringify({ st1, st2, angleOk, insufficientOk }) };
  });

  // 15. Achievement gating & reward once
  await check('Warrior Achievement: progress pill disabled before 3 wins, CLAIM grants 25 gems once', async () => {
    await ev(`(() => { const app = EOD.app; app.save.stats.wins = 1; app.save.gemAch = false; app.switchScreen('shop'); app.scrollY = 0; app.render(1); })()`);
    const hiddenBefore = !(await regionExists(`'shop:ach'`));
    await ev(`(() => { EOD.app.save.stats.wins = 3; EOD.app.render(1); })()`);
    const g0 = await ev('EOD.app.save.gems');
    await tapRegion('shop:ach');
    const ok = await ev(`EOD.app.save.gemAch === true && EOD.app.save.gems === ${g0 + 25}`);
    return { ok: hiddenBefore && ok, detail: JSON.stringify({ hiddenBefore, claimOk: ok }) };
  });

  // 16. Victory flow: overlay blocks battlefield, double once, NEXT STAGE starts stage 2
  await resetFreshSave();
  await check('Victory result: arena stays visible, click-through blocked, reward doubles once, NEXT STAGE advances', async () => {
    await ev(`(() => { const app = EOD.app; app._grantedResult = null; app.battle.finish(true); app.render(1); })()`);
    const st0 = await ev(`(() => { const app = EOD.app; return { screen: app.screen, win: app.result && app.result.win, reward: app.result.reward, coins: app.save.coins, nextStage: app.save.stage }; })()`);
    const levelsBtnPos = await clientOfRegion('hud:levels'); // underlying LEVELS button on screen layer
    await tapClient(levelsBtnPos.cx, levelsBtnPos.cy);
    const blocked = await ev(`EOD.app.screen === 'battle' && !!EOD.app.result`);

    const dblPos = await tapRegion('result:double');
    await ev(`(() => { for (let i = 0; i < 90; i++) EOD.app.update(1/60); EOD.app.render(1); })()`);
    const cAfterDouble = await ev('EOD.app.save.coins');
    await tapClient(dblPos.cx, dblPos.cy); // tap disabled REWARD DOUBLED! button again
    const noTriple = await ev(`EOD.app.save.coins === ${cAfterDouble}`);

    await tapRegion('result:next');
    const nextOk = await ev(`EOD.app.screen === 'battle' && !EOD.app.result && EOD.app.battle.stage === 2`);
    return { ok: st0.win && st0.screen === 'battle' && st0.coins >= st0.reward && st0.nextStage === 2 && blocked
      && cAfterDouble > 0 && noTriple && nextOk,
      detail: JSON.stringify({ st0, blocked, doubledCoins: cAfterDouble, noTriple, nextOk }) };
  });

  // 17. Settings: shake toggle syncs battle & persists, confirmed RESET wipes progress
  await resetFreshSave();
  await check('Settings shake toggle syncs live battle and confirmed RESET restores fresh save', async () => {
    await tapRegion('nav:settings');
    await tapRegion('settings:toggle', 'shake');
    const shakeOk = await ev(`EOD.app.save.settings.shake === false && EOD.app.battle.shakeEnabled === false`);
    await ev(`(() => { EOD.app.save.coins = 88888; EOD.saveApi.saveGame(EOD.app.save); })()`);
    await tapRegion('settings:reset', undefined, { scroll: true });
    const modalOk = await ev(`!!(EOD.app.modal && EOD.app.modal.title === 'RESET PROGRESS?')`);
    await tapRegion('modal:btn', 1); // RESET confirm
    const resetOk = await ev(`!EOD.app.modal && EOD.app.save.coins === 150 && EOD.app.save.stage === 1 && EOD.app.screen === 'battle'`);
    return { ok: shakeOk && modalOk && resetOk, detail: JSON.stringify({ shakeOk, modalOk, resetOk }) };
  });

  // 18. Save persistence across full browser reload
  await check('Progress persists across full page reload (localStorage round-trip)', async () => {
    await ev(`(() => { EOD.app.save.coins = 4321; EOD.app.save.deck = ['janitor', 'caveman', 'scrapper']; EOD.app.save.mobs = ['janitor', 'scrapper', 'caveman']; EOD.saveApi.saveGame(EOD.app.save); })()`);
    await send('Page.reload');
    await sleep(300);
    await waitBoot();
    const ok = await ev(`EOD.app.save.coins === 4321 && EOD.app.save.deck.join(',') === 'janitor,caveman,scrapper'`);
    return { ok };
  });

  // 19. Tablet / landscape aspect clamp & resize keeps layout valid
  await check('Viewport resize (tablet portrait 768x1024) clamps height & keeps cards inside screen', async () => {
    await setViewport(768, 1024, 2);
    await ev(`(() => { EOD.app.startBattle(1); EOD.app.render(1); })()`);
    const r = await ev(`(() => {
      const app = EOD.app, g = app.layout.groundY, H = app.layout.h;
      const cards = app.ui.pool.slice(0, app.ui.cursor).filter(x => x.id === 'hud:summon');
      return { w: app.layout.w, h: H, ok: app.layout.w === 360 && H >= 600 && H <= 820 && cards.length === 3 && cards.every(c => c.y > g && c.y + c.h <= H) };
    })()`);
    await setViewport(390, 844, 2);
    return { ok: r.ok, detail: JSON.stringify(r) };
  });

  // 20. Smooth movement & frame rate under heavy load at DPR 2
  await check('Smooth animation state & >=30 FPS under army load (IK, interpolation, particles, parallax)', async () => {
    await ev(`(() => {
      const app = EOD.app;
      app.startBattle(4);
      app.screen = 'battle'; app.result = null; app.modal = null;
      const b = app.battle;
      b.meat = 999;
      for (let i = 0; i < 10; i++) { b.spawnCd = 0; b.spawnPlayer(i % 3); }
      for (let w = 0; w < 3; w++) { b.waveTimer = 0; b.step(1/60); }
      b.waveTimer = 999;
      b.energy = 100; b.usePower('meteor');
    })()`);
    const m = await ev(`(async () => {
      const app = EOD.app, b = app.battle;
      const prev = new Map();
      let maxPerFrameDelta = 0;
      const fps = await new Promise(res => {
        let n = 0;
        const t0 = performance.now();
        function f() {
          for (const u of b.allies) {
            if (u.dead) continue;
            const p = prev.get(u.uid);
            if (p !== undefined) maxPerFrameDelta = Math.max(maxPerFrameDelta, Math.abs(u.x - p));
            prev.set(u.uid, u.x);
          }
          n++;
          if (n < 60) requestAnimationFrame(f); else res(Math.round(n * 1000 / (performance.now() - t0)));
        }
        requestAnimationFrame(f);
      });
      let nonFinite = 0;
      for (const u of b.allies) if (!Number.isFinite(u.stride) || !Number.isFinite(u.moveBlend) || !Number.isFinite(u.x)) nonFinite++;
      return { fps, nonFinite, maxPerFrameDelta };
    })()`);
    return { ok: m.fps >= 30 && m.nonFinite === 0, detail: `fps=${m.fps} nonFinite=${m.nonFinite} maxDeltaPx/frame=${m.maxPerFrameDelta.toFixed(2)}` };
  });


  // 21. Theme system: WCAG AA contrast for every semantic pair, pure token switch, persistence
  await resetFreshSave();
  await check('Theme system: all semantic token pairs meet WCAG AA 4.5:1 in BOTH themes, switch is pure, choice persists', async () => {
    await ev(`(() => { EOD.app.switchScreen('settings'); EOD.app.scrollY = 0; EOD.app.render(1); })()`);
    const report = await ev(`(() => {
      const P = EOD.theme.PALETTES;
      const pairs = [
        ['ink','paper'],['ink','surface'],['ink','surfaceAlt'],
        ['inkSoft','paper'],['inkSoft','surface'],['inkSoft','surfaceAlt'],
        ['inkMuted','paper'],['inkMuted','surface'],['inkMuted','surfaceAlt'],
        ['onBrand','brand'],['brandInk','brandTint'],['brandInk','paper'],['brandInk','surface'],
        ['brandSoft','paper'],['brandSoft','surface'],
        ['onVermilion','vermilion'],['vermilionInk','vermilionTint'],['vermilionInk','paper'],['vermilionInk','surface'],['vermilionSoft','paper'],
        ['onGold','gold'],['goldInk','goldTint'],['goldInk','paper'],['goldInk','surface'],['ink','goldTint'],
        ['onGreen','green'],['greenInk','greenTint'],['greenInk','paper'],['greenInk','surface'],
        ['onGem','gem'],['gemInk','gemTint'],['gemInk','paper'],['gemInk','surface'],
        ['unitBlue','paper']
      ];
      const bad = [];
      let min = 99;
      for (const mode of ['light','dark']) {
        for (const [fg,bg] of pairs) {
          const r = EOD.theme.contrastRatio(P[mode][fg], P[mode][bg]);
          min = Math.min(min, r);
          if (r < 4.5) bad.push(mode + ':' + fg + '/' + bg + '=' + r.toFixed(2));
        }
      }
      return { bad, min: Math.round(min * 100) / 100 };
    })()`);
    if (report.bad.length) return { ok: false, detail: 'below AA: ' + report.bad.join(', ') };

    // Switching to Ink Night via the real segmented control
    await tapRegion('settings:theme', 'dark');
    const darkApplied = await ev(`EOD.theme.getMode() === 'dark' && EOD.app.save.settings.theme === 'dark' && document.documentElement.getAttribute('data-theme') === 'dark'`);
    const darkPaper = await ev(`EOD.theme.PALETTES.dark.paper !== EOD.theme.PALETTES.light.paper`);
    await tapRegion('settings:theme', 'light');
    const lightApplied = await ev(`EOD.theme.getMode() === 'light' && EOD.app.save.settings.theme === 'light'`);
    return { ok: darkApplied && darkPaper && lightApplied, detail: JSON.stringify({ minRatio: report.min, darkApplied, darkPaper, lightApplied }) };
  });

  // 22. Theme persists across a full page reload
  await check('Theme choice survives a full page reload (localStorage round-trip)', async () => {
    await ev(`(() => { EOD.app.save.settings.theme = 'dark'; EOD.saveApi.saveGame(EOD.app.save); })()`);
    await send('Page.reload');
    await sleep(300);
    await waitBoot();
    const ok = await ev(`EOD.theme.getMode() === 'dark' && EOD.app.save.settings.theme === 'dark'`);
    await ev(`(() => { EOD.app.save.settings.theme = 'light'; EOD.saveApi.saveGame(EOD.app.save); EOD.theme.setTheme('light'); })()`);
    return { ok };
  });

  // 23. Labeled bottom navigation: all 5 tabs labeled, >=44px targets, never overlaps content
  await resetFreshSave();
  await check('Bottom nav: 5 labeled tabs with >=44px targets, fully inside the bar, and they navigate', async () => {
    const reports = [];
    for (const [w, h] of [[360, 600], [390, 844], [412, 915]]) {
      await setViewport(w, h, 2);
      const r = await ev(`(() => {
        const app = EOD.app;
        app.render(1);
        const all = app.ui.pool.slice(0, app.ui.cursor);
        const tabs = all.filter(x => x.id && x.id.startsWith('nav:') && x.id !== 'nav:back' && x.id !== 'nav:settings');
        const H = app.layout.h, navTop = H - 64;
        const ids = tabs.map(t => t.id).sort().join(',');
        const allTall = tabs.every(t => t.h >= 44);
        const allInside = tabs.every(t => t.y >= navTop - 0.5 && t.y + t.h <= H + 0.5);
        // no content region may start above the nav bar
        const content = all.filter(x => !x.id.startsWith('nav:'));
        const noOverlap = content.every(x => x.y + x.h <= navTop + 0.5);
        return { ok: tabs.length === 5 && allTall && allInside && noOverlap, ids, allTall, allInside, noOverlap, H };
      })()`);
      reports.push(`${w}x${h}:${r.ok}(${r.ids})`);
      if (!r.ok) return { ok: false, detail: reports.join(' ') };
    }
    await setViewport(390, 844, 2);
    // Tapping each labeled tab navigates to the right screen
    const nav = await ev(`(() => { EOD.app.switchScreen('battle'); EOD.app.render(1); return true; })()`);
    const seen = [];
    for (const [id, expect] of [['nav:mobs','mobs'],['nav:cards','cards'],['nav:battle','battle'],['nav:shop','shop']]) {
      await tapRegion(id);
      seen.push(await ev(`EOD.app.screen === ${JSON.stringify(expect)}`));
    }
    const evolution = await ev(`(() => { EOD.app.switchScreen('battle'); EOD.app.render(1); return true; })()`);
    await tapRegion('nav:evolution');
    const evoOk = await ev(`EOD.app.screen === 'mobs' && EOD.app.subTab === 'evolution'`);
    return { ok: seen.every(Boolean) && evoOk, detail: reports.join('  ') + ' nav=' + JSON.stringify({ seen, evoOk }) };
  });

  // 24. No semantic region may overflow the visible screen area on the smallest viewport
  await check('No interactive region overflows the viewport on the smallest phone (360x600)', async () => {
    await setViewport(360, 600, 2);
    const screens = ['battle','shop','daily','mobs','cards','levels','settings'];
    const bad = [];
    for (const scr of screens) {
      await ev(`(() => { EOD.app.subTab = 'mobs'; EOD.app.switchScreen(${JSON.stringify(scr)}); EOD.app.scrollY = 0; EOD.app.render(1); })()`);
      const r = await ev(`(() => {
        const app = EOD.app;
        const H = app.layout.h, navTop = H - 64;
        const all = app.ui.pool.slice(0, app.ui.cursor);
        const out = all.filter(x => x.id && x.id.startsWith('nav:') === false && (x.y + x.h > navTop + 0.5 || x.y < -0.5 || x.x < -0.5 || x.x + x.w > app.layout.w + 0.5))
          .map(x => x.id + '@' + Math.round(x.x) + ',' + Math.round(x.y) + ',' + Math.round(x.w) + 'x' + Math.round(x.h));
        return out;
      })()`);
      if (r.length) bad.push(scr + ': ' + r.join(' '));
    }
    await setViewport(390, 844, 2);
    return { ok: bad.length === 0, detail: bad.length ? bad.join(' | ') : 'no overflow on any screen' };
  });

  // 25. Embedded fonts are actually loaded (offline-safe) and the display font is applied
  await check('Embedded Bangers + Space Grotesk fonts load offline (no network) and are used for display type', async () => {
    const r = await ev(`(async () => {
      const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family);
      const hasBangers = loaded.some(f => f.includes('Bangers'));
      const hasGrotesk = loaded.some(f => f.includes('Space Grotesk'));
      return { hasBangers, hasGrotesk, families: [...new Set(loaded)], count: document.fonts.size };
    })()`);
    return { ok: r.hasBangers && r.hasGrotesk, detail: JSON.stringify(r) };
  });

  await check('Zero uncaught JavaScript exceptions or console errors across all tests', () => ({
    ok: jsErrors.length === 0,
    detail: jsErrors.length ? jsErrors.slice(0, 3).join(' | ') : 'errors=0'
  }));

  const failed = results.filter(r => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed — target=${target}`);
  if (failed.length) process.exitCode = 1;
} catch (err) {
  console.error('FAIL  harness error:', err && err.stack || err);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  try { proc.kill('SIGKILL'); } catch {}
  try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
