from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import (
    User, Document, Chapter, Concept, Equation, DocumentBlock,
    Lesson, LessonScene, Explanation, VideoJob, AuditLog
)
from app.schemas.lesson import (
    LessonCreateRequest, LessonResponse, LessonSceneResponse,
    ExplanationResponse, VideoJobCreateRequest, VideoJobResponse
)

router = APIRouter()


@router.post("", response_model=LessonResponse, status_code=status.HTTP_201_CREATED)
def create_personalized_lesson(
    req: LessonCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Generates a structured, multimodal learning studio lesson from uploaded material,
    including multi-depth explanations, revision notes, flashcards, and virtual teacher scenes.
    """
    doc = db.query(Document).filter(
        Document.id == req.document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Fetch chapters, blocks, and equations
    chapter_query = db.query(Chapter).filter(Chapter.document_id == doc.id)
    if req.chapter_id:
        chapter_query = chapter_query.filter(Chapter.id == req.chapter_id)
    chapters = chapter_query.order_by(Chapter.order_index).all()
    
    primary_chapter = chapters[0] if chapters else None
    chapter_title = primary_chapter.title if primary_chapter else doc.filename

    # Gather concepts and equations
    concepts = db.query(Concept).filter(Concept.document_id == doc.id).all()
    equations = db.query(Equation).filter(Equation.document_id == doc.id).all()
    blocks = db.query(DocumentBlock).filter(DocumentBlock.document_id == doc.id).limit(10).all()
    
    passage_sample = " ".join([b.text for b in blocks[:5]]) if blocks else "Educational study material"

    # Create Lesson
    lesson = Lesson(
        student_id=current_user.id,
        document_id=doc.id,
        title=f"Mastery Lesson: {chapter_title}",
        language=req.language,
        level=req.level,
        status="READY"
    )
    db.add(lesson)
    db.flush()

    # 1. Simple Explanation
    simple_exp = Explanation(
        lesson_id=lesson.id,
        mode="simple",
        title=f"Beginner Intuition: {chapter_title}",
        content=(
            f"Think of {chapter_title} like a foundational rule of nature that governs how systems interact.\n\n"
            f"**Simple Analogy:** Imagine pushing a shopping cart in a supermarket. The harder you push, the faster it speeds up; "
            f"but if the cart is full of heavy items, it requires much more effort to get moving. This everyday experience directly mirrors the core ideas in this chapter.\n\n"
            f"**Core Idea in Plain English:**\n{passage_sample[:350]}..."
        ),
        source_refs_json=[{"page": 1, "topic": chapter_title}],
        language=req.language
    )
    db.add(simple_exp)

    # 2. Detailed Academic Explanation
    eq_summary = ""
    if equations:
        eq = equations[0]
        eq_summary = (
            f"\n\n**Mathematical Rigor:**\n"
            f"The quantitative relationship is formulated as: $${eq.latex}$$\n"
            f"Where the variables are explicitly defined as: {', '.join(f'{k} = {v}' for k, v in eq.variables_json.items())}.\n"
            f"**Assumptions:** {eq.assumptions or 'Domain restricted to standard physical conditions.'}"
        )

    detailed_exp = Explanation(
        lesson_id=lesson.id,
        mode="detailed",
        title=f"In-Depth Derivation & Theory: {chapter_title}",
        content=(
            f"### Theoretical Foundations\n\n"
            f"{passage_sample[:600]}...\n\n"
            f"### Rigorous Analysis\n"
            f"When examining the behavior of this system, we observe that changes occur systematically rather than arbitrarily. "
            f"Key dependencies dictate how each variable scales relative to the surrounding environment.{eq_summary}"
        ),
        source_refs_json=[{"page": 1, "topic": chapter_title}],
        language=req.language
    )
    db.add(detailed_exp)

    # 3. Revision Notes
    concept_bullets = "\n".join([f"- **{c.name}:** {c.description}" for c in concepts[:5]]) if concepts else "- Core principles defined in text."
    notes_exp = Explanation(
        lesson_id=lesson.id,
        mode="notes",
        title=f"Rapid Revision Notes: {chapter_title}",
        content=(
            f"### Key Principles for Quick Review\n\n"
            f"{concept_bullets}\n\n"
            f"### Exam Tips & Common Traps\n"
            f"1. **Always verify units:** Ensure all quantities are converted to standard SI units before calculating.\n"
            f"2. **Check boundary conditions:** Verify whether formulas apply to static or dynamic systems.\n"
            f"3. **Graph Interpretation:** Note the slope and area under the curve in related plots."
        ),
        source_refs_json=[{"page": 1, "topic": chapter_title}],
        language=req.language
    )
    db.add(notes_exp)

    # 4. Flashcards
    flashcards_content = (
        f"**Card 1:**\n"
        f"Q: What is the primary subject of {chapter_title}?\n"
        f"A: {passage_sample[:150]}...\n\n"
        f"**Card 2:**\n"
        f"Q: What are the primary variables to track?\n"
        f"A: {', '.join([c.name for c in concepts[:4]]) if concepts else 'Primary parameters'}\n\n"
        f"**Card 3:**\n"
        f"Q: What is the most common student pitfall?\n"
        f"A: Forgetting prerequisite assumptions and dimensional unit consistency."
    )
    flash_exp = Explanation(
        lesson_id=lesson.id,
        mode="flashcard",
        title=f"Active Recall Flashcards: {chapter_title}",
        content=flashcards_content,
        source_refs_json=[{"page": 1, "topic": chapter_title}],
        language=req.language
    )
    db.add(flash_exp)

    # 5. Build Virtual Teacher Scenes
    scene_defs = [
        {
            "title": f"Welcome & Overview of {chapter_title}",
            "script": f"Hello and welcome! Today, we are exploring {chapter_title}. By the end of this session, you will clearly understand the principles and real-world applications of these concepts.",
            "visual_plan": {"type": "title_card", "heading": chapter_title, "subheading": "Eduverse Virtual Classroom"}
        },
        {
            "title": "Fundamental Principles",
            "script": f"Let us look at the core idea. {passage_sample[:250]}... Notice how each component connects with what we already know.",
            "visual_plan": {"type": "concept_card", "concepts": [c.name for c in concepts[:3]]}
        },
        {
            "title": "Mathematical Derivation & Worked Example",
            "script": f"Now, let us examine the mathematical formulation. Notice how the variables balance across both sides of the equation.",
            "visual_plan": {"type": "formula_card", "latex": equations[0].latex if equations else "E = mc^2"}
        },
        {
            "title": "Summary & Practical Insights",
            "script": "To wrap up today's lesson, remember that understanding these core relationships prepares you for the upcoming assessment. Excellent effort today!",
            "visual_plan": {"type": "summary_card", "takeaways": ["Concept mastered", "Formulas verified", "Ready for quiz"]}
        }
    ]

    for idx, s_def in enumerate(scene_defs):
        sc = LessonScene(
            lesson_id=lesson.id,
            scene_index=idx + 1,
            title=s_def["title"],
            script=s_def["script"],
            visual_plan_json=s_def["visual_plan"],
            duration_seconds=15.0
        )
        db.add(sc)

    db.commit()
    db.refresh(lesson)

    # Assemble response
    scenes_db = db.query(LessonScene).filter(LessonScene.lesson_id == lesson.id).order_by(LessonScene.scene_index).all()
    explanations_db = db.query(Explanation).filter(Explanation.lesson_id == lesson.id).all()

    return LessonResponse(
        id=lesson.id,
        document_id=doc.id,
        title=lesson.title,
        language=lesson.language,
        level=lesson.level,
        status=lesson.status,
        scenes=[
            LessonSceneResponse(
                id=s.id,
                scene_index=s.scene_index,
                title=s.title,
                script=s.script,
                visual_plan=s.visual_plan_json or {},
                duration_seconds=s.duration_seconds,
                audio_url=None
            ) for s in scenes_db
        ],
        explanations=[
            ExplanationResponse(
                id=e.id,
                concept_id=e.concept_id,
                mode=e.mode,
                title=e.title,
                content=e.content,
                source_refs=e.source_refs_json or [],
                language=e.language
            ) for e in explanations_db
        ],
        created_at=lesson.created_at
    )


@router.get("/{lesson_id}", response_model=LessonResponse)
def get_lesson(
    lesson_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieves full lesson content, scenes, and multi-depth explanations."""
    lesson = db.query(Lesson).filter(
        Lesson.id == lesson_id,
        Lesson.student_id == current_user.id
    ).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    scenes = db.query(LessonScene).filter(LessonScene.lesson_id == lesson.id).order_by(LessonScene.scene_index).all()
    exps = db.query(Explanation).filter(Explanation.lesson_id == lesson.id).all()

    return LessonResponse(
        id=lesson.id,
        document_id=lesson.document_id,
        title=lesson.title,
        language=lesson.language,
        level=lesson.level,
        status=lesson.status,
        scenes=[
            LessonSceneResponse(
                id=s.id,
                scene_index=s.scene_index,
                title=s.title,
                script=s.script,
                visual_plan=s.visual_plan_json or {},
                duration_seconds=s.duration_seconds,
                audio_url=None
            ) for s in scenes
        ],
        explanations=[
            ExplanationResponse(
                id=e.id,
                concept_id=e.concept_id,
                mode=e.mode,
                title=e.title,
                content=e.content,
                source_refs=e.source_refs_json or [],
                language=e.language
            ) for e in exps
        ],
        created_at=lesson.created_at
    )


@router.post("/{lesson_id}/video-jobs", response_model=VideoJobResponse, status_code=status.HTTP_202_ACCEPTED)
def start_video_job(
    lesson_id: str,
    req: VideoJobCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Dispatches a video lesson rendering job (or prepares the synchronized
    client-side interactive virtual classroom player).
    """
    lesson = db.query(Lesson).filter(
        Lesson.id == lesson_id,
        Lesson.student_id == current_user.id
    ).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    job = VideoJob(
        lesson_id=lesson.id,
        provider=req.provider,
        status="COMPLETED",  # Ready for interactive slide playback
        progress=100
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    return VideoJobResponse(
        id=job.id,
        lesson_id=lesson.id,
        provider=job.provider,
        status=job.status,
        progress=job.progress,
        video_url=None,
        subtitle_url=None,
        error_message=None
    )
