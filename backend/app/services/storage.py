from __future__ import annotations

import shutil
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.config import DB_PATH, DOWNLOADS_DIR
from app.models import FeedbackRecord, JobRecord, StatsSummary


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def format_bytes(num_bytes: int | float | None) -> str:
    if num_bytes is None or num_bytes <= 0:
        return "0 B"
    units = ["B", "KB", "MB", "GB", "TB"]
    val = float(num_bytes)
    idx = 0
    while val >= 1024.0 and idx < len(units) - 1:
        val /= 1024.0
        idx += 1
    if idx == 0:
        return f"{int(val)} B"
    return f"{val:.1f} {units[idx]}"


class JobStore:
    def __init__(self, db_path: Path = DB_PATH) -> None:
        self._db_path = db_path
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(str(self._db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        return self._conn

    def _init_db(self) -> None:
        with self._lock:
            conn = self._conn
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA synchronous=NORMAL")
            conn.execute("PRAGMA busy_timeout=5000")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL DEFAULT 'default',
                    url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    creator TEXT NOT NULL DEFAULT '',
                    thumbnail TEXT,
                    duration_text TEXT NOT NULL DEFAULT '--:--',
                    platform TEXT NOT NULL DEFAULT 'web',
                    mode TEXT NOT NULL DEFAULT 'video',
                    quality TEXT NOT NULL DEFAULT '1080p',
                    format TEXT NOT NULL DEFAULT 'MP4',
                    status TEXT NOT NULL DEFAULT 'queued',
                    phase TEXT NOT NULL DEFAULT 'queued',
                    progress REAL NOT NULL DEFAULT 0.0,
                    downloaded_bytes INTEGER NOT NULL DEFAULT 0,
                    total_bytes INTEGER,
                    speed_bytes_per_sec REAL,
                    speed_text TEXT NOT NULL DEFAULT '0 B/s',
                    eta_seconds INTEGER,
                    eta_text TEXT NOT NULL DEFAULT '--:--',
                    file_name TEXT,
                    file_path TEXT,
                    file_size_bytes INTEGER,
                    file_size_text TEXT NOT NULL DEFAULT '--',
                    error_message TEXT,
                    skip_history INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            cols = {
                r["name"] for r in conn.execute("PRAGMA table_info(jobs)").fetchall()
            }
            if "session_id" not in cols:
                conn.execute(
                    "ALTER TABLE jobs ADD COLUMN session_id TEXT NOT NULL DEFAULT 'default'"
                )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_jobs_session_created ON jobs(session_id, created_at DESC)"
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    session_id TEXT PRIMARY KEY,
                    plan TEXT NOT NULL DEFAULT 'free',
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS feedback (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL DEFAULT 'default',
                    category TEXT NOT NULL,
                    email TEXT NOT NULL DEFAULT '',
                    message TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            # Recover gracefully if server restarted mid-download
            conn.execute(
                """
                UPDATE jobs
                SET status = 'paused',
                    phase = 'paused',
                    speed_bytes_per_sec = 0,
                    speed_text = '0 B/s',
                    eta_text = '--:--',
                    updated_at = ?
                WHERE status IN ('downloading', 'processing', 'fetching_info')
                """,
                (utc_now_iso(),),
            )
            conn.commit()

    def _row_to_job(self, row: sqlite3.Row) -> JobRecord:
        fp = row["file_path"]
        file_available = bool(fp and Path(fp).is_file())
        return JobRecord(
            id=row["id"],
            session_id=row["session_id"] or "default",
            url=row["url"],
            title=row["title"],
            creator=row["creator"],
            thumbnail=row["thumbnail"],
            duration_text=row["duration_text"],
            platform=row["platform"],
            mode=row["mode"],
            quality=row["quality"],
            format=row["format"],
            status=row["status"],
            phase=row["phase"],
            progress=float(row["progress"]),
            downloaded_bytes=int(row["downloaded_bytes"]),
            total_bytes=row["total_bytes"],
            speed_bytes_per_sec=row["speed_bytes_per_sec"],
            speed_text=row["speed_text"],
            eta_seconds=row["eta_seconds"],
            eta_text=row["eta_text"],
            file_name=row["file_name"],
            file_available=file_available,
            file_size_bytes=row["file_size_bytes"],
            file_size_text=row["file_size_text"],
            error_message=row["error_message"],
            skip_history=bool(row["skip_history"]),
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )

    def create_job(self, data: dict[str, Any]) -> JobRecord:
        now = utc_now_iso()
        with self._lock:
            conn = self._conn
            conn.execute(
                """
                INSERT INTO jobs (
                    id, session_id, url, title, creator, thumbnail, duration_text, platform,
                    mode, quality, format, status, phase, progress,
                    downloaded_bytes, total_bytes, speed_bytes_per_sec, speed_text,
                    eta_seconds, eta_text, file_name, file_path, file_size_bytes,
                    file_size_text, error_message, skip_history, created_at, updated_at
                ) VALUES (
                    :id, :session_id, :url, :title, :creator, :thumbnail, :duration_text, :platform,
                    :mode, :quality, :format, :status, :phase, :progress,
                    :downloaded_bytes, :total_bytes, :speed_bytes_per_sec, :speed_text,
                    :eta_seconds, :eta_text, :file_name, :file_path, :file_size_bytes,
                    :file_size_text, :error_message, :skip_history, :created_at, :updated_at
                )
                """,
                {
                    "id": data["id"],
                    "session_id": data.get("session_id") or "default",
                    "url": data["url"],
                    "title": data.get("title") or "Untitled Media",
                    "creator": data.get("creator") or "",
                    "thumbnail": data.get("thumbnail"),
                    "duration_text": data.get("duration_text") or "--:--",
                    "platform": data.get("platform") or "web",
                    "mode": data.get("mode") or "video",
                    "quality": data.get("quality") or "1080p",
                    "format": data.get("format") or "MP4",
                    "status": data.get("status") or "queued",
                    "phase": data.get("phase") or "queued",
                    "progress": float(data.get("progress", 0.0)),
                    "downloaded_bytes": int(data.get("downloaded_bytes", 0)),
                    "total_bytes": data.get("total_bytes"),
                    "speed_bytes_per_sec": data.get("speed_bytes_per_sec"),
                    "speed_text": data.get("speed_text") or "0 B/s",
                    "eta_seconds": data.get("eta_seconds"),
                    "eta_text": data.get("eta_text") or "--:--",
                    "file_name": data.get("file_name"),
                    "file_path": data.get("file_path"),
                    "file_size_bytes": data.get("file_size_bytes"),
                    "file_size_text": data.get("file_size_text") or "--",
                    "error_message": data.get("error_message"),
                    "skip_history": 1 if data.get("skip_history") else 0,
                    "created_at": now,
                    "updated_at": now,
                },
            )
            conn.commit()
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (data["id"],)).fetchone()
            assert row is not None
            return self._row_to_job(row)

    def create_jobs_batch(self, items: list[dict[str, Any]]) -> list[JobRecord]:
        if not items:
            return []
        base_now = datetime.now(timezone.utc)
        rows_data: list[dict[str, Any]] = []
        ids: list[str] = []
        for idx, data in enumerate(items):
            ts = (base_now + timedelta(microseconds=idx * 100)).isoformat()
            ids.append(data["id"])
            rows_data.append(
                {
                    "id": data["id"],
                    "session_id": data.get("session_id") or "default",
                    "url": data["url"],
                    "title": data.get("title") or "Untitled Media",
                    "creator": data.get("creator") or "",
                    "thumbnail": data.get("thumbnail"),
                    "duration_text": data.get("duration_text") or "--:--",
                    "platform": data.get("platform") or "web",
                    "mode": data.get("mode") or "video",
                    "quality": data.get("quality") or "1080p",
                    "format": data.get("format") or "MP4",
                    "status": data.get("status") or "queued",
                    "phase": data.get("phase") or "queued",
                    "progress": float(data.get("progress", 0.0)),
                    "downloaded_bytes": int(data.get("downloaded_bytes", 0)),
                    "total_bytes": data.get("total_bytes"),
                    "speed_bytes_per_sec": data.get("speed_bytes_per_sec"),
                    "speed_text": data.get("speed_text") or "0 B/s",
                    "eta_seconds": data.get("eta_seconds"),
                    "eta_text": data.get("eta_text") or "--:--",
                    "file_name": data.get("file_name"),
                    "file_path": data.get("file_path"),
                    "file_size_bytes": data.get("file_size_bytes"),
                    "file_size_text": data.get("file_size_text") or "--",
                    "error_message": data.get("error_message"),
                    "skip_history": 1 if data.get("skip_history") else 0,
                    "created_at": ts,
                    "updated_at": ts,
                }
            )
        with self._lock:
            conn = self._conn
            conn.executemany(
                """
                INSERT INTO jobs (
                    id, session_id, url, title, creator, thumbnail, duration_text, platform,
                    mode, quality, format, status, phase, progress,
                    downloaded_bytes, total_bytes, speed_bytes_per_sec, speed_text,
                    eta_seconds, eta_text, file_name, file_path, file_size_bytes,
                    file_size_text, error_message, skip_history, created_at, updated_at
                ) VALUES (
                    :id, :session_id, :url, :title, :creator, :thumbnail, :duration_text, :platform,
                    :mode, :quality, :format, :status, :phase, :progress,
                    :downloaded_bytes, :total_bytes, :speed_bytes_per_sec, :speed_text,
                    :eta_seconds, :eta_text, :file_name, :file_path, :file_size_bytes,
                    :file_size_text, :error_message, :skip_history, :created_at, :updated_at
                )
                """,
                rows_data,
            )
            conn.commit()
            placeholders = ",".join("?" for _ in ids)
            fetched = conn.execute(
                f"SELECT * FROM jobs WHERE id IN ({placeholders}) ORDER BY created_at DESC",
                ids,
            ).fetchall()
            return [self._row_to_job(r) for r in fetched]

    def update_job(self, job_id: str, **fields: Any) -> JobRecord | None:
        if not fields:
            return self.get_job(job_id)
        fields["updated_at"] = utc_now_iso()
        if "skip_history" in fields:
            fields["skip_history"] = 1 if fields["skip_history"] else 0
        assignments = ", ".join(f"{k} = :{k}" for k in fields)
        params = {**fields, "id": job_id}
        with self._lock, self._connect() as conn:
            conn.execute(f"UPDATE jobs SET {assignments} WHERE id = :id", params)
            conn.commit()
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            return self._row_to_job(row) if row else None

    def get_job(self, job_id: str, session_id: str | None = None) -> JobRecord | None:
        with self._lock, self._connect() as conn:
            if session_id:
                row = conn.execute(
                    "SELECT * FROM jobs WHERE id = ? AND session_id = ?",
                    (job_id, session_id),
                ).fetchone()
            else:
                row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            return self._row_to_job(row) if row else None

    def get_job_file_path(self, job_id: str, session_id: str | None = None) -> Path | None:
        with self._lock, self._connect() as conn:
            if session_id:
                row = conn.execute(
                    "SELECT file_path FROM jobs WHERE id = ? AND session_id = ?",
                    (job_id, session_id),
                ).fetchone()
            else:
                row = conn.execute("SELECT file_path FROM jobs WHERE id = ?", (job_id,)).fetchone()
            if not row or not row["file_path"]:
                return None
            p = Path(row["file_path"])
            return p if p.is_file() else None

    def list_jobs(self, session_id: str | None = None, include_private: bool = True) -> list[JobRecord]:
        with self._lock, self._connect() as conn:
            if session_id:
                if include_private:
                    rows = conn.execute(
                        "SELECT * FROM jobs WHERE session_id = ? ORDER BY created_at DESC",
                        (session_id,),
                    ).fetchall()
                else:
                    rows = conn.execute(
                        "SELECT * FROM jobs WHERE session_id = ? AND skip_history = 0 ORDER BY created_at DESC",
                        (session_id,),
                    ).fetchall()
            else:
                if include_private:
                    rows = conn.execute("SELECT * FROM jobs ORDER BY created_at DESC").fetchall()
                else:
                    rows = conn.execute(
                        "SELECT * FROM jobs WHERE skip_history = 0 ORDER BY created_at DESC"
                    ).fetchall()
            return [self._row_to_job(r) for r in rows]

    def url_in_history(self, url: str, session_id: str | None = None) -> bool:
        with self._lock, self._connect() as conn:
            if session_id:
                row = conn.execute(
                    "SELECT 1 FROM jobs WHERE url = ? AND session_id = ? AND status = 'completed' LIMIT 1",
                    (url, session_id),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT 1 FROM jobs WHERE url = ? AND status = 'completed' LIMIT 1",
                    (url,),
                ).fetchone()
            return row is not None

    def delete_job(self, job_id: str, session_id: str | None = None) -> bool:
        with self._lock, self._connect() as conn:
            if session_id:
                cur = conn.execute(
                    "DELETE FROM jobs WHERE id = ? AND session_id = ?",
                    (job_id, session_id),
                )
            else:
                cur = conn.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
            conn.commit()
            deleted = cur.rowcount > 0
        if deleted:
            job_dir = DOWNLOADS_DIR / job_id
            if job_dir.exists():
                shutil.rmtree(job_dir, ignore_errors=True)
        return deleted

    def clear_history(self, session_id: str | None = None) -> int:
        with self._lock, self._connect() as conn:
            if session_id:
                rows = conn.execute(
                    "SELECT id FROM jobs WHERE session_id = ? AND status IN ('completed', 'failed', 'cancelled')",
                    (session_id,),
                ).fetchall()
                cur = conn.execute(
                    "DELETE FROM jobs WHERE session_id = ? AND status IN ('completed', 'failed', 'cancelled')",
                    (session_id,),
                )
            else:
                rows = conn.execute(
                    "SELECT id FROM jobs WHERE status IN ('completed', 'failed', 'cancelled')"
                ).fetchall()
                cur = conn.execute(
                    "DELETE FROM jobs WHERE status IN ('completed', 'failed', 'cancelled')"
                )
            conn.commit()
            for row in rows:
                job_dir = DOWNLOADS_DIR / row["id"]
                if job_dir.exists():
                    shutil.rmtree(job_dir, ignore_errors=True)
            return cur.rowcount

    def clear_storage_cache(self, session_id: str | None = None) -> int:
        removed_bytes = 0
        with self._lock, self._connect() as conn:
            if session_id:
                rows = conn.execute(
                    "SELECT id FROM jobs WHERE session_id = ? AND status IN ('completed', 'failed', 'cancelled')",
                    (session_id,),
                ).fetchall()
                conn.execute(
                    "UPDATE jobs SET file_path = NULL WHERE session_id = ? AND status IN ('completed', 'failed', 'cancelled')",
                    (session_id,),
                )
            else:
                rows = conn.execute(
                    "SELECT id FROM jobs WHERE status IN ('completed', 'failed', 'cancelled')"
                ).fetchall()
                conn.execute(
                    "UPDATE jobs SET file_path = NULL WHERE status IN ('completed', 'failed', 'cancelled')"
                )
            for row in rows:
                job_dir = DOWNLOADS_DIR / row["id"]
                if job_dir.exists():
                    for f in job_dir.rglob("*"):
                        if f.is_file():
                            removed_bytes += f.stat().st_size
                    shutil.rmtree(job_dir, ignore_errors=True)
            conn.commit()
        return removed_bytes

    def cleanup_expired_files(self, ttl_seconds: int) -> set[str]:
        cutoff = (datetime.now(timezone.utc) - timedelta(seconds=ttl_seconds)).isoformat()
        affected_sessions: set[str] = set()
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id, session_id FROM jobs
                WHERE file_path IS NOT NULL
                  AND status IN ('completed', 'failed', 'cancelled')
                  AND updated_at < ?
                """,
                (cutoff,),
            ).fetchall()
            for row in rows:
                job_dir = DOWNLOADS_DIR / row["id"]
                if job_dir.exists():
                    shutil.rmtree(job_dir, ignore_errors=True)
                affected_sessions.add(row["session_id"] or "default")
            if rows:
                ids = [r["id"] for r in rows]
                placeholders = ",".join("?" for _ in ids)
                conn.execute(
                    f"UPDATE jobs SET file_path = NULL WHERE id IN ({placeholders})",
                    ids,
                )
                conn.commit()
        return affected_sessions

    def get_stats(self, session_id: str | None = None) -> StatsSummary:
        with self._lock:
            conn = self._connect()
            if session_id:
                row = conn.execute(
                    """
                    SELECT
                        COUNT(*) AS total,
                        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
                        COALESCE(SUM(CASE WHEN status IN ('queued', 'fetching_info', 'downloading', 'processing', 'paused') THEN 1 ELSE 0 END), 0) AS active,
                        COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed,
                        COALESCE(SUM(CASE WHEN file_path IS NOT NULL THEN COALESCE(file_size_bytes, 0) ELSE 0 END), 0) AS storage_bytes
                    FROM jobs
                    WHERE session_id = ?
                    """,
                    (session_id,),
                ).fetchone()
            else:
                row = conn.execute(
                    """
                    SELECT
                        COUNT(*) AS total,
                        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed,
                        COALESCE(SUM(CASE WHEN status IN ('queued', 'fetching_info', 'downloading', 'processing', 'paused') THEN 1 ELSE 0 END), 0) AS active,
                        COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed,
                        COALESCE(SUM(CASE WHEN file_path IS NOT NULL THEN COALESCE(file_size_bytes, 0) ELSE 0 END), 0) AS storage_bytes
                    FROM jobs
                    """
                ).fetchone()
        total = int(row["total"] or 0) if row else 0
        completed = int(row["completed"] or 0) if row else 0
        active = int(row["active"] or 0) if row else 0
        failed = int(row["failed"] or 0) if row else 0
        storage_bytes = int(row["storage_bytes"] or 0) if row else 0
        return StatsSummary(
            total=total,
            completed=completed,
            active=active,
            failed=failed,
            storage_bytes=storage_bytes,
            storage_text=format_bytes(storage_bytes),
        )

    def get_session_plan(self, session_id: str) -> str:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT plan FROM sessions WHERE session_id = ?",
                (session_id,),
            ).fetchone()
        if row and row["plan"] in ("free", "pro", "ultra"):
            return row["plan"]
        return "free"

    def set_session_plan(self, session_id: str, plan: str) -> str:
        if plan not in ("free", "pro", "ultra"):
            plan = "free"
        now = utc_now_iso()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO sessions (session_id, plan, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(session_id) DO UPDATE SET plan = excluded.plan, updated_at = excluded.updated_at
                """,
                (session_id, plan, now),
            )
            conn.commit()
        return plan

    def create_feedback(
        self,
        feedback_id: str,
        session_id: str,
        category: str,
        email: str,
        message: str,
    ) -> FeedbackRecord:
        now = utc_now_iso()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO feedback (id, session_id, category, email, message, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (feedback_id, session_id, category, email.strip(), message.strip(), now),
            )
            conn.commit()
        return FeedbackRecord(
            id=feedback_id,
            session_id=session_id,
            category=category,  # type: ignore[arg-type]
            email=email.strip(),
            message=message.strip(),
            created_at=now,
        )
