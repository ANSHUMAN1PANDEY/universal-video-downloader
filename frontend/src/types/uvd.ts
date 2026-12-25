export type ViewId =
  | 'dashboard'
  | 'downloader'
  | 'batch'
  | 'history'
  | 'downloads'
  | 'platforms'
  | 'pricing'
  | 'settings'
  | 'help';

export type PlanTier = 'free' | 'pro' | 'ultra';

export interface PlanInfo {
  id: PlanTier;
  name: string;
  max_file_size_bytes: number;
  max_file_size_label: string;
  max_duration_seconds: number;
  max_duration_label: string;
  retention_label: string;
  max_playlist_items: number;
  price_inr: number;
  price_usd: number;
}

export interface SessionPlanResponse {
  session_id: string;
  active_plan: PlanTier;
  limits: PlanInfo;
  all_plans: PlanInfo[];
}

export type JobStatus =
  | 'queued'
  | 'fetching_info'
  | 'downloading'
  | 'processing'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type DownloadMode = 'video' | 'audio' | 'playlist_item';

export interface PlaylistEntry {
  index: number;
  id: string;
  url: string;
  title: string;
  duration_seconds?: number | null;
  duration_text: string;
  thumbnail?: string | null;
  creator?: string | null;
}

export interface InspectResponse {
  url: string;
  platform: string;
  platform_name: string;
  is_playlist: boolean;
  playlist_title?: string | null;
  playlist_count: number;
  playlist_items: PlaylistEntry[];
  title: string;
  creator: string;
  duration_seconds?: number | null;
  duration_text: string;
  thumbnail?: string | null;
  available_resolutions: string[];
  video_formats: string[];
  audio_formats: string[];
  size_estimates: Record<string, string>;
  size_estimates_bytes?: Record<string, number>;
  duplicate_in_history: boolean;
  active_plan?: PlanTier;
  limit_exceeded?: boolean;
  limit_reason?: string | null;
  required_plan?: PlanTier | null;
}

export interface JobRecord {
  id: string;
  url: string;
  title: string;
  creator: string;
  thumbnail?: string | null;
  duration_text: string;
  platform: string;
  mode: DownloadMode;
  quality: string;
  format: string;
  status: JobStatus;
  phase: string;
  progress: number;
  downloaded_bytes: number;
  total_bytes?: number | null;
  speed_bytes_per_sec?: number | null;
  speed_text: string;
  eta_seconds?: number | null;
  eta_text: string;
  file_name?: string | null;
  file_available?: boolean;
  file_size_bytes?: number | null;
  file_size_text: string;
  error_message?: string | null;
  skip_history: boolean;
  created_at: string;
  updated_at: string;
}

export interface StatsSummary {
  total: number;
  completed: number;
  active: number;
  failed: number;
  storage_bytes: number;
  storage_text: string;
}

export interface UserSettings {
  defaultQuality: string;
  defaultFormat: string;
  warnDuplicate: boolean;
  desktopNotifications: boolean;
  privateMode: boolean;
  customMascotDataUrl?: string | null;
}

export interface AppNotification {
  id: string;
  text: string;
  time: string;
  read: boolean;
}

export type FeedbackCategory = 'complaint' | 'improvement' | 'bug' | 'feature' | 'query';
