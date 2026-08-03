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
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { SliderField } from '../SliderField.tsx';
import { KeyboardRangePanel } from './KeyboardRangePanel.tsx';
import { Panel, PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

const NO_DEVICE = '__none__';

const METRONOME_OPTIONS = [
  { value: 'off', label: 'Без звуку' },
  { value: 'countin', label: 'Тільки відлік' },
  { value: 'always', label: 'Завжди' },
] as const;

const CHORD_OPTIONS = [
  { value: 'hold-all', label: 'Акорд весь разом' },
  { value: 'grace', label: 'Можна арпеджо' },
] as const;

const COUNT_IN_LABELS: Record<string, string> = {
  '0': 'вимкнено',
  '1': '1 такт',
  '2': '2 такти',
};

const DIRECTION_LABELS: Record<string, string> = {
  down: 'згори вниз',
  up: 'знизу вгору',
};

const NOTE_LABEL_LABELS: Record<string, string> = {
  off: 'вимкнено',
  letters: 'тільки букви',
  'letters-octave': 'букви з октавою',
};

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const snapshot = useStore((s) => s.snapshot);
  const engine = getEngine();

  const deviceLabels: Record<string, string> = { [NO_DEVICE]: '— не вибрано —' };
  for (const device of snapshot?.midiDevices ?? []) {
    deviceLabels[device.id] = device.manufacturer
      ? `${device.name} · ${device.manufacturer}`
      : device.name;
  }

  return (
    <Panel title="Налаштування" icon={<Settings2Icon className="size-4" />}>
      <PanelSection title="MIDI-пристрій">
        {snapshot?.midiSupport !== 'ok' && (
          <PanelWarning>
            Web MIDI працює лише в Chrome / Edge. У Firefox і Safari підключити
            клавіатуру не вийде.
          </PanelWarning>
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
              {(value: string) => deviceLabels[value] ?? '— не вибрано —'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_DEVICE}>— не вибрано —</SelectItem>
            {snapshot?.midiDevices.map((device) => (
              <SelectItem key={device.id} value={device.id}>
                {deviceLabels[device.id]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <SliderField
          label="Компенсація затримки вводу"
          min={-100}
          max={100}
          step={1}
          value={settings.inputOffsetMs}
          onChange={(v) => setSettings({ inputOffsetMs: v })}
          format={(v) => `${v} мс`}
        />
        <div className="flex items-center justify-between gap-2">
          <PanelHint>
            Вихідна затримка звукової карти:{' '}
            {Math.round(engine.audio.outputLatency * 1000)} мс
          </PanelHint>
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0"
            onClick={() => setSettings({ inputOffsetMs: 0 })}
          >
            <RotateCcwIcon />
            Скинути
          </Button>
        </div>
      </PanelSection>

      <Separator />

      <PanelSection title="Звук">
        <SliderField
          label="Трек"
          min={0}
          max={1}
          step={0.05}
          value={settings.trackVolume}
          onChange={(v) => setSettings({ trackVolume: v })}
          format={percent}
        />
        <SliderField
          label="Твоя гра"
          min={0}
          max={1}
          step={0.05}
          value={settings.userVolume}
          onChange={(v) => setSettings({ userVolume: v })}
          format={percent}
        />
        <SliderField
          label="Метроном"
          min={0}
          max={1}
          step={0.05}
          value={settings.metronomeVolume}
          onChange={(v) => setSettings({ metronomeVolume: v })}
          format={percent}
        />
        <SwitchField
          id="sound-active-hands"
          label="Озвучувати й ті руки, які граєш сам"
          checked={settings.soundActiveHands}
          onChange={(checked) => setSettings({ soundActiveHands: checked })}
        />
      </PanelSection>

      <Separator />

      <PanelSection title="Метроном і відлік">
        <Segmented
          fill
          size="sm"
          value={settings.metronomeMode}
          onChange={(mode) => setSettings({ metronomeMode: mode })}
          options={METRONOME_OPTIONS}
        />
        <SelectField
          label="Відлік перед стартом"
          value={String(settings.countInBars)}
          labels={COUNT_IN_LABELS}
          onChange={(value) =>
            setSettings({ countInBars: Number(value) as 0 | 1 | 2 })
          }
        />
        <PanelHint>
          «Вимкнено» — відтворення стартує одразу. «Без звуку» глушить і
          метроном, і відлік, лишаючи тільки цифри на полотні.
        </PanelHint>
      </PanelSection>

      <Separator />

      <PanelSection title="Вигляд">
        <SliderField
          label="Видно наперед"
          min={1}
          max={8}
          step={0.5}
          value={settings.lookAheadSeconds}
          onChange={(v) => setSettings({ lookAheadSeconds: v })}
          format={(v) => `${v} с`}
        />
        <KeyboardRangePanel />
        <SelectField
          label="Напрямок"
          value={settings.fallDirection}
          labels={DIRECTION_LABELS}
          onChange={(value) =>
            setSettings({ fallDirection: value as 'down' | 'up' })
          }
        />
        <SelectField
          label="Назви нот на блоках"
          value={settings.noteLabels}
          labels={NOTE_LABEL_LABELS}
          onChange={(value) =>
            setSettings({
              noteLabels: value as 'off' | 'letters' | 'letters-octave',
            })
          }
        />
        <SwitchField
          id="show-chords"
          label="Назви акордів над лінією удару"
          checked={settings.showChords}
          onChange={(checked) => setSettings({ showChords: checked })}
        />
        <SwitchField
          id="show-legend"
          label="Підказка про кольори на полотні"
          checked={settings.showLegend}
          onChange={(checked) => setSettings({ showLegend: checked })}
        />
      </PanelSection>

      <Separator />

      <PanelSection title="Практика">
        <Segmented
          fill
          size="sm"
          value={settings.chordMode}
          onChange={(mode) => setSettings({ chordMode: mode })}
          options={CHORD_OPTIONS}
        />
        <PanelHint>
          {settings.chordMode === 'hold-all'
            ? 'Усі ноти акорду мають бути затиснуті одночасно. Повторна нота вимагає відпустити клавішу й натиснути заново.'
            : 'Ноти акорду зараховуються, якщо взяті протягом 150 мс, навіть якщо перша вже відпущена.'}
        </PanelHint>
        <SwitchField
          id="octave-tolerance"
          label="Зараховувати ноту в іншій октаві"
          checked={settings.octaveTolerance}
          onChange={(checked) => setSettings({ octaveTolerance: checked })}
        />
        <SwitchField
          id="scrub-audio"
          label="Звук під час перемотки"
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
