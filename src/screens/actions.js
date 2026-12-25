/* Central action table: maps semantic region IDs to game operations.
   Built once (zero per-frame closures). `r.data` carries parameters such as
   unit IDs, slot indices or tab names. */
import { WHEEL_PRIZES, CARD_MAX, CARD_BY_ID, UNIT_BY_ID, BASE_UPGRADE_BY_ID, SLOT_UNLOCK_COSTS, WORLD_W, DAILY_DEFS, ERAS } from '../core/data.js';
import {
  saveGame, clearSave, defaultSave, todayKey, dayStart, upgradeCost, evolveCost, difficultyMult
} from '../core/save.js';
import { SFX, syncMusic } from '../engine/audio.js';
import { setTheme } from '../core/theme.js';
import { performEvolution } from './mobs.js';
import { CARD_UNLOCK_COST } from './cards.js';

function addCurrency(s, coins, gems) {
  if (coins) {
    s.coins += coins;
    s.stats.coinsCollected += coins;
  }
  if (gems) s.gems += gems;
}

export function claimDailyGift(app) {
  const s = app.save;
  if (s.dailyGiftDay === todayKey()) return false;
  let streak = s.dailyGiftStreak || 0;
  if (s.dailyGiftDay) {
    const gapDays = Math.round((dayStart(todayKey()) - dayStart(s.dailyGiftDay)) / 86400000);
    if (gapDays > 1) streak = 0; // skipped a calendar day -> streak resets
  }
  streak++;
  s.dailyGiftStreak = streak;
  s.dailyGiftDay = todayKey();
  const coins = 120 + streak * 40, gems = streak % 2 === 0 ? 15 : 5;
  addCurrency(s, coins, gems);
  saveGame(s, app.storage);
  SFX.coin();
  SFX.gem();
  app.toast('+' + coins + ' coins, +' + gems + ' gems!');
  return true;
}

export function grantWheelPrize(app, prizeIndex) {
  const pr = WHEEL_PRIZES[prizeIndex];
  if (!pr) return;
  const s = app.save;
  if (pr.coins) addCurrency(s, pr.coins, 0);
  if (pr.gems) s.gems += pr.gems;
  if (pr.card) {
    const upgradable = Object.keys(s.cards).filter(k => {
      const c = s.cards[k];
      return c && c.owned && c.level < CARD_MAX;
    });
    if (upgradable.length) {
      const key = upgradable[Math.floor(Math.random() * upgradable.length)];
      s.cards[key].level = Math.min(CARD_MAX, s.cards[key].level + 1);
    } else {
      s.gems += 20; // compensate maxed cards with gems instead of exceeding cap
    }
  }
}

export function startWheelSpin(app) {
  const s = app.save;
  if (app.wheel) return false;
  const freeSpin = s.wheelDay !== todayKey();
  if (!freeSpin && s.gems < 100) {
    app.toast('Need 100 gems');
    SFX.error();
    return false;
  }
  if (!freeSpin) s.gems -= 100;

  const prizeIndex = Math.floor(Math.random() * 8);
  // Grant & persist atomically BEFORE animation so closing mid-spin never loses/duplicates rewards.
  grantWheelPrize(app, prizeIndex);
  s.wheelDay = todayKey();
  saveGame(s, app.storage);

  const turns = Math.PI * 2 * 5;
  const currentMod = app._wheelAngle ? (app._wheelAngle % (Math.PI * 2)) : 0;
  const target = turns - (prizeIndex + 0.5) * (Math.PI / 4) - currentMod;
  app.wheel = { angle: currentMod, start: currentMod, target: currentMod + target, t: 0, dur: 2.6, prize: prizeIndex };
  SFX.click();
  return true;
}

