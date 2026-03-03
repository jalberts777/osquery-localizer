# osquery Explorer

A lightweight local web UI for running [osquery](https://osquery.io/) SQL queries against your macOS system. Instead of using the `osqueryi` shell directly, osquery Explorer gives you a browser-based interface with a query editor, pre-built quick queries, a browsable table list, and a live results grid.

## Features

- **SQL query editor** — write and run any osquery SQL query with `Cmd+Enter` or the Run button
- **Quick queries sidebar** — organized presets for common tasks across System, Processes, Network, Users & Groups, Security, and Hardware categories
- **Table browser** — searchable list of all available osquery tables; click any table to auto-populate a `SELECT *` query with schema preview
- **Results grid** — paginated, scrollable results table with row count and query execution time
- **osquery status indicator** — live badge in the nav showing whether `osqueryi` is reachable

## Requirements

- macOS (osquery is macOS-only in this setup)
- Python 3
- osquery 5.x (`osqueryi` must be on your PATH or at `/usr/local/bin/osqueryi`)

## Setup

**1. Install osquery** (skip if already installed):

```bash
bash scripts/install.sh
```

This downloads and installs osquery 5.13.1 via the official macOS `.pkg`.

**2. Start the server:**

```bash
bash scripts/start.sh
```

This installs Flask, then starts the app at `http://localhost:5001`.

## Manual start

```bash
pip3 install flask
python3 app.py
```

## API

The Flask backend exposes three endpoints:

| Endpoint | Method | Description |
|---|---|---|
| `GET /` | GET | Serves the web UI |
| `POST /api/query` | POST | Runs a SQL query; body: `{"sql": "..."}` |
| `GET /api/tables` | GET | Lists all available osquery tables |
| `GET /api/schema/<table>` | GET | Returns column schema for a given table |

## Project structure

```
app.py               # Flask backend
requirements.txt     # Python dependencies (flask)
scripts/
  install.sh         # Downloads and installs osquery
  start.sh           # Installs deps and starts the server
templates/
  index.html         # Single-page web UI
static/
  style.css          # UI styles
  app.js             # Frontend logic
osquery-config/      # Optional osquery configuration files
```
