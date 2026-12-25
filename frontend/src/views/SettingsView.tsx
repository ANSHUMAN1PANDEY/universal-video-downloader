import React from 'react';
import { api } from '../api/client';
import type { StatsSummary, UserSettings } from '../types/uvd';
import { MascotAvatar } from '../components/ScooterMascot';

export function SettingsView({
  isDark,
  onToggleTheme,
  is3D,
  onToggle3D,
  settings,
  onUpdateSettings,
  stats,
  onToast,
  onConfirm,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
  is3D: boolean;
  onToggle3D: () => void;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  stats: StatsSummary;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
  onConfirm: (title: string, msg: string, action: () => void) => void;
}) {
  const handleMascotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({ customMascotDataUrl: reader.result });
        onToast('Custom scooter mascot updated!', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {/* Appearance & Defaults */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Appearance &amp; Defaults
          </h2>

          <div className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Theme Polarity
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Current: {isDark ? 'Dark Mode' : 'Light Mode'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="clay-pill px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
            >
              Toggle Theme
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                3D Tactile Clay Style
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Current: {is3D ? '3D Tactile Enabled' : 'Flat Stitch UI'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggle3D}
              className="clay-pill px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
            >
              {is3D ? 'Switch to Flat' : 'Enable 3D'}
            </button>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <label htmlFor="setting-default-quality" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Default Video Quality
            </label>
            <select
              id="setting-default-quality"
              value={settings.defaultQuality}
              onChange={(e) => onUpdateSettings({ defaultQuality: e.target.value })}
              className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm py-2 px-3"
            >
              <option value="4K">4K (2160p)</option>
              <option value="1080p">Full HD (1080p)</option>
              <option value="720p">HD (720p)</option>
              <option value="480p">SD (480p)</option>
            </select>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <label htmlFor="setting-default-format" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Default File Format
            </label>
            <select
              id="setting-default-format"
              value={settings.defaultFormat}
              onChange={(e) => onUpdateSettings({ defaultFormat: e.target.value })}
              className="rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm py-2 px-3"
            >
              <option value="MP4">MP4 (H.264/AAC)</option>
              <option value="WebM">WebM (VP9)</option>
              <option value="MKV">MKV</option>
              <option value="MP3">MP3 (Audio Only)</option>
              <option value="M4A">M4A (Audio Only)</option>
            </select>
          </div>

          {/* Custom Scooter Mascot Upload */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 min-w-0">
              <MascotAvatar
                customSrc={settings.customMascotDataUrl}
                className="w-11 h-11 rounded-md object-cover border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
              />
              <div className="min-w-0">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Scooter Mascot Image
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  Upload PNG/JPG/SVG or place in public/assets/
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="cursor-pointer px-3 py-2 rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:bg-light-primary-container">
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleMascotUpload}
                  className="hidden"
                />
              </label>
              {settings.customMascotDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ customMascotDataUrl: null });
                    onToast('Restored default scooter mascot', 'success');
                  }}
                  className="px-3 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Preferences & Storage */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Preferences &amp; Storage
          </h2>

          <label className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Warn on duplicate URL
            </span>
            <input
              type="checkbox"
              checked={settings.warnDuplicate}
              onChange={(e) => onUpdateSettings({ warnDuplicate: e.target.checked })}
              className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
            />
          </label>

          <label className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Completion toast &amp; notifications
            </span>
            <input
              type="checkbox"
              checked={settings.desktopNotifications}
              onChange={(e) => onUpdateSettings({ desktopNotifications: e.target.checked })}
              className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
            />
          </label>

          <label className="flex items-center justify-between py-2 border-b border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Private mode (skip history logging)
            </span>
            <input
              type="checkbox"
              checked={settings.privateMode}
              onChange={(e) => onUpdateSettings({ privateMode: e.target.checked })}
              className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
            />
          </label>

          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Server Storage Cache
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {stats.storage_text} currently stored on disk
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onConfirm(
                  'Clear Downloaded Files Cache',
                  `Remove all completed/failed downloaded media files (${stats.storage_text}) from server disk?`,
                  async () => {
                    await api.clearStorage();
                    onToast('Downloaded files cleared from disk', 'success');
                  },
                )
              }
              className="px-4 py-2 rounded-DEFAULT bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm"
            >
              Clear Cache
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
