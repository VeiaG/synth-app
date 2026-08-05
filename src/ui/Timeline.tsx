import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Engine } from '../engine/engine.ts';
import { aggregateHeat } from '../model/progress.ts';
import type { NoteEvent } from '../model/types.ts';
import { handColor, theme } from '../render/theme.ts';
import { getEngine, useStore } from '../state/ui-store.ts';

/** Смуга помилок зверху. Порожня, поки не зіграно жодного проходу. */
const HEAT_HEIGHT = 6;
const HEIGHT = 62;
const GRAB_PX = 12; // не 2 px — саме через це «багнуте перетягування»
const DRAG_THRESHOLD = 4;

type Mode = 'none' | 'maybe' | 'select' | 'scrub' | 'edge-a' | 'edge-b';

/**
 * Таймлайн — міні-карта треку (§11.2), а не смужка 4 px.
 * Він же й головний спосіб поставити луп: протягнути, як виділяють текст (§11.3).
 */
export function Timeline() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const baseKeyRef = useRef('');
  const song = useStore((s) => s.song);
  const passes = useStore((s) => s.passes);
  const setScrubPreview = useStore((s) => s.setScrubPreview);
  // Карта живе в ref з тієї ж причини, що й виділення: її читає щокадру
  // канвас, а React про неї нічого знати не має.
  const heat = useMemo(() => aggregateHeat(passes), [passes]);
  const heatRef = useRef(heat);
  useEffect(() => {
    heatRef.current = heat;
  }, [heat]);
  // Виділення живе в ref: канвас читає його щокадру, React перемальовувати нічого.
  const selectionRef = useRef<{ a: number; b: number } | null>(null);
  const modeRef = useRef<Mode>('none');
  const downXRef = useRef(0);
  const previewRef = useRef<number | null>(null);

  const engine = getEngine();

  const tickAtX = useCallback(
    (x: number, width: number) => {
      if (!song) return 0;
      return Math.max(
        0,
        Math.min(song.durationTicks, (x / width) * song.durationTicks),
      );
    },
    [song],
  );

  // Малювання: статична мінікарта в offscreen, поверх — луп і курсор.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !song) return;
    let raf = 0;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const width = rect.width;
      if (width < 2) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (canvas.width !== Math.round(width * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(HEIGHT * dpr);
      }
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const key = `${song.id}:${Math.round(width)}:${engine.notesVersion}`;
      if (baseKeyRef.current !== key) {
        baseRef.current = buildMinimap(
          engine.practiceNotes,
          song.durationTicks,
          width,
          dpr,
        );
        baseKeyRef.current = key;
      }
      ctx.clearRect(0, 0, width, HEIGHT);
      if (baseRef.current) ctx.drawImage(baseRef.current, 0, 0, width, HEIGHT);

      const toX = (tick: number) => (tick / song.durationTicks) * width;

      // Теплова карта: де ти спотикався останні проходи. Поки історії немає,
      // смуга просто порожня — таймлайн виглядає як і раніше.
      drawHeat(ctx, heatRef.current, engine, song.durationTicks, toX);

      // Виділення лупа.
      const selection = selectionRef.current;
      const loop = selection
        ? {
            startTick: Math.min(selection.a, selection.b),
            endTick: Math.max(selection.a, selection.b),
          }
        : engine.loop;
      if (loop) {
        const x1 = toX(loop.startTick);
        const x2 = toX(loop.endTick);
        ctx.fillStyle = engine.loopEnabled || selection
          ? 'rgba(255,180,84,0.22)'
          : 'rgba(255,255,255,0.08)';
        // Нижче смуги помилок: інакше жовтий серпанок з'їдає червоне.
        ctx.fillRect(x1, HEAT_HEIGHT, x2 - x1, HEIGHT - HEAT_HEIGHT);
        ctx.fillStyle = theme.loopEdge;
        ctx.fillRect(x1 - 1, 0, 2, HEIGHT);
        ctx.fillRect(x2 - 1, 0, 2, HEIGHT);
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('A', x1 + 3, HEAT_HEIGHT + 12);
        ctx.textAlign = 'right';
        ctx.fillText('B', x2 - 3, HEAT_HEIGHT + 12);
      }

      // Курсор: під час перетягування — превʼю, інакше реальна позиція.
      const cursorTick =
        previewRef.current ?? engine.currentTick();
      const cx = toX(cursorTick);
      ctx.fillStyle = previewRef.current !== null ? theme.loopEdge : '#fff';
      ctx.fillRect(cx - 1, 0, 2, HEIGHT);
      ctx.beginPath();
      ctx.moveTo(cx - 5, HEIGHT);
      ctx.lineTo(cx + 5, HEIGHT);
      ctx.lineTo(cx, HEIGHT - 7);
      ctx.closePath();
      ctx.fill();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [song, engine]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!song || !engine.tempoMap) return;
    const canvas = e.currentTarget;
    // Pointer capture: відпустив кнопку за межами — drag усе одно завершиться.
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;
    downXRef.current = x;
    const toX = (tick: number) => (tick / song.durationTicks) * width;

    if (engine.loop) {
      if (Math.abs(x - toX(engine.loop.startTick)) <= GRAB_PX) {
        modeRef.current = 'edge-a';
        selectionRef.current = {
          a: engine.loop.endTick,
          b: engine.loop.startTick,
        };
        return;
      }
      if (Math.abs(x - toX(engine.loop.endTick)) <= GRAB_PX) {
        modeRef.current = 'edge-b';
        selectionRef.current = {
          a: engine.loop.startTick,
          b: engine.loop.endTick,
        };
        return;
      }
    }
    if (Math.abs(x - toX(engine.currentTick())) <= GRAB_PX) {
      modeRef.current = 'scrub';
      previewRef.current = engine.currentTick();
      setScrubPreview(previewRef.current);
      return;
    }
    modeRef.current = 'maybe';
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (modeRef.current === 'none' || !song) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const raw = tickAtX(x, rect.width);
    const tick = snap(engine, raw, e.altKey);

    if (modeRef.current === 'maybe') {
      if (Math.abs(x - downXRef.current) < DRAG_THRESHOLD) return;
      modeRef.current = 'select';
      selectionRef.current = {
        a: snap(engine, tickAtX(downXRef.current, rect.width), e.altKey),
        b: tick,
      };
      return;
    }
    if (
      modeRef.current === 'select' ||
      modeRef.current === 'edge-a' ||
      modeRef.current === 'edge-b'
    ) {
      const prev = selectionRef.current;
      selectionRef.current = prev ? { ...prev, b: tick } : { a: tick, b: tick };
      return;
    }
    if (modeRef.current === 'scrub') {
      // Під час тягання — тільки візуальний курсор. Справжній seek на pointerup:
      // 60 seek'ів на секунду і є причиною «підвисань і стрибків».
      previewRef.current = raw;
      setScrubPreview(raw);
      engine.scrubPreview(raw);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mode = modeRef.current;
    if (mode === 'none' || !song) return;
    modeRef.current = 'none';
    e.currentTarget.releasePointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const raw = tickAtX(x, rect.width);

    if (mode === 'maybe') {
      // Клік по доріжці = миттєвий перехід, а не «нічого не сталось».
      if (e.ctrlKey) engine.setLoop(null);
      engine.seekTick(raw, { recordUndo: true });
    } else if (mode === 'scrub') {
      engine.seekTick(raw, { recordUndo: true });
    } else if (selectionRef.current) {
      const { a, b } = selectionRef.current;
      engine.setLoop(
        { startTick: Math.min(a, b), endTick: Math.max(a, b) },
        { jumpToStart: mode === 'select' },
      );
    }
    previewRef.current = null;
    setScrubPreview(null);
    selectionRef.current = null;
  };

  if (!song) return null;

  return (
    <canvas
      ref={canvasRef}
      className="block w-full shrink-0 cursor-pointer touch-none border-y bg-card"
      style={{ height: HEIGHT }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    />
  );
}

