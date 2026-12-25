/* Level select screen (stages 1..30).
   Ink & Paper Zine: era-grouped ledger rows with circular stage stamps. */
import { COLORS as C, W, HEADER_H, ERAS } from '../core/data.js';
import { eraForStage } from '../core/save.js';
import { roundRectPath, txt, display, inkBox, fillCircle } from '../render/primitives.js';
import { drawHeader, inkButton, sectionLabel } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const MAX_LEVEL_STAGE = 30;

export function renderLevels(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Levels', { back: true, gems: s.gems, coins: s.coins });

  const maxStage = Math.min(MAX_LEVEL_STAGE, s.stage);
  const rowH = 52, eraH = 28, top = HEADER_H + 10;
  const eraCount = Math.min(ERAS.length, Math.ceil(MAX_LEVEL_STAGE / 5));
  const contentH = top + eraCount * eraH + MAX_LEVEL_STAGE * rowH + 16;
  const sy = beginScroll(ctx, app, contentH, HEADER_H);

  let y = top + sy;
  let lastEra = -1;
  for (let st = 1; st <= MAX_LEVEL_STAGE; st++) {
    const eraIdx = ERAS.findIndex(e => e.name === eraForStage(st).name);
    if (eraIdx !== lastEra) {
      lastEra = eraIdx;
      sectionLabel(ctx, ERAS[eraIdx].name, 18, y + eraH / 2, { color: C.inkMuted, lineW: W - 36 });
      y += eraH;
    }

    const unlocked = st <= maxStage;
    const boss = st % 5 === 0;
    const current = st === app.selectedStage;
    const x = 12, w = W - 24, h = 46;
    inkBox(ctx, x, y, w, h, {
      fill: current ? C.brandTint : C.surface,
      border: current ? C.brand : C.border, lw: current ? 2.4 : 1.8, r: 11,
      shadow: unlocked ? [2, 2, C.shadow] : null
    });

    // Stage stamp
    const cx = x + 27, cy = y + h / 2;
    fillCircle(ctx, cx, cy, 17, !unlocked ? C.surfaceAlt : (boss ? C.vermilion : (current ? C.brand : C.surfaceAlt)));
    ctx.strokeStyle = !unlocked ? C.line : C.border;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.stroke();
    display(ctx, String(st), cx, cy + 1, 20, !unlocked ? C.inkMuted : (boss || current ? C.onBrand : C.ink), { spacing: 0 });

    txt(ctx, 'Stage ' + st, x + 54, y + 16, 13.5, unlocked ? C.ink : C.inkMuted, 'left', '700');
    txt(ctx, boss ? 'BOSS BATTLE' : (current ? 'SELECTED' : 'BATTLE'), x + 54, y + 33, 10, boss ? C.vermilionInk : C.inkMuted, 'left', '700', undefined, 0.8);

    if (unlocked) {
      inkButton(ctx, ui, 'levels:play', W - 92, y + 9, 70, 28, 'PLAY', { size: 11.5, data: st, fill: current ? C.brand : C.ink, color: current ? C.onBrand : C.paper });
    } else {
      txt(ctx, 'LOCKED', W - 26, y + h / 2 + 0.5, 10.5, C.inkMuted, 'right', '700', undefined, 0.8);
    }
    y += rowH;
  }

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
