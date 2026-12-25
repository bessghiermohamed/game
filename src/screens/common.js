/* Shared menu screen helpers: scroll clipping, notification badges, navigation mapping. */
import { W, HEADER_H, NAV_H, ERAS, BASE_UPGRADES, DAILY_DEFS } from '../core/data.js';
import { clamp } from '../core/math.js';
import { upgradeCost, evolveCost, todayKey } from '../core/save.js';
import { drawBottomNav } from '../render/widgets.js';

export const SCROLL_SCREENS = new Set(['shop', 'daily', 'mobs', 'cards', 'levels', 'settings']);

export function navActiveFor(screen, subTab) {
  if (screen === 'shop' || screen === 'daily') return 'shop';
  if (screen === 'cards') return 'cards';
  if (screen === 'mobs') return subTab === 'evolution' ? 'evolution' : 'mobs';
  return 'battle';
}

export function notifDots(s) {
  let canClaimTask = false;
  for (const d of DAILY_DEFS) {
    if (!s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal) { canClaimTask = true; break; }
  }
  let canUpgradeBase = false;
  for (const u of BASE_UPGRADES) {
    if ((s.base[u.id] || 0) < u.max && s.coins >= upgradeCost(u.id, s)) { canUpgradeBase = true; break; }
  }
  let canUpgradeCard = false;
  for (const k in s.cards) {
    const c = s.cards[k];
    if (c && c.owned && c.level < 20 && c.level * 20 <= s.gems) { canUpgradeCard = true; break; }
  }
  // Counts where useful (daily tasks ready), boolean otherwise; 0/false = no badge.
  let claimCount = 0;
  for (const d of DAILY_DEFS) {
    if (!s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal) claimCount++;
  }
  return {
    shop: claimCount > 0 ? claimCount : (s.dailyGiftDay !== todayKey()),
    mobs: canUpgradeBase,
    cards: canUpgradeCard,
    evolution: s.era < ERAS.length - 1 && s.coins >= evolveCost(s)
  };
}

/* Clips drawing AND hit testing to the visible scroll window. Returns Y offset `sy`.
   opts.bottom overrides the lower clip bound (used by screens with a sticky CTA). */
export function beginScroll(ctx, app, contentHeight, scrollTop = HEADER_H, opts = {}) {
  const bot = opts.bottom != null ? opts.bottom : app.layout.h - NAV_H;
  app.maxScroll = Math.max(0, contentHeight - (bot - scrollTop));
  app.scrollY = clamp(app.scrollY, 0, app.maxScroll);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, scrollTop, W, bot - scrollTop);
  ctx.clip();
  app.ui.pushClip(0, scrollTop, W, bot - scrollTop);
  return -app.scrollY;
}

export function endScroll(ctx, app) {
  app.ui.popClip();
  ctx.restore();
}

export function drawScreenFooter(ctx, app) {
  drawBottomNav(ctx, app.ui, navActiveFor(app.screen, app.subTab), notifDots(app.save), app.layout.h);
}
