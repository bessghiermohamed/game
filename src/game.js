/* Core app: navigation, menus, economy, save, input, main loop */
(function () {
  'use strict';
  const C = EOD.COLORS, D = DRAW, B = BATTLE;
  const W = EOD.W, H = EOD.H;
  const CONTENT_TOP = 40, CONTENT_BOT = H - 48;
  const SCROLLABLE_SCREENS = new Set(['shop', 'daily', 'mobs', 'cards', 'levels', 'settings']);
  function dayStart(key) {
    const p = String(key || '').split('-').map(Number);
    return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
  }

  G.save = EOD.load();
  G.screen = 'battle';
  G.prevScreen = 'shop';
  G.prevTab = 'battle';
  G.subTab = 'base';
  G.selectedCard = 'health';
  G.selectedStage = G.save.stage;
  G.hits = [];
  G.scrollY = 0;
  G.maxScroll = 0;
  G.modal = null;
  G.toast = null;
  G.time = 0;
  G.wheel = null;
  G.result = null;
  G.scrollVel = 0;
  G.saveTimer = 0;
  G.resultHitStart = 0;
  G.modalHitStart = 0;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(vw / W, vh / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
    canvas.width = Math.round(W * dpr * scale);
    canvas.height = Math.round(H * dpr * scale);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    if (D.setBgScale) D.setBgScale(dpr * scale); // keep cached backgrounds sharp
  }
  window.addEventListener('resize', resize);
  resize();

  function toast(text) { G.toast = { text, life: 2.1 }; }
  window.toast = toast;
  function hit(x, y, w, h, fn) { G.hits.push({ x, y, w, h, fn }); }
  function modal(title, text, buttons) { G.modal = { title, text, buttons }; G.hits = []; }

  function navActive() {
    if (G.screen === 'shop' || G.screen === 'daily') return 'shop';
    if (G.screen === 'mobs' || G.screen === 'evolution') return 'mobs';
    if (G.screen === 'cards') return 'cards';
    return 'battle';
  }
  function hasBottomNav() {
    return ['shop', 'daily', 'mobs', 'cards', 'levels', 'settings'].indexOf(G.screen) >= 0;
  }
  function switchScreen(name) {
    if (G.screen !== name) {
      G.scrollY = 0;
      G.scrollVel = 0;
      G.prevScreen = G.screen;
    }
    G.screen = name;
    G.modal = null;
    // Returning to a paused battle picks up card upgrades bought meanwhile.
    if (name === 'battle') B.refreshBonuses();
    SFX.click();
  }
  function notifDots() {
    const s = G.save;
    const canClaimDaily = EOD.DAILY_DEFS.some(d => !s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal);
    let upgradeable = false;
    for (const k in s.cards) {
      if (s.cards[k] && s.cards[k].owned && s.cards[k].level < EOD.CARD_MAX && s.cards[k].level * 20 <= s.gems) upgradeable = true;
    }
    return {
      shop: canClaimDaily,
      mobs: s.coins >= EOD.evolveCost(),
      cards: upgradeable,
      evolution: s.era < EOD.ERAS.length - 1
    };
  }

  /* ---------- SHARED WIDGETS ---------- */
  function panel(ctx, x, y, w, h, color, alpha) {
    D.brackets(ctx, x, y, w, h, color || C.blue, alpha == null ? 0.85 : alpha, 2.4);
  }

  function scrollStart(ctx, totalHeight) {
    G.maxScroll = Math.max(0, totalHeight - (CONTENT_BOT - CONTENT_TOP));
    G.scrollY = Math.max(0, Math.min(G.maxScroll, G.scrollY));
    ctx.save();
    ctx.beginPath(); ctx.rect(0, CONTENT_TOP, W, CONTENT_BOT - CONTENT_TOP); ctx.clip();
  }
  function scrollEnd(ctx) { ctx.restore(); }

  /* ---------- SHOP ---------- */
  function renderShop(ctx) {
    D.header(ctx, 'Shop', false);
    scrollStart(ctx, 640);
    const sy = -G.scrollY;

    // Daily gift streak
    panel(ctx, 12, 50 + sy, W - 24, 114);
    D.txt(ctx, 'Daily Reward', 22, 66 + sy, 14, C.blue, 'left', '700');
    const day = Math.max(1, ((G.save.dailyGiftStreak || 0) % 7) + 1);
    for (let i = 0; i < 7; i++) {
      const x = 18 + i * 47, y = 80 + sy;
      const active = i === day - 1, done = i < day - 1 && G.save.dailyGiftDay === EOD.todayKey();
      ctx.fillStyle = active ? '#E6EEFF' : '#F1F5FA';
      D.roundRectPath(ctx, x, y, 42, 44, 4); ctx.fill();
      D.sketchRoundRect(ctx, x, y, 42, 44, 4, active ? C.blue : C.pencil, 1.5, null, 900 + i, 0.5);
      D.txt(ctx, 'DAY ' + (i + 1), x + 21, y + 10, 8, active ? C.blue : C.pencilDark, 'center', '700');
      if (i % 2 === 0) D.iconCoin(ctx, x + 21, y + 29, 8); else D.iconGem(ctx, x + 21, y + 29, 8);
      if (done) D.txt(ctx, 'OK', x + 21, y + 40, 8, C.green, 'center', '700');
    }
    const canGift = G.save.dailyGiftDay !== EOD.todayKey();
    D.blueButton(ctx, 110, 132 + sy, 140, 26, canGift ? 'CLAIM REWARD' : 'CLAIMED TODAY',
      { size: 11, fill: canGift ? C.equipBlue : C.grey, border: canGift ? C.blueDark : C.pencilDark });
    if (canGift) hit(110, 132 + sy, 140, 26, () => {
      let streak = G.save.dailyGiftStreak || 0;
      // Skipping a whole day breaks the streak instead of growing it forever.
      const missedDay = G.save.dailyGiftDay &&
        Math.round((dayStart(EOD.todayKey()) - dayStart(G.save.dailyGiftDay)) / 86400000) > 1;
      if (missedDay) streak = 0;
      streak++;
      G.save.dailyGiftStreak = streak;
      G.save.dailyGiftDay = EOD.todayKey();
      const coins = 120 + streak * 40, gems = streak % 2 === 0 ? 15 : 5;
      G.save.coins += coins; G.save.gems += gems;
      G.save.stats.coinsCollected += coins;
      EOD.save(G.save);
      SFX.coin(); SFX.gem();
      toast('+' + coins + ' coins, +' + gems + ' gems!');
    });
    D.txt(ctx, 'Daily ' + Object.keys(G.save.dailyClaimed || {}).length + '/5', W - 26, 66 + sy, 11, C.ink, 'right', '700');

    // Lucky wheel
    panel(ctx, 12, 180 + sy, W - 24, 214);
    D.txt(ctx, 'Lucky Wheel', 22, 196 + sy, 14, C.blue, 'left', '700');
    const cx = 180, cy = 288 + sy, r = 72;
    const spin = G.wheel;
    const off = spin ? spin.angle : 0;
    for (let i = 0; i < 8; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI / 4 + off, a1 = a0 + Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#EDF3FF' : '#FFF7E0'; ctx.fill();
      ctx.strokeStyle = C.blueSoft; ctx.lineWidth = 1.4; ctx.stroke();
      const am = (a0 + a1) / 2;
      const pr = EOD.WHEEL_PRIZES[i];
      ctx.save(); ctx.translate(cx + Math.cos(am) * 46, cy + Math.sin(am) * 46); ctx.rotate(am + Math.PI / 2);
      if (pr.coins) D.iconCoin(ctx, 0, -5, 7); else if (pr.gems) D.iconGem(ctx, 0, -5, 7); else D.drawCardIcon(ctx, 'star', 0, -5, 12, C.purple);
      D.txt(ctx, pr.label.replace(/ \d+/, ''), 0, 9, 7, C.ink, 'center', '700');
      ctx.restore();
    }
    D.circle(ctx, cx, cy, r, C.blue, 2.5, null, 920);
    D.circle(ctx, cx, cy, 14, C.blue, 2, '#FFFFFF', 921);
    D.txt(ctx, 'SPIN', cx, cy + 0.5, 9, C.blue, 'center', '700');
    // pointer
    D.poly(ctx, [[cx, cy - r - 10], [cx - 7, cy - r - 2], [cx + 7, cy - r - 2]], C.red, 2, 922, 0.3, true);
    const freeSpin = G.save.wheelDay !== EOD.todayKey();
    D.blueButton(ctx, 104, 372 + sy, 152, 28, spin ? 'SPINNING...' : (freeSpin ? 'FREE SPIN' : 'SPIN 100 GEMS'),
      { size: 12, fill: freeSpin ? C.equipBlue : C.purple, border: freeSpin ? C.blueDark : C.purpleDark });
    if (!spin) hit(104, 372 + sy, 152, 28, () => {
      if (!freeSpin && G.save.gems < 100) { toast('Need 100 gems'); SFX.error(); return; }
      if (!freeSpin) G.save.gems -= 100;
      const prizeIndex = Math.floor(Math.random() * 8);
      // Grant atomically at spin start and persist BEFORE animation begins, so closing the app mid-spin
      // never loses gems or duplicates the free daily spin.
      grantWheelPrize(prizeIndex);
      G.save.wheelDay = EOD.todayKey();
      EOD.save(G.save);
      // target angle so chosen prize lands at top (-PI/2)
      const target = -(prizeIndex + 0.5) * Math.PI / 4 + Math.PI * 2 * 5;
      G.wheel = { angle: 0, start: 0, target, t: 0, dur: 2.6, prize: prizeIndex, granted: true };
      SFX.click();
    });

    // Offers / tasks
    panel(ctx, 12, 412 + sy, W - 24, 186);
    D.txt(ctx, 'Daily Tasks', 22, 428 + sy, 14, C.blue, 'left', '700');
    D.blueButton(ctx, 218, 415 + sy, 112, 26, 'Daily ' + Object.keys(G.save.dailyClaimed || {}).length + '/5',
      { size: 11, fill: C.teal, border: C.tealDark });
    hit(218, 415 + sy, 112, 26, () => switchScreen('daily'));

    // Card pack offer
    D.roundRectPath(ctx, 20, 448 + sy, W - 40, 46, 5); ctx.fillStyle = '#EEF4FF'; ctx.fill();
    D.drawCardIcon(ctx, 'star', 44, 471 + sy, 26, C.purple);
    D.txt(ctx, 'Special Card Pack', 66, 462 + sy, 12, C.ink, 'left', '700');
    D.txt(ctx, 'Upgrade a random card', 66, 480 + sy, 10, C.pencilDark, 'left', '600');
    D.coinButton(ctx, W - 84, 471 + sy, 72, 28, 500, { size: 12 });
    hit(W - 88, 457 + sy, 84, 30, () => {
      if (G.save.coins < 500) { toast('Need 500 coins'); SFX.error(); return; }
      G.save.coins -= 500;
      const owned = Object.keys(G.save.cards).filter(k => G.save.cards[k] && G.save.cards[k].owned && G.save.cards[k].level < EOD.CARD_MAX);
      if (owned.length) {
        const k = owned[Math.floor(Math.random() * owned.length)];
        G.save.cards[k].level++;
        toast(EOD.CARD_BY_ID[k].name + ' upgraded to Lv.' + G.save.cards[k].level + '!');
      } else toast('All cards maxed! +20 gems');
      G.save.gems += owned.length ? 0 : 20;
      EOD.save(G.save); SFX.upgrade();
    });

    // Win achievement gems
    const achClaimed = !!G.save.gemAch;
    D.roundRectPath(ctx, 20, 504 + sy, W - 40, 46, 5); ctx.fillStyle = '#F5EEFF'; ctx.fill();
    D.iconGem(ctx, 44, 527 + sy, 11);
    D.txt(ctx, 'Warrior Achievement', 66, 518 + sy, 12, C.ink, 'left', '700');
    D.txt(ctx, 'Win 3 battles  (' + Math.min(3, G.save.stats.wins) + '/3)', 66, 536 + sy, 10, C.pencilDark, 'left', '600');
    D.blueButton(ctx, W - 104, 513 + sy, 84, 28, achClaimed ? 'DONE' : '25 GEMS',
      { size: 10, fill: achClaimed ? C.grey : C.purple, border: achClaimed ? C.pencilDark : C.purpleDark });
    if (!achClaimed) hit(W - 104, 513 + sy, 84, 28, () => {
      if (G.save.stats.wins < 3) { toast('Win 3 battles to claim'); SFX.error(); return; }
      G.save.gemAch = true; G.save.gems += 25; EOD.save(G.save); SFX.gem(); toast('+25 gems!');
    });
    D.txt(ctx, 'All rewards are free & offline', W / 2, 566 + sy, 10, C.pencilDark, 'center', '600');
    scrollEnd(ctx);
    if (hasBottomNav()) D.bottomNav(ctx, navActive(), notifDots());
  }

  /* ---------- DAILY TASKS ---------- */
  function renderDaily(ctx) {
    D.header(ctx, 'Daily Tasks', true);
    hit(4, 0, 30, 40, () => switchScreen('shop'));
    scrollStart(ctx, 560);
    const sy = -G.scrollY;
    D.txt(ctx, 'Complete tasks to earn coins & gems', W / 2, 62 + sy, 12, C.pencilDark, 'center', '600');
    EOD.DAILY_DEFS.forEach((def, i) => {
      const y = 82 + i * 92 + sy;
      panel(ctx, 14, y, W - 28, 80);
      D.txt(ctx, def.name, 26, y + 20, 13, C.ink, 'left', '700');
      const prog = Math.min(def.goal, G.save.daily[def.id] || 0);
      D.txt(ctx, Math.floor(prog) + '/' + def.goal, W - 26, y + 20, 12, C.blue, 'right', '700');
      ctx.fillStyle = '#E6EDF6'; ctx.fillRect(26, y + 38, W - 52, 8);
      ctx.fillStyle = C.blue; ctx.fillRect(26, y + 38, (W - 52) * (prog / def.goal), 8);
      D.iconCoin(ctx, 36, y + 61, 7); D.txt(ctx, def.reward.coins, 48, y + 61, 11, C.ink, 'left', '700');
      D.iconGem(ctx, 108, y + 61, 7); D.txt(ctx, def.reward.gems, 120, y + 61, 11, C.ink, 'left', '700');
      const claimed = !!G.save.dailyClaimed[def.id];
      const ready = prog >= def.goal && !claimed;
      D.blueButton(ctx, W - 106, y + 47, 80, 26, claimed ? 'DONE' : 'CLAIM',
        { size: 11, fill: claimed ? C.grey : (ready ? C.green : C.blueSoft), border: claimed ? C.pencilDark : C.blueDark });
      if (ready) hit(W - 106, y + 47, 80, 26, () => {
        G.save.coins += def.reward.coins; G.save.gems += def.reward.gems;
        G.save.stats.coinsCollected += def.reward.coins;
        G.save.dailyClaimed[def.id] = true;
        EOD.save(G.save); SFX.coin(); SFX.gem(); toast('Reward claimed!');
      });
    });
    scrollEnd(ctx);
    D.bottomNav(ctx, 'shop', notifDots());
  }

  /* ---------- MOBS TABS: BASE | MOBS | EVOLUTION ---------- */
  function renderSubTabs(ctx) {
    const y = 46, h = 30, seg = (W - 24) / 3;
    ctx.fillStyle = C.tealDark;
    ctx.fillRect(12, y, W - 24, h);
    ['base', 'mobs', 'evolution'].forEach((id, i) => {
      const x = 12 + i * seg;
      if (G.subTab === id) { ctx.fillStyle = C.tealLight; ctx.fillRect(x, y, seg, h); }
      D.txt(ctx, id === 'base' ? 'Base' : (id === 'mobs' ? 'Mobs' : 'Evolution'),
        x + seg / 2, y + h / 2, 13, '#FFFFFF', 'center', G.subTab === id ? '700' : '600');
      hit(x, y, seg, h, () => { G.subTab = id; SFX.click(); });
    });
  }

  function renderBase(ctx, sy) {
    const s = G.save;
    const spDef = EOD.BASE_UPGRADES.find(u => u.id === 'spawnLvl');
    const spLvl = Math.min(spDef.max, s.base.spawnLvl || 0);
    D.txt(ctx, 'Spawn units lvl ' + spLvl + '/' + spDef.max, 20, 96 + sy, 12, C.blue, 'left', '700');
    D.txt(ctx, 'Coins x' + (1 + (s.base.coinBoost || 0) * 0.1).toFixed(1), W - 20, 96 + sy, 12, C.goldDark, 'right', '700');
    EOD.BASE_UPGRADES.forEach((u, i) => {
      const y = 110 + i * 74 + sy;
      panel(ctx, 12, y, W - 24, 66, C.pencilDark, 0.55);
      const lvl = s.base[u.id] || 0;
      D.drawCardIcon(ctx, u.icon, 40, y + 33, 32, C.blue);
      D.txt(ctx, u.name, 64, y + 18, 12, C.ink, 'left', '700');
      D.txt(ctx, u.desc, 64, y + 35, 9.5, C.pencilDark, 'left', '600');
      D.txt(ctx, 'LV ' + lvl, 64, y + 52, 10, C.blue, 'left', '700');
      const cost = EOD.upgradeCost(u.id);
      const maxed = lvl >= u.max;
      D.coinButton(ctx, W - 94, y + 19, 82, 28, maxed ? 'MAX' : cost,
        { size: 12, fill: !maxed && s.coins >= cost ? C.equipBlue : C.grey, border: C.blueDark });
      if (!maxed) hit(W - 96, y + 19, 86, 28, () => {
        if (s.coins < cost) { toast('Not enough coins'); SFX.error(); return; }
        s.coins -= cost; s.base[u.id] = lvl + 1;
        EOD.save(s); SFX.upgrade(); toast(u.name + ' Lv.' + (lvl + 1));
      });
    });
    return 110 + EOD.BASE_UPGRADES.length * 74 + 20;
  }

  function renderMobs(ctx, sy) {
    D.txt(ctx, 'Tap a warrior to equip (max 3) or unlock', W / 2, 94 + sy, 11, C.pencilDark, 'center', '600');
    EOD.UNITS.forEach((u, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 14 + col * 114, y = 108 + row * 138 + sy;
      const eraLocked = u.era > G.save.era;
      const owned = G.save.mobs.indexOf(u.id) >= 0;
      const inDeck = G.save.deck.indexOf(u.id) >= 0;
      D.txt(ctx, u.name, x + 50, y + 8, 10, eraLocked ? C.grey : C.ink, 'center', '700');
      const cardY = y + 18, cw = 100, ch = 84;
      ctx.fillStyle = eraLocked ? '#EEF1F5' : (owned ? '#FFFFFF' : '#F7F9FC');
      D.roundRectPath(ctx, x, cardY, cw, ch, 7); ctx.fill();
      if (eraLocked) {
        D.brackets(ctx, x, cardY, cw, ch, C.grey, 0.75, 2);
        D.txt(ctx, 'EVOLVE', x + cw / 2, cardY + 42, 11, C.grey, 'center', '700');
      } else {
        D.sketchRoundRect(ctx, x, cardY, cw, ch, 7, inDeck ? C.blue : C.pencilDark, inDeck ? 2.4 : 1.6, null, 1000 + i, 0.8);
        D.drawStickman(ctx, x + cw / 2, cardY + ch - 8, {
          color: inDeck ? C.blue : '#6E7E96', facing: 1,
          size: Math.min(1.1, 0.74 + u.size * 0.14), weapon: u.weapon,
          shield: u.weapon === 'sword', accent: u.id === 'cart' ? '#E95AA8' : (u.id === 'janitor' ? C.red : null),
          flying: !!u.flying, action: 'attack', attackT: 0.42, phase: 0
        });
      }
      if (!owned && !eraLocked) {
        D.iconCoin(ctx, x + cw / 2 - 16, cardY + ch - 10, 7);
        D.txt(ctx, EOD.fmt(u.unlock), x + cw / 2 - 4, cardY + ch - 10, 11, C.goldDark, 'left', '700');
      } else if (owned) {
        D.txt(ctx, inDeck ? 'Equipped' : 'Equip', x + cw / 2, y + 118, 11, inDeck ? C.blue : C.pencilDark, 'center', '700');
      }
      if (!eraLocked) hit(x, cardY, cw, ch + 24, () => {
        if (!owned) {
          if (G.save.coins < u.unlock) { toast('Need ' + EOD.fmt(u.unlock) + ' coins'); SFX.error(); return; }
          G.save.coins -= u.unlock; G.save.mobs.push(u.id);
          if (G.save.deck.length < 3) G.save.deck.push(u.id);
          EOD.save(G.save); SFX.upgrade(); toast(u.name + ' unlocked!');
        } else {
          const idx = G.save.deck.indexOf(u.id);
          if (idx >= 0) {
            if (G.save.deck.length <= 1) { toast('Keep at least 1 warrior'); SFX.error(); return; }
            G.save.deck.splice(idx, 1);
          } else {
            if (G.save.deck.length >= 3) G.save.deck.shift();
            G.save.deck.push(u.id);
          }
          EOD.save(G.save); SFX.click();
        }
      });
    });
    return 108 + 4 * 138 + 16;
  }

  function renderEvolution(ctx, sy) {
    const s = G.save;
    const era = EOD.ERAS[Math.min(s.era, 4)];
    const next = EOD.ERAS[Math.min(s.era + 1, 4)];
    const cy = 96 + sy;
    D.txt(ctx, era.title, W / 2, cy, 24, C.ink, 'center', '600');
    D.txt(ctx, 'Difficulty x ' + EOD.difficultyMult(), W / 2, cy + 30, 13, C.ink, 'center', '600');
    // current era unit -> DNA -> next era unit
    const yFig = cy + 120;
    const curUnit = EOD.UNITS[Math.min(1 + s.era * 2, EOD.UNITS.length - 1)];
    const nxtUnit = EOD.UNITS[Math.min(3 + s.era * 2, EOD.UNITS.length - 1)];
    D.drawStickman(ctx, 66, yFig, { color: C.blue, size: 1.25, facing: 1, weapon: curUnit.weapon, action: 'attack', attackT: 0.5, phase: 0, accent: C.red });
    D.drawNavIcon(ctx, 'mobs', 180, yFig - 42, 34, C.blue);
    D.line(ctx, 112, yFig - 42, 152, yFig - 42, C.blue, 2, 1101, 0.5);
    D.poly(ctx, [[146, yFig - 47], [154, yFig - 42], [146, yFig - 37]], C.blue, 2, 1102, 0.3);
    D.line(ctx, 208, yFig - 42, 248, yFig - 42, C.blue, 2, 1103, 0.5);
    D.poly(ctx, [[242, yFig - 47], [250, yFig - 42], [242, yFig - 37]], C.blue, 2, 1104, 0.3);
    D.drawStickman(ctx, 294, yFig, { color: C.blue, size: 1.25, facing: -1, weapon: nxtUnit.weapon, flying: !!nxtUnit.flying, action: 'attack', attackT: 0.5, phase: 0 });
    D.txt(ctx, era.name, 66, yFig + 20, 11, C.ink, 'center', '600');
    D.txt(ctx, next.name, 294, yFig + 20, 11, C.ink, 'center', '600');
    D.txt(ctx, 'Evolve to unlock better units!', W / 2, yFig + 62, 12, C.ink, 'center', '600');
    D.txt(ctx, 'Evolving will reset your progress', W / 2, yFig + 80, 12, C.ink, 'center', '600');

    if (s.era >= 4) {
      D.blueButton(ctx, 88, yFig + 112, 184, 44, 'MAX EVOLUTION', { size: 15, fill: C.purple, border: C.purpleDark });
      D.txt(ctx, 'Endless difficulty: x' + EOD.difficultyMult(), W / 2, yFig + 174, 11, C.pencilDark, 'center', '600');
    } else {
      const cost = EOD.evolveCost();
      const nextDiff = (EOD.difficultyMult() * 1.73).toFixed(2);
      D.coinButton(ctx, 88, yFig + 112, 184, 44, cost, { size: 17 });
      hit(88, yFig + 112, 184, 44, () => {
        modal('EVOLVE?', 'Evolve to ' + next.name + '?\nEnemy difficulty & your army power x' + nextDiff + '\nCoins, upgrades, Mobs & Cards reset.', [
          { label: 'CANCEL', fn: () => { G.modal = null; SFX.click(); } },
          { label: 'EVOLVE', fn: () => doEvolve(cost) }
        ]);
      });
    }
    return yFig + 210;
  }

  function doEvolve(cost) {
    const s = G.save;
    if (s.coins < cost) { G.modal = null; toast('Need ' + EOD.fmt(cost) + ' coins'); SFX.error(); return; }
    s.coins -= cost;
    s.era = Math.min(4, s.era + 1);
    s.evolution++;
    s.stage = (s.era) * 6 + 1;
    s.base = {};
    // Grant current-era warriors first (true to "Evolve to unlock better units"), then lower eras as filler
    const pool = EOD.UNITS.filter(u => u.era <= s.era)
      .slice()
      .sort((a, b) => (b.era - a.era) || (a.unlock - b.unlock));
    const picked = [];
    for (const u of pool) {
      if (picked.length >= 4) break;
      picked.push(u.id);
    }
    for (const id of EOD.STARTER_MOBS) {
      if (picked.length >= 3) break;
      if (picked.indexOf(id) < 0) picked.push(id);
    }
    s.mobs = picked.slice();
    s.deck = picked.slice(0, 3);
    s.cards = { health: { owned: true, level: 1, equipped: true }, damage: { owned: true, level: 1, equipped: true } };
    s.slots = ['health', 'damage', null, null];
    s.slotUnlocks = 2;
    s.meat = 4;
    EOD.save(s);
    G.modal = null;
    SFX.upgrade();
    toast('Evolved to ' + EOD.ERAS[s.era].name + '!');
    B.start(s.stage);
  }

  function renderMobsScreen(ctx) {
    D.header(ctx, 'Mobs', true);
    hit(4, 0, 30, 40, () => switchScreen('battle'));
    renderSubTabs(ctx);
    scrollStart(ctx, 900);
    const sy = -G.scrollY;
    let total = 0;
    if (G.subTab === 'base') total = renderBase(ctx, sy);
    else if (G.subTab === 'mobs') total = renderMobs(ctx, sy);
    else total = renderEvolution(ctx, sy);
    scrollEnd(ctx);
    // fake total for scroll
    G.maxScroll = Math.max(0, total - (CONTENT_BOT - 78));
    D.bottomNav(ctx, 'mobs', notifDots());
  }

  /* ---------- CARDS ---------- */
  function renderCards(ctx) {
    D.header(ctx, 'Cards', true);
    hit(4, 0, 30, 40, () => switchScreen('battle'));
    scrollStart(ctx, 760);
    const sy = -G.scrollY;
    const s = G.save;
    // 4 equip slots
    for (let i = 0; i < 4; i++) {
      const x = 18 + i * 86, y = 54 + sy;
      const cid = s.slots[i];
      if (i >= (s.slotUnlocks || 2)) {
        ctx.fillStyle = '#F7F3E6';
        D.roundRectPath(ctx, x, y, 70, 70, 7); ctx.fill();
        D.brackets(ctx, x, y, 70, 70, '#D9B87A', 0.8, 2.2);
        D.drawCardIcon(ctx, 'up', x + 35, y + 30, 22, '#D9B87A');
        const cost = i === 2 ? 500 : 1000;
        D.iconGem(ctx, x + 26, y + 56, 7);
        D.txt(ctx, String(cost), x + 36, y + 56, 11, C.red, 'left', '700');
        hit(x, y, 70, 70, () => {
          if (s.gems < cost) { toast('Need ' + cost + ' gems'); SFX.error(); return; }
          s.gems -= cost; s.slotUnlocks = Math.max(s.slotUnlocks || 2, i + 1);
          EOD.save(s); SFX.gem(); toast('Card slot unlocked!');
        });
      } else if (!cid) {
        ctx.fillStyle = '#F7F9FC';
        D.roundRectPath(ctx, x, y, 70, 70, 7); ctx.fill();
        D.brackets(ctx, x, y, 70, 70, C.blue, 0.6, 2);
        D.drawCardIcon(ctx, 'up', x + 35, y + 35, 22, C.blueSoft);
      } else {
        const def = EOD.CARD_BY_ID[cid];
        ctx.fillStyle = '#FFFFFF';
        D.roundRectPath(ctx, x, y, 70, 70, 7); ctx.fill();
        D.sketchRoundRect(ctx, x, y, 70, 70, 7, C.blue, 2.2, null, 1200 + i, 0.7);
        D.drawCardIcon(ctx, def.icon, x + 35, y + 34, 38, def.color);
        // X button
        D.circle(ctx, x + 64, y + 8, 10, C.blue, 1.8, '#E8F0FF', 1210 + i);
        D.line(ctx, x + 60, y + 4, x + 68, y + 12, C.blue, 2, 1211 + i, 0.2);
        D.line(ctx, x + 68, y + 4, x + 60, y + 12, C.blue, 2, 1212 + i, 0.2);
        hit(x + 54, y - 2, 20, 20, () => {
          s.slots[i] = null; EOD.save(s); SFX.click();
        });
        hit(x, y + 18, 54, 52, () => { G.selectedCard = cid; SFX.click(); });
      }
    }
    // detail panel
    const def = EOD.CARD_BY_ID[G.selectedCard];
    const inst = s.cards[def.id] || { owned: false, level: 1 };
    const py = 140 + sy;
    panel(ctx, 12, py, W - 24, 96);
    D.circle(ctx, 28, py + 26, 8, C.blue, 1.6, '#FFFFFF', 1220);
    D.txt(ctx, def.name, 44, py + 26, 17, C.blue, 'left', '700');
    D.txt(ctx, def.format(inst.level * def.perLevel), 24, py + 50, 11, C.ink, 'left', '600');
    D.txt(ctx, 'Level ' + inst.level, W - 26, py + 26, 12, C.ink, 'right', '700');
    D.txt(ctx, inst.level >= EOD.CARD_MAX ? 'Max level' : 'Upgrade', 24, py + 72, 10, C.pencilDark, 'left', '600');
    ctx.fillStyle = C.ink; ctx.fillRect(76, py + 72, 118, 2);
    if (inst.level < EOD.CARD_MAX) {
      D.txt(ctx, '+' + (inst.level * def.perLevel) + '  →  +' + ((inst.level + 1) * def.perLevel), 198, py + 72, 11, C.green, 'left', '700');
    }
    const upCost = inst.level * 20;
    D.purpleUpgradeButton(ctx, W - 92, py + 58, 78, 34, upCost);
    if (inst.owned && inst.level < EOD.CARD_MAX) hit(W - 92, py + 58, 78, 34, () => {
      if (inst.level >= EOD.CARD_MAX) { toast('Max level'); return; }
      if (s.gems < upCost) { toast('Need ' + upCost + ' gems'); SFX.error(); return; }
      s.gems -= upCost; inst.level++; EOD.save(s); SFX.upgrade(); toast(def.name + ' Lv.' + inst.level);
    });
    // card grid
    EOD.CARD_DEFS.forEach((c, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 18 + col * 112, y = 250 + row * 150 + sy;
      const ci = s.cards[c.id] || { owned: false, level: 1 };
      const equipped = s.slots.indexOf(c.id) >= 0;
      ctx.fillStyle = ci.owned ? '#FFFFFF' : '#EFF2F6';
      D.roundRectPath(ctx, x, y, 96, 88, 7); ctx.fill();
      if (ci.owned) D.sketchRoundRect(ctx, x, y, 96, 88, 7, C.blue, 2, null, 1240 + i, 0.7);
      else D.brackets(ctx, x, y, 96, 88, C.grey, 0.7, 2);
      D.drawCardIcon(ctx, c.icon, x + 48, y + 42, 46, ci.owned ? c.color : C.grey);
      if (ci.owned) hit(x, y, 96, 88, () => { G.selectedCard = c.id; SFX.click(); });
      if (equipped) {
        D.circle(ctx, x + 88, y + 82, 10, C.blue, 1.5, C.blue, 1250 + i);
        D.poly(ctx, [[x + 83, y + 82], [x + 87, y + 86], [x + 93, y + 78]], '#FFFFFF', 2, 1251 + i, 0.2);
        if (ci.level < EOD.CARD_MAX && s.gems >= ci.level * 20) D.drawCardIcon(ctx, 'up', x + 88, y + 10, 18, C.green);
        D.txt(ctx, 'Equipped', x + 48, y + 104, 11, C.blue, 'center', '700');
      } else if (ci.owned) {
        D.blueButton(ctx, x + 8, y + 96, 80, 26, 'Equip', { size: 12 });
        hit(x + 8, y + 96, 80, 26, () => {
          const free = s.slots.indexOf(null);
          if (free < 0) { toast('All card slots are full'); SFX.error(); return; }
          s.slots[free] = c.id; G.selectedCard = c.id; EOD.save(s); SFX.click();
        });
      } else {
        D.iconGem(ctx, x + 36, y + 104, 7);
        D.txt(ctx, '50', x + 48, y + 104, 12, C.red, 'left', '700');
        hit(x, y, 96, 88, () => {
          if (s.gems < 50) { toast('Need 50 gems'); SFX.error(); return; }
          s.gems -= 50; s.cards[c.id] = { owned: true, level: 1, equipped: false };
          G.selectedCard = c.id; EOD.save(s); SFX.gem(); toast(c.name + ' card unlocked!');
        });
      }
    });
    scrollEnd(ctx);
    D.bottomNav(ctx, 'cards', notifDots());
  }

  /* ---------- LEVELS ---------- */
  function renderLevels(ctx) {
    D.header(ctx, 'Levels', true);
    hit(4, 0, 30, 40, () => switchScreen('battle'));
    scrollStart(ctx, 30 + 30 * 58);
    const sy = -G.scrollY;
    const maxStage = Math.min(30, G.save.stage + 1);
    for (let st = 1; st <= 30; st++) {
      const era = EOD.eraForStage(st);
      const y = 50 + (st - 1) * 54 + sy;
      const unlocked = st <= maxStage;
      const boss = st % 5 === 0;
      ctx.fillStyle = st === G.selectedStage ? '#E6EEFF' : '#FFFFFF';
      D.roundRectPath(ctx, 12, y, W - 24, 46, 6); ctx.fill();
      D.sketchRoundRect(ctx, 12, y, W - 24, 46, 6, unlocked ? (st === G.selectedStage ? C.blue : C.pencilDark) : C.grey, 1.6, null, 1300 + st, 0.6);
      D.txt(ctx, 'Stage ' + st, 26, y + 16, 13, unlocked ? C.ink : C.grey, 'left', '700');
      D.txt(ctx, era.name + (boss ? '  •  BOSS' : ''), 26, y + 34, 10, boss ? C.red : C.pencilDark, 'left', '600');
      if (unlocked) {
        D.blueButton(ctx, W - 92, y + 9, 70, 28, 'PLAY', { size: 11 });
        hit(W - 92, y + 9, 70, 28, () => { G.selectedStage = st; B.start(st); });
      } else {
        D.txt(ctx, 'LOCKED', W - 30, y + 23, 10, C.grey, 'right', '700');
      }
    }
    scrollEnd(ctx);
    D.bottomNav(ctx, 'battle', notifDots());
  }

  /* ---------- SETTINGS ---------- */
  function renderSettings(ctx) {
    D.header(ctx, 'Settings', true);
    hit(4, 0, 30, 40, () => switchScreen(G.prevScreen === 'settings' ? 'battle' : G.prevScreen));
    scrollStart(ctx, 700);
    const sy = -G.scrollY;
    const opts = [
      { key: 'sfx', label: 'Sound Effects' },
      { key: 'music', label: 'Background Music' },
      { key: 'shake', label: 'Screen Shake' },
      { key: 'tutorial', label: 'Battle Hints' }
    ];
    opts.forEach((o, i) => {
      const y = 58 + i * 54 + sy;
      panel(ctx, 14, y, W - 28, 44, C.pencilDark, 0.5);
      D.txt(ctx, o.label, 28, y + 22, 13, C.ink, 'left', '700');
      const on = !!G.save.settings[o.key];
      D.blueButton(ctx, W - 86, y + 8, 62, 28, on ? 'ON' : 'OFF', { size: 12, fill: on ? C.green : C.grey, border: on ? '#2A8A26' : C.pencilDark });
      hit(W - 86, y + 8, 62, 28, () => {
        G.save.settings[o.key] = !on;
        EOD.save(G.save);
        SFX.click();
        SFX.syncMusic();
      });
    });
    const y = 286 + sy;
    panel(ctx, 14, y, W - 28, 168);
    D.txt(ctx, 'Your Progress', 28, y + 22, 14, C.blue, 'left', '700');
    const rows = [
      ['Coins Collected', EOD.fmt(G.save.stats.coinsCollected)],
      ['Battles Won', String(G.save.stats.wins)],
      ['Enemies Defeated', EOD.fmt(G.save.stats.kills)],
      ['Best Stage', String(G.save.stats.bestStage)],
      ['Evolution Level', String(G.save.evolution) + '  (x' + EOD.difficultyMult() + ')']
    ];
    rows.forEach((r, i) => {
      D.txt(ctx, r[0], 28, y + 48 + i * 24, 11, C.pencilDark, 'left', '600');
      D.txt(ctx, r[1], W - 28, y + 48 + i * 24, 11, C.ink, 'right', '700');
    });
    const hy = 470 + sy;
    panel(ctx, 14, hy, W - 28, 104);
    D.txt(ctx, 'How to Play', 28, hy + 20, 14, C.blue, 'left', '700');
    D.txt(ctx, 'Tap unit cards to spend Meat and summon', 28, hy + 42, 10, C.ink, 'left', '600');
    D.txt(ctx, 'warriors. Charge the Super wheel to use', 28, hy + 58, 10, C.ink, 'left', '600');
    D.txt(ctx, 'powers & Clone. Destroy the enemy base!', 28, hy + 74, 10, C.ink, 'left', '600');
    D.blueButton(ctx, 88, 592 + sy, 184, 34, 'RESET PROGRESS', { size: 12, fill: C.red, border: '#A82B1E' });
    hit(88, 592 + sy, 184, 34, () => {
      modal('RESET PROGRESS?', 'This will permanently erase your local save data and start over.', [
        { label: 'CANCEL', fn: () => { G.modal = null; } },
        { label: 'RESET', fn: () => {
          try { localStorage.removeItem(EOD.SAVE_KEY); } catch (e) {}
          G.save = EOD.defaultSave();
          EOD.save(G.save);
          G.modal = null; B.start(1); toast('Progress reset');
        } }
      ]);
    });
    scrollEnd(ctx);
    D.bottomNav(ctx, 'battle', notifDots());
  }

  /* ---------- RESULT ---------- */
  function renderResult(ctx) {
    const r = G.result;
    ctx.fillStyle = 'rgba(12,40,48,0.55)';
    ctx.fillRect(0, 0, W, H);
    const y = 150;
    ctx.fillStyle = '#FFFFFF';
    D.roundRectPath(ctx, 24, y, W - 48, 326, 10); ctx.fill();
    panel(ctx, 24, y, W - 48, 326);
    D.txt(ctx, r.win ? 'VICTORY!' : 'DEFEAT', W / 2, y + 42, 28, r.win ? C.blue : C.red, 'center', '700');
    D.txt(ctx, 'Stage ' + r.stage, W / 2, y + 74, 13, C.pencilDark, 'center', '600');
    D.iconCoin(ctx, 118, y + 126, 15);
    D.txt(ctx, '+' + EOD.fmt(r.reward), 142, y + 126, 20, C.goldDark, 'left', '700');
    if (r.gems > 0) {
      D.iconGem(ctx, 140, y + 160, 12);
      D.txt(ctx, '+' + r.gems, 158, y + 160, 16, C.purple, 'left', '700');
    }
    // double reward button
    const dblLabel = r.doubled ? 'REWARD DOUBLED!' : (r.spinning ? 'SPINNING...' : 'DOUBLE REWARD');
    D.blueButton(ctx, 64, y + 188, W - 128, 40, dblLabel,
      { size: 14, fill: r.doubled ? C.green : C.purple, border: r.doubled ? '#2A8A26' : C.purpleDark });
    if (!r.doubled && !r.spinning) hit(64, y + 188, W - 128, 40, () => {
      r.spinning = true; r.spin = 0; SFX.wheel();
    });
    D.blueButton(ctx, 64, y + 242, W - 128, 36, r.win ? 'NEXT STAGE' : 'RETRY',
      { size: 14, fill: C.equipBlue, border: C.blueDark });
    hit(64, y + 242, W - 128, 36, () => { B.start(r.win ? r.stage + 1 : r.stage); });
    D.blueButton(ctx, 64, y + 286, W - 128, 30, 'MENU', { size: 12, fill: C.teal, border: C.tealDark });
    hit(64, y + 286, W - 128, 30, () => { G.result = null; switchScreen('mobs'); G.subTab = 'base'; });
  }

  /* ---------- MODAL / TOAST ---------- */
  function renderModal(ctx) {
    const m = G.modal;
    if (!m) return;
    G.modalHitStart = G.hits.length; // hits registered from here on belong to the modal
    ctx.fillStyle = 'rgba(10,30,40,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    D.roundRectPath(ctx, 28, 210, W - 56, 210, 10); ctx.fill();
    panel(ctx, 28, 210, W - 56, 210);
    D.txt(ctx, m.title, W / 2, 246, 20, C.blue, 'center', '700');
    const lines = String(m.text).split('\n');
    lines.forEach((ln, i) => D.txt(ctx, ln, W / 2, 286 + i * 22, 12, C.ink, 'center', '600'));
    const bw = (W - 92) / 2;
    m.buttons.forEach((btn, i) => {
      const bx = 42 + i * (bw + 8);
      D.blueButton(ctx, bx, 370, bw, 34, btn.label, { size: 12, fill: i === 0 ? C.grey : C.equipBlue, border: i === 0 ? C.pencilDark : C.blueDark });
      hit(bx, 370, bw, 34, btn.fn);
    });
  }

  function renderToast(ctx) {
    if (!G.toast || G.toast.life <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, G.toast.life * 2);
    ctx.fillStyle = '#253544';
    D.roundRectPath(ctx, 32, H - 128, W - 64, 34, 8); ctx.fill();
    D.txt(ctx, G.toast.text, W / 2, H - 111, 12, '#FFFFFF', 'center', '700');
    ctx.restore();
  }

  function grantWheelPrize(prizeIndex) {
    const pr = EOD.WHEEL_PRIZES[prizeIndex];
    if (!pr) return;
    if (pr.coins) { G.save.coins += pr.coins; G.save.stats.coinsCollected += pr.coins; }
    if (pr.gems) G.save.gems += pr.gems;
    if (pr.card) {
      const owned = Object.keys(G.save.cards).filter(k =>
        G.save.cards[k] && G.save.cards[k].owned && G.save.cards[k].level < EOD.CARD_MAX);
      if (owned.length) {
        const k = owned[Math.floor(Math.random() * owned.length)];
        G.save.cards[k].level = Math.min(EOD.CARD_MAX, G.save.cards[k].level + 1);
      } else {
        // All cards maxed: compensate with gems instead of exceeding the level cap
        G.save.gems += 20;
      }
    }
  }

  /* ---------- UPDATE ---------- */
  function update(dt) {
    G.time += dt;
    if (G.toast) G.toast.life -= dt;
    // Scroll momentum after a flick (decays per fixed step, stops at bounds).
    if (!ptr && Math.abs(G.scrollVel) > 0.4 && SCROLLABLE_SCREENS.has(G.screen) && !G.result) {
      G.scrollY = Math.max(0, Math.min(G.maxScroll, G.scrollY + G.scrollVel));
      G.scrollVel *= 0.92;
      if (G.scrollY <= 0 || G.scrollY >= G.maxScroll) G.scrollVel = 0;
    }
    if (G.screen === 'battle' && !G.result && !G.modal) B.update(dt);
    // Single periodic autosave (every 5s) so a crash/kill never loses recent progress.
    G.saveTimer = (G.saveTimer || 0) + dt;
    if (G.saveTimer >= 5) { G.saveTimer = 0; EOD.save(G.save); }
    if (G.wheel) {
      const w = G.wheel;
      w.t += dt;
      const p = Math.min(1, w.t / w.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      w.angle = w.target * ease;
      if (Math.random() < 0.2) SFX.wheel();
      if (p >= 1) {
        const pr = EOD.WHEEL_PRIZES[w.prize];
        // Prize was already granted & saved at spin start; never grant twice here.
        if (pr) {
          EOD.save(G.save);
          SFX.coin(); SFX.gem();
          toast('Won: ' + pr.label + '!');
        }
        G.wheel = null;
      }
    }
    if (G.result && G.result.spinning) {
      G.result.spin += dt;
      if (G.result.spin >= 1.2) {
        G.result.spinning = false;
        G.result.doubled = true;
        const bonus = G.result.reward;
        G.save.coins += bonus;
        G.save.stats.coinsCollected += bonus;
        G.save.daily.coins = (G.save.daily.coins || 0) + bonus;
        EOD.save(G.save);
        SFX.win();
        toast('+' + EOD.fmt(bonus) + ' bonus coins!');
      }
    }
  }

  /* ---------- RENDER ---------- */
  function render() {
    G.hits = [];
    ctx.clearRect(0, 0, W, H);
    const bg = D.getPaper(W, H);
    ctx.drawImage(bg, 0, 0, W, H);

    if (G.screen === 'battle') {
      B.render(ctx);
      D.header(ctx, 'Battle', true);
      // home from battle header (gear is registered globally below)
      hit(4, 0, 30, 40, () => { switchScreen('mobs'); G.subTab = 'base'; });
    } else if (G.screen === 'shop') renderShop(ctx);
    else if (G.screen === 'daily') renderDaily(ctx);
    else if (G.screen === 'mobs') renderMobsScreen(ctx);
    else if (G.screen === 'cards') renderCards(ctx);
    else if (G.screen === 'levels') renderLevels(ctx);
    else if (G.screen === 'settings') renderSettings(ctx);

    // The header gear is drawn on every screen -> functional everywhere
    // (modal/result overlays block it via hitStart below).
    if (G.screen !== 'settings') hit(326, 0, 34, 40, () => switchScreen('settings'));

    if (G.result) { G.resultHitStart = G.hits.length; renderResult(ctx); }
    renderModal(ctx);
    renderToast(ctx);
  }

  /* ---------- INPUT ---------- */
  let ptr = null;
  function toLocal(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    unlockAudio();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    const p = toLocal(e);
    ptr = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
    G.scrollVel = 0;
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptr) return;
    const p = toLocal(e);
    const dy = p.y - ptr.y;
    if (Math.abs(p.y - ptr.sy) > 10 && SCROLLABLE_SCREENS.has(G.screen)) {
      ptr.moved = true;
      G.scrollVel = -dy; // flick velocity, consumed as momentum in update()
      G.scrollY = Math.max(0, Math.min(G.maxScroll, G.scrollY - dy));
    }
    ptr.x = p.x; ptr.y = p.y;
  });
  canvas.addEventListener('pointerup', e => {
    if (!ptr) return;
    const moved = ptr.moved;
    const p = toLocal(e);
    ptr = null;
    if (moved) return;
    haptic(8);
    // Hit testing in reverse draw order. While a modal/result overlay is
    // open, only the hits registered by that overlay may respond - taps
    // must not fall through to buttons drawn underneath it.
    const hitStart = G.modal ? (G.modalHitStart || 0) : (G.result ? (G.resultHitStart || 0) : 0);
    for (let i = G.hits.length - 1; i >= hitStart; i--) {
      const h = G.hits[i];
      if (h.circle) {
        const c = h.circle;
        const d = Math.hypot(p.x - c.cx, p.y - c.cy);
        if (d <= c.r) {
          let a = Math.atan2(p.y - c.cy, p.x - c.cx);
          if (a < -Math.PI / 2) a += Math.PI * 2;
          if (a >= c.a0 && a <= c.a1) { if (h.fn2) h.fn2(); return; }
        }
      } else if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        if (h.fn) { h.fn(); return; }
      }
    }
  });
  canvas.addEventListener('pointercancel', () => { ptr = null; });

  // Keyboard shortcuts for desktop testing
  window.addEventListener('keydown', e => {
    if (G.screen === 'battle' && G.battle && !G.result) {
      if (e.key === '1') B.spawnPlayer(0);
      if (e.key === '2') B.spawnPlayer(1);
      if (e.key === '3') B.spawnPlayer(2);
      if (e.key.toLowerCase() === 'q' && G.battle.energy >= 100) G.battle.superOpen = true;
    }
    if (e.key === 'Escape') { G.modal = null; if (G.battle && G.battle.superOpen) G.battle.superOpen = false; }
  });

  // bottom nav global hit region (drawn before modal/result; register after so clicks win)
  function registerNavHits() {
    if (!hasBottomNav() || G.modal || G.result) return;
    const y = H - 48;
    const targets = [
      ['shop', () => switchScreen('shop')],
      ['mobs', () => { switchScreen('mobs'); G.subTab = 'mobs'; }],
      ['battle', () => switchScreen('battle')],
      ['cards', () => switchScreen('cards')],
      ['evolution', () => { switchScreen('mobs'); G.subTab = 'evolution'; }]
    ];
    targets.forEach((t, i) => {
      const cx = 36 + i * 72;
      hit(cx - 34, y, 68, 48, t[1]);
    });
  }

  /* ---------- MAIN LOOP (fixed-step simulation, frame-rate independent) ---------- */
  const STEP = 1 / 60;
  let last = performance.now();
  let acc = 0;
  let running = true;

  function loop(now) {
    if (!running) return;
    const frame = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    acc += frame;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0; // shed backlog after long stalls
    render();
    registerNavHits();
    requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      EOD.save(G.save);
      if (window.audioSuspend) window.audioSuspend();
    } else if (!running) {
      running = true;
      last = performance.now();
      acc = 0;
      if (window.unlockAudio) window.unlockAudio();
      requestAnimationFrame(loop);
    }
  });
  window.addEventListener('pagehide', () => EOD.save(G.save));

  // Start first battle
  B.start(G.save.stage);
  SFX.syncMusic();
  requestAnimationFrame(loop);
})();
