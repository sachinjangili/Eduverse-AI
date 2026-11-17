import io
import re
from typing import List, Dict, Any
from docx import Document as DocxDocument
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
import openpyxl

from app.core.logging import logger
from app.modules.documents.storage import storage
from app.modules.ingestion.canonical_ir import (
    CanonicalDocument, CanonicalPage, CanonicalBlock,
    CanonicalAsset, CanonicalEquation, CanonicalChart, CanonicalChapter
)
from app.modules.formula_intelligence.engine import analyze_equation


def extract_docx_document(document_id: str, filename: str, file_bytes: bytes) -> CanonicalDocument:
    """Parses a Word document (.docx) into CanonicalDocument IR."""
    doc = DocxDocument(io.BytesIO(file_bytes))
    pages: List[CanonicalPage] = []
    chapters: List[CanonicalChapter] = []
    
    current_blocks: List[CanonicalBlock] = []
    current_equations: List[CanonicalEquation] = []
    current_assets: List[CanonicalAsset] = []
    collected_concepts = set()
    current_chapter_title = "Document Overview"
    current_page_num = 1
    
    order_idx = 0
    for p in doc.paragraphs:
        text = p.text.strip()
        if not text:
            continue
            
        style_name = p.style.name.lower() if p.style else ""
        is_heading = "heading" in style_name or "title" in style_name or (len(text) < 70 and not text.endswith("."))
        
        block_type = "heading" if is_heading else "paragraph"
        
        if is_heading and len(text) > 3:
            if current_blocks and current_chapter_title != text:
                chapters.append(CanonicalChapter(
                    title=current_chapter_title,
                    order_index=len(chapters) + 1,
                    start_page=1,
                    end_page=max(1, current_page_num),
                    concepts=list(collected_concepts)
                ))
                current_chapter_title = text
                collected_concepts = set()
            else:
                current_chapter_title = text
                
        current_blocks.append(CanonicalBlock(
            block_type=block_type,
            text=text,
            bbox=[50.0, float(order_idx * 25), 500.0, float(order_idx * 25 + 20)],
            confidence=1.0,
            order_index=order_idx
        ))
        order_idx += 1
        
        # Check for formula patterns
        if "=" in text and len(text) < 50:
            for pat in [r'([a-zA-Z]\s*=\s*[^,\n\.\;]{3,30})', r'(\b[FfVvEePpAa]\s*=\s*[a-zA-Z0-9\s\*\/\+\-\^]+)']:
                matches = re.findall(pat, text)
                for m in matches:
                    cand = m.strip()
                    if len(cand) >= 3 and "=" in cand:
                        eq_meta = analyze_equation(cand)
                        current_equations.append(CanonicalEquation(
                            equation_id=f"eq_{document_id}_{current_page_num}_{len(current_equations)+1}",
                            latex=eq_meta["latex"],
                            confidence=eq_meta["confidence"],
                            variables=eq_meta["variables"],
                            assumptions=eq_meta.get("assumptions"),
                            worked_example=eq_meta.get("worked_example", {}),
                            verification_status=eq_meta["verification_status"],
                            bbox=[50.0, float(order_idx * 25), 450.0, float(order_idx * 25 + 30)]
                        ))

        # Check for concepts
        words = re.findall(r'\b[A-Z][a-z]{3,15}\b', text)
        for w in words[:3]:
            if w.lower() not in ["this", "that", "these", "there", "section", "figure", "table"]:
                collected_concepts.add(w)

        # Page split simulation (every 15 paragraphs)
        if len(current_blocks) >= 15:
            pages.append(CanonicalPage(
                page_number=current_page_num,
                blocks=current_blocks,
                assets=current_assets,
                equations=current_equations
            ))
            current_page_num += 1
            current_blocks = []
            current_equations = []
            current_assets = []

    # Final page
    if current_blocks or not pages:
        pages.append(CanonicalPage(
            page_number=current_page_num,
            blocks=current_blocks,
            assets=current_assets,
            equations=current_equations
        ))

    chapters.append(CanonicalChapter(
        title=current_chapter_title,
        order_index=len(chapters) + 1,
        start_page=1,
        end_page=len(pages),
        concepts=list(collected_concepts)
    ))

    return CanonicalDocument(
        document_id=document_id,
        filename=filename,
        mime_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        total_pages=len(pages),
        chapters=chapters,
        pages=pages,
        quality_report={
            "total_pages": len(pages),
            "processed_pages": len(pages),
            "total_text_blocks": sum(len(p.blocks) for p in pages),
            "total_equations_detected": sum(len(p.equations) for p in pages),
            "extraction_confidence": 0.95
        }
    )


