import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime,
    ForeignKey, Text, JSON
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def get_utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ==========================================
# 1. Identity, Profiles & Classrooms
# ==========================================

class User(Base):
    __tablename__ = "users"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default="student")  # student, teacher, admin
    full_name = Column(String(255), nullable=False)
    status = Column(String(50), default="active")  # active, suspended, pending
    created_at = Column(DateTime, default=get_utc_now)
    updated_at = Column(DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    # Relationships
    student_profile = relationship("StudentProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    teacher_profile = relationship("TeacherProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="owner", cascade="all, delete-orphan")
    classroom_memberships = relationship("ClassroomMember", back_populates="student", cascade="all, delete-orphan")


class StudentProfile(Base):
    __tablename__ = "student_profiles"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    education_level = Column(String(100), default="Intermediate")  # School, Intermediate, College, Competitive
    grade = Column(String(50), default="11")
    board = Column(String(100), default="State Board")  # CBSE, ICSE, State, etc.
    preferred_language = Column(String(10), default="en")  # en, te, hi
    explanation_language = Column(String(10), default="en")
    narration_language = Column(String(10), default="en")
    subtitle_language = Column(String(10), default="en")
    assessment_language = Column(String(10), default="en")
    learning_goals = Column(Text, nullable=True)
    
    user = relationship("User", back_populates="student_profile")


class TeacherProfile(Base):
    __tablename__ = "teacher_profiles"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    institution_name = Column(String(255), default="Eduverse Academy")
    specialization = Column(String(255), default="Science & Mathematics")
    
    user = relationship("User", back_populates="teacher_profile")


class Classroom(Base):
    __tablename__ = "classrooms"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    teacher_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    subject = Column(String(100), nullable=False)
    invite_code = Column(String(20), unique=True, nullable=False, index=True)
    created_at = Column(DateTime, default=get_utc_now)
    
    members = relationship("ClassroomMember", back_populates="classroom", cascade="all, delete-orphan")


class ClassroomMember(Base):
    __tablename__ = "classroom_members"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    classroom_id = Column(String(36), ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    membership_status = Column(String(50), default="active")
    joined_at = Column(DateTime, default=get_utc_now)
    
    classroom = relationship("Classroom", back_populates="members")
    student = relationship("User", back_populates="classroom_memberships")


# ==========================================
# 2. Documents & Multimodal Ingestion
# ==========================================

class Document(Base):
    __tablename__ = "documents"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    checksum = Column(String(64), nullable=False, index=True)
    storage_key = Column(String(512), nullable=False)
    processing_status = Column(String(50), default="UPLOADED", index=True)
    # Statuses: UPLOADED, VALIDATING, EXTRACTING, ANALYZING, INDEXING, READY, FAILED
    error_message = Column(Text, nullable=True)
    quality_report_json = Column(JSON, default=dict)
    total_pages = Column(Integer, default=0)
    created_at = Column(DateTime, default=get_utc_now)
    updated_at = Column(DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    owner = relationship("User", back_populates="documents")
    pages = relationship("DocumentPage", back_populates="document", cascade="all, delete-orphan")
    chapters = relationship("Chapter", back_populates="document", cascade="all, delete-orphan")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")
    lessons = relationship("Lesson", back_populates="document", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="document", cascade="all, delete-orphan")


class DocumentPage(Base):
    __tablename__ = "document_pages"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_number = Column(Integer, nullable=False)  # 1-indexed
    width = Column(Float, default=595.0)
    height = Column(Float, default=842.0)
    extraction_status = Column(String(50), default="SUCCESS")
    preview_storage_key = Column(String(512), nullable=True)
    
    document = relationship("Document", back_populates="pages")
    blocks = relationship("DocumentBlock", back_populates="page", cascade="all, delete-orphan")
    assets = relationship("DocumentAsset", back_populates="page", cascade="all, delete-orphan")
    equations = relationship("Equation", back_populates="page", cascade="all, delete-orphan")
    charts = relationship("Chart", back_populates="page", cascade="all, delete-orphan")


class DocumentBlock(Base):
    __tablename__ = "document_blocks"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_id = Column(String(36), ForeignKey("document_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    block_type = Column(String(50), default="paragraph")  # heading, paragraph, list, caption, code
    text = Column(Text, nullable=False)
    bbox_json = Column(JSON, default=list)  # [x0, y0, x1, y1]
    confidence = Column(Float, default=1.0)
    order_index = Column(Integer, default=0)
    
    page = relationship("DocumentPage", back_populates="blocks")


class DocumentAsset(Base):
    __tablename__ = "document_assets"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_id = Column(String(36), ForeignKey("document_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    asset_type = Column(String(50), nullable=False)  # figure, chart, diagram, table, screenshot
    storage_key = Column(String(512), nullable=False)
    caption = Column(Text, default="")
    alt_description = Column(Text, default="")
    bbox_json = Column(JSON, default=list)
    confidence = Column(Float, default=1.0)
    metadata_json = Column(JSON, default=dict)
    
    page = relationship("DocumentPage", back_populates="assets")


class Equation(Base):
    __tablename__ = "equations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_id = Column(String(36), ForeignKey("document_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    latex = Column(Text, nullable=False)
    mathml = Column(Text, nullable=True)
    source_crop_key = Column(String(512), nullable=True)
    confidence = Column(Float, default=1.0)
    variables_json = Column(JSON, default=dict)  # {"V": "voltage (volts)", "I": "current (amperes)"}
    assumptions = Column(Text, nullable=True)
    worked_example_json = Column(JSON, default=dict)
    verification_status = Column(String(50), default="VERIFIED")  # VERIFIED, UNCERTAIN, FAILED
    bbox_json = Column(JSON, default=list)
    
    page = relationship("DocumentPage", back_populates="equations")


class Chart(Base):
    __tablename__ = "charts"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_id = Column(String(36), ForeignKey("document_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    chart_type = Column(String(50), default="bar")  # bar, line, scatter, pie, histogram
    title = Column(String(255), default="")
    axes_json = Column(JSON, default=dict)  # {"x": {"label": "Time", "unit": "s"}, "y": {"label": "Velocity", "unit": "m/s"}}
    series_json = Column(JSON, default=list)  # [{"name": "Series 1", "data": [[1, 2], [2, 4]]}]
    values_recovered = Column(Boolean, default=False)
    confidence = Column(Float, default=1.0)
    source_crop_key = Column(String(512), nullable=True)
    
    page = relationship("DocumentPage", back_populates="charts")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    page_number = Column(Integer, nullable=False)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)
    
    document = relationship("Document", back_populates="chunks")


# ==========================================
# 3. Curriculum, Chapters & Concepts
# ==========================================

class Chapter(Base):
    __tablename__ = "chapters"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    order_index = Column(Integer, default=0)
    start_page = Column(Integer, default=1)
    end_page = Column(Integer, default=1)
    
    document = relationship("Document", back_populates="chapters")
    concepts = relationship("Concept", back_populates="chapter", cascade="all, delete-orphan")


class Concept(Base):
    __tablename__ = "concepts"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    chapter_id = Column(String(36), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, default="")
    difficulty = Column(String(50), default="medium")  # easy, medium, hard
    
    chapter = relationship("Chapter", back_populates="concepts")
    mastery_records = relationship("StudentConceptMastery", back_populates="concept", cascade="all, delete-orphan")


class ConceptRelation(Base):
    __tablename__ = "concept_relations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    source_concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="CASCADE"), nullable=False, index=True)
    target_concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="CASCADE"), nullable=False, index=True)
    relation_type = Column(String(50), default="prerequisite")  # prerequisite, relates_to, builds_on


# ==========================================
# 4. Lessons, Learning Studio & Video
# ==========================================

class Lesson(Base):
    __tablename__ = "lessons"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), default="Personalized Lesson")
    language = Column(String(10), default="en")
    level = Column(String(50), default="Intermediate")
    status = Column(String(50), default="READY")
    created_at = Column(DateTime, default=get_utc_now)
    
    document = relationship("Document", back_populates="lessons")
    scenes = relationship("LessonScene", back_populates="lesson", cascade="all, delete-orphan")
    explanations = relationship("Explanation", back_populates="lesson", cascade="all, delete-orphan")
    video_jobs = relationship("VideoJob", back_populates="lesson", cascade="all, delete-orphan")


class LessonScene(Base):
    __tablename__ = "lesson_scenes"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    lesson_id = Column(String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True)
    scene_index = Column(Integer, default=0)
    title = Column(String(255), default="Scene Title")
    script = Column(Text, nullable=False)
    visual_plan_json = Column(JSON, default=dict)
    duration_seconds = Column(Float, default=15.0)
    audio_storage_key = Column(String(512), nullable=True)
    
    lesson = relationship("Lesson", back_populates="scenes")


class Explanation(Base):
    __tablename__ = "explanations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    lesson_id = Column(String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True)
    concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="SET NULL"), nullable=True, index=True)
    mode = Column(String(50), default="detailed")  # simple, detailed, notes, flashcard
    title = Column(String(255), default="")
    content = Column(Text, nullable=False)
    source_refs_json = Column(JSON, default=list)  # [{"page": 3, "asset_id": "..."}]
    language = Column(String(10), default="en")
    
    lesson = relationship("Lesson", back_populates="explanations")


class VideoJob(Base):
    __tablename__ = "video_jobs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    lesson_id = Column(String(36), ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(50), default="ffmpeg_slides")
    status = Column(String(50), default="QUEUED")  # QUEUED, PROCESSING, COMPLETED, FAILED
    progress = Column(Integer, default=0)
    video_storage_key = Column(String(512), nullable=True)
    subtitle_storage_key = Column(String(512), nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=get_utc_now)
    
    lesson = relationship("Lesson", back_populates="video_jobs")


# ==========================================
# 5. Assessments & Adaptive Intelligence (BKT)
# ==========================================

class Quiz(Base):
    __tablename__ = "quizzes"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    lesson_id = Column(String(36), ForeignKey("lessons.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    difficulty = Column(String(50), default="medium")  # easy, medium, hard
    time_limit_minutes = Column(Integer, default=15)
    created_at = Column(DateTime, default=get_utc_now)
    
    document = relationship("Document", back_populates="quizzes")
    questions = relationship("Question", back_populates="quiz", cascade="all, delete-orphan")
    attempts = relationship("QuizAttempt", back_populates="quiz", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    quiz_id = Column(String(36), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False, index=True)
    concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="SET NULL"), nullable=True, index=True)
    question_type = Column(String(50), default="mcq")  # mcq, fill_blank, true_false, numerical, short_answer
    prompt = Column(Text, nullable=False)
    options_json = Column(JSON, default=list)  # ["Option A", "Option B", ...]
    answer_key = Column(Text, nullable=False)  # "Option A" or numerical value
    explanation = Column(Text, default="")
    tolerance = Column(Float, default=0.01)  # For numerical verification
    source_page = Column(Integer, default=1)
    
    quiz = relationship("Quiz", back_populates="questions")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    quiz_id = Column(String(36), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    score = Column(Float, default=0.0)
    max_score = Column(Float, default=0.0)
    percentage = Column(Float, default=0.0)
    started_at = Column(DateTime, default=get_utc_now)
    submitted_at = Column(DateTime, nullable=True)
    feedback_json = Column(JSON, default=dict)
    
    quiz = relationship("Quiz", back_populates="attempts")
    responses = relationship("StudentResponse", back_populates="attempt", cascade="all, delete-orphan")


class StudentResponse(Base):
    __tablename__ = "student_responses"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    attempt_id = Column(String(36), ForeignKey("quiz_attempts.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(String(36), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="SET NULL"), nullable=True)
    student_answer = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=False)
    score_awarded = Column(Float, default=0.0)
    feedback = Column(Text, default="")
    
    attempt = relationship("QuizAttempt", back_populates="responses")


class StudentConceptMastery(Base):
    __tablename__ = "student_concept_mastery"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="CASCADE"), nullable=False, index=True)
    mastery_probability = Column(Float, default=0.10)  # BKT P(L_t)
    attempts_count = Column(Integer, default=0)
    correct_count = Column(Integer, default=0)
    updated_at = Column(DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    concept = relationship("Concept", back_populates="mastery_records")


class Recommendation(Base):
    __tablename__ = "recommendations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    concept_id = Column(String(36), ForeignKey("concepts.id", ondelete="CASCADE"), nullable=False)
    action_type = Column(String(50), default="revise")  # revise, practice, prerequisite
    title = Column(String(255), nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(String(50), default="pending")  # pending, completed, dismissed
    created_at = Column(DateTime, default=get_utc_now)


# ==========================================
# 6. Conversational RAG & Audit
# ==========================================

class Conversation(Base):
    __tablename__ = "conversations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    language = Column(String(10), default="en")
    created_at = Column(DateTime, default=get_utc_now)
    
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = "messages"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    conversation_id = Column(String(36), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user, assistant, system
    content = Column(Text, nullable=False)
    source_refs_json = Column(JSON, default=list)
    created_at = Column(DateTime, default=get_utc_now)
    
    conversation = relationship("Conversation", back_populates="messages")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    actor_id = Column(String(36), nullable=True, index=True)
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String(36), nullable=True)
    details_json = Column(JSON, default=dict)
    timestamp = Column(DateTime, default=get_utc_now)
