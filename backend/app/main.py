from __future__ import annotations

import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .routers import admin, ai, auth, curriculum, exams, gamification, practice, reference, translation
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Curriculum-first Mandarin learning, practice, examination, and AI tutoring API.",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# A small in-process limiter. For multi-replica production, replace with Redis.
_rate_lock = Lock()
_rate_windows: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def security_and_rate_limit(request: Request, call_next):
    client = request.client.host if request.client else "unknown"
    path = request.url.path
    limit = 180
    window = 60.0
    if path.startswith("/api/auth/") and path != "/api/auth/me":
        limit = 20
    elif path.startswith("/api/ai/chat"):
        limit = 30
    elif path.startswith("/api/writing/submissions"):
        limit = 30
    elif path.startswith("/api/exercises/") or path.startswith("/api/reviews"):
        limit = 240
    key = f"{client}:{path}"
    now = time.monotonic()
    with _rate_lock:
        bucket = _rate_windows[key]
        while bucket and now - bucket[0] > window:
            bucket.popleft()
        if len(bucket) >= limit:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please wait a moment and try again."},
                headers={"Retry-After": "60"},
            )
        bucket.append(now)
        if len(_rate_windows) > 5000:
            stale = [k for k, v in _rate_windows.items() if not v or now - v[-1] > 600]
            for k in stale[:2000]:
                _rate_windows.pop(k, None)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "microphone=(self)"
    return response


for router in [
    auth.router,
    curriculum.router,
    reference.router,
    practice.router,
    exams.router,
    ai.router,
    gamification.router,
    admin.router,
    translation.router,
]:
    app.include_router(router, prefix="/api")

uploads = Path(settings.upload_dir)
uploads.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads)), name="uploads")


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database health check failed") from exc
    return {"status": "ok", "service": settings.app_name, "environment": settings.environment}


@app.get("/api")
def api_index():
    return {
        "name": "Mandarin Academy API",
        "docs": "/api/docs",
        "status": "/api/health",
        "curriculum": ["HSK 3.0", "HSK 2.0 legacy"],
        "skills": ["pronunciation", "characters", "vocabulary", "grammar", "listening", "speaking", "reading", "writing"],
    }