import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { useStore } from '../state/ui-store.ts';

/** Джерело правди — `useShortcuts.ts`; при зміні клавіш правити обидва місця. */
const GROUPS: { title: string; items: { keys: string[]; label: string }[] }[] = [
  {
    title: 'Відтворення',
    items: [
      { keys: ['Space'], label: 'Грати / пауза' },
      { keys: ['Home'], label: 'На початок' },
      { keys: ['←'], label: 'На такт назад' },
      { keys: ['→'], label: 'На такт уперед' },
      { keys: ['Backspace'], label: 'Скасувати перехід' },
    ],
  },
  {
    title: 'Темп і руки',
    items: [
      { keys: ['['], label: 'Повільніше на 5%' },
      { keys: [']'], label: 'Швидше на 5%' },
      { keys: ['1'], label: 'Обидві руки' },
      { keys: ['2'], label: 'Права рука' },
      { keys: ['3'], label: 'Ліва рука' },
    ],
  },
  {
    title: 'Луп',
    items: [
      { keys: ['A'], label: 'Позначка A' },
      { keys: ['B'], label: 'Позначка B' },
      { keys: ['L'], label: 'Увімкнути / вимкнути луп' },
      { keys: ['Shift', 'L'], label: 'Залупити поточний такт' },
      { keys: ['Shift', '←'], label: 'Звузити луп' },
      { keys: ['Shift', '→'], label: 'Розширити луп' },
    ],
  },
  {
    title: 'Інше',
    items: [
      { keys: ['M'], label: 'Метроном' },
      { keys: ['Esc'], label: 'Закрити панель' },
      { keys: ['?'], label: 'Ця довідка' },
    ],
  },
];

export function ShortcutsDialog() {
  const open = useStore((s) => s.showShortcuts);
  const setShowShortcuts = useStore((s) => s.setShowShortcuts);

  return (
    <Dialog open={open} onOpenChange={setShowShortcuts}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Гарячі клавіші</DialogTitle>
          <DialogDescription>
            Руки на клавіатурі піаніно, не на мишці — тому більшість дій має
            клавішу. У полях вводу вони не спрацьовують.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {group.title}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-xs">{item.label}</span>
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
