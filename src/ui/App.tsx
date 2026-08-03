import { useEffect, useState } from 'react';
import { LoaderCircleIcon, TriangleAlertIcon } from 'lucide-react';
import { useStore } from '../state/ui-store.ts';
import { LibraryScreen } from './LibraryScreen.tsx';
import { PlayerScreen } from './PlayerScreen.tsx';

export function App() {
  const screen = useStore((s) => s.screen);
  const snapshot = useStore((s) => s.snapshot);
  const boot = useStore((s) => s.boot);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    void boot().then(() => setBooted(true));
  }, [boot]);

  if (!booted) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
        <LoaderCircleIcon className="size-5 animate-spin" />
        <span className="text-sm">Завантаження…</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {snapshot?.midiSupport === 'unsupported' && (
        <Banner>
          Web MIDI підтримують лише Chrome і Edge. Тут можна дивитись і слухати
          трек, але підключити клавіатуру не вийде.
        </Banner>
      )}
      {snapshot?.midiSupport === 'denied' && (
        <Banner>
          Браузер не дав доступ до MIDI. Дозволь його в налаштуваннях сайту.
        </Banner>
      )}
      <div className="min-h-0 flex-1">
        {screen === 'library' ? <LibraryScreen /> : <PlayerScreen />}
      </div>
    </div>
  );
}

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-warning/25 bg-warning/10 px-4 py-2 text-xs text-warning">
      <TriangleAlertIcon className="size-4 shrink-0" />
      <span className="leading-relaxed">{children}</span>
    </div>
  );
}
