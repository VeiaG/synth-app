import type { ReactNode } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
}

/**
 * Перемикач «одне з кількох» на базі ToggleGroup. Базовий ToggleGroup дозволяє
 * зняти вибір повторним кліком — тут це заборонено: у групи завжди є активний
 * варіант.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size,
  className,
  fill,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  size?: 'sm' | 'default' | 'lg';
  className?: string;
  /** Розтягнути сегменти на всю ширину — для вузьких панелей. */
  fill?: boolean;
}) {
  return (
    <ToggleGroup
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0] as T | undefined;
        if (picked) onChange(picked);
      }}
      variant="outline"
      size={size}
      spacing={0}
      className={cn(fill && 'w-full', className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          title={option.title}
          className={cn(
            'aria-pressed:bg-primary aria-pressed:text-primary-foreground',
            fill && 'flex-1',
          )}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
