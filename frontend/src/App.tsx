import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Footer } from './components/Footer';
import { FeedbackModal } from './components/FeedbackModal';
import { TermsModal } from './components/TermsModal';
import { AmbientBackdrop3D } from './components/AmbientBackdrop3D';
import { LiveMascotCompanion } from './components/LiveMascotCompanion';
import { api } from './api/client';
import { useUvdEvents } from './hooks/useUvdEvents';
import type {
  AppNotification,
  JobRecord,
  PlanTier,
  SessionPlanResponse,
  UserSettings,
  ViewId,
} from './types/uvd';
import { DashboardView } from './views/DashboardView';
import { DownloaderView } from './views/DownloaderView';
import { BatchView } from './views/BatchView';
import { HistoryView } from './views/HistoryView';
import { MyDownloadsView, type DownloadsTabKind } from './views/MyDownloadsView';
import { PlatformsView } from './views/PlatformsView';
import { PricingView } from './views/PricingView';
import { SettingsView } from './views/SettingsView';
import { HelpView } from './views/HelpView';

const SETTINGS_STORAGE_KEY = 'uvd_settings_v1';
const THEME_STORAGE_KEY = 'uvd_theme_dark';
const STYLE_3D_STORAGE_KEY = 'uvd_style_3d';
const SIDEBAR_STORAGE_KEY = 'uvd_sidebar_open';
const FEEDBACK_PROMPTED_KEY = 'uvd_feedback_prompted_v1';
const AUTO_SAVED_SESSION_KEY = 'uvd_auto_saved_ids_v1';

const DEFAULT_SETTINGS: UserSettings = {
  defaultQuality: '1080p',
  defaultFormat: 'MP4',
  warnDuplicate: true,
  desktopNotifications: true,
  privateMode: false,
  customMascotDataUrl: null,
};

interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'warning' | 'error';
}

