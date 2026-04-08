/**
 * problems.js – Full CRUD for the Problems page.
 *
 * Roles:
 *  admin / manager / contributor → can add & edit problems
 *  admin / manager               → can delete problems
 */

let allProblems  = [];    // master list from API
let editingId    = null;  // problem ID being edited (null = create)
let deletingId   = null;  // problem ID staged for deletion
let viewingProb  = null;  // currently viewed problem object

const CATEGORY_BADGE = {
  Practice: 'badge bg-secondary',
  Novice:   'badge bg-info text-dark',
  Advanced: 'badge bg-danger',
};

const LANG_ICON = { Java: '☕', 'C++': '⚡', Python: '🐍' };

// ── INIT ──────────────────────────────────────────────────────
async function initProblems() {
  // Hide "Add Problem" button if user has no write access
  if (!canWrite('problems')) {
    const btn = document.getElementById('btn-add-problem');
    if (btn) btn.style.display = 'none';
  }
  await loadProblems();

  // Live search + filter
  document.getElementById('search-input').addEventListener('input', renderTable);
  document.getElementById('filter-category').addEventListener('change', renderTable);
}

// ── LOAD ──────────────────────────────────────────────────────
async function loadProblems() {
  try {
    allProblems = await Problems.list();
    renderTable();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Failed to load problems: ' + err.message);
  }
}

