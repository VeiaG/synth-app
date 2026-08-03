import { DrumIcon, PlayIcon, SlidersHorizontalIcon, SquareIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pitchName } from '../../model/chords.ts';
import { describeRole } from '../../model/track-roles.ts';
import type { TrackInfo, TrackRole } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { Panel, PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

const ROLE_OPTIONS = [
  { value: 'auto', label: 'Граю' },
  { value: 'left', label: 'Ліва' },
  { value: 'right', label: 'Права' },
  { value: 'backing', label: 'Фон' },
  { value: 'off', label: 'Вимк.' },
] as const satisfies readonly { value: TrackRole; label: string }[];

const ROLE_OPTIONS_WITH_HINTS = ROLE_OPTIONS.map((option) => ({
  ...option,
  title: describeRole(option.value),
}));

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
    <Panel
      title="Доріжки файлу"
      icon={<SlidersHorizontalIcon className="size-4" />}
    >
      <PanelSection>
        <PanelHint>
          «Граю» — партія, яку відпрацьовуєш (руки визначить алгоритм).
          «Ліва»/«Права» — коли доріжка і є рука. «Фон» — звучить, але грати не
          треба. Натисни ▶, щоб послухати доріжку окремо.
        </PanelHint>
        {playedCount === 0 && (
          <PanelWarning>
            Жодної доріжки не вибрано для гри — на полотні буде порожньо.
          </PanelWarning>
        )}
      </PanelSection>

      <ul className="flex flex-col gap-2">
        {tracks.map((track) => {
          const isPreviewing = previewing === track.index;
          return (
            <li
              key={track.index}
              className={cn(
                'flex flex-col gap-2.5 rounded-xl border bg-muted/20 p-3 transition-colors',
                isPreviewing && 'border-warning/50 bg-warning/5',
              )}
            >
              <div className="flex items-center gap-2.5">
                <Button
                  variant={isPreviewing ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={
                    isPreviewing
                      ? 'Зупинити'
                      : 'Послухати цю доріжку окремо'
                  }
                  title={
                    isPreviewing ? 'Зупинити' : 'Послухати цю доріжку окремо'
                  }
                  onClick={() =>
                    isPreviewing
                      ? engine.stopPreview()
                      : engine.previewTrack(track.index)
                  }
                >
                  {isPreviewing ? <SquareIcon /> : <PlayIcon />}
                </Button>
                <span className="flex-1 truncate text-sm font-medium">
                  {trackLabel(track)}
                </span>
              </div>

              <div className="mono pl-10 text-muted-foreground">
                {track.noteCount} нот · {pitchName(track.minPitch, true)}–
                {pitchName(track.maxPitch, true)} · кан. {track.channel + 1}
              </div>

              {track.isDrum ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <DrumIcon className="size-3.5 shrink-0" />
                  Ударні — фортепіанний семплер їх не відтворює
                </p>
              ) : (
                <Segmented
                  fill
                  size="sm"
                  value={trackRoles[track.index] ?? 'off'}
                  onChange={(role) => setTrackRole(track.index, role)}
                  options={ROLE_OPTIONS_WITH_HINTS}
                />
              )}
            </li>
          );
        })}
      </ul>

      {empty > 0 && (
        <PanelHint>Ще {empty} порожніх доріжок — приховані.</PanelHint>
      )}
    </Panel>
  );
}

function trackLabel(track: TrackInfo): string {
  // Назви доріжок у реальних файлах здебільшого порожні — тоді єдина
  // змістовна підказка це GM-інструмент.
  if (track.name && !/^Доріжка \d+$/.test(track.name)) return track.name;
  return track.instrument !== '—' ? track.instrument : track.name;
}
