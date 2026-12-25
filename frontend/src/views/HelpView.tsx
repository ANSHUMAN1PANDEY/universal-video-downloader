import React from 'react';

export function HelpView({
  onOpenFeedback,
  onOpenTerms,
}: {
  onOpenFeedback: () => void;
  onOpenTerms: () => void;
}) {
  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-2">
          <span className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary" aria-hidden="true">
            link
          </span>
          <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            1. Paste &amp; Inspect
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Paste any public video, audio, or playlist URL. Universal Video Downloader (UVD) probes live streams via yt-dlp to list genuine resolutions and durations.
          </p>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-2">
          <span className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary" aria-hidden="true">
            tune
          </span>
          <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            2. Free, Pro &amp; Ultra
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Files up to 2 GB download free with 30 min file retention. Pro (₹25/mo · 3 GB) and Ultra (₹50/mo · 5 GB) unlock larger downloads, longer retention, and bigger playlists.
          </p>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-2">
          <span className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary" aria-hidden="true">
            verified_user
          </span>
          <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            3. Platform Limitations
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            DRM-protected services (Netflix, Prime Video, Spotify) and private/login-gated content cannot be extracted. Real-time progress reflects actual network bytes and FFmpeg processing.
          </p>
        </article>
      </div>

      {/* Legal Notice + Complaints & Feedback Card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-chart-amber/50 rounded-xl p-6 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-title-lg text-chart-amber" aria-hidden="true">
              gavel
            </span>
            <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Copyright &amp; Legal Disclaimer
            </h3>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Do not use Universal Video Downloader (UVD) to download copyrighted, pirated, fake, or illegal material. Downloading unauthorized copyrighted content may violate local law and platform Terms of Service. Users bear full legal responsibility for their downloads; this website is not responsible for misuse.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenTerms}
              className="clay-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                policy
              </span>
              <span>View Terms &amp; Takedown Policy</span>
            </button>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-lg text-light-primary dark:text-dark-primary" aria-hidden="true">
                support_agent
              </span>
              <h3 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Complaints, Improvements &amp; Contact
              </h3>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Have a complaint, copyright query, bug report, or improvement idea? Submit it privately through our feedback &amp; support form.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenFeedback}
              className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-DEFAULT font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                rate_review
              </span>
              <span>Submit Feedback / Complaint</span>
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
