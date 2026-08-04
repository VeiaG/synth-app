/**
 * VexFlow важить близько чверті мегабайта в gzip і потрібен лише тим,
 * хто ввімкнув нотний стан. Тому окремий чанк і завантаження на вимогу.
 */
export type Vex = typeof import('vexflow/bravura');

let pending: Promise<Vex> | null = null;

export function loadVexflow(): Promise<Vex> {
  pending ??= import('vexflow/bravura')
    .then(async (mod) => {
      // Голівки й ключі — це гліфи шрифту Bravura. Малювати до того, як він
      // завантажився, означає намалювати порожні прямокутники.
      await Promise.all([
        document.fonts.load('30px Bravura'),
        document.fonts.load('12px Academico'),
      ]);
      await document.fonts.ready;
      return mod;
    })
    .catch((error: unknown) => {
      // Закешована відмова означала б, що після відновлення мережі
      // перемикач уже ніколи не спрацює до перезавантаження сторінки.
      pending = null;
      throw error;
    });
  return pending;
}
