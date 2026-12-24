#!/usr/bin/env node
/* Dependency-free functional & regression suite using headless Chromium via DevTools Protocol.
   Tests real pointer input, combat math, projectiles, save hardening, wheel atomicity, evolution and perf.
   Usage: node tools/verify.mjs [file:///path/to/evolve-or-die.html | http://... | path/to/index.html] */
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.argv[2]
  ? (process.argv[2].startsWith('http') || process.argv[2].startsWith('file:')
      ? process.argv[2]
      : pathToFileURL(resolve(process.argv[2])).href)
  : pathToFileURL(resolve(here, '../dist/evolve-or-die.html')).href;

const sleep = ms => new Promise(r => setTimeout(r, ms));

// spawnSync reports ENOENT synchronously via result.error (async spawn never throws synchronously)
const browser = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']
  .find(b => {
    try {
      const r = spawnSync(b, ['--version'], { stdio: 'ignore', timeout: 5000 });
      return !r.error && r.status === 0;
    } catch { return false; }
  });

if (!browser) {
  console.error('FAIL  No Chromium binary found (looked for chromium, chromium-browser, google-chrome)');
  process.exit(1);
}

const port = 9300 + Math.floor(Math.random() * 1500);
const profileDir = `/tmp/eod-verify-${process.pid}-${Date.now()}`;

