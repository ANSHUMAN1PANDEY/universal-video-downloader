import React from 'react';
import type { SessionPlanResponse, StatsSummary, ViewId } from '../types/uvd';
import { MascotAvatar } from './ScooterMascot';

export function Footer({
  onNavigate,
  onOpenFeedback,
  onOpenTerms,
  connected,
  stats,
  planState,
  customMascotSrc,
}: {
  onNavigate: (view: ViewId) => void;
  onOpenFeedback: () => void;
  onOpenTerms: () => void;
  connected: boolean;
  stats: StatsSummary;
  planState?: SessionPlanResponse | null;
  customMascotSrc?: string | null;
}) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-auto border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-lowest/50 backdrop-blur-[5px] px-6 lg:px-8 py-6">
      <div className="max-w-[1400px] mx-auto md:pr-32 flex flex-col gap-5">
        {/* Top Row: Brand + Quick Links + Engine Info */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Brand Summary */}
          <div className="md:col-span-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-light-primary via-light-primary-container to-chart-sky p-0.5 shrink-0 shadow-sm">
                <MascotAvatar
                  customSrc={customMascotSrc}
                  className="w-full h-full rounded-md object-cover bg-light-surface-container-lowest"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Universal Video Downloader
                </span>
                <span className="px-2 py-0.5 rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-mono text-mono-sm font-semibold">
                  UVD
                </span>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md leading-relaxed">
              Fast 4K video downloading, MP3/M4A audio extraction, playlist detection, and batch queue management powered by yt-dlp and FFmpeg.
            </p>
          </div>

          {/* Navigation Column 1 */}
          <div className="md:col-span-2 flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface dark:text-dark-on-surface">
              Downloader
            </span>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('downloader')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                Video &amp; Audio
              </button>
              <button
                type="button"
                onClick={() => onNavigate('batch')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                Batch Queue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('platforms')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                Platforms
              </button>
            </div>
          </div>

          {/* Navigation Column 2 */}
          <div className="md:col-span-3 flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface dark:text-dark-on-surface">
              Workspace
            </span>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('downloads')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                My Downloads
              </button>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                Download History
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-left font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
              >
                Settings &amp; Mascot
              </button>
              <button
                type="button"
                onClick={onOpenFeedback}
                className="text-left font-body text-body-sm text-light-primary dark:text-dark-primary hover:underline transition-colors"
              >
                Feedback / Complaint
              </button>
            </div>
          </div>

          {/* Status & Limits Summary */}
          <div className="md:col-span-3 flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface dark:text-dark-on-surface">
              System Status
            </span>
            <div className="clay-pill rounded-lg p-3 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  <span
                    className={`w-2 h-2 rounded-full ${connected ? 'bg-chart-emerald' : 'bg-chart-amber animate-pulse'}`}
                    aria-hidden="true"
                  />
                  <span>{connected ? 'Engine Online' : 'Reconnecting...'}</span>
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {stats.storage_text}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {planState?.limits
                  ? `${planState.limits.name} Plan · ${planState.limits.max_file_size_label} max · ${planState.limits.retention_label} retention`
                  : 'Session-isolated · 30 min file retention · 2 GB max'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Compliance Bar */}
        <div className="pt-4 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              © {new Date().getFullYear()} Universal Video Downloader (UVD). Do not use this website for copyrighted, fake, or illegal downloads. Users are solely responsible for content rights; this website is not responsible for misuse.
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Need to report an issue or copyright concern? Use our private{' '}
              <button
                type="button"
                onClick={onOpenFeedback}
                className="text-light-primary dark:text-dark-primary hover:underline font-medium"
              >
                Feedback &amp; Complaint Form
              </button>
              .
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenTerms}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
            >
              Terms &amp; Takedown
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline transition-colors"
            >
              Submit Feedback
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
            >
              Plans &amp; Pricing
            </button>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
            >
              Help &amp; Limits
            </button>
            <button
              type="button"
              onClick={scrollToTop}
              className="clay-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_upward
              </span>
              <span>Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
