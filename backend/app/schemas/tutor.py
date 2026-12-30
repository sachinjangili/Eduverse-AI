from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field


class SourceCitation(BaseModel):
    page_number: int
    asset_id: Optional[str] = None
    asset_type: Optional[str] = None  # text, equation, figure, chart, table
    snippet: str


class TutorQuestionRequest(BaseModel):
    document_id: str
    question: str
    language: str = "en"  # en, te, hi
    explanation_style: str = "balanced"  # simple, balanced, advanced, exam_oriented
    selected_asset_id: Optional[str] = None


class TutorQuestionResponse(BaseModel):
    answer: str
    citations: List[SourceCitation] = []
    confidence: float = Field(default=0.0, ge=0.0, le=1.0, description="Lexical query coverage; not a calibrated answer-accuracy score")
    language: str = "en"
    formula_breakdowns: List[Dict[str, Any]] = []
    suggested_followups: List[str] = []
    video_scenes: Optional[List[Dict[str, Any]]] = None


class AssetExplainRequest(BaseModel):
    language: str = "en"
    detail_level: str = "detailed"


class AssetExplainResponse(BaseModel):
    asset_id: str
    asset_type: str
    title: str
    explanation: str
    key_observations: List[str] = []
    mathematical_notation: Optional[str] = None
    relevance_to_lesson: str = ""
    citations: List[SourceCitation] = []
