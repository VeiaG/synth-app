import type { ChordLabel } from '../model/chords.ts';
import type { TempoMap } from '../model/tempo-map.ts';
import type { AppSettings, NoteEvent, Song } from '../model/types.ts';
import type { Engine } from '../engine/engine.ts';
import type { Layout } from './layout.ts';

export interface Frame {
  ctx: CanvasRenderingContext2D;
  layout: Layout;
  engine: Engine;
  song: Song;
  tempoMap: TempoMap;
  settings: AppSettings;
  chords: ChordLabel[];
  songTime: number;
  /** Ноти, видимі в цьому кадрі — рахуються один раз на кадр. */
  visible: NoteEvent[];
  now: number;
}
