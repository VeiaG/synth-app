import { useEffect, useState } from 'react';
import { KeyboardIcon, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { t as translate } from '../../i18n/index.ts';
import { useT } from '../../i18n/useT.ts';
import { pitchName } from '../../model/chords.ts';
import { countOutOfRange } from '../../model/range-fit.ts';
import type { AppSettings } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

type Step = 'idle' | 'lowest' | 'highest';

const RANGE_VALUES = [
  'song',
  'device',
  'full',
] as const satisfies readonly AppSettings['keyboardRange'][];

/** Що робити з нотами, яких на інструменті фізично немає. */
function OutOfRangeControl() {
  const t = useT();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const song = useStore((s) => s.song);
  const engine = getEngine();
  const affected = song ? countOutOfRange(song.notes) : 0;

  return (
    <PanelSection title={t('range.outTitle')}>
      <PanelHint>
        {affected === 0
          ? t('range.allFits')
          : t('range.outCount', { count: affected })}
      </PanelHint>
      <Segmented
        fill
        size="sm"
        value={settings.outOfRange}
        onChange={(mode) => setSettings({ outOfRange: mode })}
        options={[
          { value: 'backing', label: t('range.outBacking') },
          { value: 'fold', label: t('range.outFold') },
          { value: 'keep', label: t('range.outKeep') },
        ]}
      />
      <PanelHint>
        {settings.outOfRange === 'backing' && t('range.hintBacking')}
        {settings.outOfRange === 'fold' && t('range.hintFold')}
        {settings.outOfRange === 'keep' && t('range.hintKeep')}
      </PanelHint>
      {settings.outOfRange === 'keep' &&
        settings.keyboardRange === 'device' &&
        affected > 0 && <PanelWarning>{t('range.keepWarning')}</PanelWarning>}
      {engine.practice.reachable === null && (
        <PanelWarning>{t('range.notApplied')}</PanelWarning>
      )}
    </PanelSection>
  );
}

function describe(range: { min: number; max: number }): string {
  const count = range.max - range.min + 1;
  return translate('range.describe', {
    range: `${pitchName(range.min, true)}–${pitchName(range.max, true)}`,
    keys: translate('range.keyCount', { count }),
    white: translate('range.whiteCount', {
      count: countWhite(range.min, range.max),
    }),
  });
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
  const t = useT();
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
      <PanelSection title={t('range.keyboardTitle')}>
        <Segmented
          fill
          size="sm"
          value={settings.keyboardRange}
          onChange={(mode) => setSettings({ keyboardRange: mode })}
          options={RANGE_VALUES.map((value) => ({
            value,
            label: t(`range.${value}`),
            disabled: value === 'device' && !settings.deviceRange,
            title:
              value === 'device' && !settings.deviceRange
                ? t('range.calibrateFirst')
                : undefined,
          }))}
        />
        <PanelHint>
          {settings.keyboardRange === 'song' && t('range.hintSong')}
          {settings.keyboardRange === 'device' &&
            settings.deviceRange &&
            t('range.hintDevice', { range: describe(settings.deviceRange) })}
          {settings.keyboardRange === 'full' && t('range.hintFull')}
        </PanelHint>

        {step === 'idle' ? (
          <Button variant="outline" size="sm" onClick={() => setStep('lowest')}>
            <KeyboardIcon />
            {settings.deviceRange
              ? t('range.recalibrate')
              : t('range.calibrate')}
          </Button>
        ) : (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
            <strong className="text-sm font-medium text-warning">
              {step === 'lowest'
                ? t('range.pressLowest')
                : t('range.pressHighest')}
            </strong>
            {lowest !== null && (
              <span className="mono text-muted-foreground">
                {t('range.lowest', { note: pitchName(lowest, true) })}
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
              {t('common.cancel')}
            </Button>
          </div>
        )}
        {step !== 'idle' && !getEngine().midi.activeDeviceId && (
          <PanelWarning>{t('range.noDeviceWarning')}</PanelWarning>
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
          {t('range.forget')}
        </Button>
      )}
    </>
  );
}
