import { t } from '../i18n/index.ts';
import type { NoteEvent, Song, TrackInfo, TrackRole } from './types.ts';

/**
 * Нота належить до твоєї партії за роллю доріжки — незалежно від того,
 * чи вимкнув ти її вручну. Саме за цим набором рахується діапазон
 * клавіатури й підгонка під інструмент: інакше вимкнена нота втратила б
 * свою клавішу на екрані, і повернути її було б нікуди.
 */
export function isPlayedByUser(note: NoteEvent): boolean {
  return note.role === 'auto' || note.role === 'left' || note.role === 'right';
}

/** Ноту треба зіграти самому: вона входить у чанки очікування. */
export function isPracticeNote(note: NoteEvent): boolean {
  return isPlayedByUser(note) && !note.hidden;
}

/** Ноту чути: або граємо ми, або це акомпанемент. */
export function isAudibleNote(note: NoteEvent): boolean {
  return note.role !== 'off' && !note.hidden;
}

/**
 * Автовизначення ролей для щойно відкритого файлу.
 *
 * Реальні файли з інтернету — це 20 доріжок, з яких 14 порожні, а решта
 * бас, сакс і ударні. Здогад має бути консервативним: фортепіанна партія
 * йде на гру, решта мелодійних — у фон, ударні й порожні — геть.
 */
export function defaultTrackRoles(song: Song): Record<number, TrackRole> {
  const roles: Record<number, TrackRole> = {};
  for (const track of song.rawTrackInfo) roles[track.index] = 'off';

  const playable = song.rawTrackInfo.filter(
    (track) => !track.isDrum && track.noteCount > 0,
  );
  if (playable.length === 0) return roles;

  // Фортепіанна група GM — 0..7. Це найнадійніша підказка «оце твоя партія».
  const pianoish = playable.filter((track) => track.program <= 7);
  const busiest = (list: TrackInfo[]) =>
    list.reduce((a, b) => (b.noteCount > a.noteCount ? b : a));
  const span = (track: TrackInfo) => track.lastTick - track.firstTick;

  let chosen: Set<number>;
  if (pianoish.length > 0) {
    const main = busiest(pianoish);
    const mainSpan = Math.max(1, span(main));
    // Доріжка належить до партії, якщо вона або густа, або тягнеться через
    // увесь твір. Одного лічильника нот замало: розріджена ліва рука
    // (цілі ноти) виглядає як шум, а підкладка на 20 секунд — навпаки, ні.
    chosen = new Set(
      pianoish
        .filter(
          (track) =>
            track.noteCount >= main.noteCount * 0.1 ||
            span(track) >= mainSpan * 0.6,
        )
        .map((track) => track.index),
    );
  } else {
    // Фортепіанної програми немає взагалі — здогадуватись нема з чого.
    // Беремо одну найгустішу доріжку, решту чути фоном; вибір за людиною.
    chosen = new Set([busiest(playable).index]);
  }

  for (const track of playable) {
    roles[track.index] = chosen.has(track.index) ? 'auto' : 'backing';
  }
  return roles;
}

/**
 * Розкласти ролі по нотах і перерахувати діапазон клавіатури.
 * Виконується без переparsing'у файлу — перемикач у панелі має бути миттєвим.
 */
export function applyTrackRoles(
  song: Song,
  roles: Record<number, TrackRole>,
): void {
  for (const note of song.notes) {
    note.role = roles[note.trackIndex] ?? 'off';
  }
  recomputeKeyRange(song);
}

/** Діапазон клавіатури рахується лише по тому, що граєш сам. */
export function recomputeKeyRange(song: Song): void {
  const pitches = song.notes.filter(isPlayedByUser).map((note) => note.pitch);
  if (pitches.length > 0) {
    song.keyRange = { min: Math.min(...pitches), max: Math.max(...pitches) };
  }
}

export function describeRole(role: TrackRole): string {
  switch (role) {
    case 'off':
      return t('role.off');
    case 'backing':
      return t('role.backing');
    case 'auto':
      return t('role.auto');
    case 'left':
      return t('role.left');
    case 'right':
      return t('role.right');
  }
}
