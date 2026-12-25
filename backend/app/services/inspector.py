from __future__ import annotations

import ipaddress
import re
import socket
import threading
import time
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import yt_dlp

from app.config import BACKEND_DIR, MAX_PLAYLIST_ITEMS, MAX_VIDEO_DURATION_SECONDS, NODE_PATH, PLAN_LIMITS, YTDLP_CACHE_DIR
from app.models import InspectResponse, PlanTier, PlaylistEntry
from app.services.storage import JobStore, format_bytes

_BLOCKLIST_PATH = BACKEND_DIR / "app" / "blocklist.txt"
_blocklist_lock = threading.Lock()
_blocklist_cache: tuple[float, list[str], list[str]] = (0.0, [], [])

_INSPECT_CACHE_TTL_SEC = 900.0
_INSPECT_CACHE_MAX = 150
_inspect_cache: dict[tuple[str, bool], tuple[float, InspectResponse]] = {}
_inspect_cache_lock = threading.Lock()
_inflight_lock = threading.Lock()
_inflight_inspects: dict[tuple[str, bool], threading.Event] = {}
_dns_cache_lock = threading.Lock()
_dns_cache: dict[str, tuple[float, bool]] = {}
_DNS_CACHE_TTL_SEC = 300.0


PLATFORM_META: dict[str, str] = {
    "youtube": "YouTube",
    "instagram": "Instagram",
    "facebook": "Facebook",
    "tiktok": "TikTok",
    "x": "X (Twitter)",
    "vimeo": "Vimeo",
    "reddit": "Reddit",
    "dailymotion": "Dailymotion",
    "twitch": "Twitch",
    "soundcloud": "SoundCloud",
    "web": "Web Media",
}


class UrlValidationError(ValueError):
    pass


class MediaInspectionError(RuntimeError):
    pass


def detect_platform(url: str) -> tuple[str, str]:
    lower = url.lower()
    if "youtube.com" in lower or "youtu.be" in lower:
        return "youtube", PLATFORM_META["youtube"]
    if "instagram.com" in lower:
        return "instagram", PLATFORM_META["instagram"]
    if "facebook.com" in lower or "fb.watch" in lower:
        return "facebook", PLATFORM_META["facebook"]
    if "tiktok.com" in lower:
        return "tiktok", PLATFORM_META["tiktok"]
    if "twitter.com" in lower or "x.com" in lower:
        return "x", PLATFORM_META["x"]
    if "vimeo.com" in lower:
        return "vimeo", PLATFORM_META["vimeo"]
    if "reddit.com" in lower or "redd.it" in lower:
        return "reddit", PLATFORM_META["reddit"]
    if "dailymotion.com" in lower or "dai.ly" in lower:
        return "dailymotion", PLATFORM_META["dailymotion"]
    if "twitch.tv" in lower:
        return "twitch", PLATFORM_META["twitch"]
    if "soundcloud.com" in lower:
        return "soundcloud", PLATFORM_META["soundcloud"]
    return "web", PLATFORM_META["web"]


def format_duration(seconds: int | float | None) -> str:
    if seconds is None or seconds < 0:
        return "--:--"
    total = int(round(seconds))
    hrs, rem = divmod(total, 3600)
    mins, secs = divmod(rem, 60)
    if hrs > 0:
        return f"{hrs}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def _load_blocklist() -> tuple[list[str], list[str]]:
    global _blocklist_cache
    if not _BLOCKLIST_PATH.is_file():
        return [], []
    mtime = _BLOCKLIST_PATH.stat().st_mtime
    with _blocklist_lock:
        if _blocklist_cache[0] == mtime:
            return _blocklist_cache[1], _blocklist_cache[2]
        domains: list[str] = []
        patterns: list[str] = []
        for raw in _BLOCKLIST_PATH.read_text(encoding="utf-8").splitlines():
            entry = raw.strip().lower()
            if not entry or entry.startswith("#"):
                continue
            if "://" in entry or "/" in entry:
                patterns.append(entry)
            else:
                domains.append(entry.lstrip("."))
        _blocklist_cache = (mtime, domains, patterns)
        return domains, patterns


