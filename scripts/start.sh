#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> Installing Python dependencies..."
pip3 install flask --quiet

echo "==> Starting osquery web UI at http://localhost:5001 ..."
cd "$SCRIPT_DIR"
python3 app.py
