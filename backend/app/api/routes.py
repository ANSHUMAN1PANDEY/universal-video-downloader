from __future__ import annotations

import asyncio
import io
import re
import uuid
import zipfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Query, Request
from fastapi.responses import FileResponse, StreamingResponse

from app.config import MAX_PLAYLIST_ITEMS, PLAN_LIMITS, RATE_LIMIT_INSPECT_PER_MIN, RATE_LIMIT_JOBS_PER_MIN
from app.models import (
    BatchCreateRequest,
    BatchUrlAnalyzeRequest,
    CreateJobRequest,
    FeedbackRecord,
    FeedbackRequest,
    InspectRequest,
    InspectResponse,
    JobRecord,
    PlanInfo,
    PlanTier,
    SessionPlanResponse,
    SetPlanRequest,
    StatsSummary,
)
from app.services.inspector import (
    MediaInspectionError,
    UrlValidationError,
    detect_platform,
    inspect_media_url,
    validate_public_url,
)
from app.services.mailer import send_feedback_email
from app.services.queue_manager import QueueManager
from app.services.rate_limit import SlidingWindowLimiter, get_client_ip
from app.services.storage import JobStore

_SESSION_RE = re.compile(r"^[A-Za-z0-9_-]{4,64}$")


def _resolve_session_id(
    header_sid: str | None = None,
    query_sid: str | None = None,
) -> str:
    raw = (header_sid or query_sid or "").strip()
    if raw and _SESSION_RE.match(raw):
        return raw
    return "default"


