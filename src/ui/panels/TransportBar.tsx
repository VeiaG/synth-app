import type { HandsMode } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';

const HAND_LABELS: Record<HandsMode, string> = {
  both: 'Обидві',
  right: 'Права',
  left: 'Ліва',
};

export function TransportBar() {
  const snapshot = useStore((s) => s.snapshot);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const openPanel = useStore((s) => s.openPanel);
  const setOpenPanel = useStore((s) => s.setOpenPanel);
  const engine = getEngine();
  if (!snapshot) return null;

  const percent = Math.round(snapshot.tempoScale * 100);

  return (
    <div className="transport">
      <div className="transport-row">
        <button
          className="icon-btn"
          onClick={() => engine.togglePlay()}
          title="Пробіл"
        >
          {snapshot.isPlaying ? '⏸' : '▶'}
        </button>
        <button
          className="icon-btn"
          onClick={() => engine.seekTick(0, { recordUndo: true })}
          title="На початок (Home)"
        >
          ⏮
        </button>

        <label className="speed">
          Швидкість
          <input
            type="range"
            min={25}
            max={150}
            step={5}
            value={percent}
            onChange={(e) => engine.setTempoScale(Number(e.target.value) / 100)}
          />
          <span className="mono">
            {percent}% · {Math.round(snapshot.bpm)} BPM
          </span>
        </label>

        <div className="segmented">
          {(['both', 'right', 'left'] as HandsMode[]).map((mode) => (
            <button
              key={mode}
              className={snapshot.handsMode === mode ? 'active' : ''}
              onClick={() => engine.setHandsMode(mode)}
            >
              {HAND_LABELS[mode]}
            </button>
          ))}
        </div>
      </div>

      <div className="transport-row secondary">
        <button
          className={`chip ${snapshot.loopEnabled ? 'on' : ''}`}
          onClick={() => setOpenPanel(openPanel === 'loop' ? null : 'loop')}
        >
          🔁{' '}
          {snapshot.loop
            ? `Луп: такти ${engine.tempoMap?.barAt(snapshot.loop.startTick)}–${
                (engine.tempoMap?.barAt(snapshot.loop.endTick) ?? 1) - 1
              }, прохід ${snapshot.loopPass + 1}${snapshot.loopEnabled ? '' : ' (вимкнено)'}`
            : 'Лупа немає'}
        </button>

        <button
          className={`chip ${settings.metronomeMode === 'always' ? 'on' : ''}`}
          onClick={() =>
            setSettings({
              metronomeMode:
                settings.metronomeMode === 'always' ? 'off' : 'always',
            })
          }
          title="M"
        >
          🥁 метроном
        </button>

        <span className="chip static">
          Точність {Math.round(snapshot.accuracy * 100)}%
        </span>
        {snapshot.pedalDown && <span className="chip on">Педаль</span>}
        {snapshot.waiting && <span className="chip waiting">Чекаю ноту</span>}

        <button
          className={`chip ${openPanel === 'tracks' ? 'on' : ''}`}
          onClick={() => setOpenPanel(openPanel === 'tracks' ? null : 'tracks')}
        >
          🎚 Доріжки
        </button>
        <button
          className={`chip ${openPanel === 'hands' ? 'on' : ''}`}
          onClick={() => setOpenPanel(openPanel === 'hands' ? null : 'hands')}
        >
          ✋ Руки
        </button>
        <button
          className={`chip ${openPanel === 'settings' ? 'on' : ''}`}
          onClick={() =>
            setOpenPanel(openPanel === 'settings' ? null : 'settings')
          }
        >
          ⚙ Налаштування
        </button>
      </div>
    </div>
  );
}