def _assert_not_blocklisted(url: str, hostname: str) -> None:
    domains, patterns = _load_blocklist()
    lower_url = url.lower()
    for dom in domains:
        if hostname == dom or hostname.endswith(f".{dom}"):
            raise UrlValidationError(
                "This domain is blocked under UVD's Copyright, DRM & Takedown Policy."
            )
    for pat in patterns:
        if pat in lower_url:
            raise UrlValidationError(
                "This URL is blocked under UVD's Copyright, DRM & Takedown Policy."
            )


def validate_public_url(raw_url: str) -> str:
    url = raw_url.strip()
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise UrlValidationError("Please enter a valid http:// or https:// media URL.")

    hostname = (parsed.hostname or "").strip().lower()
    if not hostname or hostname in ("localhost", "localhost.localdomain"):
        raise UrlValidationError("Localhost and internal network addresses are not allowed.")

    _assert_not_blocklisted(url, hostname)

    try:
        ip_obj = ipaddress.ip_address(hostname)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_reserved
            or ip_obj.is_multicast
        ):
            raise UrlValidationError("Private or internal IP addresses are not allowed.")
    except ValueError:
        # Hostname is a domain name; resolve to ensure it doesn't point to loopback/private IP (cached 5m)
        now = time.monotonic()
        with _dns_cache_lock:
            cached_dns = _dns_cache.get(hostname)
        if cached_dns and (now - cached_dns[0]) < _DNS_CACHE_TTL_SEC:
            if not cached_dns[1]:
                raise UrlValidationError("URL resolves to a restricted private network address.")
        else:
            is_safe = True
            try:
                infos = socket.getaddrinfo(hostname, None)
                for info in infos:
                    addr = info[4][0]
                    ip_obj = ipaddress.ip_address(addr)
                    if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local:
                        is_safe = False
                        break
            except socket.gaierror:
                # Let yt-dlp report DNS/host errors naturally if unreachable
                pass
            with _dns_cache_lock:
                if len(_dns_cache) > 500:
                    _dns_cache.clear()
                _dns_cache[hostname] = (now, is_safe)
            if not is_safe:
                raise UrlValidationError("URL resolves to a restricted private network address.")

    return url


def _height_to_label(height: int) -> str | None:
    if height <= 0:
        return None
    if height <= 360:
        return "360p"
    if height <= 480:
        return "480p"
    if height <= 720:
        return "720p"
    if height <= 1080:
        return "1080p"
    if height >= 1440:
        return "4K"
    return None


def _estimate_size_bytes(fmt: dict[str, Any], duration: float | None) -> int | None:
    size = fmt.get("filesize") or fmt.get("filesize_approx")
    if size and size > 0:
        return int(size)
    tbr = fmt.get("tbr")
    if tbr and duration and duration > 0:
        return int((float(tbr) * 1000.0 / 8.0) * float(duration))
    return None


def _extract_resolutions_and_sizes(info: dict[str, Any]) -> tuple[list[str], dict[str, str], dict[str, int], list[str]]:
    formats = info.get("formats") or []
    duration = info.get("duration")

    best_audio_bytes = 0
    res_best_bytes: dict[str, int] = {}
    has_video = False

    for fmt in formats:
        vcodec = fmt.get("vcodec")
        acodec = fmt.get("acodec")
        est = _estimate_size_bytes(fmt, duration) or 0

        if (not vcodec or vcodec == "none") and acodec and acodec != "none":
            if est > best_audio_bytes:
                best_audio_bytes = est
            continue

        height = fmt.get("height")
        if height and vcodec and vcodec != "none":
            has_video = True
            label = _height_to_label(int(height))
            if label:
                # If stream has no audio, add best audio estimate for combined output size
                combined = est + (best_audio_bytes if (not acodec or acodec == "none") else 0)
                if combined > res_best_bytes.get(label, 0):
                    res_best_bytes[label] = combined

    ordered_labels = ["360p", "480p", "720p", "1080p", "4K"]
    available_res = [lbl for lbl in ordered_labels if lbl in res_best_bytes]

    # Fallback when extractor only provides generic formats without height metadata
    if not available_res and has_video:
        available_res = ["720p", "1080p"]

    size_estimates: dict[str, str] = {}
    size_estimates_bytes: dict[str, int] = {}
    for lbl in available_res:
        b = res_best_bytes.get(lbl, 0)
        size_estimates[lbl] = format_bytes(b) if b > 0 else "Variable"
        if b > 0:
            size_estimates_bytes[lbl] = b

    if best_audio_bytes > 0:
        size_estimates["MP3"] = format_bytes(best_audio_bytes)
        size_estimates["M4A"] = format_bytes(best_audio_bytes)
        size_estimates_bytes["MP3"] = best_audio_bytes
        size_estimates_bytes["M4A"] = best_audio_bytes
    elif duration and duration > 0:
        # 192 kbps estimate if audio stream size isn't advertised
        approx_audio = int((192_000 / 8.0) * float(duration))
        size_estimates["MP3"] = f"~{format_bytes(approx_audio)}"
        size_estimates["M4A"] = f"~{format_bytes(approx_audio)}"
        size_estimates_bytes["MP3"] = approx_audio
        size_estimates_bytes["M4A"] = approx_audio
    else:
        size_estimates["MP3"] = "Variable"
        size_estimates["M4A"] = "Variable"

    video_formats = ["MP4", "WebM", "MKV"] if available_res else []
    return available_res, size_estimates, size_estimates_bytes, video_formats