export function App() {
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [pendingAnalyzeUrl, setPendingAnalyzeUrl] = useState<string | null>(null);
  const [planState, setPlanState] = useState<SessionPlanResponse | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<{
    tier: PlanTier;
    reason: string;
  } | null>(null);
  const [downloadsInitialTab, setDownloadsInitialTab] = useState<DownloadsTabKind>('Completed');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [feedbackAutoPrompted, setFeedbackAutoPrompted] = useState(false);
  const autoSavedIdsRef = useRef<Set<string>>(
    (() => {
      try {
        const raw = sessionStorage.getItem(AUTO_SAVED_SESSION_KEY);
        return raw ? new Set<string>(JSON.parse(raw)) : new Set<string>();
      } catch {
        return new Set<string>();
      }
    })(),
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [isDark, setIsDark] = useState<boolean>(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'true';
  });

  const [is3D, setIs3D] = useState<boolean>(() => {
    const saved = localStorage.getItem(STYLE_3D_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });

  const [settings, setSettings] = useState<UserSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore invalid storage
    }
    return DEFAULT_SETTINGS;
  });

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(THEME_STORAGE_KEY, String(isDark));
  }, [isDark]);

  useEffect(() => {
    document.documentElement.classList.toggle('uvd-3d', is3D);
    localStorage.setItem(STYLE_3D_STORAGE_KEY, String(is3D));
  }, [is3D]);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(desktopSidebarOpen));
  }, [desktopSidebarOpen]);

  const updateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const showToast = useCallback(
    (message: string, tone: 'success' | 'warning' | 'error' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const handleJobCompleted = useCallback(
    (job: JobRecord) => {
      setNotifications((prev) => [
        {
          id: `${job.id}-${Date.now()}`,
          text: `${job.title} (${job.format}) finished downloading.`,
          time: 'Just now',
          read: false,
        },
        ...prev.slice(0, 19),
      ]);

      // Auto-trigger direct browser download to user's computer once per completed job
      if (job.file_available !== false && !autoSavedIdsRef.current.has(job.id)) {
        autoSavedIdsRef.current.add(job.id);
        try {
          sessionStorage.setItem(
            AUTO_SAVED_SESSION_KEY,
            JSON.stringify(Array.from(autoSavedIdsRef.current).slice(-200)),
          );
        } catch {
          // ignore storage errors
        }
        const link = document.createElement('a');
        link.href = api.getDownloadFileUrl(job.id);
        if (job.file_name) {
          link.download = job.file_name;
        }
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        window.setTimeout(() => link.remove(), 1000);
      }

      if (settings.desktopNotifications) {
        showToast(`Saved "${job.title}" to your device & My Downloads!`, 'success');
      }
    },
    [settings.desktopNotifications, showToast],
  );

  const { jobs, stats, connected } = useUvdEvents(handleJobCompleted);

  const mascotSummary = useMemo(() => {
    let activeJob: JobRecord | undefined;
    let latestCompleted: JobRecord | undefined;
    let latestFailed: JobRecord | undefined;
    for (const j of jobs) {
      if (!activeJob && ['fetching_info', 'downloading', 'processing'].includes(j.status)) {
        activeJob = j;
      } else if (!latestCompleted && j.status === 'completed') {
        latestCompleted = j;
      } else if (!latestFailed && j.status === 'failed') {
        latestFailed = j;
      }
      if (activeJob && latestCompleted && latestFailed) break;
    }
    return {
      activeTitle: activeJob?.title ?? null,
      activeProgress: activeJob ? Math.round(activeJob.progress) : null,
      activeSpeed: activeJob?.speed_text ?? null,
      latestCompletedId: latestCompleted?.id ?? null,
      latestCompletedTitle: latestCompleted?.title ?? null,
      latestFailedId: latestFailed?.id ?? null,
    };
  }, [jobs]);

  useEffect(() => {
    api.getPlan().then(setPlanState).catch(() => {});
  }, []);

  // Prompt visitor politely for feedback after 2 minutes on the website (once per browser)
  useEffect(() => {
    try {
      if (localStorage.getItem(FEEDBACK_PROMPTED_KEY) === 'true') return;
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => {
      setFeedbackAutoPrompted(true);
      setFeedbackOpen(true);
      try {
        localStorage.setItem(FEEDBACK_PROMPTED_KEY, 'true');
      } catch {
        // ignore
      }
    }, 120_000);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSelectPlan = async (plan: PlanTier) => {
    try {
      const updated = await api.setPlan(plan);
      setPlanState(updated);
      setUpgradePrompt(null);
      showToast(
        `Activated ${updated.limits.name} Plan (${updated.limits.max_file_size_label} / ${updated.limits.max_duration_label})!`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update plan', 'error');
    }
  };

  const handleOpenUpgrade = (tier: PlanTier, reason: string) => {
    setUpgradePrompt({ tier, reason });
    setActiveView('pricing');
    setMobileSidebarOpen(false);
  };

  const handleNavigate = (view: ViewId) => {
    if (view === 'pricing') {
      setUpgradePrompt(null);
    }
    setActiveView(view);
    setMobileSidebarOpen(false);
  };

  const handleAnalyzeInDownloader = (url: string) => {
    setPendingAnalyzeUrl(url);
    setActiveView('downloader');
    setMobileSidebarOpen(false);
  };

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    showToast(next ? 'Switched to Dark Mode' : 'Switched to Light Mode', 'success');
  };

  const toggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    showToast(next ? '3D Tactile UI enabled' : 'Flat Stitch UI enabled', 'success');
  };

  const openConfirm = (title: string, message: string, onConfirm: () => void | Promise<void>) => {
    setConfirmState({ title, message, onConfirm });
  };

  const toggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileSidebarOpen((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface relative overflow-x-hidden">
      <AmbientBackdrop3D isDark={isDark} />

      <div className="relative z-10 flex flex-1 min-w-0">
        <Sidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        stats={stats}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        desktopOpen={desktopSidebarOpen}
        onCloseDesktop={() => setDesktopSidebarOpen(false)}
        activePlan={planState?.active_plan || 'free'}
        customMascotSrc={settings.customMascotDataUrl}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeView={activeView}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          is3D={is3D}
          onToggle3D={toggle3D}
          onToggleSidebar={toggleSidebar}
          desktopSidebarOpen={desktopSidebarOpen}
          onNavigate={handleNavigate}
          onOpenFeedback={() => {
            setFeedbackAutoPrompted(false);
            setFeedbackOpen(true);
          }}
          connected={connected}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          stats={stats}
          planState={planState}
          customMascotSrc={settings.customMascotDataUrl}
        />

        <main className="flex-1 p-6 lg:p-7 max-w-[1400px] w-full mx-auto flex flex-col gap-gutter-lg">
          {activeView === 'dashboard' && (
            <DashboardView
              jobs={jobs}
              stats={stats}
              onNavigate={handleNavigate}
              onOpenDownloadsTab={(tab) => {
                setDownloadsInitialTab(tab);
                handleNavigate('downloads');
              }}
              onOpenTerms={() => setTermsOpen(true)}
              onAnalyzeInDownloader={handleAnalyzeInDownloader}
              onToast={showToast}
              customMascotSrc={settings.customMascotDataUrl}
            />
          )}

          {activeView === 'downloader' && (
            <DownloaderView
              initialUrl={pendingAnalyzeUrl}
              onClearInitialUrl={() => setPendingAnalyzeUrl(null)}
              jobs={jobs}
              settings={settings}
              planState={planState}
              onOpenTerms={() => setTermsOpen(true)}
              onOpenUpgrade={handleOpenUpgrade}
              onToast={showToast}
              onNavigateToBatch={() => handleNavigate('batch')}
              customMascotSrc={settings.customMascotDataUrl}
            />
          )}

          {activeView === 'batch' && (
            <BatchView
              jobs={jobs}
              settings={settings}
              onOpenTerms={() => setTermsOpen(true)}
              onToast={showToast}
              onConfirm={openConfirm}
              customMascotSrc={settings.customMascotDataUrl}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              jobs={jobs}
              onAnalyzeInDownloader={handleAnalyzeInDownloader}
              onToast={showToast}
              onConfirm={openConfirm}
              customMascotSrc={settings.customMascotDataUrl}
            />
          )}

          {activeView === 'downloads' && (
            <MyDownloadsView
              jobs={jobs}
              initialTab={downloadsInitialTab}
              stats={stats}
              planState={planState}
              onNavigatePricing={() => handleNavigate('pricing')}
              onToast={showToast}
              customMascotSrc={settings.customMascotDataUrl}
            />
          )}

          {activeView === 'platforms' && (
            <PlatformsView
              onSelectPlatformUrl={(url) => {
                if (url) handleAnalyzeInDownloader(url);
                else handleNavigate('downloader');
              }}
            />
          )}

          {activeView === 'pricing' && (
            <PricingView
              planState={planState}
              suggestedPlan={upgradePrompt?.tier}
              limitReason={upgradePrompt?.reason}
              onSelectPlan={handleSelectPlan}
              onBackToDownloader={() => handleNavigate('downloader')}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              isDark={isDark}
              onToggleTheme={toggleTheme}
              is3D={is3D}
              onToggle3D={toggle3D}
              settings={settings}
              onUpdateSettings={updateSettings}
              stats={stats}
              onToast={showToast}
              onConfirm={openConfirm}
            />
          )}

          {activeView === 'help' && (
            <HelpView
              onOpenFeedback={() => {
                setFeedbackAutoPrompted(false);
                setFeedbackOpen(true);
              }}
              onOpenTerms={() => setTermsOpen(true)}
            />
          )}
        </main>

        <Footer
          onNavigate={handleNavigate}
          onOpenFeedback={() => {
            setFeedbackAutoPrompted(false);
            setFeedbackOpen(true);
          }}
          onOpenTerms={() => setTermsOpen(true)}
          connected={connected}
          stats={stats}
          planState={planState}
          customMascotSrc={settings.customMascotDataUrl}
        />
      </div>
      </div>

      {/* Interactive 3D Cursor-Tracking Companion Mascot */}
      <LiveMascotCompanion
        activeView={activeView}
        activeTitle={mascotSummary.activeTitle}
        activeProgress={mascotSummary.activeProgress}
        activeSpeed={mascotSummary.activeSpeed}
        latestCompletedId={mascotSummary.latestCompletedId}
        latestCompletedTitle={mascotSummary.latestCompletedTitle}
        latestFailedId={mascotSummary.latestFailedId}
      />

      {/* Terms of Use & Copyright Takedown Modal */}
      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onOpenTakedown={() => {
          setFeedbackAutoPrompted(false);
          setFeedbackOpen(true);
        }}
      />

      {/* 2-Minute Visitor Feedback / Complaint / Query Modal */}
      <FeedbackModal
        open={feedbackOpen}
        autoPrompted={feedbackAutoPrompted}
        onClose={() => setFeedbackOpen(false)}
        onToast={showToast}
      />

      {/* Toast Stack */}
      <div
        className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const iconName =
            t.tone === 'error' ? 'error' : t.tone === 'warning' ? 'warning' : 'check_circle';
          const iconColor =
            t.tone === 'error'
              ? 'text-light-error dark:text-dark-error'
              : t.tone === 'warning'
                ? 'text-chart-amber'
                : 'text-chart-emerald';
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-lg"
            >
              <span className={`material-symbols-outlined text-title-lg ${iconColor}`} aria-hidden="true">
                {iconName}
              </span>
              <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface flex-1">
                {t.message}
              </span>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 dark:bg-dark-scrim/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-xl p-6 flex flex-col gap-gutter-md">
            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-headline-md text-light-error dark:text-dark-error shrink-0"
                aria-hidden="true"
              >
                warning
              </span>
              <div>
                <h3
                  id="confirm-title"
                  className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
                >
                  {confirmState.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {confirmState.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
                className="px-4 py-2 rounded-DEFAULT bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
