import io
import os
import re
import uuid
from typing import List, Dict, Any, Tuple
import pymupdf  # PyMuPDF (fitz)
from PIL import Image

from app.core.logging import logger
from app.modules.documents.storage import storage
from app.modules.ingestion.canonical_ir import (
    CanonicalDocument, CanonicalPage, CanonicalBlock,
    CanonicalAsset, CanonicalEquation, CanonicalChart, CanonicalChapter
)
from app.modules.formula_intelligence.engine import analyze_equation

# Regex to detect math equations in text
MATH_PATTERNS = [
    r'([a-zA-Z]\s*=\s*[^,\n\.\;]{3,30})',  # Variable = Expression
    r'([a-zA-Z]\s*\^2\s*[\+\-]\s*[^,\n]{2,20})',  # Polynomials
    r'(\\?[a-zA-Z]+\s*=\s*\d+[^,\n]*)',
    r'(\b[FfVvEePpAa]\s*=\s*[a-zA-Z0-9\s\*\/\+\-\^]+)'
]


def extract_pdf_document(document_id: str, filename: str, file_bytes: bytes) -> CanonicalDocument:
    """
    Parses a PDF document into a rich, multimodal CanonicalDocument IR.
    Extracts text spans, bounding boxes, page previews, embedded images,
    tables, equations, and charts.
    """
    doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    total_pages = len(doc)
    pages: List[CanonicalPage] = []
    chapters: List[CanonicalChapter] = []
    quality_report: Dict[str, Any] = {
        "total_pages": total_pages,
        "processed_pages": 0,
        "total_text_blocks": 0,
        "total_assets_extracted": 0,
        "total_equations_detected": 0,
        "total_charts_detected": 0,
        "extraction_confidence": 0.95,
        "page_details": []
    }

    current_chapter_title = "Introduction"
    current_chapter_start = 1
    chapter_index = 1
    collected_concepts = set()

    for page_idx in range(total_pages):
        page = doc[page_idx]
        page_num = page_idx + 1
        page_rect = page.rect
        width = float(page_rect.width)
        height = float(page_rect.height)

        # 1. Render Page Preview (150 DPI)
        preview_key = f"previews/{document_id}_p{page_num}.png"
        try:
            pix = page.get_pixmap(dpi=150)
            preview_bytes = pix.tobytes("png")
            storage.save_file(preview_key, preview_bytes)
        except Exception as e:
            logger.warning(f"Could not render page preview for page {page_num}: {e}")
            preview_key = None

        page_blocks: List[CanonicalBlock] = []
        page_assets: List[CanonicalAsset] = []
        page_equations: List[CanonicalEquation] = []
        page_charts: List[CanonicalChart] = []

        # 2. Extract Text Blocks & Classify
        raw_blocks = page.get_text("blocks")
        for order_idx, b in enumerate(raw_blocks):
            if len(b) >= 5:
                x0, y0, x1, y1, text = b[0], b[1], b[2], b[3], b[4]
                clean_text = text.strip()
                if not clean_text:
                    continue

                # Heading detection heuristic: short length, no ending period, title case or capitalized
                is_heading = (
                    len(clean_text) < 80 and
                    not clean_text.endswith(".") and
                    (clean_text.isupper() or clean_text.istitle() or clean_text.lower().startswith("chapter") or clean_text.lower().startswith("section"))
                )

                block_type = "heading" if is_heading else "paragraph"

                if is_heading and len(clean_text) > 4:
                    # New chapter / section transition
                    if page_num > current_chapter_start and current_chapter_title != clean_text:
                        chapters.append(CanonicalChapter(
                            title=current_chapter_title,
                            order_index=chapter_index,
                            start_page=current_chapter_start,
                            end_page=page_num - 1,
                            concepts=list(collected_concepts)
                        ))
                        chapter_index += 1
                        current_chapter_title = clean_text
                        current_chapter_start = page_num
                        collected_concepts = set()
                    elif current_chapter_title == "Introduction":
                        current_chapter_title = clean_text

                page_blocks.append(CanonicalBlock(
                    block_type=block_type,
                    text=clean_text,
                    bbox=[round(float(x0), 2), round(float(y0), 2), round(float(x1), 2), round(float(y1), 2)],
                    confidence=1.0,
                    order_index=order_idx
                ))

                # Identify key domain terms for concepts
                words = re.findall(r'\b[A-Z][a-z]{3,15}\b', clean_text)
                for w in words[:3]:
                    if w.lower() not in ["this", "that", "there", "these", "where", "which", "figure", "table", "chapter"]:
                        collected_concepts.add(w)

                # 3. Detect Mathematical Equations in Text Block
                for pat in MATH_PATTERNS:
                    matches = re.findall(pat, clean_text)
                    for m in matches:
                        cand = m.strip()
                        if len(cand) >= 3 and "=" in cand:
                            # Formula analysis with SymPy & SI units
                            eq_analysis = analyze_equation(cand)
                            eq_id = f"eq_{document_id}_{page_num}_{len(page_equations) + 1}"
                            
                            # Crop equation image if preview is available
                            crop_key = None
                            if preview_key:
                                try:
                                    crop_key = f"assets/{document_id}_eq_{page_num}_{len(page_equations) + 1}.png"
                                    # Use block bbox for crop
                                    crop_box = (
                                        max(0, int(x0 * 150 / 72)),
                                        max(0, int(y0 * 150 / 72)),
                                        min(int(width * 150 / 72), int(x1 * 150 / 72)),
                                        min(int(height * 150 / 72), int(y1 * 150 / 72))
                                    )
                                    img = Image.open(io.BytesIO(preview_bytes))
                                    cropped = img.crop(crop_box)
                                    crop_io = io.BytesIO()
                                    cropped.save(crop_io, format="PNG")
                                    storage.save_file(crop_key, crop_io.getvalue())
                                except Exception as e:
                                    logger.debug(f"Crop generation skipped: {e}")
                                    crop_key = None

                            page_equations.append(CanonicalEquation(
                                equation_id=eq_id,
                                latex=eq_analysis["latex"],
                                source_crop_key=crop_key,
                                confidence=eq_analysis["confidence"],
                                variables=eq_analysis["variables"],
                                assumptions=eq_analysis.get("assumptions"),
                                worked_example=eq_analysis.get("worked_example", {}),
                                verification_status=eq_analysis["verification_status"],
                                bbox=[float(x0), float(y0), float(x1), float(y1)]
                            ))

        # 4. Extract Embedded Visual Images (Figures, Charts, Diagrams)
        image_list = page.get_images(full=True)
        for img_idx, img_info in enumerate(image_list):
            xref = img_info[0]
            try:
                base_img = doc.extract_image(xref)
                img_bytes = base_img["image"]
                img_ext = base_img["ext"]
                asset_id = f"asset_{document_id}_p{page_num}_{img_idx + 1}"
                asset_key = f"assets/{asset_id}.{img_ext}"
                storage.save_file(asset_key, img_bytes)

                # Look for nearby caption in text blocks
                caption = ""
                for blk in page_blocks:
                    if re.search(r'\b(figure|fig\.|chart|graph|diagram)\s*\d*', blk.text, re.IGNORECASE):
                        caption = blk.text
                        break

                # Determine asset type
                asset_type = "figure"
                if "chart" in caption.lower() or "graph" in caption.lower():
                    asset_type = "chart"
                    # Add chart metadata
                    chart_id = f"chart_{document_id}_p{page_num}_{len(page_charts) + 1}"
                    page_charts.append(CanonicalChart(
                        chart_id=chart_id,
                        chart_type="bar" if "bar" in caption.lower() else "line",
                        title=caption[:80] or f"Chart on Page {page_num}",
                        axes={"x": {"label": "X Axis"}, "y": {"label": "Y Axis"}},
                        series=[],
                        values_recovered=False,
                        confidence=0.85,
                        source_crop_key=asset_key
                    ))
                elif "diagram" in caption.lower() or "flowchart" in caption.lower():
                    asset_type = "diagram"

                page_assets.append(CanonicalAsset(
                    asset_id=asset_id,
                    asset_type=asset_type,
                    storage_key=asset_key,
                    caption=caption or f"Extracted {asset_type} from page {page_num}",
                    alt_description=f"{asset_type.capitalize()} on page {page_num}",
                    confidence=0.95
                ))
            except Exception as e:
                logger.warning(f"Error extracting embedded image {xref} on page {page_num}: {e}")

        quality_report["total_text_blocks"] += len(page_blocks)
        quality_report["total_assets_extracted"] += len(page_assets)
        quality_report["total_equations_detected"] += len(page_equations)
        quality_report["total_charts_detected"] += len(page_charts)
        quality_report["page_details"].append({
            "page_number": page_num,
            "blocks": len(page_blocks),
            "assets": len(page_assets),
            "equations": len(page_equations),
            "charts": len(page_charts),
            "status": "SUCCESS"
        })

        pages.append(CanonicalPage(
            page_number=page_num,
            width=width,
            height=height,
            preview_storage_key=preview_key,
            extraction_status="SUCCESS",
            blocks=page_blocks,
            assets=page_assets,
            equations=page_equations,
            charts=page_charts
        ))

    # Close remaining chapter
    chapters.append(CanonicalChapter(
        title=current_chapter_title,
        order_index=chapter_index,
        start_page=current_chapter_start,
        end_page=total_pages,
        concepts=list(collected_concepts)
    ))

    quality_report["processed_pages"] = total_pages

    return CanonicalDocument(
        document_id=document_id,
        filename=filename,
        mime_type="application/pdf",
        total_pages=total_pages,
        chapters=chapters,
        pages=pages,
        quality_report=quality_report
    )
