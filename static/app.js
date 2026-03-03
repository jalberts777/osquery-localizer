(function () {
  'use strict';

  const queryInput  = document.getElementById('query-input');
  const runBtn      = document.getElementById('run-btn');
  const runIcon     = document.getElementById('run-icon');
  const spinIcon    = document.getElementById('spin-icon');
  const runLabel    = document.getElementById('run-label');
  const clearBtn    = document.getElementById('clear-btn');
  const resultsArea = document.getElementById('results-area');
  const statusBadge = document.getElementById('status-badge');
  const tableList   = document.getElementById('table-list');
  const tableSearch = document.getElementById('table-search');

  let sortState = { col: null, dir: 'asc' };
  let lastRows  = [];
  let lastCols  = [];
  let allTables = [];

  // ── Status check ──────────────────────────────────────────────
  async function checkStatus() {
    const labelEl = statusBadge.querySelector('.badge-label');
    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: 'SELECT 1 AS ok;' }),
      });
      if (res.ok) {
        statusBadge.className = 'badge badge-ok';
        labelEl.textContent = 'connected';
      } else {
        const data = await res.json().catch(() => ({}));
        statusBadge.className = 'badge badge-error';
        labelEl.textContent = 'error';
        statusBadge.title = data.error || '';
      }
    } catch {
      statusBadge.className = 'badge badge-error';
      labelEl.textContent = 'offline';
    }
  }

  // ── Collapsible categories ────────────────────────────────────
  document.querySelectorAll('.category-toggle').forEach(toggle => {
    const category = toggle.closest('.category');
    // Start all open
    category.classList.add('open');

    toggle.addEventListener('click', () => {
      category.classList.toggle('open');
    });
  });

  // ── Preset buttons ────────────────────────────────────────────
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      queryInput.value = btn.dataset.query;
      runQuery();
    });
  });

  // ── Table list ────────────────────────────────────────────────
  async function loadTables() {
    try {
      const res = await fetch('/api/tables');
      if (!res.ok) return;
      const data = await res.json();
      allTables = data.tables || [];
      renderTableList(allTables);
    } catch { /* ignore */ }
  }

  function renderTableList(tables) {
    tableList.innerHTML = '';
    if (!tables.length) {
      tableList.innerHTML = '<span class="muted-label">No tables found</span>';
      return;
    }
    const frag = document.createDocumentFragment();
    tables.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'table-item';
      btn.textContent = name;
      btn.addEventListener('click', () => {
        queryInput.value = `SELECT * FROM ${name} LIMIT 50;`;
        runQuery();
      });
      frag.appendChild(btn);
    });
    tableList.appendChild(frag);
  }

  tableSearch.addEventListener('input', () => {
    const q = tableSearch.value.toLowerCase();
    renderTableList(allTables.filter(t => t.includes(q)));
  });

  // ── Run query ─────────────────────────────────────────────────
  function setRunning(running) {
    runBtn.disabled = running;
    runIcon.classList.toggle('hidden', running);
    spinIcon.classList.toggle('hidden', !running);
    runLabel.textContent = running ? 'Running…' : 'Run';
  }

  async function runQuery() {
    const sql = queryInput.value.trim();
    if (!sql) return;

    setRunning(true);
    resultsArea.innerHTML = '';
    sortState = { col: null, dir: 'asc' };
    lastRows = [];
    lastCols = [];

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        showError(data.error || 'Unknown error', data.elapsed_ms);
      } else {
        lastRows = data.rows || [];
        lastCols = lastRows.length ? Object.keys(lastRows[0]) : [];
        showResults(lastRows, lastCols, data.count, data.elapsed_ms);
      }
    } catch (err) {
      showError(String(err));
    } finally {
      setRunning(false);
    }
  }

  // ── Render helpers ────────────────────────────────────────────
  function showError(msg, elapsed) {
    resultsArea.innerHTML = `
      <div class="results-meta">
        ${elapsed != null ? `<span class="meta-time">${elapsed}ms</span>` : ''}
      </div>
      <div class="error-box">${escapeHtml(msg)}</div>
    `;
  }

  function showResults(rows, cols, count, elapsed) {
    if (!rows.length) {
      resultsArea.innerHTML = `
        <div class="results-meta">
          <span class="meta-count">0 rows</span>
          <span class="meta-time">${elapsed}ms</span>
        </div>
        <div class="empty-state">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3">
            <circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/>
          </svg>
          <p>No results returned</p>
        </div>
      `;
      return;
    }

    const metaHtml = `
      <div class="results-meta">
        <span class="meta-count">${count} row${count !== 1 ? 's' : ''}</span>
        <span class="meta-time">${elapsed}ms</span>
      </div>
    `;

    const headerCells = cols.map(c =>
      `<th data-col="${escapeHtml(c)}">${escapeHtml(c)}</th>`
    ).join('');

    resultsArea.innerHTML = `
      ${metaHtml}
      <div class="results-table-wrap">
        <table id="results-table">
          <thead><tr>${headerCells}</tr></thead>
          <tbody id="results-tbody">${buildRows(rows, cols)}</tbody>
        </table>
      </div>
    `;

    bindTableEvents();
  }

  function buildRows(rows, cols) {
    return rows.map((row, idx) =>
      `<tr data-row-idx="${idx}">${cols.map(c => {
        const val = row[c];
        if (val === null || val === undefined || val === '') {
          return `<td><span class="null-badge">null</span></td>`;
        }
        return `<td title="${escapeHtml(String(val))}">${escapeHtml(String(val))}</td>`;
      }).join('')}</tr>`
    ).join('');
  }

  function buildDetailPanel(row, cols, colspan) {
    const fields = cols.map(c => {
      const val = row[c];
      const isEmpty = val === null || val === undefined || val === '';
      return `
        <div class="detail-field">
          <span class="detail-key">${escapeHtml(c)}</span>
          <span class="detail-val${isEmpty ? ' is-null' : ''}">${isEmpty ? 'null' : escapeHtml(String(val))}</span>
        </div>
      `;
    }).join('');
    return `<tr class="detail-row"><td colspan="${colspan}"><div class="detail-panel">${fields}</div></td></tr>`;
  }

  function bindTableEvents() {
    // Sort on header click
    document.querySelectorAll('#results-table thead th').forEach(th => {
      th.addEventListener('click', () => sortByCol(th.dataset.col));
    });

    // Expand row on body click
    const tbody = document.getElementById('results-tbody');
    if (!tbody) return;

    tbody.addEventListener('click', e => {
      const tr = e.target.closest('tr[data-row-idx]');
      if (!tr) return;

      const existingDetail = tr.nextElementSibling;
      if (existingDetail && existingDetail.classList.contains('detail-row')) {
        existingDetail.remove();
        tr.classList.remove('expanded-row');
        return;
      }

      // Close any open detail panel
      document.querySelectorAll('.detail-row').forEach(r => r.remove());
      document.querySelectorAll('tr.expanded-row').forEach(r => r.classList.remove('expanded-row'));

      const idx = parseInt(tr.dataset.rowIdx, 10);
      const currentRows = getCurrentRows();
      const row = currentRows[idx];
      if (!row) return;

      tr.classList.add('expanded-row');
      tr.insertAdjacentHTML('afterend', buildDetailPanel(row, lastCols, lastCols.length));
    });
  }

  // Track current sorted rows for row expansion
  let currentSortedRows = null;
  function getCurrentRows() {
    return currentSortedRows || lastRows;
  }

  function sortByCol(col) {
    if (sortState.col === col) {
      sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
    } else {
      sortState.col = col;
      sortState.dir = 'asc';
    }

    const sorted = [...lastRows].sort((a, b) => {
      const av = a[col] ?? '';
      const bv = b[col] ?? '';
      const an = parseFloat(av), bn = parseFloat(bv);
      const cmp = (!isNaN(an) && !isNaN(bn))
        ? (an - bn)
        : String(av).localeCompare(String(bv));
      return sortState.dir === 'asc' ? cmp : -cmp;
    });

    currentSortedRows = sorted;

    const tbody = document.getElementById('results-tbody');
    if (tbody) tbody.innerHTML = buildRows(sorted, lastCols);

    document.querySelectorAll('#results-table thead th').forEach(th => {
      th.classList.remove('sort-asc', 'sort-desc');
      if (th.dataset.col === col) {
        th.classList.add(sortState.dir === 'asc' ? 'sort-asc' : 'sort-desc');
      }
    });

    bindTableEvents();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ── Controls ──────────────────────────────────────────────────
  runBtn.addEventListener('click', runQuery);

  clearBtn.addEventListener('click', () => {
    queryInput.value = '';
    resultsArea.innerHTML = `
      <div class="empty-state">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3">
          <ellipse cx="12" cy="5" rx="9" ry="3"/>
          <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/>
          <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/>
        </svg>
        <p>Run a query to explore your system</p>
      </div>
    `;
    sortState = { col: null, dir: 'asc' };
    lastRows = [];
    lastCols = [];
    currentSortedRows = null;
  });

  queryInput.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      runQuery();
    }
  });

  // ── Init ──────────────────────────────────────────────────────
  checkStatus();
  loadTables();
})();
