import { useSyncExternalStore } from 'react';
import { getLanguage, subscribeLanguage, t, type Lang } from './index.ts';

/** Поточна мова з перемальовкою компонента при зміні. */
export function useLanguage(): Lang {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

/**
 * `t` завжди той самий, змінюється лише мова під ним — тому підписка тут
 * потрібна саме щоб компонент перерендерився, а не щоб отримати нову функцію.
 */
export function useT(): typeof t {
  useLanguage();
  return t;
}
