import { pitchName } from '../../model/chords.ts';
import { describeRole } from '../../model/track-roles.ts';
import type { TrackInfo, TrackRole } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';

const ROLES: TrackRole[] = ['auto', 'left', 'right', 'backing', 'off'];
const SHORT: Record<TrackRole, string> = {
  auto: 'Граю',
  left: 'Ліва',
  right: 'Права',
  backing: 'Фон',
  off: 'Вимк.',
};

/**
 * Вибір доріжок. Реальні файли — це 20 доріжок із басом, саксом і ударними;
 * без цього екрана застосунок намагається змусити тебе зіграти всі партії
 * одразу. Прослуховування — щоб не гадати, що ховається за «Доріжка 8».
 */
export function TracksPanel() {
  const song = useStore((s) => s.song);
  const trackRoles = useStore((s) => s.trackRoles);
  const setTrackRole = useStore((s) => s.setTrackRole);
  const previewing = useStore((s) => s.snapshot?.previewingTrack ?? null);
  const engine = getEngine();
  if (!song) return null;

  const tracks = song.rawTrackInfo.filter((t) => t.noteCount > 0);
  const empty = song.rawTrackInfo.length - tracks.length;
  const playedCount = tracks.filter((t) =>
    ['auto', 'left', 'right'].includes(trackRoles[t.index] ?? 'off'),
  ).length;

  return (
    <aside className="panel">
      <h2>Доріжки файлу</h2>
      <p className="hint">
        «Граю» — партія, яку відпрацьовуєш (руки визначить алгоритм).
        «Ліва»/«Права» — коли доріжка і є рука. «Фон» — звучить, але грати не
        треба. Натисни ▶, щоб послухати доріжку окремо.
      </p>
      {playedCount === 0 && (
        <p className="warn">
          Жодної доріжки не вибрано для гри — на полотні буде порожньо.
        </p>
      )}

      <ul className="track-list">
        {tracks.map((track) => (
          <li key={track.index} className={previewing === track.index ? 'previewing' : ''}>
            <div className="track-head">
              <button
                className="icon-btn"
                title={
                  previewing === track.index
                    ? 'Зупинити'
                    : 'Послухати цю доріжку окремо'
                }
                onClick={() =>
                  previewing === track.index
                    ? engine.stopPreview()
                    : engine.previewTrack(track.index)
                }
              >
                {previewing === track.index ? '⏹' : '▶'}
              </button>
              <span className="track-name">{trackLabel(track)}</span>
            </div>
            <div className="mono dim track-meta">
              {track.noteCount} нот · {pitchName(track.minPitch, true)}–
              {pitchName(track.maxPitch, true)} · кан. {track.channel + 1}
            </div>
            {track.isDrum ? (
              <span className="dim">
                Ударні — фортепіанний семплер їх не відтворює
              </span>
            ) : (
              <div className="segmented tiny-seg">
                {ROLES.map((role) => (
                  <button
                    key={role}
                    className={
                      (trackRoles[track.index] ?? 'off') === role ? 'active' : ''
                    }
                    title={describeRole(role)}
                    onClick={() => setTrackRole(track.index, role)}
                  >
                    {SHORT[role]}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {empty > 0 && (
        <p className="dim">Ще {empty} порожніх доріжок — приховані.</p>
      )}
    </aside>
  );
}

function trackLabel(track: TrackInfo): string {
  // Назви доріжок у реальних файлах здебільшого порожні — тоді єдина
  // змістовна підказка це GM-інструмент.
  if (track.name && !/^Доріжка \d+$/.test(track.name)) return track.name;
  return track.instrument !== '—' ? track.instrument : track.name;
}
