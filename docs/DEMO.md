# Local demo and verified results

Eduverse AI is a personal full-stack learning project. Its local demo serves the real React build and FastAPI API over loopback, with a disposable database and synthetic PDF. No paid hosting, API key or credit card is required.

## Run the local demo

Prerequisites: Python 3.12 and Node 24. From the repository root:

~~~bash
PYTHON_BIN=python3.12 bash scripts/demo_local.sh
~~~

Open the printed localhost URL and sign in with the randomly generated disposable learner credentials. The command builds the frontend, starts FastAPI, uploads a synthetic two-page PDF, and runs the five-question scorecard. Ctrl+C stops the server and removes its temporary data. Use `--verify-only` for a live smoke test that exits afterward.

If dependencies and the frontend build already exist, run `cd backend && .venv/bin/python -m scripts.launch_demo --verify-only`.

## Measured before and after (30 Dec 2026)

| Metric | Previous revision | Upgraded revision |
|---|---:|---:|
| Backend pytest tests | 23 passed | 32 passed |
| Supported questions with expected citations | 3/3 | 3/3 |
| Unsupported-question deferrals | 0/2 | 2/2 |
| Total synthetic scorecard | 3/5 | 5/5 |
| Initial minified JavaScript entry chunk | 700.32 kB | 306.47 kB |

Python 3.12.16 and Node 24. The frontend production build succeeded; lint exited successfully with existing warnings. The production-mode loopback smoke test verified the frontend HTML and JavaScript asset, a two-page PDF upload, fresh-start preview serving, API 404 behavior, and the five-question scorecard.

![Measured improvements](evaluation-results.svg)

| Question | Verified result |
|---|---|
| What is a primary key? | Page 1 citation and relevant answer |
| What is a foreign key? | Page 2 citation and relevant answer |
| What does an INNER JOIN return? | Page 2 citation and relevant answer |
| Does this handout explain indexing? | Correctly deferred; no invented citation |
| Does it say whether foreign keys may be null? | Correctly deferred; no invented citation |

The evaluation uses lexical/citation indicators on one synthetic handout, not a general AI accuracy benchmark or calibrated confidence probability.

## 45-second recruiter walkthrough

1. Open the disposable demo, then show the prepared study handout in the document viewer.
2. Ask the tutor a primary-key question and open its page-1 citation. Explain the distinction between actual source excerpts and supplemental teaching examples.
3. Ask whether the handout explains indexing. Show the insufficient-evidence response.
4. Show the project architecture, five-question result and GitHub Actions checks.

For genuine screenshots, capture the local browser showing the document preview, supported answer and unsupported answer. The cloud browser could not connect to the isolated local server; no simulated browser screenshots are included.

## Limits

No public deployment or Docker image build was verified. The tested direct local build is suitable for a disposable synthetic demo, not real-user data. Review access controls, preview storage, secret configuration, persistence and dependencies before making the service public.
