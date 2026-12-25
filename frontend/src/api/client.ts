import type {
  DownloadMode,
  FeedbackCategory,
  InspectResponse,
  JobRecord,
  PlanTier,
  SessionPlanResponse,
  StatsSummary,
} from '../types/uvd';

const SESSION_STORAGE_KEY = 'uvd_session_id_v1';

export function getSessionId(): string {
  try {
    let sid = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sid || !/^[A-Za-z0-9_-]{4,64}$/.test(sid)) {
      sid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_STORAGE_KEY, sid);
    }
    return sid;
  } catch {
    return 'default';
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const sid = getSessionId();
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'X-UVD-Session': sid,
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = String(data.detail);
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => requestJson<{ status: string; service: string }>('/api/health'),

  inspectUrl: (url: string, forcePlaylist = false) =>
    requestJson<InspectResponse>('/api/inspect', {
      method: 'POST',
      body: JSON.stringify({ url, force_playlist: forcePlaylist }),
    }),

  listJobs: () => requestJson<JobRecord[]>('/api/jobs'),

  getStats: () => requestJson<StatsSummary>('/api/stats'),

  getPlan: () => requestJson<SessionPlanResponse>('/api/plan'),

  setPlan: (plan: PlanTier) =>
    requestJson<SessionPlanResponse>('/api/plan', {
      method: 'POST',
      body: JSON.stringify({ plan }),
    }),

  createJob: (payload: {
    url: string;
    mode: DownloadMode;
    resolution?: string | null;
    format: string;
    title?: string | null;
    creator?: string | null;
    thumbnail?: string | null;
    duration_text?: string | null;
    platform?: string | null;
    skip_history?: boolean;
    auto_start?: boolean;
    estimated_size_bytes?: number | null;
    duration_seconds?: number | null;
  }) =>
    requestJson<JobRecord>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createBatchJobs: (
    items: Array<{
      url: string;
      mode: DownloadMode;
      resolution?: string | null;
      format: string;
      title?: string | null;
      creator?: string | null;
      thumbnail?: string | null;
      duration_text?: string | null;
      platform?: string | null;
      skip_history?: boolean;
    }>,
    startAll = true,
  ) =>
    requestJson<JobRecord[]>('/api/jobs/batch', {
      method: 'POST',
      body: JSON.stringify({ items, start_all: startAll }),
    }),

  analyzeBatchUrls: (payload: {
    urls: string[];
    default_quality: string;
    default_format: string;
    skip_history?: boolean;
    auto_start?: boolean;
  }) =>
    requestJson<JobRecord[]>('/api/jobs/batch-urls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startAllJobs: () =>
    requestJson<{ started: number }>('/api/jobs/start-all', { method: 'POST' }),

  pauseJob: (jobId: string) =>
    requestJson<JobRecord>(`/api/jobs/${jobId}/pause`, { method: 'POST' }),

  resumeJob: (jobId: string) =>
    requestJson<JobRecord>(`/api/jobs/${jobId}/resume`, { method: 'POST' }),

  cancelJob: (jobId: string) =>
    requestJson<JobRecord>(`/api/jobs/${jobId}/cancel`, { method: 'POST' }),

  deleteJob: (jobId: string) =>
    requestJson<{ deleted: boolean }>(`/api/jobs/${jobId}`, { method: 'DELETE' }),

  clearHistory: () =>
    requestJson<{ cleared: number }>('/api/history', { method: 'DELETE' }),

  clearStorage: () =>
    requestJson<{ removed_bytes: number }>('/api/storage/clear', { method: 'POST' }),

  submitFeedback: (payload: { category: FeedbackCategory; email: string; message: string }) =>
    requestJson<{ id: string; created_at: string }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDownloadFileUrl: (jobId: string) =>
    `/api/jobs/${jobId}/file?session_id=${encodeURIComponent(getSessionId())}`,

  getZipDownloadUrl: (jobIds: string[]) =>
    `/api/jobs/bundle/zip?ids=${encodeURIComponent(jobIds.join(','))}&session_id=${encodeURIComponent(getSessionId())}`,
};
