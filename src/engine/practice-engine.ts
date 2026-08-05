import type { Hand, NoteEvent, NoteId } from '../model/types.ts';

export type NoteState = 'hit' | 'missed' | 'wrong';

/** Як зараховувати акорд. */
export type ChordMode =
  /** Усі ноти мають бути затиснуті ОДНОЧАСНО. */
  | 'hold-all'
  /** Достатньо взяти їх у межах короткого вікна — для арпеджованих акордів. */
  | 'grace';

const CHUNK_GAP = 0.04; // ноти, що починаються ближче — один акорд
const CHORD_GRACE = 0.15; // вікно для режиму 'grace'
const WAIT_LEAD = 0.015; // за скільки до чанка зупиняємо час
/**
 * Режим «Гра»: наскільки біля своєї долі акорд ще вважається зіграним.
 * Без вікна випадковий натиск за секунду до ноти зарахував би її наперед.
 */
const PLAY_WINDOW = 0.25;

export interface Chunk {
  time: number;
  tick: number;
  notes: NoteEvent[];
  pitches: number[];
}

/**
 * Один фізичний натиск клавіші.
 *
 * `consumed` — ключове поле: натиск, яким уже зарахований якийсь акорд,
 * більше не рахується нікому. Саме тому нота, яку ти тримаєш із попереднього
 * акорду, не «зараховується сама» — щоб узяти її ще раз, клавішу треба
 * відпустити й натиснути заново, як і в реальній грі.
 */
interface HitRecord {
  at: number; // realTime натискання
  /** Позиція в треку в момент натиску — щоб «Гра» знала, чи вчасно він. */
  songAt: number;
  held: boolean;
  consumed: boolean;
}

/**
 * Стан-машина wait-mode. Працює по «чанках очікування» — наборах нот,
 * які треба взяти одночасно, зібраних лише з активних рук.
 *
 * У режимі «Гра» той самий код працює пасивно: не блокує, але веде облік.
 */
export class PracticeEngine {
  private chunks: Chunk[] = [];
  private index = 0;
  private waiting = false;
  private hits = new Map<number, HitRecord>();
  private lastRealTime = 0;
  private lastSongTime = 0;

  readonly noteState = new Map<NoteId, NoteState>();
  readonly heldPitches = new Set<number>();
  readonly wrongPitches = new Map<number, number>(); // pitch → realTime появи

  /**
   * Помилки за позицією в треку: tick чанка → скільки. Саме звідси береться
   * теплова карта «де ти спотикаєшся» — тому ключ саме tick, а не час:
   * при зміні швидкості карта має лишатись тією самою.
   */
  readonly errorsByTick = new Map<number, number>();

  /** Чи були зайві натиски на поточному чанку — чанк уже не «чистий». */
  private chunkHadError = false;

  waitMode = true;
  octaveTolerance = false;
  chordMode: ChordMode = 'hold-all';
  /** Без підключеної клавіатури ти просто дивишся — промахів не буває. */
  trackMisses = false;
  /** Фізичний діапазон інструмента. Чекати на те, чого немає, — глухий кут. */
  reachable: { min: number; max: number } | null = null;

  /**
   * `clean`/`stumbled` — про акорди, `hit`/`missed` — про ноти.
   * У wait-mode нота не може проїхати повз, тож `missed` там завжди 0, і
   * єдина чесна оцінка — скільки акордів узято з першої спроби.
   */
  stats = { hit: 0, missed: 0, wrong: 0, clean: 0, stumbled: 0 };

  /** Викликається, коли чанк зараховано: транспорт має стрибнути рівно сюди. */
  onChunkPassed: ((chunkTime: number) => void) | null = null;

  setSong(notes: NoteEvent[], activeHands: Set<Hand>) {
    this.chunks = buildChunks(notes, activeHands, this.reachable);
  }

  get currentChunk(): Chunk | null {
    return this.chunks[this.index] ?? null;
  }

  get isWaiting(): boolean {
    return this.waiting;
  }

  /** Ноти акорду, яких ще бракує. Відпустив одну — вона знову тут. */
  get expectedPitches(): number[] {
    if (!this.waiting) return [];
    const chunk = this.currentChunk;
    if (!chunk) return [];
    const used: HitRecord[] = [];
    const missing: number[] = [];
    for (const pitch of chunk.pitches) {
      const hit = this.freshHitFor(pitch, this.lastRealTime, used);
      if (hit) used.push(hit);
      else missing.push(pitch);
    }
    return missing;
  }

