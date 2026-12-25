import React, { useEffect, useRef, useState } from 'react';
import type { JobStatus } from '../types/uvd';

const MASCOT_FILE_CANDIDATES = [
  '/assets/uvd_mascot_logo.png',
  '/assets/uvd_mascot_logo.jpg',
  '/assets/uvd_mascot_logo.webp',
  '/assets/uvd_mascot_logo.svg',
];

let cachedAssetProbe: Promise<string | null> | null = null;

function resolveBundledMascot(): Promise<string | null> {
  if (!cachedAssetProbe) {
    cachedAssetProbe = (async () => {
      for (const candidate of MASCOT_FILE_CANDIDATES) {
        try {
          const res = await fetch(candidate, { method: 'HEAD' });
          const ct = res.headers.get('content-type') || '';
          if (res.ok && (ct.startsWith('image/') || candidate.endsWith('.svg'))) {
            return candidate;
          }
        } catch {
          // continue checking candidates
        }
      }
      return null;
    })();
  }
  return cachedAssetProbe;
}

function FallbackScooterSvg({
  className = 'w-10 h-10',
  spinning = false,
}: {
  className?: string;
  spinning?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-label="Universal Video Downloader Scooter Mascot"
    >
      <defs>
        <linearGradient id="uvdScooterBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#004AC6" />
        </linearGradient>
      </defs>
      {/* Rear delivery box */}
      <rect x="6" y="24" width="16" height="13" rx="3" fill="#FB923C" stroke="#943700" strokeWidth="1.5" />
      <path d="M11 28v5M11 33l-2-2M11 33l2-2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* Rider helmet & torso */}
      <circle cx="31" cy="15" r="7" fill="#004AC6" />
      <path d="M32 11a5 5 0 0 1 5 4h-5z" fill="#8CA8FF" />
      <path d="M25 23c0-3 3-5 6-5s6 2 6 6v8H25z" fill="#394C84" />
      {/* Scooter body & handlebar */}
      <path
        d="M10 38h28l6-14h5v3h-3l-5 15H18c-3 0-5 2-5 5H8c0-5 2-9 2-9z"
        fill="url(#uvdScooterBody)"
      />
      <rect x="42" y="19" width="7" height="3" rx="1.5" fill="#191B23" />
      <circle cx="49" cy="25" r="2.5" fill="#F59E0B" />
      {/* Front & rear wheels */}
      <g className={spinning ? 'animate-wheel-spin' : ''}>
        <circle cx="15" cy="48" r="7" fill="#191B23" />
        <circle cx="15" cy="48" r="3.2" fill="#E1E2ED" />
        <line x1="15" y1="43" x2="15" y2="53" stroke="#8CA8FF" strokeWidth="1.2" />
        <line x1="10" y1="48" x2="20" y2="48" stroke="#8CA8FF" strokeWidth="1.2" />
      </g>
      <g className={spinning ? 'animate-wheel-spin' : ''}>
        <circle cx="47" cy="48" r="7" fill="#191B23" />
        <circle cx="47" cy="48" r="3.2" fill="#E1E2ED" />
        <line x1="47" y1="43" x2="47" y2="53" stroke="#8CA8FF" strokeWidth="1.2" />
        <line x1="42" y1="48" x2="52" y2="48" stroke="#8CA8FF" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

export function MascotAvatar({
  customSrc,
  className = 'w-10 h-10 rounded-md object-cover',
  spinning = false,
}: {
  customSrc?: string | null;
  className?: string;
  spinning?: boolean;
}) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(customSrc || null);

  useEffect(() => {
    if (customSrc) {
      setResolvedSrc(customSrc);
      return;
    }
    let cancelled = false;
    resolveBundledMascot().then((found) => {
      if (!cancelled) setResolvedSrc(found);
    });
    return () => {
      cancelled = true;
    };
  }, [customSrc]);

  if (resolvedSrc) {
    return (
      <img
        src={resolvedSrc}
        alt="Universal Video Downloader Scooter Mascot"
        className={className}
        onError={() => setResolvedSrc(null)}
      />
    );
  }

  return (
    <div className={`${className} flex items-center justify-center bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-0.5`}>
      <FallbackScooterSvg className="w-full h-full" spinning={spinning} />
    </div>
  );
}

export function ScooterProgressTrack({
  progress,
  status,
  speedBytesPerSec = 0,
  size = 'md',
  customMascotSrc,
}: {
  progress: number;
  status: JobStatus;
  speedBytesPerSec?: number | null;
  size?: 'sm' | 'md';
  customMascotSrc?: string | null;
}) {
  const pct = Math.max(0, Math.min(100, Number(progress) || 0));
  const speed = Number(speedBytesPerSec) || 0;
  const isActivelyMoving = status === 'downloading' && speed > 0;
  const isProcessing = status === 'processing';
  const isFailed = status === 'failed';
  const isCompleted = status === 'completed';

  // Scale scooter bounce speed proportionally to actual download speed (MB/s)
  const mbps = speed / (1024 * 1024);
  const rideDuration = Math.max(0.18, Math.min(0.52, 0.48 - mbps * 0.02)).toFixed(2) + 's';
  const wheelDuration = Math.max(0.2, Math.min(0.65, 0.55 - mbps * 0.025)).toFixed(2) + 's';

  const mascotSizeClass = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const topPadClass = size === 'sm' ? 'pt-9' : 'pt-11';
  const trackHeightClass = size === 'sm' ? 'h-2' : 'h-2.5';
  const halfOffset = size === 'sm' ? 18 : 22;
  const maxOffset = size === 'sm' ? 36 : 44;

  const barColor = isFailed
    ? 'bg-light-error dark:bg-dark-error'
    : isCompleted
      ? 'bg-chart-emerald'
      : isProcessing
        ? 'bg-chart-amber'
        : 'bg-light-primary dark:bg-dark-primary';

  return (
    <div className={`relative ${topPadClass}`}>
      <div
        className="absolute top-0 transition-[left] duration-300 ease-out pointer-events-none flex items-center"
        style={{
          left: `clamp(0px, calc(${pct}% - ${halfOffset}px), calc(100% - ${maxOffset}px))`,
          ['--ride-duration' as string]: rideDuration,
          ['--wheel-duration' as string]: wheelDuration,
        }}
      >
        {isActivelyMoving && (
          <div className="flex flex-col gap-0.5 mr-0.5 opacity-80" aria-hidden="true">
            <span className="w-3 h-0.5 rounded-full bg-light-primary/70 dark:bg-dark-primary/70 animate-scooter-wind" />
            <span
              className="w-2 h-0.5 rounded-full bg-chart-sky animate-scooter-wind"
              style={{ animationDelay: '0.18s' }}
            />
          </div>
        )}
        <div
          className={
            isActivelyMoving
              ? 'animate-scooter-ride'
              : isProcessing
                ? 'animate-pulse'
                : ''
          }
        >
          <MascotAvatar
            customSrc={customMascotSrc}
            className={`${mascotSizeClass} rounded-md object-cover shadow-sm`}
            spinning={isActivelyMoving}
          />
        </div>
      </div>

      <div
        className={`w-full ${trackHeightClass} rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden`}
      >
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-300 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ScooterAnalyzingTrack({
  title = 'Fetching real media streams...',
  subtitle = 'Universal Video Downloader is inspecting resolutions, audio tracks & playlists',
  customMascotSrc,
}: {
  title?: string;
  subtitle?: string;
  customMascotSrc?: string | null;
}) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const scooterRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 100);

    let rafId = 0;
    const cycleMs = 2200;

    const animate = (now: number) => {
      const elapsed = now - start;
      const t = (elapsed % cycleMs) / cycleMs;
      // Single unified curve for both the bar tip and scooter mascot position
      const pct = (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.92))) * 100;
      const opacity = t > 0.92 ? Math.max(0, 1 - (t - 0.92) / 0.08) : t < 0.06 ? t / 0.06 : 1;

      if (barRef.current) {
        barRef.current.style.width = `${pct.toFixed(2)}%`;
        barRef.current.style.opacity = opacity.toFixed(2);
      }
      if (scooterRef.current) {
        scooterRef.current.style.left = `clamp(0px, calc(${pct.toFixed(2)}% - 22px), calc(100% - 44px))`;
        scooterRef.current.style.opacity = opacity.toFixed(2);
      }
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const elapsedSec = (elapsedMs / 1000).toFixed(1);

  return (
    <div className="rounded-lg p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-light-primary dark:bg-dark-primary animate-ping shrink-0" aria-hidden="true" />
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {title}
          </span>
        </div>
        <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums shrink-0">
          Inspecting · {elapsedSec}s
        </span>
      </div>

      {/* Synchronized Scooter + Progress Fill Track */}
      <div className="relative pt-11 overflow-hidden">
        <div
          ref={scooterRef}
          className="absolute top-0 pointer-events-none flex items-center"
          style={{
            left: '0px',
            ['--ride-duration' as string]: '0.28s',
            ['--wheel-duration' as string]: '0.32s',
          }}
        >
          <div className="flex flex-col gap-0.5 mr-0.5 opacity-85" aria-hidden="true">
            <span className="w-3.5 h-0.5 rounded-full bg-light-primary/80 dark:bg-dark-primary/80 animate-scooter-wind" />
            <span
              className="w-2.5 h-0.5 rounded-full bg-chart-sky animate-scooter-wind"
              style={{ animationDelay: '0.16s' }}
            />
          </div>
          <div className="animate-scooter-ride">
            <MascotAvatar
              customSrc={customMascotSrc}
              className="w-11 h-11 rounded-md object-cover shadow-sm"
              spinning
            />
          </div>
        </div>

        <div className="clay-well w-full h-2.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden relative">
          <div
            ref={barRef}
            className="h-full rounded-full bg-gradient-to-r from-light-primary via-chart-sky to-light-primary-container dark:from-dark-primary dark:via-chart-sky dark:to-light-primary-container"
            style={{ width: '0%' }}
          />
        </div>
      </div>

      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {subtitle}
      </p>
    </div>
  );
}

export function MascotEmpty({
  message,
  customMascotSrc,
}: {
  message: string;
  customMascotSrc?: string | null;
}) {
  return (
    <div className="py-6 px-4 flex flex-col items-center justify-center gap-2 text-center">
      <MascotAvatar
        customSrc={customMascotSrc}
        className="w-14 h-14 rounded-lg object-cover"
      />
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {message}
      </p>
    </div>
  );
}
