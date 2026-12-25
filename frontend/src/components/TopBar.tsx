import React, { useEffect, useRef, useState } from 'react';
import type { AppNotification, SessionPlanResponse, StatsSummary, ViewId } from '../types/uvd';
import { MascotAvatar } from './ScooterMascot';

const VIEW_META: Record<ViewId, { title: string; sub: string }> = {
  dashboard: {
    title: 'Universal Video Downloader',
    sub: '4K Video, MP3/M4A Audio, Playlists & Batch Queue',
  },
  downloader: {
    title: 'Video Downloader',
    sub: 'Inspect resolutions, extract MP3/M4A audio, or queue playlists with live progress',
  },
  batch: {
    title: 'Batch Downloader',
    sub: 'Queue multiple video links and manage individual real-time progress',
  },
  history: {
    title: 'Download History',
    sub: 'Search, filter, and re-download previously saved media',
  },
  downloads: {
    title: 'My Downloads',
    sub: 'Manage completed, active, and failed media files',
  },
  platforms: {
    title: 'Supported Platforms',
    sub: 'Platform directory powered by yt-dlp & FFmpeg',
  },
  pricing: {
    title: 'Plans & Pricing',
    sub: 'Compare Free (2 GB / 30m retention), Pro (3 GB / 1h) and Ultra (5 GB / 3h)',
  },
  settings: {
    title: 'Settings',
    sub: 'Configure theme, default quality, custom mascot, storage, and privacy',
  },
  help: {
    title: 'Help & Support',
    sub: 'Usage guide, platform limitations, and troubleshooting notes',
  },
};

