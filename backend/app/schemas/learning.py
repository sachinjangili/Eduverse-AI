from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel


class ConceptMasteryItem(BaseModel):
    concept_id: str
    concept_name: str
    chapter_title: str
    mastery_probability: float  # BKT P(L_t)
    mastery_level: str  # Strong (>=0.75), Moderate (0.50-0.74), Weak (<0.50)
    attempts_count: int
    correct_count: int
    updated_at: datetime


class StudentMasteryOverviewResponse(BaseModel):
    overall_mastery: float
    concepts: List[ConceptMasteryItem] = []
    strong_concepts_count: int
    moderate_concepts_count: int
    weak_concepts_count: int


class RecommendationResponse(BaseModel):
    id: str
    concept_id: str
    concept_name: str
    action_type: str  # revise, practice, prerequisite
    title: str
    reason: str
    status: str
    created_at: datetime


class ClassroomCreateRequest(BaseModel):
    name: str
    subject: str


class ClassroomResponse(BaseModel):
    id: str
    name: str
    subject: str
    invite_code: str
    student_count: int = 0
    created_at: datetime


class ClassroomAnalyticsResponse(BaseModel):
    classroom_id: str
    name: str
    subject: str
    total_students: int
    average_mastery: float
    common_weak_concepts: List[Dict[str, Any]] = []
    student_progress: List[Dict[str, Any]] = []
