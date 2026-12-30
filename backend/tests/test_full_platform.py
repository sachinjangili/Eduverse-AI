import io
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
import pymupdf

from app.core.database import Base, get_db
from app.main import app
from app.modules.formula_intelligence.engine import analyze_equation, verify_symbolic_expression
from app.modules.learning_intelligence.bkt import bkt_engine
from app.modules.documents.processor import process_document_job
from app.database.models import Document, Chapter, Concept, Equation, StudentConceptMastery

TEST_SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
test_engine = create_engine(
    TEST_SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_test_db(monkeypatch):
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    # Monkeypatch processor's SessionLocal to use test DB
    import app.modules.documents.processor as proc
    monkeypatch.setattr(proc, "SessionLocal", TestingSessionLocal)
    yield
    Base.metadata.drop_all(bind=test_engine)
    app.dependency_overrides.clear()


@pytest.fixture
def client():
    return TestClient(app)


def create_sample_pdf_bytes() -> bytes:
    """Creates a real in-memory PDF with text, headings, and formulas."""
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    
    # Add Chapter heading
    page.insert_text((50, 70), "Chapter 1: Newton's Laws and Motion", fontsize=18)
    
    # Add paragraph text
    page.insert_text(
        (50, 110),
        "In classical mechanics, Newton's second law is a foundational physical principle.",
        fontsize=11
    )
    page.insert_text(
        (50, 130),
        "The acceleration of an object is directly proportional to the net force applied.",
        fontsize=11
    )
    
    # Add formula
    page.insert_text((50, 170), "F = m * a", fontsize=14)
    
    # Add secondary concept
    page.insert_text((50, 210), "Section 2: Electrical Conduction", fontsize=16)
    page.insert_text((50, 240), "Ohm's law governs resistance in circuits where V = I * R.", fontsize=11)
    
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_bkt_engine_updates():
    """Verifies that Bayesian Knowledge Tracing correctly scales mastery upon observations."""
    p0 = 0.10
    
    # Correct answer should increase mastery
    p1 = bkt_engine.update_mastery(p0, is_correct=True)
    assert p1 > p0
    assert p1 > 0.25
    
    # Second correct answer should increase mastery further
    p2 = bkt_engine.update_mastery(p1, is_correct=True)
    assert p2 > p1
    
    # Incorrect answer should decrease mastery
    p3 = bkt_engine.update_mastery(p2, is_correct=False)
    assert p3 < p2


def test_sympy_formula_verification():
    """Verifies formula normalization and SymPy symbolic checking."""
    # Newton's Second Law
    eq_meta = analyze_equation("F = m * a")
    assert eq_meta["verification_status"] == "VERIFIED"
    assert "F" in eq_meta["variables"]
    assert "Newtons" in eq_meta["variables"]["F"]
    assert eq_meta["worked_example"]["answer"] is not None

    # SymPy symbolic equivalence
    sym_res = verify_symbolic_expression("x^2 + 2*x + 1 = (x + 1)^2")
    assert sym_res["is_valid"] is True
    assert sym_res["is_identity"] is True


def test_end_to_end_student_and_teacher_journey(client):
    """
    Tests complete integrated journey:
    1. Register student & teacher
    2. Upload PDF
    3. Trigger document ingestion job
    4. Verify structure: pages, blocks, equations
    5. Ask grounded AI tutor
    6. Generate lesson with multi-depth studio
    7. Generate quiz & submit answers
    8. Verify BKT mastery updates & recommendations
    9. Teacher creates classroom, student joins, verifies analytics
    """
    # 1. Register Student
    student_res = client.post("/api/v1/auth/register", json={
        "email": "learner@eduverse.ai",
        "password": "Password123!",
        "full_name": "Ravi Learner",
        "role": "student",
        "education_level": "Intermediate",
        "grade": "11",
        "preferred_language": "en"
    })
    assert student_res.status_code == 201
    student_token = student_res.json()["access_token"]
    st_headers = {"Authorization": f"Bearer {student_token}"}

    # 2. Upload PDF
    pdf_bytes = create_sample_pdf_bytes()
    upload_res = client.post(
        "/api/v1/documents/upload",
        files={"file": ("physics_notes.pdf", pdf_bytes, "application/pdf")},
        headers=st_headers
    )
    assert upload_res.status_code == 202
    doc_id = upload_res.json()["id"]

    # 3. Synchronously run ingestion processor for testing
    process_document_job(doc_id)

    # 4. Verify Document Status & Structure
    doc_status = client.get(f"/api/v1/documents/{doc_id}", headers=st_headers)
    assert doc_status.status_code == 200
    assert doc_status.json()["processing_status"] == "READY"
    assert doc_status.json()["total_pages"] == 1

    struct_res = client.get(f"/api/v1/documents/{doc_id}/structure", headers=st_headers)
    assert struct_res.status_code == 200
    struct_json = struct_res.json()
    assert len(struct_json["pages"]) == 1
    assert len(struct_json["chapters"]) >= 1
    
    # Verify extracted equations
    equations = struct_json["pages"][0]["equations"]
    assert len(equations) >= 1
    assert any("F" in eq["latex"] or "m" in eq["latex"] for eq in equations)

    # 5. Ask Grounded AI Tutor
    tutor_res = client.post("/api/v1/tutor/ask", json={
        "document_id": doc_id,
        "question": "What is Newton's second law and what are its SI units?",
        "language": "en"
    }, headers=st_headers)
    assert tutor_res.status_code == 200
    tutor_json = tutor_res.json()
    assert "Newton" in tutor_json["answer"] or "force" in tutor_json["answer"].lower()
    assert len(tutor_json["citations"]) >= 1
    assert tutor_json["citations"][0]["page_number"] == 1

    # 6. Generate Lesson & Learning Studio
    lesson_res = client.post("/api/v1/lessons", json={
        "document_id": doc_id,
        "language": "en",
        "level": "Intermediate"
    }, headers=st_headers)
    assert lesson_res.status_code == 201
    lesson_json = lesson_res.json()
    assert len(lesson_json["scenes"]) >= 3
    assert len(lesson_json["explanations"]) == 4  # simple, detailed, notes, flashcard

    # 7. Generate Assessment & Submit
    quiz_res = client.post("/api/v1/quizzes", json={
        "document_id": doc_id,
        "question_count": 3,
        "difficulty": "medium",
        "include_numerical": True
    }, headers=st_headers)
    assert quiz_res.status_code == 201
    quiz_json = quiz_res.json()
    assert len(quiz_json["questions"]) >= 2
    
    # Submit quiz answers
    answers = []
    for q in quiz_json["questions"]:
        # Choose the first option
        answers.append({
            "question_id": q["id"],
            "answer": q["options"][0] if q["options"] else "True"
        })
        
    submit_res = client.post(f"/api/v1/quizzes/{quiz_json['id']}/attempts", json={
        "answers": answers
    }, headers=st_headers)
    assert submit_res.status_code == 200
    submit_json = submit_res.json()
    assert "score" in submit_json
    assert "percentage" in submit_json
    assert len(submit_json["results"]) == len(answers)

    # 8. Verify BKT Mastery Overview
    mastery_res = client.get("/api/v1/learning/mastery", headers=st_headers)
    assert mastery_res.status_code == 200
    mastery_json = mastery_res.json()
    assert "overall_mastery" in mastery_json

    # 9. Teacher Experience
    # Register teacher
    teacher_res = client.post("/api/v1/auth/register", json={
        "email": "prof.sharma@eduverse.ai",
        "password": "Password123!",
        "full_name": "Prof. Sharma",
        "role": "teacher"
    })
    assert teacher_res.status_code == 201
    teacher_token = teacher_res.json()["access_token"]
    tch_headers = {"Authorization": f"Bearer {teacher_token}"}

    # Create classroom
    class_res = client.post("/api/v1/classrooms", json={
        "name": "Physics 101 - Mechanics",
        "subject": "Physics"
    }, headers=tch_headers)
    assert class_res.status_code == 201
    class_data = class_res.json()
    invite_code = class_data["invite_code"]

    # Student joins classroom
    join_res = client.post(f"/api/v1/classrooms/join/{invite_code}", headers=st_headers)
    assert join_res.status_code == 200

    # Teacher inspects analytics
    analytics_res = client.get(f"/api/v1/classrooms/{class_data['id']}/analytics", headers=tch_headers)
    assert analytics_res.status_code == 200
    analytics_json = analytics_res.json()
    assert analytics_json["total_students"] == 1


def test_upload_size_limit_validation():
    """Verifies that the increased file size limit (250MB) allows large documents but rejects oversized ones."""
    from app.modules.documents.validator import validate_file_content
    from fastapi import HTTPException
    
    class MockBytes(bytes):
        def __new__(cls, size: int, header: bytes = b"%PDF-"):
            return super().__new__(cls, header)
        def __init__(self, size: int, header: bytes = b"%PDF-"):
            self._size = size
            self._header = header
        def __len__(self):
            return self._size
        def startswith(self, prefix, *args):
            return self._header.startswith(prefix)

    # 1. 60MB file (exceeds old 50MB limit) is now accepted under 250MB limit
    medium_large_pdf = MockBytes(60 * 1024 * 1024, b"%PDF-1.4")
    ext, mime = validate_file_content(medium_large_pdf, "calculus_textbook.pdf")
    assert ext == "pdf"
    assert mime == "application/pdf"

    # 2. 251MB file exceeds the 250MB limit and is rejected with HTTP 413
    oversized_pdf = MockBytes(251 * 1024 * 1024, b"%PDF-1.4")
    with pytest.raises(HTTPException) as exc_info:
        validate_file_content(oversized_pdf, "oversized_archive.pdf")
    assert exc_info.value.status_code == 413
    assert "250MB" in exc_info.value.detail


def test_scanned_visual_pdf_ingestion_and_preview(client):
    """
    Verifies that image-only, scanned, or handwritten PDFs (with 0 native text blocks)
    are successfully ingested: high-res previews rendered, chapters synthesized,
    chunks created for RAG retrieval, and preview_storage_key returned in API.
    """
    # 1. Register student
    reg = client.post("/api/v1/auth/register", json={
        "email": "visualstudent@eduverse.ai",
        "full_name": "Visual Learner",
        "password": "Password123!",
        "role": "student"
    })
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create in-memory blank/image-only PDF (no digital text blocks)
    doc = pymupdf.open()
    # Create 3 pages with drawings/shapes, no text
    for i in range(3):
        p = doc.new_page(width=595, height=842)
        # Draw a rectangle to simulate handwritten diagram
        p.draw_rect(pymupdf.Rect(50, 50, 200, 200), color=(0, 0, 1), fill=(0.9, 0.9, 1))
    scanned_pdf_bytes = doc.tobytes()
    doc.close()

    # 3. Upload document
    upload_res = client.post(
        "/api/v1/documents/upload",
        files={"file": ("SQL Handwritten Notes.pdf", io.BytesIO(scanned_pdf_bytes), "application/pdf")},
        headers=headers
    )
    assert upload_res.status_code == 202
    doc_id = upload_res.json()["id"]

    # 4. Trigger processing job
    process_document_job(doc_id)

    # 5. Inspect structure API response
    struct_res = client.get(f"/api/v1/documents/{doc_id}/structure", headers=headers)
    assert struct_res.status_code == 200
    struct_json = struct_res.json()

    assert struct_json["total_pages"] == 3
    assert len(struct_json["pages"]) == 3
    # Check that preview_storage_key is present on pages
    for page in struct_json["pages"]:
        assert page["preview_storage_key"] is not None
        assert "previews/" in page["preview_storage_key"]
        # Check that page has at least one descriptive block
        assert len(page["blocks"]) >= 1

    # Check that chapters and concepts were synthesized
    assert len(struct_json["chapters"]) >= 1
    for ch in struct_json["chapters"]:
        assert len(ch["concepts"]) >= 1

    # Check quality report
    q_report = struct_json["quality_report"]
    assert q_report.get("is_scanned_or_handwritten") is True
    assert q_report.get("document_type") == "scanned_handwritten_visual"

    # 6. A blank drawing has visual previews but no source text to support a SQL explanation.
    tutor_res = client.post("/api/v1/tutor/ask", json={
        "document_id": doc_id,
        "question": "Explain INNER JOIN vs LEFT JOIN in SQL with syntax and examples",
        "language": "en"
    }, headers=headers)
    assert tutor_res.status_code == 200
    tutor_json = tutor_res.json()
    assert "does not contain sufficient evidence" in tutor_json["answer"]
    assert tutor_json["citations"] == []
    assert tutor_json["confidence"] == 0.0
    assert tutor_json["video_scenes"] == []




def test_synthetic_grounding_scorecard_and_duplicate_upload(client, monkeypatch):
    from scripts.evaluate_tutor import QUESTIONS, score_response, synthetic_pdf
    from app.modules.tutor import engine

    # Exercise the deterministic local tutor; tests never use a paid LLM.
    monkeypatch.setattr(engine, "_call_external_llm", lambda *args, **kwargs: None)
    reg = client.post("/api/v1/auth/register", json={
        "email": "grounding-test@example.com",
        "password": "TestOnly123!",
        "full_name": "Synthetic Learner",
        "role": "student",
    })
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    data = synthetic_pdf()
    def upload():
        return client.post("/api/v1/documents/upload",
                           files={"file": ("synthetic_handout.pdf", data, "application/pdf")},
                           headers=headers)

    uploaded = upload()
    assert uploaded.status_code == 202
    doc_id = uploaded.json()["id"]
    process_document_job(doc_id)
    document = client.get(f"/api/v1/documents/{doc_id}", headers=headers)
    assert document.json()["processing_status"] == "READY"
    assert document.json()["total_pages"] == 2

    duplicate = upload()
    assert duplicate.status_code == 202
    assert duplicate.json()["id"] == doc_id
    assert len(client.get("/api/v1/documents", headers=headers).json()) == 1

    for case in QUESTIONS:
        res = client.post("/api/v1/tutor/ask", json={
            "document_id": doc_id,
            "question": case["question"],
            "language": "en",
        }, headers=headers)
        assert res.status_code == 200
        payload = res.json()
        result = score_response(case, payload)
        assert result["pass_indicator"], result
        if case["page"] is None:
            assert payload["citations"] == []
            assert payload["video_scenes"] == []
            assert payload["confidence"] == 0.0
        else:
            citations = [c["page_number"] for c in payload["citations"] if c["asset_type"] == "text"]
            assert citations == [case["page"]]
            assert "Supplemental study explanation" in payload["answer"]
            assert len(payload["video_scenes"]) == 4

    second_user = client.post("/api/v1/auth/register", json={
        "email": "another-grounding-test@example.com",
        "password": "TestOnly123!",
        "full_name": "Another Learner",
        "role": "student",
    })
    other_headers = {"Authorization": f"Bearer {second_user.json()['access_token']}"}
    denied = client.post("/api/v1/tutor/ask", json={
        "document_id": doc_id,
        "question": "What is a primary key?",
        "language": "en",
    }, headers=other_headers)
    assert denied.status_code == 404
    structure = client.get(f"/api/v1/documents/{doc_id}/structure", headers=headers).json()
    key = structure["pages"][0]["preview_storage_key"]
    url = f"/api/v1/documents/{doc_id}/rendered-image"
    image = client.get(url, params={"key": key}, headers=headers)
    assert image.status_code == 200
    assert image.headers["content-type"].startswith("image/")
    assert image.headers["cache-control"] == "private, no-store"
    assert client.get(url, params={"key": key}).status_code in (401, 403)
    assert client.get(url, params={"key": key}, headers=other_headers).status_code == 404
    assert client.get(url, params={"key": "previews/../documents/secret.pdf"}, headers=headers).status_code == 404
    assert client.get("/storage/" + key).status_code == 404
