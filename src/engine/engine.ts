import { buildTempoMap } from '../model/parse-midi.ts';
import type { TempoMap } from '../model/tempo-map.ts';
import {
  isAudibleNote,
  isPlayedByUser,
  isPracticeNote,
} from '../model/track-roles.ts';
import type {
  AppSettings,
  Hand,
  HandsMode,
  NoteEvent,
  PlayMode,
  Song,
} from '../model/types.ts';
import { AudioEngine } from './audio-engine.ts';
import { MidiInput, type MidiDevice, type MidiSupport } from './midi-input.ts';
import { Metronome } from './metronome.ts';
import { PracticeEngine } from './practice-engine.ts';
import { Scheduler } from './scheduler.ts';
import { Transport } from './transport.ts';

const TICK_MS = 25;

/**
 * Менше нот — це не спроба, а випадковий тик по клавіші. Такі «проходи»
 * лише засмічували б історію й теплову карту.
 */
const MIN_PASS_NOTES = 8;

export interface Loop {
  startTick: number;
  endTick: number;
}

/** Результат спроби. Ідентифікатор і час проставляє сховище, не рушій. */
export interface PassResult {
  songId: string;
  startTick: number;
  endTick: number;
  tempoScale: number;
  handsMode: HandsMode;
  playMode: PlayMode;
  hit: number;
  missed: number;
  wrong: number;
  clean: number;
  stumbled: number;
  errorsByBar: Record<number, number>;
  looped: boolean;
}

export interface EngineSnapshot {
  songTime: number;
  tick: number;
  bar: number;
  barCount: number;
  beatInBar: number;
  isPlaying: boolean;
  blocked: boolean;
  waiting: boolean;
  countingIn: boolean;
  tempoScale: number;
  bpm: number;
  loop: Loop | null;
  loopEnabled: boolean;
  loopPass: number;
  handsMode: HandsMode;
  playMode: PlayMode;
  /** Оцінка поточної спроби в поточному режимі — див. `PracticeEngine.score`. */
  accuracy: number;
  stats: { hit: number; missed: number; wrong: number; clean: number; stumbled: number };
  audioReady: boolean;
  audioProgress: number;
  midiSupport: MidiSupport;
  midiDevices: MidiDevice[];
  activeDeviceId: string | null;
  pedalDown: boolean;
  durationSec: number;
  previewingTrack: number | null;
}

const HANDS: Record<HandsMode, Hand[]> = {
  both: ['left', 'right'],
  right: ['right'],
  left: ['left'],
};

/**
 * Фасад: збирає транспорт, планувальник, аудіо, вхід і практику докупи.
 * Один інстанс на застосунок, живе поза React-деревом.
 */
export class Engine {
  readonly audio = new AudioEngine();
  readonly transport: Transport;
  readonly scheduler: Scheduler;
  readonly practice = new PracticeEngine();
  readonly metronome: Metronome;
  readonly midi: MidiInput;

  song: Song | null = null;
  tempoMap: TempoMap | null = null;
  private timer: number | null = null;

  handsMode: HandsMode = 'both';
  playMode: PlayMode = 'practice';
  loop: Loop | null = null;
  loopEnabled = false;
  loopPass = 0;
  /** Скільки кіл поспіль пройдено чисто — гейт автопришвидшення. */
  private cleanLoopStreak = 0;
  settings: AppSettings;

  private countInEndsAt: number | null = null;
  private pauseUntil: number | null = null;
  private previousPositionTick: number | null = null;
  private wasPlayingBeforeSeek = false;

  private midiSupport: MidiSupport = 'ok';
  private midiDevices: MidiDevice[] = [];

  onSnapshot: ((snapshot: EngineSnapshot) => void) | null = null;
  onNotesChanged: (() => void) | null = null;
  /** Спроба завершилась — є що записати в історію. */
  onPassComplete: ((pass: PassResult) => void) | null = null;
  private lastPublish = 0;
  private passStartTick = 0;

  constructor(settings: AppSettings) {
    this.settings = settings;
    this.transport = new Transport(this.audio.ctx);
    this.scheduler = new Scheduler(this.transport, this.audio);
    this.metronome = new Metronome(this.transport, this.audio);
    this.midi = new MidiInput(this.audio.ctx);
    this.practice.onChunkPassed = (chunkTime) => {
      // Хвіст: стрибаємо рівно на chunk.time, інакше ритм пливе.
      // Курсор планувальника НЕ відкочуємо — інакше вже заплановані
      // ноти пасивної руки прозвучать удруге.
      this.transport.setAnchor(chunkTime);
    };
    this.applySettings(settings);
    this.wireMidi();
  }

