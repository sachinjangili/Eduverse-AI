#!/usr/bin/env bash
# Run an isolated local portfolio demo. Requires Python 3.12+ and Node 24.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PYTHON_BIN="${PYTHON_BIN:-python3}"
cd "$ROOT/backend"
if [[ ! -x .venv/bin/python ]]; then
  "$PYTHON_BIN" -m venv .venv
fi
.venv/bin/python -m pip install -r requirements.txt
cd "$ROOT/frontend"
npm ci
npm run build
cd "$ROOT/backend"
exec .venv/bin/python -m scripts.launch_demo "$@"
