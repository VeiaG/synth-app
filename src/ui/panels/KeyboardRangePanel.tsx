import { useEffect, useState } from 'react';
import { pitchName } from '../../model/chords.ts';
import { countOutOfRange } from '../../model/range-fit.ts';
import type { AppSettings } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';

type Step = 'idle' | 'lowest' | 'highest';

const RANGE_LABELS: Record<AppSettings['keyboardRange'], string> = {
  song: 'Під трек',
  device: 'Мій інструмент',
  full: 'Усі 88',
};

const OUT_OF_RANGE_LABELS = {
  backing: 'Грає програма',
  fold: 'Перенести в октаву',
  keep: 'Лишити як є',
} as const;

/** Що робити з нотами, яких на інструменті фізично немає. */
function OutOfRangeControl() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const song = useStore((s) => s.song);
  const engine = getEngine();
  const affected = song ? countOutOfRange(song.notes) : 0;

  return (
    <>
      <h3>Ноти поза діапазоном</h3>
      <p className="dim">
        {affected === 0
          ? 'Уся партія влазить у твій інструмент.'
          : `${affected} нот партії не влазить у твій діапазон.`}
      </p>
      <div className="segmented">
        {(['backing', 'fold', 'keep'] as const).map((mode) => (
          <button
            key={mode}
            className={settings.outOfRange === mode ? 'active' : ''}
            onClick={() => setSettings({ outOfRange: mode })}
          >
            {OUT_OF_RANGE_LABELS[mode]}
          </button>
        ))}
      </div>
      <p className="dim">
        {settings.outOfRange === 'backing' &&
          'Такі ноти звучать, але грати їх не треба — музика лишається цілою.'}
        {settings.outOfRange === 'fold' &&
          'Ноти переносяться на октаву вгору чи вниз: граєш усе сам, тональність та сама, змінюється регістр.'}
        {settings.outOfRange === 'keep' &&
          'Ноти лишаються як у файлі. Чекати на них програма все одно не буде — інакше це глухий кут.'}
      </p>
      {settings.outOfRange === 'keep' &&
        settings.keyboardRange === 'device' &&
        affected > 0 && (
          <p className="warn">
            При клавіатурі «Мій інструмент» цих нот не буде видно взагалі —
            для них немає клавіші на екрані.
          </p>
        )}
      {engine.practice.reachable === null && (
        <p className="warn">Діапазон ще не застосовано — перевідкрий трек.</p>
      )}
    </>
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
      <h3>Клавіатура на екрані</h3>
      <div className="segmented">
        {(['song', 'device', 'full'] as const).map((mode) => (
          <button
            key={mode}
            className={settings.keyboardRange === mode ? 'active' : ''}
            disabled={mode === 'device' && !settings.deviceRange}
            onClick={() => setSettings({ keyboardRange: mode })}
            title={
              mode === 'device' && !settings.deviceRange
                ? 'Спершу відкалібруй діапазон'
                : undefined
            }
          >
            {RANGE_LABELS[mode]}
          </button>
        ))}
      </div>
      <p className="dim">
        {settings.keyboardRange === 'song' &&
          'Показує лише октави, задіяні в треку. Клавіші ширші, але діапазон стрибає від треку до треку.'}
        {settings.keyboardRange === 'device' &&
          settings.deviceRange &&
          `Твій інструмент: ${describe(settings.deviceRange)}`}
        {settings.keyboardRange === 'full' &&
          'Повний рояль A0–C8, 88 клавіш. Діапазон однаковий завжди.'}
      </p>

      {step === 'idle' ? (
        <button onClick={() => setStep('lowest')}>
          {settings.deviceRange
            ? 'Відкалібрувати заново'
            : 'Відкалібрувати під мою клавіатуру'}
        </button>
      ) : (
        <div className="calibrate">
          <strong>
            {step === 'lowest'
              ? 'Натисни найнижчу клавішу на своєму інструменті'
              : 'Тепер найвищу'}
          </strong>
          {lowest !== null && (
            <span className="mono dim">Найнижча: {pitchName(lowest, true)}</span>
          )}
          <button
            className="link"
            onClick={() => {
              setStep('idle');
              setLowest(null);
            }}
          >
            Скасувати
          </button>
        </div>
      )}
      {step !== 'idle' && !getEngine().midi.activeDeviceId && (
        <p className="warn">
          MIDI-пристрій не вибрано — калібрування не побачить натискань.
        </p>
      )}
      {settings.deviceRange && <OutOfRangeControl />}

      {settings.deviceRange && (
        <button
          className="link danger"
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
          Забути діапазон інструмента
        </button>
      )}
    </>
  );
}