  async init(): Promise<void> {
    this.midiSupport = await this.midi.init();
    this.midiDevices = this.midi.devices();
    if (this.settings.inputDeviceId) {
      this.midi.select(this.settings.inputDeviceId);
    } else {
      this.midi.autoSelect();
    }
    this.audio.onReadyChange = () => this.publish(true);
    void this.audio.load();
    // AudioContext стартує suspended: розблоковуємо на першій же взаємодії,
    // інакше твоя гра беззвучна, поки не натиснеш «Play».
    const unlock = () => void this.audio.resume();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    this.start();
  }

  private wireMidi() {
    this.midi.on('devicesChanged', (devices) => {
      this.midiDevices = devices;
      this.publish(true);
    });
    this.midi.on('noteOn', (pitch, velocity, audioTime) => {
      this.audio.noteOn('user', pitch, velocity, audioTime);
      this.practice.noteOn(pitch, this.audio.ctx.currentTime);
      for (const listener of this.noteListeners) listener(pitch);
    });
    this.midi.on('noteOff', (pitch, audioTime) => {
      this.audio.noteOff('user', pitch, audioTime);
      this.practice.noteOff(pitch);
    });
    this.midi.on('sustain', (down, audioTime) => {
      this.audio.setPedal('user', down, audioTime);
      this.publish(true);
    });
  }

  applySettings(settings: AppSettings) {
    this.settings = settings;
    this.audio.setVolumes(
      settings.trackVolume,
      settings.userVolume,
      settings.metronomeVolume,
    );
    this.midi.inputOffsetMs = settings.inputOffsetMs;
    this.practice.octaveTolerance = settings.octaveTolerance;
    this.practice.chordMode = settings.chordMode;
    this.practice.reachable = settings.deviceRange;
    this.metronome.enabled = settings.metronomeMode === 'always';
    this.refreshPlaybackFilter();
  }

  loadSong(song: Song) {
    // Спершу закриваємо спробу по попередньому треку — далі її вже нічим
    // не підписати: `this.song` стане іншим.
    this.endPass();
    this.song = song;
    this.tempoMap = buildTempoMap(song);
    this.metronome.setBeats(this.tempoMap.beats);
    this.practice.clearProgress();
    this.rebuildChunks();
    this.loop = null;
    this.loopEnabled = false;
    this.loopPass = 0;
    this.cleanLoopStreak = 0;
    this.seekTick(0);
  }

  /** Ноти, які граєш сам: вони формують чанки очікування. */
  practiceNotes: NoteEvent[] = [];
  /** Те саме плюс вимкнені вручну — їх видно привидами, щоб можна було повернути. */
  visualNotes: NoteEvent[] = [];
  /** Зростає при кожній зміні рук чи ролей — щоб інвалідувати кеші рендеру. */
  notesVersion = 0;

  /**
   * Змінилися руки або ролі доріжок — перебудувати похідні набори нот.
   * Планувальник бачить усе, що чути (гра + фон), практика — тільки гру.
   */
  rebuildChunks() {
    if (!this.song) return;
    this.practiceNotes = this.song.notes.filter(isPracticeNote);
    this.visualNotes = this.song.notes.filter(isPlayedByUser);
    this.scheduler.setNotes(this.song.notes.filter(isAudibleNote));
    this.scheduler.resetTo(this.transport.songTime);
    this.practice.setSong(this.practiceNotes, new Set(HANDS[this.handsMode]));
    this.practice.resetTo(this.transport.songTime);
    this.refreshPlaybackFilter();
    this.notesVersion++;
    this.onNotesChanged?.();
  }

  private refreshPlaybackFilter() {
    const active = new Set(HANDS[this.handsMode]);
    const soundAll = this.playMode === 'play' || this.settings.soundActiveHands;
    this.scheduler.shouldPlay = (note: NoteEvent) =>
      // Фон звучить завжди — він для того й фон.
      !isPracticeNote(note) || soundAll || !active.has(note.hand);
    this.scheduler.waitMode = this.playMode === 'practice';
    this.practice.waitMode = this.playMode === 'practice';
  }

  setHandsMode(mode: HandsMode) {
    this.handsMode = mode;
    this.rebuildChunks();
    this.publish(true);
  }

  setPlayMode(mode: PlayMode) {
    this.playMode = mode;
    this.refreshPlaybackFilter();
    this.publish(true);
  }

