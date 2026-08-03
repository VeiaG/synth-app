import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '../i18n/useT.ts';
import { theme } from '../render/theme.ts';
import { useStore } from '../state/ui-store.ts';

/**
 * Кольорова мова полотна одним поглядом. Колір = рука і тільки рука;
 * стан ноти показує прозорість та обведення.
 */
export function Legend() {
  const t = useT();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const snapshot = useStore((s) => s.snapshot);
  if (!settings.showLegend) return null;

  return (
    <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 rounded-xl border bg-background/80 py-2.5 pr-8 pl-3 text-xs text-muted-foreground backdrop-blur-sm">
      <Button
        variant="ghost"
        size="icon-xs"
        title={t('legend.hide')}
        aria-label={t('legend.hideAria')}
        className="pointer-events-auto absolute top-1 right-1 text-muted-foreground"
        onClick={() => setSettings({ showLegend: false })}
      >
        <XIcon />
      </Button>
      <Row color={theme.right} label={t('legend.rightHand')} />
      <Row color={theme.left} label={t('legend.leftHand')} />
      <Row color={theme.right} dim label={t('legend.backing')} />
      <Row outline={theme.unsure} dashed label={t('legend.unsure')} />
      <Row color={theme.right} ghost label={t('legend.hidden')} />
      <Row outline="#ffffff" label={t('legend.waiting')} />
      {settings.outOfRange === 'fold' && settings.deviceRange && (
        <Row color={theme.folded} label={t('legend.folded')} />
      )}
      {snapshot?.activeDeviceId ? (
        <Row outline={theme.missed} label={t('legend.missed')} />
      ) : (
        <span className="max-w-50 text-warning">{t('legend.noMidi')}</span>
      )}
    </div>
  );
}

function Row({
  color,
  outline,
  dashed,
  dim,
  ghost,
  label,
}: {
  color?: string;
  outline?: string;
  dashed?: boolean;
  dim?: boolean;
  ghost?: boolean;
  label: string;
}) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span
        className="h-2.5 w-4 shrink-0 rounded-sm"
        style={{
          background: color ?? 'transparent',
          opacity: ghost ? 0.14 : dim ? 0.5 : 1,
          border: outline
            ? `2px ${dashed ? 'dashed' : 'solid'} ${outline}`
            : ghost
              ? `1px dashed ${color}`
              : undefined,
        }}
      />
      {label}
    </span>
  );
}
