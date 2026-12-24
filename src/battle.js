/* Real-time army battle engine: units, AI, projectiles, waves, superpowers, cloning */
(function () {
  'use strict';
  const C = EOD.COLORS, D = DRAW;
  const W = EOD.W, H = EOD.H;
  const GROUND = 488;
  const BAR_Y = 536;
  const LEFT_BASE_X = 40, RIGHT_BASE_X = 320;

  const ENEMY_TYPES = [
    { name: 'Grunt', hp: 34, dmg: 7, range: 36, speed: 30, cd: 1.05, weapon: 'club', size: 1, reward: 7 },
    { name: 'Spearman', hp: 42, dmg: 10, range: 72, speed: 28, cd: 1.15, weapon: 'bow', size: 1, reward: 10 },
    { name: 'Brute', hp: 105, dmg: 18, range: 40, speed: 24, cd: 1.25, weapon: 'axe', size: 1.22, reward: 18 },
    { name: 'Ranger', hp: 48, dmg: 14, range: 175, speed: 27, cd: 1.2, weapon: 'bow', size: 1, reward: 14 },
    { name: 'Soldier', hp: 80, dmg: 20, range: 185, speed: 28, cd: 0.9, weapon: 'rifle', size: 1.02, reward: 22 },
    { name: 'Mech', hp: 210, dmg: 34, range: 150, speed: 22, cd: 1.35, weapon: 'laser', size: 1.3, reward: 42 },
    { name: 'Boss', hp: 800, dmg: 46, range: 52, speed: 19, cd: 1.4, weapon: 'titan', size: 1.9, boss: true, reward: 220 }
  ];
  const ENEMY_BY_NAME = {};
  ENEMY_TYPES.forEach(e => { ENEMY_BY_NAME[e.name] = e; });
  let unitSeq = 0;

  function b() { return G.battle; }
  // Card bonuses are snapshotted once per battle (and refreshed when the
  // player re-enters the battle screen) instead of being rebuilt on every
  // damage/heal/energy call in the hot path.
  function bonuses() {
    const bt = G.battle;
    return (bt && bt.bonusCache) || EOD.cardBonuses();
  }
  function refreshBonuses() {
    const bt = G.battle;
    if (bt) bt.bonusCache = EOD.cardBonuses();
  }
  function countAlive(list) {
    let n = 0;
    for (const u of list) if (!u.dead) n++;
    return n;
  }
  // Bound transient FX arrays so pathological spam (meteors + splash + ...)
  // cannot grow memory unbounded on long battles.
  function trimFx(arr, max) {
    if (arr.length > max) arr.splice(0, arr.length - max);
  }

  function start(stage) {
    const s = G.save;
    const era = EOD.eraForStage(stage);
    const diff = EOD.difficultyMult();
    const stageScale = 1 + (stage - 1) * 0.16;
    const baseHp = Math.round((280 + stage * 55) * diff * (1 + (s.base.baseHp || 0) * 0.15));
    const enemyBaseHp = Math.round((230 + stage * 48) * stageScale * diff);
    const maxMeat = 6 + (s.base.meatCap || 0) * 2;
    const armyCap = 10 + (s.base.armyCap || 0) * 3;

    G.battle = {
      stage, era: era.id, diff, stageScale,
      running: true, ended: false, result: null,
      time: 0, meat: Math.min(maxMeat, 4), maxMeat, armyCap,
      // Matches upgrade description "+8% / lvl" once: 0.62 * (1 + lvl*0.08) (old formula applied level twice)
      meatRate: 0.62 * (1 + (s.base.meatRegen || 0) * 0.08) * bonuses().meatMul,
      coinCollected: 0, coinsEarned: 0,
      playerBaseHp: baseHp, playerBaseMax: baseHp,
      enemyBaseHp: enemyBaseHp, enemyBaseMax: enemyBaseHp,
      allies: [], enemies: [], shots: [], particles: [], floaters: [], effects: [],
      wave: 0, waveTimer: 1.6,
      energy: 0, superOpen: false,
      spawnCd: 0, selectedCard: 0,
      shake: 0, rageTimer: 0, airstrikes: [],
      tutSuper: s.settings.tutorial && s.stats.battles === 0,
      tutSpawn: s.settings.tutorial && s.stats.battles === 0,
      bonusCache: null
    };
    G.battle.bonusCache = EOD.cardBonuses();
    G.screen = 'battle';
    G.prevTab = 'battle';
    G.result = null;
    G.modal = null;
    G.wheel = null;
    SFX.click();
  }

  function makeUnit(def, side, x, extra) {
    const s = G.save;
    const bn = bonuses();
    const isAlly = side === 'left';
    // spawnLvl upgrades apply ONLY to player units; diff (evolution multiplier) scales both armies
    // so evolving is real progression rather than a one-sided enemy buff.
    const lvl = isAlly ? 1 + (s.base.spawnLvl || 0) * 0.12 : 1;
    const eraMul = 1 + G.battle.era * 0.15;
    const hpMul = isAlly ? lvl * bn.healthMul * G.battle.diff : G.battle.stageScale * 0.72 * G.battle.diff * eraMul;
    const dmgMul = isAlly ? lvl * bn.damageMul * G.battle.diff : G.battle.stageScale * 0.62 * G.battle.diff * eraMul;
    const hp = Math.round(def.hp * hpMul);
    const dmg = def.dmg * dmgMul;
    return Object.assign({
      uid: ++unitSeq,
      id: def.id || def.name,
      name: def.name,
      side,
      x, y: GROUND,
      hp, maxHp: hp, dmg,
      range: def.range, speed: def.speed,
      cd: def.cd / (side === 'left' ? bn.speedMul : 1),
      atkTimer: 0.2, attackT: 0, action: 'walk',
      phase: Math.random() * 6,
      weapon: def.weapon, size: def.size || 1,
      splash: def.splash || 0, heal: def.heal || 0, healRange: def.healRange || 0,
      flying: !!def.flying, shield: def.weapon === 'sword',
      accent: side === 'left' ? (def.id === 'cart' ? '#E95AA8' : (def.id === 'janitor' || def.id === 'caveman' ? C.red : null)) : null,
      accentTail: def.id === 'janitor' || def.id === 'caveman',
      enemy: side === 'right',
      hurt: 0, freeze: 0, rage: 0, dead: false, deadT: 0,
      color: side === 'left' ? C.blue : EOD.ERAS[G.battle.era].enemyColor,
      reward: def.reward || Math.round(6 + G.battle.stage * 1.5),
      boss: !!def.boss
    }, extra || {});
  }

  function spawnPlayer(index) {
    const bt = b();
    if (!bt || !bt.running || bt.ended) return;
    const id = G.save.deck[index];
    const def = EOD.UNIT_BY_ID[id];
    if (!def) return;
    if (countAlive(bt.allies) >= bt.armyCap) { toast('Army limit reached! Upgrade Army limit in Base.'); SFX.error(); return; }
    if (bt.meat < def.cost) { SFX.error(); toast('Not enough Meat'); return; }
    if (bt.spawnCd > 0) return;
    bt.meat -= def.cost;
    bt.spawnCd = 0.18;
    const u = makeUnit(def, 'left', 62 + Math.random() * 16);
    bt.allies.push(u);
    bt.tutSpawn = false;
    SFX.spawn();
    addFloater('-' + def.cost, 70, GROUND - 58, C.red, 12);
    addParticles(70, GROUND - 10, '#A8B8CC', 5, 1.2);
    bumpDaily('spawn', 1);
  }

  function addFloater(text, x, y, color, size, vy) {
    const bt = b(); if (!bt) return;
    bt.floaters.push({ text, x, y, color: color || C.ink, size: size || 12, life: 0.9, max: 0.9, vy: vy == null ? -28 : vy });
    trimFx(bt.floaters, 80);
  }
  function addParticles(x, y, color, n, spread) {
    const bt = b(); if (!bt) return;
    for (let i = 0; i < n; i++) {
      bt.particles.push({
        x, y, vx: (Math.random() - 0.5) * 90 * (spread || 1),
        vy: -Math.random() * 80 - 15,
        r: 1.4 + Math.random() * 2.4,
        color, life: 0.35 + Math.random() * 0.35, max: 0.7
      });
    }
    trimFx(bt.particles, 500);
  }
  function addRing(x, y, r, color, life) {
    const bt = b(); if (!bt) return;
    bt.effects.push({ type: 'ring', x, y, r: 4, maxR: r, color, life: life || 0.45, max: life || 0.45 });
    trimFx(bt.effects, 120);
  }
  function addBolt(x1, y1, x2, y2, color) {
    const bt = b(); if (!bt) return;
    bt.effects.push({ type: 'bolt', x1, y1, x2, y2, color: color || C.purple, life: 0.28, max: 0.28 });
    trimFx(bt.effects, 120);
  }

  function bumpDaily(key, n) {
    if (G.save.dailyDate !== EOD.todayKey()) {
      G.save.dailyDate = EOD.todayKey();
      G.save.daily = { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 };
      G.save.dailyClaimed = {};
    }
    G.save.daily[key] = (G.save.daily[key] || 0) + n;
  }

  function damageUnit(u, amount, fromSide, isCrit) {
    if (u.dead || amount <= 0) return;
    if (G.battle && G.battle.ended) return; // battle already decided this tick
    // Armor reduces damage taken by the player's OWN units (u.side === 'left'), never enemy units.
    const armor = u.side === 'left' ? bonuses().armor : 0;
    const final = Math.max(1, Math.round(amount * (1 - armor)));
    u.hp -= final;
    u.hurt = 0.22;
    addFloater((isCrit ? '!' : '') + final, u.x + (Math.random() - 0.5) * 10, u.y - 52 * u.size, isCrit ? C.purple : (u.enemy ? C.ink : C.red), isCrit ? 14 : 11);
    addParticles(u.x, u.y - 26 * u.size, C.red, isCrit ? 7 : 4, 1);
    SFX.hit();
    if (fromSide === 'left') chargeEnergy(final * 0.11);
    if (u.hp <= 0) {
      u.dead = true; u.deadT = 0; u.action = 'dead';
      SFX.death();
      addParticles(u.x, u.y - 20 * u.size, C.red, u.boss ? 18 : 8, 1.5);
      if (u.enemy) {
        G.save.stats.kills++;
        bumpDaily('kill', 1);
        const coinGain = Math.round(u.reward * (1 + (G.save.base.coinBoost || 0) * 0.1) * bonuses().coinMul);
        G.battle.coinsEarned += coinGain;
        G.battle.coinCollected += coinGain;
        G.save.stats.coinsCollected += coinGain;
        bumpDaily('coins', coinGain);
        G.battle.meat = Math.min(G.battle.maxMeat, G.battle.meat + (u.boss ? 4 : 0.35));
        addFloater('+' + coinGain + ' $', u.x, u.y - 62 * u.size, C.goldDark, 12);
        addParticles(u.x, u.y - 8, C.gold, 3, 0.8);
        chargeEnergy(u.boss ? 28 : 6);
      }
    }
  }

  function chargeEnergy(n) {
    const bt = b();
    const mul = 1 + (G.save.base.superCharge || 0) * 0.08;
    bt.energy = Math.min(100, bt.energy + n * mul * bonuses().superMul);
  }

  function spawnWave() {
    const bt = b();
    bt.wave++;
    const era = bt.era;
    const pool = era === 0 ? ['Grunt', 'Grunt', 'Spearman', 'Brute'] :
      era === 1 ? ['Grunt', 'Spearman', 'Brute', 'Ranger', 'Brute'] :
      era === 2 ? ['Spearman', 'Brute', 'Ranger', 'Brute', 'Mech'] :
      era === 3 ? ['Soldier', 'Soldier', 'Ranger', 'Mech', 'Brute'] :
      ['Mech', 'Soldier', 'Mech', 'Ranger', 'Mech'];
    const count = Math.min(12, 2 + Math.floor(bt.wave * 0.55) + Math.floor(bt.stage / 4));
    const isBoss = bt.wave % 5 === 0;
    for (let i = 0; i < count; i++) {
      const name = pool[Math.floor(Math.random() * pool.length)];
      const def = ENEMY_BY_NAME[name];
      const u = makeUnit(def, 'right', RIGHT_BASE_X - 22 - Math.random() * 30 - i * 2);
      bt.enemies.push(u);
    }
    if (isBoss) {
      const bossDef = ENEMY_BY_NAME['Boss'];
      const boss = makeUnit(bossDef, 'right', RIGHT_BASE_X - 24);
      // makeUnit already applied stageScale & diff; apply only the boss stage bonus here (no diff^2)
      boss.hp = Math.round(boss.hp * (1 + bt.stage * 0.14));
      boss.maxHp = boss.hp;
      bt.enemies.push(boss);
      addFloater('BOSS!', 180, 230, C.red, 22, -8);
      SFX.explode();
    }
    bt.waveTimer = Math.max(2.4, 6.0 - bt.stage * 0.06 - bt.wave * 0.08);
  }

  function findTarget(u, list) {
    let best = null, bd = Infinity;
    for (const t of list) {
      if (t.dead) continue;
      const d = Math.abs(t.x - u.x);
      if (d < bd) { bd = d; best = t; }
    }
    return { target: best, dist: bd };
  }

  function doAttack(u, target, isBase, bt) {
    u.action = 'attack';
    u.attackT = 0;
    const crit = u.side === 'left' && Math.random() < bonuses().crit;
    const dmg = u.dmg * (crit ? 1.8 : 1) * (u.rage > 0 ? 1.55 : 1);
    if (u.weapon === 'bow' || u.weapon === 'rifle' || u.weapon === 'laser' || u.weapon === 'drone' || u.weapon === 'cart') {
      const sx = u.x + (u.side === 'left' ? 16 : -16) * u.size;
      const sy = u.y - (u.flying ? 62 : 32) * u.size;
      const tx = isBase ? (u.side === 'left' ? RIGHT_BASE_X : LEFT_BASE_X) : target.x;
      const ty = isBase ? GROUND - 25 : GROUND - (target.flying ? 52 : 30) * target.size;
      bt.shots.push({
        x: sx, y: sy, tx, ty, target, isBase, dmg, crit,
        side: u.side, splash: u.splash, speed: u.weapon === 'bow' ? 290 : 530,
        weapon: u.weapon, life: 1.5
      });
      trimFx(bt.shots, 300);
      SFX.shoot();
    } else {
      if (isBase) {
        damageBase(u.side === 'left' ? 'right' : 'left', dmg);
        addParticles(u.side === 'left' ? RIGHT_BASE_X - 14 : LEFT_BASE_X + 14, GROUND - 24, C.red, 5, 1);
      } else {
        damageUnit(target, dmg, u.side, crit);
        if (u.splash > 0) {
          for (const t of (u.side === 'left' ? bt.enemies : bt.allies)) {
            if (t !== target && !t.dead && Math.abs(t.x - target.x) <= u.splash) damageUnit(t, dmg * 0.55, u.side, false);
          }
          addRing(target.x, GROUND - 18, u.splash, C.gold, 0.3);
        }
      }
      SFX.slash();
    }
  }

  function damageBase(side, dmg) {
    const bt = b();
    if (!bt || bt.ended) return;
    if (side === 'left') {
      bt.playerBaseHp -= dmg;
      addFloater('-' + Math.round(dmg), LEFT_BASE_X, GROUND - 100, C.red, 12);
    } else {
      bt.enemyBaseHp -= dmg;
      addFloater('-' + Math.round(dmg), RIGHT_BASE_X, GROUND - 100, C.red, 12);
      chargeEnergy(dmg * 0.06);
    }
    addParticles(side === 'left' ? LEFT_BASE_X : RIGHT_BASE_X, GROUND - 26, '#E94532', 5, 1);
    SFX.hit();
    if (bt.shake > 0 && G.save.settings.shake) bt.shake = Math.min(6, bt.shake + 1.5);
    if (bt.enemyBaseHp <= 0) finish(true);
    else if (bt.playerBaseHp <= 0) finish(false);
  }

  function update(dt) {
    const bt = b();
    if (!bt || !bt.running || bt.ended) return;
    bt.time += dt;
    bt.spawnCd = Math.max(0, bt.spawnCd - dt);
    bt.rageTimer = Math.max(0, bt.rageTimer - dt);
    bt.shake = Math.max(0, bt.shake - dt * 18);
    bt.meat = Math.min(bt.maxMeat, bt.meat + bt.meatRate * dt);
    chargeEnergy(dt * 1.2);
    bt.waveTimer -= dt;
    if (bt.waveTimer <= 0) spawnWave();

    const lists = [
      { units: bt.allies, foes: bt.enemies, dir: 1, targetBaseX: RIGHT_BASE_X },
      { units: bt.enemies, foes: bt.allies, dir: -1, targetBaseX: LEFT_BASE_X }
    ];
    for (const grp of lists) {
      for (const u of grp.units) {
        if (u.dead) { u.deadT += dt; continue; }
        u.phase += dt * (u.speed * 0.24);
        u.hurt = Math.max(0, u.hurt - dt);
        u.freeze = Math.max(0, u.freeze - dt);
        if (u.rage > 0) u.rage = Math.max(0, u.rage - dt);
        if (u.freeze > 0) { u.action = 'idle'; continue; }
        if (u.side === 'left' && bt.rageTimer > 0) u.rage = Math.max(u.rage, 0.1);
        u.atkTimer -= dt;
        if (u.attackT > 0) {
          u.attackT += dt * 3.2;
          if (u.attackT >= 1) { u.attackT = 0; u.action = 'walk'; }
        }
        // shaman healing
        if (u.heal > 0 && u.atkTimer <= 0) {
          let hurt = null, hpr = 1;
          for (const a of grp.units) {
            if (a.dead || a === u) continue;
            const r = a.hp / a.maxHp;
            if (r < hpr && Math.abs(a.x - u.x) < u.healRange) { hpr = r; hurt = a; }
          }
          if (hurt) {
            hurt.hp = Math.min(hurt.maxHp, hurt.hp + u.heal * (1 + (G.save.base.spawnLvl || 0) * 0.1) * (u.side === 'left' ? bt.diff : 1));
            u.atkTimer = u.cd; u.action = 'attack'; u.attackT = 0.01;
            addFloater('+' + u.heal, hurt.x, hurt.y - 55, C.green, 12);
            addParticles(hurt.x, hurt.y - 30, C.green, 5, 0.8);
            SFX.heal();
            continue;
          }
        }
        const res = findTarget(u, grp.foes);
        const baseDist = Math.abs(grp.targetBaseX - u.x);
        if (res.target && res.dist <= u.range) {
          if (u.atkTimer <= 0) { doAttack(u, res.target, false, bt); u.atkTimer = u.cd; }
          else if (u.attackT <= 0) u.action = 'idle';
        } else if (baseDist <= u.range + 20) {
          if (u.atkTimer <= 0) { doAttack(u, null, true, bt); u.atkTimer = u.cd; }
        } else {
          u.action = 'walk';
          u.x += grp.dir * u.speed * dt * (u.rage > 0 ? 1.25 : 1);
        }
      }
    }
    // prune dead after fade
    bt.allies = bt.allies.filter(u => !u.dead || u.deadT < 1.4);
    bt.enemies = bt.enemies.filter(u => !u.dead || u.deadT < 1.4);
    if (bt.ended) return; // a base may have fallen mid-tick (see finish)

    // projectiles (home onto live targets; expire harmlessly if they time out mid-flight)
    for (const p of bt.shots) {
      p.life -= dt;
      if (!p.isBase && p.target && !p.target.dead) {
        p.tx = p.target.x;
        p.ty = GROUND - (p.target.flying ? 52 : 30) * p.target.size;
      }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (p.life <= 0 && dist > step) {
        addParticles(p.x, p.y, C.pencil, 2, 0.4);
        p.done = true;
      } else if (dist <= step) {
        p.x = p.tx; p.y = p.ty;
        if (p.isBase) damageBase(p.side === 'left' ? 'right' : 'left', p.dmg);
        else if (p.target && !p.target.dead) {
          damageUnit(p.target, p.dmg, p.side, p.crit);
          if (p.splash > 0) {
            for (const t of (p.side === 'left' ? bt.enemies : bt.allies)) {
              if (t !== p.target && !t.dead && Math.abs(t.x - p.target.x) <= p.splash) damageUnit(t, p.dmg * 0.5, p.side, false);
            }
            addRing(p.tx, GROUND - 20, p.splash, C.gold, 0.35);
          }
        }
        addParticles(p.x, p.y, p.weapon === 'laser' ? '#57C4FF' : C.gold, 4, 0.7);
        p.done = true;
      } else {
        p.x += dx / dist * step; p.y += dy / dist * step;
      }
    }
    bt.shots = bt.shots.filter(p => !p.done);
    if (bt.ended) return;

    // particles / floaters / effects
    for (const p of bt.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; }
    bt.particles = bt.particles.filter(p => p.life > 0);
    for (const f of bt.floaters) { f.life -= dt; f.y += f.vy * dt; }
    bt.floaters = bt.floaters.filter(f => f.life > 0);
    for (const e of bt.effects) { e.life -= dt; if (e.type === 'ring') e.r += (e.maxR - e.r) * Math.min(1, dt * 10); }
    bt.effects = bt.effects.filter(e => e.life > 0);

    // airstrike planes
    for (const a of bt.airstrikes) {
      a.x += a.dir * 180 * dt;
      a.drop -= dt;
      if (a.drop <= 0 && a.bombs < a.maxBombs) {
        a.bombs++; a.drop = 0.22;
        const bx = a.x;
        addRing(bx, GROUND - 10, 48, C.red, 0.5);
        addParticles(bx, GROUND - 14, C.goldDark, 14, 1.8);
        SFX.explode();
        bt.shake = 4;
        for (const e of bt.enemies) if (!e.dead && Math.abs(e.x - bx) < 52) damageUnit(e, (95 + bt.stage * 8) * bt.diff, 'left', false);
        if (Math.abs(RIGHT_BASE_X - bx) < 52) damageBase('right', (45 + bt.stage * 5) * bt.diff);
      }
    }
    // Keep flying while it still has bombs or is on screen; drop once both are done.
    bt.airstrikes = bt.airstrikes.filter(a => a.bombs < a.maxBombs || (a.x > -60 && a.x < W + 60));
  }

  /* ---------- SUPERPOWERS ---------- */
  function usePower(id) {
    const bt = b();
    if (!bt || !bt.running || bt.ended) return;
    if (bt.energy < 100) { toast('Super ability not charged yet'); SFX.error(); return; }
    const def = EOD.POWER_BY_ID[id];
    if (!def || bt.stage < def.unlockStage) { toast('Unlocks at Stage ' + def.unlockStage); SFX.error(); return; }
    const liveEnemies = bt.enemies.filter(u => !u.dead);
    const liveAllies = bt.allies.filter(u => !u.dead);
    bt.energy = 0;
    bt.superOpen = false;
    bt.tutSuper = false;
    bt.shake = 5;
    bumpDaily('power', 1);
    G.save.powersUsed++;
    // Power damage scales with evolution difficulty, otherwise powers become
    // negligible after a few evolutions while enemy HP keeps multiplying.
    const pd = bt.diff;
    SFX.power();
    addFloater(def.name + '!', 180, 195, def.color, 18, -18);

    if (id === 'meteor') {
      const targets = liveEnemies.slice(0, 8);
      const spots = targets.length ? targets.map(t => t.x) : [RIGHT_BASE_X - 30];
      for (let i = 0; i < Math.min(4, spots.length + 1); i++) {
        const sx = spots[i % spots.length] + (Math.random() - 0.5) * 18;
        addRing(sx, GROUND - 12, 62, C.red, 0.6);
        addParticles(sx, GROUND - 12, '#FF8A3D', 18, 2);
        for (const e of liveEnemies) if (!e.dead && Math.abs(e.x - sx) < 62) damageUnit(e, (90 + bt.stage * 12) * pd, 'left', true);
        if (Math.abs(RIGHT_BASE_X - sx) < 62) damageBase('right', 35 * pd);
      }
    } else if (id === 'rage') {
      bt.rageTimer = 8;
      for (const a of liveAllies) addParticles(a.x, a.y - 40, C.red, 5, 0.8);
    } else if (id === 'heal') {
      for (const a of liveAllies) {
        a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.45);
        addFloater('+' + Math.round(a.maxHp * 0.45), a.x, a.y - 55, C.green, 12);
        addParticles(a.x, a.y - 30, C.green, 6, 0.8);
      }
      bt.playerBaseHp = Math.min(bt.playerBaseMax, bt.playerBaseHp + bt.playerBaseMax * 0.15);
      SFX.heal();
    } else if (id === 'clone') {
      let best = null, score = -1;
      for (const a of liveAllies) {
        const sc = a.dmg * 2 + a.hp * 0.25;
        if (sc > score) { score = sc; best = a; }
      }
      if (!best) {
        // no ally alive -> spawn a free Janitor clone
        best = makeUnit(EOD.UNIT_BY_ID['janitor'], 'left', 70);
        bt.allies.push(best);
      }
      const defU = EOD.UNIT_BY_ID[best.id] || EOD.UNIT_BY_ID['janitor'];
      for (let i = 0; i < 2; i++) {
        if (countAlive(bt.allies) >= bt.armyCap + 4) break;
        const cl = makeUnit(defU, 'left', Math.max(58, best.x - 10 - i * 14));
        cl.hp = Math.round(cl.hp * 0.9);
        cl.maxHp = cl.hp;
        bt.allies.push(cl);
        addFloater('CLONE', cl.x, cl.y - 62, C.blue, 13);
        addParticles(cl.x, cl.y - 28, C.purple, 10, 1.1);
      }
    } else if (id === 'freeze') {
      for (const e of liveEnemies) { e.freeze = 4; addParticles(e.x, e.y - 30, '#69C7FF', 5, 0.8); }
      addRing(210, GROUND - 25, 130, '#69C7FF', 0.6);
    } else if (id === 'bolt') {
      let prev = null;
      const targets = liveEnemies.slice(0, 8);
      for (const e of targets) {
        if (!e.dead) {
          addBolt(prev ? prev.x : 45, prev ? prev.y - 30 : 180, e.x, e.y - 30 * e.size, '#A83CE8');
          damageUnit(e, (60 + bt.stage * 8) * pd, 'left', false);
          prev = e;
        }
      }
    } else if (id === 'barrage') {
      for (const e of liveEnemies) {
        if (e.dead) continue;
        damageUnit(e, (55 + bt.stage * 6) * pd, 'left', false);
        e.x = Math.min(RIGHT_BASE_X - 20, e.x + 55);
      }
      addRing(200, GROUND - 15, 160, C.gold, 0.6);
    } else if (id === 'airstrike') {
      bt.airstrikes.push({ x: -20, dir: 1, drop: 0.35, bombs: 0, maxBombs: 6 });
      addFloater('AIR SUPPORT!', 180, 150, C.blue, 16, -10);
    }
  }

  function finish(win) {
    const bt = b();
    if (bt.ended) return;
    bt.ended = true;
    bt.running = false;
    bt.superOpen = false;
    const s = G.save;
    const mult = 1 + (s.base.coinBoost || 0) * 0.1;
    const reward = Math.round(((win ? 160 + bt.stage * 42 : 40 + bt.stage * 10) * EOD.difficultyMult() + bt.coinsEarned * 0.5) * mult * bonuses().coinMul);
    const gems = win ? (bt.stage % 5 === 0 ? 15 : 3) : 0;
    s.coins += reward;
    s.gems += gems;
    s.stats.coinsCollected += reward;
    s.stats.battles++;
    bumpDaily('coins', reward);
    if (win) {
      s.stats.wins++;
      s.stats.bestStage = Math.max(s.stats.bestStage, bt.stage);
      bumpDaily('win', 1);
      if (bt.stage >= s.stage) s.stage = bt.stage + 1;
      SFX.win();
    } else SFX.lose();
    EOD.save(s);
    G.result = { win, reward, gems, doubled: false, spin: 0, stage: bt.stage };
    // Stay on the 'battle' screen: the frozen battlefield remains visible
    // behind the result panel instead of popping to a blank paper page.
    // (game.js stops calling B.update while G.result is set.)
  }

  /* ---------- BATTLE RENDER ---------- */
  function drawWheel(ctx, bt) {
    const cx = 40, cy = 122, r = 29;
    ctx.save();
    // outer glow ring based on charge
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#D5E0EE';
    ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = bt.energy >= 100 ? C.gold : C.blue;
    ctx.beginPath(); ctx.arc(cx, cy, r + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (bt.energy / 100)); ctx.stroke();
    D.circle(ctx, cx, cy, r, C.blue, 2.2, '#FFFFFF', 700);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + bt.time * 0.25;
      const p = EOD.POWERS[i];
      const locked = bt.stage < p.unlockStage;
      D.drawPowerIcon(ctx, p.icon, cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 12, locked ? C.pencil : p.color);
    }
    if (bt.energy >= 100) {
      const pulse = 0.5 + 0.5 * Math.sin(bt.time * 7);
      ctx.globalAlpha = pulse;
      D.circle(ctx, cx, cy, r + 6, C.gold, 2);
      ctx.globalAlpha = 1;
    }
    // percentage label
    D.txt(ctx, Math.floor(bt.energy) + '%', cx, cy + r + 14, 10, C.blue, 'center', '700');
    if (bt.tutSuper && bt.energy >= 100) {
      // blue arrow pointing at wheel (matches original tutorial)
      D.poly(ctx, [[115, 92], [74, 114], [78, 118]], C.blue, 3, 710, 0.6);
      D.txt(ctx, 'SUPER!', 124, 86, 13, C.blue, 'left', '700');
    }
    ctx.restore();
  }

  function drawSuperWheelMenu(ctx, bt) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(0, 40, W, BAR_Y - 40);
    const cx = 180, cy = 278, r = 116;
    // sector wedges
    for (let i = 0; i < 8; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI / 4, a1 = a0 + Math.PI / 4;
      const p = EOD.POWERS[i];
      const locked = bt.stage < p.unlockStage;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath();
      ctx.fillStyle = locked ? '#E8EEF5' : (i % 2 === 0 ? '#EEF4FF' : '#FFFFFF');
      ctx.fill();
      ctx.strokeStyle = C.blueSoft; ctx.lineWidth = 1.4; ctx.stroke();
      const am = (a0 + a1) / 2;
      D.drawPowerIcon(ctx, p.icon, cx + Math.cos(am) * 76, cy + Math.sin(am) * 76, 26, locked ? C.grey : p.color);
      D.txt(ctx, p.name, cx + Math.cos(am) * 76, cy + Math.sin(am) * 76 + 22, 9, locked ? C.grey : C.ink, 'center', '700');
    }
    D.circle(ctx, cx, cy, 34, C.blue, 2.5, C.equipBlue, 720);
    D.txt(ctx, 'CHOOSE', cx, cy - 5, 10, '#FFFFFF', 'center', '700');
    D.txt(ctx, 'POWER', cx, cy + 8, 10, '#FFFFFF', 'center', '700');
    D.brackets(ctx, 20, 90, W - 40, 400, C.blue, 0.5, 2);
    D.blueButton(ctx, 132, 470, 96, 32, 'CLOSE', { size: 12, fill: C.grey, border: C.pencilDark });
    // click sectors
    G.hits.push({ x: 132, y: 470, w: 96, h: 32, fn: () => { bt.superOpen = false; SFX.click(); } });
    for (let i = 0; i < 8; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI / 4, a1 = a0 + Math.PI / 4;
      G.hits.push({ x: 0, y: 0, w: 0, h: 0, fn: null, circle: { cx, cy, r, a0, a1 },
        fn2: () => usePower(EOD.POWERS[i].id) });
    }
    ctx.restore();
  }

  function render(ctx) {
    const bt = b();
    if (!bt) return;
    ctx.save();
    if (bt.shake > 0 && G.save.settings.shake) {
      ctx.translate((Math.random() - 0.5) * bt.shake, (Math.random() - 0.5) * bt.shake);
    }
    ctx.drawImage(D.getBg(bt.era, GROUND), 0, 0, W, H);

    // coin collected box
    D.brackets(ctx, 9, 49, 109, 27, C.blue, 0.85, 2.2);
    D.txt(ctx, 'Coin Collected', 16, 57, 9, C.ink, 'left', '600');
    D.iconCoin(ctx, 22, 69, 6.5);
    D.txt(ctx, EOD.fmt(bt.coinCollected), 33, 69, 11, C.goldDark, 'left', '700');

    // stage tag
    D.txt(ctx, 'STAGE ' + bt.stage + '  x' + EOD.difficultyMult(), W - 10, 56, 10, C.pencilDark, 'right', '700');
    D.blueButton(ctx, W - 74, 66, 64, 20, 'LEVELS', { size: 9, fill: '#E8F0FF', border: C.blue, color: C.blue });
    G.hits.push({ x: W - 74, y: 66, w: 64, h: 20, fn: () => { G.screen = 'levels'; SFX.click(); } });

    // bases
    D.drawBase(ctx, LEFT_BASE_X, GROUND, 'left', bt.playerBaseHp / bt.playerBaseMax, bt.era);
    D.drawBase(ctx, RIGHT_BASE_X, GROUND, 'right', bt.enemyBaseHp / bt.enemyBaseMax, bt.era);
    D.txt(ctx, 'YOU', LEFT_BASE_X, GROUND + 12, 9, C.blue, 'center', '700');
    D.txt(ctx, 'ENEMY', RIGHT_BASE_X, GROUND + 12, 9, C.red, 'center', '700');

    // units sorted by y then x
    const all = bt.allies.concat(bt.enemies).sort((a, b) => a.x - b.x);
    for (const u of all) {
      const y = u.flying ? GROUND - 22 * u.size : GROUND;
      D.drawStickman(ctx, u.x, y, {
        color: u.color, facing: u.side === 'left' ? 1 : -1,
        size: u.size, phase: u.phase, action: u.action, attackT: u.attackT,
        weapon: u.weapon, enemy: u.enemy, hurt: u.hurt, freeze: u.freeze, rage: u.rage,
        accent: u.accent, accentTail: u.accentTail, shield: u.shield,
        flying: u.flying, big: u.boss, hpRatio: u.hp / u.maxHp,
        dead: u.dead, deadT: u.deadT
      });
      if (u.boss && !u.dead) D.txt(ctx, 'BOSS', u.x, y - 82 * u.size, 10, C.red, 'center', '700');
      if (u.rage > 0 && !u.dead) D.txt(ctx, 'RAGE', u.x, y - 62 * u.size, 8, C.red, 'center', '700');
    }

    // projectiles
    for (const p of bt.shots) {
      ctx.save();
      if (p.weapon === 'bow') {
        const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        ctx.translate(p.x, p.y); ctx.rotate(ang);
        D.line(ctx, -8, 0, 5, 0, C.ink, 2, 801, 0.2);
        D.poly(ctx, [[2, -3], [7, 0], [2, 3]], C.ink, 1.5, 802, 0.2);
      } else if (p.weapon === 'laser' || p.weapon === 'drone') {
        D.line(ctx, p.x - (p.side === 'left' ? 10 : -10), p.y, p.x, p.y, '#43B7FF', 3, 803, 0.2);
        D.circle(ctx, p.x, p.y, 2.5, '#43B7FF', 1);
      } else {
        D.circle(ctx, p.x, p.y, 3, '#E94532', 1, '#FFD447', 804);
      }
      ctx.restore();
    }

    // explosions / bolts
    for (const e of bt.effects) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, e.life / e.max);
      if (e.type === 'ring') {
        D.circle(ctx, e.x, e.y, e.r, e.color, 3);
        D.circle(ctx, e.x, e.y, e.r * 0.6, e.color, 1.5);
      } else if (e.type === 'bolt') {
        const mx = (e.x1 + e.x2) / 2 + (Math.random() - 0.5) * 22;
        const my = (e.y1 + e.y2) / 2 + (Math.random() - 0.5) * 22;
        D.poly(ctx, [[e.x1, e.y1], [mx, my], [e.x2, e.y2]], e.color, 3, 810, 1.5);
      }
      ctx.restore();
    }
    // airstrike planes
    for (const a of bt.airstrikes) {
      ctx.save(); ctx.translate(a.x, 130 + Math.sin(bt.time * 4) * 4); ctx.scale(a.dir, 1);
      D.poly(ctx, [[-18, 0], [14, -3], [20, -9], [7, -8], [-3, -14], [-8, -13], [-3, -4]], C.blue, 2, 815, 0.5, true);
      ctx.restore();
    }
    // particles
    for (const p of bt.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // floaters
    for (const f of bt.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      D.txt(ctx, f.text, f.x, f.y, f.size, f.color, 'center', '700');
    }
    ctx.globalAlpha = 1;

    drawWheel(ctx, bt);

    // bottom teal bar + spawn cards
    ctx.fillStyle = C.teal;
    ctx.fillRect(0, BAR_Y, W, H - BAR_Y);
    D.line(ctx, 0, BAR_Y, W, BAR_Y, C.tealDark, 2, 820, 0.4);
    const cw = 76, ch = 92, gap = 12;
    const startX = (W - (cw * 3 + gap * 2)) / 2;
    for (let i = 0; i < 3; i++) {
      const id = G.save.deck[i];
      const def = EOD.UNIT_BY_ID[id];
      const x = startX + i * (cw + gap), y = BAR_Y - ch + 14;
      const afford = def && bt.meat >= def.cost;
      const selected = i === bt.selectedCard;
      ctx.fillStyle = afford ? '#FFFFFF' : '#C6CDD6';
      D.roundRectPath(ctx, x, y, cw, ch, 7); ctx.fill();
      D.sketchRoundRect(ctx, x, y, cw, ch, 7, afford ? C.blue : '#8F9AA8', selected ? 3 : 2, null, 830 + i, 0.8);
      if (afford && selected) {
        D.line(ctx, x - 3, y + 20, x - 3, y + 38, C.blue, 3, 840 + i, 0.3);
        D.line(ctx, x + cw + 3, y + 20, x + cw + 3, y + 38, C.blue, 3, 841 + i, 0.3);
      }
      if (def) {
        // preview stickman inside card
        D.drawStickman(ctx, x + cw / 2, y + ch - 10, {
          color: afford ? C.blue : '#7B8CA6', facing: 1, size: Math.min(1.15, 0.85 + def.size * 0.12),
          weapon: def.weapon, shield: def.weapon === 'sword', accent: def.id === 'cart' ? '#E95AA8' : (def.id === 'janitor' ? C.red : null),
          action: 'attack', attackT: 0.38, phase: 0
        });
        D.iconMeat(ctx, x + cw / 2 - 14, BAR_Y + 28, 8);
        D.txt(ctx, String(def.cost), x + cw / 2 + 4, BAR_Y + 28, 14, afford ? '#FFFFFF' : '#F3B8B2', 'left', '700');
      }
      // Clickable region covers card art + meat cost label, and stops above MENU / bottom edge
      if (afford) G.hits.push({ x, y, w: cw, h: (BAR_Y + 40) - y, fn: () => { bt.selectedCard = i; spawnPlayer(i); } });
    }
    // First-battle hint (tutSpawn previously set but never drawn)
    if (bt.tutSpawn && countAlive(bt.allies) === 0) {
      D.txt(ctx, 'Tap a warrior card to spawn!', W / 2, BAR_Y - ch - 24, 12, C.blue, 'center', '700');
    }
    // pause / home button bottom-left
    D.blueButton(ctx, 8, BAR_Y + 46, 46, 26, 'MENU', { size: 9, fill: '#0A6466', border: '#084F51' });
    G.hits.push({ x: 8, y: BAR_Y + 46, w: 46, h: 26, fn: () => { G.save.lastTab = 'battle'; G.screen = 'mobs'; G.subTab = 'base'; SFX.click(); } });
    // energy bar bottom-right
    ctx.fillStyle = '#0A6466';
    D.roundRectPath(ctx, W - 72, BAR_Y + 50, 64, 18, 9); ctx.fill();
    ctx.fillStyle = bt.energy >= 100 ? C.gold : C.purple;
    D.roundRectPath(ctx, W - 70, BAR_Y + 52, 60 * (bt.energy / 100), 14, 7); ctx.fill();
    D.txt(ctx, bt.energy >= 100 ? 'READY' : 'SUPER', W - 40, BAR_Y + 59, 9, '#FFFFFF', 'center', '700');
    if (bt.energy >= 100) {
      G.hits.push({ x: W - 72, y: BAR_Y + 46, w: 64, h: 26, fn: () => { bt.superOpen = true; SFX.click(); } });
    }
    G.hits.push({ x: 10, y: 92, w: 62, h: 62, fn: () => { if (bt.energy >= 100) { bt.superOpen = true; SFX.click(); } else { toast('Super ability charging: ' + Math.floor(bt.energy) + '%'); } } });

    if (bt.superOpen) drawSuperWheelMenu(ctx, bt);
    ctx.restore();
  }

  window.BATTLE = { start, update, render, spawnPlayer, usePower, finish, refreshBonuses, GROUND, BAR_Y, LEFT_BASE_X, RIGHT_BASE_X };
})();
