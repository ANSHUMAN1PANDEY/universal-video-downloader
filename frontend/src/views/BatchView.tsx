import React, { memo, useCallback, useMemo, useState } from 'react';
import { api } from '../api/client';
import { getPlatformInfo, isValidHttpUrl } from '../data/platforms';
import type { JobRecord, UserSettings } from '../types/uvd';
import { MascotEmpty, ScooterAnalyzingTrack, ScooterProgressTrack } from '../components/ScooterMascot';

const INITIAL_VISIBLE = 25;

const STATUS_PRIORITY: Record<string, number> = {
  downloading: 0,
  processing: 1,
  fetching_info: 2,
  queued: 3,
  paused: 4,
  failed: 5,
  cancelled: 6,
  completed: 7,
};

const BatchJobCard = memo(function BatchJobCard({
  item,
  busy,
  customMascotSrc,
  onAction,
}: {
  item: JobRecord;
  busy: boolean;
  customMascotSrc?: string | null;
  onAction: (jobId: string, action: 'pause' | 'resume' | 'cancel' | 'delete') => void;
}) {
  const p = getPlatformInfo(item.platform);
  const isActiveTransfer = ['fetching_info', 'downloading', 'processing'].includes(item.status);
  const isQueued = item.status === 'queued';
  const pct = Math.max(0, Math.min(100, Number(item.progress) || 0));

  return (
    <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 shadow-sm flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span dangerouslySetInnerHTML={{ __html: p.svg }} />
          <div className="min-w-0 flex-1">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              {item.title}
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {item.quality} · {item.format} · {item.status} ({pct.toFixed(1)}%) ·{' '}
              {item.speed_text} · ETA {item.eta_text}
            </p>
            {item.error_message && (
              <p className="font-body text-body-sm text-light-error dark:text-dark-error mt-0.5">
                {item.error_message}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {item.status === 'completed' && item.file_available !== false && (
            <a
              href={api.getDownloadFileUrl(item.id)}
              download={item.file_name || ''}
              className="px-3 py-1.5 rounded-DEFAULT bg-chart-emerald text-white font-label text-label-sm"
            >
              Download Again
            </a>
          )}
          {(isActiveTransfer || isQueued) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(item.id, 'pause')}
              className="px-3 py-1.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary disabled:opacity-50"
            >
              {busy ? 'Wait...' : 'Pause'}
            </button>
          )}
          {(item.status === 'paused' || item.status === 'failed' || item.status === 'cancelled') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(item.id, 'resume')}
              className="px-3 py-1.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
            >
              {busy ? 'Starting...' : item.status === 'paused' ? 'Resume' : 'Retry'}
            </button>
          )}
          {(isActiveTransfer || isQueued || item.status === 'paused') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(item.id, 'cancel')}
              className="px-3 py-1.5 rounded-DEFAULT bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm disabled:opacity-50"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(item.id, 'delete')}
            className="px-3 py-1.5 rounded-DEFAULT text-light-error dark:text-dark-error hover:bg-light-error-container/30 font-label text-label-sm disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      </div>

      {isActiveTransfer ? (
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
            className={`h-full rounded-full ${
              item.status === 'completed'
                ? 'bg-chart-emerald'
                : item.status === 'failed'
                  ? 'bg-light-error dark:bg-dark-error'
                  : 'bg-light-primary/60 dark:bg-dark-primary/60'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </article>
  );
});

export function BatchView({
  jobs,
  settings,
  onOpenTerms,
  onToast,
  onConfirm,
  customMascotSrc,
}: {
  jobs: JobRecord[];
  settings: UserSettings;
  onOpenTerms: () => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  onConfirm: (title: string, msg: string, action: () => void) => void;
  customMascotSrc?: string | null;
}) {
  const [textarea, setTextarea] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [batchFormat, setBatchFormat] = useState(settings.defaultFormat || 'MP4');
  const [batchQuality, setBatchQuality] = useState(settings.defaultQuality || '1080p');
  const [submitting, setSubmitting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const queueJobs = useMemo(() => {
    const filtered = jobs.filter(
      (j) =>
        ['queued', 'fetching_info', 'downloading', 'processing', 'paused', 'failed'].includes(j.status) ||
        j.mode === 'playlist_item',
    );
    return filtered.sort(
      (a, b) => (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9),
    );
  }, [jobs]);

  const completedBatchIds = useMemo(
    () =>
      queueJobs
        .filter((j) => j.status === 'completed' && j.file_available !== false)
        .map((j) => j.id),
    [queueJobs],
  );

  const queueSummary = useMemo(() => {
    let active = 0;
    let queued = 0;
    let completed = 0;
    for (const j of queueJobs) {
      if (['fetching_info', 'downloading', 'processing'].includes(j.status)) active += 1;
      else if (j.status === 'queued') queued += 1;
      else if (j.status === 'completed') completed += 1;
    }
    return { active, queued, completed };
  }, [queueJobs]);

  const visibleJobs = queueJobs.slice(0, visibleCount);
  const remainingCount = Math.max(0, queueJobs.length - visibleJobs.length);

  const handleJobAction = useCallback(
    async (jobId: string, action: 'pause' | 'resume' | 'cancel' | 'delete') => {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.add(jobId);
        return next;
      });
      try {
        if (action === 'pause') await api.pauseJob(jobId);
        else if (action === 'resume') await api.resumeJob(jobId);
        else if (action === 'cancel') await api.cancelJob(jobId);
        else await api.deleteJob(jobId);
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

  const handleAnalyzeAndAdd = async (startNow: boolean) => {
    if (!rightsConfirmed) {
      onToast('Tick the confirmation checkbox before queuing these URLs', 'warning');
      return;
    }
    const lines = textarea
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onToast('Paste at least one URL to queue', 'warning');
      return;
    }

    const invalid = lines.filter((l) => !isValidHttpUrl(l));
    if (invalid.length > 0) {
      onToast(`Invalid URL: ${invalid[0]}`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.analyzeBatchUrls({
        urls: lines,
        default_quality: batchQuality,
        default_format: batchFormat,
        skip_history: settings.privateMode,
        auto_start: startNow,
      });
      setTextarea('');
      setRightsConfirmed(false);
      onToast(`Added ${created.length} URL(s) to queue`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to queue batch URLs', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartAll = async () => {
    setBulkBusy(true);
    try {
      const res = await api.startAllJobs();
      onToast(
        res.started > 0 ? `Started ${res.started} queued job(s)` : 'No paused or queued jobs waiting',
        res.started > 0 ? 'success' : 'warning',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to start queue', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleClearQueue = () => {
    onConfirm(
      'Clear Finished & Failed Queue Items',
      'Remove completed, failed, and cancelled items from the queue?',
      async () => {
        await api.clearHistory();
        onToast('Cleared finished items from queue', 'success');
      },
    );
  };

  return (
    <section className="flex flex-col gap-gutter-lg">
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Batch URL Queue
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Paste multiple video or audio links (one per line) to inspect and download via the UVD worker pool
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={batchQuality}
              onChange={(e) => setBatchQuality(e.target.value)}
              aria-label="Batch quality"
              className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm py-2 px-3"
            >
              <option value="4K">4K</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
              <option value="480p">480p</option>
              <option value="360p">360p</option>
            </select>
            <select
              value={batchFormat}
              onChange={(e) => setBatchFormat(e.target.value)}
              aria-label="Batch format"
              className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm py-2 px-3"
            >
              <option value="MP4">MP4</option>
              <option value="WebM">WebM</option>
              <option value="MKV">MKV</option>
              <option value="MP3">MP3 (Audio)</option>
              <option value="M4A">M4A (Audio)</option>
            </select>
          </div>
        </div>

        <textarea
          rows={4}
          value={textarea}
          onChange={(e) => {
            setTextarea(e.target.value);
            setRightsConfirmed(false);
          }}
          placeholder={
            'https://www.youtube.com/watch?v=...\nhttps://vimeo.com/...\nhttps://soundcloud.com/...'
          }
          aria-label="Multiple video URLs"
          className="w-full rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3.5 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-light-primary"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              onChange={(e) => setRightsConfirmed(e.target.checked)}
              className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary shrink-0"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              I confirm I own these URLs or have permission from the rights holder.
            </span>
          </label>
          <button
            type="button"
            onClick={onOpenTerms}
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline shrink-0"
          >
            Terms &amp; Takedown Policy
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAnalyzeAndAdd(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                playlist_add
              </span>
              <span>{submitting ? 'Inspecting...' : 'Add to Queue'}</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAnalyzeAndAdd(true)}
              className="clay-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                playlist_add_check
              </span>
              <span>{submitting ? 'Starting...' : 'Analyze & Download All'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {completedBatchIds.length > 1 && (
              <a
                href={api.getZipDownloadUrl(completedBatchIds)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-DEFAULT bg-chart-emerald text-white font-label text-label-lg hover:opacity-90"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  folder_zip
                </span>
                <span>Download ZIP ({completedBatchIds.length})</span>
              </a>
            )}
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleStartAll}
              className="px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container disabled:opacity-50"
            >
              {bulkBusy ? 'Starting...' : 'Start All'}
            </button>
            <button
              type="button"
              onClick={handleClearQueue}
              className="px-4 py-2 rounded-DEFAULT text-light-error dark:text-dark-error hover:bg-light-error-container/40 font-label text-label-lg"
            >
              Clear Finished
            </button>
          </div>
        </div>

        {submitting && (
          <ScooterAnalyzingTrack
            title="Fetching real media streams for batch URLs..."
            subtitle="Inspecting each URL in parallel and queuing downloads"
            customMascotSrc={customMascotSrc}
          />
        )}
      </article>

      {/* Queue Summary Strip */}
      {queueJobs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
            Queue: {queueJobs.length} item(s) · {queueSummary.active} active · {queueSummary.queued} waiting · {queueSummary.completed} completed
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Running up to 3 downloads concurrently to keep UI fast
          </span>
        </div>
      )}

      {/* Queue List */}
      <div className="flex flex-col gap-3">
        {queueJobs.length === 0 ? (
          <div className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
            <MascotEmpty
              customMascotSrc={customMascotSrc}
              message="Batch queue is empty. Paste URLs above or queue a playlist to begin."
            />
          </div>
        ) : (
          <>
            {visibleJobs.map((item) => (
              <BatchJobCard
                key={item.id}
                item={item}
                busy={busyIds.has(item.id)}
                customMascotSrc={customMascotSrc}
                onAction={handleJobAction}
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
