import { useEffect, useRef } from 'react';
import { CanvasRenderer } from '../render/canvas-renderer.ts';
import { getEngine, useStore } from '../state/ui-store.ts';
import { Legend } from './Legend.tsx';
import { Timeline } from './Timeline.tsx';
import { HandsPanel } from './panels/HandsPanel.tsx';
import { LoopPanel } from './panels/LoopPanel.tsx';
import { SettingsPanel } from './panels/SettingsPanel.tsx';
import { TracksPanel } from './panels/TracksPanel.tsx';
import { TransportBar } from './panels/TransportBar.tsx';
import { useShortcuts } from './useShortcuts.ts';

export function PlayerScreen() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const song = useStore((s) => s.song);
  const songMeta = useStore((s) => s.songMeta);
  const settings = useStore((s) => s.settings);
  const snapshot = useStore((s) => s.snapshot);
  const openPanel = useStore((s) => s.openPanel);
  const goLibrary = useStore((s) => s.goLibrary);
  const setHandOverride = useStore((s) => s.setHandOverride);
  const toggleNoteHidden = useStore((s) => s.toggleNoteHidden);
  const engine = getEngine();
  useShortcuts(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Рушій беремо тут, а не з тіла компонента: він живе поза React-деревом.
    const owner = getEngine();
    const renderer = new CanvasRenderer(canvas, owner, useStore.getState().settings);
    rendererRef.current = renderer;
    renderer.songChanged();
    renderer.start();
    owner.onNotesChanged = () => renderer.songChanged();
    return () => {
      renderer.stop();
      owner.onNotesChanged = null;
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.setSettings(settings);
  }, [settings]);

  useEffect(() => {
    rendererRef.current?.songChanged();
  }, [song]);

  const noteUnder = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    return renderer.noteAt(e.clientX - rect.left, e.clientY - rect.top);
  };

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const note = noteUnder(e);
    if (note) setHandOverride([note.id], 'swap');
  };

  /** Середня кнопка — вимкнути / повернути ноту. */
  const onCanvasAuxClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 1) return;
    e.preventDefault();
    const note = noteUnder(e);
    if (note) toggleNoteHidden(note.id);
  };

  return (
    <div className="player">
      <header className="topbar">
        <button className="link" onClick={goLibrary}>
          ← Бібліотека
        </button>
        <strong>{songMeta?.title ?? 'Без назви'}</strong>
        <div className="segmented small">
          <button
            className={snapshot?.playMode === 'practice' ? 'active' : ''}
            onClick={() => engine.setPlayMode('practice')}
          >
            Практика
          </button>
          <button
            className={snapshot?.playMode === 'play' ? 'active' : ''}
            onClick={() => engine.setPlayMode('play')}
          >
            Гра
          </button>
        </div>
        <span className="spacer" />
        <span className={`dot ${snapshot?.activeDeviceId ? 'ok' : 'off'}`} />
        <span className="dim">
          {snapshot?.midiDevices.find((d) => d.id === snapshot.activeDeviceId)
            ?.name ?? 'MIDI не підключено'}
        </span>
        {!snapshot?.audioReady && (
          <span className="dim">
            Семпли: {Math.round((snapshot?.audioProgress ?? 0) * 100)}%
          </span>
        )}
      </header>

      <div className="stage">
        <canvas
          ref={canvasRef}
          className="stage-canvas"
          onClick={onCanvasClick}
          onAuxClick={onCanvasAuxClick}
          // Без цього Windows відкриє автоскрол замість того, щоб сховати ноту.
          onMouseDown={(e) => {
            if (e.button === 1) e.preventDefault();
          }}
        />
        <Legend />
        {openPanel === 'hands' && <HandsPanel />}
        {openPanel === 'settings' && <SettingsPanel />}
        {openPanel === 'loop' && <LoopPanel />}
        {openPanel === 'tracks' && <TracksPanel />}
      </div>

      <Timeline />
      <TransportBar />
    </div>
  );
}
