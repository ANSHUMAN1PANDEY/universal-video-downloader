import React, { useMemo, useState } from 'react';
import { api } from '../api/client';
import { getPlatformInfo } from '../data/platforms';
import type { JobRecord } from '../types/uvd';
import { MascotEmpty } from '../components/ScooterMascot';

export function HistoryView({
  jobs,
  onAnalyzeInDownloader,
  onToast,
  onConfirm,
  customMascotSrc,
}: {
  jobs: JobRecord[];
  onAnalyzeInDownloader: (url: string) => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  onConfirm: (title: string, msg: string, action: () => void) => void;
  customMascotSrc?: string | null;
}) {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const historyItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((h) => {
      if (h.skip_history) return false;
      if (!['completed', 'failed', 'cancelled'].includes(h.status)) return false;
      if (q && !h.title.toLowerCase().includes(q)) return false;
      if (platformFilter !== 'all' && h.platform !== platformFilter) return false;
      if (statusFilter !== 'all' && h.status !== statusFilter) return false;
      return true;
    });
  }, [jobs, search, platformFilter, statusFilter]);

  return (
    <section className="flex flex-col gap-gutter-lg">
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          <span
            className="material-symbols-outlined text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by video title..."
            aria-label="Search download history"
            className="w-full bg-transparent border-none p-0 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:ring-0"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter by platform"
            className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface py-2 px-3"
          >
            <option value="all">All Platforms</option>
            <option value="youtube">YouTube</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="vimeo">Vimeo</option>
            <option value="x">X (Twitter)</option>
            <option value="reddit">Reddit</option>
            <option value="soundcloud">SoundCloud</option>
            <option value="web">Other Web</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface py-2 px-3"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            type="button"
            onClick={() =>
              onConfirm(
                'Clear All History',
                'This will permanently remove completed, failed, and cancelled items from Download History and disk.',
                async () => {
                  await api.clearHistory();
                  onToast('Download history cleared', 'success');
                },
              )
            }
            className="px-3.5 py-2 rounded-DEFAULT text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-error-container/30 font-label text-label-sm"
          >
            Clear History
          </button>
        </div>
      </article>

      {historyItems.length === 0 ? (
        <div className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          <MascotEmpty
            customMascotSrc={customMascotSrc}
            message="No history entries match your filters."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {historyItems.map((h) => {
            const p = getPlatformInfo(h.platform);
            const dateStr = h.created_at ? h.created_at.slice(0, 10) : '';
            return (
              <article
                key={h.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 shadow-sm flex gap-4 items-center"
              >
                {h.thumbnail ? (
                  <img
                    src={h.thumbnail}
                    alt={h.title}
                    className="w-24 h-16 rounded-md object-cover shrink-0 bg-light-surface-container"
                  />
                ) : (
                  <div className="w-24 h-16 rounded-md bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-lg text-light-on-surface-variant">
                      movie
                    </span>
                  </div>
                )}
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span dangerouslySetInnerHTML={{ __html: p.svg }} />
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {h.title}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {h.format} · {h.quality} · {h.file_size_text} · {dateStr} · {h.status}
                  </span>
                  <div className="flex items-center gap-3 pt-1">
                    {h.status === 'completed' && h.file_available !== false && (
                      <a
                        href={api.getDownloadFileUrl(h.id)}
                        className="font-label text-label-sm text-chart-emerald hover:underline"
                      >
                        Save File
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onAnalyzeInDownloader(h.url)}
                      className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Download Again
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm(
                          'Remove History Entry',
                          'Delete this item and its stored file from disk?',
                          async () => {
                            await api.deleteJob(h.id);
                            onToast('History entry removed', 'success');
                          },
                        )
                      }
                      className="font-label text-label-sm text-light-error dark:text-dark-error hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
