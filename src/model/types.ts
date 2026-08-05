import { detectLanguage, type Lang } from '../i18n/lang.ts';

export type Hand = 'left' | 'right';

/** Стабільний ідентифікатор ноти — не змінюється між завантаженнями файлу.
 *  Потрібен, щоб ручні оверрайди рук/пальців переживали перезапуск. */
export type NoteId = string; // `${trackIndex}:${tick}:${pitch}`

export type Finger = 1 | 2 | 3 | 4 | 5;

/**
 * Що робити з доріжкою файлу:
 * - `off`      — не існує: не грає, не видно, не чекаємо на неї;
 * - `backing`  — акомпанемент: звучить, але не візуалізується й не вимагається;
 * - `auto`     — граєш сам, руки визначає алгоритм;
 * - `left`/`right` — граєш сам, рука задана вручну (доріжка = рука).
 */
export type TrackRole = 'off' | 'backing' | 'auto' | 'left' | 'right';

export interface NoteEvent {
  id: NoteId;
  pitch: number; // 0..127, MIDI note number (може бути перенесена в октаву)
  /** Висота з файлу. Перенос у діапазон завжди рахується від неї, не від pitch. */
  originalPitch: number;
  tick: number; // позиція у тіках (джерело істини)
  durationTicks: number;
  time: number; // секунди при темпі 100% — кеш, рахується з tempo map
  duration: number; // секунди при 100%
  /** Тривалість звучання з урахуванням педалі з файлу. Тільки для аудіо, не для візуалу. */
  audioDuration: number;
  velocity: number; // 0..1
  trackIndex: number;
  channel: number;
  hand: Hand; // після hand-split (авто або оверрайд)
  handConfidence: number; // 0..1 — низька → підсвічуємо в UI як «перевір мене»
  role: TrackRole; // з вибору доріжок; перераховується без переparsing'у
  /** Оригінальна висота не влазить у діапазон інструмента. */
  outOfRange: boolean;
  /** Вимкнена вручну: не звучить і не вимагається, лишається привидом на полотні. */
  hidden: boolean;
  finger?: Finger; // фаза 7
}

export interface TempoChange {
  tick: number;
  bpm: number;
}

export interface TimeSig {
  tick: number;
  numerator: number;
  denominator: number;
}

export interface TrackInfo {
  index: number;
  name: string;
  instrument: string; // назва програми GM — часто єдина підказка, що це за партія
  channel: number;
  program: number;
  noteCount: number;
  medianPitch: number;
  minPitch: number;
  maxPitch: number;
  firstTick: number;
  lastTick: number;
  isDrum: boolean;
}

export interface Song {
  id: string;
  title: string;
  source: 'builtin' | 'upload';
  ppq: number; // ticks per quarter note
  tempoMap: TempoChange[];
  timeSignatures: TimeSig[];
  notes: NoteEvent[]; // ВСІ ноти, відсортовані за tick
  durationTicks: number;
  keyRange: { min: number; max: number };
  rawTrackInfo: TrackInfo[];
}

/** Секція — те, що ти реально відпрацьовуєш. Зберігається разом із треком. */
export interface Section {
  id: string;
  songId: string;
  name: string; // «Такти 5–12», «Складне місце»
  startTick: number;
  endTick: number;
  tempoScale: number; // 0.25..1.5
  handsMode: HandsMode;
  bestAccuracy?: number;
  createdAt: number;
}

/**
 * Один зафіксований прохід — неперервний відрізок гри від старту (чи останнього
 * стрибка) до паузи, кінця треку або замикання кола лупа.
 *
 * Зберігаємо сирі лічильники, а не готовий відсоток: що вважати «точністю»,
 * залежить від режиму (див. `passAccuracy`), і це може ще змінитись.
 */
