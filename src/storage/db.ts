import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type PassRecord,
  type Section,
  type SongMeta,
  type SongOverrides,
} from '../model/types.ts';

interface SongRecord extends SongMeta {
  data: ArrayBuffer;
}

interface PracticeDB extends DBSchema {
  songs: { key: string; value: SongRecord };
  overrides: { key: string; value: SongOverrides };
  sections: {
    key: string;
    value: Section;
    indexes: { bySong: string };
  };
  passes: {
    key: string;
    value: PassRecord;
    indexes: { bySong: string };
  };
  settings: { key: string; value: AppSettings };
}

/**
 * Скільки проходів тримаємо на трек. Історія має показувати динаміку, а не
 * накопичуватись роками: старші за це вікно нічого вже не додають.
 */
const PASS_LIMIT = 100;

let dbPromise: Promise<IDBPDatabase<PracticeDB>> | null = null;

function db() {
  dbPromise ??= openDB<PracticeDB>('piano-practice', 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore('songs', { keyPath: 'id' });
        database.createObjectStore('overrides', { keyPath: 'songId' });
        const sections = database.createObjectStore('sections', {
          keyPath: 'id',
        });
        sections.createIndex('bySong', 'songId');
        database.createObjectStore('settings');
      }
      if (oldVersion < 2) {
        const passes = database.createObjectStore('passes', { keyPath: 'id' });
        passes.createIndex('bySong', 'songId');
      }
    },
  });
  return dbPromise;
}

// Розпарсений Song не зберігаємо — парсимо з буфера при відкритті.
// Так немає міграцій схеми при зміні моделі.

function toMeta(record: SongRecord): SongMeta {
  const meta: Partial<SongRecord> = { ...record };
  delete meta.data;
  return meta as SongMeta;
}

export async function listSongs(): Promise<SongMeta[]> {
  const all = await (await db()).getAll('songs');
  return all
    .map(toMeta)
    .sort(
      (a, b) => (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt),
    );
}

export async function saveSong(
  meta: SongMeta,
  data: ArrayBuffer,
): Promise<void> {
  await (await db()).put('songs', { ...meta, data });
}

export async function getSongData(id: string): Promise<ArrayBuffer | null> {
  const record = await (await db()).get('songs', id);
  return record?.data ?? null;
}

export async function touchSong(id: string): Promise<void> {
  const database = await db();
  const record = await database.get('songs', id);
  if (!record) return;
  record.lastOpenedAt = Date.now();
  await database.put('songs', record);
}

export async function deleteSong(id: string): Promise<void> {
  const database = await db();
  await database.delete('songs', id);
  await database.delete('overrides', id);
  const sections = await database.getAllFromIndex('sections', 'bySong', id);
  await Promise.all(sections.map((s) => database.delete('sections', s.id)));
  const passes = await database.getAllFromIndex('passes', 'bySong', id);
  await Promise.all(passes.map((p) => database.delete('passes', p.id)));
}

export async function getOverrides(
  songId: string,
): Promise<SongOverrides | undefined> {
  return (await db()).get('overrides', songId);
}

export async function saveOverrides(
  overrides: SongOverrides,
): Promise<void> {
  await (await db()).put('overrides', overrides);
}

export async function listSections(songId: string): Promise<Section[]> {
  const sections = await (await db()).getAllFromIndex(
    'sections',
    'bySong',
    songId,
  );
  return sections.sort((a, b) => a.startTick - b.startTick);
}

export async function saveSection(section: Section): Promise<void> {
  await (await db()).put('sections', section);
}

export async function deleteSection(id: string): Promise<void> {
  await (await db()).delete('sections', id);
}

/** Проходи треку, найновіші першими. */
export async function listPasses(songId: string): Promise<PassRecord[]> {
  const passes = await (await db()).getAllFromIndex('passes', 'bySong', songId);
  return passes.sort((a, b) => b.at - a.at);
}

/** Лишити лише найновіші `PASS_LIMIT` проходів треку. @returns що лишилось. */
async function prunePasses(
  database: IDBPDatabase<PracticeDB>,
  songId: string,
): Promise<PassRecord[]> {
  const passes = (await database.getAllFromIndex('passes', 'bySong', songId))
    .sort((a, b) => b.at - a.at);
  const extra = passes.slice(PASS_LIMIT);
  await Promise.all(extra.map((p) => database.delete('passes', p.id)));
  return passes.slice(0, PASS_LIMIT);
}

/** @returns історія треку після запису — уже підрізана до ліміту. */
export async function savePass(pass: PassRecord): Promise<PassRecord[]> {
  const database = await db();
  await database.put('passes', pass);
  return prunePasses(database, pass.songId);
}

export async function clearPasses(songId: string): Promise<void> {
  const database = await db();
  const passes = await database.getAllFromIndex('passes', 'bySong', songId);
  await Promise.all(passes.map((p) => database.delete('passes', p.id)));
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await (await db()).get('settings', 'global');
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await (await db()).put('settings', settings, 'global');
}

/** Експорт бібліотеки одним JSON — щоб не втратити оверрайди рук. */
export async function exportLibrary(): Promise<string> {
  const database = await db();
  const songs = await database.getAll('songs');
  const overrides = await database.getAll('overrides');
  const sections = await database.getAll('sections');
  const passes = await database.getAll('passes');
  const settings = await database.get('settings', 'global');
  return JSON.stringify({
    version: 2,
    songs: songs.map(({ data, ...meta }) => ({
      ...meta,
      data: bufferToBase64(data),
    })),
    overrides,
    sections,
    passes,
    settings,
  });
}

export async function importLibrary(json: string): Promise<void> {
  const parsed = JSON.parse(json) as {
    songs: (SongMeta & { data: string })[];
    overrides: SongOverrides[];
    sections: Section[];
    /** Немає у файлах, експортованих версією 1. */
    passes?: PassRecord[];
    settings?: AppSettings;
  };
  const database = await db();
  for (const { data, ...meta } of parsed.songs) {
    await database.put('songs', { ...meta, data: base64ToBuffer(data) });
  }
  for (const o of parsed.overrides ?? []) await database.put('overrides', o);
  for (const s of parsed.sections ?? []) await database.put('sections', s);
  const touchedSongs = new Set<string>();
  for (const p of parsed.passes ?? []) {
    await database.put('passes', p);
    touchedSongs.add(p.songId);
  }
  // Імпорт міг долити проходів до вже наявних — ліміт має триматись і тут.
  for (const songId of touchedSongs) await prunePasses(database, songId);
  if (parsed.settings) await database.put('settings', parsed.settings, 'global');
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToBuffer(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
