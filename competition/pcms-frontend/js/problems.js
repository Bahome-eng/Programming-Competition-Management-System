// problems.js - full CRUD for the problems page.

let allProblems  = [];    // master list from API
let editingId    = null;  // problem ID being edited (null = create)
let deletingId   = null;  // problem ID staged for deletion
let viewingProb  = null;  // currently viewed problem object
let testCaseRowCounter = 0;  // monotonic counter for unique row DOM ids

const CATEGORY_BADGE = {
  Practice: 'badge-practice',
  Novice:   'badge-novice',
  Advanced: 'badge-advanced',
};

const DIFFICULTY_BADGE = {
  practice: 'bg-success',
  novice:   'bg-warning text-dark',
  expert:   'bg-danger',
};

const LANG_ICON = { Java: '☕', 'C++': '⚡', Python: '🐍' };

// Test cases

function addTestCaseRow(input = '', expected = '') {
  const list = document.getElementById('test-cases-list');
  if (!list) return;
  const rowId = `tc-row-${++testCaseRowCounter}`;
  const row = document.createElement('div');
  row.className = 'row g-2 mb-2 align-items-start';
  row.id = rowId;
  row.innerHTML = `
    <div class="col-md-5">
      <textarea class="form-control font-monospace tc-input" rows="2" placeholder="Input…"></textarea>
    </div>
    <div class="col-md-5">
      <textarea class="form-control font-monospace tc-expected" rows="2" placeholder="Expected output…"></textarea>
    </div>
    <div class="col-md-2 d-flex align-items-stretch">
      <button type="button" class="btn btn-outline-danger btn-sm w-100" onclick="document.getElementById('${rowId}').remove()" title="Remove">
        <i class="bi bi-trash"></i>
      </button>
    </div>`;
  list.appendChild(row);
  // Set values after the textarea is in the DOM so newlines are preserved
  row.querySelector('.tc-input').value = input;
  row.querySelector('.tc-expected').value = expected;
}

function clearTestCaseRows() {
  const list = document.getElementById('test-cases-list');
  if (list) list.innerHTML = '';
}

function collectTestCases() {
  return [...document.querySelectorAll('#test-cases-list .row')].map((row, i) => ({
    input:    row.querySelector('.tc-input').value,
    expected: row.querySelector('.tc-expected').value,
    is_sample: true,
    order: i,
  })).filter(tc => tc.input.trim() !== '' || tc.expected.trim() !== '');
}

// Init
async function initProblems() {
  if (!canWrite('problems')) {
    const btn = document.getElementById('btn-add-problem');
    if (btn) btn.style.display = 'none';
  }
  await loadProblems();
  document.getElementById('search-input').addEventListener('input', renderTable);
  document.getElementById('filter-category').addEventListener('change', renderTable);
  document.getElementById('filter-language').addEventListener('change', renderTable);
  document.getElementById('filter-added-by').addEventListener('change', renderTable);
  document.querySelectorAll('input[name="filter-diff"]').forEach(r =>
    r.addEventListener('change', renderTable)
  );
  prefetchAll();
}

async function loadProblems() {
  try {
    allProblems = await Problems.list();
    populateAddedByFilter();
    populateCategoryFilter();
    renderTable();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Failed to load problems: ' + err.message);
  }
}

function populateCategoryFilter() {
  const categories = [...new Set(allProblems.map(p => p.category).filter(Boolean))].sort();
  const optionsHtml = categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');

  // Filter dropdown on the problems page
  const filterSel = document.getElementById('filter-category');
  if (filterSel) {
    const current = filterSel.value;
    filterSel.innerHTML = '<option value="">All Categories</option>' + optionsHtml;
    if (categories.includes(current)) filterSel.value = current;
  }

  // Modal select — rebuild options while preserving the "Add new" sentinel
  const modalSel = document.getElementById('prob-category-select');
  if (modalSel) {
    const current = modalSel.value;
    modalSel.innerHTML =
      '<option value="">— No Category —</option>' +
      optionsHtml +
      '<option value="__new__">＋ Add new category…</option>';
    if (current && current !== '__new__' && categories.includes(current)) {
      modalSel.value = current;
    }
  }
}

function onCategorySelectChange(val) {
  const newInput = document.getElementById('prob-category-new');
  if (val === '__new__') {
    newInput.classList.remove('d-none');
    newInput.focus();
  } else {
    newInput.classList.add('d-none');
    newInput.value = '';
  }
}

