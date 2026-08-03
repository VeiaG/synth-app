import {
  GaugeIcon,
  HandIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  Settings2Icon,
  SkipBackIcon,
  SlidersHorizontalIcon,
  TargetIcon,
  TimerIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { HandsMode } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';

const HAND_OPTIONS = [
  { value: 'both', label: 'Обидві' },
  { value: 'right', label: 'Права' },
  { value: 'left', label: 'Ліва' },
] as const satisfies readonly { value: HandsMode; label: string }[];

export function TransportBar() {
  const snapshot = useStore((s) => s.snapshot);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const openPanel = useStore((s) => s.openPanel);
  const setOpenPanel = useStore((s) => s.setOpenPanel);
  const engine = getEngine();
  if (!snapshot) return null;

  const percent = Math.round(snapshot.tempoScale * 100);
  const toggle = (panel: NonNullable<typeof openPanel>) =>
    setOpenPanel(openPanel === panel ? null : panel);

  const loopLabel = snapshot.loop
    ? `Такти ${engine.tempoMap?.barAt(snapshot.loop.startTick)}–${
        (engine.tempoMap?.barAt(snapshot.loop.endTick) ?? 1) - 1
      } · прохід ${snapshot.loopPass + 1}${
        snapshot.loopEnabled ? '' : ' (вимкнено)'
      }`
    : 'Лупа немає';

  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-lg"
                  aria-label={snapshot.isPlaying ? 'Пауза' : 'Грати'}
                  onClick={() => engine.togglePlay()}
                >
                  {snapshot.isPlaying ? <PauseIcon /> : <PlayIcon />}
                </Button>
              }
            />
            <TooltipContent>Пробіл</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-lg"
                  aria-label="На початок"
                  onClick={() => engine.seekTick(0, { recordUndo: true })}
                >
                  <SkipBackIcon />
                </Button>
              }
            />
            <TooltipContent>На початок (Home)</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6" />

        <div className="flex min-w-56 items-center gap-2.5">
          <GaugeIcon className="size-4 shrink-0 text-muted-foreground" />
          <Slider
            aria-label="Швидкість"
            className="w-40"
            min={25}
            max={150}
            step={5}
            value={percent}
            onValueChange={(next) =>
              engine.setTempoScale(
                (typeof next === 'number' ? next : next[0]) / 100,
              )
            }
          />
          <span className="mono shrink-0 text-muted-foreground">
            {percent}% · {Math.round(snapshot.bpm)} BPM
          </span>
        </div>

        <Separator orientation="vertical" className="h-6" />

        <Segmented
          size="sm"
          value={snapshot.handsMode}
          onChange={(mode) => engine.setHandsMode(mode)}
          options={HAND_OPTIONS}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Chip
          icon={<RepeatIcon />}
          active={snapshot.loopEnabled}
          selected={openPanel === 'loop'}
          onClick={() => toggle('loop')}
        >
          {loopLabel}
        </Chip>

        <Chip
          icon={<TimerIcon />}
          active={settings.metronomeMode === 'always'}
          tooltip="M"
          onClick={() =>
            setSettings({
              metronomeMode:
                settings.metronomeMode === 'always' ? 'off' : 'always',
            })
          }
        >
          Метроном
        </Chip>

        <Badge variant="outline" className="h-7 gap-1.5 px-2.5">
          <TargetIcon className="text-muted-foreground" />
          Точність {Math.round(snapshot.accuracy * 100)}%
        </Badge>

        {snapshot.pedalDown && (
          <Badge className="h-7 border-warning/40 bg-warning/15 px-2.5 text-warning">
            Педаль
          </Badge>
        )}
        {snapshot.waiting && (
          <Badge className="h-7 animate-pulse border-warning/40 bg-warning/20 px-2.5 text-warning">
            Чекаю ноту
          </Badge>
        )}

        <div className="flex-1" />

        <Chip
          icon={<SlidersHorizontalIcon />}
          selected={openPanel === 'tracks'}
          onClick={() => toggle('tracks')}
        >
          Доріжки
        </Chip>
        <Chip
          icon={<HandIcon />}
          selected={openPanel === 'hands'}
          onClick={() => toggle('hands')}
        >
          Руки
        </Chip>
        <Chip
          icon={<Settings2Icon />}
          selected={openPanel === 'settings'}
          onClick={() => toggle('settings')}
        >
          Налаштування
        </Chip>
      </div>
    </div>
  );
}

/**
 * Кнопка-«чип» другого ряду. `active` — увімкнена функція (жовтий акцент),
 * `selected` — відкрита відповідна панель.
 */
function Chip({
  icon,
  children,
  active,
  selected,
  tooltip,
  onClick,
}: {
  icon: ReactNode;
  children: ReactNode;
  active?: boolean;
  selected?: boolean;
  tooltip?: string;
  onClick: () => void;
}) {
  const button = (
    <Button
      variant={selected ? 'secondary' : 'ghost'}
      size="sm"
      onClick={onClick}
      className={
        active
          ? 'border-warning/40 bg-warning/10 text-warning hover:bg-warning/20 hover:text-warning'
          : undefined
      }
    >
      {icon}
      {children}
    </Button>
  );

  if (!tooltip) return button;
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
