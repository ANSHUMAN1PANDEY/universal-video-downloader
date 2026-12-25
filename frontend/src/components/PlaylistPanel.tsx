import React, { memo, useCallback, useMemo, useState } from 'react';
import type { InspectResponse, PlaylistEntry } from '../types/uvd';
import { getPlatformInfo } from '../data/platforms';

const PlaylistRow = memo(function PlaylistRow({
  entry,
  checked,
  submitting,
  onToggle,
  onDownloadSingle,
}: {
  entry: PlaylistEntry;
  checked: boolean;
  submitting: boolean;
  onToggle: (id: string) => void;
  onDownloadSingle: (entry: PlaylistEntry) => Promise<void>;
}) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors">
      <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => onToggle(entry.id)}
          className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary shrink-0"
        />
        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant w-6 text-right shrink-0">
          {entry.index}
        </span>
        {entry.thumbnail ? (
          <img
            src={entry.thumbnail}
            alt={entry.title}
            loading="lazy"
            decoding="async"
            className="w-16 h-10 rounded-sm object-cover shrink-0 bg-light-surface-container dark:bg-dark-surface-container"
          />
        ) : (
          <div className="w-16 h-10 rounded-sm bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md text-light-on-surface-variant">
              movie
            </span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {entry.title}
          </p>
          <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            {entry.duration_text}
            {entry.creator ? ` · ${entry.creator}` : ''}
          </p>
        </div>
      </label>

      <button
        type="button"
        disabled={submitting}
        onClick={() => onDownloadSingle(entry)}
        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary disabled:opacity-50 transition-colors"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          download
        </span>
        <span>Download</span>
      </button>
    </div>
  );
});

export function PlaylistPanel({
  inspected,
  selectedResolution,
  selectedFormat,
  audioOnly,
  onDownloadSelected,
  onDownloadSingleItem,
  submitting,
}: {
  inspected: InspectResponse;
  selectedResolution: string;
  selectedFormat: string;
  audioOnly: boolean;
  onDownloadSelected: (entries: PlaylistEntry[]) => Promise<void>;
  onDownloadSingleItem: (entry: PlaylistEntry) => Promise<void>;
  submitting: boolean;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(inspected.playlist_items.map((item) => item.id)),
  );
  const [filterQuery, setFilterQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return inspected.playlist_items;
    return inspected.playlist_items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.creator || '').toLowerCase().includes(q),
    );
  }, [inspected.playlist_items, filterQuery]);

  const allSelected =
    inspected.playlist_items.length > 0 &&
    selectedIds.size === inspected.playlist_items.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(inspected.playlist_items.map((i) => i.id)));
    }
  };

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectedEntries = inspected.playlist_items.filter((i) => selectedIds.has(i.id));
  const platform = getPlatformInfo(inspected.platform);

  return (
    <article className="bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-md flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="shrink-0"
            dangerouslySetInnerHTML={{ __html: platform.svg }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                {inspected.playlist_title || inspected.title}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                {inspected.playlist_count} videos
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Queue format: {audioOnly ? 'Audio Only' : selectedResolution} · {selectedFormat}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAll}
            className="px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary transition-colors"
          >
            {allSelected ? 'Deselect All' : 'Select All'}
          </button>
          <button
            type="button"
            disabled={submitting || selectedEntries.length === 0}
            onClick={() => onDownloadSelected(selectedEntries)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download
            </span>
            <span>
              {submitting
                ? 'Queuing Playlist...'
                : selectedEntries.length === inspected.playlist_items.length
                  ? `Download Entire Playlist (${selectedEntries.length})`
                  : `Download Selected (${selectedEntries.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Filter inside playlist */}
      <div className="flex items-center gap-2 px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
        <span
          className="material-symbols-outlined text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder="Filter videos in this playlist..."
          className="w-full bg-transparent border-none p-0 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:ring-0"
        />
      </div>

      {/* Playlist Video List */}
      <div className="max-h-96 overflow-y-auto divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border border-light-outline-variant/70 dark:border-dark-outline-variant/70 rounded-lg">
        {filteredItems.map((entry) => (
          <PlaylistRow
            key={`${entry.index}-${entry.id}`}
            entry={entry}
            checked={selectedIds.has(entry.id)}
            submitting={submitting}
            onToggle={toggleOne}
            onDownloadSingle={onDownloadSingleItem}
          />
        ))}
      </div>
    </article>
  );
}
