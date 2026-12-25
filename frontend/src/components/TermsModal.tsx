import React from 'react';

export function TermsModal({
  open,
  onClose,
  onOpenTakedown,
}: {
  open: boolean;
  onClose: () => void;
  onOpenTakedown: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/55 dark:bg-dark-scrim/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uvd-terms-title"
    >
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-chart-amber/15 text-chart-amber font-label text-label-sm mb-1.5">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                gavel
              </span>
              <span>Compliance &amp; Safe Harbor Policy</span>
            </span>
            <h3
              id="uvd-terms-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Terms of Use &amp; Copyright Takedown Policy
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms dialog"
            className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-3 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
          <div className="rounded-lg p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
              1. Authorized Media &amp; User Responsibility Only
            </p>
            <p>
              Universal Video Downloader (UVD) is strictly a personal backup and technical utility. You may only process URLs for content that you own, created yourself, hold written permission to download, or that is explicitly licensed under Creative Commons / public domain. You are solely responsible for verifying content rights and complying with applicable copyright law and source-platform Terms of Service.
            </p>
          </div>

          <div className="rounded-lg p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
              2. Strictly Prohibited Uses &amp; No DRM Bypass
            </p>
            <p>
              You may not use UVD to infringe copyrights, distribute pirated movies/music/videos, bypass DRM or subscription paywalls, harvest private/login-gated content, or run automated scraping abuse. UVD enforces a server-side domain &amp; URL blocklist and automatically rejects DRM-protected streaming services.
            </p>
          </div>

          <div className="rounded-lg p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
              3. Temporary Session-Isolated Processing
            </p>
            <p>
              UVD does not host, publish, index, or share a public library of user downloads. Processed files are isolated to your browser session and automatically deleted after the retention period (`30 min` on Free).
            </p>
          </div>

          <div className="rounded-lg p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-chart-amber/40">
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
              4. Copyright / DMCA Takedown Requests
            </p>
            <p>
              If you are a copyright owner or authorized agent and want a specific URL, channel, or domain blocked from processing on UVD, submit a takedown request using the <strong>Query / Takedown</strong> category in our Feedback &amp; Takedown form. Verified requests are added promptly to our server-side blocklist.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTakedown();
            }}
            className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-DEFAULT font-label text-label-sm"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              report
            </span>
            <span>Submit Takedown / Query</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="clay-pill px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
