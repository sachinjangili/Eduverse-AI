from typing import List, Optional
import os
import secrets
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, model_validator


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    APP_NAME: str = "EDUVERSE AI"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = Field(
        default="",
        description="JWT secret signing key; set a stable random value in production"
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    
    # Database
    DATABASE_URL: str = Field(
        default="sqlite:///./eduverse.db",
        description="SQLAlchemy database URL (SQLite default or PostgreSQL)"
    )
    
    # Storage
    STORAGE_DIR: str = Field(
        default="./storage",
        description="Local private storage directory"
    )
    MAX_UPLOAD_SIZE_MB: int = Field(
        default=250,
        description="Max upload file size in megabytes"
    )
    ALLOWED_EXTENSIONS: List[str] = [
        "pdf", "docx", "doc", "pptx", "ppt", "txt", "md", "rtf",
        "png", "jpg", "jpeg", "webp", "bmp", "tiff",
        "xlsx", "csv"
    ]
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ]
    
    # AI Providers (Optional keys for enhanced cloud LLM mode)
    OPENAI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    
    # Video & Media
    FFMPEG_PATH: Optional[str] = "ffmpeg"
    DEFAULT_NARRATION_VOICE: str = "en-US-Standard"


    @model_validator(mode="after")
    def validate_security(self):
        production = self.APP_ENV.lower() == "production"
        if not self.SECRET_KEY:
            if production:
                raise ValueError("Production requires an explicitly configured SECRET_KEY.")
            self.SECRET_KEY = secrets.token_urlsafe(48)
        if len(self.SECRET_KEY) < 32 or any(
            marker in self.SECRET_KEY.lower()
            for marker in ("change-me", "change-in-production", "replace-me")
        ):
            raise ValueError("SECRET_KEY must be a strong, random value of at least 32 characters.")
        if production and self.DEBUG:
            raise ValueError("Production requires DEBUG=false.")
        if "*" in self.CORS_ORIGINS:
            raise ValueError("CORS_ORIGINS must contain explicit origins, not a wildcard.")
        return self


settings = Settings()
