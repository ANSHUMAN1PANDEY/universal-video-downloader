import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { getPlatformInfo } from '../data/platforms';
import type { JobRecord, SessionPlanResponse, StatsSummary } from '../types/uvd';
import { MascotEmpty, ScooterProgressTrack } from '../components/ScooterMascot';

export type DownloadsTabKind = 'Completed' | 'Processing' | 'Failed';

const INITIAL_VISIBLE = 25;

const DownloadRowCard = memo(function DownloadRowCard({
  item,
  tab,
  busy,
  customMascotSrc,
  onAction,
}: {
  item: JobRecord;
  tab: DownloadsTabKind;
  busy: boolean;
  customMascotSrc?: string | null;
  onAction: (jobId: string, action: 'pause' | 'resume' | 'cancel') => void;
}) {
  const p = getPlatformInfo(item.platform);
  const isActivelyDownloading = ['fetching_info', 'downloading', 'processing'].includes(item.status);
  const pct = Math.max(0, Math.min(100, Number(item.progress) || 0));

  return (
    <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 shadow-sm flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {item.thumbnail ? (
            <img
              src={item.thumbnail}
              alt={item.title}
              loading="lazy"
              decoding="async"
              className="w-16 h-11 rounded-sm object-cover shrink-0 bg-light-surface-container"
            />
          ) : (
            <div className="w-16 h-11 rounded-sm bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant">
                movie
              </span>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span dangerouslySetInnerHTML={{ __html: p.svg }} />
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {item.title}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {item.format} · {item.quality} ·{' '}
              {tab === 'Completed'
                ? item.file_size_text
                : tab === 'Processing'
                  ? `${item.status} (${pct.toFixed(1)}%) · ${item.speed_text} · ETA ${item.eta_text}`
                  : item.error_message || item.status}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'Completed' && item.file_available !== false && (
            <>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-chart-emerald/15 text-chart-emerald font-label text-label-sm">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  check_circle
                </span>
                <span>Saved to Device</span>
              </span>
              <a
                href={api.getDownloadFileUrl(item.id)}
                download={item.file_name || ''}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-DEFAULT bg-chart-emerald text-white font-label text-label-sm hover:opacity-90"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  download
                </span>
                <span>Download Again</span>
              </a>
            </>
          )}
          {tab === 'Completed' && item.file_available === false && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(item.id, 'resume')}
              className="px-3.5 py-1.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-50"
            >
              {busy ? 'Wait...' : 'Re-fetch'}
            </button>
          )}
          {tab === 'Processing' && (
            <>
              {item.status === 'paused' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction(item.id, 'resume')}
                  className="px-3.5 py-1.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
                >
                  {busy ? 'Wait...' : 'Resume'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction(item.id, 'pause')}
                  className="px-3.5 py-1.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-50"
                >
                  {busy ? 'Wait...' : 'Pause'}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction(item.id, 'cancel')}
                className="px-3.5 py-1.5 rounded-DEFAULT bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm disabled:opacity-50"
              >
                Cancel
              </button>
            </>
          )}
          {tab === 'Failed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(item.id, 'resume')}
              className="px-3.5 py-1.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
            >
              {busy ? 'Wait...' : 'Retry'}
            </button>
          )}
        </div>
      </div>
      {tab === 'Processing' && (
        isActivelyDownloading ? (
          <ScooterProgressTrack
            progress={item.progress}
            status={item.status}
            speedBytesPerSec={item.speed_bytes_per_sec}
            size="sm"
            customMascotSrc={customMascotSrc}
          />
        ) : (
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary/60 dark:bg-dark-primary/60"
              style={{ width: `${pct}%` }}
            />
          </div>
        )
      )}
    </article>
  );
});

