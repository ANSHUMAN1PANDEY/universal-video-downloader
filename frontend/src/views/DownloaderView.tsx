import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { detectPlatform, getPlatformInfo, isValidHttpUrl } from '../data/platforms';
import type {
  InspectResponse,
  JobRecord,
  PlanTier,
  PlaylistEntry,
  SessionPlanResponse,
  UserSettings,
} from '../types/uvd';
import { MascotAvatar, MascotEmpty, ScooterAnalyzingTrack, ScooterProgressTrack } from '../components/ScooterMascot';
import { PlaylistPanel } from '../components/PlaylistPanel';

const ALL_RESOLUTIONS = ['360p', '480p', '720p', '1080p', '4K'];

const PHASE_TEXT: Record<string, string> = {
  queued: 'Queued in worker pool...',
  resolving: 'Resolving media streams...',
  downloading_video: 'Downloading video stream...',
  downloading_audio: 'Downloading audio stream...',
  merging: 'Merging video + audio via FFmpeg...',
  extracting_audio: 'Extracting & encoding audio via FFmpeg...',
  paused: 'Paused',
  completed: 'Delivered by Universal Video Downloader!',
  failed: 'Download failed',
  cancelled: 'Cancelled',
};

export function DownloaderView({
  initialUrl,
  onClearInitialUrl,
  jobs,
  settings,
  planState,
  onOpenTerms,
  onOpenUpgrade,
  onToast,
  onNavigateToBatch,
  customMascotSrc,
}: {
  initialUrl: string | null;
  onClearInitialUrl: () => void;
  jobs: JobRecord[];
  settings: UserSettings;
  planState: SessionPlanResponse | null;
  onOpenTerms: () => void;
  onOpenUpgrade: (recommended: PlanTier, reason: string) => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  onNavigateToBatch: () => void;
  customMascotSrc?: string | null;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [alert, setAlert] = useState<{ type: 'error' | 'warning'; title: string; msg: string } | null>(null);
  const [inspected, setInspected] = useState<InspectResponse | null>(null);

  const [mode, setMode] = useState<'video' | 'audio' | 'playlist'>('video');
  const [selectedRes, setSelectedRes] = useState(settings.defaultQuality || '1080p');
  const [selectedFormat, setSelectedFormat] = useState(settings.defaultFormat || 'MP4');
  const [submitting, setSubmitting] = useState(false);
  const [trackedJobIds, setTrackedJobIds] = useState<string[]>([]);
  const [dismissedJobIds, setDismissedJobIds] = useState<Set<string>>(() => new Set());
  const prewarmedUrlsRef = useRef<Set<string>>(new Set());

  const detected = detectPlatform(urlInput);
  const audioOnly = mode === 'audio';

  // Show ALL active downloads + any jobs started from this view (so starting video #2 never hides video #1!)
  const visibleDownloads = useMemo(() => {
    const trackedSet = new Set(trackedJobIds);
    const list = jobs.filter((j) => {
      if (dismissedJobIds.has(j.id)) return false;
      const isActive = ['queued', 'fetching_info', 'downloading', 'processing', 'paused'].includes(j.status);
      return isActive || trackedSet.has(j.id);
    });
    return list;
  }, [jobs, trackedJobIds, dismissedJobIds]);

  // Background pre-warm URL inspection shortly after pasting so Analyze feels faster
  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || !isValidHttpUrl(clean) || analyzing) return;
    if (inspected?.url === clean || prewarmedUrlsRef.current.has(clean)) return;

    const timer = window.setTimeout(() => {
      prewarmedUrlsRef.current.add(clean);
      api.inspectUrl(clean, false).catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [urlInput, analyzing, inspected?.url]);

  const analyzeUrl = async (targetUrl: string, forcePlaylist = false) => {
    const clean = targetUrl.trim();
    setAlert(null);

    if (!isValidHttpUrl(clean)) {
      setAlert({
        type: 'error',
        title: 'Invalid URL detected',
        msg: 'Please enter a complete http:// or https:// media URL.',
      });
      onToast('Invalid URL format', 'error');
      return;
    }

    setAnalyzing(true);
    try {
      const data = await api.inspectUrl(clean, forcePlaylist);
      setInspected(data);

      if (data.is_playlist) {
        setMode('playlist');
      } else if (forcePlaylist) {
        setAlert({
          type: 'warning',
          title: 'Single video detected',
          msg: 'This URL points to a single video rather than a playlist.',
        });
      }

      if (data.duplicate_in_history && settings.warnDuplicate) {
        setAlert({
          type: 'warning',
          title: 'Duplicate URL detected',
          msg: 'This link was already downloaded previously. You can still download another resolution or format.',
        });
      }

      const availRes = data.available_resolutions;
      if (availRes.length > 0) {
        const preferred = availRes.includes(settings.defaultQuality)
          ? settings.defaultQuality
          : availRes[availRes.length - 1];
        setSelectedRes(preferred);
      }

      if (data.platform === 'soundcloud' || (!data.available_resolutions.length && data.audio_formats.length)) {
        setMode('audio');
        setSelectedFormat('MP3');
      } else if (!data.is_playlist) {
        setMode('video');
        const prefFmt = settings.defaultFormat;
        if (data.video_formats.includes(prefFmt)) {
          setSelectedFormat(prefFmt);
        } else if (data.video_formats.length > 0) {
          setSelectedFormat(data.video_formats[0]);
        }
      }

      onToast(
        data.is_playlist
          ? `Detected playlist with ${data.playlist_count} videos`
          : `Analyzed ${data.platform_name} media`,
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to inspect URL.';
      setAlert({
        type: 'error',
        title: 'Unable to inspect media URL',
        msg,
      });
      onToast(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (initialUrl) {
      setUrlInput(initialUrl);
      setRightsConfirmed(false);
      analyzeUrl(initialUrl, false);
      onClearInitialUrl();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  const handleModeChange = (nextMode: 'video' | 'audio' | 'playlist') => {
    setMode(nextMode);
    if (nextMode === 'audio') {
      if (!['MP3', 'M4A'].includes(selectedFormat)) {
        setSelectedFormat('MP3');
      }
    } else {
      const vfmts = inspected?.video_formats?.length ? inspected.video_formats : ['MP4', 'WebM', 'MKV'];
      if (!vfmts.includes(selectedFormat)) {
        setSelectedFormat(vfmts[0]);
      }
      if (nextMode === 'playlist' && inspected && !inspected.is_playlist) {
        analyzeUrl(inspected.url, true);
      }
    }
  };

  const ensureRightsConfirmed = () => {
    if (rightsConfirmed) return true;
    setAlert({
      type: 'warning',
      title: 'Authorization confirmation required',
      msg: 'Please tick the confirmation checkbox below the URL bar for this link before downloading.',
    });
    onToast('Tick the confirmation checkbox for this link before downloading', 'warning');
    return false;
  };

  const handleStartSingleDownload = async (autoStart = true) => {
    if (!inspected) return;
    if (!ensureRightsConfirmed()) return;
    setSubmitting(true);
    try {
      const job = await api.createJob({
        url: inspected.url,
        mode: audioOnly ? 'audio' : 'video',
        resolution: audioOnly ? null : selectedRes,
        format: selectedFormat,
        title: inspected.title,
        creator: inspected.creator,
        thumbnail: inspected.thumbnail,
        duration_text: inspected.duration_text,
        platform: inspected.platform,
        skip_history: settings.privateMode,
        auto_start: autoStart,
        estimated_size_bytes: selectedSizeBytes || null,
        duration_seconds: inspected.duration_seconds || null,
      });
      if (autoStart) {
        setTrackedJobIds((prev) => (prev.includes(job.id) ? prev : [job.id, ...prev]));
        onToast('Download started — tracking live progress', 'success');
      } else {
        onToast('Added to Batch Queue', 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create download job', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPlaylistItems = async (entries: PlaylistEntry[]) => {
    if (!inspected || entries.length === 0) return;
    if (!ensureRightsConfirmed()) return;
    setSubmitting(true);
    try {
      await api.createBatchJobs(
        entries.map((entry) => ({
          url: entry.url,
          mode: audioOnly ? 'audio' : 'playlist_item',
          resolution: audioOnly ? null : selectedRes,
          format: selectedFormat,
          title: entry.title,
          creator: entry.creator || inspected.creator,
          thumbnail: entry.thumbnail || inspected.thumbnail,
          duration_text: entry.duration_text,
          platform: inspected.platform,
          skip_history: settings.privateMode,
        })),
        true,
      );
      onToast(`Queued ${entries.length} playlist video(s) for download!`, 'success');
      onNavigateToBatch();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to queue playlist items', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSinglePlaylistEntry = async (entry: PlaylistEntry) => {
    if (!inspected) return;
    if (!ensureRightsConfirmed()) return;
    setSubmitting(true);
    try {
      const job = await api.createJob({
        url: entry.url,
        mode: audioOnly ? 'audio' : 'playlist_item',
        resolution: audioOnly ? null : selectedRes,
        format: selectedFormat,
        title: entry.title,
        creator: entry.creator || inspected.creator,
        thumbnail: entry.thumbnail || inspected.thumbnail,
        duration_text: entry.duration_text,
        platform: inspected.platform,
        skip_history: settings.privateMode,
        auto_start: true,
      });
      setTrackedJobIds((prev) => (prev.includes(job.id) ? prev : [job.id, ...prev]));
      onToast(`Started "${entry.title}"`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to start playlist item', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text);
        setRightsConfirmed(false);
        onToast('Pasted URL from clipboard', 'success');
      }
    } catch {
      onToast('Clipboard access blocked by browser — paste with Ctrl+V', 'warning');
    }
  };

  const platformInfo = inspected ? getPlatformInfo(inspected.platform) : null;
  const formatOptions = audioOnly
    ? inspected?.audio_formats || ['MP3', 'M4A']
    : inspected?.video_formats?.length
      ? inspected.video_formats
      : ['MP4', 'WebM', 'MKV'];

  const estimatedSize = inspected
    ? audioOnly
      ? inspected.size_estimates[selectedFormat] || 'Variable'
      : inspected.size_estimates[selectedRes] || 'Variable'
    : '--';

  const selectedSizeBytes = inspected
    ? audioOnly
      ? inspected.size_estimates_bytes?.[selectedFormat]
      : inspected.size_estimates_bytes?.[selectedRes]
    : undefined;

  const planLimits = planState?.limits;
  const overSize = Boolean(
    selectedSizeBytes && planLimits && selectedSizeBytes > planLimits.max_file_size_bytes,
  );
  const overPlaylist = Boolean(
    inspected?.is_playlist &&
      planLimits &&
      inspected.playlist_count > planLimits.max_playlist_items,
  );
  const planBlocked = !inspected?.is_playlist && overSize;

  let upgradeTier: PlanTier = 'pro';
  const proPlan = planState?.all_plans?.find((p) => p.id === 'pro');
  const proMaxBytes = proPlan?.max_file_size_bytes || 3 * 1024 * 1024 * 1024;
  const proMaxPlaylist = proPlan?.max_playlist_items || 15;
  if (
    (selectedSizeBytes && selectedSizeBytes > proMaxBytes) ||
    (inspected?.is_playlist && inspected.playlist_count > proMaxPlaylist)
  ) {
    upgradeTier = 'ultra';
  }

  const upgradeReasons: string[] = [];
  if (overSize && planLimits) {
    upgradeReasons.push(
      `Estimated size (${estimatedSize}) exceeds your ${planLimits.name} limit (${planLimits.max_file_size_label})`,
    );
  }
  if (overPlaylist && planLimits && inspected) {
    upgradeReasons.push(
      `Playlist (${inspected.playlist_count} videos) exceeds your ${planLimits.name} limit (${planLimits.max_playlist_items} videos)`,
    );
  }
  const upgradeReasonText = upgradeReasons.join(' · ');

  return (
    <section className="flex flex-col gap-gutter-lg">
      {/* URL Input & Validation Card */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Analyze &amp; Download Media
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inspect real resolutions, extract MP3/M4A audio, or detect playlists automatically
            </p>
          </div>
          {detected && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <span dangerouslySetInnerHTML={{ __html: detected.svg }} />
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                {detected.name}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-gutter-sm">
          <div className="flex-1 flex items-center gap-gutter-sm px-4 py-3 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-dark-primary">
            <span className="shrink-0 flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {detected ? (
                <span dangerouslySetInnerHTML={{ __html: detected.svg }} />
              ) : (
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  link
                </span>
              )}
            </span>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setRightsConfirmed(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') analyzeUrl(urlInput, false);
              }}
              placeholder="Paste video, audio, or playlist URL (e.g. https://www.youtube.com/watch?v=...)"
              aria-label="Video URL"
              className="w-full bg-transparent border-none p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:ring-0"
            />
            <button
              type="button"
              onClick={handlePaste}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                content_paste
              </span>
              <span>Paste</span>
            </button>
            {urlInput && (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  setRightsConfirmed(false);
                  setAlert(null);
                }}
                aria-label="Clear URL"
                className="shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={analyzing}
            onClick={() => analyzeUrl(urlInput, false)}
            className="clay-btn-primary shrink-0 inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
          >
            <span
              className={`material-symbols-outlined text-title-md ${analyzing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              {analyzing ? 'progress_activity' : 'manage_search'}
            </span>
            <span>{analyzing ? 'Analyzing...' : 'Analyze URL'}</span>
          </button>
        </div>

        {/* Per-link Authorized Content Attestation & Terms Link */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              onChange={(e) => {
                setRightsConfirmed(e.target.checked);
                if (e.target.checked && alert?.title === 'Authorization confirmation required') {
                  setAlert(null);
                }
              }}
              className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary shrink-0"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              I confirm I own this media or have permission from the rights holder (Personal / Authorized Media Only).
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

        {/* Inline Alert Banner */}
        {alert && (
          <div
            role="alert"
            className={`rounded-md p-4 border flex items-start gap-3 ${
              alert.type === 'error'
                ? 'bg-light-error-container text-light-on-error-container border-light-error dark:bg-dark-error-container dark:text-dark-on-error-container dark:border-dark-error'
                : 'bg-light-surface-container text-light-on-surface border-chart-amber dark:bg-dark-surface-container dark:text-dark-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
              {alert.type === 'error' ? 'error' : 'warning'}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-title text-title-md">{alert.title}</p>
              <p className="font-body text-body-sm mt-0.5">{alert.msg}</p>
            </div>
          </div>
        )}

        {/* Scooter Mascot Running Progress Bar State */}
        {analyzing && (
          <ScooterAnalyzingTrack
            title="Fetching real media streams..."
            subtitle="Universal Video Downloader is inspecting resolutions, audio tracks, and playlist entries"
            customMascotSrc={customMascotSrc}
          />
        )}
      </article>

      {/* Preview & Format Selector */}
      {!inspected ? (
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm">
          <MascotEmpty
            customMascotSrc={customMascotSrc}
            message="Paste any supported video, audio, or playlist URL above and click Analyze URL to inspect real formats."
          />
        </article>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Media Metadata Card (5 cols) */}
            <article className="lg:col-span-5 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-md flex flex-col gap-gutter-md">
              <div className="relative rounded-lg overflow-hidden bg-light-surface-container dark:bg-dark-surface-container aspect-video flex items-center justify-center">
                {inspected.thumbnail ? (
                  <img
                    src={inspected.thumbnail}
                    alt={inspected.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-display-lg text-light-on-surface-variant">
                    movie
                  </span>
                )}
                <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-sm bg-light-inverse-surface/90 text-light-inverse-on-surface font-mono text-mono-sm tabular-nums">
                  {inspected.duration_text}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  {platformInfo && (
                    <span className="inline-flex items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span dangerouslySetInnerHTML={{ __html: platformInfo.svg }} />
                      <span>{inspected.platform_name}</span>
                    </span>
                  )}
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {inspected.creator}
                  </span>
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {inspected.is_playlist
                    ? `${inspected.playlist_title || inspected.title} (${inspected.playlist_count} videos)`
                    : inspected.title}
                </h3>
              </div>
            </article>

            {/* Quality, Format & Live Progress Card (7 cols) */}
            <article className="lg:col-span-7 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-md flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Export Options
                  </h3>
                  {/* Video / Audio / Playlist Mode Pills */}
                  <div
                    className="inline-flex items-center rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5 border border-light-outline-variant dark:border-dark-outline-variant"
                    role="group"
                    aria-label="Download mode"
                  >
                    {(['video', 'audio', 'playlist'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleModeChange(m)}
                        className={
                          mode === m
                            ? 'px-2.5 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface shadow-sm font-label text-label-sm capitalize'
                            : 'px-2.5 py-1 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm capitalize'
                        }
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audioOnly}
                    onChange={(e) => handleModeChange(e.target.checked ? 'audio' : inspected.is_playlist ? 'playlist' : 'video')}
                    className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Audio-only extraction
                  </span>
                </label>
              </div>

              {/* Resolution Pills */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Available Video Resolutions
                </span>
                <div className="flex flex-wrap gap-2">
                  {ALL_RESOLUTIONS.map((r) => {
                    const avail = inspected.available_resolutions.includes(r);
                    const active = selectedRes === r && !audioOnly;
                    if (!avail) {
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled
                          className="px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-label text-label-sm text-light-on-surface-variant/40 dark:text-dark-on-surface-variant/40 line-through cursor-not-allowed"
                        >
                          {r}
                        </button>
                      );
                    }
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          if (audioOnly) setMode(inspected.is_playlist ? 'playlist' : 'video');
                          setSelectedRes(r);
                        }}
                        className={`px-3.5 py-2 rounded-DEFAULT border font-label text-label-sm transition-colors ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary'
                        }`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Container Format */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {audioOnly ? 'Audio Format' : 'Container Format'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {formatOptions.map((fmt) => {
                    const active = selectedFormat === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setSelectedFormat(fmt)}
                        className={`px-3.5 py-2 rounded-DEFAULT border font-label text-label-sm transition-colors ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary'
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plan Upgrade Prompt when > 2 GB / > 30 min / over plan cap */}
              {(planBlocked || overPlaylist) && (
                <div className="rounded-lg p-4 bg-chart-amber/10 dark:bg-chart-amber/15 border border-chart-amber/50 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="material-symbols-outlined text-title-lg text-chart-amber shrink-0" aria-hidden="true">
                      workspace_premium
                    </span>
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {upgradeTier === 'ultra' ? 'Ultra Plan Required (5 GB / 3h Retention)' : 'Pro Plan Recommended (3 GB / 1h Retention)'}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {upgradeReasonText}. Lower the resolution or upgrade your plan to unlock.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenUpgrade(upgradeTier, upgradeReasonText)}
                    className="clay-btn-primary shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-DEFAULT font-label text-label-sm"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      upgrade
                    </span>
                    <span>View {upgradeTier === 'ultra' ? 'Ultra' : 'Pro'} Plan &amp; Bill</span>
                  </button>
                </div>
              )}

              {/* Estimated Size & Primary Download Actions (for single item) */}
              {!inspected.is_playlist && (
                <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                      Estimated File Size
                    </span>
                    <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {estimatedSize}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      disabled={submitting || planBlocked}
                      onClick={() => handleStartSingleDownload(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        playlist_add
                      </span>
                      <span>Add to Batch</span>
                    </button>
                    {planBlocked ? (
                      <button
                        type="button"
                        onClick={() => onOpenUpgrade(upgradeTier, upgradeReasonText)}
                        className="clay-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-DEFAULT font-label text-label-lg"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          workspace_premium
                        </span>
                        <span>Upgrade to {upgradeTier === 'ultra' ? 'Ultra' : 'Pro'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleStartSingleDownload(true)}
                        className="clay-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 transition-colors"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          download
                        </span>
                        <span>Download Now</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Real-Time Animated Scooter Delivery Progress Panels (all active & recent downloads stay visible) */}
              {visibleDownloads.length > 0 && (
                <div className="flex flex-col gap-3">
                  {visibleDownloads.map((jobItem) => (
                    <div
                      key={jobItem.id}
                      className="rounded-lg p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {jobItem.title}
                          </p>
                          <span
                            className={`font-label text-label-sm ${
                              jobItem.status === 'failed'
                                ? 'text-light-error dark:text-dark-error'
                                : jobItem.status === 'completed'
                                  ? 'text-chart-emerald'
                                  : 'text-light-primary dark:text-dark-primary'
                            }`}
                          >
                            {jobItem.quality} · {jobItem.format} · {PHASE_TEXT[jobItem.phase] || jobItem.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {jobItem.speed_text} · {jobItem.eta_text}
                          </span>
                          {['completed', 'failed', 'cancelled'].includes(jobItem.status) && (
                            <button
                              type="button"
                              aria-label="Hide completed download card"
                              onClick={() =>
                                setDismissedJobIds((prev) => {
                                  const next = new Set(prev);
                                  next.add(jobItem.id);
                                  return next;
                                })
                              }
                              className="w-6 h-6 rounded-sm flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                close
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      <ScooterProgressTrack
                        progress={jobItem.progress}
                        status={jobItem.status}
                        speedBytesPerSec={jobItem.speed_bytes_per_sec}
                        size="md"
                        customMascotSrc={customMascotSrc}
                      />

                      {jobItem.status === 'failed' && jobItem.error_message && (
                        <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                          {jobItem.error_message}
                        </p>
                      )}

                      {jobItem.status === 'completed' && (
                        <div className="rounded-md p-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-chart-emerald/40 flex items-center gap-3">
                          <MascotAvatar
                            customSrc={customMascotSrc}
                            className="w-10 h-10 rounded-md object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              Saved to Device &amp; My Downloads!
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {jobItem.file_name} ({jobItem.file_size_text})
                            </p>
                          </div>
                          {jobItem.file_available !== false && (
                            <a
                              href={api.getDownloadFileUrl(jobItem.id)}
                              download={jobItem.file_name || ''}
                              className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-DEFAULT bg-chart-emerald text-white font-label text-label-sm hover:opacity-90"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                download
                              </span>
                              <span>Download Again</span>
                            </a>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {jobItem.progress.toFixed(1)}%
                        </span>
                        <div className="flex items-center gap-2">
                          {(jobItem.status === 'downloading' || jobItem.status === 'queued') && (
                            <button
                              type="button"
                              onClick={() => api.pauseJob(jobItem.id)}
                              className="px-3 py-1 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
                            >
                              Pause
                            </button>
                          )}
                          {jobItem.status === 'paused' && (
                            <button
                              type="button"
                              onClick={() => api.resumeJob(jobItem.id)}
                              className="px-3 py-1 rounded-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                            >
                              Resume
                            </button>
                          )}
                          {['queued', 'fetching_info', 'downloading', 'processing', 'paused'].includes(
                            jobItem.status,
                          ) && (
                            <button
                              type="button"
                              onClick={() => api.cancelJob(jobItem.id)}
                              className="px-3 py-1 rounded-sm bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm"
                            >
                              Cancel
                            </button>
                          )}
                          {['failed', 'cancelled'].includes(jobItem.status) && (
                            <button
                              type="button"
                              onClick={() => api.resumeJob(jobItem.id)}
                              className="px-3 py-1 rounded-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>

          {/* Playlist Items Panel when playlist is detected */}
          {inspected.is_playlist && inspected.playlist_items.length > 0 && (
            <PlaylistPanel
              inspected={inspected}
              selectedResolution={selectedRes}
              selectedFormat={selectedFormat}
              audioOnly={audioOnly}
              onDownloadSelected={handleDownloadPlaylistItems}
              onDownloadSingleItem={handleDownloadSinglePlaylistEntry}
              submitting={submitting}
            />
          )}
        </>
      )}
    </section>
  );
}
