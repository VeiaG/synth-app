import { useState } from 'react';
import { PlusIcon, RepeatIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useT } from '../../i18n/useT.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { SliderField } from '../SliderField.tsx';
import { Panel, PanelHint, PanelSection } from './Panel.tsx';

/** Спосіб №4: іноді ти просто знаєш, що проблема в тактах 17–24. */
export function LoopPanel() {
  const t = useT();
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
    <Panel title={t('loop.title')} icon={<RepeatIcon className="size-4" />}>
      <PanelSection>
        <PanelHint>
          {t('loop.hintDrag')}
          <Kbd>Shift</Kbd>+<Kbd>L</Kbd>
          {t('loop.hintSetBar')}
          <Kbd>Shift</Kbd>+<Kbd>←</Kbd>/<Kbd>→</Kbd>
          {t('loop.hintExpand')}
        </PanelHint>

        <div className="flex items-end gap-2">
          <Field className="w-20">
            <FieldLabel className="text-xs text-muted-foreground">
              {t('loop.barFrom')}
            </FieldLabel>
            <Input
              inputMode="numeric"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field className="w-20">
            <FieldLabel className="text-xs text-muted-foreground">
              {t('loop.barTo')}
            </FieldLabel>
            <Input
              inputMode="numeric"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Button className="flex-1" onClick={apply}>
            {t('loop.apply')}
          </Button>
        </div>

        <ButtonGroup className="w-full">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => engine.toggleLoop()}
          >
            {snapshot?.loopEnabled ? t('loop.disable') : t('loop.enable')}
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => engine.setLoop(null)}
          >
            {t('loop.clear')}
          </Button>
        </ButtonGroup>
      </PanelSection>

      <Separator />

      <PanelSection title={t('loop.behavior')}>
        <Field orientation="horizontal">
          <Switch
            id="loop-speedup"
            checked={settings.loopAutoSpeedUp}
            onCheckedChange={(checked) =>
              setSettings({ loopAutoSpeedUp: checked })
            }
          />
          <FieldLabel htmlFor="loop-speedup" className="text-xs font-normal">
            {t('loop.autoSpeedUp')}
          </FieldLabel>
        </Field>

        <Field orientation="horizontal" className="justify-between">
          <FieldLabel className="text-xs font-normal text-muted-foreground">
            {t('loop.cleanPasses')}
          </FieldLabel>
          <Input
            className="w-16 text-center"
            type="number"
            min={1}
            max={10}
            disabled={!settings.loopAutoSpeedUp}
            value={settings.loopSpeedUpAfter}
            onChange={(e) =>
              setSettings({ loopSpeedUpAfter: Number(e.target.value) || 1 })
            }
          />
        </Field>

        <SliderField
          label={t('loop.pause')}
          min={0}
          max={2}
          step={0.25}
          value={settings.loopPauseSec}
          onChange={(v) => setSettings({ loopPauseSec: v })}
          format={(v) => t('unit.sec', { value: v.toFixed(2) })}
        />
      </PanelSection>

      <Separator />

      <PanelSection title={t('loop.sections')}>
        <div className="flex items-center gap-2">
          <Input
            placeholder={t('loop.sectionName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            size="icon"
            aria-label={t('loop.saveSection')}
            disabled={!snapshot?.loop}
            onClick={() => {
              void saveSection(
                name ||
                  t('loop.defaultSectionName', { from: startBar, to: endBar }),
              );
              setName('');
            }}
          >
            <PlusIcon />
          </Button>
        </div>

        {sections.length === 0 ? (
          <PanelHint>{t('loop.empty')}</PanelHint>
        ) : (
          <ul className="flex flex-col gap-1">
            {sections.map((section) => (
              <li
                key={section.id}
                className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted/60"
              >
                <button
                  className="flex-1 truncate text-left text-sm outline-none focus-visible:underline"
                  onClick={() => applySection(section)}
                >
                  {section.name}
                </button>
                {section.bestAccuracy !== undefined && (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <span className="mono rounded-md bg-success/15 px-1.5 text-success">
                          {Math.round(section.bestAccuracy * 100)}%
                        </span>
                      }
                    />
                    <TooltipContent>{t('loop.sectionBest')}</TooltipContent>
                  </Tooltip>
                )}
                <span className="mono text-muted-foreground">
                  {Math.round(section.tempoScale * 100)}%
                </span>
                <ConfirmDialog
                  title={t('loop.deleteSectionTitle')}
                  description={t('loop.deleteSectionDescription', {
                    name: section.name,
                  })}
                  confirmLabel={t('common.delete')}
                  onConfirm={() => void removeSection(section.id)}
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('loop.deleteSectionAria', {
                        name: section.name,
                      })}
                      className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <XIcon />
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
    </Panel>
  );
}
