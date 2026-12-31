"""FastAPI entrypoint for AI Farm Assistant for Kerala."""

from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.db import init_db
from app.routers import admin, auth, checks, officer


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AI Farm Assistant for Kerala",
    description="Dual-AI crop disease check with deterministic CIB&RC medicine safety gate.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(checks.router)
app.include_router(officer.router)
app.include_router(admin.router)

init_db()
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.get("/api/health")
def health():
    from app.auth import _firebase_app, _firebase_init_error

    return {
        "status": "ok",
        "local_fallback": settings.local_fallback,
        "firebase_configured": _firebase_app is not None,
        "firebase_error": _firebase_init_error or None,
    }
