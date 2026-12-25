from __future__ import annotations

import asyncio
import json
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import AsyncGenerator

from app.config import MAX_CONCURRENT_DOWNLOADS
from app.models import CreateJobRequest, JobRecord
from app.services.downloader import run_download_job
from app.services.inspector import detect_platform, validate_public_url
from app.services.storage import JobStore


class QueueManager:
    def __init__(self, store: JobStore, max_workers: int = MAX_CONCURRENT_DOWNLOADS) -> None:
        self._store = store
        self._executor = ThreadPoolExecutor(max_workers=max_workers, thread_name_prefix="uvd-worker")
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None
        # Map subscriber queue -> session_id
        self._subscribers: dict[asyncio.Queue[str], str] = {}
        self._paused_ids: set[str] = set()
        self._cancelled_ids: set[str] = set()
        self._in_flight_ids: set[str] = set()
        self._running_worker_ids: set[str] = set()

    def set_event_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def subscribe(self, session_id: str) -> asyncio.Queue[str]:
        q: asyncio.Queue[str] = asyncio.Queue(maxsize=200)
        with self._lock:
            self._subscribers[q] = session_id
        return q

    def unsubscribe(self, q: asyncio.Queue[str]) -> None:
        with self._lock:
            self._subscribers.pop(q, None)

    def _broadcast(self, event_type: str, data: dict, session_id: str) -> None:
        payload = json.dumps({"type": event_type, "data": data})
        with self._lock:
            loop = self._loop
            targets = [q for q, sid in self._subscribers.items() if sid == session_id]
        if not loop or not targets:
            return
        for q in targets:
            def _put(queue: asyncio.Queue[str] = q, msg: str = payload) -> None:
                if queue.full():
                    try:
                        queue.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                try:
                    queue.put_nowait(msg)
                except asyncio.QueueFull:
                    pass
            loop.call_soon_threadsafe(_put)

    def emit_job(self, job: JobRecord) -> None:
        self._broadcast("job_update", job.model_dump(), job.session_id)

    def emit_stats(self, session_id: str) -> None:
        self._broadcast("stats_update", self._store.get_stats(session_id=session_id).model_dump(), session_id)

    def emit_snapshot_or_stats(self, session_id: str) -> None:
        snapshot = {
            "jobs": [j.model_dump() for j in self._store.list_jobs(session_id=session_id)],
            "stats": self._store.get_stats(session_id=session_id).model_dump(),
        }
        self._broadcast("snapshot", snapshot, session_id)

    async def event_stream(self, session_id: str) -> AsyncGenerator[str, None]:
        q = self.subscribe(session_id)
        try:
            snapshot = {
                "type": "snapshot",
                "data": {
                    "jobs": [j.model_dump() for j in self._store.list_jobs(session_id=session_id)],
                    "stats": self._store.get_stats(session_id=session_id).model_dump(),
                },
            }
            yield f"data: {json.dumps(snapshot)}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            self.unsubscribe(q)

    def enqueue(self, req: CreateJobRequest, session_id: str = "default") -> JobRecord:
        clean_url = validate_public_url(req.url)
        platform_id = req.platform or detect_platform(clean_url)[0]
        is_audio = req.mode == "audio" or req.format.lower() in ("mp3", "m4a")
        quality = "Audio" if is_audio else (req.resolution or "1080p")

        job_id = uuid.uuid4().hex[:12]
        status = "queued" if req.auto_start else "paused"
        job = self._store.create_job(
            {
                "id": job_id,
                "session_id": session_id,
                "url": clean_url,
                "title": req.title or clean_url,
                "creator": req.creator or "",
                "thumbnail": req.thumbnail,
                "duration_text": req.duration_text or "--:--",
                "platform": platform_id,
                "mode": req.mode,
                "quality": quality,
                "format": req.format.upper(),
                "status": status,
                "phase": status,
                "progress": 0.0,
                "skip_history": req.skip_history,
            }
        )
        self.emit_job(job)
        self.emit_stats(session_id)

        if req.auto_start:
            self._submit_job(job.id, session_id)
        return job

    def enqueue_batch(self, items: list[CreateJobRequest], session_id: str = "default") -> list[JobRecord]:
        if not items:
            return []
        records_payload: list[dict] = []
        auto_start_ids: list[str] = []
        for req in items:
            clean_url = validate_public_url(req.url)
            platform_id = req.platform or detect_platform(clean_url)[0]
            is_audio = req.mode == "audio" or req.format.lower() in ("mp3", "m4a")
            quality = "Audio" if is_audio else (req.resolution or "1080p")
            job_id = uuid.uuid4().hex[:12]
            status = "queued" if req.auto_start else "paused"
            records_payload.append(
                {
                    "id": job_id,
                    "session_id": session_id,
                    "url": clean_url,
                    "title": req.title or clean_url,
                    "creator": req.creator or "",
                    "thumbnail": req.thumbnail,
                    "duration_text": req.duration_text or "--:--",
                    "platform": platform_id,
                    "mode": req.mode,
                    "quality": quality,
                    "format": req.format.upper(),
                    "status": status,
                    "phase": status,
                    "progress": 0.0,
                    "skip_history": req.skip_history,
                }
            )
            if req.auto_start:
                auto_start_ids.append(job_id)

        created = self._store.create_jobs_batch(records_payload)
        self.emit_snapshot_or_stats(session_id)
        for jid in auto_start_ids:
            self._submit_job(jid, session_id)
        return created

    def _submit_job(self, job_id: str, session_id: str) -> None:
        with self._lock:
            self._paused_ids.discard(job_id)
            self._cancelled_ids.discard(job_id)
            if job_id in self._in_flight_ids:
                return
            self._in_flight_ids.add(job_id)

        def _worker() -> None:
            with self._lock:
                if job_id in self._cancelled_ids or job_id in self._paused_ids:
                    self._in_flight_ids.discard(job_id)
                    return
                self._running_worker_ids.add(job_id)
            try:
                run_download_job(
                    job_id=job_id,
                    store=self._store,
                    emit_update=self._on_worker_update,
                    is_paused=lambda jid: jid in self._paused_ids,
                    is_cancelled=lambda jid: jid in self._cancelled_ids,
                )
            finally:
                with self._lock:
                    self._running_worker_ids.discard(job_id)
                    self._in_flight_ids.discard(job_id)
                self.emit_stats(session_id)

        self._executor.submit(_worker)

    def _on_worker_update(self, job: JobRecord) -> None:
        self.emit_job(job)
        if job.status in ("completed", "failed", "cancelled", "paused"):
            self.emit_stats(job.session_id)

    def pause_job(self, job_id: str, session_id: str | None = None) -> JobRecord | None:
        job = self._store.get_job(job_id, session_id=session_id)
        if not job:
            return None
        with self._lock:
            self._paused_ids.add(job_id)
            actively_running = job_id in self._running_worker_ids
            if not actively_running:
                self._in_flight_ids.discard(job_id)
        if job.status in ("queued", "fetching_info", "downloading", "processing", "paused"):
            updated = self._store.update_job(
                job_id, status="paused", phase="paused", speed_bytes_per_sec=0.0, speed_text="Paused"
            )
            if updated:
                self.emit_job(updated)
                self.emit_stats(updated.session_id)
                return updated
        return job

    def resume_or_retry_job(self, job_id: str, session_id: str | None = None) -> JobRecord | None:
        job = self._store.get_job(job_id, session_id=session_id)
        if not job:
            return None
        if job.status == "completed" and job.file_available:
            return job
        reset_progress = 0.0 if job.status in ("failed", "cancelled", "completed") else job.progress
        updated = self._store.update_job(
            job_id,
            status="queued",
            phase="queued",
            progress=reset_progress,
            speed_bytes_per_sec=0.0,
            speed_text="Queued",
            eta_text="--:--",
            error_message=None,
        )
        if updated:
            self.emit_job(updated)
            self.emit_stats(updated.session_id)
            self._submit_job(job_id, updated.session_id)
        return updated

    def cancel_job(self, job_id: str, session_id: str | None = None) -> JobRecord | None:
        job = self._store.get_job(job_id, session_id=session_id)
        if not job:
            return None
        with self._lock:
            self._cancelled_ids.add(job_id)
            actively_running = job_id in self._running_worker_ids
            if not actively_running:
                self._in_flight_ids.discard(job_id)
        if job.status in ("queued", "fetching_info", "downloading", "processing", "paused", "failed"):
            updated = self._store.update_job(
                job_id, status="cancelled", phase="cancelled", speed_bytes_per_sec=0.0, speed_text="Cancelled"
            )
            if updated:
                self.emit_job(updated)
                self.emit_stats(updated.session_id)
                return updated
        return job

    def start_all_queued(self, session_id: str) -> int:
        jobs_to_start: list[JobRecord] = []
        for job in self._store.list_jobs(session_id=session_id):
            if job.status in ("paused", "queued"):
                with self._lock:
                    already_running = job.id in self._in_flight_ids
                if not already_running:
                    jobs_to_start.append(job)
        for job in jobs_to_start:
            self._store.update_job(
                job.id,
                status="queued",
                phase="queued",
                speed_bytes_per_sec=0.0,
                speed_text="Queued",
                eta_text="--:--",
                error_message=None,
            )
            self._submit_job(job.id, session_id)
        if jobs_to_start:
            self.emit_snapshot_or_stats(session_id)
        return len(jobs_to_start)