  setTempoScale(scale: number) {
    this.transport.setTempoScale(Math.max(0.25, Math.min(1.5, scale)));
    this.publish(true);
  }

  activeHands(): Set<Hand> {
    return new Set(HANDS[this.handsMode]);
  }

  // ── Транспорт ────────────────────────────────────────────────────────────

  private starting = false;

  async play() {
    // Прапорець потрібен через await: два швидкі Space інакше дадуть подвійний відлік.
    if (this.transport.isPlaying || this.starting) return;
    this.starting = true;
    try {
      await this.audio.resume();
      this.transport.play();
      if (this.settings.countInBars > 0) this.startCountIn();
      this.publish(true);
    } finally {
      this.starting = false;
    }
  }

  pause() {
    this.endPass();
    this.passStartTick = this.currentTick();
    this.transport.pause();
    this.transport.setBlocked(false);
    this.countInEndsAt = null;
    this.pauseUntil = null;
    this.audio.allNotesOff('track', 40);
    // Відлік і кліки метронома заплановані наперед — інакше дограють після паузи.
    this.metronome.cancelScheduled();
    this.publish(true);
  }

  togglePlay() {
    if (this.transport.isPlaying) this.pause();
    else void this.play();
  }

  private startCountIn() {
    if (!this.tempoMap) return;
    const tick = this.currentTick();
    const barTicks = this.tempoMap.barLengthTicks(tick);
    const barStart = this.tempoMap.barStartTick(this.tempoMap.barAt(tick));
    const beatSec =
      (this.tempoMap.tickToTime(barStart + barTicks) -
        this.tempoMap.tickToTime(barStart)) /
      this.tempoMap.timeSigAt(tick).numerator /
      this.transport.tempoScale;
    const beats =
      this.settings.countInBars * this.tempoMap.timeSigAt(tick).numerator;
    const now = this.audio.ctx.currentTime + 0.08;
    // Візуальний відлік є завжди; звук — лише якщо метроном не вимкнено зовсім.
    if (this.settings.metronomeMode !== 'off') {
      for (let i = 0; i < beats; i++) {
        this.metronome.click(
          now + i * beatSec,
          i % this.tempoMap.timeSigAt(tick).numerator === 0,
        );
      }
    }
    this.countInBeatSec = beatSec;
    this.countInEndsAt = now + beats * beatSec;
    this.transport.setBlocked(true);
  }

  private countInBeatSec = 0;

  /** Скільки долей відліку лишилось — для оверлея «3-2-1». */
  countInBeatsLeft(): number {
    if (this.countInEndsAt === null || this.countInBeatSec <= 0) return 0;
    const left =
      (this.countInEndsAt - this.audio.ctx.currentTime) / this.countInBeatSec;
    return Math.max(0, Math.ceil(left));
  }

  currentTick(): number {
    if (!this.tempoMap) return 0;
    return this.tempoMap.timeToTick(this.transport.songTime);
  }

  /**
   * §11.1 — ЄДИНА точка входу для будь-якої зміни позиції.
   * Виконується атомарно й завжди повністю: інакше рушій живе з даними
   * «з минулого» (висячі ноти, wait на акорд позаду, хвіст старого семпла).
   */
  seekTick(tick: number, options: { recordUndo?: boolean } = {}) {
    if (!this.tempoMap || !this.song) return;
    const clamped = Math.max(0, Math.min(this.song.durationTicks, tick));
    if (options.recordUndo) {
      this.previousPositionTick = this.currentTick();
    }
    // Стрибок обриває спробу: далі буде вже інший відрізок треку.
    this.endPass();
    const songTime = this.tempoMap.tickToTime(clamped);

    // 1. Зупинити рух часу, не міняючи play/pause для UI.
    this.wasPlayingBeforeSeek = this.transport.isPlaying;
    const wasAt = this.transport.songTime;
    this.transport.pause();
    // 2. Прибити заплановане, що ще не зазвучало.
    this.audio.cancelScheduledAfter(wasAt);
    // 3. Погасити те, що звучить: без fade буде клац, зі 100 мс — «хвіст».
    this.audio.allNotesOff('track', 15);
    // 4. Скинути педаль відтворення (фізичну педаль користувача — ні).
    this.audio.releaseTrackSustain();
    // 5. Перебудувати стан практики: WAITING, помилки, чанки.
    this.practice.resetTo(songTime);
    this.scheduler.resetTo(songTime);
    // 6. Нова позиція = джерело істини.
    this.transport.setAnchor(songTime);
    this.transport.setBlocked(false); // гарантія: seek ніколи не лишає blocked
    this.countInEndsAt = null;
    this.pauseUntil = null;
    // 7. Метроном: спершу зняти заплановане, потім переставити курсор.
    this.metronome.cancelScheduled();
    this.metronome.resyncTo(songTime);
    // 8. Повернути відтворення, якщо воно було.
    if (this.wasPlayingBeforeSeek) this.transport.play();
    this.passStartTick = clamped;
    this.publish(true);
  }

