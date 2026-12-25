from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


JobStatus = Literal[
    "queued",
    "fetching_info",
    "downloading",
    "processing",
    "paused",
    "completed",
    "failed",
    "cancelled",
]

DownloadMode = Literal["video", "audio", "playlist_item"]
PlanTier = Literal["free", "pro", "ultra"]


class PlanInfo(BaseModel):
    id: PlanTier
    name: str
    max_file_size_bytes: int
    max_file_size_label: str
    max_duration_seconds: int
    max_duration_label: str
    retention_label: str
    max_playlist_items: int
    price_inr: int
    price_usd: float


class SetPlanRequest(BaseModel):
    plan: PlanTier


class SessionPlanResponse(BaseModel):
    session_id: str
    active_plan: PlanTier
    limits: PlanInfo
    all_plans: list[PlanInfo]


class InspectRequest(BaseModel):
    url: str = Field(..., min_length=1)
    force_playlist: bool = False


class PlaylistEntry(BaseModel):
    index: int
    id: str
    url: str
    title: str
    duration_seconds: int | None = None
    duration_text: str = "--:--"
    thumbnail: str | None = None
    creator: str | None = None


class InspectResponse(BaseModel):
    url: str
    platform: str
    platform_name: str
    is_playlist: bool = False
    playlist_title: str | None = None
    playlist_count: int = 0
    playlist_items: list[PlaylistEntry] = Field(default_factory=list)
    title: str
    creator: str
    duration_seconds: int | None = None
    duration_text: str = "--:--"
    thumbnail: str | None = None
    available_resolutions: list[str] = Field(default_factory=list)
    video_formats: list[str] = Field(default_factory=lambda: ["MP4", "WebM", "MKV"])
    audio_formats: list[str] = Field(default_factory=lambda: ["MP3", "M4A"])
    size_estimates: dict[str, str] = Field(default_factory=dict)
    size_estimates_bytes: dict[str, int] = Field(default_factory=dict)
    duplicate_in_history: bool = False
    active_plan: PlanTier = "free"
    limit_exceeded: bool = False
    limit_reason: str | None = None
    required_plan: PlanTier | None = None


class CreateJobRequest(BaseModel):
    url: str = Field(..., min_length=1)
    mode: DownloadMode = "video"
    resolution: str | None = "1080p"
    format: str = "MP4"
    title: str | None = None
    creator: str | None = None
    thumbnail: str | None = None
    duration_text: str | None = None
    platform: str | None = None
    skip_history: bool = False
    auto_start: bool = True
    estimated_size_bytes: int | None = None
    duration_seconds: int | None = None


class BatchCreateRequest(BaseModel):
    items: list[CreateJobRequest] = Field(..., min_length=1)
    start_all: bool = True


class BatchUrlAnalyzeRequest(BaseModel):
    urls: list[str] = Field(..., min_length=1)
    default_quality: str = "1080p"
    default_format: str = "MP4"
    skip_history: bool = False
    auto_start: bool = False


class JobRecord(BaseModel):
    id: str
    session_id: str = "default"
    url: str
    title: str
    creator: str = ""
    thumbnail: str | None = None
    duration_text: str = "--:--"
    platform: str = "web"
    mode: DownloadMode = "video"
    quality: str = "1080p"
    format: str = "MP4"
    status: JobStatus = "queued"
    phase: str = "queued"
    progress: float = 0.0
    downloaded_bytes: int = 0
    total_bytes: int | None = None
    speed_bytes_per_sec: float | None = None
    speed_text: str = "0 B/s"
    eta_seconds: int | None = None
    eta_text: str = "--:--"
    file_name: str | None = None
    file_available: bool = False
    file_size_bytes: int | None = None
    file_size_text: str = "--"
    error_message: str | None = None
    skip_history: bool = False
    created_at: str
    updated_at: str


class StatsSummary(BaseModel):
    total: int
    completed: int
    active: int
    failed: int
    storage_bytes: int
    storage_text: str


FeedbackCategory = Literal["complaint", "improvement", "bug", "feature", "query"]


class FeedbackRequest(BaseModel):
    category: FeedbackCategory = "improvement"
    email: str = ""
    message: str = Field(..., min_length=3, max_length=2000)


class FeedbackRecord(BaseModel):
    id: str
    session_id: str
    category: FeedbackCategory
    email: str
    message: str
    created_at: str
