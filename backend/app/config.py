from __future__ import annotations

import os
import shutil
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(env_path: Path) -> None:
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


_load_dotenv(BACKEND_DIR / ".env")

STORAGE_DIR = BACKEND_DIR / "storage"
DOWNLOADS_DIR = STORAGE_DIR / "downloads"
YTDLP_CACHE_DIR = STORAGE_DIR / "ytdlp_cache"
DB_PATH = STORAGE_DIR / "uvd.db"

DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)
YTDLP_CACHE_DIR.mkdir(parents=True, exist_ok=True)

MAX_CONCURRENT_DOWNLOADS = int(os.environ.get("UVD_MAX_CONCURRENT", "2"))
MAX_PLAYLIST_ITEMS = int(os.environ.get("UVD_MAX_PLAYLIST_ITEMS", "30"))
MAX_VIDEO_DURATION_SECONDS = int(os.environ.get("UVD_MAX_DURATION_SEC", "21600"))  # 6 hours hard cap
MAX_FILE_SIZE_BYTES = int(os.environ.get("UVD_MAX_FILESIZE_BYTES", str(5 * 1024 * 1024 * 1024)))  # 5 GB hard cap
FILE_TTL_SECONDS = int(os.environ.get("UVD_FILE_TTL_SEC", "1800"))  # 30 minutes
CLEANUP_INTERVAL_SECONDS = 300

PLAN_LIMITS: dict[str, dict] = {
    "free": {
        "id": "free",
        "name": "Free",
        "max_file_size_bytes": 2 * 1024 * 1024 * 1024,  # 2 GB
        "max_file_size_label": "2 GB",
        "max_duration_seconds": 10800,
        "max_duration_label": "3 hours",
        "retention_label": "30 min",
        "max_playlist_items": 5,
        "price_inr": 0,
        "price_usd": 0.0,
    },
    "pro": {
        "id": "pro",
        "name": "Pro",
        "max_file_size_bytes": 3 * 1024 * 1024 * 1024,  # 3 GB
        "max_file_size_label": "3 GB",
        "max_duration_seconds": 14400,
        "max_duration_label": "4 hours",
        "retention_label": "1 hour",
        "max_playlist_items": 15,
        "price_inr": 25,
        "price_usd": 0.49,
    },
    "ultra": {
        "id": "ultra",
        "name": "Ultra",
        "max_file_size_bytes": 5 * 1024 * 1024 * 1024,  # 5 GB
        "max_file_size_label": "5 GB",
        "max_duration_seconds": MAX_VIDEO_DURATION_SECONDS,
        "max_duration_label": "6 hours",
        "retention_label": "3 hours",
        "max_playlist_items": 30,
        "price_inr": 50,
        "price_usd": 0.99,
    },
}

RATE_LIMIT_INSPECT_PER_MIN = int(os.environ.get("UVD_RL_INSPECT_MIN", "20"))
RATE_LIMIT_JOBS_PER_MIN = int(os.environ.get("UVD_RL_JOBS_MIN", "15"))

FFMPEG_PATH = shutil.which("ffmpeg")
FFPROBE_PATH = shutil.which("ffprobe")
NODE_PATH = shutil.which("node")

# Private SMTP settings for forwarding Feedback submissions (loaded from backend/.env)
SMTP_HOST = os.environ.get("UVD_SMTP_HOST", "smtp.gmail.com").strip()
SMTP_PORT = int(os.environ.get("UVD_SMTP_PORT", "465"))
SMTP_USER = os.environ.get("UVD_SMTP_USER", "").strip()
SMTP_PASS = os.environ.get("UVD_SMTP_PASS", "").strip()
FEEDBACK_TO_EMAIL = os.environ.get("UVD_FEEDBACK_TO_EMAIL", SMTP_USER).strip()
