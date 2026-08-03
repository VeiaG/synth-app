import { DrumIcon, PlayIcon, SlidersHorizontalIcon, SquareIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t as translate, type TranslationKey } from '../../i18n/index.ts';
import { useT } from '../../i18n/useT.ts';
import { pitchName } from '../../model/chords.ts';
import { describeRole } from '../../model/track-roles.ts';
import type { TrackInfo, TrackRole } from '../../model/types.ts';
import { getEngine, useStore } from '../../state/ui-store.ts';
import { Segmented } from '../Segmented.tsx';
import { Panel, PanelHint, PanelSection, PanelWarning } from './Panel.tsx';

const ROLE_LABEL_KEYS = {
  auto: 'tracks.rolePlay',
  left: 'tracks.roleLeft',
  right: 'tracks.roleRight',
  backing: 'tracks.roleBacking',
  off: 'tracks.roleOff',
} as const satisfies Record<TrackRole, TranslationKey>;

const ROLE_ORDER = ['auto', 'left', 'right', 'backing', 'off'] as const;

/**
 * Вибір доріжок. Реальні файли — це 20 доріжок із басом, саксом і ударними;
 * без цього екрана застосунок намагається змусити тебе зіграти всі партії
 * одразу. Прослуховування — щоб не гадати, що ховається за «Доріжка 8».
 */
export function TracksPanel() {
  const t = useT();
  const song = useStore((s) => s.song);
  const trackRoles = useStore((s) => s.trackRoles);
  const setTrackRole = useStore((s) => s.setTrackRole);
  const previewing = useStore((s) => s.snapshot?.previewingTrack ?? null);
  const engine = getEngine();
  if (!song) return null;

  const tracks = song.rawTrackInfo.filter((t) => t.noteCount > 0);
  const empty = song.rawTrackInfo.length - tracks.length;
  const playedCount = tracks.filter((track) =>
    ['auto', 'left', 'right'].includes(trackRoles[track.index] ?? 'off'),
  ).length;

  const roleOptions = ROLE_ORDER.map((role) => ({
    value: role,
    label: t(ROLE_LABEL_KEYS[role]),
    title: describeRole(role),
  }));

  return (
    <Panel
      title={t('tracks.title')}
      icon={<SlidersHorizontalIcon className="size-4" />}
    >
      <PanelSection>
        <PanelHint>{t('tracks.hint')}</PanelHint>
        {playedCount === 0 && (
          <PanelWarning>{t('tracks.noneSelected')}</PanelWarning>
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
                    isPreviewing ? t('tracks.stop') : t('tracks.preview')
                  }
                  title={isPreviewing ? t('tracks.stop') : t('tracks.preview')}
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
                {t('tracks.noteCount', { count: track.noteCount })} ·{' '}
                {pitchName(track.minPitch, true)}–
                {pitchName(track.maxPitch, true)} ·{' '}
                {t('tracks.channel', { channel: track.channel + 1 })}
              </div>

              {track.isDrum ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <DrumIcon className="size-3.5 shrink-0" />
                  {t('tracks.drums')}
                </p>
              ) : (
                <Segmented
                  fill
                  size="sm"
                  value={trackRoles[track.index] ?? 'off'}
                  onChange={(role) => setTrackRole(track.index, role)}
                  options={roleOptions}
                />
              )}
            </li>
          );
        })}
      </ul>

      {empty > 0 && (
        <PanelHint>{t('tracks.emptyTracks', { count: empty })}</PanelHint>
      )}
    </Panel>
  );
}

function trackLabel(track: TrackInfo): string {
  // Назви доріжок у реальних файлах здебільшого порожні — тоді єдина
  // змістовна підказка це GM-інструмент, а вже потім безлике «Доріжка N».
  if (track.name) return track.name;
  if (track.instrument !== '—') return track.instrument;
  return translate('tracks.trackName', { index: track.index + 1 });
}
