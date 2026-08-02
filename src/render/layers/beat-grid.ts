import type { Frame } from '../frame.ts';
import { theme } from '../theme.ts';

/** Сітка тактів і долей — без неї неможливо зорієнтуватись і поставити A–B. */
export function drawBeatGrid(frame: Frame) {
  const { ctx, layout, tempoMap, songTime } = frame;
  const from = songTime - 0.5;
  const to = songTime + layout.lookAheadSeconds;
  const beats = tempoMap.beats;

  let lo = 0;
  let hi = beats.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid].time < from) lo = mid + 1;
    else hi = mid;
  }

  ctx.lineWidth = 1;
  for (let i = lo; i < beats.length; i++) {
    const beat = beats[i];
    if (beat.time > to) break;
    const y = Math.round(layout.yOf(beat.time, songTime)) + 0.5;
    ctx.strokeStyle = beat.isBarStart ? theme.gridBar : theme.gridLine;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(layout.width, y);
    ctx.stroke();
    if (beat.isBarStart) {
      ctx.fillStyle = theme.textDim;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(beat.bar), 4, y - 4);
    }
  }
}
