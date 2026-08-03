import { ArrowRightIcon, HandIcon, RotateCcwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { Panel, PanelHint, PanelSection } from './Panel.tsx';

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
    <Panel title="Руки" icon={<HandIcon className="size-4" />}>
      <PanelSection>
        <PanelHint>
          Клік по ноті на полотні перекидає її в іншу руку, середня кнопка —
          вимикає ноту зовсім. Пунктир — алгоритм не впевнений, варто
          перевірити.
        </PanelHint>

        {stats && (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Ліва" value={stats.left} tone="left" />
            <Stat label="Права" value={stats.right} tone="right" />
            <Stat label="Під питанням" value={stats.unsure} tone="warning" />
          </div>
        )}

        {stats && stats.unsure > 0 && (
          <Button variant="outline" size="sm" onClick={jumpToNextUnsure}>
            <ArrowRightIcon />
            До наступного сумнівного місця
          </Button>
        )}

        {hiddenCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
            <span className="flex-1 text-xs text-muted-foreground">
              Вимкнено нот: {hiddenCount}
            </span>
            <Button variant="ghost" size="xs" onClick={showAllNotes}>
              Повернути всі
            </Button>
          </div>
        )}
      </PanelSection>

      <Separator />

      <PanelSection title={engine.loop ? 'У межах лупа' : 'У поточному такті'}>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHandOverride(idsInRange(), 'left')}
          >
            Усе в ліву
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHandOverride(idsInRange(), 'right')}
          >
            Усе в праву
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHandOverride(idsInRange(), 'swap')}
          >
            Помінятись руками
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHandOverride(idsInRange(), 'auto')}
          >
            Скинути до авто
          </Button>
        </div>
      </PanelSection>

      <Separator />

      <PanelSection>
        <PanelHint>
          Якщо доріжка у файлі і є рука — задай це в{' '}
          <Button
            variant="link"
            size="xs"
            className="h-auto px-0"
            onClick={() => setOpenPanel('tracks')}
          >
            «Доріжки»
          </Button>
          : там вибір точніший за будь-який алгоритм.
        </PanelHint>
        <ConfirmDialog
          title="Скинути всі оверрайди?"
          description="Усі ручні виправлення рук у цьому треку зникнуть, і руки перерахуються алгоритмом. Скасувати це не вийде."
          confirmLabel="Скинути"
          onConfirm={() => void resetHands()}
          trigger={
            <Button variant="destructive" size="sm">
              <RotateCcwIcon />
              Скинути всі оверрайди треку
            </Button>
          }
        />
      </PanelSection>
    </Panel>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'left' | 'right' | 'warning';
}) {
  const color =
    tone === 'left'
      ? 'text-hand-left'
      : tone === 'right'
        ? 'text-hand-right'
        : 'text-warning';
  return (
    <div className="rounded-lg border bg-muted/30 px-2.5 py-2">
      <div className={`mono text-base leading-tight font-semibold ${color}`}>
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
