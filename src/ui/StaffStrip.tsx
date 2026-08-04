import { useEffect, useRef } from 'react';
import {
  STAFF_STRIP_HEIGHT,
  StaffRenderer,
} from '../render/staff/staff-renderer.ts';
import { getEngine, useStore } from '../state/ui-store.ts';

/**
 * Смуга нотного стану над полотном. Свій rAF, як і в головного рендерера:
 * знімок стану публікується надто рідко, щоб курсор їхав плавно.
 */
export function StaffStrip() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<StaffRenderer | null>(null);
  const settings = useStore((s) => s.settings);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new StaffRenderer(
      canvas,
      getEngine(),
      useStore.getState().settings,
    );
    rendererRef.current = renderer;
    renderer.start();
    void renderer.load();
    return () => {
      renderer.stop();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.setSettings(settings);
  }, [settings]);

  return (
    <div
      className="shrink-0 border-b"
      style={{ height: STAFF_STRIP_HEIGHT }}
    >
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
