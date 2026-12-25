import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { detectPlatform, getPlatformInfo, isValidHttpUrl, PLATFORMS } from '../data/platforms';
import type { JobRecord, StatsSummary, ViewId } from '../types/uvd';
import { MascotEmpty, ScooterProgressTrack } from '../components/ScooterMascot';

const PHASE_LABEL: Record<string, string> = {
  queued: 'Queued',
  resolving: 'Resolving stream...',
  downloading_video: 'Downloading video...',
  downloading_audio: 'Downloading audio...',
  merging: 'Merging streams...',
  extracting_audio: 'Extracting audio...',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function DashboardView({
  jobs,
  stats,
  onNavigate,
  onOpenDownloadsTab,
  onOpenTerms,
  onAnalyzeInDownloader,
  onToast,
  customMascotSrc,
}: {
  jobs: JobRecord[];
  stats: StatsSummary;
  onNavigate: (view: ViewId) => void;
  onOpenDownloadsTab?: (tab: 'Completed' | 'Processing' | 'Failed') => void;
  onOpenTerms?: () => void;
  onAnalyzeInDownloader: (url: string) => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  customMascotSrc?: string | null;
}) {
  const [urlInput, setUrlInput] = useState('');
  const prewarmedRef = useRef<Set<string>>(new Set());
  const detected = detectPlatform(urlInput);

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || !isValidHttpUrl(clean) || prewarmedRef.current.has(clean)) return;
    const timer = window.setTimeout(() => {
      prewarmedRef.current.add(clean);
      api.inspectUrl(clean, false).catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [urlInput]);

  const activeJobs = jobs.filter((j) =>
    ['queued', 'fetching_info', 'downloading', 'processing', 'paused'].includes(j.status),
  );
  const recentCompleted = jobs
    .filter((j) => !j.skip_history && (j.status === 'completed' || j.status === 'failed'))
    .slice(0, 5);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text);
        onToast('Pasted URL from clipboard', 'success');
      }
    } catch {
      onToast('Clipboard access blocked by browser — paste with Ctrl+V', 'warning');
    }
  };

  const handleAnalyze = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onToast('Paste a video or playlist URL first', 'warning');
      return;
    }
    onAnalyzeInDownloader(trimmed);
  };

  const platformList = Object.values(PLATFORMS).filter((p) => p.id !== 'web').slice(0, 8);

  return (
    <section className="flex flex-col gap-gutter-lg">
      {/* Hero Universal URL Input + Active Progress Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Hero URL Analyzer Card (7 cols) */}
        <article className="lg:col-span-7 h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col justify-between gap-gutter-md relative overflow-hidden">
          <div
            className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-gradient-to-br from-chart-coral/20 via-chart-amber/10 to-transparent pointer-events-none"
            aria-hidden="true"
          />

          {/* 3D Clay Studio Floating Accent Shapes */}
          <div className="hidden sm:block absolute top-4 right-5 pointer-events-none select-none opacity-85" aria-hidden="true">
            <div className="flex items-center gap-1.5 justify-end mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185] shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24] shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#34D399] shadow-sm" />
            </div>
            <svg viewBox="0 0 96 68" className="w-20 h-14 animate-float-3d drop-shadow-[0_8px_12px_rgba(37,99,235,0.22)]">
              <defs>
                <linearGradient id="uvdCubeTop" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
                <linearGradient id="uvdCubeSide" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
                <radialGradient id="uvdOrb" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#93C5FD" />
                  <stop offset="100%" stopColor="#2563EB" />
                </radialGradient>
              </defs>
              {/* Floating 3D Sphere */}
              <circle cx="20" cy="44" r="10" fill="url(#uvdOrb)" />
              {/* Floating 3D Isometric Cube */}
              <polygon points="58,10 80,22 58,34 36,22" fill="url(#uvdCubeTop)" />
              <polygon points="36,22 58,34 58,58 36,46" fill="#FBBF24" />
              <polygon points="80,22 58,34 58,58 80,46" fill="url(#uvdCubeSide)" />
              {/* Tiny Pink Sphere */}
              <circle cx="86" cy="14" r="5" fill="#EC4899" />
            </svg>
          </div>

          <div className="relative z-10 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
              <span className="clay-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm">
                <span
                  className="material-symbols-outlined text-label-lg"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  bolt
                </span>
                <span>Universal Video Downloader · UVD Engine</span>
              </span>
              {detected && (
                <div className="clay-pill inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  <span dangerouslySetInnerHTML={{ __html: detected.svg }} />
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    {detected.name} detected
                  </span>
                </div>
              )}
            </div>

            <h2 className="font-headline text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance pr-14">
              Grab Any Video,{' '}
              <span className="bg-gradient-to-r from-light-primary via-light-primary-container to-chart-coral bg-clip-text text-transparent dark:from-dark-primary dark:via-chart-sky dark:to-chart-coral">
                Audio or Playlist
              </span>
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
              Paste a link or playlist from YouTube, Instagram, TikTok, Vimeo, X, Reddit, SoundCloud, or 1000+ sites for instant format inspection and live progress tracking.
            </p>

            {/* Universal URL Input Bar */}
            <div className="flex flex-col sm:flex-row gap-gutter-sm pt-2">
              <div className="clay-well flex-1 flex items-center gap-gutter-sm px-3.5 py-2.5 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant focus-within:border-light-primary dark:focus-within:border-dark-primary transition-colors duration-state-change">
                <span className="flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAnalyze();
                  }}
                  placeholder="https://youtube.com/watch?v=... or playlist URL"
                  aria-label="Universal video URL input"
                  className="w-full bg-transparent border-none p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:ring-0"
                />
                <button
                  type="button"
                  onClick={handlePaste}
                  className="clay-pill shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    content_paste
                  </span>
                  <span>Paste</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleAnalyze}
                className="clay-btn-primary shrink-0 inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  search
                </span>
                <span>Analyze Video</span>
              </button>
            </div>

            {/* Quick Capability Highlights */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('downloader')}
                className="clay-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <span className="material-symbols-outlined text-body-md text-light-primary dark:text-dark-primary" aria-hidden="true">hd</span>
                <span>4K MP4 / WebM / MKV</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('downloader')}
                className="clay-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <span className="material-symbols-outlined text-body-md text-chart-coral" aria-hidden="true">music_note</span>
                <span>MP3 / M4A Audio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('downloader')}
                className="clay-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <span className="material-symbols-outlined text-body-md text-chart-emerald" aria-hidden="true">playlist_play</span>
                <span>Full Playlists</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('batch')}
                className="clay-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <span className="material-symbols-outlined text-body-md text-chart-amber" aria-hidden="true">queue</span>
                <span>Batch Queue</span>
              </button>
            </div>
            {onOpenTerms && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-1">
                For personal creator backups &amp; authorized / open-licensed media only ·{' '}
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="text-light-primary dark:text-dark-primary hover:underline font-medium"
                >
                  Terms &amp; Takedown Policy
                </button>
              </p>
            )}
          </div>

          {/* Real Clickable KPI Stats Strip */}
          <footer className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant relative z-10">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="flex flex-col gap-1 min-w-0 text-left rounded-lg p-1.5 -m-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
            >
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Total Downloads
              </span>
              <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {stats.total}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenDownloadsTab ? onOpenDownloadsTab('Completed') : onNavigate('downloads')
              }
              className="flex flex-col gap-1 min-w-0 text-left rounded-lg p-1.5 -m-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
            >
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Completed
              </span>
              <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                {stats.completed}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenDownloadsTab ? onOpenDownloadsTab('Processing') : onNavigate('downloads')
              }
              className="flex flex-col gap-1 min-w-0 text-left rounded-lg p-1.5 -m-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
            >
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Active
              </span>
              <span className="font-headline text-headline-lg text-light-tertiary dark:text-dark-tertiary tabular-nums">
                {stats.active}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenDownloadsTab ? onOpenDownloadsTab('Failed') : onNavigate('downloads')
              }
              className="flex flex-col gap-1 min-w-0 text-left rounded-lg p-1.5 -m-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
            >
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Failed
              </span>
              <span className="font-headline text-headline-lg text-light-error dark:text-dark-error tabular-nums">
                {stats.failed}
              </span>
            </button>
          </footer>
        </article>

        {/* Active Download Progress Panel (5 cols) */}
        <article className="lg:col-span-5 h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Active Download Progress
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Live queue transfer status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('downloads')}
              className="shrink-0 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              Manage All
            </button>
          </header>

          <div className="flex-1 flex flex-col gap-3">
            {activeJobs.length === 0 ? (
              <MascotEmpty
                customMascotSrc={customMascotSrc}
                message="No active downloads right now. Paste a URL to get rolling!"
              />
            ) : (
              activeJobs.slice(0, 2).map((job) => {
                const p = getPlatformInfo(job.platform);
                return (
                  <div
                    key={job.id}
                    className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span dangerouslySetInnerHTML={{ __html: p.svg }} />
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {job.title}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                        {job.progress.toFixed(0)}%
                      </span>
                    </div>
                    <ScooterProgressTrack
                      progress={job.progress}
                      status={job.status}
                      speedBytesPerSec={job.speed_bytes_per_sec}
                      size="sm"
                      customMascotSrc={customMascotSrc}
                    />
                    <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      <span>
                        {job.quality} · {job.format} · {PHASE_LABEL[job.phase] || job.status}
                      </span>
                      <span>
                        {job.speed_text} · {job.eta_text}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <footer className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Real-time yt-dlp + FFmpeg stream
            </span>
            <button
              type="button"
              onClick={() => onNavigate('batch')}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              Open Batch Queue
            </button>
          </footer>
        </article>
      </div>

      {/* Supported Platforms Overview Strip */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Supported Platforms
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Works across major video &amp; audio platforms supported by yt-dlp
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('platforms')}
            className="shrink-0 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
          >
            View All 10
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {platformList.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onNavigate('downloader')}
              className="clay-pill flex items-center gap-2.5 p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 hover:border-light-primary dark:hover:border-dark-primary transition-colors text-left"
            >
              <span dangerouslySetInnerHTML={{ __html: p.svg }} />
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {p.name}
              </span>
            </button>
          ))}
        </div>
      </article>

      {/* Recent Downloads Table */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Recent Downloads
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Latest completed and processed media
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="shrink-0 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
          >
            Full History
          </button>
        </div>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest/50 dark:bg-dark-surface-container-lowest/45 backdrop-blur-[4px] border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-sm">
          {recentCompleted.length === 0 ? (
            <MascotEmpty
              customMascotSrc={customMascotSrc}
              message="No completed downloads yet. Analyze a URL to start your first download!"
            />
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <th className="py-3.5 px-5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Video
                  </th>
                  <th className="py-3.5 px-5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Platform
                  </th>
                  <th className="py-3.5 px-5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Format &amp; Quality
                  </th>
                  <th className="py-3.5 px-5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Size
                  </th>
                  <th className="py-3.5 px-5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {recentCompleted.map((job) => {
                  const p = getPlatformInfo(job.platform);
                  return (
                    <tr
                      key={job.id}
                      className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          {job.thumbnail ? (
                            <img
                              src={job.thumbnail}
                              alt={job.title}
                              className="w-14 h-9 rounded-sm object-cover shrink-0 bg-light-surface-container"
                            />
                          ) : (
                            <div className="w-14 h-9 rounded-sm bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant">
                                movie
                              </span>
                            </div>
                          )}
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate max-w-[240px]">
                            {job.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          <span dangerouslySetInnerHTML={{ __html: p.svg }} />
                          <span>{p.name}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {job.format} · {job.quality}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface text-right tabular-nums">
                        {job.file_size_text}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {job.status === 'completed' && job.file_available !== false ? (
                          <a
                            href={api.getDownloadFileUrl(job.id)}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                          >
                            Save File
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAnalyzeInDownloader(job.url)}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                          >
                            {job.status === 'completed' ? 'Download Again' : 'Retry'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
