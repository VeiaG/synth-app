import type { Engine } from '../../engine/engine.ts';
import { t } from '../../i18n/index.ts';
import type { AppSettings, Hand } from '../../model/types.ts';
import { handColor, theme } from '../theme.ts';
import {
  buildStaffMeasures,
  vexKey,
  type StaffChord,
  type StaffMeasure,
} from './quantize.ts';
import { loadVexflow, type Vex } from './vexflow.ts';

/** Висота смуги. Компонент задає рівно її, геометрія нижче на неї спирається. */
export const STAFF_STRIP_HEIGHT = 200;

const LINE_SPACING = 10;
const STAVE_HEIGHT = LINE_SPACING * 4;
/** Y верхньої лінійки. Відступ згори — місце під додаткові лінійки. */
const TREBLE_Y = 30;
const BASS_Y = 126;
/**
 * Stave за замовчуванням резервує 4 міжлінійні відступи над станом і зсуває
 * на них лінійки. Нам потрібні власні координати, тож відступи прибираємо.
 */
const STAVE_OPTIONS = { spaceAboveStaffLn: 0, spaceBelowStaffLn: 0 };
/** Ключі не їдуть разом із нотами: без них стан не читається. */
const GUTTER = 70;
/** Ліворуч від стану в гутері лишається місце під акколаду. */
const GUTTER_STAVE_X = 14;
/** Лінійки в плитках вимкнені: їх малює головне полотно на всю ширину. */
const HIDDEN_LINES = Array.from({ length: 5 }, () => ({ visible: false }));
const MIN_COLUMN = 30;
const MIN_MEASURE = 84;
const MAX_MEASURE = 1200;
const PLAYHEAD_FRACTION = 0.24;
/**
 * Стан їде синхронно з полотном (нота доходить до курсора рівно тоді, коли
 * її треба взяти), але масштаб свій: ноти читають наперед, і вікно в один
 * lookAhead було б надто крупним, щоб устигнути прочитати такт.
 */
const WINDOW_SCALE = 2.5;
const TILE_CACHE = 24;

interface Hit {
  x: number;
  y: number;
  chord: StaffChord;
  hand: Hand;
}

interface Tile {
  canvas: HTMLCanvasElement;
  hits: Hit[];
}

interface Placed {
  measure: StaffMeasure;
  x: number;
  width: number;
}

/**
 * Нотний стан як стрічка, що їде синхронно з падаючими нотами: ширина такту
 * пропорційна його тривалості, тож нота під'їжджає до курсора рівно тоді,
 * коли її блок доходить до лінії удару.
 *
 * VexFlow розкладає такт один раз в окреме полотно; кожен кадр ми лише
 * блітимо готові плитки зі зсувом. Малювати нотацію щокадру неможливо.
 */
export class StaffRenderer {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private vex: Vex | null = null;
  private failed = false;

  private measures: StaffMeasure[] = [];
  private placed: Placed[] = [];
  private tiles = new Map<number, Tile>();
  private gutter: HTMLCanvasElement | null = null;
  /** Діапазон тактів, видимих у цьому кадрі. Їх кеш не витісняє. */
  private visibleFrom = 0;
  private visibleTo = -1;

  private width = 0;
  private height = STAFF_STRIP_HEIGHT;
  private canvasKey = '';
  private layoutKey = '';
  private builtVersion = -1;
  private builtSong: string | null = null;
  private settings: AppSettings;

  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;

  constructor(
    canvas: HTMLCanvasElement,
    engine: Engine,
    settings: AppSettings,
  ) {
    this.canvas = canvas;
    this.engine = engine;
    this.ctx = canvas.getContext('2d')!;
    this.settings = settings;
  }

  async load(): Promise<void> {
    try {
      this.vex = await loadVexflow();
    } catch {
      // Чанк не доїхав — смуга лишається порожньою, решта застосунку жива.
      this.failed = true;
    }
    this.invalidateTiles();
  }

  setSettings(settings: AppSettings) {
    this.settings = settings;
  }

