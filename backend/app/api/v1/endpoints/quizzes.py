import math
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import (
    User, Document, Chapter, Concept, Equation, DocumentBlock,
    Quiz, Question, QuizAttempt, StudentResponse, StudentConceptMastery,
    Recommendation, AuditLog
)
from app.schemas.quiz import (
    QuizCreateRequest, QuizResponse, QuestionResponse,
    QuizSubmitRequest, QuizResultResponse, QuestionResultResponse
)
from app.modules.learning_intelligence.bkt import bkt_engine
from app.modules.assessment.engine import AssessmentEngine

router = APIRouter()


@router.post("", response_model=QuizResponse, status_code=status.HTTP_201_CREATED)
def generate_assessment(
    req: QuizCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Generates a high-quality, concept-mapped assessment strictly from actual source document material.
    Includes conceptual MCQs, scenario problems, table data interpretation, and verified calculations.
    """
    doc = db.query(Document).filter(
        Document.id == req.document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Create Quiz container
    quiz = Quiz(
        document_id=doc.id,
        title=f"Assessment: {doc.filename}",
        difficulty=req.difficulty,
        time_limit_minutes=max(10, req.question_count * 2)
    )
    db.add(quiz)
    db.flush()

    # Generate grounded questions via AssessmentEngine
    generated_questions = AssessmentEngine.generate_quiz_questions(quiz, doc, req, db)
    db.commit()
    db.refresh(quiz)

    # Assemble client response (STRICTLY OMIT answer_key before submission!)
    questions_response = [
        QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            concept_id=q.concept_id,
            question_type=q.question_type,
            prompt=q.prompt,
            options=q.options_json or [],
            source_page=q.source_page
        ) for q in generated_questions
    ]

    return QuizResponse(
        id=quiz.id,
        document_id=quiz.document_id,
        title=quiz.title,
        difficulty=quiz.difficulty,
        time_limit_minutes=quiz.time_limit_minutes,
        questions=questions_response,
        created_at=quiz.created_at
    )


@router.get("/{quiz_id}", response_model=QuizResponse)
def get_quiz_for_attempt(
    quiz_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieves quiz questions for a student attempt with answer keys hidden."""
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).all()
    questions_response = [
        QuestionResponse(
            id=q.id,
            quiz_id=q.quiz_id,
            concept_id=q.concept_id,
            question_type=q.question_type,
            prompt=q.prompt,
            options=q.options_json or [],
            source_page=q.source_page
        ) for q in questions
    ]

    return QuizResponse(
        id=quiz.id,
        document_id=quiz.document_id,
        title=quiz.title,
        difficulty=quiz.difficulty,
        time_limit_minutes=quiz.time_limit_minutes,
        questions=questions_response,
        created_at=quiz.created_at
    )


@router.post("/{quiz_id}/attempts", response_model=QuizResultResponse)
def submit_quiz_attempt(
    quiz_id: str,
    submission: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Submits quiz responses, deterministically grades each answer,
    updates Bayesian Knowledge Tracing (BKT) concept mastery probabilities,
    and generates adaptive remediation recommendations for diagnosed weak points.
    """
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    questions = db.query(Question).filter(Question.quiz_id == quiz.id).all()
    q_map = {q.id: q for q in questions}

    total_score = 0.0
    max_score = float(len(questions))
    results = []
    updated_mastery_map = {}

    attempt = QuizAttempt(
        quiz_id=quiz.id,
        student_id=current_user.id,
        score=0.0,
        max_score=max_score,
        percentage=0.0,
        submitted_at=datetime.now(timezone.utc)
    )
    db.add(attempt)
    db.flush()

    for item in submission.answers:
        q = q_map.get(item.question_id)
        if not q:
            continue

        student_ans = item.answer.strip()
        is_correct = False

        if q.question_type == "numerical":
            # Compare numerical value with tolerance
            try:
                # Extract first float from both strings
                import re
                st_num = float(re.findall(r"[-+]?\d*\.?\d+", student_ans)[0])
                key_num = float(re.findall(r"[-+]?\d*\.?\d+", q.answer_key)[0])
                if abs(st_num - key_num) <= max(q.tolerance, 0.01) * abs(key_num or 1.0):
                    is_correct = True
            except Exception:
                is_correct = (student_ans.lower() == q.answer_key.lower())
        else:
            # Direct or substring match
            is_correct = (student_ans.lower() == q.answer_key.lower())

        score_awarded = 1.0 if is_correct else 0.0
        total_score += score_awarded

        resp = StudentResponse(
            attempt_id=attempt.id,
            question_id=q.id,
            concept_id=q.concept_id,
            student_answer=student_ans,
            is_correct=is_correct,
            score_awarded=score_awarded,
            feedback=q.explanation
        )
        db.add(resp)

        # Update Bayesian Knowledge Tracing (BKT) for the concept
        if q.concept_id:
            concept = db.query(Concept).filter(Concept.id == q.concept_id).first()
            concept_name = concept.name if concept else "Core Concept"
            
            mastery = db.query(StudentConceptMastery).filter(
                StudentConceptMastery.student_id == current_user.id,
                StudentConceptMastery.concept_id == q.concept_id
            ).first()

            current_p = mastery.mastery_probability if mastery else 0.10
            new_p = bkt_engine.update_mastery(current_p, is_correct)

            if not mastery:
                mastery = StudentConceptMastery(
                    student_id=current_user.id,
                    concept_id=q.concept_id,
                    mastery_probability=new_p,
                    attempts_count=1,
                    correct_count=1 if is_correct else 0
                )
                db.add(mastery)
            else:
                mastery.mastery_probability = new_p
                mastery.attempts_count += 1
                if is_correct:
                    mastery.correct_count += 1

            updated_mastery_map[concept_name] = new_p

            # If mastery is weak, create an adaptive remediation recommendation
            if new_p < 0.50:
                rec_title = f"Remediate: {concept_name}"
                rec_reason = f"Concept mastery is {new_p*100:.1f}%. Reviewing prerequisite fundamentals is recommended."
                rec = Recommendation(
                    student_id=current_user.id,
                    concept_id=q.concept_id,
                    action_type="revise",
                    title=rec_title,
                    reason=rec_reason,
                    status="pending"
                )
                db.add(rec)

        results.append(QuestionResultResponse(
            question_id=q.id,
            prompt=q.prompt,
            student_answer=student_ans,
            correct_answer=q.answer_key,
            is_correct=is_correct,
            explanation=q.explanation,
            source_page=q.source_page
        ))

    pct = round((total_score / max(max_score, 1.0)) * 100.0, 1)
    attempt.score = total_score
    attempt.percentage = pct
    attempt.feedback_json = {
        "summary": f"Completed with {total_score:.0f}/{max_score:.0f} correct ({pct}%)."
    }

    audit = AuditLog(
        actor_id=current_user.id,
        action="QUIZ_SUBMITTED",
        resource_type="quiz",
        resource_id=quiz.id,
        details_json={"score": total_score, "max": max_score, "percentage": pct}
    )
    db.add(audit)
    db.commit()

    feedback_msg = (
        f"Outstanding work! You scored {pct}%." if pct >= 80 else
        f"Good effort! You scored {pct}%. Review the explanations below to master the weak concepts." if pct >= 50 else
        f"Keep practicing! You scored {pct}%. The AI Tutor has prepared targeted revision recommendations for you."
    )

    return QuizResultResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        score=total_score,
        max_score=max_score,
        percentage=pct,
        feedback=feedback_msg,
        results=results,
        updated_mastery=updated_mastery_map
    )
