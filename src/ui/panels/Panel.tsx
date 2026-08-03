import type { ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useT } from '../../i18n/useT.ts';
import { useStore } from '../../state/ui-store.ts';

/** Спільна оболонка бічних панелей плеєра: шапка з назвою і закриттям + скрол. */
export function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const setOpenPanel = useStore((s) => s.setOpenPanel);

  return (
    <aside
      aria-label={title}
      className="absolute inset-y-0 right-0 z-20 flex w-88 max-w-full flex-col border-l bg-card/95 backdrop-blur-md duration-200 animate-in fade-in-0 slide-in-from-right-6"
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 text-muted-foreground">
        {icon}
        <h2 className="font-heading text-sm font-semibold text-foreground">
          {title}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mr-2 ml-auto"
          aria-label={t('panel.close')}
          onClick={() => setOpenPanel(null)}
        >
          <XIcon />
        </Button>
      </header>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-6 p-4">{children}</div>
      </ScrollArea>
    </aside>
  );
}

/** Група налаштувань з підписом-рубрикою. */
export function PanelSection({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      {title && (
        <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </h3>
      )}
      {children}
    </section>
  );
}

/** Пояснювальний текст під контролом. */
export function PanelHint({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>
  );
}

/** Попередження — те, що раніше було класом `.warn`. */
export function PanelWarning({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
      {children}
    </p>
  );
}
