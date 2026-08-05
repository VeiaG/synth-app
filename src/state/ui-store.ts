import { create } from 'zustand';
import { Engine, type EngineSnapshot, type PassResult } from '../engine/engine.ts';
import { setLanguage, t } from '../i18n/index.ts';
import { applyOverrides, assignHands } from '../model/hand-split.ts';
import { parseMidi } from '../model/parse-midi.ts';
import { passAccuracy } from '../model/progress.ts';
import { applyDeviceRange } from '../model/range-fit.ts';
import { applyTrackRoles, defaultTrackRoles } from '../model/track-roles.ts';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type Hand,
  type NoteId,
  type PassRecord,
  type Section,
  type Song,
  type SongMeta,
  type SongOverrides,
  type TrackRole,
} from '../model/types.ts';
import * as db from '../storage/db.ts';

let engineInstance: Engine | null = null;

/**
 * Єдиний конвеєр перерахунку партії. Порядок кроків важливий:
 * ролі доріжок → підгонка під діапазон інструмента → розділення рук.
 * Перенос нот в октаву змінює висоти, а від них залежить поділ на руки.
 */
function refitSong(
  song: Song,
  roles: Record<number, TrackRole>,
  overrides: SongOverrides,
  settings: AppSettings,
): void {
  applyTrackRoles(song, roles);
  applyDeviceRange(song, settings.deviceRange, settings.outOfRange);
  assignHands(song, overrides);
}

/** Рушій живе поза React-деревом; стор лише публікує його стан. */
export function getEngine(): Engine {
  if (!engineInstance) {
    engineInstance = new Engine(DEFAULT_SETTINGS);
    engineInstance.onSnapshot = (snapshot) => {
      useStore.setState({ snapshot });
    };
    engineInstance.onPassComplete = (result) => void recordPass(result);
  }
  return engineInstance;
}

/**
 * Записи проходів ідуть строго по черзі. Два проходи можуть закритись майже
 * одночасно (коло лупа й одразу пауза), а між читанням секції та її записом
 * є await — паралельні виклики затерли б свіжий рекорд старішим.
 */
let passQueue: Promise<void> = Promise.resolve();

function recordPass(result: PassResult): Promise<void> {
  passQueue = passQueue.then(() => writePass(result));
  return passQueue;
}

/**
 * Записати спробу в історію. Викликається з рушія, тобто поза React —
 * тому працюємо через `useStore.getState()`, а не через хуки.
 */
