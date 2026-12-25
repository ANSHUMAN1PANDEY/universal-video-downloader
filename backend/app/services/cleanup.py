from __future__ import annotations

import asyncio
import logging

from app.config import CLEANUP_INTERVAL_SECONDS, FILE_TTL_SECONDS
from app.services.queue_manager import QueueManager
from app.services.storage import JobStore

logger = logging.getLogger("uvd.cleanup")


async def run_cleanup_loop(store: JobStore, queue: QueueManager) -> None:
    while True:
        try:
            await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)
            affected_sessions = await asyncio.to_thread(
                store.cleanup_expired_files, FILE_TTL_SECONDS
            )
            for sid in affected_sessions:
                queue.emit_snapshot_or_stats(sid)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning("Cleanup loop error: %s", exc)
