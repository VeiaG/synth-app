import { pitchName } from '../../model/chords.ts';
import type { Frame } from '../frame.ts';
import { handColor, theme } from '../theme.ts';

/**
 * Прямокутник = нота, висота = тривалість, колір = рука, насиченість = стан.
 * Ноти з низькою впевненістю розділення позначені пунктиром: «перевір мене».
 */
export function drawFallingNotes(frame: Frame) {
  const { ctx, layout, engine, settings, songTime, visible, now } = frame;
  const expected = new Set(engine.practice.expectedPitches);
  const pulse = 0.6 + 0.4 * Math.sin(now * 6);
  const activeHands = engine.activeHands();

  for (const note of visible) {
    const key = layout.keyByPitch.get(note.pitch);
    if (!key) continue;

    const yStart = layout.yOf(note.time, songTime);
    const yEnd = layout.yOf(note.time + note.duration, songTime);
    const top = Math.min(yStart, yEnd);
    const height = Math.max(4, Math.abs(yEnd - yStart));
    const inset = Math.min(2, key.width * 0.12);
    const x = key.x + inset;
    const width = Math.max(2, key.width - inset * 2);

    const state = engine.practice.noteState.get(note.id);
    const isExpected = expected.has(note.pitch) && Math.abs(yStart - layout.hitLineY) < 40;
    const passive = !activeHands.has(note.hand);

    // Колір ЗАВЖДИ означає руку — стан ноти його не затирає, інакше в
    // найпотрібніший момент незрозуміло, якою рукою грати.
    // Стан показуємо прозорістю й обведенням.
    let alpha: number;
    if (note.hidden) alpha = 0.1;
    else if (state === 'hit') alpha = 0.3;
    else if (state === 'missed') alpha = 0.45;
    else if (isExpected) alpha = pulse;
    else alpha = passive ? 0.5 : 1;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = handColor(note.hand, passive);
    roundRect(ctx, x, top, width, height, Math.min(4, width / 2));
    ctx.fill();

    ctx.globalAlpha = 1;
    if (note.hidden) {
      // Ледь помітний контур: щоб знайти ноту й повернути її середньою кнопкою.
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = handColor(note.hand);
      ctx.setLineDash([2, 4]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      continue;
    }
    if (state === 'missed') {
      ctx.strokeStyle = theme.missed;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (isExpected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (note.pitch !== note.originalPitch) {
      // Нота перенесена в іншу октаву, щоб влізти в твій інструмент —
      // корисно бачити, що у файлі вона стоїть інакше.
      ctx.strokeStyle = theme.folded;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const edge = layout.direction === 'down' ? top + height - 1 : top + 1;
      ctx.moveTo(x, edge);
      ctx.lineTo(x + width, edge);
      ctx.stroke();
    } else if (note.handConfidence > 0 && note.handConfidence < 0.5) {
      // Алгоритм не впевнений, якою рукою це грати — перевір і виправ кліком.
      ctx.strokeStyle = theme.unsure;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (settings.noteLabels !== 'off' && height >= 14 && width >= 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.font = `${Math.min(11, width * 0.7)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const label = pitchName(
        note.pitch,
        settings.noteLabels === 'letters-octave',
      );
      const labelY =
        layout.direction === 'down' ? top + height - 3 : top + 12;
      ctx.fillText(label, x + width / 2, labelY);
      ctx.textBaseline = 'alphabetic';
    }
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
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
