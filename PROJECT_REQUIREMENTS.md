# EDUVERSE AI — Comprehensive Project Requirements Specification

**Version:** 1.0.0  
**Status:** Approved Specification  
**Source:** Complete Project Blueprint & Master Build Instructions  

---

## 1. Executive Summary & Product Vision

EDUVERSE AI is an advanced, production-minded, multimodal, adaptive AI learning platform. It transforms educational material (PDFs, PPTX, DOCX, images, spreadsheets, and multimedia) into an interactive, grounded, and personalized learning experience.

Unlike simple document summarizers or basic PDF chatbots:
1. **Multimodal by Design:** Inspects, extracts, indexes, and understands text, diagrams, scientific illustrations, flowcharts, charts, tables, and mathematical/scientific equations.
2. **Strictly Source-Grounded:** All explanations, tutor answers, and assessments maintain explicit citations to exact page numbers, slide indices, bounding boxes, or asset crops.
3. **Deep Mathematics & Scientific Notation:** Dedicated formula processing pipeline supporting algebra, calculus, geometry, physics, chemistry, statistics, and engineering equations with SymPy verification.
4. **Adaptive Learning with Bayesian Knowledge Tracing (BKT):** Tracks student mastery at the fine-grained concept level, detects misconceptions, and drives personalized remediation.
5. **Virtual Teacher Lesson Generation:** Modular scene planning, multilingual narration (TTS), subtitle alignment, visual asset composition, and teacher video rendering with graceful slide-based fallbacks.
6. **Teacher & Classroom Analytics:** Enables educators to create classrooms, assign material, inspect student mastery curves, and identify cohort-level knowledge gaps.

---

## 2. Target Users & Personas

| User Persona | Core Needs | Platform Features & Experiences |
| :--- | :--- | :--- |
| **School Students (Grades 6–10)** | Simple explanations, foundational concept clarity, visual aids, intuitive practice | Age-appropriate analogies, step-by-step visual breakdowns, guided quizzes, Telugu/Hindi/English language support. |
| **Intermediate / Senior Secondary (11–12)** | Rigorous concept depth, formula mastery, step-by-step derivations, competitive exam readiness | Formula intelligence, step-by-step worked solutions, concept dependency maps, timed mock assessments. |
| **College & Engineering Students** | Technical lecture slides, research papers, complex mathematics, code blocks, citations | LaTeX/MathML rendering, symbolic equivalence checking, deep RAG citations, high-level and detailed explanation modes. |
| **Competitive Exam Aspirants** | High-volume question banks, timed practice, weak-concept identification, spaced repetition | Dynamic question generation, difficulty scaling, BKT-driven remedial recommendations, error analysis. |
| **Teachers & Educators** | Class curriculum mapping, quiz generation, automated grading, cohort progress oversight | Classroom creation, student roster management, weak-concept heatmaps, assignment authoring. |
| **Institutions & Admins** | Multi-class management, audit logs, data privacy compliance, system performance | Role-based access control (RBAC), usage tracking, safe content filtering, audit logging. |

---

## 3. Multilingual Requirements

Language configurations must be **independently configurable** across five distinct subsystems:
- **Interface Language:** UI labels, navigation, buttons, modals.
- **Explanation Language:** Learning studio notes, concept explanations, tutor responses.
- **Narration Language:** Text-to-speech audio for virtual teacher lessons.
- **Subtitle Language:** Synchronized VTT/SRT caption tracks.
- **Assessment Language:** Quiz questions, options, hints, and answer explanations.

**Initial Supported Languages:**
- English (`en`)
- Telugu (`te`)
- Hindi (`hi`)
*(Architecture must be extensible to support regional and international languages modularly via locale bundles).*

---

## 4. File Ingestion & Supported Formats

### 4.1 Ingestion Matrix

| Category | Formats | Ingestion & Extraction Route |
| :--- | :--- | :--- |
| **Documents** | `.pdf` | PyMuPDF (fitz) for page rendering, text extraction, font layout, vector shapes, embedded image extraction; OCR for scanned pages. |
| | `.docx`, `.doc` | `python-docx` for XML paragraph structure, headings, inline images, tables; LibreOffice conversion route for legacy `.doc`. |
| | `.txt`, `.md`, `.rtf` | Direct UTF-8 parser, markdown hierarchy parser. |
| **Presentations** | `.pptx`, `.ppt` | `python-pptx` for slide shapes, speaker notes, tables, embedded graphics, slide order; LibreOffice route for `.ppt`. |
| **Spreadsheets** | `.xlsx`, `.csv` | `openpyxl`, `pandas` for multi-sheet reading, cell formats, formulas, header detection, tabular serialization. |
| **Images** | `.png`, `.jpg`, `.jpeg`, `.webp`, `.bmp`, `.tiff` | PIL / OpenCV layout analysis, figure classification, high-resolution cropping, OCR. |
| **Audio / Video** | `.mp3`, `.wav`, `.m4a`, `.mp4`, `.webm` | Modular transcription adapter (Whisper / speech API), frame sampling, keyframe extraction. |

