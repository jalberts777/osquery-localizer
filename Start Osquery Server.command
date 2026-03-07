#!/bin/bash
# Double-click this file in Finder to start the osquery-localizer server.

# Change to the directory containing this file (project root)
cd "$(dirname "$0")"

echo "========================================"
echo "  osquery-localizer"
echo "  Starting server at http://localhost:5001"
echo "========================================"
echo ""

bash scripts/start.sh
