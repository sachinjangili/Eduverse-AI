from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel


class LessonCreateRequest(BaseModel):
    document_id: str
    chapter_id: Optional[str] = None
    language: str = "en"
    level: str = "Intermediate"  # School, Intermediate, College, Competitive


class LessonSceneResponse(BaseModel):
    id: str
    scene_index: int
    title: str
    script: str
    visual_plan: Dict[str, Any] = {}
    duration_seconds: float
    audio_url: Optional[str] = None


class ExplanationResponse(BaseModel):
    id: str
    concept_id: Optional[str] = None
    mode: str  # simple, detailed, notes, flashcard
    title: str
    content: str
    source_refs: List[Dict[str, Any]] = []
    language: str


class LessonResponse(BaseModel):
    id: str
    document_id: str
    title: str
    language: str
    level: str
    status: str
    scenes: List[LessonSceneResponse] = []
    explanations: List[ExplanationResponse] = []
    created_at: datetime


class VideoJobCreateRequest(BaseModel):
    provider: str = "ffmpeg_slides"
    narration_voice: str = "en-US-Standard"


class VideoJobResponse(BaseModel):
    id: str
    lesson_id: str
    provider: str
    status: str
    progress: int
    video_url: Optional[str] = None
    subtitle_url: Optional[str] = None
    error_message: Optional[str] = None
