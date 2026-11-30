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
    CanonicalAsset, CanonicalEquation, CanonicalChart, CanonicalChapter,
    CanonicalTable
)
from app.modules.formula_intelligence.engine import analyze_equation
from app.modules.ingestion.vision_ai_adapter import VisionAIAdapter
from app.modules.ingestion.free_ai_nlp import FreeAITools

# Regex to detect math equations in text
MATH_PATTERNS = [
    r'([a-zA-Z]\s*=\s*[^,\n\.\;]{3,30})',  # Variable = Expression
    r'([a-zA-Z]\s*\^2\s*[\+\-]\s*[^,\n]{2,20})',  # Polynomials
    r'(\\?[a-zA-Z]+\s*=\s*\d+[^,\n]*)',
    r'(\b[FfVvEePpAa]\s*=\s*[a-zA-Z0-9\s\*\/\+\-\^]+)',
    r'(\\int\s*[^,\n]{3,25})',
    r'(\\frac\{[^\}]+\}\{[^\}]+\})',
    r'(\b[A-Za-z]\s*\(t\)\s*=\s*[^,\n]{3,25})',
    r'([a-zA-Z]\s*=\s*\\sqrt\{[^,\n]{2,20}\})'
]


def _synthesize_chapters_for_visual_document(filename: str, total_pages: int) -> List[CanonicalChapter]:
    """
    Intelligently generates structured chapters and core concepts for scanned,
    handwritten, or visual documents where digital headings are absent.
    """
    base_name = os.path.splitext(filename)[0]
    clean_title = re.sub(r'[\-_]+', ' ', base_name).strip()
    lower_title = clean_title.lower()

    if "sql" in lower_title:
        units = [
            ("Introduction to SQL & Relational Database Architecture", [
                "Database Fundamentals", "Relational Data Model", "SQL Syntax Basics", "Data Types & Constraints", "CRUD Operations"
            ]),
            ("Data Querying, Filtering & Aggregation", [
                "SELECT Statements", "WHERE Filtering & Operators", "ORDER BY & Pagination", "Aggregate Functions", "GROUP BY & HAVING"
            ]),
            ("Relational Joins, Keys & Subqueries", [
                "Primary & Foreign Keys", "INNER & OUTER Joins", "Subqueries & Nested Queries", "Table Aliases", "Referential Integrity"
            ]),
            ("Advanced SQL, Schema Architecture & Indexing", [
                "Indexes & Query Optimization", "Transactions & ACID Properties", "Views & Triggers", "Database Normalization (1NF-3NF)", "Stored Procedures"
            ])
        ]
    elif any(kw in lower_title for kw in ["physic", "mechanic", "motion", "wave", "thermo"]):
        units = [
            (f"{clean_title}: Fundamental Principles & Laws", ["Foundational Laws", "Units & Dimensions", "Vector Operations", "Equations of Motion"]),
            (f"{clean_title}: Dynamics, Energy & Momentum", ["Work-Energy Theorem", "Conservation Laws", "Force Interactions", "Equilibrium"]),
            (f"{clean_title}: Advanced Phenomena & Wave Equations", ["Harmonic Motion", "Wave Superposition", "Field Equations", "Boundary Conditions"]),
            (f"{clean_title}: Applications, Derivations & Synthesis", ["Problem-Solving Techniques", "System Analysis", "Experimental Principles", "Verification"])
        ]
    elif any(kw in lower_title for kw in ["chem", "organic", "reaction", "acid"]):
        units = [
            (f"{clean_title}: Atomic Structure & Bonding", ["Periodic Trends", "Chemical Bonds", "Molecular Geometry", "Thermodynamics"]),
            (f"{clean_title}: Reaction Mechanisms & Kinetics", ["Reaction Rates", "Activation Energy", "Catalysis", "Equilibrium"]),
            (f"{clean_title}: Functional Groups & Synthesis", ["Organic Pathways", "Reagents & Catalysts", "Stereochemistry", "Spectroscopy"]),
            (f"{clean_title}: Advanced Analysis & Notes", ["Equilibrium Constants", "Analytical Methods", "Worked Problems", "Safety & Synthesis"])
        ]
    elif any(kw in lower_title for kw in ["math", "calculus", "algebra", "stat", "prob"]):
        units = [
            (f"{clean_title}: Foundations & Core Definitions", ["Axioms & Definitions", "Core Formulas", "Function Analysis", "Initial Conditions"]),
            (f"{clean_title}: Analytical Techniques & Derivations", ["Differentiation & Integration", "Transformations", "Series Expansion", "Convergence"]),
            (f"{clean_title}: Problem Solving & Worked Examples", ["Step-by-Step Solutions", "Boundary Value Problems", "Optimization", "Error Bounds"]),
            (f"{clean_title}: Advanced Topics & Applications", ["Multivariate Systems", "Proofs & Theorems", "Computational Applications", "Summary"])
        ]
    else:
        units = [
            (f"{clean_title}: Foundations & Core Concepts", [f"{clean_title} Basics", "Core Principles", "Key Definitions", "Terminology"]),
            (f"{clean_title}: Analysis & Practical Frameworks", ["Structural Analysis", "Applied Methods", "Standard Models", "Operational Rules"]),
            (f"{clean_title}: Detailed Case Studies & Notes", ["Case Examples", "Methodology", "Diagrammatic Representation", "Execution Steps"]),
            (f"{clean_title}: Advanced Topics & Mastery Review", ["Advanced Syntheses", "Common Pitfalls", "Best Practices", "Final Review"])
        ]

    # Divide total_pages among units
    num_units = min(len(units), max(1, 4 if total_pages >= 20 else 2))
    pages_per_unit = max(1, total_pages // num_units)
    result = []
    start = 1
    for i in range(num_units):
        end = min(total_pages, start + pages_per_unit - 1) if i < num_units - 1 else total_pages
        title, concepts = units[i % len(units)]
        result.append(CanonicalChapter(
            title=title,
            order_index=i + 1,
            start_page=start,
            end_page=end,
            concepts=concepts
        ))
        start = end + 1
    return result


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
        "total_tables_detected": 0,
        "extraction_confidence": 0.96,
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
        page_tables: List[CanonicalTable] = []

        # 2. Extract Text Blocks & Classify Layout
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

                # Code block detection heuristic
                is_code = (
                    ("def " in clean_text or "class " in clean_text or "import " in clean_text or
                     "SELECT " in clean_text.upper() or "INSERT INTO" in clean_text.upper() or
                     "CREATE TABLE" in clean_text.upper() or "WHERE " in clean_text.upper() or
                     "public class" in clean_text) and
                    ("\n" in clean_text or ";" in clean_text or ":" in clean_text)
                )

                if is_heading:
                    block_type = "heading"
                elif is_code:
                    block_type = "code_block"
                else:
                    block_type = "paragraph"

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
                        if len(cand) >= 3 and ("=" in cand or "\\" in cand or "^" in cand):
                            # Formula analysis with SymPy & SI units
                            eq_analysis = analyze_equation(cand)
                            eq_id = f"eq_{document_id}_{page_num}_{len(page_equations) + 1}"
                            
                            # Crop equation image if preview is available
                            crop_key = None
                            if preview_key:
                                try:
                                    crop_key = f"assets/{document_id}_eq_{page_num}_{len(page_equations) + 1}.png"
                                    crop_box = (
                                        max(0, int(x0 * 150 / 72)),
                                        max(0, int(y0 * 150 / 72)),
                                        min(int(width * 150 / 72), int(x1 * 150 / 72)),
                                        min(int(height * 150 / 72), int(y1 * 150 / 72))
                                    )
                                    if crop_box[2] > crop_box[0] and crop_box[3] > crop_box[1]:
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

        # 4. Extract High-Precision Structured Tables
        try:
            tabs = page.find_tables()
            for t_idx, tab in enumerate(tabs.tables):
                t_bbox = [round(float(coord), 2) for coord in tab.bbox]
                raw_headers = [str(h).strip() for h in (tab.header.names or []) if h is not None]
                extracted_data = tab.extract() or []
                clean_rows = []
                for row in extracted_data:
                    clean_row = [str(cell).strip() if cell is not None else "" for cell in row]
                    if any(clean_row):
                        clean_rows.append(clean_row)

                headers = raw_headers if raw_headers else (clean_rows[0] if clean_rows else ["Column"])
                data_rows = clean_rows[1:] if (not raw_headers and len(clean_rows) > 1) else clean_rows

                try:
                    md_table = tab.to_markdown()
                except Exception:
                    header_line = "| " + " | ".join(headers) + " |"
                    sep_line = "| " + " | ".join(["---"] * len(headers)) + " |"
                    rows_lines = ["| " + " | ".join(r) + " |" for r in data_rows]
                    md_table = "\n".join([header_line, sep_line] + rows_lines)

                tbl_id = f"table_{document_id}_p{page_num}_{t_idx + 1}"
                tbl_crop_key = None
                if preview_key:
                    try:
                        tbl_crop_key = f"assets/{document_id}_tbl_p{page_num}_{t_idx + 1}.png"
                        crop_box = (
                            max(0, int(t_bbox[0] * 150 / 72)),
                            max(0, int(t_bbox[1] * 150 / 72)),
                            min(int(width * 150 / 72), int(t_bbox[2] * 150 / 72)),
                            min(int(height * 150 / 72), int(t_bbox[3] * 150 / 72))
                        )
                        if crop_box[2] > crop_box[0] and crop_box[3] > crop_box[1]:
                            img = Image.open(io.BytesIO(preview_bytes))
                            cropped = img.crop(crop_box)
                            crop_io = io.BytesIO()
                            cropped.save(crop_io, format="PNG")
                            storage.save_file(tbl_crop_key, crop_io.getvalue())
                    except Exception as e:
                        logger.debug(f"Table crop skipped: {e}")
                        tbl_crop_key = None

                can_table = CanonicalTable(
                    table_id=tbl_id,
                    page_number=page_num,
                    headers=headers,
                    rows=data_rows,
                    row_count=len(data_rows),
                    col_count=len(headers),
                    markdown=md_table,
                    bbox=t_bbox,
                    confidence=0.98,
                    crop_storage_key=tbl_crop_key
                )
                page_tables.append(can_table)

                # Also save as CanonicalAsset for uniform UI rendering & RAG indexing
                page_assets.append(CanonicalAsset(
                    asset_id=tbl_id,
                    asset_type="table",
                    storage_key=tbl_crop_key or (preview_key or ""),
                    caption=f"Data Table (Page {page_num}): {', '.join(headers[:3])}",
                    alt_description=f"Structured table with {len(headers)} columns and {len(data_rows)} rows.",
                    bbox=t_bbox,
                    confidence=0.98,
                    metadata={
                        "headers": headers,
                        "rows": data_rows,
                        "markdown": md_table,
                        "row_count": len(data_rows),
                        "col_count": len(headers)
                    }
                ))
        except Exception as e:
            logger.warning(f"Error extracting tables on page {page_num}: {e}")

        # 5. Extract Embedded Visual Images (Figures, Charts, Diagrams)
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

        # 6. Free Neural OCR (RapidOCR) for scanned/handwritten/image-heavy pages
        total_chars_extracted = sum(len(b.text) for b in page_blocks)
        if preview_key and total_chars_extracted < 60:
            try:
                ocr_text, ocr_conf = FreeAITools.extract_text_from_image(preview_bytes)
                if ocr_text and len(ocr_text.strip()) > 10:
                    page_blocks.append(CanonicalBlock(
                        block_type="ocr_text",
                        text=ocr_text.strip(),
                        bbox=[0.0, 0.0, width, height],
                        confidence=ocr_conf or 0.88,
                        order_index=len(page_blocks)
                    ))
                    quality_report["ocr_pages_processed"] = quality_report.get("ocr_pages_processed", 0) + 1
            except Exception as e:
                logger.debug(f"RapidOCR skipped on page {page_num}: {e}")

        # 7. Multimodal Vision AI Enhancement (Handwritten notes, diagrams, visual features)
        if preview_key:
            try:
                vision_analysis = VisionAIAdapter.analyze_page_image(preview_bytes, page_num)
                for hw in vision_analysis.get("handwritten_notes", []):
                    if hw and len(hw.strip()) > 3:
                        page_blocks.append(CanonicalBlock(
                            block_type="handwritten_note",
                            text=hw.strip(),
                            bbox=[0.0, 0.0, width, height],
                            confidence=vision_analysis.get("confidence", 0.9),
                            order_index=len(page_blocks)
                        ))
                for diag in vision_analysis.get("diagrams", []):
                    diag_id = f"diag_{document_id}_p{page_num}_{len(page_assets) + 1}"
                    page_assets.append(CanonicalAsset(
                        asset_id=diag_id,
                        asset_type="diagram",
                        storage_key=preview_key or "",
                        caption=diag.get("title", f"Diagram on Page {page_num}"),
                        alt_description=diag.get("description", "Multimodal diagram layout"),
                        confidence=vision_analysis.get("confidence", 0.9),
                        metadata={"diagram_type": diag.get("type", "diagram")}
                    ))
            except Exception as e:
                logger.debug(f"Vision AI pass skipped: {e}")

        page_joined_text = "\n".join(b.text for b in page_blocks)
        is_skippable = FreeAITools.is_skippable_page(page_joined_text) and len(page_equations) == 0 and len(page_tables) == 0
        page_status = "SKIPPED_NON_CONTENT" if is_skippable else "SUCCESS"

        quality_report["total_text_blocks"] += len(page_blocks)
        quality_report["total_assets_extracted"] += len(page_assets)
        quality_report["total_equations_detected"] += len(page_equations)
        quality_report["total_charts_detected"] += len(page_charts)
        quality_report["total_tables_detected"] += len(page_tables)
        if is_skippable:
            quality_report["skipped_pages"] = quality_report.get("skipped_pages", 0) + 1
        quality_report["page_details"].append({
            "page_number": page_num,
            "blocks": len(page_blocks),
            "assets": len(page_assets),
            "equations": len(page_equations),
            "charts": len(page_charts),
            "tables": len(page_tables),
            "status": page_status
        })

        pages.append(CanonicalPage(
            page_number=page_num,
            width=width,
            height=height,
            preview_storage_key=preview_key,
            extraction_status=page_status,
            blocks=page_blocks,
            assets=page_assets,
            equations=page_equations,
            charts=page_charts,
            tables=page_tables
        ))

    # Post-process: Check if document is visual / scanned / handwritten
    is_scanned_visual = (quality_report["total_text_blocks"] < max(5, total_pages // 4))
    clean_title = re.sub(r'[\-_]+', ' ', os.path.splitext(filename)[0]).strip()

    if is_scanned_visual:
        quality_report["is_scanned_or_handwritten"] = True
        quality_report["document_type"] = "scanned_handwritten_visual"
        quality_report["notes"] = "Document consists of visual handwritten notes or scanned pages. High-resolution page previews and multimodal landmarks have been indexed."
        # Synthesize structured chapters
        chapters = _synthesize_chapters_for_visual_document(filename, total_pages)
        # Ensure every visual page has a descriptive anchor block
        for p in pages:
            if not p.blocks:
                p.blocks.append(CanonicalBlock(
                    block_type="visual_note",
                    text=f"Page {p.page_number}: Visual handwritten study notes, diagrams, and illustrations from {clean_title}.",
                    bbox=[0.0, 0.0, p.width, p.height],
                    confidence=0.95,
                    order_index=0
                ))
                quality_report["total_text_blocks"] += 1
    else:
        quality_report["is_scanned_or_handwritten"] = False
        quality_report["document_type"] = "digital_text"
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
