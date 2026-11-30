import fitz
import pytest
from app.modules.ingestion.pdf_engine import extract_pdf_document
from app.modules.ingestion.vision_ai_adapter import VisionAIAdapter


def create_sample_pdf_with_table() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    # Insert heading
    page.insert_text((50, 50), "Chapter 1: Kinematics and Motion Analysis\n")
    # Insert paragraph
    page.insert_text((50, 75), "In classical mechanics, position, velocity, and acceleration are related:\n")
    # Insert formula
    page.insert_text((50, 95), "v = u + a*t\n")
    
    # Draw a table with borders and cell text
    # Draw outer box
    page.draw_rect(fitz.Rect(50, 120, 450, 200), color=(0, 0, 0), width=1)
    # Draw horizontal divider
    page.draw_line(fitz.Point(50, 150), fitz.Point(450, 150), color=(0, 0, 0), width=1)
    # Draw vertical divider
    page.draw_line(fitz.Point(200, 120), fitz.Point(200, 200), color=(0, 0, 0), width=1)
    page.draw_line(fitz.Point(320, 120), fitz.Point(320, 200), color=(0, 0, 0), width=1)
    
    # Insert cell texts
    page.insert_text((60, 140), "Variable")
    page.insert_text((210, 140), "SI Unit")
    page.insert_text((330, 140), "Dimension")

    page.insert_text((60, 180), "Velocity (v)")
    page.insert_text((210, 180), "m/s")
    page.insert_text((330, 180), "L T^-1")

    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_advanced_pdf_table_and_equation_extraction():
    pdf_bytes = create_sample_pdf_with_table()
    doc_ir = extract_pdf_document("test_doc_123", "kinematics_test.pdf", pdf_bytes)

    assert doc_ir.total_pages == 1
    assert len(doc_ir.pages) == 1
    page = doc_ir.pages[0]

    # Check equations
    assert len(page.equations) >= 1
    assert any("v" in eq.latex for eq in page.equations)

    # Check tables
    assert len(page.tables) >= 1
    tbl = page.tables[0]
    assert tbl.col_count >= 2
    assert len(tbl.headers) >= 2
    assert "Variable" in " ".join(tbl.headers) or "Variable" in tbl.markdown

    # Check table asset in page.assets
    table_assets = [a for a in page.assets if a.asset_type == "table"]
    assert len(table_assets) >= 1
    assert "headers" in table_assets[0].metadata
    assert "markdown" in table_assets[0].metadata


def test_vision_ai_adapter_local_analysis():
    # Test local vision heuristic on a blank/dummy image
    doc = fitz.open()
    p = doc.new_page()
    p.insert_text((50, 50), "Visual Test Note")
    pix = p.get_pixmap()
    img_bytes = pix.tobytes("png")
    doc.close()

    result = VisionAIAdapter.analyze_page_image(img_bytes, page_number=1)
    assert "provider" in result
    assert "visual_type" in result
    assert "confidence" in result
    assert result["confidence"] > 0.5
