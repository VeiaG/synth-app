/**
 * Годинник. Єдине джерело музичного часу.
 *
 *   songTime = (audioNow - anchorAudioTime) * tempoScale + anchorSongTime
 *
 * Ніяких Date.now() і setInterval — тільки AudioContext.currentTime.
 */
export class Transport {
  private anchorAudio = 0;
  private anchorSong = 0;
  private running = false;
  private gateBlocked = false;
  private scale = 1;
  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.anchorAudio = ctx.currentTime;
  }

  get songTime(): number {
    if (!this.running || this.gateBlocked) return this.anchorSong;
    return (
      (this.ctx.currentTime - this.anchorAudio) * this.scale + this.anchorSong
    );
  }

  get isPlaying(): boolean {
    return this.running;
  }

  /** Заблокований wait-gate: час стоїть, але це не «пауза» для UI. */
  get blocked(): boolean {
    return this.gateBlocked;
  }

  get tempoScale(): number {
    return this.scale;
  }

  /** Audio-час, у який настане заданий songTime. Валідно лише поки рух не зупинено. */
  audioTimeOf(songTime: number): number {
    return this.anchorAudio + (songTime - this.anchorSong) / this.scale;
  }

  private reanchor() {
    const now = this.songTime;
    this.anchorSong = now;
    this.anchorAudio = this.ctx.currentTime;
  }

  play() {
    if (this.running) return;
    this.anchorAudio = this.ctx.currentTime;
    this.running = true;
  }

  pause() {
    if (!this.running) return;
    this.reanchor();
    this.running = false;
  }

  setTempoScale(scale: number) {
    if (scale === this.scale) return;
    this.reanchor(); // без перевстановлення якоря позиція стрибне
    this.scale = scale;
  }

  setBlocked(blocked: boolean) {
    if (blocked === this.gateBlocked) return;
    this.reanchor();
    this.gateBlocked = blocked;
  }

  /** Жорстке встановлення позиції. Викликається тільки з Engine.seek(). */
  setAnchor(songTime: number) {
    this.anchorSong = songTime;
    this.anchorAudio = this.ctx.currentTime;
  }
}
