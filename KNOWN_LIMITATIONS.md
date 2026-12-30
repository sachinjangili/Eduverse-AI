# EDUVERSE AI — Known Limitations, Environmental Constraints & Graceful Degradation

**Document Purpose:** Explicitly document hardware, environmental, external API, and format constraints, along with their architectural fallbacks.

---

## 1. External AI / LLM Dependencies
- **Constraint:** Paid API keys (e.g. OpenAI GPT-4o, Google Gemini Pro, Anthropic Claude 3.5) may not be provided in all local evaluation environments.
- **Graceful Fallback:** 
  1. Built-in provider adapters accept API keys via standard environment variables (`OPENAI_API_KEY`, `GEMINI_API_KEY`, etc.).
  2. When no external LLM API key is detected in the environment, the platform operates in a **Self-Contained Local Extraction & Rule-Engine Mode**:
     - Document extraction, page preview rendering, equation detection, LaTeX normalization, and SymPy verification run locally without any external API calls.
     - The RAG engine uses local BM25 ranking and keyword-grounded chunk extraction.
     - The tutor, explanation studio, and quiz generator synthesize grounded learning materials directly from the extracted Canonical Document IR, chapters, equations, and tables.
  3. The system explicitly communicates to the user in the UI whether it is running in *Enhanced Cloud LLM Mode* or *Deterministic Local Mode*, adhering to the rule: *Never simulate or fake AI output*.

---

## 2. Multimedia & Video Generation (FFmpeg & Avatar)
- **Constraint:** Dedicated GPU-accelerated neural avatar generators (e.g., D-ID, HeyGen, SadTalker) require substantial cloud credits and proprietary SDKs. Local FFmpeg binary may or may not be installed on the host OS.
- **Graceful Fallback:**
  1. The platform provides a **Dual-Mode Virtual Teacher**:
     - **Mode A (Full Video Render):** When FFmpeg and TTS are available, a background job assembles audio, slides, and subtitle burns into an MP4 video.
     - **Mode B (Interactive Client-Side Classroom):** Generates structured scene plans, synchronized audio streams, dynamic KaTeX/SVG visual cards, and interactive VTT subtitles played client-side in the React application.
  2. No feature is blocked if video rendering fails; the complete learning studio, notes, formulas, tutor, and quizzes remain immediately available.

---

## 3. OCR and Scanned Documents
- **Constraint:** Scanned PDFs that contain zero embedded text and solely low-resolution camera photos require optical character recognition.
- **Graceful Fallback:**
  1. Primary extraction uses PyMuPDF vector and embedded text stream parsing.
  2. Scanned image pages are flagged with extraction confidence. If OCR is uncertain, the system marks the page as *Needs Review* rather than inventing text.
  3. Learners are provided an inline *Confirm or Correct* interface for ambiguous equations or low-confidence table extractions.

---

## 4. Unsupported & Legacy Formats
- **Unsupported Formats:** Proprietary DRM-protected eBooks (`.azw`, `.lit`), legacy password-protected files, macro-enabled documents (`.docm`, `.xlsm`) with malicious scripts.
- **Behavior:** The upload guard inspects magic bytes and MIME headers. When an unsupported or encrypted file is encountered, the platform rejects it immediately with an informative error message and a suggested standard format conversion (e.g., *"Please export this file as standard PDF or DOCX"*).


## Tutor evidence limits

The default tutor uses lexical coverage and BM25, excludes generated visual placeholders and unsupported chunks, cites actual pages, and distinguishes source excerpts from supplemental teaching explanations. Query-term coverage is not a calibrated accuracy probability or semantic entailment check. The isolated demo uses synthetic documents and no paid APIs; do not treat this as a verified public production deployment.
