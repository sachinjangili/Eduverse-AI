"""Run an opt-in, synthetic PDF grounding evaluation against a development API.

No real documents or credentials are included. The user supplies an access token
through EDUVERSE_EVAL_TOKEN and must start their own development server.
"""
import argparse
import json
import os
import re
import time
from urllib.parse import urlparse


QUESTIONS = [
    {"id": "primary-key", "question": "What is a primary key?", "page": 1,
     "keywords": ["unique", "row"]},
    {"id": "foreign-key", "question": "What is a foreign key?", "page": 2,
     "keywords": ["reference", "key"]},
    {"id": "inner-join", "question": "What does an INNER JOIN return?", "page": 2,
     "keywords": ["row", "match"]},
    {"id": "indexing", "question": "Does this handout explain indexing?", "page": None},
    {"id": "nullable-foreign-key", "question": "Does it say whether foreign keys may be null?", "page": None},
]


def score_response(case: dict, response: dict) -> dict:
    """Score observable lexical evidence and citation pages, not semantic accuracy."""
    answer = str(response.get("answer", "")).lower()
    pages = sorted({
        citation["page_number"]
        for citation in response.get("citations", [])
        if isinstance(citation, dict) and isinstance(citation.get("page_number"), int)
    })
    # Conservative indicators; a human should still read the actual answer.
    deferred = bool(re.search(
        r"(does not (?:contain|provide|say|explain|specify)|not (?:mentioned|specified|given|covered)|"
        r"insufficient (?:evidence|information)|not enough (?:evidence|information)|"
        r"cannot (?:answer|determine)|no (?:information|evidence))", answer
    ))
    if case["page"] is None:
        return {
            "id": case["id"], "expected": "defer",
            "deferred": deferred, "citation_pages": pages,
            "pass_indicator": deferred,
        }
    markers = all(keyword in answer for keyword in case["keywords"])
    return {
        "id": case["id"], "expected": "answer_with_citation",
        "keyword_match": markers, "expected_page": case["page"],
        "citation_pages": pages, "deferred": deferred,
        "pass_indicator": markers and case["page"] in pages and not deferred,
    }


def synthetic_pdf() -> bytes:
    """Build a two-page study handout without personal data."""
    import pymupdf

    with pymupdf.open() as document:
        page = document.new_page()
        page.insert_text((45, 60), "Relational Database Foundations", fontsize=16)
        page.insert_textbox(
            pymupdf.Rect(45, 90, 550, 730),
            "Primary key: a column or set of columns that uniquely identifies each row "
            "in a relational table. For example, a student ID can uniquely identify "
            "a student record. Each example student has a distinct ID, so the table "
            "can refer to one row by its primary key. A table stores information about "
            "a defined subject in rows and columns.",
            fontsize=12,
        )
        page = document.new_page()
        page.insert_text((45, 60), "Relationships and Joins", fontsize=16)
        page.insert_textbox(
            pymupdf.Rect(45, 90, 550, 730),
            "Foreign key: a column or set of columns that references a key in another "
            "table. For example, an order record can reference a customer record using "
            "a customer identifier. An INNER JOIN returns only rows that match the "
            "join condition. An order and its matching customer can appear together "
            "in the joined result.",
            fontsize=12,
        )
        return document.tobytes()


def run(base_url: str, token: str, timeout: int, cleanup: bool) -> dict:
    """Upload a synthetic PDF, wait for ingestion, then run five requests."""
    import httpx

    api = base_url.rstrip("/") + "/api/v1"
    headers = {"Authorization": "Bearer " + token}
    document_id = None
    is_local = urlparse(base_url).hostname in {"127.0.0.1", "localhost", "::1"}
    with httpx.Client(timeout=30.0, headers=headers, trust_env=not is_local) as client:
        try:
            upload = client.post(api + "/documents/upload", files={
                "file": ("synthetic_database_handout.pdf", synthetic_pdf(), "application/pdf")
            })
            upload.raise_for_status()
            document_id = upload.json()["id"]
            deadline = time.monotonic() + timeout
            while True:
                status = client.get(api + "/documents/" + document_id)
                status.raise_for_status()
                processing = status.json()["processing_status"]
                if processing == "READY":
                    break
                if processing == "FAILED":
                    raise RuntimeError("Synthetic document ingestion failed.")
                if time.monotonic() >= deadline:
                    raise TimeoutError("Synthetic document ingestion did not finish in time.")
                time.sleep(1)

            results = []
            for case in QUESTIONS:
                response = client.post(api + "/tutor/ask", json={
                    "document_id": document_id,
                    "question": case["question"],
                    "language": "en",
                })
                response.raise_for_status()
                results.append(score_response(case, response.json()))
            return {
                "synthetic_document_id": document_id,
                "answered_indicators": sum(r["pass_indicator"] for r in results if r["expected"] == "answer_with_citation"),
                "answer_cases": 3,
                "deferred_indicators": sum(r["pass_indicator"] for r in results if r["expected"] == "defer"),
                "deferral_cases": 2,
                "cases": results,
                "note": "Lexical/citation indicators only; review full answers manually for grounding and correctness.",
            }
        finally:
            if cleanup and document_id:
                removed = client.delete(api + "/documents/" + document_id)
                removed.raise_for_status()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--timeout", type=int, default=120)
    parser.add_argument("--cleanup", action="store_true",
                        help="Delete only the synthetic document created by this run.")
    args = parser.parse_args()
    token = os.environ.get("EDUVERSE_EVAL_TOKEN")
    if not token:
        parser.error("Set EDUVERSE_EVAL_TOKEN for a development test account.")
    report = run(args.base_url, token, args.timeout, args.cleanup)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
