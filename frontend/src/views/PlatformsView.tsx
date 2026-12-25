import React from 'react';
import { PLATFORMS } from '../data/platforms';

export function PlatformsView({
  onSelectPlatformUrl,
}: {
  onSelectPlatformUrl: (url: string) => void;
}) {
  const list = Object.values(PLATFORMS).filter((p) => p.id !== 'web');

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Supported Media Platforms
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Powered by yt-dlp + FFmpeg across 1000+ public video and audio hosts (excluding DRM-protected streams)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {list.map((p) => (
          <article
            key={p.id}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center"
                dangerouslySetInnerHTML={{ __html: p.svg }}
              />
              <div>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {p.name}
                </h3>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Max: {p.maxRes}
                </span>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Formats: {p.formats.join(', ')}
            </p>
            <button
              type="button"
              onClick={() => onSelectPlatformUrl(p.sampleUrl)}
              className="w-full py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary transition-colors"
            >
              Open in Downloader
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
