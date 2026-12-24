/* Level select screen (stages 1..30). */
import { COLORS as C, W } from '../core/data.js';
import { eraForStage } from '../core/save.js';
import { roundRectPath, sketchRoundRect, txt } from '../render/primitives.js';
import { drawHeader, blueButton } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const MAX_LEVEL_STAGE = 30;

export function renderLevels(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Levels', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 40 + MAX_LEVEL_STAGE * 54 + 20);
  const maxStage = Math.min(MAX_LEVEL_STAGE, s.stage);

  for (let st = 1; st <= MAX_LEVEL_STAGE; st++) {
    const era = eraForStage(st);
    const y = 50 + (st - 1) * 54 + sy;
    const unlocked = st <= maxStage;
    const boss = st % 5 === 0;
    const current = st === app.selectedStage;

    ctx.fillStyle = current ? '#E6EEFF' : '#FFFFFF';
    roundRectPath(ctx, 12, y, W - 24, 46, 6);
    ctx.fill();
    sketchRoundRect(ctx, 12, y, W - 24, 46, 6, unlocked ? (current ? C.blue : C.pencilDark) : C.grey, 1.5, null, 1300 + st, 0.3);

    txt(ctx, 'Stage ' + st, 26, y + 16, 13, unlocked ? C.ink : C.grey, 'left', '700');
    txt(ctx, era.name + (boss ? '  •  BOSS' : ''), 26, y + 34, 10, boss ? C.red : C.pencilDark, 'left', '600');

    if (unlocked) {
      blueButton(ctx, ui, 'levels:play', W - 92, y + 9, 70, 28, 'PLAY', { size: 11, data: st });
    } else {
      txt(ctx, 'LOCKED', W - 34, y + 23, 10, C.grey, 'right', '700');
    }
  }

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
