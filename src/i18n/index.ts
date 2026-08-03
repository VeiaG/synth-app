import { en, type Entry, type PluralForms, type TranslationKey } from './en.ts';
import { detectLanguage, type Lang } from './lang.ts';
import { uk } from './uk.ts';

export type { Lang } from './lang.ts';
export type { TranslationKey } from './en.ts';
export { LANGUAGES, LANGUAGE_NAMES, detectLanguage } from './lang.ts';

const DICTS: Record<Lang, Record<TranslationKey, Entry>> = { en, uk };

export type TParams = Record<string, string | number>;

/**
 * Мова — модульний стан, а не React-контекст: перекладати треба й на полотні,
 * і в рушії, куди React не дістає. Підписники потрібні лише для перемальовки UI.
 */
let current: Lang = detectLanguage();
const listeners = new Set<() => void>();

export function getLanguage(): Lang {
  return current;
}

export function setLanguage(lang: Lang): void {
  // Атрибут виставляємо завжди: у розмітці зашита англійська, і при збігу
  // мов рання зупинка лишила б `<html lang>` з чужим значенням.
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  if (lang === current) return;
  current = lang;
  for (const listener of listeners) listener();
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const pluralRules = new Map<Lang, Intl.PluralRules>();

function selectForm(forms: PluralForms, count: number): string {
  let rules = pluralRules.get(current);
  if (!rules) {
    rules = new Intl.PluralRules(current);
    pluralRules.set(current, rules);
  }
  const category = rules.select(count) as keyof PluralForms;
  return forms[category] ?? forms.other;
}

/** Переклад із підстановкою `{name}`. Для множини очікує `params.count`. */
export function t(key: TranslationKey, params?: TParams): string {
  const entry = DICTS[current][key] ?? en[key];
  const template =
    typeof entry === 'string'
      ? entry
      : selectForm(entry, Number(params?.count ?? 0));
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
