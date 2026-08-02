import { isPlayedByUser, recomputeKeyRange } from './track-roles.ts';
import type { AppSettings, NoteEvent, Song } from './types.ts';

export interface PitchRange {
  min: number;
  max: number;
}

export function isInRange(pitch: number, range: PitchRange): boolean {
  return pitch >= range.min && pitch <= range.max;
}

/**
 * Перенести висоту в діапазон октавними стрибками — тональність зберігається,
 * змінюється лише регістр. `null`, якщо діапазон вужчий за октаву.
 */
export function foldIntoRange(
  pitch: number,
  range: PitchRange,
): number | null {
  if (range.max - range.min < 11) return null;
  let result = pitch;
  while (result < range.min) result += 12;
  while (result > range.max) result -= 12;
  return isInRange(result, range) ? result : null;
}

/**
 * Узгодити партію з фізичним діапазоном інструмента.
 *
 * Без цього wait-mode вішається намертво: він чекає на ноту, якої на твоїй
 * клавіатурі просто немає, і жодне натискання його не розблокує.
 *
 * Викликається ПІСЛЯ розкладки ролей доріжок і ДО визначення рук:
 * перенос у октаву змінює висоти, а від них залежить поділ на руки.
 */
export function applyDeviceRange(
  song: Song,
  range: PitchRange | null,
  mode: AppSettings['outOfRange'],
): void {
  // Завжди відштовхуємось від оригіналу, інакше повторні виклики
  // (перекалібрував, перемкнув режим) складали б октави одна на одну.
  for (const note of song.notes) {
    note.pitch = note.originalPitch;
    note.outOfRange = false;
  }
  if (!range) {
    recomputeKeyRange(song);
    return;
  }

  for (const note of song.notes) {
    if (!isPlayedByUser(note) || isInRange(note.pitch, range)) continue;
    note.outOfRange = true;
    if (mode === 'fold') {
      const folded = foldIntoRange(note.pitch, range);
      if (folded !== null) {
        note.pitch = folded;
        continue;
      }
    }
    if (mode !== 'keep') {
      // Зіграти неможливо — хай грає програма, музика лишиться цілою.
      note.role = 'backing';
    }
  }
  recomputeKeyRange(song);
}

/** Скільки нот партії не влазить у діапазон — для чесного тексту в UI. */
export function countOutOfRange(notes: NoteEvent[]): number {
  return notes.filter((note) => note.outOfRange).length;
}