def extract_pptx_document(document_id: str, filename: str, file_bytes: bytes) -> CanonicalDocument:
    """Parses a PowerPoint presentation (.pptx) slide-by-slide."""
    prs = Presentation(io.BytesIO(file_bytes))
    total_slides = len(prs.slides)
    pages: List[CanonicalPage] = []
    chapters: List[CanonicalChapter] = []
    
    chapter_title = "Slide Presentation"
    collected_concepts = set()

    for slide_idx, slide in enumerate(prs.slides):
        slide_num = slide_idx + 1
        blocks: List[CanonicalBlock] = []
        assets: List[CanonicalAsset] = []
        equations: List[CanonicalEquation] = []
        charts: List[CanonicalChart] = []
        
        slide_title = ""
        if slide.shapes.title and slide.shapes.title.text:
            slide_title = slide.shapes.title.text.strip()
            blocks.append(CanonicalBlock(
                block_type="heading",
                text=slide_title,
                bbox=[50.0, 50.0, 670.0, 100.0],
                confidence=1.0,
                order_index=0
            ))
            chapter_title = slide_title

        order = 1
        for shape in slide.shapes:
            if shape.has_text_frame and shape != slide.shapes.title:
                for paragraph in shape.text_frame.paragraphs:
                    text = paragraph.text.strip()
                    if not text:
                        continue
                    blocks.append(CanonicalBlock(
                        block_type="paragraph",
                        text=text,
                        bbox=[float(shape.left / 9525), float(shape.top / 9525), float((shape.left + shape.width) / 9525), float((shape.top + shape.height) / 9525)],
                        confidence=1.0,
                        order_index=order
                    ))
                    order += 1
                    
                    # Detect formulas
                    if "=" in text and len(text) < 40:
                        eq_meta = analyze_equation(text)
                        equations.append(CanonicalEquation(
                            equation_id=f"eq_{document_id}_s{slide_num}_{len(equations)+1}",
                            latex=eq_meta["latex"],
                            confidence=eq_meta["confidence"],
                            variables=eq_meta["variables"],
                            assumptions=eq_meta.get("assumptions"),
                            worked_example=eq_meta.get("worked_example", {}),
                            verification_status=eq_meta["verification_status"]
                        ))

            # Extract embedded pictures
            if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                try:
                    img_bytes = shape.image.blob
                    img_ext = shape.image.ext
                    asset_id = f"asset_{document_id}_s{slide_num}_{len(assets)+1}"
                    asset_key = f"assets/{asset_id}.{img_ext}"
                    storage.save_file(asset_key, img_bytes)
                    assets.append(CanonicalAsset(
                        asset_id=asset_id,
                        asset_type="figure",
                        storage_key=asset_key,
                        caption=f"Embedded graphic on slide {slide_num}",
                        confidence=0.95
                    ))
                except Exception as e:
                    logger.debug(f"Slide picture extraction note: {e}")

        pages.append(CanonicalPage(
            page_number=slide_num,
            width=720.0,
            height=540.0,
            blocks=blocks,
            assets=assets,
            equations=equations,
            charts=charts
        ))

    chapters.append(CanonicalChapter(
        title=chapter_title or "Presentation",
        order_index=1,
        start_page=1,
        end_page=max(1, total_slides),
        concepts=list(collected_concepts)
    ))

    return CanonicalDocument(
        document_id=document_id,
        filename=filename,
        mime_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        total_pages=total_slides,
        chapters=chapters,
        pages=pages,
        quality_report={
            "total_pages": total_slides,
            "processed_pages": total_slides,
            "total_text_blocks": sum(len(p.blocks) for p in pages),
            "total_assets_extracted": sum(len(p.assets) for p in pages),
            "total_equations_detected": sum(len(p.equations) for p in pages),
            "extraction_confidence": 0.95
        }
    )


def extract_text_document(document_id: str, filename: str, file_bytes: bytes) -> CanonicalDocument:
    """Parses plain text (.txt) and markdown (.md) documents."""
    text_content = file_bytes.decode("utf-8", errors="replace")
    lines = text_content.splitlines()
    
    blocks: List[CanonicalBlock] = []
    chapters: List[CanonicalChapter] = []
    equations: List[CanonicalEquation] = []
    current_chapter_title = "Overview"
    collected_concepts = set()
    
    order = 0
    for line in lines:
        clean = line.strip()
        if not clean:
            continue
        is_heading = clean.startswith("#") or (len(clean) < 60 and not clean.endswith("."))
        clean_text = clean.lstrip("#").strip()
        
        if is_heading:
            if clean_text:
                current_chapter_title = clean_text
                
        blocks.append(CanonicalBlock(
            block_type="heading" if is_heading else "paragraph",
            text=clean_text,
            bbox=[50.0, float(order * 20), 500.0, float(order * 20 + 18)],
            confidence=1.0,
            order_index=order
        ))
        order += 1
        
        if "=" in clean_text and len(clean_text) < 45:
            eq_meta = analyze_equation(clean_text)
            equations.append(CanonicalEquation(
                equation_id=f"eq_{document_id}_1_{len(equations)+1}",
                latex=eq_meta["latex"],
                confidence=eq_meta["confidence"],
                variables=eq_meta["variables"],
                assumptions=eq_meta.get("assumptions"),
                worked_example=eq_meta.get("worked_example", {}),
                verification_status=eq_meta["verification_status"]
            ))

    chapters.append(CanonicalChapter(
        title=current_chapter_title,
        order_index=1,
        start_page=1,
        end_page=1,
        concepts=list(collected_concepts)
    ))

    page = CanonicalPage(
        page_number=1,
        blocks=blocks,
        equations=equations
    )

    return CanonicalDocument(
        document_id=document_id,
        filename=filename,
        mime_type="text/plain",
        total_pages=1,
        chapters=chapters,
        pages=[page],
        quality_report={
            "total_pages": 1,
            "processed_pages": 1,
            "total_text_blocks": len(blocks),
            "total_equations_detected": len(equations),
            "extraction_confidence": 1.0
        }
    )
