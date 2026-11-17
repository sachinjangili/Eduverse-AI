import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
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
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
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

# Mount local storage for assets in development
if os.path.exists(settings.STORAGE_DIR):
    app.mount("/storage", StaticFiles(directory=settings.STORAGE_DIR), name="storage")

# Include API Router
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/", tags=["Health"])
def root():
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
