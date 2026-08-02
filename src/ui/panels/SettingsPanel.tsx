import { getEngine, useStore } from '../../state/ui-store.ts';
import { KeyboardRangePanel } from './KeyboardRangePanel.tsx';

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const snapshot = useStore((s) => s.snapshot);
  const engine = getEngine();

  return (
    <aside className="panel">
      <h2>Налаштування</h2>

      <h3>MIDI-пристрій</h3>
      {snapshot?.midiSupport !== 'ok' && (
        <p className="warn">
          Web MIDI працює лише в Chrome / Edge. У Firefox і Safari підключити
          клавіатуру не вийде.
        </p>
      )}
      <select
        value={snapshot?.activeDeviceId ?? ''}
        onChange={(e) => {
          engine.selectDevice(e.target.value || null);
          setSettings({ inputDeviceId: e.target.value || null });
        }}
      >
        <option value="">— не вибрано —</option>
        {snapshot?.midiDevices.map((device) => (
          <option key={device.id} value={device.id}>
            {device.name} {device.manufacturer && `· ${device.manufacturer}`}
          </option>
        ))}
      </select>

      <label className="check">
        Компенсація затримки вводу
        <input
          type="range"
          min={-100}
          max={100}
          step={1}
          value={settings.inputOffsetMs}
          onChange={(e) =>
            setSettings({ inputOffsetMs: Number(e.target.value) })
          }
        />
        <span className="mono">{settings.inputOffsetMs} мс</span>
      </label>
      <p className="dim">
        Вихідна затримка звукової карти: {Math.round(engine.audio.outputLatency * 1000)} мс
      </p>
      <button onClick={() => setSettings({ inputOffsetMs: 0 })}>
        Скинути компенсацію
      </button>

      <h3>Звук</h3>
      <Slider
        label="Трек"
        value={settings.trackVolume}
        onChange={(v) => setSettings({ trackVolume: v })}
      />
      <Slider
        label="Твоя гра"
        value={settings.userVolume}
        onChange={(v) => setSettings({ userVolume: v })}
      />
      <Slider
        label="Метроном"
        value={settings.metronomeVolume}
        onChange={(v) => setSettings({ metronomeVolume: v })}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={settings.soundActiveHands}
          onChange={(e) => setSettings({ soundActiveHands: e.target.checked })}
        />
        Озвучувати й ті руки, які граєш сам
      </label>

      <h3>Метроном і відлік</h3>
      <div className="segmented">
        {(['off', 'countin', 'always'] as const).map((mode) => (
          <button
            key={mode}
            className={settings.metronomeMode === mode ? 'active' : ''}
            onClick={() => setSettings({ metronomeMode: mode })}
          >
            {mode === 'off'
              ? 'Без звуку'
              : mode === 'countin'
                ? 'Тільки відлік'
                : 'Завжди'}
          </button>
        ))}
      </div>
      <label className="check">
        Відлік перед стартом
        <select
          value={settings.countInBars}
          onChange={(e) =>
            setSettings({ countInBars: Number(e.target.value) as 0 | 1 | 2 })
          }
        >
          <option value={0}>вимкнено</option>
          <option value={1}>1 такт</option>
          <option value={2}>2 такти</option>
        </select>
      </label>
      <p className="dim">
        «Вимкнено» — відтворення стартує одразу. «Без звуку» глушить і
        метроном, і відлік, лишаючи тільки цифри на полотні.
      </p>

      <h3>Вигляд</h3>
      <label className="check">
        Видно наперед
        <input
          type="range"
          min={1}
          max={8}
          step={0.5}
          value={settings.lookAheadSeconds}
          onChange={(e) =>
            setSettings({ lookAheadSeconds: Number(e.target.value) })
          }
        />
        <span className="mono">{settings.lookAheadSeconds} с</span>
      </label>
      <KeyboardRangePanel />
      <label className="check">
        Напрямок
        <select
          value={settings.fallDirection}
          onChange={(e) =>
            setSettings({ fallDirection: e.target.value as 'down' | 'up' })
          }
        >
          <option value="down">згори вниз</option>
          <option value="up">знизу вгору</option>
        </select>
      </label>
      <label className="check">
        Назви нот на блоках
        <select
          value={settings.noteLabels}
          onChange={(e) =>
            setSettings({
              noteLabels: e.target.value as 'off' | 'letters' | 'letters-octave',
            })
          }
        >
          <option value="off">вимкнено</option>
          <option value="letters">тільки букви</option>
          <option value="letters-octave">букви з октавою</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.showChords}
          onChange={(e) => setSettings({ showChords: e.target.checked })}
        />
        Назви акордів над лінією удару
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.showLegend}
          onChange={(e) => setSettings({ showLegend: e.target.checked })}
        />
        Підказка про кольори на полотні
      </label>

      <h3>Практика</h3>
      <div className="segmented">
        {(['hold-all', 'grace'] as const).map((mode) => (
          <button
            key={mode}
            className={settings.chordMode === mode ? 'active' : ''}
            onClick={() => setSettings({ chordMode: mode })}
          >
            {mode === 'hold-all' ? 'Акорд весь разом' : 'Можна арпеджо'}
          </button>
        ))}
      </div>
      <p className="dim">
        {settings.chordMode === 'hold-all'
          ? 'Усі ноти акорду мають бути затиснуті одночасно. Повторна нота вимагає відпустити клавішу й натиснути заново.'
          : 'Ноти акорду зараховуються, якщо взяті протягом 150 мс, навіть якщо перша вже відпущена.'}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.octaveTolerance}
          onChange={(e) => setSettings({ octaveTolerance: e.target.checked })}
        />
        Зараховувати ноту в іншій октаві
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.scrubAudio}
          onChange={(e) => setSettings({ scrubAudio: e.target.checked })}
        />
        Звук під час перемотки
      </label>
    </aside>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="check">
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="mono">{Math.round(value * 100)}%</span>
    </label>
  );
}
