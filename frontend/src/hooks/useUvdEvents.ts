import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getSessionId } from '../api/client';
import type { JobRecord, StatsSummary } from '../types/uvd';

const EMPTY_STATS: StatsSummary = {
  total: 0,
  completed: 0,
  active: 0,
  failed: 0,
  storage_bytes: 0,
  storage_text: '0 B',
};

export function useUvdEvents(onJobCompleted?: (job: JobRecord) => void) {
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [stats, setStats] = useState<StatsSummary>(EMPTY_STATS);
  const [connected, setConnected] = useState(false);

  const onCompletedRef = useRef(onJobCompleted);
  onCompletedRef.current = onJobCompleted;

  const pendingJobsRef = useRef<Map<string, JobRecord>>(new Map());
  const pendingStatsRef = useRef<StatsSummary | null>(null);
  const prevStatusByIdRef = useRef<Map<string, string>>(new Map());
  const flushTimerRef = useRef<number | null>(null);

  const syncStatusCache = useCallback((list: JobRecord[]) => {
    const next = new Map<string, string>();
    for (const j of list) next.set(j.id, j.status);
    prevStatusByIdRef.current = next;
  }, []);

  const flushUpdates = useCallback(() => {
    flushTimerRef.current = null;
    const jobPatchMap = pendingJobsRef.current;
    if (jobPatchMap.size > 0) {
      const patches = Array.from(jobPatchMap.values());
      jobPatchMap.clear();
      const newlyCompleted: JobRecord[] = [];
      for (const updated of patches) {
        const prevStatus = prevStatusByIdRef.current.get(updated.id);
        prevStatusByIdRef.current.set(updated.id, updated.status);
        if (prevStatus !== 'completed' && updated.status === 'completed') {
          newlyCompleted.push(updated);
        }
      }
      setJobs((prev) => {
        const indexById = new Map<string, number>();
        for (let i = 0; i < prev.length; i += 1) {
          indexById.set(prev[i].id, i);
        }
        const next = [...prev];
        const prepends: JobRecord[] = [];
        for (const updated of patches) {
          const idx = indexById.get(updated.id);
          if (idx === undefined) {
            prepends.push(updated);
          } else {
            next[idx] = updated;
          }
        }
        return prepends.length > 0 ? [...prepends, ...next] : next;
      });
      if (newlyCompleted.length > 0 && onCompletedRef.current) {
        for (const item of newlyCompleted) {
          onCompletedRef.current(item);
        }
      }
    }
    if (pendingStatsRef.current) {
      const nextStats = pendingStatsRef.current;
      pendingStatsRef.current = null;
      setStats(nextStats);
    }
  }, []);

  const scheduleFlush = useCallback(
    (immediate = false) => {
      if (immediate) {
        if (flushTimerRef.current !== null) {
          window.clearTimeout(flushTimerRef.current);
          flushTimerRef.current = null;
        }
        flushUpdates();
        return;
      }
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(flushUpdates, 150);
      }
    },
    [flushUpdates],
  );

  const refresh = useCallback(async () => {
    try {
      const [jobList, statsData] = await Promise.all([api.listJobs(), api.getStats()]);
      const newlyCompleted: JobRecord[] = [];
      if (prevStatusByIdRef.current.size > 0) {
        for (const j of jobList) {
          const prev = prevStatusByIdRef.current.get(j.id);
          if (
            prev &&
            prev !== 'completed' &&
            j.status === 'completed'
          ) {
            newlyCompleted.push(j);
          }
        }
      }
      syncStatusCache(jobList);
      setJobs(jobList);
      setStats(statsData);
      if (newlyCompleted.length > 0 && onCompletedRef.current) {
        for (const item of newlyCompleted) {
          onCompletedRef.current(item);
        }
      }
    } catch {
      // backend might still be starting up
    }
  }, [syncStatusCache]);

  useEffect(() => {
    refresh();
    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource(`/api/events?session_id=${encodeURIComponent(getSessionId())}`);
      es.onopen = () => setConnected(true);
      es.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'snapshot') {
            pendingJobsRef.current.clear();
            pendingStatsRef.current = null;
            if (flushTimerRef.current !== null) {
              window.clearTimeout(flushTimerRef.current);
              flushTimerRef.current = null;
            }
            const list: JobRecord[] = msg.data.jobs || [];
            syncStatusCache(list);
            setJobs(list);
            setStats(msg.data.stats || EMPTY_STATS);
          } else if (msg.type === 'job_update') {
            const updated: JobRecord = msg.data;
            pendingJobsRef.current.set(updated.id, updated);
            const isControlOrTerminal =
              updated.status === 'paused' ||
              updated.status === 'cancelled' ||
              updated.status === 'completed' ||
              updated.status === 'failed';
            scheduleFlush(isControlOrTerminal && pendingJobsRef.current.size === 1);
          } else if (msg.type === 'stats_update') {
            pendingStatsRef.current = msg.data;
            scheduleFlush(false);
          }
        } catch {
          // ignore malformed keepalives
        }
      };
      es.onerror = () => {
        setConnected(false);
        es?.close();
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    // Safety-net sync every 5s while any job is active in case an SSE message is missed
    const safetyTimer = window.setInterval(() => {
      let hasActive = false;
      for (const status of prevStatusByIdRef.current.values()) {
        if (['queued', 'fetching_info', 'downloading', 'processing'].includes(status)) {
          hasActive = true;
          break;
        }
      }
      if (hasActive) {
        refresh();
      }
    }, 5000);

    return () => {
      disposed = true;
      window.clearInterval(safetyTimer);
      if (flushTimerRef.current !== null) window.clearTimeout(flushTimerRef.current);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      es?.close();
    };
  }, [refresh, scheduleFlush, syncStatusCache]);

  return { jobs, stats, connected, refresh };
}
