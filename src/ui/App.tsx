import { useEffect, useState } from 'react';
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

  if (!booted) return <div className="splash">Завантаження…</div>;

  return (
    <>
      {snapshot?.midiSupport === 'unsupported' && (
        <div className="banner">
          Web MIDI підтримують лише Chrome і Edge. Тут можна дивитись і слухати
          трек, але підключити клавіатуру не вийде.
        </div>
      )}
      {snapshot?.midiSupport === 'denied' && (
        <div className="banner">
          Браузер не дав доступ до MIDI. Дозволь його в налаштуваннях сайту.
        </div>
      )}
      {screen === 'library' ? <LibraryScreen /> : <PlayerScreen />}
    </>
  );
}
