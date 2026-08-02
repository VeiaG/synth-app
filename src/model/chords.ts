import type { NoteEvent } from './types.ts';

const PITCH_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export function pitchName(pitch: number, withOctave = false): string {
  const name = PITCH_NAMES[((pitch % 12) + 12) % 12];
  return withOctave ? `${name}${Math.floor(pitch / 12) - 1}` : name;
}

interface ChordTemplate {
  suffix: string;
  intervals: number[];
}

// Порядок важливий: довші шаблони перевіряються першими.
const TEMPLATES: ChordTemplate[] = [
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  { suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: '5', intervals: [0, 7] },
];

export interface ChordLabel {
  time: number;
  tick: number;
  name: string;
}

/**
 * Назва акорду за набором висот: збираємо pitch class, перебираємо шаблони,
 * бас визначає обернення. Без претензій на теоретичну повноту — це підказка.
 */
export function detectChord(pitches: number[]): string | null {
  if (pitches.length < 2) return null;
  const classes = new Set(pitches.map((p) => ((p % 12) + 12) % 12));
  if (classes.size < 2) return null;
  const bass = ((Math.min(...pitches) % 12) + 12) % 12;

  let best: { name: string; score: number } | null = null;
  for (let root = 0; root < 12; root++) {
    if (!classes.has(root)) continue;
    for (const tpl of TEMPLATES) {
      const chordSet = new Set(tpl.intervals.map((i) => (root + i) % 12));
      let matched = 0;
      for (const c of classes) if (chordSet.has(c)) matched++;
      const extra = classes.size - matched;
      const missing = chordSet.size - matched;
      if (missing > 0) continue;
      // Штраф за зайві ноти; довші шаблони виграють за рахунок matched.
      const score = matched * 2 - extra * 3;
      if (!best || score > best.score) {
        let name = PITCH_NAMES[root] + tpl.suffix;
        if (bass !== root) name += `/${PITCH_NAMES[bass]}`;
        best = { name, score };
      }
    }
  }
  return best && best.score > 0 ? best.name : null;
}

/**
 * Стрічка акордів для треку. Групуємо ноти у вікна по `windowSec`
 * і беремо назву для кожного вікна, де гармонія змінилась.
 */
export function buildChordTrack(
  notes: NoteEvent[],
  windowSec = 0.35,
): ChordLabel[] {
  const labels: ChordLabel[] = [];
  let i = 0;
  let lastName: string | null = null;
  while (i < notes.length) {
    const start = notes[i];
    const group: NoteEvent[] = [];
    while (i < notes.length && notes[i].time - start.time <= windowSec) {
      group.push(notes[i]);
      i++;
    }
    const name = detectChord(group.map((n) => n.pitch));
    if (name && name !== lastName) {
      labels.push({ time: start.time, tick: start.tick, name });
      lastName = name;
    }
  }
  return labels;
}
