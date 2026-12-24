/* Hand-drawn sketch rendering primitives, icons, backgrounds and stickman animation */
(function () {
  'use strict';
  const C = EOD.COLORS;
  const W = EOD.W, H = EOD.H;

  function hash(n) {
    // Fast deterministic integer hash. The previous Math.sin version ran for
    // every sketch segment of every frame; integer ops are much cheaper on
    // low-end phones, and the result is stable so the wobble never flickers.
    let x = Math.imul(Math.floor(n * 1000) ^ 0x9E3779B9, 0x85EBCA6B);
    x ^= x >>> 13;
    x = Math.imul(x, 0xC2B2AE35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  function jit(seed, i, amp) {
    return (hash(seed * 13.37 + i * 91.7) - 0.5) * (amp == null ? 1.2 : amp);
  }

  function line(ctx, x1, y1, x2, y2, color, width, seed, wobble) {
    const s = seed || 1;
    const w = width || 2;
    const amp = wobble == null ? 0.9 : wobble;
    ctx.strokeStyle = color || C.ink;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 + jit(s, 1, amp * 0.4), y1 + jit(s, 2, amp * 0.4));
    const mx = (x1 + x2) * 0.5 + jit(s, 3, amp * 1.5);
    const my = (y1 + y2) * 0.5 + jit(s, 4, amp * 1.5);
    ctx.quadraticCurveTo(mx, my, x2 + jit(s, 5, amp * 0.4), y2 + jit(s, 6, amp * 0.4));
    ctx.stroke();
  }

  function poly(ctx, pts, color, width, seed, wobble, close) {
    if (pts.length < 2) return;
    const s = seed || 1, amp = wobble == null ? 0.8 : wobble;
    ctx.strokeStyle = color || C.blue;
    ctx.lineWidth = width || 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0] + jit(s, i * 2 + 10, amp);
      const y = pts[i][1] + jit(s, i * 2 + 11, amp);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    if (close) ctx.closePath();
    ctx.stroke();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r || 8, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function sketchRoundRect(ctx, x, y, w, h, r, color, width, fill, seed, wobble) {
    const s = seed || (x * 7 + y * 13);
    if (fill) {
      ctx.fillStyle = fill;
      roundRectPath(ctx, x, y, w, h, r);
      ctx.fill();
    }
    const amp = wobble == null ? 0.8 : wobble;
    const segs = [
      [x + r, y, x + w - r, y], [x + w, y + r, x + w, y + h - r],
      [x + w - r, y + h, x + r, y + h], [x, y + h - r, x, y + r]
    ];
    segs.forEach((s2, i) => line(ctx, s2[0], s2[1], s2[2], s2[3], color || C.blue, width || 2.2, s + i * 17, amp));
    // corners
    const cs = [[x + w - r, y + r, -Math.PI / 2, 0], [x + w - r, y + h - r, 0, Math.PI / 2],
                [x + r, y + h - r, Math.PI / 2, Math.PI], [x + r, y + r, Math.PI, Math.PI * 1.5]];
    ctx.strokeStyle = color || C.blue; ctx.lineWidth = width || 2.2; ctx.lineCap = 'round';
    cs.forEach((seg, i) => {
      ctx.beginPath();
      ctx.arc(seg[0], seg[1], r + jit(s, 40 + i, 0.5), seg[2], seg[3]);
      ctx.stroke();
    });
  }

  // Corner brackets like original screenshot (blue L corners + side dashes)
  function brackets(ctx, x, y, w, h, color, alpha, thickness) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const col = color || C.blue;
    const L = Math.min(18, w * 0.22);
    const sw = thickness || 2.6;
    line(ctx, x, y + L, x, y, col, sw, x + y + 1, 0.6);
    line(ctx, x, y, x + L, y, col, sw, x + y + 2, 0.6);
    line(ctx, x + w - L, y, x + w, y, col, sw, x + y + 3, 0.6);
    line(ctx, x + w, y, x + w, y + L, col, sw, x + y + 4, 0.6);
    line(ctx, x, y + h - L, x, y + h, col, sw, x + y + 5, 0.6);
    line(ctx, x, y + h, x + L, y + h, col, sw, x + y + 6, 0.6);
    line(ctx, x + w - L, y + h, x + w, y + h, col, sw, x + y + 7, 0.6);
    line(ctx, x + w, y + h - L, x + w, y + h, col, sw, x + y + 8, 0.6);
    // side dashes
    line(ctx, x - 2, y + h * 0.40, x - 2, y + h * 0.60, col, sw, x + 9, 0.4);
    line(ctx, x + w + 2, y + h * 0.40, x + w + 2, y + h * 0.60, col, sw, x + 10, 0.4);
    ctx.restore();
  }

  function circle(ctx, x, y, r, color, width, fill, seed) {
    if (fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = color || C.ink;
    ctx.lineWidth = width || 2;
    ctx.beginPath();
    ctx.arc(x + jit(seed || 1, 2, 0.4), y + jit(seed || 1, 3, 0.4), r + jit(seed || 1, 4, 0.3), 0, Math.PI * 2);
    ctx.stroke();
  }

  function txt(ctx, s, x, y, size, color, align, weight, font) {
    ctx.save();
    ctx.font = (weight || '600') + ' ' + (size || 14) + 'px ' + (font || '"Trebuchet MS", "Segoe UI", Arial, sans-serif');
    ctx.fillStyle = color || C.ink;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
    ctx.restore();
  }

  /* ---------- ICONS ---------- */
  function iconGem(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = C.purple;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.15); ctx.lineTo(0, r); ctx.lineTo(-r * 0.85, -r * 0.15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#D98BFF';
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.45, -r * 0.15); ctx.lineTo(0, r * 0.15); ctx.lineTo(-r * 0.45, -r * 0.15);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.purpleDark; ctx.lineWidth = Math.max(1, r * 0.13);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.15); ctx.lineTo(0, r); ctx.lineTo(-r * 0.85, -r * 0.15);
    ctx.closePath(); ctx.stroke();
    ctx.restore();
  }

  function iconCoin(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = C.gold;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.goldDark; ctx.lineWidth = Math.max(1, r * 0.14); ctx.stroke();
    ctx.strokeStyle = '#FFF1A8'; ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.08, r * 0.58, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
    ctx.strokeStyle = C.goldDark;
    ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.05); ctx.lineTo(r * 0.3, r * 0.05); ctx.stroke();
    ctx.restore();
  }

  function iconMeat(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.25);
    ctx.fillStyle = '#FFF6EB';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#D9C6B0'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = C.red;
    ctx.beginPath(); ctx.ellipse(-r * 0.05, 0, r * 0.72, r * 0.56, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(r * 0.24, r * 0.08, r * 0.25, r * 0.2, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawGear(ctx, x, y, r, color) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = color || '#FFFFFF'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawNavIcon(ctx, id, x, y, s, color) {
    ctx.save(); ctx.translate(x, y);
    const col = color || '#FFFFFF';
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const r = s * 0.5;
    if (id === 'shop') { // hand-drawn shopping cart
      poly(ctx, [[-r * 0.9, -r * 0.6], [-r * 0.65, -r * 0.6], [-r * 0.45, r * 0.35], [r * 0.7, r * 0.35]], col, 1.9, 4, 0.5);
      line(ctx, -r * 0.55, -r * 0.25, r * 0.75, -r * 0.25, col, 1.9, 6, 0.4);
      for (let i = 0; i < 3; i++) line(ctx, -r * 0.3 + i * r * 0.42, -r * 0.22, -r * 0.38 + i * r * 0.42, r * 0.3, col, 1.5, 7 + i, 0.3);
      circle(ctx, -r * 0.3, r * 0.68, r * 0.16, col, 1.8);
      circle(ctx, r * 0.5, r * 0.68, r * 0.16, col, 1.8);
    } else if (id === 'mobs') { // DNA helix
      for (let i = -4; i <= 4; i++) {
        const t = i / 4;
        const yy = t * r * 0.9;
        const xx = Math.sin(t * Math.PI * 1.2) * r * 0.55;
        ctx.beginPath(); ctx.arc(xx, yy, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-xx, yy, 1.4, 0, Math.PI * 2); ctx.fill();
        if (i < 4) {
          line(ctx, xx, yy, -Math.sin((i + 1) / 4 * Math.PI * 1.2) * r * 0.55, (i + 1) / 4 * r * 0.9, col, 1.2, 10 + i, 0.2);
          line(ctx, -xx, yy, Math.sin((i + 1) / 4 * Math.PI * 1.2) * r * 0.55, (i + 1) / 4 * r * 0.9, col, 1.2, 20 + i, 0.2);
        }
      }
    } else if (id === 'battle') { // crossed swords
      line(ctx, -r * 0.8, -r * 0.8, r * 0.8, r * 0.8, col, 2.2, 31, 0.4);
      line(ctx, r * 0.8, -r * 0.8, -r * 0.8, r * 0.8, col, 2.2, 32, 0.4);
      line(ctx, -r * 0.85, r * 0.3, -r * 0.3, r * 0.85, col, 2, 33, 0.3);
      line(ctx, r * 0.85, r * 0.3, r * 0.3, r * 0.85, col, 2, 34, 0.3);
    } else if (id === 'cards') { // up arrow in rounded square
      sketchRoundRect(ctx, -r * 0.72, -r * 0.82, r * 1.44, r * 1.64, 4, col, 1.9);
      line(ctx, 0, r * 0.38, 0, -r * 0.4, col, 2.2, 41, 0.3);
      poly(ctx, [[-r * 0.32, -r * 0.05], [0, -r * 0.42], [r * 0.32, -r * 0.05]], col, 2.2, 42, 0.3);
    } else if (id === 'evolution') { // swirl / galaxy
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const a = i * 0.38, rr = (i / 28) * r * 0.85;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.8;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.75, -r * 0.65, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.6, r * 0.7, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawCardIcon(ctx, id, x, y, s, color) {
    const col = color || C.blue;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const r = s * 0.5;
    switch (id) {
      case 'hand':
        ctx.strokeStyle = '#D94A3D';
        poly(ctx, [[-r * 0.4, r * 0.45], [-r * 0.4, -r * 0.25], [-r * 0.15, -r * 0.25], [-r * 0.15, -r * 0.6], [r * 0.05, -r * 0.6], [r * 0.05, -r * 0.2], [r * 0.25, -r * 0.2], [r * 0.25, -r * 0.5], [r * 0.45, -r * 0.5], [r * 0.45, r * 0.45]], '#D94A3D', 2.5, 51, 0.6);
        line(ctx, -r * 0.55, -r * 0.1, -r * 0.75, r * 0.1, '#D94A3D', 2, 52, 0.3);
        break;
      case 'sword':
        line(ctx, -r * 0.55, r * 0.55, r * 0.55, -r * 0.55, col, 3, 53, 0.5);
        line(ctx, -r * 0.5, r * 0.1, -r * 0.1, r * 0.5, col, 2.5, 54, 0.3);
        break;
      case 'clock':
        circle(ctx, 0, 0, r * 0.7, col, 2.3);
        line(ctx, 0, 0, 0, -r * 0.42, col, 2.2, 55, 0.2);
        line(ctx, 0, 0, r * 0.35, r * 0.15, col, 2.2, 56, 0.2);
        break;
      case 'meat': iconMeat(ctx, 0, 0, r * 0.7); break;
      case 'coin': iconCoin(ctx, 0, 0, r * 0.7); break;
      case 'star':
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const rr = i % 2 ? r * 0.35 : r * 0.75;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.stroke();
        break;
      case 'cross':
        ctx.strokeStyle = C.green;
        ctx.fillStyle = C.green;
        ctx.fillRect(-r * 0.18, -r * 0.55, r * 0.36, r * 1.1);
        ctx.fillRect(-r * 0.55, -r * 0.18, r * 1.1, r * 0.36);
        sketchRoundRect(ctx, -r * 0.68, -r * 0.68, r * 1.36, r * 1.36, 3, C.green, 2);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          line(ctx, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, C.green, 1.8, 60 + i, 0.2);
        }
        break;
      case 'burst':
        circle(ctx, 0, 0, r * 0.35, col, 2.4);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          line(ctx, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, col, 2, 70 + i, 0.3);
        }
        break;
      case 'up':
        line(ctx, 0, r * 0.55, 0, -r * 0.5, col, 2.6, 80, 0.3);
        poly(ctx, [[-r * 0.4, -r * 0.1], [0, -r * 0.55], [r * 0.4, -r * 0.1]], col, 2.6, 81, 0.3);
        break;
      case 'base':
        poly(ctx, [[-r * 0.7, r * 0.55], [-r * 0.7, -r * 0.2], [0, -r * 0.65], [r * 0.7, -r * 0.2], [r * 0.7, r * 0.55]], col, 2.2, 82, 0.4, true);
        break;
      case 'army':
        for (let i = -1; i <= 1; i++) { circle(ctx, i * r * 0.45, -r * 0.35, r * 0.16, col, 1.8); line(ctx, i * r * 0.45, -r * 0.15, i * r * 0.45, r * 0.45, col, 1.8, 83 + i, 0.2); }
        break;
    }
    ctx.restore();
  }

  function drawPowerIcon(ctx, id, x, y, s, color) {
    const col = color || C.blue;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.fillStyle = col;
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const r = s * 0.5;
    switch (id) {
      case 'meteor':
        circle(ctx, r * 0.2, r * 0.2, r * 0.35, col, 2);
        line(ctx, -r * 0.65, -r * 0.65, r * 0.05, r * 0.05, col, 2.5, 91, 0.4);
        line(ctx, -r * 0.3, -r * 0.7, r * 0.1, -r * 0.3, col, 1.6, 92, 0.2);
        break;
      case 'rage':
        poly(ctx, [[-r * 0.5, r * 0.6], [r * 0.1, -r * 0.1], [-r * 0.1, -r * 0.1], [r * 0.5, -r * 0.6], [r * 0.15, r * 0.2], [r * 0.35, r * 0.2], [-r * 0.5, r * 0.6]], col, 2, 93, 0.3);
        break;
      case 'heal':
        ctx.fillStyle = C.green;
        ctx.fillRect(-r * 0.15, -r * 0.55, r * 0.3, r * 1.1);
        ctx.fillRect(-r * 0.55, -r * 0.15, r * 1.1, r * 0.3);
        break;
      case 'dna': drawNavIcon(ctx, 'mobs', 0, 0, s * 0.9, col); break;
      case 'freeze':
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          line(ctx, 0, 0, Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, col, 2, 95 + i, 0.2);
        }
        circle(ctx, 0, 0, r * 0.15, col, 1.5);
        break;
      case 'bolt':
        poly(ctx, [[r * 0.2, -r * 0.75], [-r * 0.45, r * 0.05], [0, r * 0.05], [-r * 0.2, r * 0.75], [r * 0.5, -r * 0.1], [r * 0.05, -r * 0.1]], col, 2.2, 101, 0.3);
        break;
      case 'wave':
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.arc(0, r * 0.35, r * (0.35 + i * 0.22), Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        }
        break;
      case 'plane':
        poly(ctx, [[-r * 0.75, r * 0.1], [r * 0.6, -r * 0.15], [r * 0.75, -r * 0.35], [r * 0.35, -r * 0.3], [-r * 0.15, -r * 0.6], [-r * 0.35, -r * 0.55], [-r * 0.15, -r * 0.15]], col, 2, 105, 0.3, true);
        break;
    }
    ctx.restore();
  }

  /* ---------- GRAPH PAPER + ERA BACKGROUNDS ---------- */
  const bgCache = {};
  function paper(ctx, w, h) {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 9) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
    for (let y = 0; y <= h; y += 9) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
    ctx.stroke();
    // faint larger grid every 45
    ctx.strokeStyle = '#D9E3F0';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 45) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
    for (let y = 0; y <= h; y += 45) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
    ctx.stroke();
  }

  function drawScenery(ctx, era, w, groundY) {
    const p = '#C4D2E3', p2 = '#AEBFD4', blue = '#5B7FC7';
    ctx.save();
    if (era === 0) { // volcano & rocky mountains (shot 2)
      poly(ctx, [[0, groundY], [20, groundY - 40], [65, groundY - 12], [105, groundY - 85], [140, groundY - 30], [180, groundY - 62], [225, groundY - 15], [265, groundY - 75], [310, groundY - 20], [360, groundY - 45], [360, groundY]], p, 1.6, 2, 1.4);
      poly(ctx, [[210, groundY], [255, groundY - 120], [268, groundY - 122], [315, groundY]], p2, 1.8, 3, 1.6);
      poly(ctx, [[253, groundY - 120], [262, groundY - 145], [272, groundY - 120]], p2, 1.5, 4, 1);
      for (let i = 0; i < 4; i++) line(ctx, 260 + i * 2, groundY - 148 - i * 5, 256 + i * 3, groundY - 160 - i * 5, p2, 1.2, 10 + i, 1);
      // smoke puffs
      for (let i = 0; i < 5; i++) circle(ctx, 265 + Math.sin(i * 1.6) * 16, groundY - 160 - i * 14, 5 + i * 1.6, p, 1.2);
      // small cave rock
      poly(ctx, [[50, groundY], [65, groundY - 25], [95, groundY - 20], [105, groundY]], p, 1.4, 14, 1);
    } else if (era === 1) { // jungle / giant insects / vines
      for (let i = 0; i < 6; i++) {
        const x = 30 + i * 65;
        line(ctx, x, groundY, x + 5, groundY - 130 - (i % 3) * 22, p2, 1.6, 20 + i, 1.5);
        poly(ctx, [[x + 4, groundY - 95], [x - 14, groundY - 110], [x + 4, groundY - 108]], p, 1.3, 30 + i, 0.8);
        poly(ctx, [[x + 4, groundY - 75], [x + 22, groundY - 92], [x + 5, groundY - 88]], p, 1.3, 40 + i, 0.8);
      }
      // big spider silhouette in distance
      circle(ctx, 285, groundY - 52, 16, p2, 1.5);
      for (let i = 0; i < 4; i++) {
        line(ctx, 270, groundY - 50 + i * 4, 240 - i * 3, groundY - 20 + i * 8, p, 1.2, 50 + i, 1);
        line(ctx, 300, groundY - 50 + i * 4, 330 + i * 3, groundY - 20 + i * 8, p, 1.2, 60 + i, 1);
      }
    } else if (era === 2) { // castle / fortress towers
      poly(ctx, [[0, groundY], [0, groundY - 70], [25, groundY - 70], [25, groundY - 110], [50, groundY - 110], [50, groundY - 70], [110, groundY - 70], [110, groundY - 95], [145, groundY - 95], [145, groundY - 70], [220, groundY - 70], [220, groundY - 115], [250, groundY - 115], [250, groundY - 70], [360, groundY - 70], [360, groundY]], p, 1.7, 70, 1.4);
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = '#DCE6F2';
        ctx.fillRect(14 + i * 48, groundY - 62, 12, 18);
        ctx.strokeStyle = p2; ctx.strokeRect(14 + i * 48, groundY - 62, 12, 18);
      }
      line(ctx, 30, groundY - 110, 30, groundY - 145, p2, 1.6, 75, 0.6);
      poly(ctx, [[30, groundY - 145], [62, groundY - 136], [30, groundY - 126]], p2, 1.4, 76, 0.6);
    } else if (era === 3) { // technological city sketch (shot 6)
      const bs = [[10, 80], [45, 130], [90, 95], [135, 155], [185, 110], [230, 140], [275, 100], [315, 125]];
      bs.forEach((b, i) => {
        ctx.strokeStyle = p; ctx.lineWidth = 1.5;
        ctx.strokeRect(b[0], groundY - b[1], 34, b[1]);
        for (let r = 0; r < Math.floor(b[1] / 16) - 1; r++) {
          for (let c = 0; c < 2; c++) ctx.strokeRect(b[0] + 6 + c * 14, groundY - b[1] + 8 + r * 16, 8, 8);
        }
      });
      // crane
      line(ctx, 250, groundY, 250, groundY - 175, p2, 1.8, 82, 0.7);
      line(ctx, 205, groundY - 170, 335, groundY - 170, p2, 1.8, 83, 0.7);
      line(ctx, 285, groundY - 170, 285, groundY - 105, p, 1.2, 84, 0.4);
      drawSceneryPlane(ctx, 120, groundY - 185, p2);
    } else { // AI era: neon grid towers & drones
      for (let i = 0; i < 6; i++) {
        const x = i * 62 + 8, hgt = 70 + (i % 3) * 35;
        poly(ctx, [[x, groundY], [x + 12, groundY - hgt], [x + 40, groundY - hgt], [x + 48, groundY]], p2, 1.4, 90 + i, 0.8);
        line(ctx, x + 14, groundY - hgt + 14, x + 40, groundY - hgt + 14, blue, 1.1, 100 + i, 0.3);
      }
      drawSceneryPlane(ctx, 260, groundY - 165, p2);
      circle(ctx, 80, groundY - 150, 8, p2, 1.3);
      line(ctx, 66, groundY - 150, 94, groundY - 150, p2, 1.3, 110, 0.2);
    }
    // ground ground-line with sketchy ticks
    line(ctx, 0, groundY, w, groundY, C.ink, 2.4, 120, 0.7);
    for (let i = 0; i < 22; i++) {
      const gx = hash(i * 3.1) * w;
      line(ctx, gx - 4, groundY + 3 + hash(i * 7.7) * 5, gx + 5, groundY + 3 + hash(i * 7.7) * 5, C.pencilDark, 1.3, 130 + i, 0.5);
    }
    ctx.restore();
  }

  function drawSceneryPlane(ctx, x, y, col) {
    poly(ctx, [[x - 16, y], [x + 10, y - 3], [x + 16, y - 8], [x + 6, y - 7], [x - 3, y - 13], [x - 7, y - 12], [x - 3, y - 4]], col, 1.4, 125, 0.5, true);
    line(ctx, x - 22, y + 1, x - 6, y, col, 1.2, 126, 0.3);
  }

  // Backgrounds are cached, but drawing a 360px-wide cache onto a HiDPI
  // backing store upscales it and looks blurry. Render the cache supersampled
  // (capped at 2x for memory) and always draw it with an explicit dest size.
  let bgScale = 1;
  function setBgScale(s) {
    const v = Math.max(1, Math.min(2, s || 1));
    if (Math.abs(v - bgScale) > 0.01) {
      bgScale = v;
      for (const k in bgCache) delete bgCache[k];
    }
  }
  function cachedCanvas(key, w, h, paint) {
    if (!bgCache[key]) {
      const cv = document.createElement('canvas');
      cv.width = Math.round(w * bgScale);
      cv.height = Math.round(h * bgScale);
      const c = cv.getContext('2d');
      c.scale(bgScale, bgScale);
      paint(c);
      bgCache[key] = cv;
    }
    return bgCache[key];
  }

  function getBg(era, groundY) {
    return cachedCanvas('bg_' + era + '_' + groundY + '_' + bgScale, W, H, c => {
      paper(c, W, H);
      drawScenery(c, era, W, groundY);
    });
  }

  function getPaper(w, h) {
    return cachedCanvas('paper_' + w + '_' + h + '_' + bgScale, w, h, c => paper(c, w, h));
  }

  /* ---------- STICKMAN ---------- */
  function drawStickman(ctx, x, y, o) {
    const s = (o.size || 1) * 1.0;
    const col = o.color || C.blue;
    const f = o.facing || 1;
    const phase = o.phase || 0;
    const act = o.action || 'idle';
    const atk = o.attackT || 0;
    const wp = o.weapon || 'club';
    ctx.save();
    ctx.translate(x, y);
    if (o.flying) ctx.translate(0, -22 * s + Math.sin(phase * 1.4) * 3);
    if (act === 'dead') {
      ctx.translate(0, -3 * s);
      ctx.rotate(f * 1.42 * Math.min(1, (o.deadT || 0) * 5));
      ctx.translate(0, 3 * s);
      ctx.globalAlpha = Math.max(0, 1 - (o.deadT || 0) / 1.6);
    }
    ctx.scale(f, 1);
    if (o.hurt > 0) ctx.translate(-2 * Math.sin(o.hurt * 30), 0);

    const stroke = (o.hurt > 0 && Math.floor(o.hurt * 25) % 2 === 0) ? '#FFFFFF' : col;
    const lean = act === 'attack' ? Math.sin(atk * Math.PI) * 0.14 : (act === 'walk' ? 0.06 : 0.02);
    const bounce = act === 'walk' ? Math.abs(Math.sin(phase)) * 2.2 * s : 0;
    ctx.translate(0, -bounce);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = (o.big ? 3.4 : 2.6) * Math.min(1.6, s);

    const hipY = -17 * s, shY = -34 * s, headY = -44 * s;
    const hipX = lean * 12 * s, shX = lean * 22 * s;

    // shadow on ground
    if (!o.flying && act !== 'dead') {
      ctx.save(); ctx.scale(f, 1);
      ctx.fillStyle = 'rgba(60,80,110,0.13)';
      ctx.beginPath(); ctx.ellipse(0, 1, 9 * s, 2.4 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // legs
    const sw = act === 'walk' ? Math.sin(phase) * 8 * s : 0;
    const sw2 = act === 'walk' ? Math.sin(phase + Math.PI) * 8 * s : 0;
    const crouch = act === 'attack' ? Math.sin(atk * Math.PI) * 3 * s : 0;
    leg(ctx, hipX - 1 * s, hipY + crouch, -5 * s - sw, -8 * s, -6 * s - sw2, 0);
    leg(ctx, hipX + 1 * s, hipY + crouch, 5 * s - sw2, -8 * s, 6 * s - sw, 0);

    // torso
    ctx.beginPath(); ctx.moveTo(hipX, hipY + crouch); ctx.lineTo(shX, shY + crouch * 0.5); ctx.stroke();

    // head
    const hx = shX + 1 * s, hy = headY + crouch * 0.4;
    circle(ctx, hx, hy, 6.2 * s, stroke, (o.big ? 3.2 : 2.4) * Math.min(1.6, s), null, 200 + x);
    // face
    ctx.fillStyle = o.enemy ? '#243044' : stroke;
    ctx.beginPath(); ctx.arc(hx + 2.2 * s, hy - 0.6 * s, 1.05 * s, 0, Math.PI * 2); ctx.fill();
    if (o.enemy) {
      ctx.beginPath(); ctx.arc(hx + 4.6 * s, hy - 0.6 * s, 1.05 * s, 0, Math.PI * 2); ctx.fill();
    }
    // headband / accent (matches original blue stickmen with red hat)
    if (o.accent) {
      ctx.strokeStyle = o.accent; ctx.lineWidth = 2.4 * s;
      ctx.beginPath(); ctx.moveTo(hx - 5 * s, hy - 3.6 * s); ctx.lineTo(hx + 5 * s, hy - 4 * s); ctx.stroke();
      if (o.accentTail) line(ctx, hx - 5 * s, hy - 3.6 * s, hx - 10 * s, hy - 6 * s, o.accent, 2 * s, 210, 0.5);
    }

    // arms & weapon
    const swing = act === 'attack' ? Math.sin(Math.min(1, atk * 1.6) * Math.PI) : 0;
    const backArmX = shX - 3 * s, backArmY = shY + 2 * s;
    const backHandX = backArmX - (o.shield ? 6 : 4) * s + (act === 'walk' ? -sw * 0.6 : 0);
    const backHandY = backArmY + 11 * s - (o.shield ? 3 * s : 0);
    arm(ctx, backArmX, backArmY, backArmX - 5 * s, backArmY + 6 * s, backHandX, backHandY);

    let handX = shX + 7 * s + swing * 13 * s;
    let handY = shY + 9 * s - swing * 15 * s;
    if (o.shield) {
      ctx.save();
      ctx.fillStyle = o.accent || C.blueSoft;
      ctx.strokeStyle = stroke; ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.ellipse(backHandX - 2 * s, backHandY + 2 * s, 5.5 * s, 9 * s, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    arm(ctx, shX + 2 * s, shY + 2 * s, shX + 5 * s + swing * 5 * s, shY + 6 * s - swing * 7 * s, handX, handY);
    drawWeapon(ctx, handX, handY, wp, s, stroke, swing, o);

    if (o.freeze > 0) {
      ctx.strokeStyle = '#6EC8FF'; ctx.lineWidth = 1.6;
      ctx.strokeRect(-12 * s, -55 * s, 24 * s, 57 * s);
    }
    if (o.rage > 0) {
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) line(ctx, -10 * s + i * 9 * s, -56 * s - Math.sin(phase * 3 + i) * 3, -8 * s + i * 9 * s, -63 * s, C.red, 1.6, 220 + i, 0.4);
    }
    ctx.restore();

    // health bar
    if (o.hpRatio != null && o.hpRatio < 1 && o.hpRatio > 0 && act !== 'dead') {
      const bw = 26 * s, bx = x - bw / 2, by = y - (o.flying ? 74 : 60) * s;
      ctx.fillStyle = '#E8EEF6'; ctx.fillRect(bx, by, bw, 3.5);
      ctx.fillStyle = o.enemy ? C.red : C.green;
      ctx.fillRect(bx, by, bw * o.hpRatio, 3.5);
    }
  }

  function leg(c, hx, hy, kx, ky, fx, fy) {
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
  }
  function arm(c, sx, sy, ex, ey, hx, hy) {
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
  }

  function drawWeapon(ctx, hx, hy, wp, s, col, swing, o) {
    ctx.save();
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ang = -0.55 + swing * 1.35;
    ctx.translate(hx, hy); ctx.rotate(ang);
    const w = Math.max(1.8, 2.2 * s);
    ctx.lineWidth = w;
    switch (wp) {
      case 'broom':
        line(ctx, 0, 2 * s, 0, -20 * s, col, w, 301, 0.4);
        poly(ctx, [[-5 * s, -20 * s], [5 * s, -20 * s], [7 * s, -28 * s], [-7 * s, -28 * s]], col, w * 0.8, 302, 0.4, true);
        for (let i = -2; i <= 2; i++) line(ctx, i * 2.5 * s, -20 * s, i * 3 * s, -28 * s, col, 1, 303 + i, 0.2);
        break;
      case 'club': case 'bone':
        line(ctx, 0, 3 * s, 2 * s, -17 * s, col, w * 1.5, 310, 0.4);
        circle(ctx, 3 * s, -19 * s, 4.5 * s, col, w);
        if (wp === 'bone') { circle(ctx, 0, 3 * s, 2.5 * s, col, 1.5); circle(ctx, -3 * s, 5 * s, 2 * s, col, 1.5); }
        else for (let i = 0; i < 3; i++) line(ctx, (1 + i) * s, -17 * s, (4 + i * 2) * s, -21 * s, col, 1.5, 312 + i, 0.2);
        break;
      case 'sword':
        line(ctx, 0, 2 * s, 0, -22 * s, col, w * 1.2, 320, 0.3);
        line(ctx, -5 * s, -2 * s, 5 * s, -2 * s, col, w, 321, 0.3);
        break;
      case 'axe':
        line(ctx, 0, 3 * s, 0, -22 * s, col, w * 1.2, 330, 0.3);
        poly(ctx, [[0, -16 * s], [10 * s, -20 * s], [12 * s, -27 * s], [0, -24 * s]], col, w, 331, 0.4, true);
        break;
      case 'bow':
        ctx.beginPath(); ctx.arc(-2 * s, -7 * s, 12 * s, -Math.PI * 0.55, Math.PI * 0.55); ctx.stroke();
        line(ctx, 4 * s, -18 * s, 4 * s, 4 * s, col, 1.1, 340, 0.2);
        line(ctx, 4 * s, -7 * s, 19 * s, -7 * s, col, 1.5, 341, 0.2);
        break;
      case 'staff':
        line(ctx, 0, 4 * s, 0, -22 * s, col, w, 350, 0.4);
        circle(ctx, 0, -25 * s, 4 * s, C.green, 1.8);
        line(ctx, -2.5 * s, -25 * s, 2.5 * s, -25 * s, C.green, 1.6, 351, 0.2);
        line(ctx, 0, -27.5 * s, 0, -22.5 * s, C.green, 1.6, 352, 0.2);
        break;
      case 'rifle': case 'laser':
        line(ctx, -5 * s, 0, 18 * s, -3 * s, C.ink, 3.2 * s, 360, 0.4);
        line(ctx, 2 * s, 0, 0, 5 * s, C.ink, 2 * s, 361, 0.2);
        if (wp === 'laser') line(ctx, 18 * s, -3 * s, 25 * s, -4 * s, '#43B7FF', 1.5, 362, 0.2);
        if (swing > 0.7) {
          ctx.fillStyle = '#FFD447';
          ctx.beginPath(); ctx.arc(20 * s, -3 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'cart':
        // sketched war cart with two wheels (matches modern-era cart card)
        ctx.restore(); ctx.save();
        ctx.translate(hx, hy);
        const acc = o.accent || '#E95AA8';
        ctx.strokeStyle = acc; ctx.lineWidth = 2 * s;
        sketchRoundRect(ctx, -4 * s, -6 * s, 28 * s, 12 * s, 2, acc, 2 * s, '#FFF2F8', 370, 0.6);
        circle(ctx, 3 * s, 8 * s, 4 * s, acc, 2 * s);
        circle(ctx, 20 * s, 8 * s, 4 * s, acc, 2 * s);
        line(ctx, 24 * s, -4 * s, 34 * s, -9 * s, acc, 2.4 * s, 371, 0.3);
        break;
      case 'drone':
        ctx.restore(); ctx.save(); ctx.translate(hx, hy - 6 * s);
        ctx.strokeStyle = col; ctx.lineWidth = 2 * s;
        sketchRoundRect(ctx, -8 * s, -4 * s, 16 * s, 8 * s, 3, col, 2 * s, '#EAF2FF', 380, 0.4);
        line(ctx, -12 * s, -6 * s, -2 * s, -6 * s, col, 1.8, 381, 0.2);
        line(ctx, 2 * s, -6 * s, 12 * s, -6 * s, col, 1.8, 382, 0.2);
        line(ctx, 8 * s, 0, 18 * s, 0, '#E94532', 2, 383, 0.2);
        break;
      case 'titan':
        line(ctx, 0, 2 * s, 4 * s, -22 * s, col, w * 2, 390, 0.4);
        circle(ctx, 5 * s, -24 * s, 7 * s, col, w * 1.4);
        break;
    }
    ctx.restore();
  }

  /* ---------- BASES ---------- */
  function drawBase(ctx, x, groundY, side, hpRatio, era) {
    const s = 1;
    const col = side === 'left' ? C.blue : (era === 1 ? '#8F44C8' : C.green);
    ctx.save(); ctx.translate(x, groundY);
    const w = 46, h = 52;
    if (era <= 1) {
      // cave / hut
      poly(ctx, [[-w / 2, 0], [-w / 2, -h * 0.55], [0, -h], [w / 2, -h * 0.55], [w / 2, 0]], col, 2.2, side === 'left' ? 401 : 402, 0.9, true);
      poly(ctx, [[-10, 0], [-10, -20], [0, -28], [10, -20], [10, 0]], col, 1.8, 403, 0.6, true);
    } else {
      // fortress
      ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.strokeRect(-w / 2, -h * 0.8, w, h * 0.8);
      for (let i = 0; i < 3; i++) ctx.strokeRect(-w / 2 + i * 16, -h, 12, h * 0.24);
      ctx.fillStyle = '#DCE6F4'; ctx.fillRect(-8, -20, 16, 20); ctx.strokeRect(-8, -20, 16, 20);
    }
    // flag
    line(ctx, 0, -h, 0, -h - 22, col, 2, 410, 0.4);
    const dir = side === 'left' ? 1 : -1;
    poly(ctx, [[0, -h - 22], [dir * 20, -h - 17], [0, -h - 11]], col, 2, 411, 0.4, true);
    ctx.restore();
    // HP bar
    const bw = 54;
    ctx.fillStyle = '#E7EDF5';
    ctx.fillRect(x - bw / 2, groundY - (era <= 1 ? 96 : 96), bw, 6);
    ctx.fillStyle = side === 'left' ? C.blue : C.red;
    ctx.fillRect(x - bw / 2, groundY - 96, bw * Math.max(0, hpRatio), 6);
    ctx.strokeStyle = C.pencilDark; ctx.lineWidth = 1;
    ctx.strokeRect(x - bw / 2, groundY - 96, bw, 6);
  }

  /* ---------- UI CHROME ---------- */
  function header(ctx, title, hasBack) {
    ctx.fillStyle = C.teal;
    ctx.fillRect(0, 0, W, 40);
    line(ctx, 0, 40, W, 40, C.tealDark, 2, 500, 0.4);
    let tx = 12;
    if (hasBack) {
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(22, 16); ctx.lineTo(13, 20); ctx.lineTo(22, 24); ctx.stroke();
      tx = 32;
    }
    txt(ctx, title, tx, 20, 15, '#FFFFFF', 'left', '600');
    // pills
    pill(ctx, 222, 20, 55, 'gem', EOD.fmt(G.save.gems));
    pill(ctx, 286, 20, 58, 'coin', EOD.fmt(G.save.coins));
    drawGear(ctx, 340, 20, 10, '#FFFFFF');
  }

  function pill(ctx, cx, cy, w, type, val) {
    ctx.save();
    ctx.fillStyle = '#2A3340';
    roundRectPath(ctx, cx - w / 2, cy - 12, w, 24, 12); ctx.fill();
    if (type === 'gem') iconGem(ctx, cx - w / 2 + 13, cy, 8);
    else iconCoin(ctx, cx - w / 2 + 13, cy, 8);
    txt(ctx, val, cx - w / 2 + 26, cy + 0.5, 13, '#FFFFFF', 'left', '700');
    ctx.restore();
  }

  function bottomNav(ctx, active, notif) {
    const y = H - 48;
    ctx.fillStyle = C.teal;
    ctx.fillRect(0, y, W, 48);
    line(ctx, 0, y, W, y, C.tealDark, 2, 510, 0.4);
    const ids = ['shop', 'mobs', 'battle', 'cards', 'evolution'];
    const labels = { shop: 'shop', mobs: 'mobs', battle: 'battle', cards: 'cards', evolution: 'evolution' };
    ids.forEach((id, i) => {
      const cx = 36 + i * 72, cy = y + 24;
      if (id === active) {
        ctx.fillStyle = '#3B68E8';
        roundRectPath(ctx, cx - 24, y + 5, 48, 38, 4); ctx.fill();
      }
      drawNavIcon(ctx, id, cx, cy, 27, '#FFFFFF');
      if (notif && notif[id]) {
        ctx.fillStyle = C.green;
        ctx.beginPath(); ctx.arc(cx + 15, y + 10, 4, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  function blueButton(ctx, x, y, w, h, label, opts) {
    opts = opts || {};
    ctx.save();
    ctx.fillStyle = opts.fill || C.equipBlue;
    roundRectPath(ctx, x, y, w, h, 5); ctx.fill();
    sketchRoundRect(ctx, x, y, w, h, 5, opts.border || C.blueDark, 1.8, null, x + y, 0.6);
    txt(ctx, label, x + w / 2, y + h / 2 + 0.5, opts.size || 14, opts.color || '#FFFFFF', 'center', '700');
    ctx.restore();
  }

  function coinButton(ctx, x, y, w, h, amount, opts) {
    opts = opts || {};
    ctx.save();
    ctx.fillStyle = opts.fill || C.equipBlue;
    roundRectPath(ctx, x, y, w, h, 5); ctx.fill();
    sketchRoundRect(ctx, x, y, w, h, 5, opts.border || C.blueDark, 2, null, x + y, 0.9);
    iconCoin(ctx, x + 26, y + h / 2, 9);
    txt(ctx, EOD.fmt(amount), x + 44, y + h / 2, 15, '#FFFFFF', 'left', '700');
    ctx.restore();
  }

  function purpleUpgradeButton(ctx, x, y, w, h, amount) {
    ctx.save();
    ctx.fillStyle = C.purple;
    roundRectPath(ctx, x, y, w, h, 4); ctx.fill();
    sketchRoundRect(ctx, x, y, w, h, 4, C.purpleDark, 2, null, x + y, 0.7);
    // green up arrow
    line(ctx, x + 16, y + h - 8, x + 16, y + 9, '#42E04A', 3, 601, 0.3);
    poly(ctx, [[x + 9, y + 16], [x + 16, y + 7], [x + 23, y + 16]], '#42E04A', 3, 602, 0.3);
    iconGem(ctx, x + 41, y + h / 2, 8);
    txt(ctx, EOD.fmt(amount), x + 54, y + h / 2, 13, '#FFFFFF', 'left', '700');
    ctx.restore();
  }

  window.DRAW = {
    line, poly, roundRectPath, sketchRoundRect, brackets, circle, txt,
    iconGem, iconCoin, iconMeat, drawGear, drawNavIcon, drawCardIcon, drawPowerIcon,
    paper, getBg, getPaper, setBgScale, drawStickman, drawBase,
    header, bottomNav, blueButton, coinButton, purpleUpgradeButton, hash
  };
})();
