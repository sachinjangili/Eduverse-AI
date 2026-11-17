from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import User, Document, Conversation, Message, AuditLog
from app.schemas.tutor import TutorQuestionRequest, TutorQuestionResponse
from app.modules.tutor.engine import ask_ai_tutor

router = APIRouter()


@router.post("/ask", response_model=TutorQuestionResponse)
def ask_tutor_endpoint(
    req: TutorQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Submits a student question to the grounded AI tutor.
    Retrieves relevant passages, figures, and equations from the document.
    """
    doc = db.query(Document).filter(
        Document.id == req.document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or access denied.")

    # Find or create conversation
    conv = db.query(Conversation).filter(
        Conversation.student_id == current_user.id,
        Conversation.document_id == req.document_id
    ).first()
    if not conv:
        conv = Conversation(
            student_id=current_user.id,
            document_id=req.document_id,
            language=req.language
        )
        db.add(conv)
        db.flush()

    # Save user message
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=req.question,
        source_refs_json=[]
    )
    db.add(user_msg)

    # Execute grounded RAG tutor
    response = ask_ai_tutor(
        db=db,
        document_id=req.document_id,
        question=req.question,
        language=req.language,
        explanation_style=req.explanation_style,
        selected_asset_id=req.selected_asset_id
    )

    # Save assistant message
    asst_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=response.answer,
        source_refs_json=[c.model_dump() for c in response.citations]
    )
    db.add(asst_msg)

    audit = AuditLog(
        actor_id=current_user.id,
        action="TUTOR_QUERY",
        resource_type="document",
        resource_id=req.document_id,
        details_json={"question": req.question[:100], "language": req.language}
    )
    db.add(audit)
    db.commit()

    return response
