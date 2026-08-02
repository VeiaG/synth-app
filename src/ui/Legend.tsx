import { theme } from '../render/theme.ts';
import { useStore } from '../state/ui-store.ts';

/**
 * Кольорова мова полотна одним поглядом. Колір = рука і тільки рука;
 * стан ноти показує прозорість та обведення.
 */
export function Legend() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const snapshot = useStore((s) => s.snapshot);
  if (!settings.showLegend) return null;

  return (
    <div className="legend">
      <button
        className="legend-close"
        title="Сховати підказку (можна повернути в Налаштуваннях)"
        onClick={() => setSettings({ showLegend: false })}
      >
        ✕
      </button>
      <Row color={theme.right} label="Права рука" />
      <Row color={theme.left} label="Ліва рука" />
      <Row color={theme.right} dim label="Грає програма (пасивна рука)" />
      <Row outline={theme.unsure} dashed label="Рука під питанням — клікни, щоб змінити" />
      <Row color={theme.right} ghost label="Вимкнена (середня кнопка миші)" />
      <Row outline="#ffffff" label="Зараз чекаю на цю ноту" />
      {settings.outOfRange === 'fold' && settings.deviceRange && (
        <Row color={theme.folded} label="Перенесена в іншу октаву" />
      )}
      {snapshot?.activeDeviceId ? (
        <Row outline={theme.missed} label="Промах — нота проїхала" />
      ) : (
        <span className="legend-note">
          MIDI не підключено — промахи не рахуються
        </span>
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
    <span className="legend-row">
      <span
        className="legend-swatch"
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
