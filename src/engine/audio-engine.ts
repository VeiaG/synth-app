import { SampleLoader, SplendidGrandPiano } from 'smplr';

type Source = 'track' | 'user' | 'preview';
type StopFn = (time?: number) => void;

interface Voice {
  pitch: number;
  stop: StopFn;
  songTime: number;
  source: Source;
}

/**
 * Аудіо: два інстанси семплера (трек / твоя гра) на спільному завантажувачі
 * семплів — щоб мати роздільні гучності без подвійного завантаження буферів.
 * Педаль (CC64) обробляється тут, а не в семплері: відпущені при педалі ноти
 * тримаються до її відпускання.
 */
export class AudioEngine {
  readonly ctx: AudioContext;
  private readonly trackGain: GainNode;
  private readonly userGain: GainNode;
  private readonly metroGain: GainNode;
  private trackPiano: ReturnType<typeof SplendidGrandPiano> | null = null;
  private userPiano: ReturnType<typeof SplendidGrandPiano> | null = null;

  private voices: Voice[] = [];
  private readonly held = new Map<string, Voice>();
  private readonly sustained = new Map<Source, Set<string>>([
    ['track', new Set()],
    ['user', new Set()],
    ['preview', new Set()],
  ]);
  private readonly pedalDown = new Map<Source, boolean>([
    ['track', false],
    ['user', false],
    ['preview', false],
  ]);

  ready = false;
  loadProgress = 0;
  onReadyChange: ((ready: boolean, progress: number) => void) | null = null;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.trackGain = this.ctx.createGain();
    this.userGain = this.ctx.createGain();
    this.metroGain = this.ctx.createGain();
    this.trackGain.gain.value = 0.8;
    this.userGain.gain.value = 0.9;
    this.metroGain.gain.value = 0.5;
    this.trackGain.connect(this.ctx.destination);
    this.userGain.connect(this.ctx.destination);
    this.metroGain.connect(this.ctx.destination);
  }

  async load(): Promise<void> {
    if (this.trackPiano) return;
    const loader = SampleLoader(this.ctx);
    this.trackPiano = SplendidGrandPiano(this.ctx, {
      destination: this.trackGain,
      loader,
      onLoadProgress: (p) => {
        this.loadProgress = p.total ? p.loaded / p.total : 0;
        this.onReadyChange?.(this.ready, this.loadProgress);
      },
    });
    this.userPiano = SplendidGrandPiano(this.ctx, {
      destination: this.userGain,
      loader,
    });
    await Promise.all([this.trackPiano.ready, this.userPiano.ready]);
    this.ready = true;
    this.loadProgress = 1;
    this.onReadyChange?.(true, 1);
  }

  async resume(): Promise<void> {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  get outputLatency(): number {
    return this.ctx.outputLatency || this.ctx.baseLatency || 0;
  }

  setVolumes(track: number, user: number, metronome: number) {
    this.trackGain.gain.value = track;
    this.userGain.gain.value = user;
    this.metroGain.gain.value = metronome;
  }

  get metronomeOutput(): GainNode {
    return this.metroGain;
  }

  private piano(source: Source) {
    // Прослуховування доріжки йде тим самим каналом, що й трек.
    return source === 'user' ? this.userPiano : this.trackPiano;
  }

  private key(source: Source, pitch: number) {
    return `${source}:${pitch}`;
  }

  /**
   * @param time audio-час старту
   * @param duration якщо задано — нота гаситься сама (відтворення треку)
   * @param songTime позиція в пісні; потрібна для cancelScheduledAfter
   */
  noteOn(
    source: Source,
    pitch: number,
    velocity: number,
    time: number,
    duration?: number,
    songTime = 0,
  ) {
    const piano = this.piano(source);
    if (!piano) return;
    const key = this.key(source, pitch);
    // Повторний натиск тієї самої висоти гасить попередній голос.
    const existing = this.held.get(key);
    if (existing) {
      existing.stop(time);
      this.held.delete(key);
    }
    const stop = piano.start({
      note: pitch,
      velocity: Math.max(1, Math.round(velocity * 127)),
      time,
      duration: duration ?? null,
    });
    const voice: Voice = { pitch, stop, songTime, source };
    this.voices.push(voice);
    if (duration === undefined) this.held.set(key, voice);
  }

  noteOff(source: Source, pitch: number, time: number) {
    const key = this.key(source, pitch);
    if (this.pedalDown.get(source)) {
      this.sustained.get(source)!.add(key);
      return;
    }
    const voice = this.held.get(key);
    if (!voice) return;
    voice.stop(time);
    this.held.delete(key);
  }

  setPedal(source: Source, down: boolean, time?: number) {
    const at = time ?? this.ctx.currentTime;
    const was = this.pedalDown.get(source);
    this.pedalDown.set(source, down);
    if (was && !down) {
      const set = this.sustained.get(source)!;
      for (const key of set) {
        const voice = this.held.get(key);
        if (voice) {
          voice.stop(at);
          this.held.delete(key);
        }
      }
      set.clear();
    }
  }

  isPedalDown(source: Source): boolean {
    return this.pedalDown.get(source) ?? false;
  }

  /** Прибити всі голоси, заплановані пізніше за задану позицію в пісні. */
  cancelScheduledAfter(songTime: number, fadeMs = 15) {
    // Частина з них могла щойно зазвучати — тому не «зараз», а з коротким fade.
    const at = this.ctx.currentTime + fadeMs / 1000;
    const keep: Voice[] = [];
    for (const voice of this.voices) {
      if (voice.source === 'track' && voice.songTime >= songTime) {
        voice.stop(at);
      } else {
        keep.push(voice);
      }
    }
    this.voices = keep;
  }

  /** Скид усього, що звучить. fadeMs > 0 — щоб не було клацання на seek. */
  allNotesOff(source?: Source, fadeMs = 15) {
    const at = this.ctx.currentTime + fadeMs / 1000;
    const keep: Voice[] = [];
    for (const voice of this.voices) {
      if (source && voice.source !== source) {
        keep.push(voice);
        continue;
      }
      voice.stop(at);
    }
    this.voices = keep;
    for (const [key, voice] of [...this.held]) {
      if (source && voice.source !== source) continue;
      this.held.delete(key);
    }
    for (const [src, set] of this.sustained) {
      if (!source || src === source) set.clear();
    }
  }

  /** Скидає педаль відтворення треку. Фізичну педаль користувача не чіпає. */
  releaseTrackSustain() {
    this.setPedal('track', false);
  }

  /** Прибирання голосів, що вже точно відзвучали. Викликається з планувальника. */
  gcVoices(songTime: number) {
    if (this.voices.length < 256) return;
    this.voices = this.voices.filter((v) => v.songTime > songTime - 10);
  }
}
