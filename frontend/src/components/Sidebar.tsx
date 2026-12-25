import React from 'react';
import type { PlanTier, StatsSummary, ViewId } from '../types/uvd';
import { MascotAvatar } from './ScooterMascot';

interface NavItemDef {
  id: ViewId;
  label: string;
  icon: string;
  badge?: number;
}

export function Sidebar({
  activeView,
  onNavigate,
  stats,
  mobileOpen,
  onCloseMobile,
  desktopOpen,
  onCloseDesktop,
  activePlan = 'free',
  customMascotSrc,
}: {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  stats: StatsSummary;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopOpen: boolean;
  onCloseDesktop: () => void;
  activePlan?: PlanTier;
  customMascotSrc?: string | null;
}) {
  const navItems: NavItemDef[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'downloader', label: 'Video Downloader', icon: 'download_for_offline' },
    { id: 'batch', label: 'Batch Downloader', icon: 'queue' },
    { id: 'history', label: 'Download History', icon: 'history' },
    { id: 'downloads', label: 'My Downloads', icon: 'folder_zip', badge: stats.active },
    { id: 'platforms', label: 'Supported Platforms', icon: 'apps' },
    { id: 'pricing', label: 'Plans & Pricing', icon: 'workspace_premium' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
    { id: 'help', label: 'Help & Support', icon: 'help' },
  ];

  // Visual cap of 5 GB for the local workspace storage meter
  const storagePct = Math.min(100, Math.round((stats.storage_bytes / (5 * 1024 * 1024 * 1024)) * 100));

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-light-scrim/40 dark:bg-dark-scrim/60 z-30 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 min-h-screen bg-light-surface-container-lowest/55 dark:bg-dark-surface-container-lowest/50 backdrop-blur-[5px] border-r border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between p-5 transition-transform duration-surface-enter ease-surface-enter ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${desktopOpen ? 'lg:flex' : 'lg:hidden'}`}
      >
        <div className="flex flex-col gap-gutter-lg">
          {/* Prominent Universal Video Downloader Brand Lockup */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex-1 flex items-center gap-3 p-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-light-primary dark:hover:border-dark-primary transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            >
              <span className="relative w-12 h-12 rounded-lg bg-gradient-to-br from-light-primary via-light-primary-container to-chart-sky p-0.5 flex items-center justify-center shadow-sm shrink-0">
                <MascotAvatar
                  customSrc={customMascotSrc}
                  className="w-full h-full object-cover rounded-md bg-light-surface-container-lowest"
                />
                <span
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm ring-2 ring-light-surface-container-lowest dark:ring-dark-surface-container-lowest"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-body-sm">arrow_downward</span>
                </span>
              </span>
              <span className="flex flex-col min-w-0">
                <span className="font-headline text-title-lg leading-tight text-light-on-surface dark:text-dark-on-surface">
                  Universal Video Downloader
                </span>
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                  UVD
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onCloseDesktop();
              }}
              aria-label="Close navigation"
              className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={
                    isActive
                      ? 'clay-btn-primary flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors duration-state-change text-left'
                      : 'flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-lg transition-colors duration-state-change text-left'
                  }
                >
                  <span className="flex items-center gap-gutter-sm">
                    <span
                      className="material-symbols-outlined text-title-lg"
                      style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span
                      role="status"
                      className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full font-label text-label-sm tabular-nums ${
                        isActive
                          ? 'bg-light-on-primary/20 text-light-on-primary dark:bg-dark-on-primary/20 dark:text-dark-on-primary'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Storage & Workspace Block */}
        <div className="flex flex-col gap-gutter-md pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <div className="flex items-center justify-between mb-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Storage Used
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {stats.storage_text}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
              <div
                className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
                style={{ width: `${Math.max(stats.storage_bytes > 0 ? 4 : 0, storagePct)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="flex items-center gap-gutter-sm px-2 py-1.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change text-left"
          >
            <div className="w-9 h-9 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary flex items-center justify-center font-headline text-title-md shrink-0 border border-light-outline-variant dark:border-dark-outline-variant">
              UVD
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  UVD Plan
                </p>
                <span className="px-1.5 py-0.5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-mono text-[10px] uppercase">
                  {activePlan}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {activePlan === 'ultra' ? '5 GB · 3h retention' : activePlan === 'pro' ? '3 GB · 1h retention' : '2 GB · 30m · Upgrade'}
              </p>
            </div>
            <span
              className="material-symbols-outlined text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md"
              aria-hidden="true"
            >
              unfold_more
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
