import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import Base, engine
from app.core.logging import setup_logging, logger
from app.api.v1.api_router import api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create tables and storage directory
    setup_logging()
    logger.info("Initializing EDUVERSE AI Backend Services...")
    Base.metadata.create_all(bind=engine)
    logger.info("Database schema synchronized successfully.")
    
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "documents"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "previews"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "assets"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "media"), exist_ok=True)
    logger.info(f"Storage directory initialized at: {settings.STORAGE_DIR}")

    yield
    
    logger.info("Shutting down EDUVERSE AI Backend Services...")


app = FastAPI(
    title=settings.APP_NAME,
    description="Multimodal Adaptive AI Learning Platform API",
    version="1.0.0",
    docs_url="/api/docs" if settings.DEBUG else None,
    redoc_url="/api/redoc" if settings.DEBUG else None,
    openapi_url="/api/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.DEBUG else settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount only safe public renderable sub-directories (never expose raw storage/documents!)
previews_dir = os.path.join(settings.STORAGE_DIR, "previews")
assets_dir_storage = os.path.join(settings.STORAGE_DIR, "assets")
if os.path.exists(previews_dir):
    app.mount("/storage/previews", StaticFiles(directory=previews_dir), name="storage_previews")
if os.path.exists(assets_dir_storage):
    app.mount("/storage/assets", StaticFiles(directory=assets_dir_storage), name="storage_assets")

# Include API Router
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


# Unified Production Mode: Serve built React frontend (frontend/dist) if present
FRONTEND_DIST_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")
)


@app.get("/", tags=["Health"])
def root():
    if os.path.isdir(FRONTEND_DIST_DIR):
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "status": "online",
        "documentation": "/api/docs"
    }


@app.get(f"{settings.API_V1_PREFIX}/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "environment": settings.APP_ENV,
        "database": "connected"
    }


if os.path.isdir(FRONTEND_DIST_DIR):
    assets_dir = os.path.join(FRONTEND_DIST_DIR, "assets")
    images_dir = os.path.join(FRONTEND_DIST_DIR, "images")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend_assets")
    if os.path.isdir(images_dir):
        app.mount("/images", StaticFiles(directory=images_dir), name="frontend_images")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        file_path = os.path.join(FRONTEND_DIST_DIR, full_path)
        if full_path and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
