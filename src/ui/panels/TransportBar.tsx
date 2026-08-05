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
import { useT } from '../../i18n/useT.ts';
import type { HandsMode } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';

export function TransportBar() {
  const t = useT();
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

  const handOptions = [
    { value: 'both', label: t('hands.both') },
    { value: 'right', label: t('hands.right') },
    { value: 'left', label: t('hands.left') },
  ] as const satisfies readonly { value: HandsMode; label: string }[];

  const loopLabel = snapshot.loop
    ? t('transport.loopLabel', {
        from: engine.tempoMap?.barAt(snapshot.loop.startTick) ?? 1,
        to: (engine.tempoMap?.barAt(snapshot.loop.endTick) ?? 1) - 1,
        pass: snapshot.loopPass + 1,
      }) + (snapshot.loopEnabled ? '' : t('transport.loopDisabledSuffix'))
    : t('transport.noLoop');

  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  size="icon-lg"
                  aria-label={
                    snapshot.isPlaying
                      ? t('transport.pause')
                      : t('transport.play')
                  }
                  onClick={() => engine.togglePlay()}
                >
                  {snapshot.isPlaying ? <PauseIcon /> : <PlayIcon />}
                </Button>
              }
            />
            <TooltipContent>{t('transport.space')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon-lg"
                  aria-label={t('transport.toStart')}
                  onClick={() => engine.seekTick(0, { recordUndo: true })}
                >
                  <SkipBackIcon />
                </Button>
              }
            />
            <TooltipContent>{t('transport.toStartTooltip')}</TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="h-6" />

        <div className="flex min-w-56 items-center gap-2.5">
          <GaugeIcon className="size-4 shrink-0 text-muted-foreground" />
          <Slider
            aria-label={t('transport.speed')}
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
          options={handOptions}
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
          {t('transport.metronome')}
        </Chip>

        <Chip
          icon={<TargetIcon />}
          selected={openPanel === 'progress'}
          tooltip={
            snapshot.playMode === 'practice'
              ? t('transport.accuracyPracticeTooltip')
              : t('transport.accuracyPlayTooltip')
          }
          onClick={() => toggle('progress')}
        >
          {t('transport.accuracy', {
            percent: Math.round(snapshot.accuracy * 100),
          })}
        </Chip>

        {snapshot.pedalDown && (
          <Badge className="h-7 border-warning/40 bg-warning/15 px-2.5 text-warning">
            {t('transport.pedal')}
          </Badge>
        )}
        {snapshot.waiting && (
          <Badge className="h-7 animate-pulse border-warning/40 bg-warning/20 px-2.5 text-warning">
            {t('transport.waiting')}
          </Badge>
        )}

        <div className="flex-1" />

        <Chip
          icon={<SlidersHorizontalIcon />}
          selected={openPanel === 'tracks'}
          onClick={() => toggle('tracks')}
        >
          {t('transport.tracks')}
        </Chip>
        <Chip
          icon={<HandIcon />}
          selected={openPanel === 'hands'}
          onClick={() => toggle('hands')}
        >
          {t('transport.hands')}
        </Chip>
        <Chip
          icon={<Settings2Icon />}
          selected={openPanel === 'settings'}
          onClick={() => toggle('settings')}
        >
          {t('transport.settings')}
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
