import random
import string
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_role
from app.database.models import (
    User, Classroom, ClassroomMember, StudentConceptMastery, Concept, AuditLog
)
from app.schemas.learning import (
    ClassroomCreateRequest, ClassroomResponse, ClassroomAnalyticsResponse
)

router = APIRouter()


def generate_invite_code() -> str:
    chars = string.ascii_uppercase + string.digits
    return "EDU-" + "".join(random.choices(chars, k=6))


@router.post("", response_model=ClassroomResponse, status_code=status.HTTP_201_CREATED)
def create_classroom(
    req: ClassroomCreateRequest,
    current_user: User = Depends(require_role(["teacher", "admin"])),
    db: Session = Depends(get_db)
):
    """Allows teachers to create a new classroom and generate an enrollment invite code."""
    invite_code = generate_invite_code()
    
    classroom = Classroom(
        teacher_id=current_user.id,
        name=req.name,
        subject=req.subject,
        invite_code=invite_code
    )
    db.add(classroom)
    db.commit()
    db.refresh(classroom)

    return ClassroomResponse(
        id=classroom.id,
        name=classroom.name,
        subject=classroom.subject,
        invite_code=classroom.invite_code,
        student_count=0,
        created_at=classroom.created_at
    )


@router.get("", response_model=List[ClassroomResponse])
def list_classrooms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lists classrooms for the authenticated user (owned for teachers, enrolled for students)."""
    if current_user.role in ["teacher", "admin"]:
        classes = db.query(Classroom).filter(Classroom.teacher_id == current_user.id).all()
        result = []
        for c in classes:
            st_count = db.query(ClassroomMember).filter(ClassroomMember.classroom_id == c.id).count()
            result.append(ClassroomResponse(
                id=c.id,
                name=c.name,
                subject=c.subject,
                invite_code=c.invite_code,
                student_count=st_count,
                created_at=c.created_at
            ))
        return result
    else:
        # Student enrolled classes
        memberships = db.query(ClassroomMember).filter(ClassroomMember.student_id == current_user.id).all()
        class_ids = [m.classroom_id for m in memberships]
        classes = db.query(Classroom).filter(Classroom.id.in_(class_ids)).all() if class_ids else []
        return [
            ClassroomResponse(
                id=c.id,
                name=c.name,
                subject=c.subject,
                invite_code=c.invite_code,
                student_count=len(memberships),
                created_at=c.created_at
            ) for c in classes
        ]


@router.post("/join/{invite_code}", response_model=ClassroomResponse)
def join_classroom(
    invite_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Enrolls a student in a classroom using an invite code."""
    classroom = db.query(Classroom).filter(Classroom.invite_code == invite_code.strip().upper()).first()
    if not classroom:
        raise HTTPException(status_code=404, detail="Invalid classroom invite code.")

    existing = db.query(ClassroomMember).filter(
        ClassroomMember.classroom_id == classroom.id,
        ClassroomMember.student_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="You are already enrolled in this classroom.")

    membership = ClassroomMember(
        classroom_id=classroom.id,
        student_id=current_user.id,
        membership_status="active"
    )
    db.add(membership)
    db.commit()

    count = db.query(ClassroomMember).filter(ClassroomMember.classroom_id == classroom.id).count()
    return ClassroomResponse(
        id=classroom.id,
        name=classroom.name,
        subject=classroom.subject,
        invite_code=classroom.invite_code,
        student_count=count,
        created_at=classroom.created_at
    )


@router.get("/{classroom_id}/analytics", response_model=ClassroomAnalyticsResponse)
def get_classroom_analytics(
    classroom_id: str,
    current_user: User = Depends(require_role(["teacher", "admin"])),
    db: Session = Depends(get_db)
):
    """
    Computes cohort-level learning analytics, including weak concept clustering
    and student mastery distributions.
    """
    classroom = db.query(Classroom).filter(
        Classroom.id == classroom_id,
        Classroom.teacher_id == current_user.id
    ).first()
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found or unauthorized.")

    members = db.query(ClassroomMember).filter(ClassroomMember.classroom_id == classroom.id).all()
    student_ids = [m.student_id for m in members]

    if not student_ids:
        return ClassroomAnalyticsResponse(
            classroom_id=classroom.id,
            name=classroom.name,
            subject=classroom.subject,
            total_students=0,
            average_mastery=0.0,
            common_weak_concepts=[],
            student_progress=[]
        )

    # Fetch mastery records for all students in cohort
    mastery_records = db.query(StudentConceptMastery).filter(
        StudentConceptMastery.student_id.in_(student_ids)
    ).all()

    concept_scores: dict = {}
    student_totals: dict = {sid: [] for sid in student_ids}

    for m in mastery_records:
        if m.concept_id not in concept_scores:
            concept = db.query(Concept).filter(Concept.id == m.concept_id).first()
            concept_scores[m.concept_id] = {
                "name": concept.name if concept else "Concept",
                "scores": []
            }
        concept_scores[m.concept_id]["scores"].append(m.mastery_probability)
        student_totals[m.student_id].append(m.mastery_probability)

    # Calculate average mastery
    all_scores = [m.mastery_probability for m in mastery_records]
    avg_mastery = round(sum(all_scores) / len(all_scores), 3) if all_scores else 0.0

    # Common weak concepts (< 0.60)
    weak_concepts = []
    for cid, data in concept_scores.items():
        avg_c = sum(data["scores"]) / len(data["scores"])
        if avg_c < 0.60:
            weak_concepts.append({
                "concept_id": cid,
                "concept_name": data["name"],
                "cohort_average_mastery": round(avg_c, 3),
                "students_struggling": sum(1 for s in data["scores"] if s < 0.50)
            })

    # Student progress
    student_progress = []
    for sid in student_ids:
        st_user = db.query(User).filter(User.id == sid).first()
        scores = student_totals.get(sid, [])
        st_avg = round(sum(scores) / len(scores), 3) if scores else 0.0
        student_progress.append({
            "student_id": sid,
            "student_name": st_user.full_name if st_user else "Student",
            "email": st_user.email if st_user else "",
            "average_mastery": st_avg,
            "concepts_evaluated": len(scores)
        })

    return ClassroomAnalyticsResponse(
        classroom_id=classroom.id,
        name=classroom.name,
        subject=classroom.subject,
        total_students=len(student_ids),
        average_mastery=avg_mastery,
        common_weak_concepts=weak_concepts,
        student_progress=student_progress
    )