export function MyDownloadsView({
  jobs,
  initialTab = 'Completed',
  stats,
  planState,
  onNavigatePricing,
  onToast,
  customMascotSrc,
}: {
  jobs: JobRecord[];
  initialTab?: DownloadsTabKind;
  stats?: StatsSummary;
  planState?: SessionPlanResponse | null;
  onNavigatePricing?: () => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  customMascotSrc?: string | null;
}) {
  const [tab, setTab] = useState<DownloadsTabKind>(initialTab);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  useEffect(() => {
    setTab(initialTab);
    setVisibleCount(INITIAL_VISIBLE);
  }, [initialTab]);

  const items = useMemo(() => {
    const filtered = jobs.filter((job) => {
      if (tab === 'Completed') return job.status === 'completed';
      if (tab === 'Processing') {
        return ['queued', 'fetching_info', 'downloading', 'processing', 'paused'].includes(job.status);
      }
      return job.status === 'failed' || job.status === 'cancelled';
    });
    if (tab === 'Processing') {
      const order: Record<string, number> = {
        downloading: 0,
        processing: 1,
        fetching_info: 2,
        queued: 3,
        paused: 4,
      };
      return [...filtered].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
    }
    return filtered;
  }, [jobs, tab]);

  const completedIds = useMemo(
    () => jobs.filter((j) => j.status === 'completed' && j.file_available !== false).map((j) => j.id),
    [jobs],
  );

  const visibleItems = items.slice(0, visibleCount);
  const remainingCount = Math.max(0, items.length - visibleItems.length);

  const handleAction = useCallback(
    async (jobId: string, action: 'pause' | 'resume' | 'cancel') => {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.add(jobId);
        return next;
      });
      try {
        if (action === 'pause') await api.pauseJob(jobId);
        else if (action === 'cancel') await api.cancelJob(jobId);
        else {
          await api.resumeJob(jobId);
          onToast('Re-queued download', 'success');
        }
      } catch (err) {
        onToast(err instanceof Error ? err.message : `Failed to ${action} job`, 'error');
      } finally {
        setBusyIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
      }
    },
    [onToast],
  );

  return (
    <section className="flex flex-col gap-gutter-lg">
      {stats && (
        <div className="rounded-xl p-4 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-title-lg text-light-primary dark:text-dark-primary" aria-hidden="true">
              cloud_done
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Storage: {stats.storage_text}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-mono text-mono-sm uppercase">
                  {planState?.limits?.name || 'Free'} Plan
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {planState?.limits
                  ? `${planState.limits.max_file_size_label} max file · ${planState.limits.retention_label} retention`
                  : '2 GB max file · 30 min retention'}
              </p>
            </div>
          </div>
          {onNavigatePricing && (
            <button
              type="button"
              onClick={onNavigatePricing}
              className="clay-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                workspace_premium
              </span>
              <span>{(planState?.active_plan || 'free') === 'free' ? 'Upgrade Plan' : 'Manage Plan'}</span>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div
          className="inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low p-1 border border-light-outline-variant dark:border-dark-outline-variant"
          role="tablist"
        >
          {(['Completed', 'Processing', 'Failed'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(t);
                  setVisibleCount(INITIAL_VISIBLE);
                }}
                className={
                  active
                    ? 'px-4 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm font-label text-label-lg'
                    : 'px-4 py-1.5 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg'
                }
              >
                {t}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {tab === 'Completed' && completedIds.length > 1 && (
            <a
              href={api.getZipDownloadUrl(completedIds)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                folder_zip
              </span>
              <span>Download All (.zip)</span>
            </a>
          )}
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {items.length} {tab.toLowerCase()} item(s)
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {items.length === 0 ? (
          <div className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
            <MascotEmpty
              customMascotSrc={customMascotSrc}
              message={`No ${tab.toLowerCase()} downloads.`}
            />
          </div>
        ) : (
          <>
            {visibleItems.map((item) => (
              <DownloadRowCard
                key={item.id}
                item={item}
                tab={tab}
                busy={busyIds.has(item.id)}
                customMascotSrc={customMascotSrc}
                onAction={handleAction}
              />
            ))}
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + INITIAL_VISIBLE)}
                className="self-center px-5 py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary transition-colors"
              >
                Show {Math.min(INITIAL_VISIBLE, remainingCount)} More ({remainingCount} remaining)
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
