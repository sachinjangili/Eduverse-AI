import fitz
from app.modules.ingestion.pdf_engine import extract_pdf_document
from app.modules.ingestion.free_ai_nlp import FreeAITools


def test_sql_pdf_skips_cover_and_index_pages():
    doc = fitz.open()
    # Page 1: Cover page
    p1 = doc.new_page()
    p1.insert_text((72, 120), "Complete Notes on SQL\nPrepared by Department of Computer Science")
    # Page 2: Index / Table of Contents
    p2 = doc.new_page()
    p2.insert_text((72, 72), "Table of Contents\n1. Introduction to SQL ........ 3\n2. Relational Joins ........ 4\n3. Indexing ........ 5\n4. ACID Transactions ........ 6")
    # Page 3: Real SQL Content
    p3 = doc.new_page()
    p3.insert_text((72, 72), (
        "Primary Key is a unique identifier that guarantees entity integrity in a relational table.\n"
        "Foreign Key refers to the primary key of another table to enforce referential integrity.\n"
        "INNER JOIN returns only rows that have matching values in both related tables."
    ))
    pdf_bytes = doc.tobytes()
    doc.close()

    ir = extract_pdf_document("test_sql", "Complete_Notes_on_SQL.pdf", pdf_bytes)
    assert ir.total_pages == 3
    assert ir.pages[0].extraction_status == "SKIPPED_NON_CONTENT"
    assert ir.pages[1].extraction_status == "SKIPPED_NON_CONTENT"
    assert ir.pages[2].extraction_status == "SUCCESS"

    # Flashcards should be generated ONLY from Page 3 content
    page_texts = [(p.page_number, "\n".join(b.text for b in p.blocks)) for p in ir.pages]
    terms = FreeAITools.extract_key_terms_tfidf([t for _, t in page_texts if not FreeAITools.is_skippable_page(t)])
    cards = FreeAITools.generate_pdf_flashcards(page_texts, terms, max_cards=4)
    assert len(cards) >= 1
    assert all(c["page"] == "3" for c in cards)

    # Visual selector should pick database visual
    assert FreeAITools.select_visual_concept_image("Complete Notes on SQL") == "/images/concepts/database-visual.jpg"


def test_physics_pdf_equations_and_visual():
    doc = fitz.open()
    p = doc.new_page()
    p.insert_text((72, 72), (
        "Classical Mechanics and Force\n"
        "Newton Second Law states that net force equals mass times acceleration.\n"
        "F = m*a\n"
        "Kinetic Energy is the energy possessed by an object due to its motion."
    ))
    pdf_bytes = doc.tobytes()
    doc.close()

    ir = extract_pdf_document("test_phys", "Physics_Mechanics.pdf", pdf_bytes)
    assert ir.pages[0].extraction_status == "SUCCESS"
    assert len(ir.pages[0].equations) >= 1
    assert FreeAITools.select_visual_concept_image("Physics Mechanics") == "/images/concepts/physics-visual.jpg"


def test_scanned_image_only_pdf_uses_rapidocr():
    # First render a page with text to PNG, then embed ONLY the image in a new PDF (no text layer!)
    tmp = fitz.open()
    tp = tmp.new_page()
    tp.insert_text((72, 100), "Photosynthesis converts light energy into chemical energy in plants.", fontsize=18)
    pix = tp.get_pixmap(dpi=150)
    png_bytes = pix.tobytes("png")
    tmp.close()

    scanned_doc = fitz.open()
    sp = scanned_doc.new_page()
    sp.insert_image(sp.rect, stream=png_bytes)
    scanned_bytes = scanned_doc.tobytes()
    scanned_doc.close()

    ir = extract_pdf_document("test_scan", "Biology_Scanned.pdf", scanned_bytes)
    ocr_blocks = [b for b in ir.pages[0].blocks if b.block_type == "ocr_text"]
    assert len(ocr_blocks) >= 1
    assert "photosynthesis" in ocr_blocks[0].text.lower() or "energy" in ocr_blocks[0].text.lower()


def test_pure_text_history_pdf_ignores_images_and_generates_quiz():
    doc = fitz.open()
    p = doc.new_page()
    p.insert_text((72, 72), (
        "The Industrial Revolution was a major turning point in human history.\n"
        "Steam Engine refers to a heat engine that performs mechanical work using steam as its working fluid.\n"
        "Textile Manufacturing shifted from hand production methods to mechanized factories during the eighteenth century."
    ))
    pdf_bytes = doc.tobytes()
    doc.close()

    ir = extract_pdf_document("test_hist", "Industrial_Revolution_History.pdf", pdf_bytes)
    assert ir.pages[0].extraction_status == "SUCCESS"
    # Pure history essay should NOT force an unnecessary image in Virtual Classroom
    assert FreeAITools.select_visual_concept_image("Industrial Revolution History") is None

    # Grounded NLP quiz generation should create real history questions
    page_texts = [(1, "\n".join(b.text for b in ir.pages[0].blocks))]
    terms = FreeAITools.extract_key_terms_tfidf([page_texts[0][1]])
    qs = FreeAITools.generate_grounded_questions_nlp(page_texts, terms, target_count=3)
    assert len(qs) >= 1
    assert any("Steam Engine" in q["prompt"] or "Industrial Revolution" in q["prompt"] or "Textile" in q["prompt"] for q in qs)


def test_dbms_interview_qa_pdf_extraction_and_quiz():
    doc = fitz.open()
    p1 = doc.new_page()
    p1.insert_text((72, 100), "DBMS Interview Questions and Answers\nComplete Notes")
    p2 = doc.new_page()
    p2.insert_text((72, 72), (
        "Q1. What is a Primary Key in DBMS?\n"
        "Ans: A Primary Key uniquely identifies every row in a table and cannot contain NULL values.\n"
        "Q2. What is Normalization?\n"
        "Ans: Normalization organizes tables to reduce data redundancy and improve data integrity.\n"
        "Q3. What is ACID in database transactions?\n"
        "Ans: ACID stands for Atomicity, Consistency, Isolation, and Durability for reliable transactions.\n"
        "Q4. What is a Foreign Key?\n"
        "Ans: A Foreign Key links two tables together by referencing the Primary Key of another table."
    ))
    pdf_bytes = doc.tobytes()
    doc.close()

    ir = extract_pdf_document("test_dbms_qa", "DBMS_Interview_QA.pdf", pdf_bytes)
    assert ir.pages[0].extraction_status == "SKIPPED_NON_CONTENT"
    assert ir.pages[1].extraction_status == "SUCCESS"

    page_texts = [(p.page_number, "\n".join(b.text for b in p.blocks)) for p in ir.pages]
    qa_pairs = FreeAITools.extract_qa_pairs(page_texts)
    assert len(qa_pairs) == 4

    qs = FreeAITools.generate_grounded_questions_nlp(page_texts, ["Primary Key", "Normalization", "ACID"], target_count=4)
    assert len(qs) == 4
    assert any("Primary Key" in q["prompt"] for q in qs)

    cards = FreeAITools.generate_pdf_flashcards(page_texts, ["Primary Key", "Normalization"], max_cards=4)
    assert len(cards) == 4
    assert "Primary Key" in cards[0]["q"]