// ── RENDER TABLE ──────────────────────────────────────────────
function renderTable() {
  const q        = document.getElementById('search-input').value.toLowerCase();
  const category = document.getElementById('filter-category').value;
  const tbody    = document.getElementById('problems-body');
  const session  = getSession();

  const filtered = allProblems.filter(p => {
    const matchQ = !q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
    const matchC = !category || p.category === category;
    return matchQ && matchC;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-5">No problems found.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map((p, i) => {
    const canEdit   = canWrite('problems');
    const canDelete = session && ['admin', 'manager'].includes(session.role);

    return `
    <tr>
      <td class="text-muted">${i + 1}</td>
      <td>
        <a href="#" class="fw-semibold text-decoration-none text-primary" onclick="viewProblem(${p.id}); return false;">
          ${escHtml(p.title)}
        </a>
      </td>
      <td><span class="${CATEGORY_BADGE[p.category] || 'badge bg-secondary'}">${escHtml(p.category)}</span></td>
      <td>${p.solution_language ? `${LANG_ICON[p.solution_language] || ''} ${escHtml(p.solution_language)}` : '<span class="text-muted">—</span>'}</td>
      <td class="text-muted small">${escHtml(p.added_by || '—')}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-primary" onclick="viewProblem(${p.id})">
            <i class="bi bi-eye"></i>
          </button>
          ${canEdit ? `<button class="btn btn-sm btn-outline-warning" onclick="openProblemModal(${p.id})">
            <i class="bi bi-pencil"></i>
          </button>` : ''}
          ${canDelete ? `<button class="btn btn-sm btn-outline-danger" onclick="stageProblemDelete(${p.id}, '${escHtml(p.title)}')">
            <i class="bi bi-trash"></i>
          </button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ── OPEN ADD / EDIT MODAL ─────────────────────────────────────
async function openProblemModal(id = null) {
  editingId = id;
  const label = document.getElementById('problemModalLabel');

  // Reset form
  document.getElementById('problem-form').reset();
  document.getElementById('existing-file-link').classList.add('d-none');

  if (id) {
    label.textContent = 'Edit Problem';
    try {
      const p = await Problems.get(id);
      document.getElementById('problem-id').value          = p.id;
      document.getElementById('prob-title').value          = p.title || '';
      document.getElementById('prob-category').value       = p.category || '';
      document.getElementById('prob-description').value    = p.description || '';
      document.getElementById('prob-input').value          = p.input || '';
      document.getElementById('prob-output').value         = p.output || '';
      document.getElementById('prob-testdata').value       = p.test_data || '';
      document.getElementById('prob-language').value       = p.solution_language || '';

      if (p.solution_file_url) {
        const anchor = document.getElementById('existing-file-anchor');
        anchor.href = p.solution_file_url;
        anchor.textContent = p.solution_file_name || 'Download';
        document.getElementById('existing-file-link').classList.remove('d-none');
      }
    } catch (err) {
      showAlert('problems-alert', 'danger', 'Could not load problem: ' + err.message);
      bootstrap.Modal.getInstance(document.getElementById('problemModal'))?.hide();
    }
  } else {
    label.textContent = 'Add Problem';
    document.getElementById('problem-id').value = '';
  }
}

// ── SAVE (create or update) ───────────────────────────────────
async function saveProblem() {
  const title    = document.getElementById('prob-title').value.trim();
  const category = document.getElementById('prob-category').value;
  const desc     = document.getElementById('prob-description').value.trim();
  const input    = document.getElementById('prob-input').value.trim();
  const output   = document.getElementById('prob-output').value.trim();

  if (!title || !category || !desc || !input || !output) {
    showAlert('problems-alert', 'warning', 'Please fill in all required fields (Title, Category, Description, Input, Output).');
    return;
  }

  const formData = new FormData();
  formData.append('title',             title);
  formData.append('category',          category);
  formData.append('description',       desc);
  formData.append('input',             input);
  formData.append('output',            output);
  formData.append('test_data',         document.getElementById('prob-testdata').value);
  formData.append('solution_language', document.getElementById('prob-language').value);

  const fileInput = document.getElementById('prob-solution-file');
  if (fileInput.files.length) {
    formData.append('solution_file', fileInput.files[0]);
  }

  const spinner = document.getElementById('save-problem-spinner');
  const btn     = document.getElementById('save-problem-btn');
  spinner.classList.remove('d-none');
  btn.disabled = true;

  try {
    if (editingId) {
      await Problems.update(editingId, formData);
      showAlert('problems-alert', 'success', 'Problem updated successfully.');
    } else {
      await Problems.create(formData);
      showAlert('problems-alert', 'success', 'Problem added successfully.');
    }
    bootstrap.Modal.getInstance(document.getElementById('problemModal')).hide();
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
    btn.disabled = false;
  }
}

// ── VIEW PROBLEM ──────────────────────────────────────────────
async function viewProblem(id) {
  try {
    viewingProb = await Problems.get(id);
    const p = viewingProb;

    document.getElementById('view-prob-title').textContent = p.title;

    document.getElementById('view-prob-body').innerHTML = `
      <div class="mb-3">
        <span class="${CATEGORY_BADGE[p.category] || 'badge bg-secondary'} me-2">${escHtml(p.category)}</span>
        ${p.solution_language ? `<span class="badge bg-light text-dark border">${LANG_ICON[p.solution_language] || ''} ${escHtml(p.solution_language)}</span>` : ''}
      </div>

      <div class="mb-4">
        <div class="prob-section-label">Description</div>
        <div>${escHtml(p.description)}</div>
      </div>

      <div class="row g-4 mb-4">
        <div class="col-md-6">
          <div class="prob-section-label">Input</div>
          <div class="prob-code-block">${escHtml(p.input)}</div>
        </div>
        <div class="col-md-6">
          <div class="prob-section-label">Output</div>
          <div class="prob-code-block">${escHtml(p.output)}</div>
        </div>
      </div>

      ${p.test_data ? `
      <div class="mb-4">
        <div class="prob-section-label">Test Data</div>
        <div class="prob-code-block">${escHtml(p.test_data)}</div>
      </div>` : ''}

      ${p.solution_file_url ? `
      <div class="mb-2">
        <div class="prob-section-label">Solution File</div>
        <a href="${p.solution_file_url}" class="btn btn-sm btn-outline-primary" target="_blank">
          <i class="bi bi-download me-1"></i> Download ${escHtml(p.solution_file_name || 'Solution')}
        </a>
      </div>` : ''}
    `;

    // Show/hide edit button based on role
    document.getElementById('view-edit-btn').style.display = canWrite('problems') ? '' : 'none';

    new bootstrap.Modal(document.getElementById('viewProblemModal')).show();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Could not load problem: ' + err.message);
  }
}

function editFromView() {
  bootstrap.Modal.getInstance(document.getElementById('viewProblemModal')).hide();
  setTimeout(() => openProblemModal(viewingProb.id), 300);
  new bootstrap.Modal(document.getElementById('problemModal')).show();
}

// ── DELETE ────────────────────────────────────────────────────
function stageProblemDelete(id, title) {
  deletingId = id;
  document.getElementById('delete-problem-name').textContent = title;
  new bootstrap.Modal(document.getElementById('deleteModal')).show();
}

async function confirmDelete() {
  const spinner = document.getElementById('delete-spinner');
  const btn     = document.getElementById('confirm-delete-btn');
  spinner.classList.remove('d-none');
  btn.disabled = true;

  try {
    await Problems.remove(deletingId);
    bootstrap.Modal.getInstance(document.getElementById('deleteModal')).hide();
    showAlert('problems-alert', 'success', 'Problem deleted.');
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Delete failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
    btn.disabled = false;
  }
}

// ── HELPERS ───────────────────────────────────────────────────
function showAlert(id, type, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.classList.remove('d-none');
  setTimeout(() => el.classList.add('d-none'), 5000);
}

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

// Start
initProblems();
