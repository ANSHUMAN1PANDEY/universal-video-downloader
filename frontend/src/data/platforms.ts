export interface PlatformInfo {
  id: string;
  name: string;
  sampleUrl: string;
  formats: string[];
  maxRes: string;
  svg: string;
}

export const PLATFORMS: Record<string, PlatformInfo> = {
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    sampleUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    formats: ['MP4', 'WebM', 'MKV', 'MP3', 'M4A'],
    maxRes: '4K',
    // 3D clay crimson film-play badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(225,29,72,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdYt3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#BE123C"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdYt3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><rect x="5.5" y="7" width="13" height="10" rx="2.5" fill="none" stroke="#FFFFFF" stroke-width="1.7"/><polygon points="10.5,9.5 15,12 10.5,14.5" fill="#FFFFFF"/></svg>',
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    sampleUrl: 'https://www.instagram.com/reel/',
    formats: ['MP4', 'M4A', 'MP3'],
    maxRes: '1080p',
    // 3D clay sunset aperture-reel badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(236,72,153,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdReelGrad" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FB923C"/><stop offset="55%" stop-color="#EC4899"/><stop offset="100%" stop-color="#6366F1"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdReelGrad)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-dasharray="6 2.5"/><polygon points="10.5,9.6 15,12 10.5,14.4" fill="#FFFFFF"/></svg>',
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    sampleUrl: 'https://www.facebook.com/watch/',
    formats: ['MP4', 'MP3', 'M4A'],
    maxRes: '1080p',
    // 3D clay cobalt social-stream badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(37,99,235,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdFb3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdFb3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><circle cx="9" cy="12" r="2" fill="#FFFFFF"/><circle cx="15" cy="8.5" r="2" fill="#FFFFFF"/><circle cx="15" cy="15.5" r="2" fill="#FFFFFF"/><path d="M10.7 11.1 L13.4 9.4 M10.7 12.9 L13.4 14.6" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/></svg>',
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    sampleUrl: 'https://www.tiktok.com/',
    formats: ['MP4', 'MP3', 'M4A'],
    maxRes: '1080p',
    // 3D clay kinetic equalizer-clip badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(24,24,27,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdTt3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#3F3F46"/><stop offset="100%" stop-color="#09090B"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdTt3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="1.2" stroke-linecap="round"/><rect x="6.5" y="10" width="2.4" height="7" rx="1.2" fill="#22D3EE"/><rect x="10.8" y="6.5" width="2.4" height="10.5" rx="1.2" fill="#FFFFFF"/><rect x="15.1" y="8.5" width="2.4" height="8.5" rx="1.2" fill="#F43F5E"/></svg>',
  },
  x: {
    id: 'x',
    name: 'X (Twitter)',
    sampleUrl: 'https://x.com/',
    formats: ['MP4', 'MP3'],
    maxRes: '1080p',
    // 3D clay slate micro-feed pulse badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(30,41,59,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdX3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdX3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="1.2" stroke-linecap="round"/><path d="M6.5 9.5 H17.5 M6.5 13 H14.5 M6.5 16.5 H11.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/><circle cx="16.5" cy="15.5" r="2" fill="#38BDF8"/></svg>',
  },
  vimeo: {
    id: 'vimeo',
    name: 'Vimeo',
    sampleUrl: 'https://vimeo.com/1084537',
    formats: ['MP4', 'WebM', 'MKV'],
    maxRes: '4K',
    // 3D clay cyan cinema-prism badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(14,165,233,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdVm3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdVm3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><polygon points="12,6 18,10 15.8,17.2 8.2,17.2 6,10" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><polygon points="10.8,9.8 14.5,12 10.8,14.2" fill="#FFFFFF"/></svg>',
  },
  reddit: {
    id: 'reddit',
    name: 'Reddit',
    sampleUrl: 'https://www.reddit.com/',
    formats: ['MP4', 'MP3'],
    maxRes: '1080p',
    // 3D clay tangerine forum-thread badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(234,88,12,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdRd3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FB923C"/><stop offset="100%" stop-color="#C2410C"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdRd3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><path d="M6.5 8.5 A2 2 0 0 1 8.5 6.5 H15.5 A2 2 0 0 1 17.5 8.5 V13.5 A2 2 0 0 1 15.5 15.5 H11 L7.8 18 V15.5 A2 2 0 0 1 6.5 13.5 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><circle cx="10" cy="11" r="1" fill="#FFFFFF"/><circle cx="14" cy="11" r="1" fill="#FFFFFF"/></svg>',
  },
  dailymotion: {
    id: 'dailymotion',
    name: 'Dailymotion',
    sampleUrl: 'https://www.dailymotion.com/',
    formats: ['MP4'],
    maxRes: '1080p',
    // 3D clay indigo motion-frames badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(29,78,216,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdDm3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#1E40AF"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdDm3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><rect x="6" y="7" width="8.5" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/><path d="M16.5 8.5 V15.5 M18.5 10 V14" stroke="#93C5FD" stroke-width="1.7" stroke-linecap="round"/></svg>',
  },
  twitch: {
    id: 'twitch',
    name: 'Twitch',
    sampleUrl: 'https://www.twitch.tv/',
    formats: ['MP4', 'MKV'],
    maxRes: '1080p',
    // 3D clay violet live-broadcast antenna badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(124,58,237,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdTw3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#A78BFA"/><stop offset="100%" stop-color="#6D28D9"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdTw3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#FFFFFF"/><path d="M8.5 8.5 A5 5 0 0 0 8.5 15.5 M15.5 8.5 A5 5 0 0 1 15.5 15.5" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/></svg>',
  },
  soundcloud: {
    id: 'soundcloud',
    name: 'SoundCloud',
    sampleUrl: 'https://soundcloud.com/',
    formats: ['MP3', 'M4A'],
    maxRes: 'Audio',
    // 3D clay amber audio-waveform badge (non-trademarked)
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(249,115,22,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdSc3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#EA580C"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdSc3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><path d="M6.5 13.5 V10.5 M9.2 15.5 V8.5 M12 16.5 V7.5 M14.8 15 V9 M17.5 13.5 V10.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/></svg>',
  },
  web: {
    id: 'web',
    name: 'Web Media',
    sampleUrl: '',
    formats: ['MP4', 'WebM', 'MKV', 'MP3', 'M4A'],
    maxRes: 'Auto',
    svg: '<svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0 drop-shadow-[0_2px_3px_rgba(37,99,235,0.35)]" aria-hidden="true"><defs><linearGradient id="uvdWeb3d" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#uvdWeb3d)"/><path d="M5 4.5 H19" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="12" r="5" fill="none" stroke="#FFFFFF" stroke-width="1.7"/><path d="M7 12 H17 M12 7 A8 8 0 0 1 12 17 M12 7 A8 8 0 0 0 12 17" fill="none" stroke="#FFFFFF" stroke-width="1.3"/></svg>',
  },
};

export function detectPlatform(url: string): PlatformInfo | null {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return PLATFORMS.youtube;
  if (lower.includes('instagram.com')) return PLATFORMS.instagram;
  if (lower.includes('facebook.com') || lower.includes('fb.watch')) return PLATFORMS.facebook;
  if (lower.includes('tiktok.com')) return PLATFORMS.tiktok;
  if (lower.includes('twitter.com') || lower.includes('x.com')) return PLATFORMS.x;
  if (lower.includes('vimeo.com')) return PLATFORMS.vimeo;
  if (lower.includes('reddit.com') || lower.includes('redd.it')) return PLATFORMS.reddit;
  if (lower.includes('dailymotion.com') || lower.includes('dai.ly')) return PLATFORMS.dailymotion;
  if (lower.includes('twitch.tv')) return PLATFORMS.twitch;
  if (lower.includes('soundcloud.com')) return PLATFORMS.soundcloud;
  return null;
}

export function getPlatformInfo(id: string): PlatformInfo {
  return PLATFORMS[id] || PLATFORMS.web;
}

export function isValidHttpUrl(str: string): boolean {
  try {
    const u = new URL(str.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}
