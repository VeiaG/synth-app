import type { Engine } from '../engine/engine.ts';
import { buildChordTrack, type ChordLabel } from '../model/chords.ts';
import type { AppSettings, NoteEvent } from '../model/types.ts';
import type { Frame } from './frame.ts';
import { drawBeatGrid } from './layers/beat-grid.ts';
import { drawFallingNotes } from './layers/falling-notes.ts';
import { KeyboardLayer } from './layers/keyboard.ts';
import {
  drawChordRibbon,
  drawCountIn,
  drawHitLine,
  drawLoopZone,
  drawStatus,
} from './layers/overlays.ts';
import { Layout } from './layout.ts';
import { theme } from './theme.ts';

const KEYBOARD_RATIO = 0.18;
const KEYBOARD_MIN = 70;
const KEYBOARD_MAX = 130;

/** Головний цикл rAF. React сюди не заглядає. */
export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private layout: Layout | null = null;
  private layoutKey = '';
  private dpr = 1;
  private chords: ChordLabel[] = [];
  private maxNoteDuration = 2;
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

  private keyboard = new KeyboardLayer();

  setSettings(settings: AppSettings) {
    this.settings = settings;
  }

  songChanged() {
    // Малюємо й аналізуємо тільки те, що граєш сам: фон і вимкнені доріжки
    // на полотні лише заважали б.
    // Акорди рахуємо лише по нотах, які реально звучать: вимкнена нота
    // не має впливати на назву гармонії.
    const played = this.engine.practiceNotes;
    this.chords = played.length > 0 ? buildChordTrack(played) : [];
    this.maxNoteDuration = this.engine.visualNotes.reduce(
      (max, n) => Math.max(max, n.duration),
      1,
    );
    this.layoutKey = '';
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

  getLayout(): Layout | null {
    return this.layout;
  }

  private ensureLayout(): Layout | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    const dpr = window.devicePixelRatio || 1;
    const song = this.engine.song;
    const range = Layout.rangeFor(song?.keyRange ?? null, this.settings);
    const key = [
      Math.round(rect.width),
      Math.round(rect.height),
      dpr,
      range.min,
      range.max,
      this.settings.fallDirection,
      this.settings.lookAheadSeconds,
    ].join(':');
    if (this.layout && this.layoutKey === key) return this.layout;

    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dpr = dpr;
    this.layout = new Layout({
      width: rect.width,
      height: rect.height,
      minPitch: range.min,
      maxPitch: range.max,
      keyboardHeight: Math.max(
        KEYBOARD_MIN,
        Math.min(KEYBOARD_MAX, rect.height * KEYBOARD_RATIO),
      ),
      direction: this.settings.fallDirection,
      lookAheadSeconds: this.settings.lookAheadSeconds,
    });
    this.layoutKey = key;
    return this.layout;
  }

  private draw() {
    const layout = this.ensureLayout();
    if (!layout) return;
    const ctx = this.ctx;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, layout.width, layout.height);

    const song = this.engine.song;
    const tempoMap = this.engine.tempoMap;
    if (!song || !tempoMap) {
      // Порожній стан: сама клавіатура вже жива й реагує на MIDI-вхід.
      this.keyboard.draw(ctx, layout, this.engine, this.dpr);
      return;
    }

    const songTime = this.engine.transport.songTime;
    const frame: Frame = {
      ctx,
      layout,
      engine: this.engine,
      song,
      tempoMap,
      settings: this.settings,
      chords: this.chords,
      songTime,
      visible: this.visibleNotes(
        this.engine.visualNotes,
        songTime,
        layout.lookAheadSeconds,
      ),
      now: performance.now() / 1000,
    };

    drawBeatGrid(frame);
    drawLoopZone(frame);
    drawFallingNotes(frame);
    drawHitLine(frame);
    this.keyboard.draw(ctx, layout, this.engine, this.dpr);
    drawChordRibbon(frame);
    drawStatus(frame);
    drawCountIn(frame, this.engine.countInBeatsLeft());
  }

  /** Нота під курсором — для ручного виправлення рук (рівень 2). */
  noteAt(x: number, y: number): NoteEvent | null {
    const layout = this.layout;
    const song = this.engine.song;
    if (!layout || !song) return null;
    const songTime = this.engine.transport.songTime;
    const visible = this.visibleNotes(
      this.engine.visualNotes,
      songTime,
      layout.lookAheadSeconds,
    );
    for (let i = visible.length - 1; i >= 0; i--) {
      const note = visible[i];
      const key = layout.keyByPitch.get(note.pitch);
      if (!key || x < key.x || x > key.x + key.width) continue;
      const y1 = layout.yOf(note.time, songTime);
      const y2 = layout.yOf(note.time + note.duration, songTime);
      if (y >= Math.min(y1, y2) - 2 && y <= Math.max(y1, y2) + 2) return note;
    }
    return null;
  }

  /** Бінарний пошук по відсортованому масиву, не фільтр по всьому треку. */
  private visibleNotes(
    notes: NoteEvent[],
    songTime: number,
    lookAhead: number,
  ): NoteEvent[] {
    const from = songTime - this.maxNoteDuration - 0.5;
    const to = songTime + lookAhead;
    let lo = 0;
    let hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].time < from) lo = mid + 1;
      else hi = mid;
    }
    const result: NoteEvent[] = [];
    for (let i = lo; i < notes.length; i++) {
      const note = notes[i];
      if (note.time > to) break;
      if (note.time + note.duration < songTime - 0.2) continue;
      result.push(note);
    }
    return result;
  }
}