function getCategoryValue() {
  const sel = document.getElementById('prob-category-select');
  if (!sel) return '';
  if (sel.value === '__new__') {
    return (document.getElementById('prob-category-new').value || '').trim();
  }
  return sel.value;
}

function setCategoryValue(cat) {
  const sel = document.getElementById('prob-category-select');
  const newInput = document.getElementById('prob-category-new');
  if (!sel) return;
  // Try to select an existing option
  const exists = [...sel.options].some(o => o.value === cat && o.value !== '' && o.value !== '__new__');
  if (cat && !exists) {
    sel.value = '__new__';
    newInput.value = cat;
    newInput.classList.remove('d-none');
  } else {
    sel.value = cat;
    newInput.value = '';
    newInput.classList.add('d-none');
  }
}

function populateAddedByFilter() {
  const sel = document.getElementById('filter-added-by');
  const current = sel.value;
  const names = [...new Set(allProblems.map(p => p.added_by).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">All Contributors</option>' +
    names.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join('');
  if (names.includes(current)) sel.value = current;
}

function clearFilters() {
  document.getElementById('search-input').value = '';
  document.getElementById('filter-category').value = '';
  document.getElementById('filter-language').value = '';
  document.getElementById('filter-added-by').value = '';
  const allRadio = document.getElementById('diff-all');
  if (allRadio) allRadio.checked = true;
  renderTable();
}

// Render table
function renderTable() {
  const q          = document.getElementById('search-input').value.toLowerCase();
  const category   = document.getElementById('filter-category').value;
  const language   = document.getElementById('filter-language').value;
  const addedBy    = document.getElementById('filter-added-by').value;
  const difficulty = document.querySelector('input[name="filter-diff"]:checked')?.value || '';
  const tbody      = document.getElementById('problems-body');
  const session    = getSession();

  const filtered = allProblems.filter(p => {
    const matchQ = !q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
    const matchC = !category || p.category === category;
    const matchD = !difficulty || p.difficulty === difficulty;
    const matchL = !language || p.solution_language === language;
    const matchA = !addedBy || p.added_by === addedBy;
    return matchQ && matchC && matchD && matchL && matchA;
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
      <td><span class="badge ${CATEGORY_BADGE[p.category] || 'bg-secondary'}">${escHtml(p.category || '—')}</span></td>
      <td>${p.difficulty ? `<span class="badge ${DIFFICULTY_BADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : '<span class="text-muted">—</span>'}</td>
      <td>${p.solution_language ? `${LANG_ICON[p.solution_language] || ''} ${escHtml(p.solution_language)}` : '<span class="text-muted">—</span>'}</td>
      <td class="text-muted small">${escHtml(p.added_by || '—')}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-primary" onclick="viewProblem(${p.id})">
            <i class="bi bi-eye"></i>
          </button>
          ${canEdit ? `<button class="btn btn-sm btn-outline-warning" onclick="openProblemModalFromGrid(${p.id})">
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

// Open add / edit modal

async function openProblemModal(id = null) {
  editingId = id;
  const label = document.getElementById('problemModalLabel');

  document.getElementById('problem-form').reset();
  document.getElementById('existing-file-link').classList.add('d-none');
  document.getElementById('prob-category-new').classList.add('d-none');
  clearTestCaseRows();

  if (id) {
    label.textContent = 'Edit Problem';
    try {
      const p = await Problems.get(id);
      document.getElementById('problem-id').value        = p.id;
      document.getElementById('prob-title').value        = p.title || '';
      setCategoryValue(p.category || '');
      document.getElementById('prob-difficulty').value   = p.difficulty || '';
      document.getElementById('prob-description').value  = p.description || '';
      document.getElementById('prob-input').value       = p.input || '';
      document.getElementById('prob-output').value      = p.output || '';
      document.getElementById('prob-testdata').value    = p.test_data || '';
      document.getElementById('prob-language').value    = p.solution_language || '';

      // Populate existing test cases
      (p.test_cases || []).forEach(tc => addTestCaseRow(tc.input || '', tc.expected || ''));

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

async function openProblemModalFromGrid(id) {
  await openProblemModal(id);
  bootstrap.Modal.getOrCreateInstance(document.getElementById('problemModal')).show();
}

// Save (create or update)
async function saveProblem() {
  const title    = document.getElementById('prob-title').value.trim();
  const category = getCategoryValue();
  const desc     = document.getElementById('prob-description').value.trim();
  const input    = document.getElementById('prob-input').value.trim();
  const output   = document.getElementById('prob-output').value.trim();

  // Only Title is required. Everything else — including category — can be
  // filled in later. Great for drafting half-finished problems.
  if (!title) {
    showAlert('problems-alert', 'warning', 'Title is required.');
    return;
  }

  const formData = new FormData();
  formData.append('title',             title);
  formData.append('category',          category);
  formData.append('difficulty',        document.getElementById('prob-difficulty').value);
  formData.append('description',       desc);
  formData.append('input',             input);
  formData.append('output',            output);
  formData.append('test_data',         document.getElementById('prob-testdata').value);
  formData.append('solution_language', document.getElementById('prob-language').value);

  // Structured test cases — sent as a JSON string because multipart/form-data
  // can't carry nested arrays directly. The serializer parses this on the
  // backend in ProblemSerializer.to_internal_value.
  formData.append('test_cases', JSON.stringify(collectTestCases()));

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

// View problem
async function viewProblem(id) {
  try {
    viewingProb = await Problems.get(id);
    const p = viewingProb;
    document.getElementById('view-prob-title').textContent = p.title;
    document.getElementById('view-prob-body').innerHTML = `
      <div class="mb-3">
        ${p.category ? `<span class="badge ${CATEGORY_BADGE[p.category] || 'bg-secondary'} me-2">${escHtml(p.category)}</span>` : ''}
        ${p.difficulty ? `<span class="badge ${DIFFICULTY_BADGE[p.difficulty] || 'bg-secondary'} me-2">${escHtml(p.difficulty)}</span>` : ''}
        ${p.solution_language ? `<span class="badge bg-secondary">${LANG_ICON[p.solution_language] || ''} ${escHtml(p.solution_language)}</span>` : ''}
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
        <div class="prob-section-label">Test Data (notes)</div>
        <div class="prob-code-block">${escHtml(p.test_data)}</div>
      </div>` : ''}
      ${(p.test_cases && p.test_cases.length) ? `
      <div class="mb-4">
        <div class="prob-section-label">Sample Test Cases</div>
        <div class="table-responsive">
          <table class="table table-sm mb-0" style="border-collapse: separate; border-spacing: 0 8px;">
            <thead>
              <tr>
                <th style="width:40px;">#</th>
                <th>Input</th>
                <th>Expected Output</th>
              </tr>
            </thead>
            <tbody>
              ${p.test_cases.map((tc, i) => `
                <tr>
                  <td class="text-muted align-top pt-2"><strong>${i + 1}</strong></td>
                  <td class="align-top" style="width:50%;">
                    <pre class="prob-code-block mb-0" style="padding:10px 14px;">${escHtml(tc.input || '')}</pre>
                  </td>
                  <td class="align-top" style="width:50%;">
                    <pre class="prob-code-block mb-0" style="padding:10px 14px;">${escHtml(tc.expected || '')}</pre>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>` : ''}
      ${p.solution_file_url ? `
      <div class="mb-2">
        <div class="prob-section-label">Solution File</div>
        <a href="${p.solution_file_url}" class="btn btn-sm btn-outline-primary" target="_blank">
          <i class="bi bi-download me-1"></i> Download ${escHtml(p.solution_file_name || 'Solution')}
        </a>
      </div>` : ''}
    `;
    document.getElementById('view-edit-btn').style.display = canWrite('problems') ? '' : 'none';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('viewProblemModal')).show();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Could not load problem: ' + err.message);
  }
}

function editFromView() {
  if (!viewingProb) return;
  const viewEl = document.getElementById('viewProblemModal');
  const viewModal = bootstrap.Modal.getOrCreateInstance(viewEl);

  viewEl.addEventListener('hidden.bs.modal', async function handler() {
    viewEl.removeEventListener('hidden.bs.modal', handler);
    await openProblemModal(viewingProb.id);
    bootstrap.Modal.getOrCreateInstance(document.getElementById('problemModal')).show();
  });

  viewModal.hide();
}

// Delete
function stageProblemDelete(id, title) {
  deletingId = id;
  document.getElementById('delete-problem-name').textContent = title;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('deleteModal')).show();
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

// Helpers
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

initProblems();