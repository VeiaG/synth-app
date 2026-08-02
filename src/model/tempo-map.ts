import type { TempoChange, TimeSig } from './types.ts';

interface TempoSegment {
  tick: number;
  time: number; // секунди на початку сегмента при 100%
  secPerTick: number;
  bpm: number;
}

export interface Beat {
  tick: number;
  time: number;
  bar: number; // 1-based
  beat: number; // 1-based всередині такту
  isBarStart: boolean;
}

/**
 * Двостороння конвертація tick ↔ секунди ↔ такти.
 * `tick` — джерело істини; час завжди рахується при tempoScale = 1,
 * масштаб швидкості накладає транспорт, а не ця мапа.
 */
export class TempoMap {
  readonly ppq: number;
  private readonly segments: TempoSegment[];
  private readonly timeSigs: TimeSig[];
  private beatGrid: Beat[] = [];
  private barStarts: number[] = []; // barStarts[i] = tick початку такту (i+1)

  constructor(
    ppq: number,
    tempos: TempoChange[],
    timeSigs: TimeSig[],
    durationTicks: number,
  ) {
    this.ppq = ppq;
    const sortedTempos = [...tempos].sort((a, b) => a.tick - b.tick);
    if (sortedTempos.length === 0 || sortedTempos[0].tick > 0) {
      sortedTempos.unshift({ tick: 0, bpm: 120 });
    }
    this.segments = [];
    let time = 0;
    for (let i = 0; i < sortedTempos.length; i++) {
      const t = sortedTempos[i];
      const secPerTick = 60 / (t.bpm * ppq);
      if (i > 0) {
        const prev = this.segments[i - 1];
        time = prev.time + (t.tick - prev.tick) * prev.secPerTick;
      }
      this.segments.push({ tick: t.tick, time, secPerTick, bpm: t.bpm });
    }

    this.timeSigs = [...timeSigs].sort((a, b) => a.tick - b.tick);
    if (this.timeSigs.length === 0 || this.timeSigs[0].tick > 0) {
      this.timeSigs.unshift({ tick: 0, numerator: 4, denominator: 4 });
    }
    this.buildBeatGrid(durationTicks);
  }

  private buildBeatGrid(durationTicks: number) {
    // Сітка будується один раз: рендер і луп читають її кожен кадр.
    const endTick = durationTicks + 1;
    let tick = 0;
    let bar = 1;
    let sigIndex = 0;
    const grid: Beat[] = [];
    const bars: number[] = [];
    let guard = 0;
    while (tick < endTick && guard++ < 100_000) {
      while (
        sigIndex + 1 < this.timeSigs.length &&
        this.timeSigs[sigIndex + 1].tick <= tick
      ) {
        sigIndex++;
      }
      const sig = this.timeSigs[sigIndex];
      const ticksPerBeat = (this.ppq * 4) / sig.denominator;
      bars.push(tick);
      for (let b = 0; b < sig.numerator; b++) {
        const beatTick = tick + b * ticksPerBeat;
        grid.push({
          tick: beatTick,
          time: this.tickToTime(beatTick),
          bar,
          beat: b + 1,
          isBarStart: b === 0,
        });
      }
      tick += ticksPerBeat * sig.numerator;
      bar++;
    }
    this.beatGrid = grid;
    this.barStarts = bars;
  }

  tickToTime(tick: number): number {
    const seg = this.segmentAtTick(tick);
    return seg.time + (tick - seg.tick) * seg.secPerTick;
  }

  timeToTick(time: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.segments[mid].time <= time) lo = mid;
      else hi = mid - 1;
    }
    const seg = this.segments[lo];
    return seg.tick + (time - seg.time) / seg.secPerTick;
  }

  bpmAt(tick: number): number {
    return this.segmentAtTick(tick).bpm;
  }

  timeSigAt(tick: number): TimeSig {
    let result = this.timeSigs[0];
    for (const s of this.timeSigs) {
      if (s.tick <= tick) result = s;
      else break;
    }
    return result;
  }

  private segmentAtTick(tick: number): TempoSegment {
    let lo = 0;
    let hi = this.segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.segments[mid].tick <= tick) lo = mid;
      else hi = mid - 1;
    }
    return this.segments[lo];
  }

  get beats(): readonly Beat[] {
    return this.beatGrid;
  }

  get barCount(): number {
    return this.barStarts.length;
  }

  /** Номер такту (1-based) у позиції tick. */
  barAt(tick: number): number {
    let lo = 0;
    let hi = this.barStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.barStarts[mid] <= tick) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  }

  /** Tick початку такту (1-based, кламп у межі треку). */
  barStartTick(bar: number): number {
    const i = Math.max(0, Math.min(this.barStarts.length - 1, bar - 1));
    return this.barStarts[i];
  }

  /** Найближчий початок такту до tick. */
  snapToBar(tick: number): number {
    const bar = this.barAt(tick);
    const start = this.barStartTick(bar);
    const next =
      bar < this.barStarts.length ? this.barStartTick(bar + 1) : start;
    if (next === start) return start;
    return tick - start < next - tick ? start : next;
  }

  /** Найближча доля до tick. */
  snapToBeat(tick: number): number {
    const beats = this.beatGrid;
    if (beats.length === 0) return tick;
    let lo = 0;
    let hi = beats.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (beats[mid].tick <= tick) lo = mid;
      else hi = mid - 1;
    }
    const cur = beats[lo].tick;
    const nxt = lo + 1 < beats.length ? beats[lo + 1].tick : cur;
    if (nxt === cur) return cur;
    return tick - cur < nxt - tick ? cur : nxt;
  }

  /** Тривалість одного такту в тіках у позиції tick. */
  barLengthTicks(tick: number): number {
    const sig = this.timeSigAt(tick);
    return ((this.ppq * 4) / sig.denominator) * sig.numerator;
  }
}