def _evaluate_plan_fit(
    active_plan: PlanTier,
    duration_sec: int | float | None,
    size_bytes: int | None = None,
    playlist_count: int = 0,
) -> tuple[bool, str | None, PlanTier | None]:
    limits = PLAN_LIMITS[active_plan]
    reasons: list[str] = []
    required: PlanTier | None = None

    def _bump(tier: PlanTier) -> None:
        nonlocal required
        order = {"free": 0, "pro": 1, "ultra": 2}
        if required is None or order[tier] > order[required]:
            required = tier

    # Only require upgrade when file size exceeds plan limit (> 2 GB on Free, > 3 GB on Pro)
    # or playlist item count exceeds plan limit. Videos <= 2 GB work on Free regardless of duration.
    if size_bytes and size_bytes > limits["max_file_size_bytes"]:
        reasons.append(
            f"Size ({format_bytes(size_bytes)}) exceeds {limits['name']} limit ({limits['max_file_size_label']})"
        )
        if size_bytes <= PLAN_LIMITS["pro"]["max_file_size_bytes"]:
            _bump("pro")
        else:
            _bump("ultra")

    if playlist_count and playlist_count > limits["max_playlist_items"]:
        reasons.append(
            f"Playlist has {playlist_count} items (exceeds {limits['name']} limit of {limits['max_playlist_items']})"
        )
        if playlist_count <= PLAN_LIMITS["pro"]["max_playlist_items"]:
            _bump("pro")
        else:
            _bump("ultra")

    return bool(reasons), ("; ".join(reasons) if reasons else None), required


def _humanize_ytdlp_error(exc: Exception) -> str:
    msg = str(exc)
    lower = msg.lower()
    if "drm" in lower or "widevine" in lower:
        return "This media is DRM-protected and cannot be downloaded."
    if "private" in lower or "sign in" in lower or "login" in lower or "cookies" in lower:
        return "This media is private or requires authentication/login."
    if "unsupported url" in lower:
        return "This URL is not supported by the media extractor."
    if "unavailable" in lower or "not available" in lower or "404" in lower:
        return "This video is unavailable, deleted, or region-restricted."
    cleaned = re.sub(r"^ERROR:\s*", "", msg).strip()
    return cleaned or "Failed to inspect media URL."


def _is_explicit_playlist_url(url: str) -> bool:
    parsed = urlparse(url)
    qs = parse_qs(parsed.query)
    if "list" in qs and ("/playlist" in parsed.path or "v" not in qs):
        return True
    if "/playlist" in parsed.path or "/sets/" in parsed.path:
        return True
    return False