  // ── Проходи ──────────────────────────────────────────────────────────────

  /**
   * Зафіксувати спробу й почати рахувати наново.
   *
   * Прохід — це неперервний відрізок гри: від старту чи останнього стрибка
   * до паузи, кінця треку або замикання кола лупа. Без під'єднаної клавіатури
   * проходів не буває: дивитись, як трек грає сам, — не спроба.
   */
  private endPass(options: { looped?: boolean; region?: Loop } = {}) {
    const { hit, missed, wrong, clean, stumbled } = this.practice.stats;
    const substantial = hit + missed >= MIN_PASS_NOTES;
    if (this.song && substantial && this.practice.trackMisses) {
      // Кінець треку рушій проїжджає з запасом — межу підрізаємо, інакше
      // прохід «закінчувався б» за останнім тактом.
      const here = Math.min(this.currentTick(), this.song.durationTicks);
      const region = options.region ?? {
        startTick: Math.min(this.passStartTick, here),
        endTick: Math.max(this.passStartTick, here),
      };
      this.onPassComplete?.({
        songId: this.song.id,
        startTick: region.startTick,
        endTick: region.endTick,
        tempoScale: this.transport.tempoScale,
        handsMode: this.handsMode,
        playMode: this.playMode,
        hit,
        missed,
        wrong,
        clean,
        stumbled,
        errorsByBar: this.errorsByBar(),
        looped: options.looped ?? false,
      });
    }
    this.practice.clearProgress();
  }

  /** Помилки рушія прив'язані до тіків — для карти їх треба звести в такти. */
  private errorsByBar(): Record<number, number> {
    const out: Record<number, number> = {};
    if (!this.tempoMap) return out;
    for (const [tick, count] of this.practice.errorsByTick) {
      const bar = this.tempoMap.barAt(tick);
      out[bar] = (out[bar] ?? 0) + count;
    }
    return out;
  }

  seekBars(delta: number) {
    if (!this.tempoMap) return;
    const bar = this.tempoMap.barAt(this.currentTick());
    this.seekTick(this.tempoMap.barStartTick(bar + delta), {
      recordUndo: true,
    });
  }

  /** Backspace — повернутись туди, де був до останнього стрибка. */
  undoSeek() {
    if (this.previousPositionTick === null) return;
    const target = this.previousPositionTick;
    this.previousPositionTick = this.currentTick();
    this.seekTick(target);
  }

  // ── Луп ──────────────────────────────────────────────────────────────────

  setLoop(loop: Loop | null, options: { jumpToStart?: boolean } = {}) {
    if (loop && loop.endTick - loop.startTick < 1) loop = null;
    this.loop = loop;
    this.loopEnabled = loop !== null;
    this.loopPass = 0;
    this.cleanLoopStreak = 0;
    this.updateHorizon();
    if (loop && options.jumpToStart !== false) {
      this.seekTick(loop.startTick, { recordUndo: true });
    }
    this.publish(true);
  }

  toggleLoop() {
    if (!this.loop) return;
    this.loopEnabled = !this.loopEnabled;
    this.updateHorizon();
    this.publish(true);
  }

  /** Shift+L — залупити поточний такт. */
  loopCurrentBar() {
    if (!this.tempoMap) return;
    const bar = this.tempoMap.barAt(this.currentTick());
    this.setLoop({
      startTick: this.tempoMap.barStartTick(bar),
      endTick: this.tempoMap.barStartTick(bar + 1),
    });
  }

  /** Shift+←/→ — розширити/звузити луп на такт із кінця. */
  extendLoop(deltaBars: number) {
    if (!this.tempoMap || !this.loop) {
      if (deltaBars > 0) this.loopCurrentBar();
      return;
    }
    const endBar = this.tempoMap.barAt(this.loop.endTick);
    const startBar = this.tempoMap.barAt(this.loop.startTick);
    const nextEndBar = Math.max(startBar + 1, endBar + deltaBars);
    this.setLoop(
      {
        startTick: this.loop.startTick,
        endTick: this.tempoMap.barStartTick(nextEndBar),
      },
      { jumpToStart: false },
    );
  }

