# EDUVERSE AI — Implementation Plan & Roadmap

**Architecture:** Modular Monolith (FastAPI + React/Vite/TypeScript + SQLite/PostgreSQL with vector abstraction)  
**Methodology:** Incremental, Test-Driven, Zero-Simulated-Output  

---

## Phase Overview & Dependency Graph

```
Phase 0: Blueprint Analysis & Setup (Current)
    │
    ▼
Phase 1: Architecture & Foundation
    ├── Backend Foundation (FastAPI, DB Engine, Auth, RBAC, Config)
    ├── Frontend Foundation (Vite, React 19 / TS, Tailwind, Layouts)
    └── Integration Verification (Auth handshake, token refresh)
    │
    ▼
Phase 2: Core Document Ingestion & Storage Pipeline
    ├── Private Storage Manager (Local sandboxed & S3-compatible)
    ├── Upload Validation (Magic bytes, MIME, size, quota)
    ├── Background Processing Engine (Thread-safe worker / queue)
    └── Document Library & Job Lifecycle API (Uploaded -> Indexing -> Ready)
    │
    ▼
Phase 3: Multimodal Document Intelligence & Canonical IR
    ├── PDF Engine (PyMuPDF: text blocks, bounding boxes, images)
    ├── PPTX / DOCX / Image Extractor (Shapes, slides, tables)
    ├── Table & Layout Extraction
    └── Canonical Document IR & Quality Report Generation
    │
    ▼
Phase 4: Mathematics & Visual Intelligence Subsystems
    ├── Formula Pipeline (Equation detection, LaTeX normalization, KaTeX)
    ├── SymPy Mathematical Verification Engine
    ├── Visual Interpretation (Diagrams, flowcharts, graphs)
    └── Chart Intelligence (Type classification, axis recovery, bounds)
    │
    ▼
Phase 5: AI Tutor & Multimodal RAG Engine
    ├── Chunking & Hybrid Retrieval Engine (BM25 + Semantic Search)
    ├── Reranking & Provenance Anchoring
    ├── Multi-Depth Explanation Studio (Simple, Deep, Notes, Flashcards)
    └── Source-Grounded Conversational Tutor
    │
    ▼
Phase 6: Assessment & Adaptive Learning Engine (BKT)
    ├── Assessment Generator (MCQ, MSQ, Fill-in, True/False, Numerical)
    ├── Deterministic Answer & Calculation Validator
    ├── Bayesian Knowledge Tracing (BKT) Model
    └── Misconception Engine & Remedial Path Recommendations
    │
    ▼
Phase 7: Virtual Teacher & Video Lesson Pipeline
    ├── Scene Planner & Narration Script Generator (EN, TE, HI)
    ├── Pluggable TTS Provider Adapter
    ├── Subtitle Synchronizer (VTT/SRT)
    └── Video Compositor (FFmpeg + Interactive Slide Player Fallback)
    │
    ▼
Phase 8: Teacher Workspace & Cohort Analytics
    ├── Classroom Management & Student Enrollment
    ├── Assignment Authoring & Distribution
    └── Cohort Mastery Heatmap & Weak-Concept Analytics
    │
    ▼
Phase 9: Comprehensive Integration, Testing & Release Hardening
    ├── End-to-End Golden Journey Verification
    ├── Security & Sandbox Penetration Check
    └── Release Documentation & Operational Manuals
```

---

## Detailed Task Breakdown

### Phase 1: Architecture and Foundation
- **Task 1.1: Backend Structure & Virtual Environment:** Initialize structured package tree under `backend/app/`, configure dependency management, setup environment variables in `.env` and `config.py`.
- **Task 1.2: Database Engine & Relational Schema:** Setup SQLAlchemy with support for SQLite (zero-config local) and PostgreSQL (production). Create tables: `users`, `student_profiles`, `teacher_profiles`, `audit_logs`.
- **Task 1.3: Authentication & Security:** Implement password hashing with bcrypt, JWT token issuing (access + refresh), current user dependency, role-based authorization guard (`student`, `teacher`, `admin`).
- **Task 1.4: Frontend Foundation:** Initialize React 19 + TypeScript + Vite project under `frontend/`. Setup Tailwind CSS, Lucide icons, TanStack Query, React Router, and Axios API client with automatic token refresh.
- **Task 1.5: Auth UI & Verification:** Build Login, Registration, and Academic Onboarding flows. Verify full end-to-end authentication cycle.

