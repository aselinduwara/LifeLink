#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
export DATABASE_URL="sqlite:///lifelink-demo.db"
export SESSION_COOKIE_SECURE=false
export DEMO_MODE=true
cd backend
# Flask resolves relative SQLite URLs in its instance directory.
if [ ! -f instance/lifelink-demo.db ]; then
  ../.venv/bin/python -m flask --app app seed-demo
else
  ../.venv/bin/python -m flask --app app init-db
fi
echo "Open http://127.0.0.1:5000"
../.venv/bin/python -m flask --app app run --host=127.0.0.1 --port=5000