### 4.2 Ingestion Security & Validation Rules
- **Magic Byte & MIME Verification:** Reject files whose header signatures do not match declared extensions.
- **Size & Quota Limits:** Max 50MB per document (configurable via environment), max 200 pages/slides per upload.
- **ZIP Bomb & Decompression Protection:** Strict compression ratio checks, forbidden path traversal (`../`), stripped execution permissions.
- **Private Object Storage:** Original files stored in sandboxed local/S3-compatible storage with signed, time-limited download URLs.
- **Async Job Pipeline:** Upload produces an immediate job receipt (`202 Accepted`); progress tracked through stages: `UPLOADED` -> `VALIDATING` -> `EXTRACTING` -> `ANALYZING` -> `INDEXING` -> `READY` / `FAILED`.

---

## 5. Canonical Document Intermediate Representation (IR)

Uploaded material is never flattened to raw text strings. It is parsed into a structured **Canonical Document IR**:

```
Document
├── Metadata (id, owner_id, filename, checksum, mime_type, language, total_pages)
├── Chapters / Sections (title, order_index, start_page, end_page)
├── Pages / Slides (page_number, width, height, extraction_status, preview_url)
│   ├── Text Blocks (type: heading|paragraph|list|caption, text, bbox, confidence)
│   ├── Equations (latex, mathml, source_crop_url, confidence, variables, domain)
│   ├── Figures (crop_url, caption, classification, alt_description, bbox)
│   ├── Charts (chart_type, title, x_axis, y_axis, units, legend, series_data, confidence)
│   ├── Tables (headers, rows, units, merged_cells, markdown_repr)
│   ├── Diagrams (entities, relations, labels, connectors, sequence)
│   └── Code Blocks (language, code, execution_warning)
└── Cross-References (e.g., "see Figure 3.1", "Eq. 4.2")
```

Every extracted entity carries an explicit **Source Anchor**:
`{ document_id: UUID, page_number: int, bbox: [x0, y0, x1, y1], confidence: float }`.

---

## 6. Visual, Chart, and Diagram Intelligence

1. **Photographs & Illustrations:** Object detection, caption grounding, pedagogical relevance classification.
2. **Scientific Diagrams:** Entity recognition, directional arrow tracing, flow identification, label-to-concept mapping.
3. **Charts & Graphs:**
   - Classification: bar, line, scatter, pie, histogram, box plot, area.
   - Metadata: Title, axis titles, units of measurement, scales, legends.
   - Value Recovery: Extract numerical values when image resolution supports high confidence. If low-resolution or ambiguous, flag values as approximate or qualitative; **never hallucinate exact data**.
4. **Tables:** Structured header and row extraction, unit preservation, markdown and JSON serialization.
5. **Interactive Visual Exploration:** In the document viewer, learners can click any figure, chart, or diagram to trigger an *"Explain this Visual"* action.

---

## 7. Mathematics & Scientific Formula Intelligence

1. **Equation Extraction:** Detect inline and display equations from text and image layers.
2. **Source Crop Preservation:** High-resolution image crop saved for visual reference alongside machine-readable representation.
3. **Normalized Mathematical Representation:** Clean LaTeX and MathML generated and rendered client-side via KaTeX.
4. **Symbol & Variable Explanation:** Explicit dictionary mapping each variable and constant to its name, physical meaning, and standard SI unit.
5. **Symbolic Verification via SymPy:**
   - Parse equations into SymPy expressions.
   - Test algebraic equivalence, compute symbolic derivatives/integrals, and check dimensional consistency.
   - Verify boundary conditions and domain restrictions.
6. **Worked Examples & Common Mistakes:** For every key formula, generate step-by-step substitutions and highlight typical student traps (e.g., forgetting unit conversions).
7. **Uncertainty & Human-in-the-Loop:** If formula OCR confidence falls below threshold (0.80), prompt the student to verify or edit the LaTeX before locking explanations.

---

## 8. AI Tutor & Multimodal RAG Engine

1. **Document Chunking & Anchoring:** Text, figure descriptions, chart summaries, and equation LaTeX are chunked with exact page/section provenance.
2. **Hybrid Retrieval:**
   - Dense semantic search using vector embeddings (PostgreSQL `pgvector` or in-memory vector index).
   - Sparse lexical search using BM25 / PostgreSQL full-text search.
   - Metadata filtering by `document_id`, `chapter_id`, `page_number`, and user permissions.
3. **Reranking:** Cross-encoder or score fusion to prioritize high-grounding context.
4. **Source-Grounded Prompting:**
   - System prompts enforce strict grounding in retrieved excerpts.
   - Explicit inline citations: `[Page 4, Fig. 2]` or `[Slide 12, Eq. 3]`.
   - Clear distinction between source-derived facts and general background knowledge.
   - Direct admission when the document does not contain sufficient information.
