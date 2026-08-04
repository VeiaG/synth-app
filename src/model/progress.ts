import type { PassRecord } from './types.ts';

/**
 * Теплова карта дивиться лише на останні проходи: місце, яке ти вже вивчив,
 * не має світитись червоним вічно тільки тому, що місяць тому було важким.
 */
export const HEAT_WINDOW = 10;

/** Скільки проходів показуємо в тренді. */
export const TREND_WINDOW = 14;

/**
 * Точність проходу. У wait-mode ноти не проїжджають повз — рух стоїть, поки
 * не зіграєш, — тож hit/missed там завжди 100 %. Осмислена метрика режиму
 * практики інша: скільки акордів узято з першої спроби, без зайвих натисків.
 */
export function passAccuracy(pass: PassRecord): number {
  if (pass.playMode === 'practice') {
    const total = pass.clean + pass.stumbled;
    return total === 0 ? 1 : pass.clean / total;
  }
  const total = pass.hit + pass.missed;
  return total === 0 ? 1 : pass.hit / total;
}

/** Проходи одного треку, найновіші першими. */
export function sortPasses(passes: PassRecord[]): PassRecord[] {
  return [...passes].sort((a, b) => b.at - a.at);
}

/**
 * Скільки помилок на кожен такт за останні проходи.
 * @param passes найновіші першими
 */
export function aggregateHeat(
  passes: PassRecord[],
  window = HEAT_WINDOW,
): Map<number, number> {
  const heat = new Map<number, number>();
  for (const pass of passes.slice(0, window)) {
    for (const [bar, count] of Object.entries(pass.errorsByBar)) {
      const key = Number(bar);
      heat.set(key, (heat.get(key) ?? 0) + count);
    }
  }
  return heat;
}

export interface ProblemBar {
  bar: number;
  errors: number;
}

/** Найпроблемніші такти — те, що варто залупити просто зараз. */
export function worstBars(
  heat: Map<number, number>,
  limit = 5,
): ProblemBar[] {
  return [...heat]
    .filter(([, errors]) => errors > 0)
    .map(([bar, errors]) => ({ bar, errors }))
    .sort((a, b) => b.errors - a.errors || a.bar - b.bar)
    .slice(0, limit);
}

/** Два проходи по тому самому місцю — щоб порівнювати порівнюване. */
export function sameRegion(a: PassRecord, b: PassRecord): boolean {
  return a.startTick === b.startTick && a.endTick === b.endTick;
}

/**
 * Попередній прохід по тому самому відрізку — база для «стало краще / гірше».
 * @param passes найновіші першими, включно з `pass`
 */
export function previousForRegion(
  passes: PassRecord[],
  pass: PassRecord,
): PassRecord | null {
  const index = passes.findIndex((p) => p.id === pass.id);
  const rest = index === -1 ? passes : passes.slice(index + 1);
  return rest.find((p) => sameRegion(p, pass)) ?? null;
}

/** Найкраща точність серед проходів (null — якщо проходів ще не було). */
export function bestAccuracy(passes: PassRecord[]): number | null {
  if (passes.length === 0) return null;
  return Math.max(...passes.map(passAccuracy));
}

/** Чи це особистий рекорд для свого відрізка. Рівний результат рекордом не є. */
export function isRecord(passes: PassRecord[], pass: PassRecord): boolean {
  const earlier = passes.filter(
    (p) => p.id !== pass.id && p.at <= pass.at && sameRegion(p, pass),
  );
  if (earlier.length === 0) return false;
  return passAccuracy(pass) > Math.max(...earlier.map(passAccuracy));
}
