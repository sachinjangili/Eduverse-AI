# Eduverse AI

**Personal project · Full-stack AI-assisted learning platform**

Eduverse AI turns study documents into an interactive learning workspace. It is designed for learners who want to understand material, practice questions and identify topics to review without repeatedly reading an entire document.

## What it does

- Accepts PDFs and other supported document types; extracts text, tables and formulas, with OCR support for scanned pages.
- Creates document-grounded explanations, quizzes and flashcards.
- Provides a tutor endpoint that returns source-page citations.
- Tracks concept mastery and review recommendations using Bayesian Knowledge Tracing (BKT).
- Includes student and teacher interfaces, authentication and a multilingual UI.

The local mode uses extraction, retrieval and rule-based NLP. It does not require a paid LLM API. Optional provider integration and format constraints are described in [Known limitations](KNOWN_LIMITATIONS.md).

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, KaTeX |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Uvicorn |
| Document processing / ML | PyMuPDF, RapidOCR, scikit-learn, NLTK, SymPy |
| Storage | SQLite by default; PostgreSQL configuration is included |
| Development | Docker, pytest, Git |

## Architecture

~~~mermaid
flowchart LR
    U[Learner or teacher] --> UI[React interface]
    UI --> API[FastAPI REST API]
    API --> DOC[Document ingestion and OCR]
    API --> TUTOR[Retrieval and tutor]
    API --> QUIZ[Assessment and mastery]
    DOC --> STORE[Document assets]
    DOC --> DB[(Relational database)]
    TUTOR --> DB
    QUIZ --> DB
~~~

This is a modular monolith rather than a distributed microservice deployment. See [architecture design](ARCHITECTURE.md) for further detail.

## Project structure

~~~
backend/
  app/
    api/v1/          REST routes
    core/            configuration, database and security
    database/        data models
    modules/         ingestion, retrieval, tutoring and assessment
    schemas/         API validation
    main.py          FastAPI entry point
  tests/             pytest tests
  requirements.txt
frontend/
  src/
    components/
    context/
    pages/
    services/        API client
  package.json
Dockerfile           unified container build
docker-compose.yml   alternative multi-container configuration
.env.example         configuration template
render.yaml          deployment blueprint
~~~

## Quick demo (no paid hosting)

Run a disposable localhost demo with a synthetic PDF and temporary learner account:

~~~bash
PYTHON_BIN=python3.12 bash scripts/demo_local.sh
~~~

Use the printed URL and temporary credentials. Ctrl+C stops the server and clears the demo data. Pass `--verify-only` to run the live smoke test and exit. See [demo walkthrough and measured verification results](docs/DEMO.md).

![Measured synthetic evaluation and bundle improvement](docs/evaluation-results.svg)

## Local setup

Requirements: a Python environment compatible with the pinned dependencies in `backend/requirements.txt`, Node.js compatible with the frontend's Vite version, npm and Git. Python 3.12.16 and Node 24 were verified for dependencies, backend tests, frontend build and the isolated local demo. Docker and public hosting were not tested.

~~~bash
git clone https://github.com/sachinjangili/Eduverse-AI.git
cd Eduverse-AI
cp .env.example backend/.env
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
python -m uvicorn app.main:app --reload --port 8000
~~~

In another terminal, from the repository root:

~~~bash
cd frontend
npm ci
npm run dev
~~~

Open [http://localhost:5173](http://localhost:5173). The development Vite proxy forwards API and storage requests to port 8000. Keep the environment file local; never commit real secrets.

## Example workflow

1. Register and sign in with a development account.
2. Upload a non-sensitive PDF and wait for processing.
3. Review extracted content, ask a document-based question, or generate practice material.
4. Complete a quiz and check the mastery and recommendation views.

## API

FastAPI's interactive documentation is enabled in debug mode at [http://localhost:8000/api/docs](http://localhost:8000/api/docs).

| Method | Route |
| --- | --- |
| GET | /api/v1/health |
| POST | /api/v1/auth/register |
| POST | /api/v1/auth/login |
| POST | /api/v1/documents/upload |
| GET | /api/v1/documents/{document_id}/structure |
| POST | /api/v1/tutor/ask |
| GET | /api/v1/quizzes/{quiz_id} |
| POST | /api/v1/quizzes/{quiz_id}/attempts |
| GET | /api/v1/learning/mastery |
| GET | /api/v1/learning/recommendations |

Refer to the OpenAPI schema for authentication and request bodies.

## Tests and deployment

~~~bash
cd backend
python -m pytest tests/
~~~

The test suite covers authentication, document extraction, duplicate upload, ownership, tutor evidence, and platform journeys. GitHub Actions runs the full suite and frontend build/lint.

The root Dockerfile builds the frontend and serves it with FastAPI on one port. Its prerequisites and compatibility should be verified before using it as a live demo. The Render blueprint uses free hosting and local SQLite; persistent accounts, uploads and progress require durable storage. Do not use development credentials or sensitive documents for a public demo. [Security and deployment configuration](SECURITY.md) explains mandatory environment variables and limitations.

## Reproducible tutor quality evaluation

The repository includes a five-question evaluation using a synthetic two-page database handout. Three questions check keyword evidence and page citations; two check whether the tutor acknowledges missing evidence. This is a diagnostic scorecard, not a claim that the current tutor passes or that keyword matches guarantee correct answers.

Start the local development server, then run the evaluation using a development account's access token (do not commit the token):

~~~bash
cd backend
read -s 'EDUVERSE_EVAL_TOKEN?Development access token: '
echo
export EDUVERSE_EVAL_TOKEN
python -m scripts.evaluate_tutor --cleanup
unset EDUVERSE_EVAL_TOKEN
~~~

The evaluation prints per-case results, separates answer and deferral indicators, and optionally removes only the synthetic document it uploaded. Review the actual answers manually for accuracy. By default it targets localhost; use a test account and test server.

Run the small dependency-free BKT and scorecard checks:

~~~bash
cd backend
python -m unittest discover -s tests/unit -v
~~~

GitHub Actions runs both these small checks and the full application checks.

## Demo and future improvements

No maintained public demo is documented. A short screen recording showing upload, cited answer, quiz and review recommendation would make the local workflow easy to review.

- Expand the regression suite and reduce existing lint warnings.
- Align Python/Node versions and dependency locks across local and Docker builds.
- Expand the five-question evaluation into more domains and languages.
- Isolate demo data, enforce production configuration and document durable storage.

See [known limitations](KNOWN_LIMITATIONS.md), [architecture](ARCHITECTURE.md) and [project requirements](PROJECT_REQUIREMENTS.md).