export function TopBar({
  activeView,
  isDark,
  onToggleTheme,
  is3D,
  onToggle3D,
  onToggleSidebar,
  desktopSidebarOpen,
  onNavigate,
  onOpenFeedback,
  connected,
  notifications,
  onMarkAllRead,
  stats,
  planState,
  customMascotSrc,
}: {
  activeView: ViewId;
  isDark: boolean;
  onToggleTheme: () => void;
  is3D: boolean;
  onToggle3D: () => void;
  onToggleSidebar: () => void;
  desktopSidebarOpen: boolean;
  onNavigate: (view: ViewId) => void;
  onOpenFeedback: () => void;
  connected: boolean;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  stats: StatsSummary;
  planState?: SessionPlanResponse | null;
  customMascotSrc?: string | null;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const meta = VIEW_META[activeView];
  const hasUnread = notifications.some((n) => !n.read);

  const activePlan = planState?.active_plan || 'free';
  const planName = planState?.limits?.name || 'Free';
  const maxBytes = planState?.limits?.max_file_size_bytes || 2 * 1024 * 1024 * 1024;
  const maxLabel = planState?.limits?.max_file_size_label || '2 GB';
  const retentionLabel = planState?.limits?.retention_label || '30 min';
  const storagePct = Math.min(100, Math.round((stats.storage_bytes / maxBytes) * 100));

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const ringClass =
    activePlan === 'ultra'
      ? 'from-chart-emerald via-light-primary to-chart-sky'
      : activePlan === 'pro'
        ? 'from-chart-amber via-chart-coral to-light-primary'
        : 'from-light-primary via-chart-sky to-chart-emerald';

  return (
    <header className="sticky top-0 z-20 bg-light-surface/55 dark:bg-dark-surface/50 backdrop-blur-[5px] border-b border-light-outline-variant dark:border-dark-outline-variant px-6 py-4 flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation sidebar"
          title="Open or close navigation menu"
          className="clay-pill inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface shrink-0 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            menu
          </span>
        </button>
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`${desktopSidebarOpen ? 'lg:hidden ' : ''}w-10 h-10 rounded-lg bg-gradient-to-br from-light-primary via-light-primary-container to-chart-sky p-0.5 shrink-0 shadow-sm`}
            aria-label="Universal Video Downloader Home"
          >
            <MascotAvatar
              customSrc={customMascotSrc}
              className="w-full h-full rounded-md object-cover bg-light-surface-container-lowest"
            />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-headline text-[18px] sm:text-[21px] xl:text-headline-lg leading-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                {meta.title}
              </h1>
              <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-gradient-to-r from-light-primary to-light-primary-container dark:from-dark-primary dark:to-chart-sky text-light-on-primary dark:text-dark-on-primary font-mono text-mono-sm font-semibold shadow-sm">
                UVD
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:block truncate">
              {meta.sub}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
        {/* Real Backend Connection Indicator */}
        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span
            className={`w-2 h-2 rounded-full ${connected ? 'bg-chart-emerald' : 'bg-chart-amber animate-pulse'}`}
            aria-hidden="true"
          />
          <span className="hidden xl:inline">{connected ? 'UVD Engine Live' : 'Connecting...'}</span>
          <span className="xl:hidden">{connected ? 'Live' : '...'}</span>
        </span>

        {/* 3D Tactile UI Toggle */}
        <button
          type="button"
          onClick={onToggle3D}
          aria-pressed={is3D}
          title="Switch between 3D Tactile UI and Flat UI"
          className={`clay-pill inline-flex items-center gap-1 px-2.5 h-10 rounded-full border font-mono text-mono-sm transition-colors ${
            is3D
              ? 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary border-light-primary/40 dark:border-dark-primary/40'
              : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            view_in_ar
          </span>
          <span className="hidden sm:inline">3D</span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle light and dark theme"
          className="clay-pill inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              setNotifOpen((prev) => !prev);
            }}
            aria-label="Notifications"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              notifications
            </span>
          </button>
          {hasUnread && (
            <span
              role="status"
              aria-label="New activity"
              className="absolute top-0.5 right-0.5 inline-block w-2.5 h-2.5 rounded-full bg-light-primary dark:bg-dark-primary ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-lowest"
            />
          )}

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-xl p-4 z-50">
              <div className="flex items-center justify-between mb-3">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onMarkAllRead();
                    setNotifOpen(false);
                  }}
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    No activity notifications yet.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-0.5"
                    >
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {n.text}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {n.time}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Gmail-style Top-Right Profile Corner (UVD Plan & Storage Popover) */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setProfileOpen((prev) => !prev);
            }}
            aria-label="UVD Account, Plan and Storage"
            aria-expanded={profileOpen}
            title={`UVD ${planName} Plan · ${stats.storage_text} used`}
            className="clay-pill flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className={`w-8 h-8 rounded-full bg-gradient-to-tr ${ringClass} p-0.5 shrink-0 flex items-center justify-center`}>
              <MascotAvatar
                customSrc={customMascotSrc}
                className="w-full h-full rounded-full object-cover bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
              />
            </span>
            <span className="hidden sm:flex flex-col items-start leading-none">
              <span className="font-label text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface uppercase tracking-wide">
                {planName}
              </span>
              <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {stats.storage_text}
              </span>
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl p-4 z-50 flex flex-col gap-3.5">
              {/* Account / Plan Header */}
              <div className="flex items-center gap-3 pb-3 border-b border-light-outline-variant/70 dark:border-dark-outline-variant/70">
                <div className={`w-12 h-12 rounded-full bg-gradient-to-tr ${ringClass} p-0.5 shrink-0`}>
                  <MascotAvatar
                    customSrc={customMascotSrc}
                    className="w-full h-full rounded-full object-cover bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      UVD Workspace
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-mono text-[11px] font-semibold uppercase">
                      {planName}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {maxLabel} max · {retentionLabel} retention
                  </p>
                </div>
              </div>

              {/* Storage Usage Card (Gmail / Google Drive style) */}
              <div className="rounded-xl p-3 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    <span className="material-symbols-outlined text-body-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                      cloud_done
                    </span>
                    <span>Storage Used</span>
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {stats.storage_text} / {maxLabel}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      storagePct >= 85
                        ? 'bg-chart-amber'
                        : 'bg-light-primary dark:bg-dark-primary'
                    }`}
                    style={{ width: `${Math.max(stats.storage_bytes > 0 ? 4 : 0, storagePct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{stats.completed} saved · {stats.active} active</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('downloads');
                    }}
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                  >
                    My Downloads
                  </button>
                </div>
              </div>

              {/* Manage / Switch Plan CTA */}
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('pricing');
                }}
                className="clay-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-label text-label-lg"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  workspace_premium
                </span>
                <span>
                  {activePlan === 'free'
                    ? 'Pro & Ultra Plans (Beta)'
                    : `Manage ${planName} Plan`}
                </span>
              </button>

              {/* Quick Navigation Links */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('settings');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    settings
                  </span>
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenFeedback();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    rate_review
                  </span>
                  <span>Feedback</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
