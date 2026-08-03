import { Midi } from '@tonejs/midi';
import type {
  NoteEvent,
  Song,
  TempoChange,
  TimeSig,
  TrackInfo,
} from './types.ts';
import { TempoMap } from './tempo-map.ts';

interface PedalSpan {
  start: number; // tick натискання
  end: number; // tick відпускання
}

function median(values: number[]): number {
  if (values.length === 0) return 60;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Зводить CC64 з усіх треків в один список інтервалів «педаль натиснута». */
function collectPedalSpans(midi: Midi): PedalSpan[] {
  const events: { tick: number; down: boolean }[] = [];
  for (const track of midi.tracks) {
    const cc64 = track.controlChanges[64];
    if (!cc64) continue;
    for (const cc of cc64) {
      events.push({ tick: cc.ticks, down: cc.value >= 0.5 });
    }
  }
  events.sort((a, b) => a.tick - b.tick);
  const spans: PedalSpan[] = [];
  let openAt: number | null = null;
  for (const e of events) {
    if (e.down && openAt === null) openAt = e.tick;
    else if (!e.down && openAt !== null) {
      spans.push({ start: openAt, end: e.tick });
      openAt = null;
    }
  }
  if (openAt !== null) spans.push({ start: openAt, end: Infinity });
  return spans;
}

/** Якщо нота гаситься при натиснутій педалі — звучання тягнеться до відпускання. */
function pedalReleaseTick(spans: PedalSpan[], noteEndTick: number): number {
  for (const span of spans) {
    if (span.start > noteEndTick) break;
    if (noteEndTick >= span.start && noteEndTick < span.end) {
      return span.end === Infinity ? noteEndTick : span.end;
    }
  }
  return noteEndTick;
}

export function parseMidi(
  buffer: ArrayBuffer,
  meta: { id: string; title: string; source: 'builtin' | 'upload' },
): Song {
  const midi = new Midi(buffer);
  const ppq = midi.header.ppq || 480;

  const tempoMapData: TempoChange[] = midi.header.tempos.map((t) => ({
    tick: t.ticks,
    bpm: t.bpm,
  }));
  const timeSignatures: TimeSig[] = midi.header.timeSignatures.map((t) => ({
    tick: t.ticks,
    numerator: t.timeSignature[0] ?? 4,
    denominator: t.timeSignature[1] ?? 4,
  }));

  let durationTicks = 0;
  for (const track of midi.tracks) {
    for (const n of track.notes) {
      durationTicks = Math.max(durationTicks, n.ticks + n.durationTicks);
    }
  }
  if (durationTicks === 0) durationTicks = ppq * 4;

  const tempoMap = new TempoMap(
    ppq,
    tempoMapData,
    timeSignatures,
    durationTicks,
  );
  const pedalSpans = collectPedalSpans(midi);

  const notes: NoteEvent[] = [];
  const rawTrackInfo: TrackInfo[] = [];
  const usedIds = new Set<string>();

  midi.tracks.forEach((track, trackIndex) => {
    const isDrum = track.channel === 9 || track.instrument.percussion;
    const pitches = track.notes.map((n) => n.midi);
    rawTrackInfo.push({
      index: trackIndex,
      // Порожню назву не вигадуємо тут: підпис залежить від мови, а він
      // потрібен лише в UI — там і підставляється.
      name: track.name,
      instrument: track.instrument.name || '—',
      channel: track.channel,
      program: track.instrument.number,
      noteCount: track.notes.length,
      medianPitch: median(pitches),
      minPitch: pitches.length ? Math.min(...pitches) : 0,
      maxPitch: pitches.length ? Math.max(...pitches) : 0,
      firstTick: track.notes.length ? track.notes[0].ticks : 0,
      lastTick: track.notes.length
        ? track.notes[track.notes.length - 1].ticks
        : 0,
      isDrum,
    });
    // Ударні не потрапляють у ноти взагалі: наш семплер — фортепіано,
    // відтворити їх він фізично не може. У списку доріжок вони видно.
    if (isDrum) return;

    for (const n of track.notes) {
      const durTicks = Math.max(1, n.durationTicks);
      let id = `${trackIndex}:${n.ticks}:${n.midi}`;
      if (usedIds.has(id)) {
        let suffix = 1;
        while (usedIds.has(`${id}#${suffix}`)) suffix++;
        id = `${id}#${suffix}`;
      }
      usedIds.add(id);

      const time = tempoMap.tickToTime(n.ticks);
      const endTick = n.ticks + durTicks;
      const releaseTick = pedalReleaseTick(pedalSpans, endTick);
      notes.push({
        id,
        pitch: n.midi,
        originalPitch: n.midi,
        tick: n.ticks,
        durationTicks: durTicks,
        time,
        duration: tempoMap.tickToTime(endTick) - time,
        audioDuration: Math.max(
          0.05,
          tempoMap.tickToTime(releaseTick) - time,
        ),
        velocity: n.velocity,
        trackIndex,
        channel: track.channel,
        hand: 'right',
        handConfidence: 0,
        role: 'auto',
        outOfRange: false,
        hidden: false,
      });
    }
  });

  notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);

  const pitches = notes.map((n) => n.pitch);
  const keyRange =
    pitches.length > 0
      ? { min: Math.min(...pitches), max: Math.max(...pitches) }
      : { min: 48, max: 72 };

  return {
    id: meta.id,
    title: meta.title,
    source: meta.source,
    ppq,
    tempoMap: tempoMapData,
    timeSignatures,
    notes,
    durationTicks,
    keyRange,
    rawTrackInfo,
  };
}

export function buildTempoMap(song: Song): TempoMap {
  return new TempoMap(
    song.ppq,
    song.tempoMap,
    song.timeSignatures,
    song.durationTicks,
  );
}
