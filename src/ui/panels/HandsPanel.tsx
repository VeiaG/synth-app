import { getEngine, useStore } from '../../state/ui-store.ts';

/** Рівень 2 — ручне виправлення розділення рук. */
export function HandsPanel() {
  const song = useStore((s) => s.song);
  const setHandOverride = useStore((s) => s.setHandOverride);
  const resetHands = useStore((s) => s.resetHands);
  const setOpenPanel = useStore((s) => s.setOpenPanel);
  const showAllNotes = useStore((s) => s.showAllNotes);
  const overrides = useStore((s) => s.overrides);
  const hiddenCount = Object.keys(overrides?.hiddenNotes ?? {}).length;
  const engine = getEngine();

  // Панель не підписана на snapshot: перемальовувати її 30 разів на секунду
  // немає сенсу, а позицію читаємо з рушія в момент кліку.
  // Рахуємо тільки те, що граєш: у фонових доріжок руки немає.
  const stats = song
    ? engine.practiceNotes.reduce(
        (acc, note) => {
          if (note.hand === 'left') acc.left++;
          else acc.right++;
          if (note.handConfidence < 0.5) acc.unsure++;
          return acc;
        },
        { left: 0, right: 0, unsure: 0 },
      )
    : null;

  /** Обхід сумнівних місць по колу: дійшли до кінця — починаємо спочатку. */
  const jumpToNextUnsure = () => {
    if (!song) return;
    const from = engine.currentTick();
    const unsure = engine.practiceNotes.filter((n) => n.handConfidence < 0.5);
    const next =
      unsure.find((n) => n.tick > from + 1) ?? unsure[0] ?? null;
    if (next) engine.seekTick(next.tick, { recordUndo: true });
  };

  const barRange = () => {
    const tempoMap = engine.tempoMap;
    if (!tempoMap || !song) return null;
    const loop = engine.loop;
    if (loop) return loop;
    const bar = tempoMap.barAt(engine.currentTick());
    return {
      startTick: tempoMap.barStartTick(bar),
      endTick: tempoMap.barStartTick(bar + 1),
    };
  };

  const idsInRange = () => {
    const range = barRange();
    if (!song || !range) return [];
    return song.notes
      .filter((n) => n.tick >= range.startTick && n.tick < range.endTick)
      .map((n) => n.id);
  };

  return (
    <aside className="panel">
      <h2>Руки</h2>
      <p className="hint">
        Клік по ноті на полотні перекидає її в іншу руку, середня кнопка —
        вимикає ноту зовсім. Пунктир — алгоритм не впевнений, варто перевірити.
      </p>
      {hiddenCount > 0 && (
        <div className="field-row">
          <span className="dim">Вимкнено нот: {hiddenCount}</span>
          <button onClick={showAllNotes}>Повернути всі</button>
        </div>
      )}
      {stats && (
        <p className="dim">
          Ліва: {stats.left} · Права: {stats.right} · Під питанням:{' '}
          {stats.unsure}
        </p>
      )}
      {stats && stats.unsure > 0 && (
        <button onClick={jumpToNextUnsure}>
          → До наступного сумнівного місця
        </button>
      )}

      <h3>{engine.loop ? 'У межах лупа' : 'У поточному такті'}</h3>
      <div className="field-row wrap">
        <button onClick={() => setHandOverride(idsInRange(), 'left')}>
          Усе в ліву
        </button>
        <button onClick={() => setHandOverride(idsInRange(), 'right')}>
          Усе в праву
        </button>
        <button onClick={() => setHandOverride(idsInRange(), 'swap')}>
          Помінятись руками
        </button>
        <button onClick={() => setHandOverride(idsInRange(), 'auto')}>
          Скинути до авто
        </button>
      </div>

      <p className="hint">
        Якщо доріжка у файлі і є рука — задай це в{' '}
        <button className="link" onClick={() => setOpenPanel('tracks')}>
          «Доріжки»
        </button>
        : там вибір точніший за будь-який алгоритм.
      </p>

      <button className="danger" onClick={() => void resetHands()}>
        Скинути всі оверрайди треку
      </button>
    </aside>
  );
}
