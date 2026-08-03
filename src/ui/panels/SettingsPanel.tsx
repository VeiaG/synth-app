import { CableIcon, RotateCcwIcon, Settings2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { LANGUAGES, LANGUAGE_NAMES, type Lang } from '../../i18n/index.ts';
import { useT } from '../../i18n/useT.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { SliderField } from '../SliderField.tsx';
import { KeyboardRangePanel } from './KeyboardRangePanel.tsx';
import { Panel, PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

const NO_DEVICE = '__none__';

const LANGUAGE_LABELS: Record<string, string> = Object.fromEntries(
  LANGUAGES.map((lang) => [lang, LANGUAGE_NAMES[lang]]),
);

export function SettingsPanel() {
  const t = useT();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const snapshot = useStore((s) => s.snapshot);
  const engine = getEngine();

  const metronomeOptions = [
    { value: 'off', label: t('settings.metronomeOff') },
    { value: 'countin', label: t('settings.metronomeCountin') },
    { value: 'always', label: t('settings.metronomeAlways') },
  ] as const;

  const chordOptions = [
    { value: 'hold-all', label: t('settings.chordHoldAll') },
    { value: 'grace', label: t('settings.chordGrace') },
  ] as const;

  const countInLabels: Record<string, string> = {
    '0': t('settings.countIn0'),
    '1': t('settings.countIn1'),
    '2': t('settings.countIn2'),
  };

  const directionLabels: Record<string, string> = {
    down: t('settings.directionDown'),
    up: t('settings.directionUp'),
  };

  const noteLabelLabels: Record<string, string> = {
    off: t('settings.noteLabelsOff'),
    letters: t('settings.noteLabelsLetters'),
    'letters-octave': t('settings.noteLabelsOctave'),
  };

  const deviceLabels: Record<string, string> = {
    [NO_DEVICE]: t('settings.noDevice'),
  };
  for (const device of snapshot?.midiDevices ?? []) {
    deviceLabels[device.id] = device.manufacturer
      ? `${device.name} · ${device.manufacturer}`
      : device.name;
  }

  return (
    <Panel
      title={t('settings.title')}
      icon={<Settings2Icon className="size-4" />}
    >
      <PanelSection>
        <SelectField
          label={t('settings.language')}
          value={settings.language}
          labels={LANGUAGE_LABELS}
          onChange={(value) => setSettings({ language: value as Lang })}
        />
      </PanelSection>

      <Separator />

      <PanelSection title={t('settings.midiDevice')}>
        {snapshot?.midiSupport !== 'ok' && (
          <PanelWarning>{t('settings.midiWarning')}</PanelWarning>
        )}

        <Select
          value={snapshot?.activeDeviceId ?? NO_DEVICE}
          onValueChange={(value) => {
            const id = !value || value === NO_DEVICE ? null : value;
            engine.selectDevice(id);
            setSettings({ inputDeviceId: id });
          }}
        >
          <SelectTrigger className="w-full">
            <CableIcon className="text-muted-foreground" />
            <SelectValue>
              {(value: string) => deviceLabels[value] ?? t('settings.noDevice')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_DEVICE}>{t('settings.noDevice')}</SelectItem>
            {snapshot?.midiDevices.map((device) => (
              <SelectItem key={device.id} value={device.id}>
                {deviceLabels[device.id]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <SliderField
          label={t('settings.inputLatency')}
          min={-100}
          max={100}
          step={1}
          value={settings.inputOffsetMs}
          onChange={(v) => setSettings({ inputOffsetMs: v })}
          format={(v) => t('unit.ms', { value: v })}
        />
        <div className="flex items-center justify-between gap-2">
          <PanelHint>
            {t('settings.outputLatency', {
              value: Math.round(engine.audio.outputLatency * 1000),
            })}
          </PanelHint>
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0"
            onClick={() => setSettings({ inputOffsetMs: 0 })}
          >
            <RotateCcwIcon />
            {t('common.reset')}
          </Button>
        </div>
      </PanelSection>

      <Separator />

      <PanelSection title={t('settings.sound')}>
        <SliderField
          label={t('settings.trackVolume')}
          min={0}
          max={1}
          step={0.05}
          value={settings.trackVolume}
          onChange={(v) => setSettings({ trackVolume: v })}
          format={percent}
        />
        <SliderField
          label={t('settings.userVolume')}
          min={0}
          max={1}
          step={0.05}
          value={settings.userVolume}
          onChange={(v) => setSettings({ userVolume: v })}
          format={percent}
        />
        <SliderField
          label={t('settings.metronomeVolume')}
          min={0}
          max={1}
          step={0.05}
          value={settings.metronomeVolume}
          onChange={(v) => setSettings({ metronomeVolume: v })}
          format={percent}
        />
        <SwitchField
          id="sound-active-hands"
          label={t('settings.soundActiveHands')}
          checked={settings.soundActiveHands}
          onChange={(checked) => setSettings({ soundActiveHands: checked })}
        />
      </PanelSection>

      <Separator />

      <PanelSection title={t('settings.metronomeSection')}>
        <Segmented
          fill
          size="sm"
          value={settings.metronomeMode}
          onChange={(mode) => setSettings({ metronomeMode: mode })}
          options={metronomeOptions}
        />
        <SelectField
          label={t('settings.countIn')}
          value={String(settings.countInBars)}
          labels={countInLabels}
          onChange={(value) =>
            setSettings({ countInBars: Number(value) as 0 | 1 | 2 })
          }
        />
        <PanelHint>{t('settings.countInHint')}</PanelHint>
      </PanelSection>

      <Separator />

      <PanelSection title={t('settings.appearance')}>
        <SliderField
          label={t('settings.lookAhead')}
          min={1}
          max={8}
          step={0.5}
          value={settings.lookAheadSeconds}
          onChange={(v) => setSettings({ lookAheadSeconds: v })}
          format={(v) => t('unit.sec', { value: v })}
        />
        <KeyboardRangePanel />
        <SelectField
          label={t('settings.direction')}
          value={settings.fallDirection}
          labels={directionLabels}
          onChange={(value) =>
            setSettings({ fallDirection: value as 'down' | 'up' })
          }
        />
        <SelectField
          label={t('settings.noteLabels')}
          value={settings.noteLabels}
          labels={noteLabelLabels}
          onChange={(value) =>
            setSettings({
              noteLabels: value as 'off' | 'letters' | 'letters-octave',
            })
          }
        />
        <SwitchField
          id="show-chords"
          label={t('settings.showChords')}
          checked={settings.showChords}
          onChange={(checked) => setSettings({ showChords: checked })}
        />
        <SwitchField
          id="show-legend"
          label={t('settings.showLegend')}
          checked={settings.showLegend}
          onChange={(checked) => setSettings({ showLegend: checked })}
        />
        <SwitchField
          id="show-staff"
          label={t('settings.showStaff')}
          checked={settings.showStaff}
          onChange={(checked) => setSettings({ showStaff: checked })}
        />
        <PanelHint>{t('settings.showStaffHint')}</PanelHint>
      </PanelSection>

      <Separator />

      <PanelSection title={t('settings.practice')}>
        <Segmented
          fill
          size="sm"
          value={settings.chordMode}
          onChange={(mode) => setSettings({ chordMode: mode })}
          options={chordOptions}
        />
        <PanelHint>
          {settings.chordMode === 'hold-all'
            ? t('settings.chordHoldAllHint')
            : t('settings.chordGraceHint')}
        </PanelHint>
        <SwitchField
          id="octave-tolerance"
          label={t('settings.octaveTolerance')}
          checked={settings.octaveTolerance}
          onChange={(checked) => setSettings({ octaveTolerance: checked })}
        />
        <SwitchField
          id="scrub-audio"
          label={t('settings.scrubAudio')}
          checked={settings.scrubAudio}
          onChange={(checked) => setSettings({ scrubAudio: checked })}
        />
      </PanelSection>
    </Panel>
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function SwitchField({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Field orientation="horizontal">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <FieldLabel htmlFor={id} className="text-xs font-normal">
        {label}
      </FieldLabel>
    </Field>
  );
}

/** Select із підписом зліва — форма, у якій тут живуть майже всі списки. */
export function SelectField({
  label,
  value,
  labels,
  onChange,
}: {
  label: string;
  value: string;
  labels: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <Field orientation="horizontal" className="justify-between">
      <FieldLabel className="text-xs font-normal text-muted-foreground">
        {label}
      </FieldLabel>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger size="sm" className="min-w-36">
          <SelectValue>{(v: string) => labels[v] ?? v}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {Object.entries(labels).map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
