import { useRef, useState } from 'react';
import {
  DownloadIcon,
  FileMusicIcon,
  PianoIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useT } from '../i18n/useT.ts';
import { useStore } from '../state/ui-store.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { LanguageSelect } from './LanguageSelect.tsx';
import { exportLibrary, importLibrary } from '../storage/db.ts';

export function LibraryScreen() {
  const t = useT();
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
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4">
        <PianoIcon className="size-5 text-muted-foreground" />
        <strong className="font-heading text-base font-semibold">
          {t('app.name')}
        </strong>
        <div className="flex-1" />
        <InputGroup className="w-56">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={t('library.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </InputGroup>
        <LanguageSelect />
        <Button onClick={() => fileRef.current?.click()}>
          <PlusIcon />
          {t('library.addMidi')}
        </Button>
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

      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
          <div
            className={cn(
              'rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground transition-colors',
              dragOver && 'border-ring bg-ring/5 text-foreground',
            )}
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
            <UploadIcon className="mx-auto mb-2 size-5" />
            {t('library.dropZone')}
          </div>

          {status && (
            <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              {status}
            </p>
          )}

          {filtered.length === 0 ? (
            <Empty className="border py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileMusicIcon />
                </EmptyMedia>
                <EmptyTitle>{t('library.emptyTitle')}</EmptyTitle>
                <EmptyDescription>
                  {library.length === 0
                    ? t('library.emptyLibrary')
                    : t('library.emptyQuery')}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-1">
              {filtered.map((song) => (
                <li key={song.id}>
                  <Item
                    variant="outline"
                    className="group relative border-transparent hover:bg-muted/60"
                  >
                    <ItemMedia variant="icon">
                      <FileMusicIcon className="text-muted-foreground" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        <button
                          className="text-left outline-none after:absolute after:inset-0 focus-visible:underline"
                          onClick={() => void openSong(song.id)}
                        >
                          {song.title}
                        </button>
                      </ItemTitle>
                    </ItemContent>
                    <ItemActions className="relative z-10">
                      <span className="mono text-muted-foreground">
                        {formatDuration(song.durationSec)}
                      </span>
                      {song.source === 'builtin' && (
                        <Badge variant="secondary">
                          {t('library.demoBadge')}
                        </Badge>
                      )}
                      {song.source === 'upload' && (
                        <ConfirmDialog
                          title={t('library.deleteTitle')}
                          description={t('library.deleteDescription', {
                            title: song.title,
                          })}
                          confirmLabel={t('common.delete')}
                          onConfirm={() => void removeSong(song.id)}
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t('library.deleteAria', {
                                title: song.title,
                              })}
                              className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                            >
                              <TrashIcon />
                            </Button>
                          }
                        />
                      )}
                    </ItemActions>
                  </Item>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>

      <footer className="flex shrink-0 items-center gap-2 border-t bg-card px-4 py-3">
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            const json = await exportLibrary();
            const url = URL.createObjectURL(
              new Blob([json], { type: 'application/json' }),
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'synth-veiag-library.json';
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          <DownloadIcon />
          {t('library.export')}
        </Button>
        {/* Файловий інпут вимагає саме <label>, тому тут стилі, а не <Button>. */}
        <label
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'cursor-pointer',
          )}
        >
          <UploadIcon />
          {t('library.import')}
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
