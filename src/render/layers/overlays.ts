import { t } from '../../i18n/index.ts';
import type { Frame } from '../frame.ts';
import { theme } from '../theme.ts';

/** Зона лупа: затемнення поза межами + лінії A/B прямо на полотні (§11.3). */
export function drawLoopZone(frame: Frame) {
  const { ctx, layout, engine, tempoMap, songTime } = frame;
  const loop = engine.loop;
  if (!loop || !engine.loopEnabled) return;
  const yA = layout.yOf(tempoMap.tickToTime(loop.startTick), songTime);
  const yB = layout.yOf(tempoMap.tickToTime(loop.endTick), songTime);
  const top = Math.min(yA, yB);
  const bottom = Math.max(yA, yB);

  ctx.fillStyle = theme.loopShade;
  ctx.fillRect(0, 0, layout.width, Math.max(0, top));
  ctx.fillRect(0, bottom, layout.width, Math.max(0, layout.height - bottom));

  ctx.strokeStyle = theme.loopEdge;
  ctx.lineWidth = 2;
  for (const [y, label] of [
    [yA, 'A'],
    [yB, 'B'],
  ] as const) {
    if (y < -20 || y > layout.height + 20) continue;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(layout.width, y);
    ctx.stroke();
    ctx.fillStyle = theme.loopEdge;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 6, y - 5);
  }
}

export function drawHitLine(frame: Frame) {
  const { ctx, layout } = frame;
  ctx.strokeStyle = theme.hitLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, layout.hitLineY);
  ctx.lineTo(layout.width, layout.hitLineY);
  ctx.stroke();
}

/** Стрічка назв акордів над лінією удару — гармонія без нотного стану. */
export function drawChordRibbon(frame: Frame) {
  const { ctx, layout, chords, songTime, settings } = frame;
  if (!settings.showChords || chords.length === 0) return;

  let current = '';
  let next: { name: string; time: number } | null = null;
  for (let i = 0; i < chords.length; i++) {
    if (chords[i].time <= songTime + 0.05) current = chords[i].name;
    else {
      next = chords[i];
      break;
    }
  }

  const y =
    layout.direction === 'down' ? layout.hitLineY - 12 : layout.hitLineY + 26;
  ctx.textAlign = 'center';
  if (current) {
    ctx.fillStyle = theme.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(current, layout.width / 2, y);
  }
  if (next && next.time - songTime < layout.lookAheadSeconds) {
    ctx.fillStyle = theme.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(next.name, layout.width / 2 + 90, y);
  }
}

export function drawStatus(frame: Frame) {
  const { ctx, layout, engine, tempoMap, songTime } = frame;
  const tick = tempoMap.timeToTick(songTime);
  const bar = tempoMap.barAt(tick);
  ctx.fillStyle = theme.textDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const bpm = Math.round(tempoMap.bpmAt(tick) * engine.transport.tempoScale);
  ctx.fillText(
    t('canvas.status', {
      bar,
      total: tempoMap.barCount,
      bpm,
      percent: Math.round(engine.transport.tempoScale * 100),
    }),
    layout.width - 8,
    18,
  );

  if (engine.practice.isWaiting) {
    ctx.fillStyle = theme.waiting;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAITING', layout.width / 2, 26);
  }
}

/** Відлік «3-2-1» перед стартом. */
export function drawCountIn(frame: Frame, beatsLeft: number) {
  const { ctx, layout } = frame;
  if (beatsLeft <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.fillStyle = theme.text;
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(beatsLeft), layout.width / 2, layout.height / 2);
  ctx.textBaseline = 'alphabetic';
}
