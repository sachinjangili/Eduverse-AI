from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import User, StudentProfile
from app.schemas.auth import UserResponse

router = APIRouter()


class PreferencesUpdate(BaseModel):
    education_level: Optional[str] = None
    grade: Optional[str] = None
    board: Optional[str] = None
    preferred_language: Optional[str] = None
    explanation_language: Optional[str] = None
    narration_language: Optional[str] = None
    subtitle_language: Optional[str] = None
    assessment_language: Optional[str] = None
    learning_goals: Optional[str] = None


@router.put("/preferences", response_model=UserResponse)
def update_preferences(
    prefs: PreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Updates student learning, language, and academic preferences."""
    profile = current_user.student_profile
    if not profile:
        profile = StudentProfile(user_id=current_user.id)
        db.add(profile)
        
    if prefs.education_level is not None:
        profile.education_level = prefs.education_level
    if prefs.grade is not None:
        profile.grade = prefs.grade
    if prefs.board is not None:
        profile.board = prefs.board
    if prefs.preferred_language is not None:
        profile.preferred_language = prefs.preferred_language
    if prefs.explanation_language is not None:
        profile.explanation_language = prefs.explanation_language
    if prefs.narration_language is not None:
        profile.narration_language = prefs.narration_language
    if prefs.subtitle_language is not None:
        profile.subtitle_language = prefs.subtitle_language
    if prefs.assessment_language is not None:
        profile.assessment_language = prefs.assessment_language
    if prefs.learning_goals is not None:
        profile.learning_goals = prefs.learning_goals
        
    db.commit()
    db.refresh(profile)
    
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        status=current_user.status,
        education_level=profile.education_level,
        grade=profile.grade,
        preferred_language=profile.preferred_language,
        explanation_language=profile.explanation_language,
        narration_language=profile.narration_language,
        subtitle_language=profile.subtitle_language,
        assessment_language=profile.assessment_language
    )
