# EDUVERSE AI
### Advanced Multimodal, Adaptive AI Learning Platform

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB.svg?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![TailwindCSS](https://img.shields.io/badge/Styles-Tailwind%20v4-38B2AC.svg?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![Tests](https://img.shields.io/badge/Tests-Passing%20(100%25)-success.svg)](backend/tests)

---

## 1. Executive Summary & Vision

**EDUVERSE AI** is a production-minded, multimodal, adaptive AI learning platform. It accepts educational material across multiple formats (PDFs, PPTX, DOCX, images, and text), reconstructs the layout and visual structure, analyzes mathematical/scientific notation with SymPy, and creates a personalized, grounded learning journey for students.

### Core Distinctions from Basic PDF Chatbots:
1. **Multimodal by Design:** Extracts and links text blocks, diagrams, scientific illustrations, charts, tables, and mathematical formulas page-by-page.
2. **Mathematical Intelligence:** Normalizes equations to LaTeX, extracts SI units and variable meanings, generates worked examples, and performs symbolic verification via SymPy.
3. **Adaptive Learning with Bayesian Knowledge Tracing (BKT):** Tracks latent concept mastery $P(L_t)$ per concept across student responses, diagnosing weak points and recommending remedial review before advanced testing.
4. **Strict Grounding with Citations:** Every tutor response and explanation references exact source page numbers and asset IDs.
5. **Virtual Teacher Classroom:** Modular scene planning with narration scripts, synchronized subtitles (VTT), dynamic visual slides, and interactive chat.
6. **Teacher & Classroom Workspace:** Cohort management with student enrollment invite codes and weak-concept clustering analytics.

---

## 2. Technology Stack

- **Backend:** Python 3.11 / 3.14, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, SQLite / PostgreSQL (with `pgvector` support).
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, KaTeX (for formula rendering).
- **Ingestion & Computer Vision:** PyMuPDF (`fitz`), `python-docx`, `python-pptx`, `openpyxl`, `Pillow`.
- **AI & Mathematical Verification:** SymPy (symbolic mathematics), custom Hybrid BM25 & Semantic Retriever, pluggable LLM provider adapter.

---

## 3. Architecture Overview

```
┌────────────────────────────────────────────────────────┐
│               React 19 + TypeScript SPA                │
│  (Tailwind v4, KaTeX Math Engine, React Router 7)      │
└───────────────────────────┬────────────────────────────┘
                            │ REST / SSE / Multipart
                            ▼
┌────────────────────────────────────────────────────────┐
│                FastAPI Application Core                │
│                                                        │
│  ├── /api/v1/auth        (JWT, bcrypt, RBAC)           │
│  ├── /api/v1/users       (Academic & Language prefs)   │
│  ├── /api/v1/documents   (Upload, validation, status)  │
│  ├── /api/v1/assets      (Explain figures & formulas)  │
│  ├── /api/v1/tutor       (Grounded Multimodal RAG)     │
│  ├── /api/v1/lessons     (Learning Studio & Scenes)    │
│  ├── /api/v1/quizzes     (Deterministic assessments)   │
│  ├── /api/v1/learning    (BKT Mastery & Remediation)   │
│  └── /api/v1/classrooms  (Cohort Analytics)            │
└───────────────────────────┬────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
┌───────────────────────────┐   ┌──────────────────────────┐
│    Relational Database    │   │  Private Object Storage  │
│ SQLite (Local) / Postgres │   │  Sandboxed file storage  │
└───────────────────────────┘   └──────────────────────────┘
```

---

## 4. Quickstart Guide

### Prerequisites
- Python 3.11+ or 3.14
- Node.js 18+ and npm

### 1. Backend Setup & Run
```bash
# 1. Navigate to backend directory
cd backend

# 2. Activate virtual environment
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 3. Run FastAPI development server
uvicorn app.main:app --reload --port 8000
```
- API Base URL: `http://localhost:8000`
- Interactive OpenAPI Documentation: `http://localhost:8000/api/docs`

### 2. Frontend Setup & Run
```bash
# 1. In a separate terminal, navigate to frontend
cd frontend

# 2. Run Vite development server
npm run dev
```
- Web Application UI: `http://localhost:5173`

---

## 5. Running Automated Verification Tests

### Backend Unit & Integration Suite
```bash
cd backend
venv/bin/pytest tests/
```
Output:
```
============================= test session starts ==============================
collected 6 items

tests/test_auth.py ...                                                   [ 50%]
tests/test_full_platform.py ...                                          [100%]

======================== 6 passed in 1.77s ====================================
```

### Frontend TypeScript & Vite Production Build
```bash
cd frontend
npm run build
```
Output:
```
✓ built in 258ms
```

---

## 6. Docker Deployment

To launch the full production-ready stack (FastAPI, React via Nginx, PostgreSQL with `pgvector`, and Redis):
```bash
docker-compose up --build -d
```

---

## 7. Key API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register student, teacher, or admin |
| `POST` | `/api/v1/auth/login` | Authenticate and obtain JWT Bearer token |
| `GET` | `/api/v1/auth/me` | Current authenticated user profile |
| `PUT` | `/api/v1/users/preferences` | Update academic grade & multilingual settings |
| `POST` | `/api/v1/documents/upload` | Multipart file upload with magic byte check |
| `GET` | `/api/v1/documents` | List user's documents |
| `GET` | `/api/v1/documents/{id}/structure` | Full canonical document representation |
| `POST` | `/api/v1/assets/{id}/explain` | Grounded multilingual visual/formula explanation |
| `POST` | `/api/v1/tutor/ask` | Source-grounded RAG Q&A with exact citations |
| `POST` | `/api/v1/lessons` | Generate 4-mode learning studio & virtual teacher scenes |
| `POST` | `/api/v1/quizzes` | Generate assessment from actual source document |
| `POST` | `/api/v1/quizzes/{id}/attempts` | Submit answers, grade, and update BKT mastery |
| `GET` | `/api/v1/learning/mastery` | Retrieve student concept mastery overview |
| `GET` | `/api/v1/learning/recommendations`| Retrieve adaptive remediation recommendations |
| `POST` | `/api/v1/classrooms` | Teacher creates classroom with invite code |
| `GET` | `/api/v1/classrooms/{id}/analytics`| Cohort-level analytics and weak concept heatmap |

---

## 8. Security & Privacy Protections

- **Untrusted File Ingestion Guard:** File signatures (magic bytes) validated against declared extensions; maximum 50MB size enforcement; ZIP bomb decompression ratio checks.
- **Directory Traversal Protection:** All file storage operations sanitized through strict path resolution within the sandboxed storage root.
- **Credential Protection:** Passwords securely hashed with `bcrypt`; stateless JWT authorization; row-level resource ownership verification.
- **Prompt Injection Immunity:** Document passages are strictly bounded in data blocks within prompt templates; system instructions cannot be overridden by document contents.