def _extract_with_cache(
    cache_key: tuple[str, bool],
    store: JobStore,
    session_id: str | None,
    active_plan: PlanTier,
) -> InspectResponse | None:
    url = cache_key[0]
    with _inspect_cache_lock:
        cached = _inspect_cache.get(cache_key)
        if cached and (time.monotonic() - cached[0]) < _INSPECT_CACHE_TTL_SEC:
            item = cached[1]
            default_res = item.available_resolutions[-1] if item.available_resolutions else None
            default_sz = item.size_estimates_bytes.get(default_res) if default_res else None
            lim_ex, lim_reason, req_plan = _evaluate_plan_fit(
                active_plan,
                item.duration_seconds,
                default_sz,
                item.playlist_count if item.is_playlist else 0,
            )
            return item.model_copy(
                update={
                    "duplicate_in_history": store.url_in_history(url, session_id=session_id),
                    "active_plan": active_plan,
                    "limit_exceeded": lim_ex,
                    "limit_reason": lim_reason,
                    "required_plan": req_plan,
                }
            )
    return None


def inspect_media_url(
    raw_url: str,
    store: JobStore,
    force_playlist: bool = False,
    session_id: str | None = None,
) -> InspectResponse:
    url = validate_public_url(raw_url)
    want_playlist = force_playlist or _is_explicit_playlist_url(url)
    cache_key = (url, want_playlist)
    active_plan: PlanTier = store.get_session_plan(session_id or "default")  # type: ignore[assignment]

    hit = _extract_with_cache(cache_key, store, session_id, active_plan)
    if hit is not None:
        return hit

    # Coalesce concurrent inspections of the same URL (e.g., background pre-warm + Analyze click)
    wait_event: threading.Event | None = None
    with _inflight_lock:
        existing_evt = _inflight_inspects.get(cache_key)
        if existing_evt is not None:
            wait_event = existing_evt
        else:
            own_evt = threading.Event()
            _inflight_inspects[cache_key] = own_evt

    if wait_event is not None:
        wait_event.wait(timeout=20.0)
        hit = _extract_with_cache(cache_key, store, session_id, active_plan)
        if hit is not None:
            return hit

    platform_id, platform_name = detect_platform(url)

    ydl_opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "extract_flat": "in_playlist",
        "noplaylist": not want_playlist,
        "playlistend": MAX_PLAYLIST_ITEMS,
        "socket_timeout": 15,
        "cachedir": str(YTDLP_CACHE_DIR),
        "extractor_args": {"youtube": {"skip": ["translated_subs"]}},
    }
    if NODE_PATH:
        ydl_opts["js_runtimes"] = {"node": {"path": NODE_PATH}}

    try:
        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(url, download=False)
        except Exception as first_exc:
            # Retry once with remote EJS solver only if local cached extraction fails
            if "remote_components" not in ydl_opts:
                try:
                    ydl_opts_remote = {**ydl_opts, "remote_components": ["ejs:github"]}
                    with yt_dlp.YoutubeDL(ydl_opts_remote) as ydl:
                        info = ydl.extract_info(url, download=False)
                except Exception as retry_exc:
                    raise MediaInspectionError(_humanize_ytdlp_error(retry_exc)) from retry_exc
            else:
                raise MediaInspectionError(_humanize_ytdlp_error(first_exc)) from first_exc

        if not info:
            raise MediaInspectionError("No media metadata returned for this URL.")

        entries = info.get("entries")
        is_playlist = bool(entries is not None and info.get("_type") == "playlist")

        if is_playlist:
            raw_entries = [e for e in (entries or []) if e]
            playlist_items: list[PlaylistEntry] = []
            for idx, entry in enumerate(raw_entries, start=1):
                entry_url = entry.get("webpage_url") or entry.get("url") or ""
                if entry_url and not entry_url.startswith("http"):
                    entry_id = entry.get("id") or ""
                    if platform_id == "youtube" and entry_id:
                        entry_url = f"https://www.youtube.com/watch?v={entry_id}"
                thumb = entry.get("thumbnail")
                if not thumb and entry.get("thumbnails"):
                    thumb = entry["thumbnails"][-1].get("url")
                dur = entry.get("duration")
                playlist_items.append(
                    PlaylistEntry(
                        index=idx,
                        id=str(entry.get("id") or idx),
                        url=entry_url or url,
                        title=entry.get("title") or f"Video #{idx}",
                        duration_seconds=int(dur) if dur else None,
                        duration_text=format_duration(dur),
                        thumbnail=thumb,
                        creator=entry.get("uploader") or entry.get("channel") or info.get("uploader") or "",
                    )
                )

            first_thumb = (
                info.get("thumbnail")
                or (info.get("thumbnails")[-1].get("url") if info.get("thumbnails") else None)
                or (playlist_items[0].thumbnail if playlist_items else None)
            )

            available_res = (
                ["360p", "480p", "720p", "1080p", "4K"]
                if platform_id in ("youtube", "vimeo")
                else ["360p", "480p", "720p", "1080p"]
            )
            size_estimates = {"MP3": "Variable", "M4A": "Variable"}
            video_formats = ["MP4", "WebM", "MKV"]

            lim_ex, lim_reason, req_plan = _evaluate_plan_fit(
                active_plan, None, None, len(playlist_items)
            )
            result = InspectResponse(
                url=url,
                platform=platform_id,
                platform_name=platform_name,
                is_playlist=True,
                playlist_title=info.get("title") or "Playlist",
                playlist_count=len(playlist_items),
                playlist_items=playlist_items,
                title=info.get("title") or "Playlist",
                creator=info.get("uploader") or info.get("channel") or platform_name,
                duration_seconds=None,
                duration_text=f"{len(playlist_items)} items",
                thumbnail=first_thumb,
                available_resolutions=available_res,
                video_formats=video_formats,
                audio_formats=["MP3", "M4A"],
                size_estimates=size_estimates,
                size_estimates_bytes={},
                duplicate_in_history=store.url_in_history(url, session_id=session_id),
                active_plan=active_plan,
                limit_exceeded=lim_ex,
                limit_reason=lim_reason,
                required_plan=req_plan,
            )
            with _inspect_cache_lock:
                if len(_inspect_cache) >= _INSPECT_CACHE_MAX:
                    _inspect_cache.pop(next(iter(_inspect_cache)))
                _inspect_cache[cache_key] = (time.monotonic(), result)
            return result

        # Single media item
        duration_sec = info.get("duration")
        if duration_sec and int(duration_sec) > MAX_VIDEO_DURATION_SECONDS:
            max_hrs = MAX_VIDEO_DURATION_SECONDS // 3600
            raise MediaInspectionError(
                f"Media duration ({format_duration(duration_sec)}) exceeds the {max_hrs}-hour hard server limit."
            )

        available_res, size_estimates, size_estimates_bytes, video_formats = _extract_resolutions_and_sizes(info)
        thumb = info.get("thumbnail")
        if not thumb and info.get("thumbnails"):
            thumb = info["thumbnails"][-1].get("url")

        default_res = available_res[-1] if available_res else None
        default_sz = size_estimates_bytes.get(default_res) if default_res else None
        lim_ex, lim_reason, req_plan = _evaluate_plan_fit(
            active_plan, duration_sec, default_sz, 0
        )

        result = InspectResponse(
            url=info.get("webpage_url") or url,
            platform=platform_id,
            platform_name=platform_name,
            is_playlist=False,
            title=info.get("title") or "Untitled Media",
            creator=info.get("uploader") or info.get("channel") or info.get("creator") or platform_name,
            duration_seconds=int(duration_sec) if duration_sec else None,
            duration_text=format_duration(duration_sec),
            thumbnail=thumb,
            available_resolutions=available_res,
            video_formats=video_formats,
            audio_formats=["MP3", "M4A"],
            size_estimates=size_estimates,
            size_estimates_bytes=size_estimates_bytes,
            duplicate_in_history=store.url_in_history(url, session_id=session_id),
            active_plan=active_plan,
            limit_exceeded=lim_ex,
            limit_reason=lim_reason,
            required_plan=req_plan,
        )
        with _inspect_cache_lock:
            if len(_inspect_cache) >= _INSPECT_CACHE_MAX:
                _inspect_cache.pop(next(iter(_inspect_cache)))
            _inspect_cache[cache_key] = (time.monotonic(), result)
        return result
    finally:
        with _inflight_lock:
            done_evt = _inflight_inspects.pop(cache_key, None)
            if done_evt is not None:
                done_evt.set()