  /** A / B — поставити межу в поточній позиції. */
  setLoopMarker(which: 'A' | 'B') {
    if (!this.tempoMap || !this.song) return;
    const tick = this.tempoMap.snapToBar(this.currentTick());
    const current = this.loop ?? {
      startTick: 0,
      endTick: this.song.durationTicks,
    };
    const next =
      which === 'A'
        ? { startTick: tick, endTick: Math.max(tick + 1, current.endTick) }
        : { startTick: Math.min(current.startTick, tick - 1), endTick: tick };
    this.setLoop(next, { jumpToStart: false });
  }

  private loopHorizon: number | null = null;

  private updateHorizon() {
    this.loopHorizon =
      this.tempoMap && this.loop && this.loopEnabled
        ? this.tempoMap.tickToTime(this.loop.endTick)
        : null;
  }

  /**
   * Планувальник не має заглядати за поточний чанк очікування: інакше
   * акомпанемент, запланований за 40 мс до зупинки часу, прозвучить
   * посеред WAITING.
   */
  private effectiveHorizon(): number | null {
    let horizon = this.loopHorizon;
    if (this.playMode === 'practice') {
      const chunk = this.practice.currentChunk;
      if (chunk) {
        const limit = chunk.time - 1e-4;
        horizon = horizon === null ? limit : Math.min(horizon, limit);
      }
    }
    return horizon;
  }

  // ── Головний тик ─────────────────────────────────────────────────────────