async function writePass(result: PassResult): Promise<void> {
  const state = useStore.getState();
  // Прохід міг закритись уже після переходу на інший трек — до історії він
  // усе одно належить, а от у видимий стан його класти не можна.
  const current = state.song?.id === result.songId;
  const section = current
    ? state.sections.find(
        (s) =>
          s.startTick === result.startTick && s.endTick === result.endTick,
      )
    : undefined;

  const at = Date.now();
  const pass: PassRecord = {
    ...result,
    id: `pass-${at}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    sectionId: section?.id,
  };
  const passes = await db.savePass(pass);

  // Секція — те, що ти реально відпрацьовуєш, тож її рекорд оновлюємо одразу.
  // Порівнюємо з тим, що лежить у базі, а не зі знімком стора: знімок міг
  // застаріти, а рекорд затирати гіршим результатом не можна.
  if (section) {
    const accuracy = passAccuracy(pass);
    const stored = (await db.listSections(result.songId)).find(
      (s) => s.id === section.id,
    );
    if (stored && accuracy > (stored.bestAccuracy ?? 0)) {
      await db.saveSection({ ...stored, bestAccuracy: accuracy });
    }
  }

  if (useStore.getState().song?.id !== result.songId) return;
  useStore.setState({
    passes,
    lastPass: pass,
    sections: await db.listSections(result.songId),
  });
}

interface BuiltinEntry {
  id: string;
  title: string;
  file: string;
}

export interface UiState {
  screen: 'library' | 'player';
  settings: AppSettings;
  library: SongMeta[];
  song: Song | null;
  songMeta: SongMeta | null;
  overrides: SongOverrides | null;
  sections: Section[];
  /** Історія спроб поточного треку, найновіші першими. */
  passes: PassRecord[];
  /** Щойно закритий прохід — для підсумку над таймлайном. */
  lastPass: PassRecord | null;
  snapshot: EngineSnapshot | null;
  trackRoles: Record<number, TrackRole>;
  /** Візуальний курсор під час перетягування. Справжній seek — на pointerup. */
  scrubPreviewTick: number | null;
  openPanel: 'hands' | 'settings' | 'loop' | 'tracks' | 'progress' | null;
  /** Довідка по гарячих клавішах (клавіша «?»). */
  showShortcuts: boolean;
  status: string | null;

  boot: () => Promise<void>;
  openSong: (id: string) => Promise<void>;
  addFiles: (files: FileList | File[]) => Promise<void>;
  removeSong: (id: string) => Promise<void>;
  goLibrary: () => void;
  setSettings: (patch: Partial<AppSettings>) => void;
  setScrubPreview: (tick: number | null) => void;
  setOpenPanel: (panel: UiState['openPanel']) => void;
  setShowShortcuts: (show: boolean) => void;
  setTrackRole: (trackIndex: number, role: TrackRole) => void;
  setHandOverride: (ids: NoteId[], hand: Hand | 'swap' | 'auto') => void;
  toggleNoteHidden: (id: NoteId) => void;
  showAllNotes: () => void;
  resetHands: () => Promise<void>;
  saveCurrentLoopAsSection: (name: string) => Promise<void>;
  applySection: (section: Section) => void;
  removeSection: (id: string) => Promise<void>;
  dismissLastPass: () => void;
  clearPassHistory: () => Promise<void>;
  setStatus: (status: string | null) => void;
}

export const useStore = create<UiState>((set, get) => ({
  screen: 'library',
  settings: DEFAULT_SETTINGS,
  library: [],
  song: null,
  songMeta: null,
  overrides: null,
  sections: [],
  passes: [],
  lastPass: null,
  snapshot: null,
  trackRoles: {},
  scrubPreviewTick: null,
  openPanel: null,
  showShortcuts: false,
  status: null,

  boot: async () => {
    const settings = await db.loadSettings();
    setLanguage(settings.language);
    const engine = getEngine();
    engine.applySettings(settings);
    await engine.init();
    await registerBuiltins();
    set({ settings, library: await db.listSongs(), snapshot: engine.snapshot() });
  },

  openSong: async (id) => {
    const meta = get().library.find((s) => s.id === id);
    if (!meta) return;
    let buffer = await db.getSongData(id);
    if (!buffer && meta.url) {
      const response = await fetch(meta.url);
      buffer = await response.arrayBuffer();
      await db.saveSong(meta, buffer);
    }
    if (!buffer) {
      set({ status: t('status.readFailed') });
      return;
    }
    const song = parseMidi(buffer, {
      id: meta.id,
      title: meta.title,
      source: meta.source,
    });
    const overrides = (await db.getOverrides(id)) ?? {
      songId: id,
      handOverrides: {},
      fingerOverrides: {},
    };
    const firstTime = overrides.trackRoles === undefined;
    const trackRoles = overrides.trackRoles ?? defaultTrackRoles(song);
    refitSong(song, trackRoles, overrides, get().settings);

    const engine = getEngine();
    engine.loadSong(song);
    await db.touchSong(id);
    set({
      song,
      songMeta: meta,
      overrides,
      trackRoles,
      sections: await db.listSections(id),
      passes: await db.listPasses(id),
      lastPass: null,
      screen: 'player',
      library: await db.listSongs(),
      snapshot: engine.snapshot(),
      // Багатодоріжковий файл першого разу відкриваємо одразу на виборі
      // доріжок: інакше людина бачить кашу й не розуміє, звідки вона.
      openPanel: firstTime && countPlayableTracks(song) > 1 ? 'tracks' : null,
    });
  },

  setTrackRole: (trackIndex, role) => {
    const { song, overrides, trackRoles } = get();
    if (!song || !overrides) return;
    const nextRoles = { ...trackRoles, [trackIndex]: role };
    const next: SongOverrides = { ...overrides, trackRoles: nextRoles };
    refitSong(song, nextRoles, next, get().settings);
    void db.saveOverrides(next);
    const engine = getEngine();
    engine.stopPreview();
    engine.rebuildChunks();
    set({ trackRoles: nextRoles, overrides: next });
  },

  addFiles: async (files) => {
    const list = [...files].filter((f) => /\.midi?$/i.test(f.name));
    if (list.length === 0) {
      set({ status: t('status.midiOnly') });
      return;
    }
    for (const file of list) {
      const buffer = await file.arrayBuffer();
      const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const title = file.name.replace(/\.midi?$/i, '');
      try {
        const song = parseMidi(buffer, { id, title, source: 'upload' });
        const tempoMapEnd = song.notes.at(-1);
        await db.saveSong(
          {
            id,
            title,
            source: 'upload',
            addedAt: Date.now(),
            durationSec: tempoMapEnd ? tempoMapEnd.time + tempoMapEnd.duration : 0,
            bars: 0,
          },
          buffer,
        );
      } catch {
        set({ status: t('status.parseFailed', { name: file.name }) });
      }
    }
    set({ library: await db.listSongs(), status: null });
  },

  removeSong: async (id) => {
    await db.deleteSong(id);
    set({ library: await db.listSongs() });
  },

  goLibrary: () => {
    const engine = getEngine();
    engine.stopPreview();
    engine.pause();
    set({ screen: 'library' });
  },

  setSettings: (patch) => {
    const previous = get().settings;
    const settings = { ...previous, ...patch };
    setLanguage(settings.language);
    const engine = getEngine();
    engine.applySettings(settings);
    void db.saveSettings(settings);
    set({ settings });

    // Діапазон інструмента впливає на самі ноти — партію треба перерахувати.
    const rangeChanged =
      settings.outOfRange !== previous.outOfRange ||
      settings.deviceRange?.min !== previous.deviceRange?.min ||
      settings.deviceRange?.max !== previous.deviceRange?.max;
    const { song, overrides, trackRoles } = get();
    if (rangeChanged && song && overrides) {
      refitSong(song, trackRoles, overrides, settings);
      engine.rebuildChunks();
    }
  },

  setScrubPreview: (tick) => set({ scrubPreviewTick: tick }),

  setOpenPanel: (panel) => set({ openPanel: panel }),

  setShowShortcuts: (show) => set({ showShortcuts: show }),

  setHandOverride: (ids, hand) => {
    const { song, overrides } = get();
    if (!song || !overrides || ids.length === 0) return;
    const next: SongOverrides = {
      ...overrides,
      handOverrides: { ...overrides.handOverrides },
    };
    const byId = new Map(song.notes.map((n) => [n.id, n]));
    for (const id of ids) {
      const note = byId.get(id);
      if (!note) continue;
      if (hand === 'auto') delete next.handOverrides[id];
      else if (hand === 'swap') {
        next.handOverrides[id] = note.hand === 'left' ? 'right' : 'left';
      } else next.handOverrides[id] = hand;
    }
    assignHands(song, next);
    void db.saveOverrides(next);
    getEngine().rebuildChunks();
    set({ overrides: next });
  },

  /**
   * Вимкнути / повернути ноту. MIDI бувають кривими — зайва нота у файлі
   * не має ламати відпрацювання, але й видаляти її назавжди не варто.
   */
  toggleNoteHidden: (id) => {
    const { song, overrides } = get();
    if (!song || !overrides) return;
    const hiddenNotes = { ...(overrides.hiddenNotes ?? {}) };
    if (hiddenNotes[id]) delete hiddenNotes[id];
    else hiddenNotes[id] = true;
    const next: SongOverrides = { ...overrides, hiddenNotes };
    applyOverrides(song, next);
    void db.saveOverrides(next);
    getEngine().rebuildChunks();
    set({ overrides: next });
  },

  showAllNotes: () => {
    const { song, overrides } = get();
    if (!song || !overrides) return;
    const next: SongOverrides = { ...overrides, hiddenNotes: {} };
    applyOverrides(song, next);
    void db.saveOverrides(next);
    getEngine().rebuildChunks();
    set({ overrides: next });
  },

  resetHands: async () => {
    const { song, overrides } = get();
    if (!song || !overrides) return;
    const next: SongOverrides = { ...overrides, handOverrides: {} };
    assignHands(song, next);
    await db.saveOverrides(next);
    getEngine().rebuildChunks();
    set({ overrides: next });
  },

  saveCurrentLoopAsSection: async (name) => {
    const engine = getEngine();
    const { song } = get();
    if (!song || !engine.loop) return;
    const section: Section = {
      id: `section-${Date.now()}`,
      songId: song.id,
      name,
      startTick: engine.loop.startTick,
      endTick: engine.loop.endTick,
      tempoScale: engine.transport.tempoScale,
      handsMode: engine.handsMode,
      createdAt: Date.now(),
    };
    await db.saveSection(section);
    set({ sections: await db.listSections(song.id) });
  },

  applySection: (section) => {
    const engine = getEngine();
    engine.setHandsMode(section.handsMode);
    engine.setTempoScale(section.tempoScale);
    engine.setLoop({ startTick: section.startTick, endTick: section.endTick });
  },

  removeSection: async (id) => {
    const { song } = get();
    await db.deleteSection(id);
    if (song) set({ sections: await db.listSections(song.id) });
  },

  dismissLastPass: () => set({ lastPass: null }),

  clearPassHistory: async () => {
    const { song } = get();
    if (!song) return;
    await db.clearPasses(song.id);
    // Поки тривало видалення, могли відкрити інший трек — тоді порожній
    // список належить не йому.
    if (get().song?.id !== song.id) return;
    set({ passes: [], lastPass: null });
  },

  setStatus: (status) => set({ status }),
}));

function countPlayableTracks(song: Song): number {
  return song.rawTrackInfo.filter((t) => !t.isDrum && t.noteCount > 0).length;
}

/** Демо-треки: реєструються в бібліотеці, файли лишаються в public/. */
async function registerBuiltins() {
  try {
    const response = await fetch('midi/index.json');
    if (!response.ok) return;
    const entries = (await response.json()) as BuiltinEntry[];
    const existing = new Set((await db.listSongs()).map((s) => s.id));
    for (const entry of entries) {
      if (existing.has(entry.id)) continue;
      const file = await fetch(`midi/${entry.file}`);
      if (!file.ok) continue;
      const buffer = await file.arrayBuffer();
      const song = parseMidi(buffer, {
        id: entry.id,
        title: entry.title,
        source: 'builtin',
      });
      const last = song.notes.at(-1);
      await db.saveSong(
        {
          id: entry.id,
          title: entry.title,
          source: 'builtin',
          url: `midi/${entry.file}`,
          addedAt: Date.now(),
          durationSec: last ? last.time + last.duration : 0,
          bars: 0,
        },
        buffer,
      );
    }
  } catch {
    // Демо-набір не критичний: без нього бібліотека просто порожня.
  }
}
