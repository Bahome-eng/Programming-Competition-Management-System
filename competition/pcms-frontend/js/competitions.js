let allCompetitions = [];
let allProblems     = [];
let editingCompId   = null;
let deletingCompId  = null;
let viewingComp     = null;

let pickerCompId       = null;
let pickerPracticeIds  = new Set();
let pickerNoviceIds    = new Set();
let pickerAdvancedIds  = new Set();
let pickerActiveTab    = 'practice';
let pickerFilteredList = [];

function getActiveTabSet() {
  if (pickerActiveTab === 'novice')   return pickerNoviceIds;
  if (pickerActiveTab === 'advanced') return pickerAdvancedIds;
  return pickerPracticeIds;
}

async function initCompetitions() {
  const session = getSession();
  if (!session || session.role === 'contributor') {
    document.getElementById('access-denied').classList.remove('d-none');
    document.getElementById('competitions-section').style.display = 'none';
    return;
  }
  const canManage = ['admin', 'manager'].includes(session.role);
  if (!canManage) {
    const btn = document.getElementById('btn-add-competition');
    if (btn) btn.style.display = 'none';
  }
  await Promise.all([loadCompetitions(), loadAllProblems()]);
  const search = document.getElementById('picker-search');
  const fdiff  = document.getElementById('picker-filter-difficulty');
  const fcat   = document.getElementById('picker-filter-category');
  const fstat  = document.getElementById('picker-filter-status');
  const fsort  = document.getElementById('picker-sort');
  if (search) search.addEventListener('input',  renderPickerList);
  if (fdiff)  fdiff.addEventListener('change',  renderPickerList);
  if (fcat)   fcat.addEventListener('change',   renderPickerList);
  if (fstat)  fstat.addEventListener('change',  renderPickerList);
  if (fsort)  fsort.addEventListener('change',  renderPickerList);
  prefetchAll();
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
    allProblems = await Problems.list('active');
  } catch (err) {
    allProblems = [];
    showAlert('competitions-alert', 'danger', 'Could not load problems list: ' + err.message);
  }
}