def create_router(store: JobStore, queue: QueueManager) -> APIRouter:
    router = APIRouter(prefix="/api")
    inspect_limiter = SlidingWindowLimiter(RATE_LIMIT_INSPECT_PER_MIN, 60.0)
    jobs_limiter = SlidingWindowLimiter(RATE_LIMIT_JOBS_PER_MIN, 60.0)

    @router.get("/health")
    async def health() -> dict[str, Any]:
        return {
            "status": "ok",
            "service": "Universal Video Downloader (UVD)",
            "max_playlist_items": MAX_PLAYLIST_ITEMS,
        }

    @router.get("/plan", response_model=SessionPlanResponse)
    async def get_plan(x_uvd_session: str | None = Header(default=None)) -> SessionPlanResponse:
        sid = _resolve_session_id(x_uvd_session)
        active: PlanTier = store.get_session_plan(sid)  # type: ignore[assignment]
        all_plans = [PlanInfo(**PLAN_LIMITS[k]) for k in ("free", "pro", "ultra")]
        return SessionPlanResponse(
            session_id=sid,
            active_plan=active,
            limits=PlanInfo(**PLAN_LIMITS[active]),
            all_plans=all_plans,
        )

    @router.post("/plan", response_model=SessionPlanResponse)
    async def set_plan(
        req: SetPlanRequest,
        x_uvd_session: str | None = Header(default=None),
    ) -> SessionPlanResponse:
        sid = _resolve_session_id(x_uvd_session)
        active: PlanTier = store.set_session_plan(sid, req.plan)  # type: ignore[assignment]
        all_plans = [PlanInfo(**PLAN_LIMITS[k]) for k in ("free", "pro", "ultra")]
        return SessionPlanResponse(
            session_id=sid,
            active_plan=active,
            limits=PlanInfo(**PLAN_LIMITS[active]),
            all_plans=all_plans,
        )

    @router.post("/feedback", response_model=FeedbackRecord)
    async def submit_feedback(
        req: FeedbackRequest,
        request: Request,
        background_tasks: BackgroundTasks,
        x_uvd_session: str | None = Header(default=None),
    ) -> FeedbackRecord:
        jobs_limiter.check(get_client_ip(request), "feedback submission")
        sid = _resolve_session_id(x_uvd_session)
        fid = uuid.uuid4().hex[:12]
        record = store.create_feedback(
            feedback_id=fid,
            session_id=sid,
            category=req.category,
            email=req.email,
            message=req.message,
        )
        background_tasks.add_task(send_feedback_email, record)
        return record

    @router.get("/events")
    async def events(
        session_id: str | None = Query(default=None),
        x_uvd_session: str | None = Header(default=None),
    ) -> StreamingResponse:
        sid = _resolve_session_id(x_uvd_session, session_id)
        return StreamingResponse(
            queue.event_stream(sid),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @router.post("/inspect", response_model=InspectResponse)
    async def inspect_url(
        req: InspectRequest,
        request: Request,
        x_uvd_session: str | None = Header(default=None),
    ) -> InspectResponse:
        inspect_limiter.check(get_client_ip(request), "URL inspection")
        sid = _resolve_session_id(x_uvd_session)
        try:
            return await asyncio.to_thread(
                inspect_media_url, req.url, store, req.force_playlist, sid
            )
        except UrlValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except MediaInspectionError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    @router.get("/jobs", response_model=list[JobRecord])
    async def list_jobs(x_uvd_session: str | None = Header(default=None)) -> list[JobRecord]:
        sid = _resolve_session_id(x_uvd_session)
        return store.list_jobs(session_id=sid)

    @router.get("/stats", response_model=StatsSummary)
    async def stats(x_uvd_session: str | None = Header(default=None)) -> StatsSummary:
        sid = _resolve_session_id(x_uvd_session)
        return store.get_stats(session_id=sid)

    @router.post("/jobs", response_model=JobRecord)
    async def create_job(
        req: CreateJobRequest,
        request: Request,
        x_uvd_session: str | None = Header(default=None),
    ) -> JobRecord:
        jobs_limiter.check(get_client_ip(request), "download queue")
        sid = _resolve_session_id(x_uvd_session)
        active_plan = store.get_session_plan(sid)
        plan_cfg = PLAN_LIMITS[active_plan]
        if req.estimated_size_bytes and req.estimated_size_bytes > plan_cfg["max_file_size_bytes"]:
            raise HTTPException(
                status_code=402,
                detail=f"Estimated file size exceeds your {plan_cfg['name']} plan limit ({plan_cfg['max_file_size_label']}). Upgrade to Pro or Ultra to download.",
            )
        try:
            return queue.enqueue(req, session_id=sid)
        except UrlValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/jobs/batch", response_model=list[JobRecord])
    async def create_batch_jobs(
        req: BatchCreateRequest,
        request: Request,
        x_uvd_session: str | None = Header(default=None),
    ) -> list[JobRecord]:
        jobs_limiter.check(get_client_ip(request), "batch downloads")
        sid = _resolve_session_id(x_uvd_session)
        active_plan = store.get_session_plan(sid)
        plan_cfg = PLAN_LIMITS[active_plan]
        max_items = min(MAX_PLAYLIST_ITEMS, int(plan_cfg["max_playlist_items"]))
        if len(req.items) > max_items:
            raise HTTPException(
                status_code=402,
                detail=f"Your {plan_cfg['name']} plan allows up to {max_items} items per batch/playlist. Upgrade to Pro or Ultra for larger playlists.",
            )
        batch_items = [item.model_copy(update={"auto_start": req.start_all}) for item in req.items]
        try:
            return queue.enqueue_batch(batch_items, session_id=sid)
        except UrlValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/jobs/batch-urls", response_model=list[JobRecord])
    async def create_batch_from_urls(
        req: BatchUrlAnalyzeRequest,
        request: Request,
        x_uvd_session: str | None = Header(default=None),
    ) -> list[JobRecord]:
        jobs_limiter.check(get_client_ip(request), "batch URL analysis")
        sid = _resolve_session_id(x_uvd_session)
        if len(req.urls) > MAX_PLAYLIST_ITEMS:
            raise HTTPException(
                status_code=400,
                detail=f"You can paste up to {MAX_PLAYLIST_ITEMS} URLs per batch.",
            )
        sem = asyncio.Semaphore(4)

        async def _inspect_and_expand(raw_url: str) -> list[CreateJobRequest]:
            clean = validate_public_url(raw_url)
            platform_id, platform_name = detect_platform(clean)
            title = f"{platform_name} Media"
            creator = platform_name
            thumbnail = None
            duration_text = "--:--"
            async with sem:
                try:
                    inspected = await asyncio.to_thread(inspect_media_url, clean, store, False, sid)
                    if inspected.is_playlist and inspected.playlist_items:
                        return [
                            CreateJobRequest(
                                url=entry.url,
                                mode="audio" if req.default_format.upper() in ("MP3", "M4A") else "playlist_item",
                                resolution=req.default_quality,
                                format=req.default_format,
                                title=entry.title,
                                creator=entry.creator or inspected.creator,
                                thumbnail=entry.thumbnail or inspected.thumbnail,
                                duration_text=entry.duration_text,
                                platform=inspected.platform,
                                skip_history=req.skip_history,
                                auto_start=req.auto_start,
                            )
                            for entry in inspected.playlist_items[:MAX_PLAYLIST_ITEMS]
                        ]
                    title = inspected.title
                    creator = inspected.creator
                    thumbnail = inspected.thumbnail
                    duration_text = inspected.duration_text
                    platform_id = inspected.platform
                except Exception:
                    pass

            return [
                CreateJobRequest(
                    url=clean,
                    mode="audio" if req.default_format.upper() in ("MP3", "M4A") else "video",
                    resolution=req.default_quality,
                    format=req.default_format,
                    title=title,
                    creator=creator,
                    thumbnail=thumbnail,
                    duration_text=duration_text,
                    platform=platform_id,
                    skip_history=req.skip_history,
                    auto_start=req.auto_start,
                )
            ]

        try:
            nested = await asyncio.gather(*(_inspect_and_expand(u) for u in req.urls))
        except UrlValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        collected: list[CreateJobRequest] = []
        for group in nested:
            for item in group:
                if len(collected) >= MAX_PLAYLIST_ITEMS:
                    break
                collected.append(item)
        try:
            return queue.enqueue_batch(collected, session_id=sid)
        except UrlValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/jobs/start-all")
    async def start_all(x_uvd_session: str | None = Header(default=None)) -> dict[str, int]:
        sid = _resolve_session_id(x_uvd_session)
        started = queue.start_all_queued(session_id=sid)
        return {"started": started}

    @router.post("/jobs/{job_id}/pause", response_model=JobRecord)
    async def pause_job(job_id: str, x_uvd_session: str | None = Header(default=None)) -> JobRecord:
        sid = _resolve_session_id(x_uvd_session)
        job = queue.pause_job(job_id, session_id=sid)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return job

    @router.post("/jobs/{job_id}/resume", response_model=JobRecord)
    async def resume_job(job_id: str, x_uvd_session: str | None = Header(default=None)) -> JobRecord:
        sid = _resolve_session_id(x_uvd_session)
        job = queue.resume_or_retry_job(job_id, session_id=sid)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return job

    @router.post("/jobs/{job_id}/cancel", response_model=JobRecord)
    async def cancel_job(job_id: str, x_uvd_session: str | None = Header(default=None)) -> JobRecord:
        sid = _resolve_session_id(x_uvd_session)
        job = queue.cancel_job(job_id, session_id=sid)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return job

    @router.delete("/jobs/{job_id}")
    async def delete_job(job_id: str, x_uvd_session: str | None = Header(default=None)) -> dict[str, bool]:
        sid = _resolve_session_id(x_uvd_session)
        queue.cancel_job(job_id, session_id=sid)
        ok = store.delete_job(job_id, session_id=sid)
        if not ok:
            raise HTTPException(status_code=404, detail="Job not found")
        queue.emit_snapshot_or_stats(sid)
        return {"deleted": True}

    @router.delete("/history")
    async def clear_history(x_uvd_session: str | None = Header(default=None)) -> dict[str, int]:
        sid = _resolve_session_id(x_uvd_session)
        count = store.clear_history(session_id=sid)
        queue.emit_snapshot_or_stats(sid)
        return {"cleared": count}

    @router.post("/storage/clear")
    async def clear_storage(x_uvd_session: str | None = Header(default=None)) -> dict[str, Any]:
        sid = _resolve_session_id(x_uvd_session)
        removed = store.clear_storage_cache(session_id=sid)
        queue.emit_snapshot_or_stats(sid)
        return {"removed_bytes": removed}

    @router.get("/jobs/{job_id}/file")
    async def download_file(
        job_id: str,
        session_id: str | None = Query(default=None),
        x_uvd_session: str | None = Header(default=None),
    ) -> FileResponse:
        sid = _resolve_session_id(x_uvd_session, session_id)
        job = store.get_job(job_id, session_id=sid)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        path = store.get_job_file_path(job_id, session_id=sid)
        if not path or not path.is_file():
            raise HTTPException(
                status_code=404,
                detail="File expired or cleared from server storage. Click Download Again to fetch a fresh copy.",
            )
        return FileResponse(
            path=str(path),
            filename=job.file_name or path.name,
            media_type="application/octet-stream",
        )

    @router.get("/jobs/bundle/zip")
    async def download_zip(
        ids: str = Query(..., description="Comma-separated completed job IDs"),
        session_id: str | None = Query(default=None),
        x_uvd_session: str | None = Header(default=None),
    ) -> StreamingResponse:
        sid = _resolve_session_id(x_uvd_session, session_id)
        job_ids = [jid.strip() for jid in ids.split(",") if jid.strip()]
        files: list[tuple[str, Path]] = []
        for jid in job_ids:
            job = store.get_job(jid, session_id=sid)
            p = store.get_job_file_path(jid, session_id=sid)
            if job and p and p.is_file():
                files.append((job.file_name or p.name, p))
        if not files:
            raise HTTPException(status_code=404, detail="No completed files available for ZIP archive")

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_STORED) as zf:
            seen: set[str] = set()
            for fname, fpath in files:
                arcname = fname
                if arcname in seen:
                    stem = Path(fname).stem
                    suf = Path(fname).suffix
                    arcname = f"{stem}_{len(seen)}{suf}"
                seen.add(arcname)
                zf.write(fpath, arcname=arcname)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/zip",
            headers={"Content-Disposition": 'attachment; filename="uvd-playlist-bundle.zip"'},
        )

    return router