  start() {
    if (this.raf) return;
    const loop = () => {
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private invalidateTiles() {
    this.tiles.clear();
    this.gutter = null;
    this.layoutKey = '';
  }

  private get playheadX(): number {
    return GUTTER + (this.width - GUTTER) * PLAYHEAD_FRACTION;
  }

  private ensureCanvas(): boolean {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const dpr = window.devicePixelRatio || 1;
    const key = `${Math.round(rect.width)}:${Math.round(rect.height)}:${dpr}`;
    if (key !== this.canvasKey) {
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx = this.canvas.getContext('2d')!;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.canvasKey = key;
      this.invalidateTiles();
    }
    this.width = rect.width;
    this.height = rect.height;
    return true;
  }

  /** Квантизація — раз на пісню і на кожну зміну рук чи ролей доріжок. */
  private ensureMeasures() {
    const song = this.engine.song;
    const tempoMap = this.engine.tempoMap;
    const songId = song?.id ?? null;
    if (
      songId === this.builtSong &&
      this.engine.notesVersion === this.builtVersion
    ) {
      return;
    }
    this.builtSong = songId;
    this.builtVersion = this.engine.notesVersion;
    this.measures =
      song && tempoMap
        ? buildStaffMeasures(this.engine.practiceNotes, tempoMap)
        : [];
    this.invalidateTiles();
  }

  /**
   * Ширини тактів рахуються дешево й наперед: ширина VexFlow вимагала б
   * розкласти всю п'єсу, а це сотні тактів на відкритті файлу.
   */
  private ensureLayout() {
    const key = [
      Math.round(this.width),
      this.settings.lookAheadSeconds,
      this.measures.length,
      this.builtVersion,
    ].join(':');
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    this.tiles.clear();

    const pxPerSecond =
      (this.width - this.playheadX) /
      Math.max(0.5, this.settings.lookAheadSeconds * WINDOW_SCALE);
    const placed: Placed[] = [];
    let x = 0;
    for (const measure of this.measures) {
      const byTime = (measure.endTime - measure.startTime) * pxPerSecond;
      const byNotes = measure.columns * MIN_COLUMN;
      const width = Math.round(
        Math.min(MAX_MEASURE, Math.max(MIN_MEASURE, byTime, byNotes)),
      );
      placed.push({ measure, x, width });
      x += width;
    }
    this.placed = placed;
  }

  /** Кусково-лінійно: усередині такту рівномірно, на тактовій рисці — точно. */
  private scrollAt(songTime: number): number {
    const placed = this.placed;
    if (placed.length === 0) return 0;
    let lo = 0;
    let hi = placed.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (placed[mid].measure.startTime <= songTime) lo = mid;
      else hi = mid - 1;
    }
    const current = placed[lo];
    const span = Math.max(1e-6, current.measure.endTime - current.measure.startTime);
    const fraction = Math.min(
      1,
      Math.max(0, (songTime - current.measure.startTime) / span),
    );
    return current.x + fraction * current.width - this.playheadX;
  }

  private draw() {
    if (!this.ensureCanvas()) return;
    const ctx = this.ctx;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    if (!this.vex) {
      this.drawStaffLines(0, this.width);
      if (!this.failed) {
        ctx.fillStyle = theme.textDim;
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t('staff.loading'), this.width / 2, this.height / 2);
        ctx.textAlign = 'left';
      }
      return;
    }

    this.ensureMeasures();
    this.ensureLayout();
    // Лінійки малюємо тлом на всю ширину: інакше там, де музика ще не
    // почалась або вже скінчилась, стан обривається в порожнечу.
    this.drawStaffLines(0, this.width);
    if (this.placed.length === 0) {
      this.drawGutter();
      return;
    }

    const songTime = this.engine.transport.songTime;
    const scroll = this.scrollAt(songTime);
    const first = this.firstVisible(scroll);
    let last = first;
    while (
      last + 1 < this.placed.length &&
      this.placed[last + 1].x - scroll <= this.width
    ) {
      last++;
    }
    // Межі видимого рахуємо до малювання: витіснення кешу спирається на них.
    this.visibleFrom = first;
    this.visibleTo = last;

    for (let i = first; i <= last; i++) {
      const placed = this.placed[i];
      if (placed.x - scroll > this.width) break;
      const tile = this.tileFor(i);
      if (!tile) continue;
      ctx.drawImage(
        tile.canvas,
        Math.round(placed.x - scroll),
        0,
        placed.width,
        STAFF_STRIP_HEIGHT,
      );
    }

    this.drawGutter();
    this.drawHighlights(scroll, songTime, first, last);

    ctx.strokeStyle = theme.staffPlayhead;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.playheadX, TREBLE_Y - 12);
    ctx.lineTo(this.playheadX, BASS_Y + STAVE_HEIGHT + 12);
    ctx.stroke();
  }

  private firstVisible(scroll: number): number {
    let lo = 0;
    let hi = this.placed.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.placed[mid].x <= scroll) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Підсвітка того, що звучить саме зараз — той самий колір, що й на полотні. */
  private drawHighlights(
    scroll: number,
    songTime: number,
    first: number,
    last: number,
  ) {
    const ctx = this.ctx;
    ctx.lineWidth = 2;
    for (let i = first; i <= last; i++) {
      const placed = this.placed[i];
      if (placed.x - scroll > this.width) break;
      const tile = this.tiles.get(i);
      if (!tile) continue;
      for (const hit of tile.hits) {
        if (hit.chord.time > songTime || hit.chord.endTime <= songTime) continue;
        const x = placed.x - scroll + hit.x;
        if (x < GUTTER + 6 || x > this.width) continue;
        ctx.strokeStyle = handColor(hit.hand);
        ctx.beginPath();
        ctx.arc(x, hit.y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /**
   * Лінійки — завжди з одного місця, на всю ширину. Якби їх малювала ще й
   * кожна плитка, стик двох джерел було б видно різною яскравістю.
   */
  private drawStaffLines(from: number, to: number) {
    const ctx = this.ctx;
    ctx.strokeStyle = theme.staffLine;
    ctx.lineWidth = 1;
    for (const top of [TREBLE_Y, BASS_Y]) {
      for (let line = 0; line < 5; line++) {
        const y = Math.round(top + line * LINE_SPACING) + 0.5;
        ctx.beginPath();
        ctx.moveTo(from, y);
        ctx.lineTo(to, y);
        ctx.stroke();
      }
    }
  }

  private drawGutter() {
    const ctx = this.ctx;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, GUTTER, this.height);
    this.drawStaffLines(GUTTER_STAVE_X, GUTTER);
    const gutter = this.gutterTile();
    if (gutter) ctx.drawImage(gutter, 0, 0, GUTTER, STAFF_STRIP_HEIGHT);
  }

  private gutterTile(): HTMLCanvasElement | null {
    if (this.gutter) return this.gutter;
    const vex = this.vex;
    if (!vex) return null;
    const { Renderer, Stave, StaveConnector, Barline } = vex;
    const canvas = document.createElement('canvas');
    const renderer = new Renderer(canvas, Renderer.Backends.CANVAS);
    renderer.resize(GUTTER, STAFF_STRIP_HEIGHT);
    const ctx = renderer.getContext();

    const width = GUTTER - GUTTER_STAVE_X;
    const staves = [
      new Stave(GUTTER_STAVE_X, TREBLE_Y, width, STAVE_OPTIONS).addClef('treble'),
      new Stave(GUTTER_STAVE_X, BASS_Y, width, STAVE_OPTIONS).addClef('bass'),
    ];
    // Stave.draw() малює модифікатори через drawWithStyle(), тобто бере
    // стиль самого модифікатора, а не стану. Ключам його ніхто не задавав,
    // тож єдиний надійний спосіб — колір у самому контексті.
    ctx.setFillStyle(theme.staffInk);
    ctx.setStrokeStyle(theme.staffInk);
    for (const stave of staves) {
      stave.setBegBarType(Barline.type.NONE);
      stave.setEndBarType(Barline.type.NONE);
      stave.setConfigForLines(HIDDEN_LINES);
      stave.setContext(ctx).draw();
    }
    ctx.setFillStyle(theme.staffLine);
    ctx.setStrokeStyle(theme.staffLine);
    for (const type of ['brace', 'singleLeft'] as const) {
      new StaveConnector(staves[0], staves[1])
        .setType(type)
        .setContext(ctx)
        .draw();
    }
    this.gutter = canvas;
    return canvas;
  }

  private tileFor(index: number): Tile | null {
    const cached = this.tiles.get(index);
    if (cached) return cached;
    const vex = this.vex;
    const placed = this.placed[index];
    if (!vex || !placed) return null;

    const tile = this.renderTile(vex, index, placed);
    this.tiles.set(index, tile);
    if (this.tiles.size > TILE_CACHE) {
      // Викидаємо найдальшу від курсора плитку, а не найстарішу: під час
      // лупу «найстаріша» — це якраз та, до якої зараз повернемось.
      // Видимі не чіпаємо взагалі: на широкому екрані з дрібними тактами їх
      // буває більше за TILE_CACHE, і викинута плитка тут-таки малювалася б
      // знову — розкладка VexFlow щокадру замість одного разу.
      let farthest = -1;
      let distance = -1;
      for (const key of this.tiles.keys()) {
        if (key >= this.visibleFrom && key <= this.visibleTo) continue;
        const d = Math.abs(key - index);
        if (d > distance) {
          distance = d;
          farthest = key;
        }
      }
      if (farthest >= 0) this.tiles.delete(farthest);
    }
    return tile;
  }

  private renderTile(vex: Vex, index: number, placed: Placed): Tile {
    const {
      Renderer,
      Stave,
      StaveNote,
      Voice,
      Formatter,
      Accidental,
      Beam,
      Dot,
      Barline,
    } = vex;
    const { measure, width } = placed;

    const canvas = document.createElement('canvas');
    const renderer = new Renderer(canvas, Renderer.Backends.CANVAS);
    renderer.resize(width, STAFF_STRIP_HEIGHT);
    const ctx = renderer.getContext();

    const previous = this.placed[index - 1]?.measure;
    const showSignature =
      !previous ||
      previous.numerator !== measure.numerator ||
      previous.denominator !== measure.denominator;
    const isLast = index === this.placed.length - 1;

    // Ширина на піксель менша за плитку: тактова риска малюється по правому
    // краю стану, і рівно на межі полотна від неї лишилась би половина.
    const staves = {
      treble: new Stave(0, TREBLE_Y, width - 1, STAVE_OPTIONS),
      bass: new Stave(0, BASS_Y, width - 1, STAVE_OPTIONS),
    };
    // Тактові риски й розмір — теж модифікатори, колір їм задає контекст.
    ctx.setFillStyle(theme.staffInk);
    ctx.setStrokeStyle(theme.staffInk);
    for (const stave of [staves.treble, staves.bass]) {
      stave.setBegBarType(Barline.type.NONE);
      stave.setEndBarType(isLast ? Barline.type.END : Barline.type.SINGLE);
      stave.setConfigForLines(HIDDEN_LINES);
      if (showSignature) {
        stave.addTimeSignature(`${measure.numerator}/${measure.denominator}`);
      }
      stave.setContext(ctx).draw();
    }

    const hits: Hit[] = [];
    const voices = [];
    const beams = [];
    const drawn: { notes: InstanceType<typeof StaveNote>[]; chords: StaffChord[] }[] = [];

    for (const part of ['treble', 'bass'] as const) {
      const chords = part === 'treble' ? measure.treble : measure.bass;
      const notes = chords.map((chord) => {
        const rest = chord.pitches.length === 0;
        const note = new StaveNote({
          // Пауза все одно вимагає висоти — ставимо її посеред стану.
          keys: rest
            ? [part === 'treble' ? 'b/4' : 'd/3']
            : chord.pitches.map(vexKey),
          duration: rest ? `${chord.duration}r` : chord.duration,
          clef: part,
          autoStem: true,
        });
        if (chord.dots > 0) Dot.buildAndAttach([note], { all: true });
        const color = rest ? theme.staffRest : handColor(HAND_OF[part]);
        note.setStyle({ fillStyle: color, strokeStyle: color });
        // Додаткові лінійки — окремий стиль, інакше лишаються чорними,
        // а на темному тлі це просто дірка навколо ноти.
        note.setLedgerLineStyle({
          fillStyle: theme.staffLine,
          strokeStyle: theme.staffLine,
          lineWidth: 1.4,
        });
        return note;
      });

      const voice = new Voice({
        numBeats: measure.numerator,
        beatValue: measure.denominator,
      }).setMode(Voice.Mode.SOFT);
      voice.addTickables(notes);
      voice.setStave(staves[part]);
      voices.push(voice);
      // Паузи лишаємо в масиві: за замовчуванням вони рвуть в'язку, а
      // групування береться з розміру — інакше 6/8 запишеться як 3/4.
      for (const beam of Beam.generateBeams(notes, {
        groups: Beam.getDefaultBeamGroups(
          `${measure.numerator}/${measure.denominator}`,
        ),
      })) {
        // Beam.draw() ігнорує власний стиль і бере колір із контексту,
        // тож фарбувати доводиться навколо виклику.
        beams.push({ beam, color: handColor(HAND_OF[part]) });
      }
      drawn.push({ notes, chords });
    }

    // Ключових знаків у нас немає: без них кожен дієз має бути виписаний,
    // а applyAccidentals прибирає повтори всередині такту.
    Accidental.applyAccidentals(voices, 'C');

    const formatter = new Formatter();
    for (const voice of voices) formatter.joinVoices([voice]);
    formatter.formatToStave(voices, staves.treble);
    voices[0].draw(ctx, staves.treble);
    voices[1].draw(ctx, staves.bass);
    for (const { beam, color } of beams) {
      ctx.save();
      ctx.setFillStyle(color);
      ctx.setStrokeStyle(color);
      beam.setContext(ctx).draw();
      ctx.restore();
    }

    for (let i = 0; i < drawn.length; i++) {
      const part = i === 0 ? 'treble' : 'bass';
      const { notes, chords } = drawn[i];
      for (let j = 0; j < notes.length; j++) {
        const chord = chords[j];
        if (chord.pitches.length === 0) continue;
        const note = notes[j];
        const x = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
        const ys = note.getYs();
        for (const y of ys) hits.push({ x, y, chord, hand: HAND_OF[part] });
      }
    }

    return { canvas, hits };
  }
}

const HAND_OF: Record<'treble' | 'bass', Hand> = {
  treble: 'right',
  bass: 'left',
};