### Phase 2: Core Document Ingestion & Storage Pipeline
- **Task 2.1: Storage Abstraction:** Build `StorageProvider` interface with a robust local sandboxed filesystem implementation and S3 adapter.
- **Task 2.2: Upload Security Guard:** Validate file magic bytes (signatures), enforce MIME constraints, check 50MB size limit, prevent directory traversal.
- **Task 2.3: Processing Job Manager:** In-memory / database-backed asynchronous job worker managing states: `UPLOADED` -> `VALIDATING` -> `EXTRACTING` -> `ANALYZING` -> `INDEXING` -> `READY` / `FAILED`.
- **Task 2.4: Document Library UI:** Modern drag-and-drop file upload, live processing status indicators, document list, retry, and deletion actions.

### Phase 3: Multimodal Document Intelligence & Canonical IR
- **Task 3.1: PDF Parser with PyMuPDF:** Extract pages, text spans with font metadata, bounding boxes, vector drawings, and embedded raster images.
- **Task 3.2: Office & Image Parsers:** Support PPTX (slides, shapes, notes), DOCX (paragraphs, headings, tables), and direct image uploads.
- **Task 3.3: Canonical IR Generator:** Transform diverse formats into structured JSON representation holding pages, text blocks, visual assets, equations, tables, and cross-references.
- **Task 3.4: Document Viewer & Quality Report UI:** Interactive viewer displaying rendered pages, selectable text blocks, extracted asset badges, and per-page extraction quality reports.

### Phase 4: Mathematics & Visual Intelligence Subsystems
- **Task 4.1: Mathematical Formula Pipeline:** Detect display and inline math notation. Normalize to clean LaTeX and MathML. Client-side rendering via KaTeX.
- **Task 4.2: SymPy Verification Engine:** Parse expressions into symbolic trees, verify algebraic equivalence, compute limits/derivatives, validate units.
- **Task 4.3: Chart Understanding Module:** Extract chart regions, classify chart type, detect axes, units, legends, and series data.
- **Task 4.4: Visual Learning & Diagram Engine:** Generate structured Mermaid diagrams and interactive charts from extracted content.

### Phase 5: AI Tutor & Multimodal RAG Engine
- **Task 5.1: Content Chunking & Vector Indexing:** Create semantic chunks anchored with `{document_id, page_number, asset_id}`. Implement hybrid search (BM25 + cosine similarity).
- **Task 5.2: Multimodal LLM Adapter:** Modular provider adapter supporting OpenAI, Gemini, Anthropic, or local open-weights LLMs via configurable keys.
- **Task 5.3: Source-Grounded RAG Tutor:** Prompt orchestrator enforcing exact source citations, visual references, and multi-lingual support (English, Telugu, Hindi).
- **Task 5.4: Learning Studio UI:** Tabs for Simple Explanation, Deep Derivation, Revision Notes, Flashcards, and interactive Chat Tutor.

### Phase 6: Assessment & Adaptive Learning Engine (BKT)
- **Task 6.1: Dynamic Assessment Generator:** Generate MCQs, fill-in-the-blanks, true/false, and numerical questions strictly from source documents.
- **Task 6.2: Programmatic Answer Evaluator:** Validate responses, execute numerical tolerance checks, and calculate score.
- **Task 6.3: Bayesian Knowledge Tracing (BKT) Engine:** Implement standard BKT update equations ($P(L_0), P(T), P(G), P(S)$) per concept.
- **Task 6.4: Misconception & Recommendation Engine:** Analyze error patterns and generate targeted remedial paths.
- **Task 6.5: Mastery Dashboard UI:** Concept-level mastery breakdown, radar charts, and remedial action center.

### Phase 7: Virtual Teacher & Video Lesson Pipeline
- **Task 7.1: Scene Planner & Scripting:** Break chapters into scenes with visual plans and natural teacher dialogue in EN/TE/HI.
- **Task 7.2: Narration & TTS Adapter:** Generate audio files via pluggable TTS (Edge-TTS / gTTS / Kokoro / ElevenLabs).
- **Task 7.3: Subtitle Generator:** Synchronize narration with word-level or sentence-level timestamps in VTT/SRT.
- **Task 7.4: Video Compositor & Player:** Render MP4 video via FFmpeg when available; provide interactive slide-and-audio player as primary/fallback UI.

### Phase 8: Teacher Workspace & Cohort Analytics
- **Task 8.1: Classroom Management:** Teacher creation of classrooms, student roster management, course assignments.
- **Task 8.2: Aggregated Analytics:** Cohort-level concept mastery heatmaps, weak-concept clustering, assignment grading overview.

### Phase 9: Integration, Testing & Release Readiness
- **Task 9.1: Automated Backend & Frontend Tests:** Unit tests for BKT, SymPy, parsers, auth, and API routes.
- **Task 9.2: End-to-End Scenario Verification:** Execute complete student learning journey from upload to assessment and remediation.
- **Task 9.3: Documentation & Production Hardening:** Finalize README, Docker setup, and audit checklist.
