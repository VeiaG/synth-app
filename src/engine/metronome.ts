import type { Beat } from '../model/tempo-map.ts';
import type { AudioEngine } from './audio-engine.ts';
import type { Transport } from './transport.ts';

/**
 * Клік синтезований (шумовий сплеск + envelope), не семпл:
 * нульова затримка завантаження і жодних мережевих залежностей.
 */
export class Metronome {
  private beats: readonly Beat[] = [];
  private index = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private scheduled: { src: AudioBufferSourceNode; at: number }[] = [];
  private on = false;

  private readonly transport: Transport;
  private readonly audio: AudioEngine;

  constructor(transport: Transport, audio: AudioEngine) {
    this.transport = transport;
    this.audio = audio;
  }

  get enabled(): boolean {
    return this.on;
  }

  set enabled(value: boolean) {
    if (this.on === value) return;
    this.on = value;
    // Вимкнули — заплановані наперед кліки не мають дозвучувати.
    if (!value) this.cancelScheduled();
  }

  setBeats(beats: readonly Beat[]) {
    this.beats = beats;
  }

  /**
   * Скасувати кліки, заплановані на майбутнє. Джерело, якому stop() припадає
   * раніше за start(), просто не звучить — саме це нам і треба.
   * Без цього відлік дограє вже після паузи чи перемотки.
   */
  cancelScheduled() {
    const now = this.audio.ctx.currentTime;
    const keep: typeof this.scheduled = [];
    for (const entry of this.scheduled) {
      if (entry.at > now) {
        try {
          entry.src.stop();
        } catch {
          // Джерело вже зупинилось — нічого робити.
        }
      } else keep.push(entry);
    }
    this.scheduled = keep;
  }

  resyncTo(songTime: number) {
    let lo = 0;
    let hi = this.beats.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.beats[mid].time < songTime) lo = mid + 1;
      else hi = mid;
    }
    this.index = lo;
  }

  /** Викликається з того ж 25-мс тику, що й планувальник нот. */
  schedule(songTime: number, lookAhead: number) {
    if (!this.on) return;
    const horizon = songTime + lookAhead;
    while (this.index < this.beats.length) {
      const beat = this.beats[this.index];
      if (beat.time > horizon) break;
      this.index++;
      if (beat.time < songTime - 0.1) continue;
      this.click(this.transport.audioTimeOf(beat.time), beat.isBarStart);
    }
  }

  /** Разовий клік у заданий audio-час — для відліку перед стартом. */
  click(at: number, accent: boolean) {
    const ctx = this.audio.ctx;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.05);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const time = Math.max(at, ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = accent ? 2400 : 1600;
    filter.Q.value = 2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 1 : 0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    src.connect(filter).connect(gain).connect(this.audio.metronomeOutput);
    src.start(time);
    src.stop(time + 0.06);

    const entry = { src, at: time };
    this.scheduled.push(entry);
    src.onended = () => {
      const i = this.scheduled.indexOf(entry);
      if (i >= 0) this.scheduled.splice(i, 1);
    };
  }
}
