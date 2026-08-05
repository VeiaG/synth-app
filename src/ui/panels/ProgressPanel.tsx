import { RepeatIcon, TargetIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useT } from '../../i18n/useT.ts';
import {
  TREND_WINDOW,
  aggregateHeat,
  bestAccuracy,
  passAccuracy,
  worstBars,
} from '../../model/progress.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { Panel, PanelHint, PanelSection } from './Panel.tsx';

/**
 * Відповідь на питання «чи стало краще?» — те, заради чого проходи взагалі
 * записуються. І, головне, «що робити далі»: список найгірших тактів, кожен
 * з яких лупиться одним кліком.
 */
export function ProgressPanel() {
  const t = useT();
  const passes = useStore((s) => s.passes);
  const snapshot = useStore((s) => s.snapshot);
  const clearHistory = useStore((s) => s.clearPassHistory);
  const engine = getEngine();
  const tempoMap = engine.tempoMap;

  const heat = aggregateHeat(passes);
  const problems = worstBars(heat);
  const best = bestAccuracy(passes);
  const trend = passes.slice(0, TREND_WINDOW).reverse();
  const stats = snapshot?.stats;
  const practice = snapshot?.playMode === 'practice';

  const loopBar = (bar: number) => {
    if (!tempoMap) return;
    engine.setLoop({
      startTick: tempoMap.barStartTick(bar),
      endTick: tempoMap.barStartTick(bar + 1),
    });
  };

  return (
    <Panel
      title={t('progress.title')}
      icon={<TargetIcon className="size-4" />}
    >
      <PanelSection title={t('progress.current')}>
        {stats && (
          <div className="grid grid-cols-3 gap-2">
            {practice ? (
              <>
                <Stat label={t('progress.statClean')} value={stats.clean} tone="success" />
                <Stat
                  label={t('progress.statStumbled')}
                  value={stats.stumbled}
                  tone="warning"
                />
                <Stat label={t('progress.statWrong')} value={stats.wrong} tone="danger" />
              </>
            ) : (
              <>
                <Stat label={t('progress.statHit')} value={stats.hit} tone="success" />
                <Stat label={t('progress.statMissed')} value={stats.missed} tone="danger" />
                <Stat label={t('progress.statWrong')} value={stats.wrong} tone="warning" />
              </>
            )}
          </div>
        )}
        <PanelHint>
          {practice ? t('progress.hintPractice') : t('progress.hintPlay')}
        </PanelHint>
        {!snapshot?.activeDeviceId && (
          <PanelHint>{t('progress.noMidi')}</PanelHint>
        )}
      </PanelSection>

      <Separator />

      <PanelSection title={t('progress.history')}>
        {passes.length === 0 ? (
          <PanelHint>{t('progress.empty')}</PanelHint>
        ) : (
          <>
            <div className="flex items-baseline gap-3">
              <span className="mono text-2xl leading-none font-semibold text-foreground">
                {Math.round((best ?? 0) * 100)}%
              </span>
              <span className="text-xs text-muted-foreground">
                {t('progress.bestOf', { count: passes.length })}
              </span>
            </div>

            {/* Тренд: найстаріший прохід ліворуч, найновіший праворуч. */}
            <div className="flex h-16 items-end gap-1 rounded-lg border bg-muted/30 px-2 py-2">
              {trend.map((pass) => {
                const accuracy = passAccuracy(pass);
                return (
                  <Tooltip key={pass.id}>
                    <TooltipTrigger
                      render={
                        <div
                          className={cn(
                            'min-h-0.5 flex-1 rounded-sm',
                            toneBg(accuracy),
                          )}
                          style={{ height: `${barHeight(accuracy)}%` }}
                        />
                      }
                    />
                    <TooltipContent>
                      {t('progress.passTooltip', {
                        percent: Math.round(accuracy * 100),
                        from: tempoMap?.barAt(pass.startTick) ?? 1,
                        to: Math.max(
                          1,
                          (tempoMap?.barAt(pass.endTick) ?? 1) - 1,
                        ),
                        speed: Math.round(pass.tempoScale * 100),
                      })}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </>
        )}
      </PanelSection>

      {problems.length > 0 && (
        <>
          <Separator />
          <PanelSection title={t('progress.problems')}>
            <PanelHint>{t('progress.problemsHint')}</PanelHint>
            <ul className="flex flex-col gap-1">
              {problems.map(({ bar, errors }) => (
                <li key={bar}>
                  <button
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-muted/60 focus-visible:bg-muted/60"
                    onClick={() => loopBar(bar)}
                  >
                    <span className="mono w-14 shrink-0 text-sm">
                      {t('progress.bar', { bar })}
                    </span>
                    <span
                      className="h-1.5 rounded-full bg-destructive"
                      style={{
                        width: `${Math.round((errors / problems[0].errors) * 55)}%`,
                      }}
                    />
                    <span className="mono ml-auto shrink-0 text-muted-foreground">
                      {errors}
                    </span>
                    <RepeatIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </PanelSection>
        </>
      )}

      {passes.length > 0 && (
        <>
          <Separator />
          <PanelSection>
            <ConfirmDialog
              title={t('progress.clearTitle')}
              description={t('progress.clearDescription')}
              confirmLabel={t('common.delete')}
              onConfirm={() => void clearHistory()}
              trigger={
                <Button variant="destructive" size="sm">
                  <Trash2Icon />
                  {t('progress.clear')}
                </Button>
              }
            />
          </PanelSection>
        </>
      )}
    </Panel>
  );
}

/**
 * Різниця між 85 % і 93 % — це і є прогрес, а на шкалі від нуля вона
 * невидима. Тому розтягуємо верхню половину: нижче 50 % усе однаково погано.
 */
function barHeight(accuracy: number): number {
  const scaled = Math.max(0, (accuracy - 0.5) / 0.5);
  return 10 + 90 * Math.min(1, scaled);
}

function toneBg(accuracy: number): string {
  if (accuracy >= 0.95) return 'bg-success';
  if (accuracy >= 0.8) return 'bg-warning';
  return 'bg-destructive';
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'success' | 'warning' | 'danger';
}) {
  const color =
    tone === 'success'
      ? 'text-success'
      : tone === 'warning'
        ? 'text-warning'
        : 'text-destructive';
  return (
    <div className="rounded-lg border bg-muted/30 px-2.5 py-2">
      <div className={`mono text-base leading-tight font-semibold ${color}`}>
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
