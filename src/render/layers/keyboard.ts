import type { Engine } from '../../engine/engine.ts';
import type { Layout } from '../layout.ts';
import { handColor, theme } from '../theme.ts';

/**
 * Статична частина клавіатури живе в offscreen-канвасі й перемальовується
 * тільки при зміні розміру — щоб не платити за неї 60 разів на секунду.
 */
export class KeyboardLayer {
  private base: HTMLCanvasElement | null = null;
  private baseKey = '';

  private ensureBase(layout: Layout, dpr: number) {
    const key = `${layout.width}x${layout.keyboardHeight}:${layout.minPitch}-${layout.maxPitch}:${dpr}`;
    if (this.base && this.baseKey === key) return this.base;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(layout.width * dpr));
    canvas.height = Math.max(1, Math.round(layout.keyboardHeight * dpr));
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    drawBaseKeys(ctx, layout);
    this.base = canvas;
    this.baseKey = key;
    return canvas;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    layout: Layout,
    engine: Engine,
    dpr: number,
  ) {
    const top = layout.direction === 'down' ? layout.hitLineY : 0;
    const base = this.ensureBase(layout, dpr);
    if (layout.direction === 'up') {
      // Клавіатура зверху: чорні клавіші мають дивитись на лінію удару.
      ctx.save();
      ctx.translate(0, top + layout.keyboardHeight);
      ctx.scale(1, -1);
      ctx.drawImage(base, 0, 0, layout.width, layout.keyboardHeight);
      ctx.restore();
    } else {
      ctx.drawImage(base, 0, top, layout.width, layout.keyboardHeight);
    }

    const expected = new Set(engine.practice.expectedPitches);
    const expectedHand = new Map<number, 'left' | 'right'>();
    const chunk = engine.practice.currentChunk;
    if (chunk) {
      for (const note of chunk.notes) expectedHand.set(note.pitch, note.hand);
    }

    for (const key of layout.keys) {
      const pressed = engine.practice.heldPitches.has(key.pitch);
      const wrong = engine.practice.wrongPitches.has(key.pitch);
      const isExpected = expected.has(key.pitch);
      if (!pressed && !wrong && !isExpected) continue;

      const height = key.black
        ? layout.keyboardHeight * 0.62
        : layout.keyboardHeight;
      const y =
        layout.direction === 'down'
          ? top
          : top + layout.keyboardHeight - height;

      let color: string;
      let alpha = 0.85;
      if (wrong) color = theme.wrong;
      else if (pressed) color = '#ffffff';
      else {
        color = handColor(expectedHand.get(key.pitch) ?? 'right');
        alpha = 0.55;
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(key.x, y, key.width, height);
      ctx.globalAlpha = 1;
    }

    // Рамка клавіатури зверху.
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, top + 0.5);
    ctx.lineTo(layout.width, top + 0.5);
    ctx.stroke();
  }
}

function drawBaseKeys(ctx: CanvasRenderingContext2D, layout: Layout) {
  const h = layout.keyboardHeight;
  for (const key of layout.keys) {
    if (key.black) continue;
    ctx.fillStyle = theme.whiteKey;
    ctx.fillRect(key.x, 0, key.width, h);
    ctx.strokeStyle = theme.whiteKeyEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(key.x + 0.5, 0.5, key.width - 1, h - 1);
    if (key.pitch % 12 === 0 && key.width > 14) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.font = '9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`C${Math.floor(key.pitch / 12) - 1}`, key.x + key.width / 2, h - 4);
    }
  }
  for (const key of layout.keys) {
    if (!key.black) continue;
    ctx.fillStyle = theme.blackKey;
    ctx.fillRect(key.x, 0, key.width, h * 0.62);
    ctx.strokeStyle = theme.blackKeyEdge;
    ctx.strokeRect(key.x + 0.5, 0.5, key.width - 1, h * 0.62 - 1);
  }
}