  start() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  dispose() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.audio.allNotesOff();
  }

  private tick() {
    const now = this.audio.ctx.currentTime;
    const songTime = this.transport.songTime;
    this.practice.trackMisses = this.midi.activeDeviceId !== null;

    if (this.transport.isPlaying) {
      this.handleLoopEnd(songTime);
      this.handleSongEnd(songTime);
    }

    let blocked = false;
    if (this.countInEndsAt !== null) {
      if (now >= this.countInEndsAt) this.countInEndsAt = null;
      else blocked = true;
    }
    if (this.pauseUntil !== null) {
      if (now >= this.pauseUntil) this.pauseUntil = null;
      else blocked = true;
    }
    if (!blocked && this.transport.isPlaying) {
      blocked = this.practice.update(this.transport.songTime, now);
    }
    this.transport.setBlocked(blocked);

    this.scheduler.horizonLimit = this.effectiveHorizon();
    this.scheduler.pump(this.transport.songTime);
    if (this.transport.isPlaying && !this.transport.blocked) {
      this.metronome.schedule(this.transport.songTime, 0.15);
    }
    this.publish(false);
  }

  private handleLoopEnd(songTime: number) {
    if (!this.loop || !this.loopEnabled || !this.tempoMap) return;
    const endTime = this.tempoMap.tickToTime(this.loop.endTick);
    if (songTime < endTime) return;

    this.loopPass++;
    // «Після N чистих проходів» означає N поспіль, а не кожен N-й будь-який.
    // І прохід без жодної спроби (немає клавіатури — немає й акордів у
    // лічильнику) чистим не є: score там 1 тільки тому, що ділити нема що.
    const attempted = this.practice.stats.clean + this.practice.stats.stumbled;
    if (attempted > 0 && this.practice.score >= 0.95) this.cleanLoopStreak++;
    else this.cleanLoopStreak = 0;

    if (
      this.settings.loopAutoSpeedUp &&
      this.cleanLoopStreak >= this.settings.loopSpeedUpAfter
    ) {
      this.setTempoScale(this.transport.tempoScale + 0.05);
      this.cleanLoopStreak = 0;
    }
    // Коло замкнулось — це найцінніший вид проходу: межі відомі точно,
    // тож наступний прохід буде порівнюваний з цим.
    this.endPass({ looped: true, region: { ...this.loop } });
    this.seekTick(this.loop.startTick);
    if (this.settings.loopPauseSec > 0) {
      this.pauseUntil = this.audio.ctx.currentTime + this.settings.loopPauseSec;
    }
  }

  private handleSongEnd(songTime: number) {
    if (!this.song || !this.tempoMap) return;
    if (this.loopEnabled && this.loop) return;
    const endTime = this.tempoMap.tickToTime(this.song.durationTicks);
    if (songTime > endTime + 1) this.pause();
  }

  // ── Публікація стану в UI (30 Гц, не 60) ─────────────────────────────────

  private publish(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastPublish < 33) return;
    this.lastPublish = now;
    this.onSnapshot?.(this.snapshot());
  }

  snapshot(): EngineSnapshot {
    const songTime = this.transport.songTime;
    const tick = this.tempoMap ? this.tempoMap.timeToTick(songTime) : 0;
    const bar = this.tempoMap ? this.tempoMap.barAt(tick) : 1;
    const sig = this.tempoMap?.timeSigAt(tick);
    const barStart = this.tempoMap?.barStartTick(bar) ?? 0;
    const beatTicks = sig
      ? ((this.tempoMap?.ppq ?? 480) * 4) / sig.denominator
      : 480;
    return {
      songTime,
      tick,
      bar,
      barCount: this.tempoMap?.barCount ?? 0,
      beatInBar: Math.floor((tick - barStart) / beatTicks) + 1,
      isPlaying: this.transport.isPlaying,
      blocked: this.transport.blocked,
      waiting: this.practice.isWaiting,
      countingIn: this.countInEndsAt !== null,
      tempoScale: this.transport.tempoScale,
      bpm: (this.tempoMap?.bpmAt(tick) ?? 120) * this.transport.tempoScale,
      loop: this.loop,
      loopEnabled: this.loopEnabled,
      loopPass: this.loopPass,
      handsMode: this.handsMode,
      playMode: this.playMode,
      accuracy: this.practice.score,
      stats: { ...this.practice.stats },
      audioReady: this.audio.ready,
      audioProgress: this.audio.loadProgress,
      midiSupport: this.midiSupport,
      midiDevices: this.midiDevices,
      activeDeviceId: this.midi.activeDeviceId,
      pedalDown: this.audio.isPedalDown('user'),
      durationSec: this.tempoMap
        ? this.tempoMap.tickToTime(this.song?.durationTicks ?? 0)
        : 0,
      previewingTrack: this.previewingTrack,
    };
  }

  private readonly noteListeners = new Set<(pitch: number) => void>();

  /**
   * Підписка на сирі noteOn з клавіатури — для калібрування діапазону.
   * Повертає функцію відписки.
   */
  onUserNoteOn(listener: (pitch: number) => void): () => void {
    this.noteListeners.add(listener);
    return () => this.noteListeners.delete(listener);
  }

  selectDevice(id: string | null) {
    this.midi.select(id);
    this.publish(true);
  }

  private previewTimer: number | null = null;
  previewingTrack: number | null = null;

  /**
   * Прослухати доріжку окремо — щоб зрозуміти, що це за партія, перш ніж
   * вирішувати її долю. Грає з початку доріжки, поверх зупиненого транспорту.
   */
  previewTrack(trackIndex: number, seconds = 12) {
    if (!this.song || !this.tempoMap) return;
    this.stopPreview();
    this.pause();
    void this.audio.resume();

    const notes = this.song.notes.filter((n) => n.trackIndex === trackIndex);
    if (notes.length === 0) return;
    const from = notes[0].time;
    const start = this.audio.ctx.currentTime + 0.1;
    for (const note of notes) {
      const offset = note.time - from;
      if (offset > seconds) break;
      this.audio.noteOn(
        'preview',
        note.pitch,
        note.velocity,
        start + offset,
        Math.min(note.audioDuration, 4),
      );
    }
    this.previewingTrack = trackIndex;
    this.previewTimer = window.setTimeout(
      () => this.stopPreview(),
      (seconds + 0.5) * 1000,
    );
    this.publish(true);
  }

  stopPreview() {
    if (this.previewTimer !== null) window.clearTimeout(this.previewTimer);
    this.previewTimer = null;
    if (this.previewingTrack === null) return;
    this.previewingTrack = null;
    this.audio.allNotesOff('preview', 30);
    this.publish(true);
  }

  /** Коротко програти ноти під курсором під час перетягування (§11.1). */
  scrubPreview(tick: number) {
    if (!this.song || !this.tempoMap || !this.settings.scrubAudio) return;
    const time = this.tempoMap.tickToTime(tick);
    const now = this.audio.ctx.currentTime;
    for (const note of this.song.notes) {
      if (note.time > time + 0.05) break;
      if (note.time + note.duration < time) continue;
      this.audio.noteOn('track', note.pitch, note.velocity * 0.7, now, 0.15);
    }
  }
}
