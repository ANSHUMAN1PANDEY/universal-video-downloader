from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import create_router
from app.services.cleanup import run_cleanup_loop
from app.services.queue_manager import QueueManager
from app.services.storage import JobStore

store = JobStore()
queue_manager = QueueManager(store=store)


@asynccontextmanager
async def lifespan(app: FastAPI):
    queue_manager.set_event_loop(asyncio.get_running_loop())
    cleanup_task = asyncio.create_task(run_cleanup_loop(store, queue_manager))
    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="Universal Video Downloader (UVD) API",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(create_router(store, queue_manager))
