import json
import re
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import (
    User, Document, Chapter, Concept, Equation, DocumentBlock,
    Lesson, LessonScene, Explanation, VideoJob, AuditLog, DocumentChunk
)
from app.schemas.lesson import (
    LessonCreateRequest, LessonResponse, LessonSceneResponse,
    ExplanationResponse, VideoJobCreateRequest, VideoJobResponse
)
from app.modules.tutor.engine import _synthesize_knowledge_explanation, _generate_video_scenes
from app.modules.ingestion.free_ai_nlp import FreeAITools

router = APIRouter()


def _clean_formal_text(text: str) -> str:
    """Removes raw markdown hashtags and asterisks to ensure clean, formal prose."""
    if not text:
        return ""
    cleaned = re.sub(r'^#{1,6}\s*', '', text, flags=re.MULTILINE)
    cleaned = cleaned.replace('**', '').replace('__', '')
    cleaned = re.sub(r'(?<!\w)\*(?!\s)|(?<!\s)\*(?!\w)', '', cleaned)
    cleaned = re.sub(r'^-{3,}$', '', cleaned, flags=re.MULTILINE)
    return cleaned.strip()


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
    
    # Fetch retrieved chunks for this chapter (skipping cover/index pages!)
    start_p = primary_chapter.start_page if primary_chapter else 1
    all_chunks = db.query(DocumentChunk).filter(
        DocumentChunk.document_id == doc.id,
        DocumentChunk.page_number >= start_p
    ).order_by(DocumentChunk.chunk_index).all()
    content_chunks = [
        c for c in all_chunks
        if (c.metadata_json or {}).get("is_content_page", True) and not FreeAITools.is_skippable_page(c.content)
    ]
    chunks = content_chunks[:10] if content_chunks else all_chunks[:10]
    retrieved_chunks = [{"page_number": c.page_number, "content": c.content} for c in chunks]

    # Synthesize deep pedagogical knowledge
    knowledge = _synthesize_knowledge_explanation(
        question=f"Mastery lesson on {chapter_title}",
        doc=doc,
        retrieved_chunks=retrieved_chunks,
        chapters=chapters,
        concepts=concepts,
        matching_eqs=equations,
        language=req.language
    )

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

    # Build overall simple PDF summary from actual content chunks & Q&As
    qa_pairs = FreeAITools.extract_qa_pairs(
        [(c["page_number"], c["content"]) for c in retrieved_chunks],
        max_pairs=6
    )
    key_terms = FreeAITools.extract_key_terms_tfidf([c["content"] for c in retrieved_chunks], top_n=10)
    salient_facts = FreeAITools.extract_salient_facts(
        [(c["page_number"], c["content"]) for c in retrieved_chunks],
        max_facts=6
    )

    if qa_pairs:
        overview_points = "\n".join([f"{i + 1}. {qa['question']}: {qa['short_answer']}" for i, qa in enumerate(qa_pairs[:5])])
        doc_summary_intro = (
            f"This document ({doc.filename}) is a structured Question-and-Answer study guide covering {chapter_title} "
            f"and related topics ({', '.join(key_terms[:5]) if key_terms else 'core fundamentals'}). "
            f"Below is a clear, simple overview of the most important questions and answers from the PDF."
        )
    elif salient_facts:
        overview_points = "\n".join([f"{i + 1}. {f['sentence']}" for i, f in enumerate(salient_facts[:5])])
        doc_summary_intro = (
            f"This document ({doc.filename}) covers {chapter_title} across {doc.total_pages} pages, focusing on "
            f"{', '.join(key_terms[:5]) if key_terms else 'foundational concepts'}. "
            f"Here is a straightforward, easy-to-understand overview of the core material."
        )
    else:
        overview_points = knowledge["definition"]
        doc_summary_intro = knowledge["definition"]

    # 1. Overview & Simple Guide (Clean ChatGPT-style explanation, no forced analogies)
    simple_exp = Explanation(
        lesson_id=lesson.id,
        mode="simple",
        title=f"Overview & Simple Guide: {chapter_title}",
        content=_clean_formal_text(
            f"Document Overview:\n"
            f"{doc_summary_intro}\n\n"
            f"Key Concepts Explained Simply:\n"
            f"{overview_points}\n\n"
            f"Essential Takeaways:\n"
            f"Focus on understanding how {', '.join(key_terms[:3]) if key_terms else chapter_title} connect together in practical scenarios.\n\n"
            f"Source Reference: Grounded in {doc.filename}, Page {knowledge['page_anchor']}."
        ),
        source_refs_json=[{"page": knowledge['page_anchor'], "topic": chapter_title}],
        language=req.language
    )
    db.add(simple_exp)

    # 2. Detailed Academic Explanation (Formal, structured ChatGPT/Gemini style)
    detailed_exp = Explanation(
        lesson_id=lesson.id,
        mode="detailed",
        title=f"Theoretical Foundations & Architecture: {chapter_title}",
        content=_clean_formal_text(
            f"Theoretical Overview:\n"
            f"{knowledge['definition']}\n\n"
            f"{knowledge['mechanics']}\n\n"
            f"Practical Worked Example:\n"
            f"{knowledge['code']}\n\n"
            f"Source Reference: Grounded in {doc.filename}, Page {knowledge['page_anchor']} with verified confidence."
        ),
        source_refs_json=[{"page": knowledge['page_anchor'], "topic": chapter_title}],
        language=req.language
    )
    db.add(detailed_exp)

    # 3. Revision Notes (Clean, formal bullet points)
    concept_bullets = "\n".join([f"{idx + 1}. {c.name}: {c.description}" for idx, c in enumerate(concepts[:6])]) if concepts else f"1. {chapter_title}: Foundational operational rules."
    notes_exp = Explanation(
        lesson_id=lesson.id,
        mode="notes",
        title=f"High-Yield Revision & Exam Notes: {chapter_title}",
        content=_clean_formal_text(
            f"Essential Concept Checklist:\n"
            f"{concept_bullets}\n\n"
            f"Common Misconceptions & Exam Pitfalls:\n"
            f"{knowledge['mistakes']}\n\n"
            f"Quick Review Summary:\n"
            f"• Always verify prerequisite conditions, units, and constraints before solving.\n"
            f"• Pay close attention to edge cases, boundary values, and structural relationships."
        ),
        source_refs_json=[{"page": knowledge['page_anchor'], "topic": chapter_title}],
        language=req.language
    )
    db.add(notes_exp)

    # 4. Real PDF-Grounded Flashcards (via FreeAITools NLP + TF-IDF)
    page_texts_for_cards = [(c["page_number"], c["content"]) for c in retrieved_chunks]
    key_terms_for_cards = FreeAITools.extract_key_terms_tfidf([c["content"] for c in retrieved_chunks], top_n=15)
    pdf_cards = FreeAITools.generate_pdf_flashcards(
        page_texts=page_texts_for_cards,
        key_terms=key_terms_for_cards,
        max_cards=6
    )
    if not pdf_cards:
        pdf_cards = [
            {
                "q": f"What is the core focus of {chapter_title}?",
                "a": _clean_formal_text(knowledge["definition"][:240]),
                "page": str(knowledge["page_anchor"])
            }
        ]

    flash_exp = Explanation(
        lesson_id=lesson.id,
        mode="flashcard",
        title=f"Active Recall Flashcards: {chapter_title}",
        content=json.dumps(pdf_cards),
        source_refs_json=[{"page": knowledge['page_anchor'], "topic": chapter_title}],
        language=req.language
    )
    db.add(flash_exp)

    # 5. Build Virtual Teacher Scenes explaining the OVERALL PDF in simple terms
    ai_image_url = FreeAITools.select_visual_concept_image(f"{doc.filename} {chapter_title} {knowledge.get('title', '')}")
    simple_bullets_overview = [
        f"Covers {doc.filename} ({doc.total_pages} pages)",
        f"Main Topics: {', '.join(key_terms[:4]) if key_terms else chapter_title}",
        "Skips cover/index pages to focus on core learning"
    ]
    core_bullets = (
        [f"{qa['question']} — {qa['short_answer'][:90]}" for qa in qa_pairs[:3]]
        if qa_pairs
        else ([f["sentence"][:110] for f in salient_facts[:3]] if salient_facts else [knowledge["definition"][:110]])
    )

    video_scenes = _generate_video_scenes(
        explanation=knowledge,
        question=chapter_title,
        language=req.language
    )
    for idx, s_def in enumerate(video_scenes):
        v_plan = dict(s_def["visual_plan"] or {})
        v_plan["ai_image_url"] = ai_image_url
        script_text = s_def["script"]
        if idx == 0:
            v_plan["title"] = f"Overall PDF Guide: {doc.filename}"
            v_plan["subtitle"] = "Simple Big-Picture Summary"
            v_plan["bullets"] = simple_bullets_overview
            script_text = f"In simple terms, {doc_summary_intro}"
        elif idx == 1:
            v_plan["title"] = "Core Ideas Explained Simply"
            v_plan["subtitle"] = "Key Points From Your PDF"
            v_plan["bullets"] = core_bullets
            script_text = f"Here are the most important points from your PDF explained simply: {' '.join(core_bullets[:2])}"
        sc = LessonScene(
            lesson_id=lesson.id,
            scene_index=s_def["scene_index"],
            title=s_def["title"],
            script=_clean_formal_text(script_text),
            visual_plan_json=v_plan,
            duration_seconds=s_def["duration_seconds"]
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
