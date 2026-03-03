import json
import subprocess
import time
import shutil
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

OSQUERYI_PATH = shutil.which("osqueryi") or "/usr/local/bin/osqueryi"


def run_osquery(sql, timeout=30):
    try:
        result = subprocess.run(
            [OSQUERYI_PATH, "--json", sql],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        if result.returncode != 0 and result.stderr:
            return None, result.stderr.strip()
        output = result.stdout.strip()
        if not output:
            return [], None
        return json.loads(output), None
    except subprocess.TimeoutExpired:
        return None, f"Query timed out after {timeout} seconds"
    except FileNotFoundError:
        return None, f"osqueryi not found at {OSQUERYI_PATH}. Run scripts/install.sh first."
    except json.JSONDecodeError as e:
        return None, f"Failed to parse osquery output: {e}"


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/query", methods=["POST"])
def query():
    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "Missing 'sql' field"}), 400

    sql = data["sql"].strip()
    if not sql:
        return jsonify({"error": "Empty query"}), 400

    start = time.time()
    rows, error = run_osquery(sql)
    elapsed = round((time.time() - start) * 1000, 1)

    if error:
        return jsonify({"error": error, "elapsed_ms": elapsed}), 400

    return jsonify({"rows": rows, "count": len(rows), "elapsed_ms": elapsed})


@app.route("/api/tables")
def list_tables():
    rows, error = run_osquery("SELECT name FROM osquery_registry WHERE registry='table' ORDER BY name;")
    if error:
        return jsonify({"error": error}), 400
    tables = [r["name"] for r in rows]
    return jsonify({"tables": tables})


@app.route("/api/schema/<table>")
def table_schema(table):
    # Sanitize table name to alphanumeric + underscore only
    if not table.replace("_", "").isalnum():
        return jsonify({"error": "Invalid table name"}), 400
    rows, error = run_osquery(f"PRAGMA table_info({table});")
    if error:
        return jsonify({"error": error}), 400
    return jsonify({"schema": rows})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=False)
