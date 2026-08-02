import type { NoteEvent } from '../model/types.ts';
import type { AudioEngine } from './audio-engine.ts';
import type { Transport } from './transport.ts';

/**
 * Look-ahead планувальник (схема Кріса Вілсона): кожні 25 мс дивимось уперед
 * і плануємо аудіо-події на точний час.
 *
 * У wait-mode вікно мале (40 мс), бо час може зупинитись будь-якої миті
 * і заплановане доведеться скасовувати.
 */
export class Scheduler {
  private notes: NoteEvent[] = [];
  private index = 0;
  private lastSongTime = 0;

  /** Ноти яких рук програма озвучує сама. Решту грає користувач. */
  shouldPlay: (note: NoteEvent) => boolean = () => true;
  /** Верхня межа планування (кінець лупа), у секундах пісні. */
  horizonLimit: number | null = null;
  waitMode = false;

  private readonly transport: Transport;
  private readonly audio: AudioEngine;

  constructor(transport: Transport, audio: AudioEngine) {
    this.transport = transport;
    this.audio = audio;
  }

  setNotes(notes: NoteEvent[]) {
    this.notes = notes;
    this.resetTo(this.lastSongTime);
  }

  /** Переставити курсор планування. Викликається тільки з Engine.seek(). */
  resetTo(songTime: number) {
    this.lastSongTime = songTime;
    let lo = 0;
    let hi = this.notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.notes[mid].time < songTime) lo = mid + 1;
      else hi = mid;
    }
    this.index = lo;
  }

  /** Викликається з єдиного 25-мс тику Engine. */
  pump(songTime: number) {
    if (!this.transport.isPlaying || this.transport.blocked) return;
    this.lastSongTime = songTime;
    const lookAhead = this.waitMode ? 0.04 : 0.12;
    let horizon = songTime + lookAhead;
    if (this.horizonLimit !== null) {
      horizon = Math.min(horizon, this.horizonLimit);
    }

    while (this.index < this.notes.length) {
      const note = this.notes[this.index];
      if (note.time > horizon) break;
      this.index++;
      if (!this.shouldPlay(note)) continue;
      const at = Math.max(
        this.audio.ctx.currentTime,
        this.transport.audioTimeOf(note.time),
      );
      this.audio.noteOn(
        'track',
        note.pitch,
        note.velocity,
        at,
        note.audioDuration / this.transport.tempoScale,
        note.time,
      );
    }
    this.audio.gcVoices(songTime);
  }
}
