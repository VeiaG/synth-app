import type { TempoMap } from '../../model/tempo-map.ts';
import type { Hand, NoteEvent } from '../../model/types.ts';

/**
 * Найважче в нотації — не рендер, а тривалості. Живий MIDI не має чистих
 * восьмих: «як є» виходять тридцять другі з крапками й нечитабельна каша.
 * Тому все зводиться до сітки шістнадцятих і до тривалостей, які взагалі
 * можна записати нотою.
 */

/** Одна колонка нотного стану: акорд або пауза. */
export interface StaffChord {
  /** Позиція від початку такту в шістнадцятих. */
  slot: number;
  /** Базова тривалість у нотації VexFlow: `w`, `h`, `q`, `8`, `16`. */
  duration: string;
  dots: number;
  /** Порожньо — це пауза. */
  pitches: number[];
  /**
   * Реальні, НЕквантовані межі звучання (секунди при 100%). Квантизація
   * потрібна лише для запису; підсвітка має збігатися з тим, що чути.
   */
  time: number;
  endTime: number;
}

export interface StaffMeasure {
  bar: number;
  startTime: number;
  endTime: number;
  numerator: number;
  denominator: number;
  /** Скільки різних колонок у такті — з цього рахується мінімальна ширина. */
  columns: number;
  treble: StaffChord[];
  bass: StaffChord[];
}

/** Тривалості, які можна записати однією нотою. Порядок — від довгої. */
const WRITABLE: { slots: number; duration: string; dots: number }[] = [
  { slots: 16, duration: 'w', dots: 0 },
  { slots: 14, duration: 'h', dots: 2 },
  { slots: 12, duration: 'h', dots: 1 },
  { slots: 8, duration: 'h', dots: 0 },
  { slots: 7, duration: 'q', dots: 2 },
  { slots: 6, duration: 'q', dots: 1 },
  { slots: 4, duration: 'q', dots: 0 },
  { slots: 3, duration: '8', dots: 1 },
  { slots: 2, duration: '8', dots: 0 },
  { slots: 1, duration: '16', dots: 0 },
];

function writable(slots: number) {
  return WRITABLE.find((entry) => entry.slots <= slots) ?? WRITABLE.at(-1)!;
}

const STAFF_BY_HAND: Record<Hand, 'treble' | 'bass'> = {
  right: 'treble',
  left: 'bass',
};

/**
 * Розкладає партію по тактах і зводить кожну руку в один голос.
 * Один голос на нотний стан — це спрощення: якщо в правій руці мелодія
 * поверх витриманого баса, витримана нота вкоротиться до наступної атаки.
 * Двоголосся — окрема робота, і без нього нотація читається нормально.
 */
export function buildStaffMeasures(
  notes: NoteEvent[],
  tempoMap: TempoMap,
): StaffMeasure[] {
  const slotTicks = Math.max(1, Math.round(tempoMap.ppq / 4));
  const measures: StaffMeasure[] = [];
  let cursor = 0;

  for (let bar = 1; bar <= tempoMap.barCount; bar++) {
    const startTick = tempoMap.barStartTick(bar);
    const endTick =
      bar < tempoMap.barCount
        ? tempoMap.barStartTick(bar + 1)
        : startTick + tempoMap.barLengthTicks(startTick);
    const sig = tempoMap.timeSigAt(startTick);
    const slotCount = Math.max(
      1,
      Math.round((endTick - startTick) / slotTicks),
    );
    const slotsPerBeat = Math.max(1, Math.round(16 / sig.denominator));

    // Ноти відсортовані за tick, тож ідемо курсором, а не фільтруємо весь трек.
    while (cursor < notes.length && notes[cursor].tick < startTick) cursor++;
    const inBar: NoteEvent[] = [];
    for (let i = cursor; i < notes.length && notes[i].tick < endTick; i++) {
      inBar.push(notes[i]);
    }

    const treble = buildVoice(
      inBar.filter((note) => STAFF_BY_HAND[note.hand] === 'treble'),
      { startTick, slotTicks, slotCount, slotsPerBeat },
    );
    const bass = buildVoice(
      inBar.filter((note) => STAFF_BY_HAND[note.hand] === 'bass'),
      { startTick, slotTicks, slotCount, slotsPerBeat },
    );
    const columns = new Set<number>();
    for (const chord of treble) if (chord.pitches.length > 0) columns.add(chord.slot);
    for (const chord of bass) if (chord.pitches.length > 0) columns.add(chord.slot);

    measures.push({
      bar,
      startTime: tempoMap.tickToTime(startTick),
      endTime: tempoMap.tickToTime(endTick),
      numerator: sig.numerator,
      denominator: sig.denominator,
      columns: columns.size,
      treble,
      bass,
    });
  }
  return measures;
}