function populatePickerCategoryFilter() {
  const sel = document.getElementById('picker-filter-category');
  if (!sel) return;
  const categories = [...new Set(allProblems.map(p => p.category).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">All Categories</option>' +
    categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
}

function renderCompetitionGrid() {
  const grid = document.getElementById('competitions-grid');
  const session = getSession();
  const canManage = session && ['admin', 'manager'].includes(session.role);
  if (!allCompetitions.length) {
    grid.innerHTML = '<div class="col-12 text-center py-5 text-muted"><i class="bi bi-trophy fs-1 d-block mb-2"></i>No competitions yet. Click <strong>New Competition</strong> to get started.</div>';
    return;
  }
  const sorted = [...allCompetitions].sort((a, b) => b.year - a.year);
  grid.innerHTML = sorted.map(c => `
    <div class="col-sm-6 col-xl-4">
      <div class="card comp-card h-100">
        <div class="card-body">
          <div class="d-flex align-items-start justify-content-between mb-2">
            <div>
              <div class="fw-semibold">${escHtml(c.name || c.year + ' Competition')}</div>
              <div class="text-muted" style="font-size:0.75rem;">${c.year}</div>
            </div>
            <span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'}">${c.status}</span>
          </div>
          <div class="d-flex flex-wrap gap-3 text-muted small mb-3">
            <span><i class="bi bi-star me-1" style="color:var(--text-faint);"></i>${c.practice_count ?? 0} Practice</span>
            <span><i class="bi bi-person-arms-up me-1 text-primary"></i>${c.novice_count ?? 0} Novice</span>
            <span><i class="bi bi-lightning me-1 text-danger"></i>${c.advanced_count ?? 0} Advanced</span>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <button class="btn btn-sm btn-outline-primary" onclick="viewCompetition(${c.id})" title="View"><i class="bi bi-eye"></i></button>
            ${canManage ? `
            <button class="btn btn-sm btn-outline-success" onclick="openProblemPicker(${c.id})" title="Assign problems"><i class="bi bi-collection me-1"></i>Problems</button>
            <button class="btn btn-sm btn-outline-warning" onclick="openCompModalFromGrid(${c.id})" title="Edit"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm btn-outline-danger" onclick="stageCompDelete(${c.id})" title="Delete"><i class="bi bi-trash"></i></button>` : ''}
          </div>
        </div>
      </div>
    </div>`).join('');
}

async function openCompModal(id = null) {
  editingCompId = id;
  document.getElementById('compModalLabel').textContent = id ? 'Edit Competition' : 'New Competition';
  document.getElementById('comp-form').reset();
  if (id) {
    try {
      const comp = await Competitions.get(id);
      document.getElementById('comp-id').value     = comp.id;
      document.getElementById('comp-name').value   = comp.name || '';
      document.getElementById('comp-year').value   = comp.year;
      document.getElementById('comp-status').value = comp.status;
    } catch (err) {
      showAlert('competitions-alert', 'danger', 'Could not load competition: ' + err.message);
    }
  }
}

async function openCompModalFromGrid(id) {
  await openCompModal(id);
  bootstrap.Modal.getOrCreateInstance(document.getElementById('compModal')).show();
}

async function saveCompetition() {
  const name   = (document.getElementById('comp-name').value || '').trim();
  const year   = parseInt(document.getElementById('comp-year').value);
  const status = document.getElementById('comp-status').value;
  if (!year || year < 2000 || year > 2100) {
    showAlert('competitions-alert', 'warning', 'Please enter a valid year.');
    return;
  }
  const spinner = document.getElementById('save-comp-spinner');
  spinner.classList.remove('d-none');
  try {
    const displayName = name || `${year} Competition`;
    const payload = { year, status, name };
    if (editingCompId) {
      await Competitions.update(editingCompId, payload);
      showAlert('competitions-alert', 'success', `"${displayName}" updated.`);
    } else {
      await Competitions.create(payload);
      showAlert('competitions-alert', 'success', `"${displayName}" created.`);
    }
    bootstrap.Modal.getInstance(document.getElementById('compModal')).hide();
    await loadCompetitions();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
  }
}

async function openProblemPicker(compId) {
  pickerCompId = compId;
  await loadAllProblems();
  let comp;
  try {
    comp = await Competitions.get(compId);
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Could not load competition: ' + err.message);
    return;
  }
  pickerPracticeIds = new Set((comp.practice_problems || []).map(p => p.id));
  pickerNoviceIds   = new Set((comp.novice_problems   || []).map(p => p.id));
  pickerAdvancedIds = new Set((comp.advanced_problems || []).map(p => p.id));
  document.getElementById('picker-comp-label').textContent = comp.name || `${comp.year} Competition`;
  document.getElementById('picker-filter-difficulty').value = '';
  document.getElementById('picker-filter-status').value = '';
  populatePickerCategoryFilter();
  switchPickerTab('practice');
  bootstrap.Modal.getOrCreateInstance(document.getElementById('problemPickerModal')).show();
}

function switchPickerTab(tab) {
  pickerActiveTab = tab;
  document.querySelectorAll('#picker-tabs .nav-link').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.getElementById('picker-search').value = '';
  document.getElementById('picker-filter-difficulty').value = '';
  document.getElementById('picker-filter-category').value = '';
  document.getElementById('picker-filter-status').value = '';
  document.getElementById('picker-sort').value = 'az';
  renderPickerList();
}

function renderPickerList() {
  const q           = (document.getElementById('picker-search').value || '').toLowerCase();
  const difficulty  = document.getElementById('picker-filter-difficulty').value;
  const category    = document.getElementById('picker-filter-category').value;
  const inOut       = document.getElementById('picker-filter-status').value;
  const selectedIds = getActiveTabSet();
  const list        = document.getElementById('picker-list');
  if (!allProblems.length) {
    list.innerHTML = '<div class="text-center text-muted py-5">No problems exist yet. Add some on the Problems page first.</div>';
    document.getElementById('picker-count').textContent = '';
    pickerFilteredList = [];
    return;
  }
  const sort = document.getElementById('picker-sort').value;

  const filtered = allProblems.filter(p => {
    if (q && !(p.title || '').toLowerCase().includes(q)) return false;
    if (difficulty && p.difficulty !== difficulty) return false;
    if (category && p.category !== category) return false;
    const isIn = selectedIds.has(p.id);
    if (inOut === 'in'  && !isIn) return false;
    if (inOut === 'out' &&  isIn) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === 'za')     return (b.title || '').localeCompare(a.title || '');
    if (sort === 'newest') return b.id - a.id;
    if (sort === 'oldest') return a.id - b.id;
    return (a.title || '').localeCompare(b.title || ''); // default: az
  });

  pickerFilteredList = filtered;
  const DIFFBADGE = { practice: 'bg-success', novice: 'bg-warning text-dark', expert: 'bg-danger' };
  if (!filtered.length) {
    list.innerHTML = '<div class="text-center text-muted py-4">No problems match.</div>';
  } else {
    list.innerHTML = filtered.map(p => `
      <label class="d-flex align-items-center gap-3 p-2 mb-1 rounded problem-assign-box" style="cursor:pointer;">
        <input type="checkbox" class="form-check-input picker-chk m-0" data-id="${p.id}" ${selectedIds.has(p.id) ? 'checked' : ''} onchange="togglePickerItem(${p.id}, this.checked)"/>
        <div class="flex-grow-1">
          <div class="fw-semibold">${escHtml(p.title)}</div>
          ${p.description ? `<div class="small text-muted">${escHtml((p.description || '').substring(0, 90))}${(p.description || '').length > 90 ? '...' : ''}</div>` : ''}
        </div>
        ${p.difficulty ? `<span class="badge ${DIFFBADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : '<span class="badge bg-secondary">—</span>'}
      </label>`).join('');
  }
  updatePickerCounts();
}

function updatePickerCounts() {
  const selectedIds = getActiveTabSet();
  document.getElementById('picker-count').textContent =
    `Showing ${pickerFilteredList.length} of ${allProblems.length} problems — ${selectedIds.size} selected in this tab`;
  document.getElementById('tab-count-practice').textContent = pickerPracticeIds.size;
  document.getElementById('tab-count-novice').textContent   = pickerNoviceIds.size;
  document.getElementById('tab-count-advanced').textContent = pickerAdvancedIds.size;
}

function togglePickerItem(id, checked) {
  const selectedIds = getActiveTabSet();
  if (checked) selectedIds.add(id);
  else         selectedIds.delete(id);
  updatePickerCounts();
}

function pickerBulk(select) {
  const selectedIds = getActiveTabSet();
  pickerFilteredList.forEach(p => {
    if (select) selectedIds.add(p.id);
    else        selectedIds.delete(p.id);
  });
  renderPickerList();
}

async function applyProblemPicker() {
  if (pickerCompId == null) return;
  const spinner = document.getElementById('picker-save-spinner');
  spinner.classList.remove('d-none');
  try {
    const existing = await Competitions.get(pickerCompId);
    await Competitions.update(pickerCompId, {
      year:   existing.year,
      status: existing.status,
      practice_problem_ids: [...pickerPracticeIds],
      novice_problem_ids:   [...pickerNoviceIds],
      advanced_problem_ids: [...pickerAdvancedIds],
    });
    bootstrap.Modal.getInstance(document.getElementById('problemPickerModal')).hide();
    showAlert('competitions-alert', 'success', 'Problem assignments saved.');
    await loadCompetitions();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
  }
}

async function viewCompetition(id) {
  try {
    viewingComp = await Competitions.get(id);
    const c = viewingComp;
    document.getElementById('view-comp-title').textContent = c.name || `${c.year} Competition`;
    const practice = c.practice_problems || [];
    const novice   = c.novice_problems   || [];
    const advanced = c.advanced_problems || [];
    const DIFFBADGE = { practice: 'bg-success', novice: 'bg-warning text-dark', expert: 'bg-danger' };
    const renderList = (problems) => problems.length
      ? problems.map((p, i) => `<div class="border rounded p-3 mb-2" style="border-color:var(--border)!important;"><div class="d-flex justify-content-between align-items-center"><strong>${i + 1}. ${escHtml(p.title)}</strong>${p.difficulty ? `<span class="badge ${DIFFBADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : ''}</div>${p.description ? `<div class="text-muted small mt-1">${escHtml(p.description.substring(0, 150))}...</div>` : ''}</div>`).join('')
      : '<div class="text-muted small">No problems assigned.</div>';
    document.getElementById('view-comp-body').innerHTML = `
      <div class="mb-2"><span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'} me-2">${c.status}</span></div>
      <div class="row g-4 mt-1">
        <div class="col-md-4"><h6 class="fw-bold" style="color:var(--text-faint);"><i class="bi bi-star me-1"></i>Practice (${practice.length})</h6>${renderList(practice)}</div>
        <div class="col-md-4"><h6 class="fw-bold text-primary"><i class="bi bi-person-arms-up me-1"></i>Novice (${novice.length})</h6>${renderList(novice)}</div>
        <div class="col-md-4"><h6 class="fw-bold text-danger"><i class="bi bi-lightning me-1"></i>Advanced (${advanced.length})</h6>${renderList(advanced)}</div>
      </div>`;
    const session = getSession();
    document.getElementById('comp-edit-btn').style.display = (session && ['admin', 'manager'].includes(session.role)) ? '' : 'none';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('viewCompModal')).show();
  } catch (err) {
    showAlert('competitions-alert', 'danger', 'Could not load competition: ' + err.message);
  }
}

function editCompetitionFromView() {
  if (!viewingComp) return;
  const viewEl = document.getElementById('viewCompModal');
  const viewModal = bootstrap.Modal.getOrCreateInstance(viewEl);
  viewEl.addEventListener('hidden.bs.modal', async function handler() {
    viewEl.removeEventListener('hidden.bs.modal', handler);
    await openCompModal(viewingComp.id);
    bootstrap.Modal.getOrCreateInstance(document.getElementById('compModal')).show();
  });
  viewModal.hide();
}

function printCompetition(division) {
  if (!viewingComp) return;
  const c = viewingComp;
  const divMap = { Practice: c.practice_problems, Novice: c.novice_problems, Advanced: c.advanced_problems };
  const problems = divMap[division] || [];
  const compTitle = c.name || `${c.year} Competition`;
  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head><title>${escHtml(compTitle)} – ${division}</title><style>body{font-family:Arial,sans-serif;margin:40px;}h1{text-align:center;}.problem{page-break-after:always;padding:20px 0;}.label{font-size:0.75rem;text-transform:uppercase;color:#666;font-weight:600;margin-top:16px;}pre{background:#f5f5f5;padding:12px;border-radius:4px;white-space:pre-wrap;}</style></head><body><h1>${escHtml(compTitle)} – ${division}</h1>`);
  problems.forEach((p, i) => {
    win.document.write(`<div class="problem"><h2>Problem ${i + 1}: ${escHtml(p.title)}</h2><div class="label">Description</div><p>${escHtml(p.description || '')}</p><div class="label">Input</div><pre>${escHtml(p.input || '')}</pre><div class="label">Output</div><pre>${escHtml(p.output || '')}</pre>${p.test_data ? `<div class="label">Test Data</div><pre>${escHtml(p.test_data)}</pre>` : ''}</div>`);
  });
  win.document.write('</body></html>');
  win.document.close();
  win.print();
}

function stageCompDelete(id) {
  deletingCompId = id;
  const comp = allCompetitions.find(c => c.id === id);
  document.getElementById('delete-comp-name').textContent = comp ? (comp.name || `${comp.year} Competition`) : 'this competition';
  bootstrap.Modal.getOrCreateInstance(document.getElementById('deleteCompModal')).show();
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

function showAlert(id, type, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.classList.remove('d-none');
  setTimeout(() => el.classList.add('d-none'), 5000);
}

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

initCompetitions();
