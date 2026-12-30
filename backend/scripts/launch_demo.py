"""Start a disposable, localhost-only Eduverse demo with a synthetic document."""
import argparse
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile
import time

import httpx

from scripts.evaluate_tutor import run


def verify_port_available(port: int) -> None:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", port))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8010)
    parser.add_argument("--verify-only", action="store_true",
                        help="Run live checks and exit without keeping the demo open.")
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("Choose a port between 1024 and 65535.")
    verify_port_available(args.port)

    backend_dir = Path(__file__).resolve().parents[1]
    dist = backend_dir.parent / "frontend" / "dist"
    if not (dist / "index.html").exists():
        parser.error("Build the frontend first: cd frontend && npm ci && npm run build")

    base = f"http://127.0.0.1:{args.port}"
    with tempfile.TemporaryDirectory(prefix="eduverse-demo-") as tmp:
        data_dir = Path(tmp)
        # Never use the user's existing DB or their configured paid services.
        environment = os.environ.copy()
        environment.update({
            "APP_ENV": "production",
            "DEBUG": "false",
            "SECRET_KEY": secrets.token_urlsafe(48),
            "DATABASE_URL": f"sqlite:///{data_dir / 'demo.sqlite'}",
            "STORAGE_DIR": str(data_dir / "storage"),
            "OPENAI_API_KEY": "",
            "GEMINI_API_KEY": "",
            "ANTHROPIC_API_KEY": "",
            "NO_PROXY": "127.0.0.1,localhost",
        })
        with (data_dir / "server.log").open("w") as log:
            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "app.main:app", "--host",
                 "127.0.0.1", "--port", str(args.port)],
                cwd=backend_dir, env=environment, stdout=log, stderr=subprocess.STDOUT,
            )
            try:
                with httpx.Client(base_url=base, timeout=30, trust_env=False) as client:
                    for _ in range(90):
                        if proc.poll() is not None:
                            raise RuntimeError("Local demo server exited before startup.")
                        try:
                            health = client.get("/api/v1/health", timeout=1)
                            if health.status_code == 200:
                                break
                        except httpx.HTTPError:
                            pass
                        time.sleep(0.5)
                    else:
                        raise TimeoutError("Local demo server did not start.")

                    frontend = client.get("/")
                    frontend.raise_for_status()
                    if "text/html" not in frontend.headers.get("content-type", ""):
                        raise RuntimeError("Built frontend was not served.")
                    from html.parser import HTMLParser

                    class ScriptParser(HTMLParser):
                        def __init__(self):
                            super().__init__()
                            self.scripts = []
                        def handle_starttag(self, tag, attrs):
                            values = dict(attrs)
                            if tag == "script" and values.get("src", "").startswith("/assets/"):
                                self.scripts.append(values["src"])

                    html = ScriptParser()
                    html.feed(frontend.text)
                    if not html.scripts or any(client.get(src).status_code != 200 for src in html.scripts):
                        raise RuntimeError("Frontend JavaScript assets could not be loaded.")
                    if client.get("/api/v1/nonexistent-route").status_code != 404:
                        raise RuntimeError("Unknown API requests must return 404.")

                    email = f"demo-{secrets.token_hex(4)}@example.com"
                    password = secrets.token_urlsafe(18)
                    registration = client.post("/api/v1/auth/register", json={
                        "email": email,
                        "password": password,
                        "full_name": "Eduverse Demo Learner",
                        "role": "student",
                    })
                    registration.raise_for_status()
                    token = registration.json()["access_token"]
                    result = run(base, token, 120, False)
                    doc_id = result["synthetic_document_id"]
                    headers = {"Authorization": f"Bearer {token}"}
                    structure = client.get(f"/api/v1/documents/{doc_id}/structure", headers=headers)
                    structure.raise_for_status()
                    pages = structure.json()["pages"]
                    if len(pages) != 2:
                        raise RuntimeError("Expected two synthetic pages.")
                    preview_key = pages[0].get("preview_storage_key")
                    preview = client.get(f"/api/v1/documents/{doc_id}/rendered-image", params={"key": preview_key}, headers=headers) if preview_key else None
                    if preview is None or preview.status_code != 200 or not preview.headers.get("content-type", "").startswith("image/"):
                        raise RuntimeError("A first-start document preview was unavailable.")

                    if client.get(f"/api/v1/documents/{doc_id}/rendered-image", params={"key": preview_key}).status_code not in (401, 403):
                        raise RuntimeError("Private preview accepted an unauthenticated request.")
                    if client.get("/storage/" + preview_key).status_code != 404:
                        raise RuntimeError("Legacy public preview path remains accessible.")

                    # Do not expose the access token or internal identifiers.
                    result.pop("synthetic_document_id", None)
                    result["frontend_served"] = True
                    result["preview_served"] = True
                    result["unknown_api_returns_404"] = True
                    print(json.dumps(result, indent=2), flush=True)
                    if result["answered_indicators"] != 3 or result["deferred_indicators"] != 2:
                        raise RuntimeError("The synthetic grounding check did not pass all five cases.")

                    if not args.verify_only:
                        print("\nDisposable local demo only (Ctrl+C stops it and clears demo data).", flush=True)
                        print("Open:", base + "/login", flush=True)
                        print("Demo email:", email, flush=True)
                        print("Demo password:", password, flush=True)
                        proc.wait()
            except KeyboardInterrupt:
                pass
            finally:
                if proc.poll() is None:
                    proc.terminate()
                    try:
                        proc.wait(timeout=8)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                        proc.wait()


if __name__ == "__main__":
    main()
