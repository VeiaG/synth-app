import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import type { TranslationKey } from '../i18n/index.ts';
import { useT } from '../i18n/useT.ts';
import { useStore } from '../state/ui-store.ts';

/** Джерело правди — `useShortcuts.ts`; при зміні клавіш правити обидва місця. */
const GROUPS: {
  title: TranslationKey;
  items: { keys: string[]; label: TranslationKey }[];
}[] = [
  {
    title: 'shortcuts.groupPlayback',
    items: [
      { keys: ['Space'], label: 'shortcuts.playPause' },
      { keys: ['Home'], label: 'shortcuts.toStart' },
      { keys: ['←'], label: 'shortcuts.barBack' },
      { keys: ['→'], label: 'shortcuts.barForward' },
      { keys: ['Backspace'], label: 'shortcuts.undoSeek' },
    ],
  },
  {
    title: 'shortcuts.groupTempo',
    items: [
      { keys: ['['], label: 'shortcuts.slower' },
      { keys: [']'], label: 'shortcuts.faster' },
      { keys: ['1'], label: 'shortcuts.bothHands' },
      { keys: ['2'], label: 'shortcuts.rightHand' },
      { keys: ['3'], label: 'shortcuts.leftHand' },
    ],
  },
  {
    title: 'shortcuts.groupLoop',
    items: [
      { keys: ['A'], label: 'shortcuts.markA' },
      { keys: ['B'], label: 'shortcuts.markB' },
      { keys: ['L'], label: 'shortcuts.toggleLoop' },
      { keys: ['Shift', 'L'], label: 'shortcuts.loopBar' },
      { keys: ['Shift', '←'], label: 'shortcuts.shrinkLoop' },
      { keys: ['Shift', '→'], label: 'shortcuts.expandLoop' },
    ],
  },
  {
    title: 'shortcuts.groupOther',
    items: [
      { keys: ['M'], label: 'shortcuts.metronome' },
      { keys: ['N'], label: 'shortcuts.staff' },
      { keys: ['Esc'], label: 'shortcuts.closePanel' },
      { keys: ['?'], label: 'shortcuts.thisHelp' },
    ],
  },
];

export function ShortcutsDialog() {
  const t = useT();
  const open = useStore((s) => s.showShortcuts);
  const setShowShortcuts = useStore((s) => s.setShowShortcuts);

  return (
    <Dialog open={open} onOpenChange={setShowShortcuts}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('shortcuts.title')}</DialogTitle>
          <DialogDescription>{t('shortcuts.description')}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t(group.title)}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-xs">{t(item.label)}</span>
                    <KbdGroup className="shrink-0">
                      {item.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </KbdGroup>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
