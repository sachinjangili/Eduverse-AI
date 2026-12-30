import traceback
from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.logging import logger
from app.database.models import (
    Document, DocumentPage, DocumentBlock, DocumentAsset,
    Equation, Chart, Chapter, Concept, ConceptRelation,
    DocumentChunk, AuditLog
)
from app.modules.documents.storage import storage
from app.modules.ingestion.pdf_engine import extract_pdf_document
from app.modules.ingestion.office_engine import (
    extract_docx_document, extract_pptx_document, extract_text_document
)
from app.modules.ingestion.canonical_ir import CanonicalDocument


def process_document_job(document_id: str):
    """
    Background worker job that executes the end-to-end multimodal
    ingestion, structural extraction, formula analysis, and indexing.
    """
    db: Session = SessionLocal()
    try:
        doc = db.query(Document).filter(Document.id == document_id).first()
        if not doc:
            logger.error(f"Document {document_id} not found in database for processing.")
            return

        logger.info(f"Starting ingestion job for document: {doc.filename} ({doc.id})")

        # Stage 1: VALIDATING
        doc.processing_status = "VALIDATING"
        db.commit()

        file_bytes = storage.read_file(doc.storage_key)
        ext = doc.filename.rsplit(".", 1)[-1].lower() if "." in doc.filename else ""

        # Stage 2: EXTRACTING
        doc.processing_status = "EXTRACTING"
        db.commit()

        canonical_doc: Optional[CanonicalDocument] = None

        if ext == "pdf":
            canonical_doc = extract_pdf_document(doc.id, doc.filename, file_bytes)
        elif ext == "docx":
            canonical_doc = extract_docx_document(doc.id, doc.filename, file_bytes)
        elif ext == "pptx":
            canonical_doc = extract_pptx_document(doc.id, doc.filename, file_bytes)
        elif ext in ["txt", "md"]:
            canonical_doc = extract_text_document(doc.id, doc.filename, file_bytes)
        else:
            # Fallback for plain text or generic
            canonical_doc = extract_text_document(doc.id, doc.filename, file_bytes)

        if not canonical_doc:
            raise ValueError(f"Parser returned empty canonical document for format: {ext}")

        # Stage 3: ANALYZING (Chapters & Concepts)
        doc.processing_status = "ANALYZING"
        db.commit()

        # Delete any previous child records if retrying
        db.query(DocumentPage).filter(DocumentPage.document_id == doc.id).delete()
        db.query(Chapter).filter(Chapter.document_id == doc.id).delete()
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
        db.flush()

        # Create Chapters and Concepts
        chapter_id_map = {}
        all_concepts = []

        for ch in canonical_doc.chapters:
            chapter_obj = Chapter(
                document_id=doc.id,
                title=ch.title,
                order_index=ch.order_index,
                start_page=ch.start_page,
                end_page=ch.end_page
            )
            db.add(chapter_obj)
            db.flush()
            chapter_id_map[ch.order_index] = chapter_obj.id

            # Create default concepts for the chapter
            concept_names = ch.concepts if ch.concepts else [ch.title, f"{ch.title} Core Principles"]
            for c_name in concept_names[:5]:
                concept_obj = Concept(
                    chapter_id=chapter_obj.id,
                    document_id=doc.id,
                    name=c_name,
                    description=f"Key concept from {ch.title}: {c_name}",
                    difficulty="medium"
                )
                db.add(concept_obj)
                db.flush()
                all_concepts.append(concept_obj)

        # Create Prerequisite concept links if multiple concepts exist
        for i in range(len(all_concepts) - 1):
            rel = ConceptRelation(
                source_concept_id=all_concepts[i].id,
                target_concept_id=all_concepts[i+1].id,
                relation_type="prerequisite"
            )
            db.add(rel)

        # Stage 4: INDEXING (Pages, Blocks, Assets, Equations, Charts, Chunks)
        doc.processing_status = "INDEXING"
        db.commit()

        chunk_idx = 0
        for p in canonical_doc.pages:
            page_obj = DocumentPage(
                document_id=doc.id,
                page_number=p.page_number,
                width=p.width,
                height=p.height,
                extraction_status=p.extraction_status,
                preview_storage_key=p.preview_storage_key
            )
            db.add(page_obj)
            db.flush()

            page_full_text = []

            # Blocks
            for b in p.blocks:
                blk = DocumentBlock(
                    document_id=doc.id,
                    page_id=page_obj.id,
                    block_type=b.block_type,
                    text=b.text,
                    bbox_json=b.bbox,
                    confidence=b.confidence,
                    order_index=b.order_index
                )
                db.add(blk)
                # Visual-note text is a generated page anchor, not transcribed source evidence.
                if b.block_type != "visual_note":
                    page_full_text.append(b.text)

            # Assets (Figures, Charts, Diagrams, Tables)
            for a in p.assets:
                ast = DocumentAsset(
                    document_id=doc.id,
                    page_id=page_obj.id,
                    asset_type=a.asset_type,
                    storage_key=a.storage_key,
                    caption=a.caption,
                    alt_description=a.alt_description,
                    confidence=a.confidence,
                    bbox_json=a.bbox,
                    metadata_json=a.metadata
                )
                db.add(ast)
                if a.asset_type == "table" and a.metadata.get("markdown"):
                    page_full_text.append(f"### Data Table (Page {p.page_number})\n{a.metadata['markdown']}")

            # Equations
            for eq in p.equations:
                eq_obj = Equation(
                    document_id=doc.id,
                    page_id=page_obj.id,
                    latex=eq.latex,
                    mathml=eq.mathml,
                    source_crop_key=eq.source_crop_key,
                    confidence=eq.confidence,
                    variables_json=eq.variables,
                    assumptions=eq.assumptions,
                    worked_example_json=eq.worked_example,
                    verification_status=eq.verification_status,
                    bbox_json=eq.bbox
                )
                db.add(eq_obj)
                page_full_text.append(f"Equation: {eq.latex}")

            # Charts
            for ch in p.charts:
                ch_obj = Chart(
                    document_id=doc.id,
                    page_id=page_obj.id,
                    chart_type=ch.chart_type,
                    title=ch.title,
                    axes_json=ch.axes,
                    series_json=ch.series,
                    values_recovered=ch.values_recovered,
                    confidence=ch.confidence,
                    source_crop_key=ch.source_crop_key
                )
                db.add(ch_obj)

            # Create Searchable Document Chunks
            if page_full_text:
                combined_text = "\n\n".join(page_full_text)
                # Split in 1500 char chunks with page anchoring
                chunk_parts = [combined_text[i:i+1500] for i in range(0, len(combined_text), 1200)]
                for cp in chunk_parts:
                    chunk = DocumentChunk(
                        document_id=doc.id,
                        page_number=p.page_number,
                        chunk_index=chunk_idx,
                        content=cp,
                        metadata_json={
                            "page_number": p.page_number,
                            "equations_count": len(p.equations),
                            "assets_count": len(p.assets),
                            "is_content_page": p.extraction_status != "SKIPPED_NON_CONTENT",
                            "grounding_eligible": p.extraction_status != "SKIPPED_NON_CONTENT"
                        }
                    )
                    db.add(chunk)
                    chunk_idx += 1
            else:
                chunk = DocumentChunk(
                    document_id=doc.id,
                    page_number=p.page_number,
                    chunk_index=chunk_idx,
                    content=f"Document: {doc.filename}\nPage {p.page_number} of {canonical_doc.total_pages}\nVisual handwritten notes, diagrams, and figures for {doc.filename}.",
                    metadata_json={
                        "page_number": p.page_number,
                        "equations_count": len(p.equations),
                        "assets_count": len(p.assets),
                        "is_visual_page": True,
                        "grounding_eligible": False
                    }
                )
                db.add(chunk)
                chunk_idx += 1

        # Stage 5: READY
        doc.total_pages = canonical_doc.total_pages
        doc.quality_report_json = canonical_doc.quality_report
        doc.processing_status = "READY"
        doc.error_message = None

        audit = AuditLog(
            actor_id=doc.owner_id,
            action="DOCUMENT_PROCESSED",
            resource_type="document",
            resource_id=doc.id,
            details_json={
                "total_pages": doc.total_pages,
                "equations": canonical_doc.quality_report.get("total_equations_detected", 0),
                "assets": canonical_doc.quality_report.get("total_assets_extracted", 0)
            }
        )
        db.add(audit)
        db.commit()
        logger.info(f"Ingestion completed successfully for document: {doc.filename}")

    except Exception as e:
        logger.error(f"Error processing document {document_id}: {e}\n{traceback.format_exc()}")
        db.rollback()
        failed_doc = db.query(Document).filter(Document.id == document_id).first()
        if failed_doc:
            failed_doc.processing_status = "FAILED"
            failed_doc.error_message = str(e)
            failed_doc.quality_report_json = {"error": str(e), "traceback": traceback.format_exc()}
            db.commit()
    finally:
        db.close()
