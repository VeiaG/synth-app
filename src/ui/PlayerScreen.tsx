import { useEffect, useRef } from 'react';
import { ChevronLeftIcon, KeyboardIcon, Music4Icon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useT } from '../i18n/useT.ts';
import { CanvasRenderer } from '../render/canvas-renderer.ts';
import { getEngine, useStore } from '../state/ui-store.ts';
import { Legend } from './Legend.tsx';
import { PassToast } from './PassToast.tsx';
import { Segmented } from './Segmented.tsx';
import { ShortcutsDialog } from './ShortcutsDialog.tsx';
import { StaffStrip } from './StaffStrip.tsx';
import { Timeline } from './Timeline.tsx';
import { HandsPanel } from './panels/HandsPanel.tsx';
import { LoopPanel } from './panels/LoopPanel.tsx';
import { ProgressPanel } from './panels/ProgressPanel.tsx';
import { SettingsPanel } from './panels/SettingsPanel.tsx';
import { TracksPanel } from './panels/TracksPanel.tsx';
import { TransportBar } from './panels/TransportBar.tsx';
import { useShortcuts } from './useShortcuts.ts';

export function PlayerScreen() {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const song = useStore((s) => s.song);
  const songMeta = useStore((s) => s.songMeta);
  const settings = useStore((s) => s.settings);
  const snapshot = useStore((s) => s.snapshot);
  const openPanel = useStore((s) => s.openPanel);
  const setOpenPanel = useStore((s) => s.setOpenPanel);
  const setShowShortcuts = useStore((s) => s.setShowShortcuts);
  const setSettings = useStore((s) => s.setSettings);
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
    if (note) {
      // По ноті панель лишається: «Руки» саме на цих кліках і побудовані.
      setHandOverride([note.id], 'swap');
      return;
    }
    // А порожнє місце полотна — це «клікнув повз, закрилось».
    if (openPanel) setOpenPanel(null);
  };

  /** Середня кнопка — вимкнути / повернути ноту. */
  const onCanvasAuxClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 1) return;
    e.preventDefault();
    const note = noteUnder(e);
    if (note) toggleNoteHidden(note.id);
  };

  const activeDevice = snapshot?.midiDevices.find(
    (d) => d.id === snapshot.activeDeviceId,
  );

  const playModes = [
    { value: 'practice', label: t('player.modePractice') },
    { value: 'play', label: t('player.modePlay') },
  ] as const;

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-3">
        <Button variant="ghost" size="sm" onClick={goLibrary}>
          <ChevronLeftIcon />
          {t('player.library')}
        </Button>
        <Separator orientation="vertical" className="h-5" />
        <strong className="truncate font-heading text-sm font-semibold">
          {songMeta?.title ?? t('player.untitled')}
        </strong>
        <Segmented
          size="sm"
          value={snapshot?.playMode ?? 'practice'}
          onChange={(mode) => engine.setPlayMode(mode)}
          options={playModes}
        />
        <div className="flex-1" />
        {!snapshot?.audioReady && (
          <Badge variant="secondary" className="mono">
            {t('player.samples', {
              percent: Math.round((snapshot?.audioProgress ?? 0) * 100),
            })}
          </Badge>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn(
              'size-2 shrink-0 rounded-full',
              activeDevice ? 'bg-success' : 'bg-destructive',
            )}
          />
          <span className="max-w-40 truncate">
            {activeDevice?.name ?? t('player.midiNotConnected')}
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant={settings.showStaff ? 'secondary' : 'ghost'}
                size="icon-sm"
                aria-label={t('player.staff')}
                aria-pressed={settings.showStaff}
                onClick={() => setSettings({ showStaff: !settings.showStaff })}
              >
                <Music4Icon />
              </Button>
            }
          />
          <TooltipContent>
            {t('player.staff')} <Kbd>N</Kbd>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('player.shortcuts')}
                onClick={() => setShowShortcuts(true)}
              >
                <KeyboardIcon />
              </Button>
            }
          />
          <TooltipContent>
            {t('player.shortcuts')} <Kbd>?</Kbd>
          </TooltipContent>
        </Tooltip>
      </header>

      {settings.showStaff && <StaffStrip />}

      <div className="relative min-h-0 flex-1">
        <canvas
          ref={canvasRef}
          className="block size-full"
          onClick={onCanvasClick}
          onAuxClick={onCanvasAuxClick}
          // Без цього Windows відкриє автоскрол замість того, щоб сховати ноту.
          onMouseDown={(e) => {
            if (e.button === 1) e.preventDefault();
          }}
        />
        <Legend />
        <PassToast />
        {openPanel === 'hands' && <HandsPanel />}
        {openPanel === 'settings' && <SettingsPanel />}
        {openPanel === 'loop' && <LoopPanel />}
        {openPanel === 'tracks' && <TracksPanel />}
        {openPanel === 'progress' && <ProgressPanel />}
      </div>

      <Timeline />
      <TransportBar />
      <ShortcutsDialog />
    </div>
  );
}