interface VoiceGrid {
  startTick: number;
  slotTicks: number;
  slotCount: number;
  slotsPerBeat: number;
}

function buildVoice(notes: NoteEvent[], grid: VoiceGrid): StaffChord[] {
  const { startTick, slotTicks, slotCount, slotsPerBeat } = grid;
  const onsets = new Map<number, NoteEvent[]>();
  for (const note of notes) {
    const raw = Math.round((note.tick - startTick) / slotTicks);
    const slot = Math.min(slotCount - 1, Math.max(0, raw));
    const group = onsets.get(slot);
    if (group) group.push(note);
    else onsets.set(slot, [note]);
  }

  const out: StaffChord[] = [];
  const slots = [...onsets.keys()].sort((a, b) => a - b);
  let cursor = 0;

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot > cursor) fillRests(out, cursor, slot, slotsPerBeat);
    const group = onsets.get(slot)!;
    const nextSlot = i + 1 < slots.length ? slots[i + 1] : slotCount;

    let endSlot = slot + 1;
    let time = Infinity;
    let endTime = -Infinity;
    const pitches = new Set<number>();
    for (const note of group) {
      pitches.add(note.pitch);
      time = Math.min(time, note.time);
      endTime = Math.max(endTime, note.time + note.duration);
      const end = Math.round(
        (note.tick + note.durationTicks - startTick) / slotTicks,
      );
      endSlot = Math.max(endSlot, end);
    }

    // Довжина ноти впирається в наступну атаку: у одному голосі витримати
    // її довше нічим. Залишок після округлення добираємо паузами.
    const room = Math.min(endSlot, nextSlot, slotCount) - slot;
    const shape = writable(room);
    out.push({
      slot,
      duration: shape.duration,
      dots: shape.dots,
      pitches: [...pitches].sort((a, b) => a - b),
      time,
      endTime,
    });
    cursor = slot + shape.slots;
  }

  fillRests(out, cursor, slotCount, slotsPerBeat);
  return out;
}

/**
 * Паузи не перетинають долю, якщо не почалися рівно на ній — інакше
 * виходить запис, у якому не видно, де сильна доля.
 */
function fillRests(
  out: StaffChord[],
  from: number,
  to: number,
  slotsPerBeat: number,
) {
  let cursor = from;
  let guard = 0;
  while (cursor < to && guard++ < 64) {
    const beatEnd =
      (Math.floor(cursor / slotsPerBeat) + 1) * slotsPerBeat;
    const limit = cursor % slotsPerBeat === 0 ? to : Math.min(to, beatEnd);
    const shape = writable(limit - cursor);
    out.push({
      slot: cursor,
      duration: shape.duration,
      dots: shape.dots,
      pitches: [],
      time: 0,
      endTime: 0,
    });
    cursor += shape.slots;
  }
}

const SHARP_NAMES = [
  'c',
  'c#',
  'd',
  'd#',
  'e',
  'f',
  'f#',
  'g',
  'g#',
  'a',
  'a#',
  'b',
];

/** MIDI-висота у ключ VexFlow: 60 → `c/4`. */
export function vexKey(pitch: number): string {
  const octave = Math.floor(pitch / 12) - 1;
  return `${SHARP_NAMES[((pitch % 12) + 12) % 12]}/${octave}`;
}
