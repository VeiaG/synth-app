import { useRef, useState } from 'react';
import { useStore } from '../state/ui-store.ts';
import { exportLibrary, importLibrary } from '../storage/db.ts';

export function LibraryScreen() {
  const library = useStore((s) => s.library);
  const openSong = useStore((s) => s.openSong);
  const addFiles = useStore((s) => s.addFiles);
  const removeSong = useStore((s) => s.removeSong);
  const status = useStore((s) => s.status);
  const [query, setQuery] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = library.filter((song) =>
    song.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="library">
      <header className="topbar">
        <strong>Piano Practice</strong>
        <span className="spacer" />
        <input
          placeholder="Пошук"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button onClick={() => fileRef.current?.click()}>Додати .mid</button>
        <input
          ref={fileRef}
          type="file"
          accept=".mid,.midi"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </header>

      <div
        className={`dropzone ${dragOver ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void addFiles(e.dataTransfer.files);
        }}
      >
        Перетягни сюди .mid файли
      </div>

      {status && <p className="warn">{status}</p>}

      <ul className="song-list">
        {filtered.map((song) => (
          <li key={song.id}>
            <button className="song" onClick={() => void openSong(song.id)}>
              <span className="song-title">{song.title}</span>
              <span className="dim mono">
                {formatDuration(song.durationSec)}
                {song.source === 'builtin' ? ' · демо' : ''}
              </span>
            </button>
            {song.source === 'upload' && (
              <button
                className="link danger"
                onClick={() => void removeSong(song.id)}
              >
                ✕
              </button>
            )}
          </li>
        ))}
        {filtered.length === 0 && <li className="dim">Нічого не знайдено</li>}
      </ul>

      <footer className="library-footer">
        <button
          onClick={async () => {
            const json = await exportLibrary();
            const url = URL.createObjectURL(
              new Blob([json], { type: 'application/json' }),
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'piano-practice-library.json';
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Експорт бібліотеки
        </button>
        <label className="link">
          Імпорт
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              await importLibrary(await file.text());
              location.reload();
            }}
          />
        </label>
      </footer>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
