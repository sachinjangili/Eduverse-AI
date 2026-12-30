import io
from pathlib import Path
from typing import List, Optional
from fastapi import (
    APIRouter, Depends, HTTPException, UploadFile, File,
    BackgroundTasks, status
)
from fastapi.responses import Response, StreamingResponse, FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.config import settings
from app.core.permissions import get_current_user
from app.core.security import calculate_sha256
from app.database.models import (
    User, Document, DocumentPage, DocumentBlock, DocumentAsset,
    Equation, Chart, Chapter, Concept, AuditLog, DocumentChunk
)
from app.modules.documents.storage import storage
from app.modules.documents.validator import validate_file_content, sanitize_filename
from app.modules.documents.processor import process_document_job
from app.schemas.document import (
    DocumentResponse, DocumentStructureResponse, DocumentPageResponse,
    DocumentBlockResponse, DocumentAssetResponse, EquationResponse,
    ChartResponse, ChapterResponse
)

router = APIRouter()


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Accepts educational file, validates magic bytes and MIME,
    persists to sandboxed storage, and kicks off asynchronous ingestion.
    """
    file_bytes = await file.read(settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024 + 1)
    if len(file_bytes) > settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Upload exceeds configured size limit.")
    clean_filename = sanitize_filename(file.filename or "upload")
    
    # Validation guard: checks magic bytes, extension, size, zip bomb
    ext, mime_type = validate_file_content(file_bytes, clean_filename)
    checksum = calculate_sha256(file_bytes)

    # Check for duplicate document for this user
    existing_doc = db.query(Document).filter(
        Document.owner_id == current_user.id,
        Document.checksum == checksum
    ).first()
    
    if existing_doc:
        chunk_count = db.query(DocumentChunk).filter(DocumentChunk.document_id == existing_doc.id).count()
        if existing_doc.processing_status in ["FAILED", "UPLOADED"] or chunk_count == 0:
            existing_doc.processing_status = "UPLOADED"
            existing_doc.error_message = None
            db.commit()
            background_tasks.add_task(process_document_job, existing_doc.id)
        return existing_doc

    # Save to private sandboxed storage
    storage_key = f"documents/{current_user.id}/{checksum}_{clean_filename}"
    storage.save_file(storage_key, file_bytes)

    # Create document record
    doc = Document(
        owner_id=current_user.id,
        filename=clean_filename,
        file_size=len(file_bytes),
        mime_type=mime_type,
        checksum=checksum,
        storage_key=storage_key,
        processing_status="UPLOADED",
        total_pages=0
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Trigger background multimodal parsing & indexing
    background_tasks.add_task(process_document_job, doc.id)

    return doc


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Lists all documents owned by current authenticated user."""
    docs = db.query(Document).filter(
        Document.owner_id == current_user.id
    ).order_by(Document.created_at.desc()).all()
    return docs


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document_status(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieves document processing status and quality report."""
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return doc


@router.get("/{document_id}/rendered-image")
def get_rendered_image(
    document_id: str,
    key: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Serve only a registered raster preview/asset of an owned document."""
    doc = db.query(Document).filter(
        Document.id == document_id, Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Image not found.")
    if not key.startswith(("previews/", "assets/")):
        raise HTTPException(status_code=404, detail="Image not found.")
    page = db.query(DocumentPage.id).filter(
        DocumentPage.document_id == doc.id, DocumentPage.preview_storage_key == key
    ).first()
    asset = db.query(DocumentAsset.id).filter(
        DocumentAsset.document_id == doc.id, DocumentAsset.storage_key == key
    ).first()
    if not (page or asset):
        raise HTTPException(status_code=404, detail="Image not found.")
    path = Path(storage.get_absolute_path(key))
    image_types = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                   ".webp": "image/webp", ".bmp": "image/bmp"}
    content_type = image_types.get(path.suffix.lower())
    if not content_type or not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(path, media_type=content_type,
                        headers={"Cache-Control": "private, no-store",
                                 "X-Content-Type-Options": "nosniff"})


@router.get("/{document_id}/structure", response_model=DocumentStructureResponse)
def get_document_structure(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves full Canonical Document representation:
    pages, text blocks, embedded assets, equations, charts, and chapters.
    """
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    chapters = db.query(Chapter).filter(Chapter.document_id == doc.id).order_by(Chapter.order_index).all()
    pages = db.query(DocumentPage).filter(DocumentPage.document_id == doc.id).order_by(DocumentPage.page_number).all()

    chapter_responses = []
    for ch in chapters:
        concepts = db.query(Concept.name).filter(Concept.chapter_id == ch.id).all()
        chapter_responses.append(ChapterResponse(
            id=ch.id,
            title=ch.title,
            order_index=ch.order_index,
            start_page=ch.start_page,
            end_page=ch.end_page,
            concepts=[c[0] for c in concepts]
        ))

    page_responses = []
    for p in pages:
        blocks = db.query(DocumentBlock).filter(DocumentBlock.page_id == p.id).order_by(DocumentBlock.order_index).all()
        assets = db.query(DocumentAsset).filter(DocumentAsset.page_id == p.id).all()
        equations = db.query(Equation).filter(Equation.page_id == p.id).all()
        charts = db.query(Chart).filter(Chart.page_id == p.id).all()

        page_responses.append(DocumentPageResponse(
            id=p.id,
            page_number=p.page_number,
            width=p.width,
            height=p.height,
            extraction_status=p.extraction_status,
            preview_storage_key=p.preview_storage_key,
            blocks=[
                DocumentBlockResponse(
                    id=b.id,
                    block_type=b.block_type,
                    text=b.text,
                    bbox=b.bbox_json or [],
                    confidence=b.confidence,
                    order_index=b.order_index
                ) for b in blocks
            ],
            assets=[
                DocumentAssetResponse(
                    id=a.id,
                    asset_type=a.asset_type,
                    storage_key=a.storage_key,
                    caption=a.caption,
                    alt_description=a.alt_description,
                    confidence=a.confidence,
                    bbox=a.bbox_json or [],
                    metadata=a.metadata_json or {}
                ) for a in assets
            ],
            equations=[
                EquationResponse(
                    id=eq.id,
                    latex=eq.latex,
                    mathml=eq.mathml,
                    confidence=eq.confidence,
                    variables=eq.variables_json or {},
                    assumptions=eq.assumptions,
                    worked_example=eq.worked_example_json or {},
                    verification_status=eq.verification_status
                ) for eq in equations
            ],
            charts=[
                ChartResponse(
                    id=ch.id,
                    chart_type=ch.chart_type,
                    title=ch.title,
                    axes=ch.axes_json or {},
                    series=ch.series_json or [],
                    values_recovered=ch.values_recovered,
                    confidence=ch.confidence
                ) for ch in charts
            ]
        ))

    return DocumentStructureResponse(
        document_id=doc.id,
        filename=doc.filename,
        total_pages=doc.total_pages,
        processing_status=doc.processing_status,
        chapters=chapter_responses,
        pages=page_responses,
        quality_report=doc.quality_report_json or {}
    )


@router.post("/{document_id}/retry", response_model=DocumentResponse)
def retry_document_processing(
    document_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retries processing on a failed document."""
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    doc.processing_status = "UPLOADED"
    doc.error_message = None
    db.commit()

    background_tasks.add_task(process_document_job, doc.id)
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Deletes document, underlying file, and all extracted child assets."""
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_id == current_user.id
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Remove file from storage
    storage.delete_file(doc.storage_key)

    # Remove from database (cascades to pages, blocks, assets, chunks, etc.)
    db.delete(doc)
    
    audit = AuditLog(
        actor_id=current_user.id,
        action="DOCUMENT_DELETED",
        resource_type="document",
        resource_id=document_id,
        details_json={"filename": doc.filename}
    )
    db.add(audit)
    db.commit()
    return None