const proc = spawn(browser, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profileDir}`,
  'about:blank'
], { stdio: 'ignore' });
proc.on('error', () => {}); // missing browser -> friendly FAIL below, not a crash

let ws, id = 0;
const pending = new Map();
const errors = [];
let procFailed = null;
proc.on('error', err => { procFailed = err; });
proc.on('exit', code => { procFailed = procFailed || new Error('Chromium exited early with code ' + code); });

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

try {
  let tabs;
  for (let i = 0; i < 50; i++) {
    if (procFailed) throw procFailed;
    try {
      tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (tabs && tabs.length) break;
    } catch {}
    await sleep(150);
  }
  if (!tabs || !tabs.length) throw new Error(`Chromium DevTools did not start (binary: ${browser})`);
  const page = tabs.find(t => t.type === 'page') || tabs[0];
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') {
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || 'exception');
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, m => m.error ? rej(new Error(m.error.message)) : res(m));
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      const d = r.result.exceptionDetails;
      throw new Error(`Eval failed: ${d.text} ${d.exception?.description || ''}`.slice(0, 400));
    }
    return r.result?.result?.value;
  };
  const waitBoot = async () => {
    for (let i = 0; i < 50; i++) {
      try {
        if (await ev('!!(window.G && window.EOD && window.BATTLE && window.DRAW && window.SFX && G.save)')) return;
      } catch {}
      await sleep(100);
    }
    throw new Error('Game globals did not initialise');
  };

  // Helper injected once (and re-injected after reloads) for real pointer taps at logical 360x640 coords
  const TAP_HELPER = `window.__tap = function(lx, ly) {
    const c = document.getElementById('game');
    const r = c.getBoundingClientRect();
    const clientX = r.left + lx * (r.width / 360);
    const clientY = r.top + ly * (r.height / 640);
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX, clientY, pointerId: 1, bubbles: true, cancelable: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { clientX, clientY, pointerId: 1, bubbles: true, cancelable: true }));
  };
  window.__tapR = async function(lx, ly) {
    window.__tap(lx, ly);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 15))));
  };
  'ok'`;

  const check = async (name, expr) => {
    try {
      const out = await ev(`(async () => { try { ${expr} } catch (e) { return { ok: false, detail: 'threw: ' + (e && e.stack || e) }; } })()`);
      if (out && typeof out === 'object' && 'ok' in out) record(name, !!out.ok, out.detail || '');
      else record(name, !!out);
    } catch (err) {
      record(name, false, err.message);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: target });
  await waitBoot();
  await ev(TAP_HELPER);

  // 1. Fresh install: 3 unlocked starter mobs, 3-card deck, HiDPI canvas
  await ev('localStorage.clear(); G.save = EOD.load(); EOD.save(G.save); BATTLE.start(1);');
  await check('Boot state, 3 starter units & 3-card deck on fresh save', `
    const c = document.getElementById('game');
    const s = G.save;
    const ok = G.screen === 'battle' && EOD.UNITS.length >= 12 && EOD.CARD_DEFS.length === 8 && EOD.POWERS.length === 8
      && s.mobs.length === 3 && s.deck.length === 3 && s.deck.every(id => s.mobs.includes(id)) && c.width > 360;
    return { ok, detail: 'deck=' + s.deck.join(',') + ' canvas=' + c.width + 'x' + c.height };
  `);

  // 2. Armor reduces damage taken by ALLIES, never damage dealt to enemies
  await check('Armor reduces damage on player units (and not on enemies)', `
    G.save.slots = ['armor', null, null, null];
    G.save.cards.armor = { owned: true, level: 10 };
    const run = (withArmor) => {
      G.save.slots = withArmor ? ['armor', null, null, null] : [null, null, null, null];
      BATTLE.start(1); G.battle.waveTimer = 999; G.battle.allies = []; G.battle.enemies = [];
      G.battle.meat = 50; BATTLE.spawnPlayer(0);
      const ally = G.battle.allies[0];
      G.battle.waveTimer = 0; BATTLE.update(1/60);
      const foe = G.battle.enemies[0];
      G.battle.enemies = [foe]; G.battle.waveTimer = 999;
      ally.x = 150; ally.hp = 1000; ally.maxHp = 1000; ally.dmg = 100; ally.range = 50; ally.cd = 1; ally.atkTimer = 0; ally.splash = 0;
      foe.x = 170; foe.hp = 1000; foe.maxHp = 1000; foe.dmg = 100; foe.range = 40; foe.cd = 1; foe.atkTimer = 0; foe.weapon = 'club';
      BATTLE.update(1/60);
      return { foeLost: 1000 - foe.hp, allyLost: 1000 - ally.hp };
    };
    const withA = run(true), withoutA = run(false);
    G.save.slots = [null, null, null, null];
    const ok = withoutA.foeLost === 100 && withoutA.allyLost === 100 && withA.foeLost === 100 && withA.allyLost === 80;
    return { ok, detail: JSON.stringify({ withoutA, withA }) };
  `);

  // 3. Meat regen matches "+8% / lvl" (no quadratic double multiplication)
  await check('Meat generation +8%/lvl formula (lvl20 = 1.612/s, not 4.21)', `
    G.save.slots = [null, null, null, null];
    G.save.base.meatRegen = 0; BATTLE.start(1); const r0 = G.battle.meatRate;
    G.save.base.meatRegen = 20; BATTLE.start(1); const r20 = G.battle.meatRate;
    G.save.base.meatRegen = 0;
    const ok = Math.abs(r0 - 0.62) < 1e-9 && Math.abs(r20 - 0.62 * 2.6) < 1e-9;
    return { ok, detail: 'r0=' + r0.toFixed(3) + ' r20=' + r20.toFixed(3) };
  `);

  // 4. spawnLvl buffs ONLY player units, not enemies
  await check('Base spawnLvl buffs allies only (does not buff enemies)', `
    const sample = (lvl) => {
      G.save.base.spawnLvl = lvl; G.save.slots = [null, null, null, null];
      BATTLE.start(1); G.battle.allies = []; G.battle.enemies = []; G.battle.meat = 99;
      BATTLE.spawnPlayer(0);
      const ally = G.battle.allies[0];
      let foe = null;
      for (let i = 0; i < 40 && !foe; i++) {
        G.battle.enemies = []; G.battle.waveTimer = 0; BATTLE.update(1/60);
        foe = G.battle.enemies.find(e => e.name === 'Grunt') || null;
      }
      return { allyHp: ally.hp, allyDmg: ally.dmg, foeHp: foe && foe.hp, foeDmg: foe && foe.dmg };
    };
    const a = sample(0), b = sample(20);
    G.save.base.spawnLvl = 0;
    const ok = a.foeHp && b.foeHp === a.foeHp && Math.abs(b.foeDmg - a.foeDmg) < 1e-9
      && b.allyHp === Math.round(a.allyHp * 3.4) && Math.abs(b.allyDmg - a.allyDmg * 3.4) < 1e-6;
    return { ok, detail: JSON.stringify({ lvl0: a, lvl20: b }) };
  `);

  // 5. Projectiles: expired shots deal zero damage; homing tracks moving targets
  await check('Expired projectile deals 0 damage & live projectile homes on moving target', `
    BATTLE.start(1); G.battle.waveTimer = 999; G.battle.allies = []; G.battle.enemies = [];
    const hp0 = G.battle.enemyBaseHp;
    G.battle.shots.push({ x: 100, y: 400, tx: 320, ty: 463, target: null, isBase: true, dmg: 50, crit: false, side: 'left', splash: 0, speed: 530, weapon: 'rifle', life: 0.0001 });
    BATTLE.update(1/60);
    const hpAfterExpire = G.battle.enemyBaseHp;
    // moving target homing test
    G.battle.waveTimer = 0; BATTLE.update(1/60); G.battle.waveTimer = 999;
    const foe = G.battle.enemies[0];
    G.battle.enemies = [foe];
    foe.hp = 500; foe.maxHp = 500; foe.dead = false;
    const startX = foe.x;
    G.battle.shots.push({ x: 80, y: 440, tx: startX, ty: 458, target: foe, isBase: false, dmg: 25, crit: false, side: 'left', splash: 0, speed: 140, weapon: 'bow', life: 6 });
    for (let i = 0; i < 12; i++) BATTLE.update(1/60);
    foe.x = 90; // teleport target behind midpoint: homing must redirect shot
    BATTLE.update(1/60);
    const txAfterMove = G.battle.shots[0] ? G.battle.shots[0].tx : -1;
    for (let i = 0; i < 180 && G.battle.shots.length; i++) BATTLE.update(1/60);
    return { ok: hpAfterExpire === hp0 && Math.abs(txAfterMove - foe.x) < 0.001 && foe.hp === 475,
      detail: 'baseHp ' + hp0 + '->' + hpAfterExpire + ', trackedTx=' + txAfterMove + ', foeHp=' + foe.hp };
  `);

  // 6. Evolution multiplier scales BOTH armies; boss HP does not square diff
  await check('Evolution scales allied army too and boss HP has no diff^2 bug', `
    G.save.slots = [null, null, null, null]; G.save.base = {};
    const measure = (evo) => {
      G.save.evolution = evo; BATTLE.start(7);
      G.battle.allies = []; G.battle.enemies = []; G.battle.meat = 99;
      BATTLE.spawnPlayer(0);
      const ally = G.battle.allies[0];
      G.battle.wave = 4; G.battle.waveTimer = 0; BATTLE.update(1/60);
      const boss = G.battle.enemies.find(e => e.boss);
      return { allyHp: ally.hp, allyDmg: ally.dmg, bossHp: boss.hp, diff: G.battle.diff };
    };
    const e0 = measure(0), e2 = measure(2);
    G.save.evolution = 0;
    const rAllyHp = e2.allyHp / e0.allyHp, rAllyDmg = e2.allyDmg / e0.allyDmg, rBoss = e2.bossHp / e0.bossHp;
    const ok = Math.abs(rAllyHp - e2.diff) < 0.02 && Math.abs(rAllyDmg - e2.diff) < 0.02 && Math.abs(rBoss - e2.diff) < 0.02;
    return { ok, detail: 'diff=' + e2.diff + ' ratios hp=' + rAllyHp.toFixed(2) + ' dmg=' + rAllyDmg.toFixed(2) + ' boss=' + rBoss.toFixed(2) };
  `);

  // 7. Prototype pollution & partial/corrupt save hardening
  await check('Save loader blocks __proto__ pollution and preserves nested defaults', `
    localStorage.setItem(EOD.SAVE_KEY, '{"__proto__":{"injected":999},"coins":50,"stats":{"coinsCollected":10},"settings":{"sfx":false},"base":{"spawnLvl":999,"evil":5},"slots":["armor","armor",null,null]}');
    const s = EOD.load();
    const protoSafe = Object.getPrototypeOf(s) === Object.prototype && s.injected === undefined && ({}).injected === undefined;
    const statsOk = s.stats.coinsCollected === 10 && s.stats.wins === 0 && s.stats.kills === 0 && typeof s.stats.bestStage === 'number';
    const setOk = s.settings.sfx === false && s.settings.shake === true && s.settings.tutorial === true;
    const baseOk = s.base.spawnLvl === 30 && !('evil' in s.base);
    const slotsOk = s.slots[0] === null; // armor not owned -> cleared, no duplicates
    localStorage.clear();
    return { ok: protoSafe && statsOk && setOk && baseOk && slotsOk,
      detail: JSON.stringify({ protoSafe, statsOk, setOk, baseOk, slotsOk }) };
  `);

  // 8. Wheel atomicity: prize granted & saved once at spin start; card cap never exceeded
  await check('Lucky wheel grants atomically, persists wheelDay and never exceeds card cap', `
    G.save = EOD.defaultSave();
    G.save.gems = 500; G.save.wheelDay = '';
    G.save.slots = [null, null, null, null];
    for (const k of ['health', 'damage']) G.save.cards[k].level = EOD.CARD_MAX;
    G.wheel = null; G.modal = null; G.result = null; G.screen = 'shop'; G.scrollY = 0;
    EOD.save(G.save);
    await new Promise(r => setTimeout(r, 80));
    const origRandom = Math.random;
    // Spin 1: FREE daily spin landing on 'Card Upgrade' (index 4) while all cards are maxed
    try { Math.random = () => 4.05 / 8; await window.__tapR(180, 386); } finally { Math.random = origRandom; }
    const gemsAtStart = G.save.gems; // 520 (expected: free spin, +20 gem compensation for maxed cards)
    const rawAtStart = JSON.parse(localStorage.getItem(EOD.SAVE_KEY));
    const levelsCappedAtStart = Object.values(G.save.cards).every(c => c.level <= EOD.CARD_MAX);
    if (G.wheel) G.wheel.t = G.wheel.dur - 0.005;
    await new Promise(r => setTimeout(r, 120));
    const completedNoDouble = !G.wheel && G.save.gems === gemsAtStart;
    const dayOk = G.save.wheelDay === EOD.todayKey() && rawAtStart.wheelDay === EOD.todayKey();

    // Spin 2: PAID spin (free spin already consumed today) landing on 250 Coins (index 0)
    G.wheel = null; G.save.gems = 150; G.save.wheelDay = EOD.todayKey();
    await new Promise(r => setTimeout(r, 60));
    try { Math.random = () => 0.05; await window.__tapR(180, 386); } finally { Math.random = origRandom; }
    const gemsSpent = G.save.gems; // 50 after -100 gems
    const savedMidSpin = JSON.parse(localStorage.getItem(EOD.SAVE_KEY));
    if (G.wheel) G.wheel.t = G.wheel.dur - 0.005;
    await new Promise(r => setTimeout(r, 120));
    return { ok: levelsCappedAtStart && completedNoDouble && dayOk && gemsAtStart === 520 && gemsSpent === 50
      && savedMidSpin.gems === 50 && savedMidSpin.wheelDay === EOD.todayKey() && !G.wheel,
      detail: 'maxCapBonusGems=' + gemsAtStart + ' paidGemsLeft=' + gemsSpent + ' savedDay=' + savedMidSpin.wheelDay };
  `);

  // 9. Settings gear works on EVERY screen via real pointer events, and back returns
  await check('Header settings gear works via touch on all screens and back returns', `
    G.modal = null; G.result = null; G.wheel = null;
    const visited = [];
    for (const scr of ['shop', 'mobs', 'cards', 'levels', 'battle']) {
      G.screen = scr;
      await new Promise(r => setTimeout(r, 60));
      await window.__tapR(340, 20);
      const opened = G.screen === 'settings';
      await window.__tapR(15, 20);
      const returned = G.screen === scr;
      visited.push(scr + ':' + (opened && returned ? 'ok' : 'FAIL(open=' + opened + ',end=' + G.screen + ')'));
    }
    return { ok: visited.every(v => v.endsWith(':ok')), detail: visited.join(' ') };
  `);

  // 10. Summon card hit area stops above bottom bar; MENU tap navigates without spawning
  await check('Summon cards have tight hitboxes and MENU button never spawns units', `
    G.modal = null; G.result = null;
    BATTLE.start(1); G.screen = 'battle'; G.battle.meat = 20;
    await new Promise(r => setTimeout(r, 70));
    const a0 = G.battle.allies.length;
    window.__tap(95, 612); // bottom teal bar below cards (above bottom edge) -> must NOT spawn
    const afterBottomTap = G.battle.allies.length;
    window.__tap(25, 595); // MENU button
    const wentMenu = G.screen === 'mobs';
    const aAfterMenu = G.battle.allies.length;
    G.screen = 'battle'; G.battle.meat = 20;
    await new Promise(r => setTimeout(r, 70));
    window.__tap(92, 500); // card 0 -> must spawn exactly 1
    const afterCardTap = G.battle.allies.length;
    return { ok: afterBottomTap === a0 && wentMenu && aAfterMenu === a0 && afterCardTap === a0 + 1,
      detail: JSON.stringify({ a0, afterBottomTap, wentMenu, aAfterMenu, afterCardTap }) };
  `);

  // 11. Superpowers consume energy, respect stage locks, clone adds units
  await check('Superpowers: meteor, stage-locked rejection & clone', `
    BATTLE.start(1); G.screen = 'battle'; G.result = null;
    G.battle.waveTimer = 0; BATTLE.update(1/60); G.battle.waveTimer = 999;
    G.battle.energy = 100;
    const used0 = G.save.powersUsed;
    BATTLE.usePower('meteor');
    const meteorDamaged = G.battle.enemies.some(e => e.hp < e.maxHp || e.dead);
    // Meteor resets energy to 0, then kills it causes legitimately recharge a small amount
    const meteorOk = G.battle.energy >= 0 && G.battle.energy < 100 && G.save.powersUsed === used0 + 1 && meteorDamaged;
    G.battle.energy = 100;
    BATTLE.usePower('freeze'); // unlocks at stage 4 -> rejected at stage 1
    const lockOk = G.battle.energy === 100;
    G.battle.meat = 50; BATTLE.spawnPlayer(0);
    const beforeClone = G.battle.allies.filter(u => !u.dead).length;
    BATTLE.usePower('clone');
    const afterClone = G.battle.allies.filter(u => !u.dead).length;
    G.battle.energy = 0; G.battle.superOpen = false;
    return { ok: meteorOk && lockOk && afterClone >= beforeClone + 2 && G.battle.energy === 0,
      detail: 'meteor=' + meteorOk + ' locked=' + lockOk + ' clones=' + beforeClone + '->' + afterClone };
  `);

  // 12. Evolution UI flow via modal buttons unlocks current-era units
  await check('Evolution via modal UI grants new-era mobs & resets upgrades/cards', `
    G.save = EOD.defaultSave(); G.save.coins = 50000;
    G.save.mobs = ['janitor', 'scrapper']; G.save.deck = ['janitor', 'scrapper'];
    G.save.base.spawnLvl = 5; G.save.cards.armor = { owned: true, level: 4 }; G.save.slots = ['armor', null, null, null];
    G.modal = null; G.result = null; G.wheel = null;
    G.screen = 'mobs'; G.subTab = 'evolution'; G.scrollY = 0;
    await new Promise(r => setTimeout(r, 80));
    await window.__tapR(180, 350); // open EVOLVE? modal
    const modalOpened = !!(G.modal && G.modal.title === 'EVOLVE?');
    await window.__tapR(251, 387); // confirm EVOLVE
    const s = G.save;
    const eraUnits = s.deck.filter(id => EOD.UNIT_BY_ID[id].era === 1);
    const ok = modalOpened && !G.modal && s.era === 1 && s.evolution === 1
      && s.deck.length === 3 && eraUnits.length >= 2
      && Object.keys(s.base).length === 0 && !s.cards.armor
      && !s.slots.includes('armor') && s.slots.includes('health');
    G.subTab = 'base';
    return { ok, detail: 'deck=' + s.deck.join(',') + ' era=' + s.era + ' evo=' + s.evolution };
  `);

  // 13. Battle finish & reward doubling + result overlay blocks underlying battlefield buttons
  await check('Victory keeps arena behind result, blocks click-through, doubles reward once', `
    BATTLE.start(1); G.screen = 'battle'; G.result = null; G.modal = null;
    const c0 = G.save.coins;
    BATTLE.finish(true);
    const r1 = G.result.reward;
    const winStateOk = G.result && G.result.win && G.screen === 'battle' && G.save.coins === c0 + r1 && G.save.stage >= 2;
    await new Promise(r => setTimeout(r, 80));
    // Tapping LEVELS (drawn behind result panel) must NOT navigate away
    await window.__tapR(310, 76);
    const blockedOk = G.screen === 'battle' && !!G.result;
    await window.__tapR(180, 358); // DOUBLE REWARD button
    G.result.spin = 1.19;
    await new Promise(r => setTimeout(r, 120));
    const afterDouble = G.save.coins;
    await window.__tapR(180, 358); // tapping again must do nothing
    const stillSame = G.save.coins === afterDouble;
    const ok = winStateOk && blockedOk && G.result.doubled && afterDouble === c0 + 2 * r1 && stillSame;
    G.result = null; BATTLE.start(1);
    return { ok, detail: 'coins ' + c0 + ' -> ' + afterDouble + ' blocked=' + blockedOk + ' (reward ' + r1 + ')' };
  `);

  // 13a. Modal overlay blocks background navigation & closes on CANCEL
  await check('Modal blocks background nav taps and closes cleanly on CANCEL', `
    G.save = EOD.defaultSave(); G.save.coins = 50000;
    G.result = null; G.modal = null; G.wheel = null;
    G.screen = 'mobs'; G.subTab = 'evolution'; G.scrollY = 0;
    await new Promise(r => setTimeout(r, 80));
    await window.__tapR(180, 350); // open EVOLVE? modal
    const opened = !!(G.modal && G.modal.title === 'EVOLVE?');
    await window.__tapR(36, 616); // bottom nav 'shop' underneath modal -> must be blocked
    const blocked = G.screen === 'mobs' && !!(G.modal && G.modal.title === 'EVOLVE?');
    await window.__tapR(109, 387); // CANCEL button (bx=42, bw=134 -> center 109)
    const closed = !G.modal && G.screen === 'mobs' && G.save.evolution === 0;
    G.subTab = 'base'; G.screen = 'battle';
    return { ok: opened && blocked && closed, detail: 'opened=' + opened + ' blocked=' + blocked + ' closed=' + closed };
  `);

  // 13b. Mobs unlock/equip/unequip & minimum 1 warrior guard via touch
  await check('Mobs unlock/equip/unequip and minimum-1-warrior guard via touch', `
    G.save = EOD.defaultSave(); G.save.coins = 5000;
    G.save.mobs = ['janitor', 'scrapper']; G.save.deck = ['janitor', 'scrapper'];
    G.screen = 'mobs'; G.subTab = 'mobs'; G.scrollY = 0; G.modal = null; G.result = null;
    await new Promise(r => setTimeout(r, 80));
    await window.__tapR(292, 168); // caveman card (col 2, row 0)
    const unlocked = G.save.mobs.includes('caveman') && G.save.deck.includes('caveman') && G.save.coins === 5000 - 450;
    await window.__tapR(292, 168); // unequip caveman
    const unequipped = !G.save.deck.includes('caveman') && G.save.mobs.includes('caveman');
    await window.__tapR(64, 168);  // unequip janitor -> deck becomes ['scrapper']
    await window.__tapR(178, 168); // try unequip last warrior scrapper -> must be refused
    const minGuard = G.save.deck.length === 1 && G.save.deck[0] === 'scrapper';
    return { ok: unlocked && unequipped && minGuard, detail: 'unlocked=' + unlocked + ' unequipped=' + unequipped + ' deck=' + G.save.deck.join(',') };
  `);

  // 13c. Cards: unlock gem slot, unlock card, equip card via touch
  await check('Cards slot unlock, card purchase and equip via touch', `
    G.save.gems = 2000; G.screen = 'cards'; G.scrollY = 0; G.modal = null; G.result = null;
    G.selectedCard = 'health';
    await new Promise(r => setTimeout(r, 80));
    await window.__tapR(225, 89); // 3rd slot unlock (500 gems)
    const slotOk = G.save.slotUnlocks === 3 && G.save.gems === 1500;
    // meat card at grid i=3 -> col 0, row 1 (x=18, y=400) is unowned initially
    await window.__tapR(50, 430); // unlock meat card (50 gems)
    const buyOk = !!(G.save.cards.meat && G.save.cards.meat.owned) && G.save.gems === 1450;
    await window.__tapR(66, 509); // Equip button below meat card (y=496..522)
    const equipOk = G.save.slots.includes('meat') && EOD.cardBonuses().meatMul > 1;
    G.save.slots = ['health', 'damage', null, null];
    return { ok: slotOk && buyOk && equipOk, detail: 'slot=' + slotOk + ' buy=' + buyOk + ' equip=' + equipOk };
  `);

  // 13d. Daily gift & daily task claim (no double claim) via touch
  await check('Daily gift and daily task rewards claim once via touch', `
    G.save.dailyGiftDay = ''; G.save.dailyGiftStreak = 0;
    G.screen = 'shop'; G.scrollY = 0; G.modal = null; G.result = null;
    await new Promise(r => setTimeout(r, 80));
    const g0 = G.save.gems, c0 = G.save.coins;
    await window.__tapR(180, 145); // CLAIM REWARD daily gift
    const giftOk = G.save.dailyGiftDay === EOD.todayKey() && G.save.gems > g0 && G.save.coins > c0;
    await window.__tapR(180, 145); // tap again -> no second reward
    const giftOnce = G.save.gems === (g0 + 5);

    G.save.daily.win = 3; G.save.dailyClaimed = {};
    G.screen = 'daily'; G.scrollY = 0;
    await new Promise(r => setTimeout(r, 80));
    const g1 = G.save.gems;
    await window.__tapR(294, 142); // first task CLAIM
    const taskOk = G.save.dailyClaimed.win === true && G.save.gems === g1 + 5;
    await window.__tapR(294, 142);
    const taskOnce = G.save.gems === g1 + 5;
    G.screen = 'battle';
    return { ok: giftOk && giftOnce && taskOk && taskOnce, detail: 'gift=' + giftOk + '/' + giftOnce + ' task=' + taskOk + '/' + taskOnce };
  `);

  // 13e. Settings toggle and RESET PROGRESS confirmation flow via touch
  await check('Settings toggle and confirmed RESET PROGRESS erase save via touch', `
    G.save.coins = 77777; G.save.settings.shake = true;
    G.screen = 'settings'; G.scrollY = 0; G.modal = null; G.result = null;
    await new Promise(r => setTimeout(r, 80));
    await window.__tapR(305, 188); // Screen Shake toggle (row 2)
    const toggleOk = G.save.settings.shake === false;
    G.scrollY = 120; // scroll down so RESET button is inside viewport
    await new Promise(r => setTimeout(r, 60));
    await window.__tapR(180, 490); // RESET PROGRESS button (592-120=472..506)
    const modalOk = !!(G.modal && G.modal.title === 'RESET PROGRESS?');
    await window.__tapR(251, 387); // confirm RESET
    const resetOk = !G.modal && G.save.coins === 150 && G.save.stage === 1 && G.screen === 'battle';
    return { ok: toggleOk && modalOk && resetOk, detail: 'toggle=' + toggleOk + ' modal=' + modalOk + ' reset=' + resetOk };
  `);

  // 14. Settings music toggle works without error
  await check('Procedural music toggle (ON -> OFF) runs cleanly', `
    G.screen = 'settings'; G.modal = null; G.result = null;
    G.save.settings.music = true; SFX.syncMusic();
    await new Promise(r => setTimeout(r, 80));
    G.save.settings.music = false; SFX.syncMusic();
    G.screen = 'battle';
    return typeof SFX.syncMusic === 'function';
  `);

  // 15. Save round-trip across full page reload
  await ev('G.save.coins = 4242; G.save.deck = ["janitor", "scrapper"]; EOD.save(G.save);');
  await send('Page.reload');
  await sleep(500);
  await waitBoot();
  await ev(TAP_HELPER);
  await check('Save persists across page reload', `
    return { ok: G.save.coins === 4242 && Array.isArray(G.save.deck) && G.save.deck.length >= 1, detail: 'coins=' + G.save.coins };
  `);

  // 16. Performance under load (army + enemy wave + effects) at DPR 2
  await check('Frame rate stays smooth (>=30 FPS) with army on screen', `
    G.screen = 'battle'; G.result = null; G.modal = null;
    BATTLE.start(5);
    G.battle.meat = 99;
    for (let i = 0; i < 3; i++) { G.battle.spawnCd = 0; BATTLE.spawnPlayer(0); G.battle.meat = 99; }
    for (let w = 0; w < 3; w++) { G.battle.waveTimer = 0; BATTLE.update(1/60); }
    const fps = await new Promise(res => {
      let n = 0, t0 = performance.now();
      function f() { n++; if (n < 60) requestAnimationFrame(f); else res(Math.round(n * 1000 / (performance.now() - t0))); }
      requestAnimationFrame(f);
    });
    return { ok: fps >= 30, detail: 'fps=' + fps };
  `);

  record('Zero uncaught JavaScript exceptions across all tests', errors.length === 0,
    errors.length ? errors.join(' | ').slice(0, 300) : 'errors=0');

  const failed = results.filter(r => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed — target=${target}`);
  if (failed.length) process.exitCode = 1;
} catch (err) {
  console.error('FAIL  harness error:', err.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  try { proc.kill('SIGKILL'); } catch {}
  try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
