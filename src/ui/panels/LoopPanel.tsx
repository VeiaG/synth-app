import { useState } from 'react';
import { getEngine, useStore } from '../../state/ui-store.ts';

/** Спосіб №4: іноді ти просто знаєш, що проблема в тактах 17–24. */
export function LoopPanel() {
  const snapshot = useStore((s) => s.snapshot);
  const sections = useStore((s) => s.sections);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const saveSection = useStore((s) => s.saveCurrentLoopAsSection);
  const applySection = useStore((s) => s.applySection);
  const removeSection = useStore((s) => s.removeSection);
  const engine = getEngine();
  const tempoMap = engine.tempoMap;

  const startBar = snapshot?.loop
    ? (tempoMap?.barAt(snapshot.loop.startTick) ?? 1)
    : (snapshot?.bar ?? 1);
  const endBar = snapshot?.loop
    ? (tempoMap?.barAt(snapshot.loop.endTick) ?? 2) - 1
    : (snapshot?.bar ?? 1);

  const [from, setFrom] = useState(String(startBar));
  const [to, setTo] = useState(String(endBar));
  const [name, setName] = useState('');

  const apply = () => {
    if (!tempoMap) return;
    const a = Math.max(1, Number(from) || 1);
    const b = Math.max(a, Number(to) || a);
    engine.setLoop({
      startTick: tempoMap.barStartTick(a),
      endTick: tempoMap.barStartTick(b + 1),
    });
  };

  return (
    <aside className="panel">
      <h2>Луп</h2>
      <p className="hint">
        Найшвидше — протягнути по таймлайну, як виділяють текст. Або{' '}
        <kbd>Shift</kbd>+<kbd>L</kbd> — залупити поточний такт,{' '}
        <kbd>Shift</kbd>+<kbd>←</kbd>/<kbd>→</kbd> — розширити.
      </p>

      <div className="field-row">
        <label>
          Такт від
          <input value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          до
          <input value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button onClick={apply}>Залупити</button>
      </div>

      <div className="field-row">
        <button onClick={() => engine.toggleLoop()}>
          {snapshot?.loopEnabled ? 'Вимкнути' : 'Увімкнути'}
        </button>
        <button onClick={() => engine.setLoop(null)}>Зняти луп</button>
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={settings.loopAutoSpeedUp}
          onChange={(e) => setSettings({ loopAutoSpeedUp: e.target.checked })}
        />
        Прискорювати на 5% після{' '}
        <input
          className="tiny"
          type="number"
          min={1}
          max={10}
          value={settings.loopSpeedUpAfter}
          onChange={(e) =>
            setSettings({ loopSpeedUpAfter: Number(e.target.value) || 1 })
          }
        />{' '}
        чистих проходів
      </label>

      <label className="check">
        Пауза між проходами
        <input
          type="range"
          min={0}
          max={2}
          step={0.25}
          value={settings.loopPauseSec}
          onChange={(e) => setSettings({ loopPauseSec: Number(e.target.value) })}
        />
        <span className="mono">{settings.loopPauseSec.toFixed(2)} с</span>
      </label>

      <h3>Секції</h3>
      <div className="field-row">
        <input
          placeholder="Назва секції"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          disabled={!snapshot?.loop}
          onClick={() => {
            void saveSection(name || `Такти ${startBar}–${endBar}`);
            setName('');
          }}
        >
          Зберегти
        </button>
      </div>
      <ul className="sections">
        {sections.map((section) => (
          <li key={section.id}>
            <button className="link" onClick={() => applySection(section)}>
              {section.name}
            </button>
            <span className="mono dim">
              {Math.round(section.tempoScale * 100)}%
            </span>
            <button
              className="link danger"
              onClick={() => void removeSection(section.id)}
            >
              ✕
            </button>
          </li>
        ))}
        {sections.length === 0 && <li className="dim">Поки порожньо</li>}
      </ul>
    </aside>
  );
}
