import { useEffect } from 'react';
import { getEngine, useStore } from '../state/ui-store.ts';

/**
 * Руки на клавіатурі піаніно, не на мишці — тому гарячі клавіші важливіші
 * за кнопки. Не перехоплюємо ввід у полях.
 */
export function useShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      // Поки відкрита модалка, шорткати мовчать: Space має натиснути кнопку
      // в діалозі, а не запустити відтворення за спиною.
      if (
        target?.closest(
          '[data-slot="dialog-content"], [data-slot="alert-dialog-content"]',
        )
      ) {
        return;
      }
      const engine = getEngine();
      const store = useStore.getState();
      const step = 0.05;

      if (e.key === '?') {
        e.preventDefault();
        store.setShowShortcuts(!store.showShortcuts);
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          engine.togglePlay();
          return;
        case 'BracketLeft':
          engine.setTempoScale(engine.transport.tempoScale - step);
          return;
        case 'BracketRight':
          engine.setTempoScale(engine.transport.tempoScale + step);
          return;
        case 'KeyA':
          engine.setLoopMarker('A');
          return;
        case 'KeyB':
          engine.setLoopMarker('B');
          return;
        case 'KeyL':
          if (e.shiftKey) engine.loopCurrentBar();
          else engine.toggleLoop();
          return;
        case 'KeyM':
          store.setSettings({
            metronomeMode:
              store.settings.metronomeMode === 'always' ? 'off' : 'always',
          });
          return;
        case 'KeyN':
          // Ctrl+N / Cmd+N — команда браузера, не наша. А автоповтор смикав
          // би смугу десятки разів за секунду, щоразу заново розкладаючи
          // нотацію: тут це відчутно дорожче, ніж клацнути метрономом.
          if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
          store.setSettings({ showStaff: !store.settings.showStaff });
          return;
        case 'Digit1':
          engine.setHandsMode('both');
          return;
        case 'Digit2':
          engine.setHandsMode('right');
          return;
        case 'Digit3':
          engine.setHandsMode('left');
          return;
        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) engine.extendLoop(-1);
          else engine.seekBars(-1);
          return;
        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) engine.extendLoop(1);
          else engine.seekBars(1);
          return;
        case 'Backspace':
          e.preventDefault();
          engine.undoSeek();
          return;
        case 'Home':
          engine.seekTick(0, { recordUndo: true });
          return;
        case 'Escape':
          store.setOpenPanel(null);
          return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
