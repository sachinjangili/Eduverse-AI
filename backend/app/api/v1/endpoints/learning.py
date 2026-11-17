from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import (
    User, Concept, Chapter, StudentConceptMastery, Recommendation
)
from app.schemas.learning import (
    StudentMasteryOverviewResponse, ConceptMasteryItem, RecommendationResponse
)
from app.modules.learning_intelligence.bkt import bkt_engine

router = APIRouter()


@router.get("/mastery", response_model=StudentMasteryOverviewResponse)
def get_student_mastery_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves the student's fine-grained concept mastery profile calculated
    via Bayesian Knowledge Tracing (BKT).
    """
    mastery_records = db.query(StudentConceptMastery).filter(
        StudentConceptMastery.student_id == current_user.id
    ).all()

    items = []
    strong_count = 0
    moderate_count = 0
    weak_count = 0
    total_prob = 0.0

    for m in mastery_records:
        concept = db.query(Concept).filter(Concept.id == m.concept_id).first()
        chapter = db.query(Chapter).filter(Chapter.id == concept.chapter_id).first() if concept else None
        
        c_name = concept.name if concept else "Concept"
        ch_title = chapter.title if chapter else "Curriculum"
        level = bkt_engine.get_mastery_level(m.mastery_probability)

        if level == "Strong":
            strong_count += 1
        elif level == "Moderate":
            moderate_count += 1
        else:
            weak_count += 1

        total_prob += m.mastery_probability

        items.append(ConceptMasteryItem(
            concept_id=m.concept_id,
            concept_name=c_name,
            chapter_title=ch_title,
            mastery_probability=round(m.mastery_probability, 3),
            mastery_level=level,
            attempts_count=m.attempts_count,
            correct_count=m.correct_count,
            updated_at=m.updated_at
        ))

    overall = round(total_prob / len(mastery_records), 3) if mastery_records else 0.0

    return StudentMasteryOverviewResponse(
        overall_mastery=overall,
        concepts=items,
        strong_concepts_count=strong_count,
        moderate_concepts_count=moderate_count,
        weak_concepts_count=weak_count
    )


@router.get("/recommendations", response_model=List[RecommendationResponse])
def get_adaptive_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves personalized remediation paths and next-best learning activities
    driven by the student knowledge model.
    """
    recs = db.query(Recommendation).filter(
        Recommendation.student_id == current_user.id,
        Recommendation.status == "pending"
    ).order_by(Recommendation.created_at.desc()).all()

    result = []
    for r in recs:
        concept = db.query(Concept).filter(Concept.id == r.concept_id).first()
        result.append(RecommendationResponse(
            id=r.id,
            concept_id=r.concept_id,
            concept_name=concept.name if concept else "Core Concept",
            action_type=r.action_type,
            title=r.title,
            reason=r.reason,
            status=r.status,
            created_at=r.created_at
        ))
    return result


@router.post("/recommendations/{rec_id}/dismiss", status_code=status.HTTP_204_NO_CONTENT)
def dismiss_recommendation(
    rec_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Marks a recommendation as completed or dismissed."""
    rec = db.query(Recommendation).filter(
        Recommendation.id == rec_id,
        Recommendation.student_id == current_user.id
    ).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found.")
    rec.status = "completed"
    db.commit()
    return None