function buyBaseUpgrade(app, key) {
  const s = app.save;
  const def = BASE_UPGRADE_BY_ID[key];
  if (!def) return;
  const lvl = s.base[key] || 0;
  if (lvl >= def.max) return;
  const cost = upgradeCost(key, s);
  if (s.coins < cost) {
    app.toast('Not enough coins');
    SFX.error();
    return;
  }
  s.coins -= cost;
  s.base[key] = lvl + 1;
  saveGame(s, app.storage);
  SFX.upgrade();
  app.toast(def.name + ' Lv.' + (lvl + 1));
}

function tapMobUnit(app, id) {
  const s = app.save;
  const u = UNIT_BY_ID[id];
  if (!u) return;
  if (u.era > s.era) {
    app.toast('Evolve to ' + ERAS[u.era].name + ' (Era ' + (u.era + 1) + ') to unlock ' + u.name);
    SFX.click();
    return;
  }
  const owned = s.mobs.includes(id);

  if (!owned) {
    if (s.coins < u.unlock) {
      app.toast('Need ' + u.unlock + ' coins');
      SFX.error();
      return;
    }
    s.coins -= u.unlock;
    s.mobs.push(id);
    if (s.deck.length < 3 && !s.deck.includes(id)) s.deck.push(id);
    saveGame(s, app.storage);
    SFX.upgrade();
    app.toast(u.name + ' unlocked!');
    return;
  }

  const idx = s.deck.indexOf(id);
  if (idx >= 0) {
    if (s.deck.length <= 1) {
      app.toast('Keep at least 1 warrior');
      SFX.error();
      return;
    }
    s.deck.splice(idx, 1);
  } else {
    if (s.deck.length >= 3) s.deck.shift();
    s.deck.push(id);
  }
  saveGame(s, app.storage);
  SFX.click();
}

function unlockCard(app, id) {
  const s = app.save;
  const def = CARD_BY_ID[id];
  if (!def || (s.cards[id] && s.cards[id].owned)) return;
  if (s.gems < CARD_UNLOCK_COST) {
    app.toast('Need ' + CARD_UNLOCK_COST + ' gems');
    SFX.error();
    return;
  }
  s.gems -= CARD_UNLOCK_COST;
  s.cards[id] = { owned: true, level: 1 };
  app.selectedCard = id;
  saveGame(s, app.storage);
  SFX.gem();
  app.toast(def.name + ' card unlocked!');
}

function equipCard(app, id) {
  const s = app.save;
  const inst = s.cards[id];
  if (!inst || !inst.owned) return;
  if (s.slots.indexOf(id) >= 0) return; // already equipped
  // Search ONLY unlocked slots so cards can never sit in locked slots.
  let free = -1;
  for (let i = 0; i < s.slotUnlocks; i++) {
    if (!s.slots[i]) { free = i; break; }
  }
  if (free < 0) {
    app.toast('All card slots are full');
    SFX.error();
    return;
  }
  s.slots[free] = id;
  app.selectedCard = id;
  saveGame(s, app.storage);
  SFX.click();
}

function unequipCardFromSlot(app, slotIndex) {
  const s = app.save;
  if (slotIndex >= 0 && slotIndex < s.slotUnlocks && s.slots[slotIndex]) {
    s.slots[slotIndex] = null;
    saveGame(s, app.storage);
    SFX.click();
  }
}

