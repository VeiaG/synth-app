import { useEffect, useState } from 'react';
import { KeyboardIcon, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pitchName } from '../../model/chords.ts';
import { countOutOfRange } from '../../model/range-fit.ts';
import type { AppSettings } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

type Step = 'idle' | 'lowest' | 'highest';

const RANGE_OPTIONS = [
  { value: 'song', label: 'Під трек' },
  { value: 'device', label: 'Мій інструмент' },
  { value: 'full', label: 'Усі 88' },
] as const satisfies readonly {
  value: AppSettings['keyboardRange'];
  label: string;
}[];

const OUT_OF_RANGE_OPTIONS = [
  { value: 'backing', label: 'Грає програма' },
  { value: 'fold', label: 'Перенести в октаву' },
  { value: 'keep', label: 'Лишити як є' },
] as const;

/** Що робити з нотами, яких на інструменті фізично немає. */
function OutOfRangeControl() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const song = useStore((s) => s.song);
  const engine = getEngine();
  const affected = song ? countOutOfRange(song.notes) : 0;

  return (
    <PanelSection title="Ноти поза діапазоном">
      <PanelHint>
        {affected === 0
          ? 'Уся партія влазить у твій інструмент.'
          : `${affected} нот партії не влазить у твій діапазон.`}
      </PanelHint>
      <Segmented
        fill
        size="sm"
        value={settings.outOfRange}
        onChange={(mode) => setSettings({ outOfRange: mode })}
        options={OUT_OF_RANGE_OPTIONS}
      />
      <PanelHint>
        {settings.outOfRange === 'backing' &&
          'Такі ноти звучать, але грати їх не треба — музика лишається цілою.'}
        {settings.outOfRange === 'fold' &&
          'Ноти переносяться на октаву вгору чи вниз: граєш усе сам, тональність та сама, змінюється регістр.'}
        {settings.outOfRange === 'keep' &&
          'Ноти лишаються як у файлі. Чекати на них програма все одно не буде — інакше це глухий кут.'}
      </PanelHint>
      {settings.outOfRange === 'keep' &&
        settings.keyboardRange === 'device' &&
        affected > 0 && (
          <PanelWarning>
            При клавіатурі «Мій інструмент» цих нот не буде видно взагалі — для
            них немає клавіші на екрані.
          </PanelWarning>
        )}
      {engine.practice.reachable === null && (
        <PanelWarning>
          Діапазон ще не застосовано — перевідкрий трек.
        </PanelWarning>
      )}
    </PanelSection>
  );
}

function describe(range: { min: number; max: number }): string {
  const whites = countWhite(range.min, range.max);
  return `${pitchName(range.min, true)}–${pitchName(range.max, true)} · ${
    range.max - range.min + 1
  } клавіш (${whites} білих)`;
}

function countWhite(min: number, max: number): number {
  let count = 0;
  for (let p = min; p <= max; p++) {
    if ([0, 2, 4, 5, 7, 9, 11].includes(((p % 12) + 12) % 12)) count++;
  }
  return count;
}

/**
 * Калібрування діапазону: натискаєш найнижчу й найвищу клавішу свого
 * інструмента — і застосунок більше не малює клавіш, яких у тебе немає.
 */
export function KeyboardRangePanel() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const [step, setStep] = useState<Step>('idle');
  const [lowest, setLowest] = useState<number | null>(null);

  useEffect(() => {
    if (step === 'idle') return;
    const engine = getEngine();
    return engine.onUserNoteOn((pitch) => {
      if (step === 'lowest') {
        setLowest(pitch);
        setStep('highest');
        return;
      }
      const low = lowest ?? pitch;
      // Порядок натискання не важливий — сортуємо самі.
      const range = { min: Math.min(low, pitch), max: Math.max(low, pitch) };
      if (range.max - range.min < 11) {
        // Дві сусідні клавіші — це майже напевно випадковий дотик.
        setStep('lowest');
        setLowest(null);
        return;
      }
      setSettings({ deviceRange: range, keyboardRange: 'device' });
      setStep('idle');
      setLowest(null);
    });
  }, [step, lowest, setSettings]);

  return (
    <>
      <PanelSection title="Клавіатура на екрані">
        <Segmented
          fill
          size="sm"
          value={settings.keyboardRange}
          onChange={(mode) => setSettings({ keyboardRange: mode })}
          options={RANGE_OPTIONS.map((option) => ({
            ...option,
            disabled: option.value === 'device' && !settings.deviceRange,
            title:
              option.value === 'device' && !settings.deviceRange
                ? 'Спершу відкалібруй діапазон'
                : undefined,
          }))}
        />
        <PanelHint>
          {settings.keyboardRange === 'song' &&
            'Показує лише октави, задіяні в треку. Клавіші ширші, але діапазон стрибає від треку до треку.'}
          {settings.keyboardRange === 'device' &&
            settings.deviceRange &&
            `Твій інструмент: ${describe(settings.deviceRange)}`}
          {settings.keyboardRange === 'full' &&
            'Повний рояль A0–C8, 88 клавіш. Діапазон однаковий завжди.'}
        </PanelHint>

        {step === 'idle' ? (
          <Button variant="outline" size="sm" onClick={() => setStep('lowest')}>
            <KeyboardIcon />
            {settings.deviceRange
              ? 'Відкалібрувати заново'
              : 'Відкалібрувати під мою клавіатуру'}
          </Button>
        ) : (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
            <strong className="text-sm font-medium text-warning">
              {step === 'lowest'
                ? 'Натисни найнижчу клавішу на своєму інструменті'
                : 'Тепер найвищу'}
            </strong>
            {lowest !== null && (
              <span className="mono text-muted-foreground">
                Найнижча: {pitchName(lowest, true)}
              </span>
            )}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setStep('idle');
                setLowest(null);
              }}
            >
              Скасувати
            </Button>
          </div>
        )}
        {step !== 'idle' && !getEngine().midi.activeDeviceId && (
          <PanelWarning>
            MIDI-пристрій не вибрано — калібрування не побачить натискань.
          </PanelWarning>
        )}
      </PanelSection>

      {settings.deviceRange && <OutOfRangeControl />}

      {settings.deviceRange && (
        <Button
          variant="ghost"
          size="xs"
          className="self-start text-muted-foreground hover:text-destructive"
          onClick={() =>
            setSettings({
              deviceRange: null,
              keyboardRange:
                settings.keyboardRange === 'device'
                  ? 'song'
                  : settings.keyboardRange,
            })
          }
        >
          <TrashIcon />
          Забути діапазон інструмента
        </Button>
      )}
    </>
  );
}