5. **Conversational Memory:** Stateful multi-turn dialogue per student-document session.

---

## 9. Learning Studio & Visual Learning Engine

1. **Multi-Depth Learning Material:**
   - **Simple Explanation:** Analogies, high-level concepts for beginners.
   - **Detailed Academic Breakdown:** Thorough derivations, rigorous definitions.
   - **Quick Revision Notes:** Bullet points, core principles, key formulas.
   - **Interactive Flashcards:** Question/concept on front, grounded explanation on back.
2. **Visual Learning Generator:**
   - Programmatic Mermaid flowcharts, state diagrams, and entity diagrams.
   - Data-driven plots using Recharts / Chart.js for recovered chart data.
   - Concept maps showing prerequisite linkages between extracted topics.

---

## 10. Assessment & Adaptive Learning Engine

### 10.1 Assessment Capabilities
- **Question Typologies:**
  - Multiple Choice Questions (MCQ)
  - Multiple Select Questions (MSQ)
  - Fill in the Blanks (FIB)
  - True / False (TF)
  - Match the Following (MTF)
  - Short Answer / Conceptual Explanations
  - Numerical Problems with programmatic tolerance checking
- **Configurable Parameters:** Chapter/concept filter, question count, difficulty level (Easy, Medium, Hard), timed or untimed.
- **Answer Validation:** Deterministic validation of option keys and numerical values before presenting tests to students.

### 10.2 Bayesian Knowledge Tracing (BKT) Model
For each student $s$ and concept $c$, knowledge state $P(L_t)$ is updated across observation sequence $t$:
$$P(L_1) = P(L_0) \quad \text{(Initial mastery)}$$
$$P(L_t \mid \text{Correct}) = \frac{P(L_{t-1}) \cdot (1 - P(S))}{P(L_{t-1}) \cdot (1 - P(S)) + (1 - P(L_{t-1})) \cdot P(G)}$$
$$P(L_t \mid \text{Incorrect}) = \frac{P(L_{t-1}) \cdot P(S)}{P(L_{t-1}) \cdot P(S) + (1 - P(L_{t-1})) \cdot (1 - P(G))}$$
$$P(L_{t+1}) = P(L_t \mid \text{Obs}_t) + (1 - P(L_t \mid \text{Obs}_t)) \cdot P(T)$$
Where:
- $P(L_0)$: Prior mastery probability (default 0.1)
- $P(T)$: Probability of transition / learning (default 0.15)
- $P(G)$: Probability of guess (default 0.20 for 4-option MCQ)
- $P(S)$: Probability of slip (default 0.10)

### 10.3 Misconception Tracking & Remediation
- Identify specific misconception patterns from distractor selections and repeated errors.
- Output prioritized recommendations: *"Revise Acceleration before attempting Newton's Second Law"*.

---

## 11. Virtual Teacher & Video Lesson Pipeline

1. **Scene Planner:** Deconstructs a chapter or concept into 4–8 sequential learning scenes (Introduction, Core Concept, Visual Walkthrough, Worked Example, Summary).
2. **Script Generator:** Produces natural, engaging teacher dialogue in the chosen narration language (English, Telugu, Hindi).
3. **Visual Plan:** Maps each scene to an asset (extracted diagram, rendered formula, or structured slide).
4. **Narration & TTS:** Modular TTS adapter generating speech audio files (`.mp3` / `.wav`).
5. **Subtitle Alignment:** Generates synchronized `.vtt` / `.srt` subtitle files with word/sentence timestamps.
6. **Video Compositor:** Combines slide visuals, subtitle overlays, and audio using FFmpeg.
7. **Graceful Fallback:** If video rendering or external avatar services are unavailable, provide a rich, interactive slide-and-audio player in the frontend.

---

## 12. Teacher & Classroom Workspace

1. **Classroom Management:** Teachers create classrooms, generate invite codes, and enroll students.
2. **Curriculum & Materials:** Teachers assign uploaded documents to specific cohorts.
3. **Quiz Assignment:** Teachers assemble custom or AI-generated assessments and schedule due dates.
4. **Cohort Mastery Heatmap:** Visual matrix of students vs. concepts displaying current BKT mastery levels and class-wide weak points.

---

## 13. Security, Privacy & Compliance

1. **Role-Based Access Control:** Separate roles for `student`, `teacher`, and `admin`. Row-level checks on all resources.
2. **Data Sanitization & XSS Defense:** Strict sanitization of LaTeX, HTML, and markdown before rendering.
3. **Prompt Injection Defense:** External documents are encapsulated inside clearly delimited data tags in LLM prompts; system instructions are never overridable by document text.
4. **Student Data Protection:** Passwords hashed with bcrypt; JWT access and refresh tokens; zero exposure of internal keys in frontend.
5. **Audit Logging:** Logs user logins, document uploads, quiz submissions, and administrative permission changes.
