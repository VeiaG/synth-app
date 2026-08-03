/**
 * Мова живе в окремому модулі без залежностей: її тип потрібен і моделі
 * (`AppSettings`), і самому шару перекладів — інакше вийде цикл імпортів.
 */
export type Lang = 'en' | 'uk';

export const LANGUAGES: readonly Lang[] = ['en', 'uk'];

/** Самоназви — у списку вибору мову шукають очима, а не читають переклад. */
export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  uk: 'Українська',
};

/** Мова браузера, якщо ми її знаємо; інакше англійська. */
export function detectLanguage(): Lang {
  if (typeof navigator === 'undefined') return 'en';
  for (const tag of navigator.languages ?? [navigator.language]) {
    if (tag?.toLowerCase().startsWith('uk')) return 'uk';
    if (tag?.toLowerCase().startsWith('en')) return 'en';
  }
  return 'en';
}
