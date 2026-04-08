/**
 * competitions.js – Full CRUD for the Competitions page.
 *
 * Roles:
 *   admin / manager → create, edit, delete competitions
 *   contributor     → read only
 */

let allCompetitions = [];
let allProblems     = [];
let editingCompId   = null;
let deletingCompId  = null;
let viewingComp     = null;

// ── INIT ──────────────────────────────────────────────────────
async function initCompetitions() {
  const session = getSession();
  const canManage = session && ['admin', 'manager'].includes(session.role);

  if (!canManage) {
    document.getElementById('btn-add-competition').style.display = 'none';
  }

  await Promise.all([loadCompetitions(), loadAllProblems()]);
}

async function loadCompetitions() {
  try {
    allCompetitions = await Competitions.list();
    renderCompetitionGrid();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Failed to load competitions: ' + err.message);
  }
}

async function loadAllProblems() {
  try {
    allProblems = await Problems.list();
  } catch { allProblems = []; }
}

// ── RENDER CARDS ──────────────────────────────────────────────
function renderCompetitionGrid() {
  const grid = document.getElementById('competitions-grid');
  const session = getSession();
  const canManage = session && ['admin', 'manager'].includes(session.role);

  if (!allCompetitions.length) {
    grid.innerHTML = `
      <div class="col-12 text-center py-5 text-muted">
        <i class="bi bi-trophy fs-1 d-block mb-2"></i>
        No competitions yet. Click <strong>New Competition</strong> to get started.
      </div>`;
    return;
  }

  // Sort newest first
  const sorted = [...allCompetitions].sort((a, b) => b.year - a.year);

  grid.innerHTML = sorted.map(c => `
    <div class="col-sm-6 col-xl-4">
      <div class="card comp-card shadow-sm h-100">
        <div class="card-body">
          <div class="d-flex align-items-start justify-content-between mb-2">
            <div class="comp-year-badge">${c.year}</div>
            <span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'}">${c.status}</span>
          </div>
          <div class="d-flex gap-3 text-muted small mb-3">
            <span><i class="bi bi-person-arms-up me-1 text-primary"></i>${c.novice_count ?? 0} Novice</span>
            <span><i class="bi bi-lightning me-1 text-danger"></i>${c.advanced_count ?? 0} Advanced</span>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <button class="btn btn-sm btn-outline-primary" onclick="viewCompetition(${c.id})">
              <i class="bi bi-eye me-1"></i>View
            </button>
            ${canManage ? `
            <button class="btn btn-sm btn-outline-warning" onclick="openCompModal(${c.id})">
              <i class="bi bi-pencil me-1"></i>Edit
            </button>
            <button class="btn btn-sm btn-outline-danger" onclick="stageCompDelete(${c.id}, ${c.year})">
              <i class="bi bi-trash"></i>
            </button>` : ''}
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

// ── OPEN CREATE / EDIT MODAL ──────────────────────────────────
async function openCompModal(id = null) {
  editingCompId = id;
  document.getElementById('compModalLabel').textContent = id ? 'Edit Competition' : 'New Competition';
  document.getElementById('comp-form').reset();

  // Populate problem checkboxes
  populateProblemLists([], []);

  if (id) {
    try {
      const comp = await Competitions.get(id);
      document.getElementById('comp-id').value     = comp.id;
      document.getElementById('comp-year').value   = comp.year;
      document.getElementById('comp-status').value = comp.status;

      const noviceIds   = (comp.problems || []).filter(p => p.division === 'Novice').map(p => p.id);
      const advancedIds = (comp.problems || []).filter(p => p.division === 'Advanced').map(p => p.id);
      populateProblemLists(noviceIds, advancedIds);
    } catch (err) {
      showAlert('competitions-alert', 'danger', 'Could not load competition: ' + err.message);
      return;
    }
  }
}

/** Render checkbox lists for problem assignment */
function populateProblemLists(selectedNovice = [], selectedAdvanced = []) {
  const noviceEl   = document.getElementById('novice-problem-list');
  const advancedEl = document.getElementById('advanced-problem-list');

  if (!allProblems.length) {
    noviceEl.innerHTML = advancedEl.innerHTML = '<div class="text-muted small">No problems available.</div>';
    return;
  }

  const noviceEligible   = allProblems.filter(p => ['Practice', 'Novice'].includes(p.category));
  const advancedEligible = allProblems.filter(p => ['Practice', 'Advanced'].includes(p.category));

  noviceEl.innerHTML = noviceEligible.map(p => `
    <div class="form-check">
      <input class="form-check-input" type="checkbox" id="nov-${p.id}" value="${p.id}"
        ${selectedNovice.includes(p.id) ? 'checked' : ''}>
      <label class="form-check-label small" for="nov-${p.id}">${escHtml(p.title)}</label>
    </div>
  `).join('') || '<div class="text-muted small">No Novice/Practice problems.</div>';

  advancedEl.innerHTML = advancedEligible.map(p => `
    <div class="form-check">
      <input class="form-check-input" type="checkbox" id="adv-${p.id}" value="${p.id}"
        ${selectedAdvanced.includes(p.id) ? 'checked' : ''}>
      <label class="form-check-label small" for="adv-${p.id}">${escHtml(p.title)}</label>
    </div>
  `).join('') || '<div class="text-muted small">No Advanced/Practice problems.</div>';
}

// ── SAVE COMPETITION ──────────────────────────────────────────
async function saveCompetition() {
  const year   = parseInt(document.getElementById('comp-year').value);
  const status = document.getElementById('comp-status').value;

  if (!year || year < 2000 || year > 2100) {
    showAlert('competitions-alert', 'warning', 'Please enter a valid year.');
    return;
  }

  // Collect selected problem IDs
  const noviceIds   = [...document.querySelectorAll('#novice-problem-list input:checked')].map(el => parseInt(el.value));
  const advancedIds = [...document.querySelectorAll('#advanced-problem-list input:checked')].map(el => parseInt(el.value));

  const spinner = document.getElementById('save-comp-spinner');
  spinner.classList.remove('d-none');

  try {
    const payload = { year, status, novice_problem_ids: noviceIds, advanced_problem_ids: advancedIds };

    if (editingCompId) {
      await Competitions.update(editingCompId, payload);
      showAlert('competitions-alert', 'success', `Competition ${year} updated.`);
    } else {
      await Competitions.create(payload);
      showAlert('competitions-alert', 'success', `Competition ${year} created.`);
    }

    bootstrap.Modal.getInstance(document.getElementById('compModal')).hide();
    await loadCompetitions();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
  }
}

// ── VIEW COMPETITION ──────────────────────────────────────────
async function viewCompetition(id) {
  try {
    viewingComp = await Competitions.get(id);
    const c = viewingComp;

    document.getElementById('view-comp-title').textContent = `${c.year} Programming Competition`;

    const novice   = (c.problems || []).filter(p => p.division === 'Novice');
    const advanced = (c.problems || []).filter(p => p.division === 'Advanced');

    const renderList = (problems) => problems.length
      ? problems.map((p, i) => `
          <div class="border rounded p-3 mb-2">
            <div class="d-flex justify-content-between align-items-center">
              <strong>${i + 1}. ${escHtml(p.title)}</strong>
              <span class="badge bg-light text-dark border">${escHtml(p.category)}</span>
            </div>
            ${p.description ? `<div class="text-muted small mt-1">${escHtml(p.description.substring(0, 150))}…</div>` : ''}
          </div>`).join('')
      : '<div class="text-muted small">No problems assigned.</div>';

    document.getElementById('view-comp-body').innerHTML = `
      <div class="mb-2">
        <span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'} me-2">${c.status}</span>
      </div>
      <div class="row g-4 mt-1">
        <div class="col-md-6">
          <h6 class="fw-bold text-primary"><i class="bi bi-person-arms-up me-1"></i>Novice (${novice.length})</h6>
          ${renderList(novice)}
        </div>
        <div class="col-md-6">
          <h6 class="fw-bold text-danger"><i class="bi bi-lightning me-1"></i>Advanced (${advanced.length})</h6>
          ${renderList(advanced)}
        </div>
      </div>`;

    const session = getSession();
    document.getElementById('comp-edit-btn').style.display =
      (session && ['admin', 'manager'].includes(session.role)) ? '' : 'none';

    new bootstrap.Modal(document.getElementById('viewCompModal')).show();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Could not load competition: ' + err.message);
  }
}

function editCompetitionFromView() {
  bootstrap.Modal.getInstance(document.getElementById('viewCompModal')).hide();
  setTimeout(() => { openCompModal(viewingComp.id); new bootstrap.Modal(document.getElementById('compModal')).show(); }, 300);
}

/** Simple print-to-PDF — opens a new window with just that division's problems */
function printCompetition(division) {
  if (!viewingComp) return;
  const c = viewingComp;
  const problems = (c.problems || []).filter(p => p.division === division);

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head><title>${c.year} ${division} Competition</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 40px; }
      h1 { text-align: center; }
      .problem { page-break-after: always; padding: 20px 0; }
      .label { font-size: 0.75rem; text-transform: uppercase; color: #666; font-weight: 600; margin-top: 16px; }
      pre { background: #f5f5f5; padding: 12px; border-radius: 4px; white-space: pre-wrap; }
    </style></head><body>
    <h1>${c.year} ${division} Programming Competition</h1>`);

  problems.forEach((p, i) => {
    win.document.write(`
      <div class="problem">
        <h2>Problem ${i + 1}: ${escHtml(p.title)}</h2>
        <div class="label">Description</div><p>${escHtml(p.description)}</p>
        <div class="label">Input</div><pre>${escHtml(p.input)}</pre>
        <div class="label">Output</div><pre>${escHtml(p.output)}</pre>
        ${p.test_data ? `<div class="label">Test Data</div><pre>${escHtml(p.test_data)}</pre>` : ''}
      </div>`);
  });

  win.document.write('</body></html>');
  win.document.close();
  win.print();
}

// ── DELETE ────────────────────────────────────────────────────
function stageCompDelete(id, year) {
  deletingCompId = id;
  document.getElementById('delete-comp-name').textContent = `${year} Competition`;
  new bootstrap.Modal(document.getElementById('deleteCompModal')).show();
}

async function confirmDeleteComp() {
  try {
    await Competitions.remove(deletingCompId);
    bootstrap.Modal.getInstance(document.getElementById('deleteCompModal')).hide();
    showAlert('competitions-alert', 'success', 'Competition deleted.');
    await loadCompetitions();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Delete failed: ' + err.message);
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

initCompetitions();
