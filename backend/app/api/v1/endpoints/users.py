from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import User, StudentProfile, TeacherProfile
from app.schemas.auth import UserResponse

router = APIRouter()


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    education_level: Optional[str] = None
    grade: Optional[str] = None
    board: Optional[str] = None
    institution_name: Optional[str] = None
    specialization: Optional[str] = None
    preferred_language: Optional[str] = None
    explanation_language: Optional[str] = None
    narration_language: Optional[str] = None
    subtitle_language: Optional[str] = None
    assessment_language: Optional[str] = None
    learning_goals: Optional[str] = None


@router.put("/profile", response_model=UserResponse)
def update_profile(
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Updates user personal information, academic details, and multimodal preferences."""
    if data.full_name is not None and data.full_name.strip():
        current_user.full_name = data.full_name.strip()

    profile = current_user.student_profile
    if not profile:
        profile = StudentProfile(user_id=current_user.id)
        db.add(profile)

    if data.education_level is not None:
        profile.education_level = data.education_level
    if data.grade is not None:
        profile.grade = data.grade
    if data.board is not None:
        profile.board = data.board
    if data.preferred_language is not None:
        profile.preferred_language = data.preferred_language
    if data.explanation_language is not None:
        profile.explanation_language = data.explanation_language
    if data.narration_language is not None:
        profile.narration_language = data.narration_language
    if data.subtitle_language is not None:
        profile.subtitle_language = data.subtitle_language
    if data.assessment_language is not None:
        profile.assessment_language = data.assessment_language
    if data.learning_goals is not None:
        profile.learning_goals = data.learning_goals

    teacher_prof = current_user.teacher_profile
    if current_user.role in ["teacher", "admin"]:
        if not teacher_prof:
            teacher_prof = TeacherProfile(user_id=current_user.id)
            db.add(teacher_prof)
        if data.institution_name is not None:
            teacher_prof.institution_name = data.institution_name
        if data.specialization is not None:
            teacher_prof.specialization = data.specialization

    db.commit()
    db.refresh(current_user)
    db.refresh(profile)

    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        status=current_user.status,
        education_level=profile.education_level,
        grade=profile.grade,
        board=profile.board,
        learning_goals=profile.learning_goals,
        institution_name=teacher_prof.institution_name if teacher_prof else None,
        specialization=teacher_prof.specialization if teacher_prof else None,
        preferred_language=profile.preferred_language,
        explanation_language=profile.explanation_language,
        narration_language=profile.narration_language,
        subtitle_language=profile.subtitle_language,
        assessment_language=profile.assessment_language
    )


@router.put("/preferences", response_model=UserResponse)
def update_preferences(
    prefs: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Updates student learning, language, and academic preferences."""
    return update_profile(data=prefs, current_user=current_user, db=db)
