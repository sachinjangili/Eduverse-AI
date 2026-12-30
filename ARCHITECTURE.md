# EDUVERSE AI — System Architecture & Design Specification

> This original design describes the target architecture. The implemented default tutor uses BM25 lexical retrieval, source excerpts and a conservative lexical-support check; dense embedding retrieval and distributed deployment are not verified. See [local verification](docs/DEMO.md).

---

## 1. High-Level Architecture Overview

EDUVERSE AI is architected as a **modular monolith** with clean boundary separation between domain services. This avoids the latency, configuration overhead, and operational fragility of premature microservices while maintaining high cohesion and loose coupling.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        React 19 + TypeScript SPA                       │
│  (Tailwind CSS, Lucide Icons, KaTeX Math Rendering, TanStack Query)   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS / REST / SSE
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         FastAPI Application Core                       │
│                                                                        │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────┐  │
│  │   Auth & Permissions  │  │  Document Ingestion   │  │  Storage   │  │
│  │    (JWT + RBAC)       │  │ (Validation + Queue)  │  │ (Sandboxed)│  │
│  └───────────────────────┘  └───────────────────────┘  └────────────┘  │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────┐  │
│  │ Multimodal Parsers    │  │ Mathematical Engine   │  │ Visual Eng │  │
│  │ (PDF/PPTX/DOCX/Images)│  │  (LaTeX + SymPy)      │  │ (Charts/Dia│  │
│  └───────────────────────┘  └───────────────────────┘  └────────────┘  │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────┐  │
│  │  Multimodal RAG Tutor │  │ Assessment & BKT      │  │ Virtual    │  │
│  │ (Hybrid BM25 + Dense) │  │ (Mastery & Remediat.) │  │ Teacher    │  │
│  └───────────────────────┘  └───────────────────────┘  └────────────┘  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
               ┌────────────────────┴────────────────────┐
               ▼                                         ▼
┌───────────────────────────────┐         ┌──────────────────────────────┐
│      Relational Database      │         │   Object Storage (Private)   │
│  PostgreSQL (pgvector enabled)│         │   Local Sandboxed Directory  │
│    or SQLite + Vector index   │         │    / S3-Compatible Storage   │
└───────────────────────────────┘         └──────────────────────────────┘
```

---

## 2. Key Subsystem Design

### 2.1 Multimodal Ingestion & Canonical Document IR
Files are processed through a sequential, non-destructive pipeline:
1. **Quarantine & Validation:** Calculate SHA-256 checksum; verify magic bytes using `python-magic` / pure byte signatures; enforce maximum size (50MB).
2. **Page-by-Page Extraction:**
   - PDF: PyMuPDF (`fitz`) extracts raw text spans, font metrics, vector graphics, and renders 150 DPI page previews.
   - Images: Extracted raster assets are stored with unique hashes and page bounding boxes.
   - Office Documents: `python-docx` and `python-pptx` parse hierarchical nodes and extract embedded media.
3. **Canonical Document Representation:**
   All formats serialize into a uniform schema (`CanonicalDocument`) with sections, pages, text blocks, equations, figures, charts, and tables.

### 2.2 Mathematical & Scientific Formula Intelligence
- **Equation Detection:** Heuristic and regex-based scanning for inline math (`$...$`) and block math (`$$...$$`), combined with OCR bounding box analysis.
- **LaTeX Normalization:** Sanitizes LaTeX expressions into standard syntax suitable for KaTeX browser rendering.
- **Symbolic Computation Engine:** SymPy parser verifies mathematical assertions:
  - Identity verification: `simplify(expr1 - expr2) == 0`.
  - Step-by-step calculus: `diff()`, `integrate()`.
  - Domain restrictions: detecting divide-by-zero or complex roots where real numbers are expected.

### 2.3 Multimodal RAG & Grounded AI Tutor
- **Chunking Strategy:** Content is chunked preserving document structure, keeping equations and figure captions attached to surrounding explanatory paragraphs.
- **Hybrid Retrieval:**
  - Lexical Search: BM25 score ranking based on query tokens.
  - Dense Semantic Search: Vector similarity (cosine) over text and caption embeddings.
  - Score Fusion: Reciprocal Rank Fusion (RRF) combines scores.
- **Strict Grounding:** The prompt template injects context with explicit `[Page X, Section Y]` citations. The model is constrained to say *"The uploaded document does not provide information to answer this question"* if evidence is absent.

### 2.4 Adaptive Learning Engine (Bayesian Knowledge Tracing)
- **Concept Hierarchy:** Documents are automatically parsed into chapters and fine-grained concepts.
- **State Update:**
  Each student response triggers an update of the latent mastery probability $P(L_t)$:
  - Correct answer boosts mastery based on slip parameter $P(S)$ and guess parameter $P(G)$.
  - Incorrect answer reduces mastery and logs potential misconception flags.
  - Learning transition $P(T)$ accounts for knowledge acquisition during study.
- **Remediation Graph:** When concept mastery drops below 0.60, the system traces prerequisite edges in the concept graph to recommend foundational review before re-testing.

### 2.5 Virtual Teacher Pipeline
- **Scene-Based Architecture:** Lessons are structured into modular scenes (Intro, Concept, Diagram Focus, Worked Example, Review).
- **Audio & Subtitle Generation:** Text-to-speech adapter synthesizes audio per scene. Word/sentence timestamps generate standard `.vtt` subtitles.
- **Dual Presentation Mode:**
  - Mode A (High Capability): FFmpeg composes slides, audio, and subtitles into an MP4 video.
  - Mode B (Zero Dependency Fallback): An interactive React player streams audio synchronized with dynamic SVG/slide graphics and interactive captions.

---

## 3. Database Schema Design (Entity Relationship)

```
users (id, email, password_hash, role, status, created_at)
  │1
  ├─── student_profiles (user_id, education_level, grade, board, lang_prefs)
  ├─── teacher_profiles (user_id, institution_id, specialization)
  ├─── documents (id, owner_id, filename, mime_type, checksum, storage_key, status)
  │      │1
  │      ├─── document_pages (id, document_id, page_number, width, height, extraction_status)
  │      │      │1
  │      │      ├─── document_blocks (id, page_id, block_type, text, bbox, confidence)
  │      │      ├─── document_assets (id, page_id, asset_type, storage_key, caption)
  │      │      ├─── equations (id, page_id, latex, mathml, source_crop_key, confidence)
  │      │      └─── charts (id, page_id, chart_type, title, axes_json, series_json)
  │      │
  │      ├─── chapters (id, document_id, title, order_index)
  │      │      │1
  │      │      └─── concepts (id, chapter_id, name, description, difficulty)
  │      │             │1
  │      │             ├─── concept_relations (source_id, target_id, relation_type)
  │      │             └─── student_concept_mastery (student_id, concept_id, mastery_prob)
  │      │
  │      ├─── lessons (id, document_id, student_id, language, level, status)
  │      │      │1
  │      │      ├─── lesson_scenes (id, lesson_id, scene_index, script, visual_plan)
  │      │      └─── video_jobs (id, lesson_id, provider, status, progress)
  │      │
  │      └─── quizzes (id, document_id, title, difficulty)
  │             │1
  │             ├─── questions (id, quiz_id, concept_id, type, prompt, answer_key)
  │             └─── quiz_attempts (id, quiz_id, student_id, score, started_at)
  │                    │1
  │                    └─── student_responses (attempt_id, question_id, response, is_correct)
  │
  └─── audit_logs (id, actor_id, action, resource_type, resource_id, timestamp)
```

---

## 4. API Design Standards

- **Base URL:** `/api/v1`
- **Envelope Format:** Standardized JSON responses:
  ```json
  {
    "success": true,
    "data": { ... },
    "error": null,
    "meta": { "timestamp": "...", "version": "1.0.0" }
  }
  ```
- **Error Responses:** RFC 7807 compliant problem details with exact error codes, user-friendly messages, and field-level validation errors.
- **Authentication:** Bearer tokens via HTTP Authorization header; refresh tokens via HTTP-only secure cookies or dedicated token endpoint.