  /** Повний скид похідного стану. Крок 5 у Engine.seek() — див. §11.1. */
  resetTo(songTime: number) {
    this.waiting = false;
    this.hits.clear();
    this.wrongPitches.clear();
    this.chunkHadError = false;
    let lo = 0;
    let hi = this.chunks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.chunks[mid].time < songTime - 1e-6) lo = mid + 1;
      else hi = mid;
    }
    this.index = lo;
  }

  clearProgress() {
    this.noteState.clear();
    this.errorsByTick.clear();
    this.chunkHadError = false;
    this.stats = { hit: 0, missed: 0, wrong: 0, clean: 0, stumbled: 0 };
  }

  private countError(tick: number) {
    this.errorsByTick.set(tick, (this.errorsByTick.get(tick) ?? 0) + 1);
  }

  noteOn(pitch: number, realTime: number) {
    this.lastRealTime = realTime;
    this.heldPitches.add(pitch);
    // Новий натиск завжди перекриває попередній запис — тобто дає свіжий,
    // ще не зарахований натиск для тієї самої висоти.
    this.hits.set(pitch, {
      at: realTime,
      songAt: this.lastSongTime,
      held: true,
      consumed: false,
    });

    const chunk = this.currentChunk;
    if (!chunk) return;
    if (this.matchPitch(chunk, pitch) === null) {
      if (this.waiting || !this.waitMode) {
        this.wrongPitches.set(pitch, realTime);
        this.stats.wrong++;
        this.chunkHadError = true;
        this.countError(chunk.tick);
      }
      return;
    }
    // Перевіряємо одразу, а не чекаємо наступного тику: інакше коротке
    // стакато встигло б відпуститись до перевірки й не зарахуватись.
    if (this.waiting) this.tryResolve(realTime);
    else if (!this.waitMode && this.inPlayWindow(chunk)) {
      this.consume(realTime, chunk.time);
    }
  }

  private inPlayWindow(chunk: Chunk): boolean {
    return Math.abs(this.lastSongTime - chunk.time) <= PLAY_WINDOW;
  }

  noteOff(pitch: number) {
    this.heldPitches.delete(pitch);
    const rec = this.hits.get(pitch);
    if (rec) rec.held = false;
  }

  private matchPitch(chunk: Chunk, pitch: number): number | null {
    for (const p of chunk.pitches) {
      if (p === pitch) return p;
      if (this.octaveTolerance && (p - pitch) % 12 === 0) return p;
    }
    return null;
  }

  /** Натиск ще «живий»: у строгому режимі — саме зараз затиснутий. */
  private isLive(rec: HitRecord, realTime: number): boolean {
    if (rec.consumed) return false;
    if (this.chordMode === 'hold-all') return rec.held;
    return rec.held || realTime - rec.at <= CHORD_GRACE;
  }

  /**
   * Натиск зроблено достатньо близько до долі чанка.
   *
   * Потрібно лише в режимі «Гра»: там час не чекає, тож затиснутий заздалегідь
   * акорд не має зараховуватись сам, щойно нота до нього доїде. У wait-mode
   * центру немає — рух і так стоїть, поки не зіграєш.
   */
  private inTime(rec: HitRecord, center: number | null): boolean {
    return center === null || Math.abs(rec.songAt - center) <= PLAY_WINDOW;
  }

  /**
   * Знайти вільний натиск під потрібну висоту.
   * `used` не дає одному натиску закрити дві ноти акорду.
   */
  private freshHitFor(
    pitch: number,
    realTime: number,
    used: HitRecord[],
    center: number | null = null,
  ): HitRecord | null {
    const direct = this.hits.get(pitch);
    if (
      direct &&
      this.isLive(direct, realTime) &&
      this.inTime(direct, center) &&
      !used.includes(direct)
    ) {
      return direct;
    }
    if (!this.octaveTolerance) return null;
    for (const [played, rec] of this.hits) {
      if ((played - pitch) % 12 !== 0) continue;
      if (this.isLive(rec, realTime) && this.inTime(rec, center) && !used.includes(rec)) {
        return rec;
      }
    }
    return null;
  }

  /**
   * @returns чи має транспорт бути заблокованим
   */
  update(songTime: number, realTime: number): boolean {
    this.lastRealTime = realTime;
    this.lastSongTime = songTime;
    // Червона підсвітка зайвої ноти живе недовго.
    for (const [pitch, at] of this.wrongPitches) {
      if (realTime - at > 0.6 && !this.heldPitches.has(pitch)) {
        this.wrongPitches.delete(pitch);
      }
    }

    let guard = 0;
    while (guard++ < 64) {
      const chunk = this.currentChunk;
      if (!chunk) {
        this.waiting = false;
        return false;
      }

      if (!this.waitMode) {
        // Пасивний режим: час не зупиняється, але спробу все одно оцінюємо —
        // інакше «Гра» рахувала б промахом усе підряд.
        if (songTime < chunk.time - PLAY_WINDOW) return false;
        if (this.consume(realTime, chunk.time)) continue;
        if (songTime > chunk.time + PLAY_WINDOW) {
          this.finishChunk(chunk, false);
          continue;
        }
        return false;
      }

      if (!this.waiting) {
        if (songTime < chunk.time - WAIT_LEAD) return false;
        this.waiting = true;
      }

      if (!this.tryResolve(realTime)) return true;
    }
    return this.waiting;
  }

  /**
   * Закрити поточний чанк уже зробленими натисками, якщо їх вистачає.
   * Спільне для обох режимів: різниця лише в тому, що wait-mode додатково
   * підтягує транспорт до чанка, а «Гра» — ні.
   */
  private consume(realTime: number, center: number | null = null): boolean {
    const chunk = this.currentChunk;
    if (!chunk) return false;

    const used: HitRecord[] = [];
    for (const pitch of chunk.pitches) {
      const hit = this.freshHitFor(pitch, realTime, used, center);
      if (!hit) return false;
      used.push(hit);
    }
    // Натиски витрачені: наступний акорд вимагатиме нових.
    for (const hit of used) hit.consumed = true;

    this.finishChunk(chunk, true);
    return true;
  }

  /** @returns чи вдалося зарахувати поточний чанк */
  private tryResolve(realTime: number): boolean {
    const chunk = this.currentChunk;
    if (!chunk) return false;
    if (!this.consume(realTime)) return false;
    this.waiting = false;
    this.onChunkPassed?.(chunk.time);
    return true;
  }

  private finishChunk(chunk: Chunk, passed: boolean) {
    let counted = false;
    for (const note of chunk.notes) {
      if (this.noteState.has(note.id)) continue;
      // Недосяжну ноту не зараховуємо й не вважаємо промахом: це не твоя провина.
      if (!chunk.pitches.includes(note.pitch)) continue;
      counted = true;
      if (passed) {
        this.noteState.set(note.id, 'hit');
        this.stats.hit++;
      } else if (this.trackMisses) {
        this.noteState.set(note.id, 'missed');
        this.stats.missed++;
        this.countError(chunk.tick);
      }
    }
    // Чанк без жодної досяжної ноти — не твоя спроба, у статистику не йде.
    if (counted && this.trackMisses) {
      if (passed && !this.chunkHadError) this.stats.clean++;
      else this.stats.stumbled++;
    }
    this.chunkHadError = false;
    this.index++;
  }

  /** Частка нот, які ти встиг узяти. Має сенс лише в режимі «Гра». */
  get accuracy(): number {
    const total = this.stats.hit + this.stats.missed;
    return total === 0 ? 1 : this.stats.hit / total;
  }

  /** Частка акордів, узятих з першої спроби. Метрика wait-mode. */
  get cleanRate(): number {
    const total = this.stats.clean + this.stats.stumbled;
    return total === 0 ? 1 : this.stats.clean / total;
  }

  /**
   * Оцінка спроби в поточному режимі. Саме її показує UI і саме на неї
   * дивиться автопришвидшення лупа: у wait-mode `accuracy` завжди 100 %,
   * тож без цього «після чистих проходів» означало б «після будь-яких».
   */
  get score(): number {
    return this.waitMode ? this.cleanRate : this.accuracy;
  }
}

export function buildChunks(
  notes: NoteEvent[],
  activeHands: Set<Hand>,
  reachable: { min: number; max: number } | null = null,
): Chunk[] {
  const relevant = notes.filter((n) => activeHands.has(n.hand));
  const chunks: Chunk[] = [];
  let current: NoteEvent[] = [];
  for (const note of relevant) {
    if (current.length === 0 || note.time - current[0].time <= CHUNK_GAP) {
      current.push(note);
    } else {
      chunks.push(makeChunk(current, reachable));
      current = [note];
    }
  }
  if (current.length > 0) chunks.push(makeChunk(current, reachable));
  return chunks;
}

function makeChunk(
  notes: NoteEvent[],
  reachable: { min: number; max: number } | null,
): Chunk {
  // Ноти лишаються в чанку (їх видно й вони рахуються), але вимагати
  // натискання клавіші, якої на інструменті немає, — вічна пауза.
  const playable = reachable
    ? notes.filter((n) => n.pitch >= reachable.min && n.pitch <= reachable.max)
    : notes;
  return {
    time: notes[0].time,
    tick: notes[0].tick,
    notes,
    pitches: [...new Set(playable.map((n) => n.pitch))],
  };
}
