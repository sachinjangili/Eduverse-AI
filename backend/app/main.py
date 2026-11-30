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
    os.makedirs(os.path.join(settings.STORAGE_DIR, "previews"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "assets"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "media"), exist_ok=True)
    logger.info(f"Storage directory initialized at: {settings.STORAGE_DIR}")

    # Seed Demo Accounts if not present
    try:
        from app.core.database import SessionLocal
        from app.database.models import User, StudentProfile, TeacherProfile
        from app.core.security import hash_password
        db = SessionLocal()
        if not db.query(User).filter(User.email == "student@eduverse.ai").first():
            demo_student = User(
                email="student@eduverse.ai",
                password_hash=hash_password("Password123!"),
                full_name="Demo Student",
                role="student"
            )
            db.add(demo_student)
            db.flush()
            db.add(StudentProfile(user_id=demo_student.id, education_level="Intermediate", grade="11"))
        if not db.query(User).filter(User.email == "prof.sharma@eduverse.ai").first():
            demo_teacher = User(
                email="prof.sharma@eduverse.ai",
                password_hash=hash_password("Password123!"),
                full_name="Prof. Sharma",
                role="teacher"
            )
            db.add(demo_teacher)
            db.flush()
            db.add(TeacherProfile(user_id=demo_teacher.id))
        db.commit()
        db.close()
    except Exception as e:
        logger.warning(f"Demo account seeding skipped: {e}")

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
