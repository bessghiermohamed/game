/* Procedural WebAudio engine — zero external assets.
   Provides UI/combat SFX plus an optional era-themed ambient music loop. */
(function () {
  'use strict';

  let ctx = null;
  let master = null;
  let musicGain = null;
  let noiseBuf = null;
  let musicTimer = null;
  let musicStep = 0;
  const lastPlayed = Object.create(null);

  const SCALES = [
    [196.00, 233.08, 261.63, 293.66, 349.23, 392.00], // Stone age — pentatonic minor
    [220.00, 246.94, 293.66, 329.63, 392.00, 440.00], // Wild tribe
    [261.63, 293.66, 329.63, 392.00, 440.00, 523.25], // Castle
    [174.61, 220.00, 261.63, 329.63, 349.23, 440.00], // Technological
    [164.81, 207.65, 246.94, 311.13, 329.63, 415.30]  // AI era
  ];
  const PATTERN = [0, 2, 4, 2, 5, 3, 1, 2, 0, 3, 4, 5, 4, 2, 1, 0];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      // Limiter: many simultaneous hits/explosions can clip badly on cheap
      // phone speakers; a compressor keeps the mix clean at negligible cost.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -18;
      limiter.knee.value = 20;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.24;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);

      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function settings() {
    return (typeof G !== 'undefined' && G && G.save && G.save.settings) || { sfx: true, music: false };
  }

  function voice(freq, dur, type, vol, slideTo, delay, dest) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function tone(freq, dur, type, vol, slideTo, delay, throttleKey) {
    if (!settings().sfx) return;
    if (throttleKey) {
      const now = performance.now();
      if (now - (lastPlayed[throttleKey] || 0) < 32) return;
      lastPlayed[throttleKey] = now;
    }
    voice(freq, dur, type, vol, slideTo, delay, master);
  }

  function noise(dur, vol, filterFreq, delay, throttleKey) {
    if (!settings().sfx) return;
    if (throttleKey) {
      const now = performance.now();
      if (now - (lastPlayed[throttleKey] || 0) < 32) return;
      lastPlayed[throttleKey] = now;
    }
    const c = ensure(); if (!c) return;
    const t = c.currentTime + (delay || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq || 1200, t);
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function musicTick() {
    if (!ctx || !settings().music || document.hidden) return;
    const era = Math.min(4, Math.max(0, (typeof G !== 'undefined' && G && G.save && G.save.era) || 0));
    const scale = SCALES[era];
    const idx = PATTERN[musicStep % PATTERN.length];
    const f = scale[idx];
    voice(f, 0.62, 'sine', 0.20, null, 0, musicGain);
    if (musicStep % 4 === 0) voice(f / 2, 1.15, 'triangle', 0.16, null, 0, musicGain);
    if (musicStep % 8 === 4) voice(f * 1.5, 0.35, 'sine', 0.08, null, 0.28, musicGain);
    musicStep++;
  }

  function syncMusic() {
    const want = !!settings().music;
    if (want && !musicTimer) {
      ensure();
      musicTick();
      musicTimer = setInterval(musicTick, 420);
    } else if (!want && musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  const SFX = {
    click() { tone(620, 0.06, 'triangle', 0.07, 780, 0, 'click'); },
    spawn() { tone(340, 0.11, 'triangle', 0.11, 620, 0, 'spawn'); tone(520, 0.08, 'sine', 0.06, 820, 0.05); },
    coin() { tone(980, 0.08, 'sine', 0.09, null, 0, 'coin'); tone(1320, 0.14, 'sine', 0.09, 1500, 0.06); },
    gem() { tone(760, 0.09, 'triangle', 0.10, 1100); tone(1480, 0.16, 'sine', 0.07, 1760, 0.07); },
    hit() { noise(0.07, 0.10, 900, 0, 'hit'); tone(160, 0.07, 'square', 0.05, 90); },
    slash() { noise(0.09, 0.09, 2600, 0, 'slash'); tone(420, 0.07, 'sawtooth', 0.04, 190); },
    shoot() { noise(0.06, 0.12, 3200, 0, 'shoot'); tone(220, 0.06, 'square', 0.05, 90); },
    death() { tone(260, 0.18, 'sawtooth', 0.08, 75, 0, 'death'); noise(0.11, 0.08, 700); },
    explode() { noise(0.42, 0.28, 480, 0, 'explode'); tone(110, 0.36, 'sawtooth', 0.14, 35); },
    power() { tone(300, 0.28, 'sawtooth', 0.11, 900); tone(600, 0.32, 'sine', 0.09, 1200, 0.08); },
    heal() { tone(520, 0.18, 'sine', 0.08, 780); tone(660, 0.22, 'sine', 0.08, 1040, 0.09); },
    upgrade() { tone(440, 0.1, 'triangle', 0.10, 660); tone(660, 0.12, 'triangle', 0.10, 880, 0.09); tone(880, 0.18, 'sine', 0.09, 1320, 0.18); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, f * 1.01, i * 0.11));
    },
    lose() { [420, 350, 280, 200].forEach((f, i) => tone(f, 0.24, 'sawtooth', 0.08, f * 0.9, i * 0.12)); },
    wheel() { tone(880 + Math.random() * 220, 0.04, 'sine', 0.05, null, 0, 'wheel'); },
    error() { tone(220, 0.12, 'square', 0.07, 160, 0, 'error'); },
    syncMusic
  };

  window.SFX = SFX;
  window.unlockAudio = function () {
    ensure();
    syncMusic();
  };
  window.audioSuspend = function () {
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  };
})();