export interface PassRecord {
  id: string;
  songId: string;
  at: number; // Date.now()
  startTick: number;
  endTick: number;
  /** Прохід збігся зі збереженою секцією — тоді він іде і в її рекорд. */
  sectionId?: string;
  tempoScale: number;
  handsMode: HandsMode;
  playMode: PlayMode;
  /** Ноти, зараховані як зіграні. */
  hit: number;
  /** Ноти, що проїхали повз (буває тільки в режимі «Гра»). */
  missed: number;
  /** Натиски повз ноту. */
  wrong: number;
  /** Акорди, взяті з першої спроби — головна метрика wait-mode. */
  clean: number;
  /** Акорди, на яких ти тикався або які проїхали. */
  stumbled: number;
  /** Такт → скільки помилок. Тільки такти з помилками — це джерело теплової карти. */
  errorsByBar: Record<number, number>;
  /** Прохід замкнув коло лупа, а не обірвався посеред. */
  looped: boolean;
}

/** Все, що користувач змінив у конкретному треку. Окремий запис у БД. */
export interface SongOverrides {
  songId: string;
  handOverrides: Record<NoteId, Hand>;
  fingerOverrides: Record<NoteId, Finger>;
  /** Вибір доріжок. Відсутній — значить ще не вибирали, беремо автовизначення. */
  trackRoles?: Record<number, TrackRole>;
  /** Ноти, вимкнені вручну. MIDI бувають кривими — це ручна правка під себе. */
  hiddenNotes?: Record<NoteId, true>;
}

export type HandsMode = 'both' | 'right' | 'left';
export type PlayMode = 'practice' | 'play';

export interface SongMeta {
  id: string;
  title: string;
  source: 'builtin' | 'upload';
  url?: string; // для builtin
  addedAt: number;
  lastOpenedAt?: number;
  durationSec: number;
  bars: number;
}

export interface AppSettings {
  /** Мова інтерфейсу. Перший раз — з браузера, далі те, що вибрали руками. */
  language: Lang;
  inputDeviceId: string | null;
  inputOffsetMs: number;
  lookAheadSeconds: number;
  trackVolume: number;
  userVolume: number;
  metronomeVolume: number;
  metronomeMode: 'off' | 'countin' | 'always';
  countInBars: 0 | 1 | 2;
  /** Скільки клавіш показувати: під трек / під твій інструмент / повні 88. */
  keyboardRange: 'song' | 'device' | 'full';
  /** Реальний діапазон твоєї клавіатури — заповнюється калібруванням. */
  deviceRange: { min: number; max: number } | null;
  /**
   * Що робити з нотами, яких на твоєму інструменті фізично немає:
   * `backing` — грає програма; `fold` — перенести в найближчу октаву;
   * `keep` — лишити як є (чекати на них wait-mode усе одно не буде).
   */
  outOfRange: 'backing' | 'fold' | 'keep';
  noteLabels: 'off' | 'letters' | 'letters-octave';
  showChords: boolean;
  showLegend: boolean;
  /** Нотний стан смугою над полотном. Вантажить VexFlow окремим чанком. */
  showStaff: boolean;
  fallDirection: 'down' | 'up';
  octaveTolerance: boolean;
  /** `hold-all` — акорд треба затиснути весь одночасно; `grace` — можна арпеджо. */
  chordMode: 'hold-all' | 'grace';
  scrubAudio: boolean;
  loopAutoSpeedUp: boolean;
  loopSpeedUpAfter: number;
  loopPauseSec: number;
  soundActiveHands: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: detectLanguage(),
  inputDeviceId: null,
  inputOffsetMs: 0,
  lookAheadSeconds: 3,
  trackVolume: 0.8,
  userVolume: 0.9,
  metronomeVolume: 0.5,
  metronomeMode: 'off',
  countInBars: 0,
  keyboardRange: 'song',
  deviceRange: null,
  outOfRange: 'backing',
  noteLabels: 'off',
  showChords: true,
  showLegend: true,
  showStaff: false,
  fallDirection: 'down',
  octaveTolerance: false,
  chordMode: 'hold-all',
  scrubAudio: false,
  loopAutoSpeedUp: false,
  loopSpeedUpAfter: 3,
  loopPauseSec: 0,
  soundActiveHands: false,
};
