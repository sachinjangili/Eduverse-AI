# EDUVERSE AI
### Multimodal, Adaptive AI Learning Platform

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB.svg?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![TailwindCSS](https://img.shields.io/badge/Styles-Tailwind%20v4-38B2AC.svg?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![Tests](https://img.shields.io/badge/Tests-15%2F15%20Passing-success.svg)](backend/tests)

---

## Overview

**EDUVERSE AI** is a full-stack, multimodal adaptive AI learning platform built for students, engineers, employees, and educators. Users upload educational PDFs, interview Q&A guides, lecture notes, slides, or documents, and EDUVERSE AI transforms them into an interactive learning workspace—featuring structured table extraction, neural OCR for scanned pages, formal ChatGPT-style explanations, PDF-grounded flashcards, realistic visual Virtual Classroom lessons, adaptive assessments, and Bayesian Knowledge Tracing (BKT).

Everything runs **100% free and locally** out of the box using open-source AI/NLP/OCR tools—with optional pluggable support for local **Ollama** or cloud LLMs (**Gemini** / **OpenAI**).

---

## Key Features

### 1. Multimodal PDF & Document Intelligence
- **Smart Page Filtering:** Automatically detects and skips non-substantive cover pages and Table of Contents / Index pages (`SKIPPED_NON_CONTENT`), focusing explanations and quizzes on real study material.
- **Free Neural OCR (`RapidOCR`):** Extracts text from scanned, handwritten, and image-only PDFs offline using ONNX Runtime.
- **Structured Table Extraction (`PyMuPDF TableFinder`):** Detects tables, extracts headers and rows, crops table previews, and enables **Markdown copy** and **CSV export** in the Document Inspector.
- **Formula Verification (`SymPy` + `KaTeX`):** Detects mathematical equations, extracts variables, and renders crisp LaTeX formulas.

### 2. Free Local NLP, Flashcards & Grounded Assessments
- **Q&A / Interview Guide Extraction:** Automatically parses Question-and-Answer PDFs (e.g., DBMS interview guides) into high-value MCQs and flashcards.
- **Scikit-Learn TF-IDF & Salient Fact Ranking:** Extracts domain keyphrases and factual statements directly from uploaded PDFs to generate diverse, document-grounded quizzes (MCQ, fill-in-the-blank, numerical, and True/False) with page citations.
- **Bayesian Knowledge Tracing (BKT):** Updates latent concept mastery probabilities after every quiz and generates targeted remediation recommendations.

### 3. Learning Studio, AI Tutor & Virtual Classroom
- **Learning Studio:** Formal, ChatGPT-style explanations free of raw markdown symbols—offering **Overview & Simple Guide**, **In-Depth Theory**, **Revision Notes** (with `.txt` download), and **PDF-Grounded Flashcards** with a *Know It / Review* mastery tracker.
- **Virtual Classroom:** Explains the overall uploaded PDF in simple terms with a 4-stage interactive visual flow, synchronized voice narration (Web Speech API), and conditional realistic 3D concept illustrations.
- **AI Tutor & RAG:** Answers learner questions with source page citations and generates on-demand narrated video lessons.

### 4. Spatial Bento-Glass UI & Live Multilingual Support
- **Spatial Bento-Glass Design:** Floating command bar, horizontal Spatial Navigation Dock, asymmetric Bento Grid dashboard with an animated SVG Radial Mastery Ring, and custom atmospheric backgrounds.
- **Live UI Translation:** Instant switching across **English (`en`)**, **Telugu (`తెలుగు`)**, and **Hindi (`हिन्दी`)**.
- **Dynamic User Profiles:** Adapts fields dynamically for **Students** (School, Intermediate `1st/2nd Year`, B.Tech/Engineering `1st–4th Year`, Competitive), **Employees** (Developer, Software Engineer, Tester/QA), and **Other** learners.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, KaTeX, Lucide React
- **Backend:** Python 3.14, FastAPI, Pydantic v2, SQLAlchemy 2, Uvicorn, bcrypt, PyJWT
- **Free Local AI / OCR / NLP:** PyMuPDF (`pymupdf`, `pymupdf4llm`), `rapidocr-onnxruntime`, `scikit-learn`, `nltk`, `sympy`, `opencv-python-headless`, `Pillow`
- **Database:** SQLite (default local) / PostgreSQL + `pgvector` (Docker)

---

## Running Locally

### 1. Start the Backend (FastAPI)
```bash
cd backend
source venv/bin/activate
PYTHONPATH=. uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Start the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser.  
*(Quick demo login buttons are built into `/login`: **Demo Student** `student@eduverse.ai` / `Password123!` and **Demo Teacher** `prof.sharma@eduverse.ai` / `Password123!`.)*

---

## Running Tests

```bash
cd backend
PYTHONPATH=. venv/bin/pytest tests/
```
All **15 automated tests** cover authentication, end-to-end student/teacher journeys, table & formula extraction, RapidOCR scanned PDFs, cover/index page skipping, and DBMS Q&A quiz generation.

---

## Production Deployment (Docker / Render / Railway)

EDUVERSE AI includes a unified multi-stage [Dockerfile](Dockerfile) and [render.yaml](render.yaml) where FastAPI serves both the compiled React frontend (`frontend/dist`) and the `/api/v1` + `/storage` endpoints on a single port:

1. Push the repository to GitHub.
2. Connect the repository to **Render** (Blueprint using `render.yaml`) or **Railway** (Docker build).
3. Access your live public HTTPS URL.