export function createActions(app) {
  return {
    // Global navigation chrome
    'nav:back': () => {
      const scr = app.screen;
      if (scr === 'daily') app.switchScreen('shop');
      else if (scr === 'settings') {
        const dest = app.prevScreen && app.prevScreen !== 'settings' ? app.prevScreen : 'battle';
        app.switchScreen(dest);
      } else if (scr === 'mobs' || scr === 'cards' || scr === 'levels') app.switchScreen('battle');
      else if (scr === 'battle') { app.subTab = 'base'; app.switchScreen('mobs'); }
      SFX.click();
    },
    'nav:settings': () => { if (app.screen !== 'settings') app.switchScreen('settings'); },
    'nav:shop': () => app.switchScreen('shop'),
    'nav:mobs': () => { app.subTab = 'mobs'; app.switchScreen('mobs'); },
    'nav:battle': () => app.switchScreen('battle'),
    'nav:cards': () => app.switchScreen('cards'),
    'nav:evolution': () => { app.subTab = 'evolution'; app.switchScreen('mobs'); },

    // Battle HUD
    'hud:summon': r => {
      if (app.battle) {
        app.battle.spawnPlayer(r.data);
        app.battle.selectedCard = r.data;
      }
    },
    'hud:menu': () => {
      app.subTab = 'base';
      app.switchScreen('mobs');
    },
    'hud:levels': () => app.switchScreen('levels'),
    'hud:stage': () => app.switchScreen('levels'),
    'hud:super': () => {
      const sim = app.battle;
      if (!sim || sim.ended) return;
      if (sim.energy >= 100) { sim.superOpen = true; SFX.click(); }
      else { app.toast('Super ability charging: ' + Math.floor(sim.energy) + '%'); SFX.click(); }
    },
    'hud:minimap': (r, p) => {
      if (!app.battle || !r.data) return;
      const frac = Math.max(0, Math.min(1, (p.x - r.data.mx) / r.data.mw));
      app.battle.focusCameraOn(frac * WORLD_W);
      SFX.click();
    },

    // Superpower wheel overlay
    'power:cast': r => {
      if (app.battle) app.battle.usePower(r.data);
    },
    'power:close': () => {
      if (app.battle) { app.battle.superOpen = false; SFX.click(); }
    },

    // Shop & daily
    'shop:gift': () => claimDailyGift(app),
    'shop:spin': () => startWheelSpin(app),
    'shop:tasks': () => app.switchScreen('daily'),
    'shop:pack': () => {
      const s = app.save;
      if (s.coins < 500) { app.toast('Need 500 coins'); SFX.error(); return; }
      const owned = Object.keys(s.cards).filter(k => s.cards[k] && s.cards[k].owned && s.cards[k].level < CARD_MAX);
      s.coins -= 500;
      if (owned.length) {
        const k = owned[Math.floor(Math.random() * owned.length)];
        s.cards[k].level++;
        app.toast(CARD_BY_ID[k].name + ' upgraded to Lv.' + s.cards[k].level + '!');
      } else {
        s.gems += 20;
        app.toast('All cards maxed! +20 gems');
      }
      saveGame(s, app.storage);
      SFX.upgrade();
    },
    'shop:ach': () => {
      const s = app.save;
      if (s.gemAch) return;
      if (s.stats.wins < 3) { app.toast('Win 3 battles to claim'); SFX.error(); return; }
      s.gemAch = true;
      s.gems += 25;
      saveGame(s, app.storage);
      SFX.gem();
      app.toast('+25 gems!');
    },
    'daily:claim': r => {
      const s = app.save;
      const defId = r.data;
      const def = DAILY_DEFS.find(d => d.id === defId);
      if (!def || s.dailyClaimed[defId]) return;
      if ((s.daily[defId] || 0) < def.goal) { SFX.error(); return; }
      s.dailyClaimed[defId] = true;
      addCurrency(s, def.reward.coins, def.reward.gems);
      saveGame(s, app.storage);
      SFX.coin();
      SFX.gem();
      app.toast('Reward claimed!');
    },

    // Mobs / base / evolution
    'mobs:tab': r => { app.subTab = r.data; app.scrollY = 0; app.scrollVel = 0; SFX.click(); },
    'base:buy': r => buyBaseUpgrade(app, r.data),
    'mobs:unit': r => tapMobUnit(app, r.data),
    'evo:go': () => {
      const s = app.save;
      if (s.era >= 4) return;
      const cost = evolveCost(s);
      const diffNext = difficultyMult({ evolution: s.evolution + 1 }).toFixed(2);
      app.openModal('EVOLVE?',
        'Evolve to ' + ERAS[s.era + 1].name + '?\nAllied & enemy power -> x' + diffNext + '\nCoins, base upgrades & cards reset.', [
          { label: 'CANCEL', fn: null },
          { label: 'EVOLVE', fn: () => performEvolution(app) }
        ]);
    },

    // Cards
    'cards:slotUnlock': r => {
      const s = app.save;
      const i = r.data;
      if (i !== s.slotUnlocks || i < 2 || i > 3) return;
      const cost = SLOT_UNLOCK_COSTS[i];
      if (s.gems < cost) { app.toast('Need ' + cost + ' gems'); SFX.error(); return; }
      s.gems -= cost;
      s.slotUnlocks = i + 1;
      saveGame(s, app.storage);
      SFX.gem();
      app.toast('Card slot unlocked!');
    },
    'cards:remove': r => unequipCardFromSlot(app, r.data),
    'cards:select': r => { app.selectedCard = r.data; SFX.click(); },
    'cards:upgrade': () => {
      const s = app.save;
      const def = CARD_BY_ID[app.selectedCard];
      if (!def) return;
      const inst = s.cards[def.id];
      if (!inst || !inst.owned || inst.level >= CARD_MAX) return;
      const cost = inst.level * 20;
      if (s.gems < cost) { app.toast('Need ' + cost + ' gems'); SFX.error(); return; }
      s.gems -= cost;
      inst.level++;
      saveGame(s, app.storage);
      SFX.upgrade();
      app.toast(def.name + ' Lv.' + inst.level);
    },
    'cards:equip': r => equipCard(app, r.data),
    'cards:unequip': r => {
      const s = app.save;
      const idx = s.slots.indexOf(r.data);
      if (idx >= 0) unequipCardFromSlot(app, idx);
    },
    'cards:unlock': r => unlockCard(app, r.data),

    // Levels (never allow launching locked stages even if invoked programmatically)
    'levels:play': r => {
      if (Number(r.data) >= 1 && Number(r.data) <= Math.min(30, app.save.stage)) app.startBattle(r.data);
    },

    // Settings
    'settings:theme': r => {
      const s = app.save;
      s.settings.theme = r.data === 'dark' ? 'dark' : 'light';
      setTheme(s.settings.theme);
      saveGame(s, app.storage);
      SFX.click();
    },
    'settings:toggle': r => {
      const s = app.save;
      const key = r.data;
      s.settings[key] = !s.settings[key];
      if (app.battle && key === 'shake') app.battle.shakeEnabled = s.settings.shake;
      saveGame(s, app.storage);
      SFX.click();
      syncMusic();
    },
    'settings:reset': () => {
      app.openModal('RESET PROGRESS?', 'This will permanently erase your local save data and start over.', [
        { label: 'CANCEL', fn: null },
        {
          label: 'RESET',
          fn: () => {
            clearSave(app.storage);
            app.save = defaultSave();
            saveGame(app.save, app.storage);
            app.startBattle(1);
            app.toast('Progress reset');
          }
        }
      ]);
    },

    // Result & modal buttons
    'overlay:block': () => {}, // backdrop tap absorber (never falls through to gameplay)
    'result:double': () => {
      const r = app.result;
      if (!r || r.doubled || r.spinning) return;
      r.spinning = true;
      r.spin = 0;
      SFX.wheel();
    },
    'result:next': () => {
      const r = app.result;
      if (!r) return;
      app.startBattle(r.win ? r.stage + 1 : r.stage);
    },
    'result:menu': () => {
      app.result = null;
      app.subTab = 'base';
      app.switchScreen('mobs');
    },
    'modal:btn': r => {
      const m = app.modal;
      if (!m) return;
      const btn = m.buttons[r.data];
      if (!btn) return;
      app.modal = null;
      if (typeof btn.fn === 'function') btn.fn();
    }
  };
}

