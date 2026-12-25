from __future__ import annotations

import shutil
import threading
import time
from pathlib import Path
from typing import Any, Callable

import yt_dlp

from app.config import DOWNLOADS_DIR, FFMPEG_PATH, MAX_FILE_SIZE_BYTES, NODE_PATH, PLAN_LIMITS, YTDLP_CACHE_DIR
from app.models import JobRecord
from app.services.inspector import _humanize_ytdlp_error, detect_platform, format_duration
from app.services.storage import JobStore, format_bytes


class DownloadPausedError(Exception):
    pass


class DownloadCancelledError(Exception):
    pass


def _parse_height(resolution: str | None) -> int | None:
    if not resolution:
        return 1080
    r = resolution.strip().lower()
    if r == "4k" or r == "2160p":
        return 2160
    digits = "".join(ch for ch in r if ch.isdigit())
    return int(digits) if digits else 1080


def _build_format_selector(mode: str, resolution: str | None, fmt: str) -> str:
    fmt_lower = fmt.lower()
    if mode == "audio" or fmt_lower in ("mp3", "m4a"):
        if fmt_lower == "m4a":
            return "bestaudio[ext=m4a]/bestaudio/best"
        return "bestaudio/best"

    h = _parse_height(resolution)
    if fmt_lower == "mp4":
        return (
            f"bestvideo[height<={h}][ext=mp4]+bestaudio[ext=m4a]/"
            f"bestvideo[height<={h}]+bestaudio/"
            f"best[height<={h}][ext=mp4]/best[height<={h}]/best"
        )
    if fmt_lower == "webm":
        return (
            f"bestvideo[height<={h}][ext=webm]+bestaudio[ext=webm]/"
            f"bestvideo[height<={h}]+bestaudio/"
            f"best[height<={h}]/best"
        )
    return f"bestvideo[height<={h}]+bestaudio/best[height<={h}]/best"


