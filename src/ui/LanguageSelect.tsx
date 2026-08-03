import { LanguagesIcon } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LANGUAGES, LANGUAGE_NAMES, type Lang } from '../i18n/index.ts';
import { useT } from '../i18n/useT.ts';
import { useStore } from '../state/ui-store.ts';

/**
 * Перемикач мови для екранів без панелі налаштувань. У самій панелі мова
 * живе звичайним `SelectField` серед решти опцій.
 */
export function LanguageSelect() {
  const t = useT();
  const language = useStore((s) => s.settings.language);
  const setSettings = useStore((s) => s.setSettings);

  return (
    <Select
      value={language}
      onValueChange={(value) => {
        if (value) setSettings({ language: value as Lang });
      }}
    >
      <SelectTrigger size="sm" aria-label={t('settings.language')}>
        <LanguagesIcon className="text-muted-foreground" />
        <SelectValue>{(value: string) => LANGUAGE_NAMES[value as Lang]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((lang) => (
          <SelectItem key={lang} value={lang}>
            {LANGUAGE_NAMES[lang]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
