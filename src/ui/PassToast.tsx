import { useEffect } from 'react';
import { RepeatIcon, TrendingDownIcon, TrendingUpIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useT } from '../i18n/useT.ts';
import { isRecord, passAccuracy, previousForRegion } from '../model/progress.ts';
import { getEngine, useStore } from '../state/ui-store.ts';

const VISIBLE_MS = 9000;

/**
 * Підсумок щойно закритого проходу.
 *
 * Сенс не в самому відсотку, а в двох речах поруч із ним: чи стало краще, ніж
 * минулого разу, і який такт зіпсував спробу — з кнопкою одразу його залупити.
 */
export function PassToast() {
  const t = useT();
  const pass = useStore((s) => s.lastPass);
  const passes = useStore((s) => s.passes);
  const dismiss = useStore((s) => s.dismissLastPass);
  const engine = getEngine();

  useEffect(() => {
    if (!pass) return;
    const timer = window.setTimeout(dismiss, VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [pass, dismiss]);

  if (!pass) return null;

  const tempoMap = engine.tempoMap;
  const accuracy = passAccuracy(pass);
  const percent = Math.round(accuracy * 100);
  const previous = previousForRegion(passes, pass);
  const delta = previous ? percent - Math.round(passAccuracy(previous) * 100) : 0;
  const record = isRecord(passes, pass);

  const worst = Object.entries(pass.errorsByBar)
    .map(([bar, errors]) => ({ bar: Number(bar), errors }))
    .sort((a, b) => b.errors - a.errors || a.bar - b.bar)[0];

  const fromBar = tempoMap?.barAt(pass.startTick) ?? 1;
  const toBar = Math.max(fromBar, (tempoMap?.barAt(pass.endTick) ?? 1) - 1);

  const loopWorstBar = () => {
    if (!tempoMap || !worst) return;
    engine.setLoop({
      startTick: tempoMap.barStartTick(worst.bar),
      endTick: tempoMap.barStartTick(worst.bar + 1),
    });
    dismiss();
  };

  return (
    // Зверху по центру: ліворуч легенда, праворуч лічильник тактів, а внизу
    // клавіатура — її підсумок перекривати не має права.
    <div className="absolute top-3 left-1/2 z-10 w-72 -translate-x-1/2 rounded-xl border bg-background/90 p-3 text-xs shadow-lg backdrop-blur-sm duration-200 animate-in fade-in-0 slide-in-from-top-2">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="truncate">
          {pass.looped
            ? t('pass.titleLoop', { from: fromBar, to: toBar })
            : t('pass.title', { from: fromBar, to: toBar })}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          className="-my-1 -mr-1 ml-auto text-muted-foreground"
          aria-label={t('pass.dismiss')}
          onClick={dismiss}
        >
          <XIcon />
        </Button>
      </div>

      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={cn('mono text-2xl leading-none font-semibold', toneClass(accuracy))}>
          {percent}%
        </span>
        {previous && delta !== 0 && (
          <span
            className={cn(
              'mono flex items-center gap-0.5',
              delta > 0 ? 'text-success' : 'text-destructive',
            )}
          >
            {delta > 0 ? (
              <TrendingUpIcon className="size-3.5" />
            ) : (
              <TrendingDownIcon className="size-3.5" />
            )}
            {delta > 0 ? `+${delta}` : delta}
          </span>
        )}
        {record && (
          <span className="rounded-md bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-success">
            {t('pass.record')}
          </span>
        )}
      </div>

      <p className="mt-1 text-muted-foreground">
        {pass.playMode === 'practice'
          ? t('pass.summaryPractice', {
              clean: pass.clean,
              total: pass.clean + pass.stumbled,
              wrong: pass.wrong,
            })
          : t('pass.summaryPlay', {
              hit: pass.hit,
              total: pass.hit + pass.missed,
              wrong: pass.wrong,
            })}
      </p>

      {worst && tempoMap && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2.5 w-full justify-start"
          onClick={loopWorstBar}
        >
          <RepeatIcon />
          {t('pass.loopWorst', { bar: worst.bar, count: worst.errors })}
        </Button>
      )}
    </div>
  );
}

function toneClass(accuracy: number): string {
  if (accuracy >= 0.95) return 'text-success';
  if (accuracy >= 0.8) return 'text-warning';
  return 'text-destructive';
}