def run_download_job(
    job_id: str,
    store: JobStore,
    emit_update: Callable[[JobRecord], None],
    is_paused: Callable[[str], bool],
    is_cancelled: Callable[[str], bool],
) -> None:
    job = store.get_job(job_id)
    if not job:
        return

    job_dir = DOWNLOADS_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    # Track stream progression accurately across multi-stream downloads (video + audio)
    stream_state: dict[str, Any] = {
        "stream_index": 0,
        "stream_count": 1,
        "seen_filenames": set(),
        "last_emit": 0.0,
        "max_pct": 0.0,
        "final_filepath": None,
    }
    pp_stop_event = threading.Event()
    pp_started_lock = threading.Lock()
    pp_thread_started = False

    def _start_pp_heartbeat(phase_name: str) -> None:
        nonlocal pp_thread_started
        with pp_started_lock:
            if pp_thread_started:
                return
            pp_thread_started = True
        pp_stop_event.clear()

        def _beat() -> None:
            t0 = time.monotonic()
            pct = 96.0
            while not pp_stop_event.wait(1.5):
                if is_cancelled(job_id) or is_paused(job_id):
                    break
                elapsed = int(time.monotonic() - t0)
                pct = min(99.5, pct + 0.6)
                stream_state["max_pct"] = max(stream_state["max_pct"], pct)
                upd = store.update_job(
                    job_id,
                    status="processing",
                    phase=phase_name,
                    progress=round(pct, 1),
                    speed_bytes_per_sec=0.0,
                    speed_text=f"FFmpeg ({elapsed}s)",
                    eta_seconds=None,
                    eta_text="--:--",
                )
                if upd:
                    emit_update(upd)

        threading.Thread(target=_beat, name=f"uvd-pp-{job_id}", daemon=True).start()

    def check_control() -> None:
        if is_cancelled(job_id):
            raise DownloadCancelledError("Download cancelled by user.")
        if is_paused(job_id):
            raise DownloadPausedError("Download paused by user.")

    def on_progress(d: dict[str, Any]) -> None:
        check_control()

        status = d.get("status")
        filename = d.get("filename") or ""
        info_dict = d.get("info_dict") or {}
        req_formats = info_dict.get("requested_formats")
        if req_formats and isinstance(req_formats, list):
            stream_state["stream_count"] = max(1, len(req_formats))
        elif (
            info_dict.get("vcodec") not in (None, "none")
            and info_dict.get("acodec") in (None, "none")
            and job.mode != "audio"
        ):
            # Video-only stream means yt-dlp will download a separate audio stream next
            stream_state["stream_count"] = max(2, stream_state["stream_count"])

        if filename and filename not in stream_state["seen_filenames"]:
            stream_state["seen_filenames"].add(filename)
            stream_state["stream_index"] = len(stream_state["seen_filenames"])
            if len(stream_state["seen_filenames"]) >= 2:
                stream_state["stream_count"] = max(2, len(stream_state["seen_filenames"]))

        if status == "downloading":
            downloaded = int(d.get("downloaded_bytes") or 0)
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            total_int = int(total) if total else None
            speed = d.get("speed")
            eta = d.get("eta")

            stream_pct = 0.0
            if total_int and total_int > 0:
                stream_pct = min(100.0, max(0.0, (downloaded / total_int) * 100.0))

            # Map multi-stream progress smoothly into 0..95% (leaving 95..100% for ffmpeg merge/audio conversion)
            count = stream_state["stream_count"]
            idx = max(1, stream_state["stream_index"])
            if job.mode == "audio" or job.format.lower() in ("mp3", "m4a"):
                overall_pct = stream_pct * 0.92
                phase = "downloading_audio"
            elif count >= 2:
                if idx == 1:
                    overall_pct = stream_pct * 0.75
                    phase = "downloading_video"
                else:
                    overall_pct = 75.0 + (stream_pct * 0.20)
                    phase = "downloading_audio"
            else:
                overall_pct = stream_pct * 0.95
                phase = "downloading_video"

            # Keep progress monotonic when HLS/DASH fragment estimates fluctuate
            if overall_pct < stream_state["max_pct"]:
                overall_pct = stream_state["max_pct"]
            else:
                stream_state["max_pct"] = overall_pct

            now = time.monotonic()
            if now - stream_state["last_emit"] < 0.35 and stream_pct < 99.5:
                return
            stream_state["last_emit"] = now

            speed_text = f"{format_bytes(speed)}/s" if speed else "0 B/s"
            eta_text = format_duration(eta) if eta is not None else "--:--"

            updated = store.update_job(
                job_id,
                status="downloading",
                phase=phase,
                progress=round(overall_pct, 1),
                downloaded_bytes=downloaded,
                total_bytes=total_int,
                speed_bytes_per_sec=float(speed) if speed else 0.0,
                speed_text=speed_text,
                eta_seconds=int(eta) if eta is not None else None,
                eta_text=eta_text,
                error_message=None,
            )
            if updated:
                emit_update(updated)

        elif status == "finished":
            stream_state["final_filepath"] = filename or stream_state["final_filepath"]
            idx = max(1, stream_state["stream_index"])
            count = stream_state["stream_count"]
            if count >= 2 and idx == 1:
                pct = max(stream_state["max_pct"], 75.0)
                stream_state["max_pct"] = pct
                updated = store.update_job(
                    job_id,
                    status="downloading",
                    phase="downloading_audio",
                    progress=pct,
                    speed_bytes_per_sec=0.0,
                    speed_text="Fetching audio...",
                    eta_seconds=None,
                    eta_text="--:--",
                )
            else:
                pct = max(stream_state["max_pct"], 95.0)
                stream_state["max_pct"] = pct
                updated = store.update_job(
                    job_id,
                    status="processing",
                    phase="merging" if job.mode != "audio" else "extracting_audio",
                    progress=pct,
                    speed_bytes_per_sec=0.0,
                    speed_text="Processing",
                    eta_seconds=None,
                    eta_text="--:--",
                )
            if updated:
                emit_update(updated)

    def on_postprocessor(d: dict[str, Any]) -> None:
        check_control()
        pp_status = d.get("status")
        info_dict = d.get("info_dict") or {}
        if pp_status in ("started", "processing"):
            phase = "extracting_audio" if (job.mode == "audio" or job.format.lower() in ("mp3", "m4a")) else "merging"
            pct = max(stream_state["max_pct"], 96.0)
            stream_state["max_pct"] = pct
            updated = store.update_job(
                job_id,
                status="processing",
                phase=phase,
                progress=pct,
                speed_bytes_per_sec=0.0,
                speed_text="FFmpeg",
                eta_seconds=None,
                eta_text="--:--",
            )
            if updated:
                emit_update(updated)
            _start_pp_heartbeat(phase)
        elif pp_status == "finished":
            pp_stop_event.set()
            fp = info_dict.get("filepath")
            if fp:
                stream_state["final_filepath"] = fp

    # First mark as fetching_info
    updated = store.update_job(
        job_id,
        status="fetching_info",
        phase="resolving",
        error_message=None,
    )
    if updated:
        emit_update(updated)

    fmt_selector = _build_format_selector(job.mode, job.quality, job.format)
    fmt_lower = job.format.lower()
    is_audio = job.mode == "audio" or fmt_lower in ("mp3", "m4a")

    active_plan = store.get_session_plan(job.session_id)
    plan_cfg = PLAN_LIMITS.get(active_plan, PLAN_LIMITS["free"])
    plan_max_bytes = int(plan_cfg["max_file_size_bytes"])

    ydl_opts: dict[str, Any] = {
        "format": fmt_selector,
        "outtmpl": str(job_dir / "%(title).120B.%(ext)s"),
        "noplaylist": True,
        "continuedl": True,
        "overwrites": True,
        "quiet": True,
        "no_warnings": True,
        "progress_hooks": [on_progress],
        "postprocessor_hooks": [on_postprocessor],
        "socket_timeout": 15,
        "retries": 4,
        "fragment_retries": 4,
        "concurrent_fragment_downloads": 2,
        "http_chunk_size": 2097152,
        "max_filesize": min(MAX_FILE_SIZE_BYTES, plan_max_bytes),
        "cachedir": str(YTDLP_CACHE_DIR),
        "extractor_args": {"youtube": {"skip": ["translated_subs"]}},
    }
    if NODE_PATH:
        ydl_opts["js_runtimes"] = {"node": {"path": NODE_PATH}}
    if FFMPEG_PATH:
        ydl_opts["ffmpeg_location"] = str(Path(FFMPEG_PATH).parent)

    if is_audio:
        codec = "mp3" if fmt_lower == "mp3" else "m4a"
        pp_cfg: dict[str, Any] = {
            "key": "FFmpegExtractAudio",
            "preferredcodec": codec,
        }
        if codec == "mp3":
            pp_cfg["preferredquality"] = "192"
        ydl_opts["postprocessors"] = [pp_cfg]
    else:
        if fmt_lower in ("mp4", "webm", "mkv"):
            ydl_opts["merge_output_format"] = fmt_lower

    try:
        check_control()
        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(job.url, download=True)
        except (DownloadPausedError, DownloadCancelledError):
            raise
        except Exception as first_exc:
            if is_cancelled(job_id) or is_paused(job_id):
                raise
            # Fallback with remote EJS solver only if local cached extraction failed
            ydl_opts_remote = {**ydl_opts, "remote_components": ["ejs:github"]}
            with yt_dlp.YoutubeDL(ydl_opts_remote) as ydl:
                info = ydl.extract_info(job.url, download=True)

        pp_stop_event.set()
        check_control()

        # Update enriched metadata if job started with generic title
        if info:
            platform_id, _ = detect_platform(info.get("webpage_url") or job.url)
            thumb = info.get("thumbnail")
            if not thumb and info.get("thumbnails"):
                thumb = info["thumbnails"][-1].get("url")
            store.update_job(
                job_id,
                title=info.get("title") or job.title,
                creator=info.get("uploader") or info.get("channel") or job.creator,
                thumbnail=thumb or job.thumbnail,
                duration_text=format_duration(info.get("duration")) if info.get("duration") else job.duration_text,
                platform=platform_id or job.platform,
            )

        # Locate the final output file on disk
        final_file: Path | None = None
        if stream_state["final_filepath"] and Path(stream_state["final_filepath"]).is_file():
            final_file = Path(stream_state["final_filepath"])
        if not final_file and info:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl_name:
                prepared = ydl_name.prepare_filename(info)
            candidate = Path(prepared).with_suffix(f".{fmt_lower}")
            if candidate.is_file():
                final_file = candidate
            elif Path(prepared).is_file():
                final_file = Path(prepared)
        if not final_file:
            files = [
                p for p in job_dir.iterdir()
                if p.is_file() and not p.name.endswith((".part", ".ytdl", ".temp"))
            ]
            if files:
                files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
                final_file = files[0]

        if not final_file or not final_file.is_file():
            raise RuntimeError("Download finished but output file could not be located.")

        file_size = final_file.stat().st_size
        completed_job = store.update_job(
            job_id,
            status="completed",
            phase="completed",
            progress=100.0,
            downloaded_bytes=file_size,
            total_bytes=file_size,
            speed_bytes_per_sec=0.0,
            speed_text="Done",
            eta_seconds=0,
            eta_text="00:00",
            file_name=final_file.name,
            file_path=str(final_file),
            file_size_bytes=file_size,
            file_size_text=format_bytes(file_size),
            error_message=None,
        )
        if completed_job:
            emit_update(completed_job)

    except DownloadPausedError:
        pp_stop_event.set()
        paused_job = store.update_job(
            job_id,
            status="paused",
            phase="paused",
            speed_bytes_per_sec=0.0,
            speed_text="Paused",
            eta_text="--:--",
        )
        if paused_job:
            emit_update(paused_job)

    except DownloadCancelledError:
        pp_stop_event.set()
        if job_dir.exists():
            shutil.rmtree(job_dir, ignore_errors=True)
        cancelled_job = store.update_job(
            job_id,
            status="cancelled",
            phase="cancelled",
            speed_bytes_per_sec=0.0,
            speed_text="Cancelled",
            eta_text="--:--",
        )
        if cancelled_job:
            emit_update(cancelled_job)

    except Exception as exc:
        pp_stop_event.set()
        if is_cancelled(job_id):
            if job_dir.exists():
                shutil.rmtree(job_dir, ignore_errors=True)
            cancelled_job = store.update_job(
                job_id,
                status="cancelled",
                phase="cancelled",
                speed_bytes_per_sec=0.0,
                speed_text="Cancelled",
                eta_text="--:--",
            )
            if cancelled_job:
                emit_update(cancelled_job)
            return

        if is_paused(job_id):
            paused_job = store.update_job(
                job_id,
                status="paused",
                phase="paused",
                speed_bytes_per_sec=0.0,
                speed_text="Paused",
                eta_text="--:--",
            )
            if paused_job:
                emit_update(paused_job)
            return

        err_msg = _humanize_ytdlp_error(exc)
        failed_job = store.update_job(
            job_id,
            status="failed",
            phase="failed",
            speed_bytes_per_sec=0.0,
            speed_text="Failed",
            eta_text="--:--",
            error_message=err_msg,
        )
        if failed_job:
            emit_update(failed_job)