/**
 * Смуга «де ти помиляєшся». Насиченість — від кількості помилок у такті
 * відносно найгіршого такту, тож найтемніше місце завжди одне: те саме,
 * куди варто поставити луп.
 */
function drawHeat(
  ctx: CanvasRenderingContext2D,
  heat: Map<number, number>,
  engine: Engine,
  durationTicks: number,
  toX: (tick: number) => number,
): void {
  const tempoMap = engine.tempoMap;
  if (heat.size === 0 || !tempoMap) return;
  const max = Math.max(...heat.values());
  ctx.fillStyle = theme.missed;
  for (const [bar, errors] of heat) {
    if (errors <= 0) continue;
    const start = tempoMap.barStartTick(bar);
    const end =
      bar < tempoMap.barCount ? tempoMap.barStartTick(bar + 1) : durationTicks;
    const x = toX(start);
    ctx.globalAlpha = 0.3 + 0.7 * (errors / max);
    ctx.fillRect(x, 0, Math.max(2, toX(end) - x), HEAT_HEIGHT);
  }
  ctx.globalAlpha = 1;
}

function snap(engine: Engine, tick: number, alt: boolean): number {
  if (alt || !engine.tempoMap) return tick;
  // Луп, що починається за півдолі до такту, звучить як помилка.
  return engine.tempoMap.snapToBar(tick);
}

/** Щільність нот + смуга рук. Малюємо тільки те, що граєш сам. */
function buildMinimap(
  notes: NoteEvent[],
  durationTicks: number,
  width: number,
  dpr: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const buckets = Math.max(1, Math.floor(width));
  const left = new Array<number>(buckets).fill(0);
  const right = new Array<number>(buckets).fill(0);
  for (const note of notes) {
    const i = Math.min(
      buckets - 1,
      Math.floor((note.tick / durationTicks) * buckets),
    );
    if (note.hand === 'left') left[i]++;
    else right[i]++;
  }
  const max = Math.max(1, ...left.map((v, i) => v + right[i]));

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(0, 0, width, HEIGHT);

  const histTop = HEAT_HEIGHT + 14;
  const histHeight = 26;
  for (let i = 0; i < buckets; i++) {
    const total = left[i] + right[i];
    if (total === 0) continue;
    const h = (total / max) * histHeight;
    const rightH = (right[i] / total) * h;
    ctx.fillStyle = handColor('right');
    ctx.fillRect(i, histTop + histHeight - rightH, 1, rightH);
    ctx.fillStyle = handColor('left');
    ctx.fillRect(i, histTop + histHeight - h, 1, h - rightH);
  }

  // Смуга «де яка рука»: видно з першого погляду, де грає ліва.
  const bandTop = histTop + histHeight + 3;
  for (let i = 0; i < buckets; i++) {
    const total = left[i] + right[i];
    if (total === 0) continue;
    const ratio = right[i] / total;
    ctx.fillStyle = handColor(ratio >= 0.5 ? 'right' : 'left', true);
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(ratio - 0.5) * 2;
    ctx.fillRect(i, bandTop, 1, 8);
  }
  ctx.globalAlpha = 1;
  return canvas;
}
