// problems.js - full CRUD for the problems page.

let allProblems      = [];
let editingId        = null;
let deletingId       = null;
let viewingProb      = null;
let testCaseRowCounter = 0;
let currentTab       = 'active';   // 'active' | 'retired' | 'deleted'
let selectedIds      = new Set();
let deletePermanent  = false;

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

// ── Test cases ──────────────────────────────────────────────────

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

// ── Tab management ───────────────────────────────────────────────

function switchTab(tab) {
  currentTab = tab;
  clearSelection();

  ['active', 'retired', 'deleted'].forEach(t => {
    const btn = document.getElementById(`tab-${t}`);
    if (!btn) return;
    btn.classList.toggle('active', t === tab);
  });

  const filtersRow = document.getElementById('filters-row');
  const addBtn     = document.getElementById('btn-add-problem');
  if (tab === 'active') {
    if (filtersRow) filtersRow.classList.remove('d-none');
    if (addBtn && canWrite('problems')) addBtn.classList.remove('d-none');
  } else {
    if (filtersRow) filtersRow.classList.add('d-none');
    if (addBtn) addBtn.classList.add('d-none');
  }

  loadProblems();
}

// init

async function initProblems() {
  const session = getSession();

  if (!session || session.role === 'contributor') {
    ['tab-retired', 'tab-deleted'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.closest('li').classList.add('d-none');
    });
    const addBtn = document.getElementById('btn-add-problem');
    if (addBtn) addBtn.style.display = 'none';
  }

  await loadProblems();

  document.getElementById('search-input').addEventListener('input', renderTable);
  document.getElementById('filter-category').addEventListener('change', function () {
    if (this.value === '__edit__') {
      this.value = '';
      renderTable();
      openRenameCategoryModal();
    } else {
      renderTable();
    }
  });
  document.getElementById('filter-language').addEventListener('change', renderTable);
  document.getElementById('filter-added-by').addEventListener('change', renderTable);
  document.querySelectorAll('input[name="filter-diff"]').forEach(r =>
    r.addEventListener('change', renderTable)
  );
  prefetchAll();
}

// load problems

async function loadProblems() {
  try {
    allProblems = await Problems.list(currentTab);
    if (currentTab === 'active') {
      populateAddedByFilter();
      populateCategoryFilter();
    }
    renderTable();
    updateBulkBar();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Failed to load problems: ' + err.message);
  }
}

// populate category filter options based on current problems

function populateCategoryFilter() {
  const categories = [...new Set(allProblems.map(p => p.category).filter(Boolean))].sort();
  const optionsHtml = categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
  const session = getSession();
  const canEditCats = session && ['admin', 'manager'].includes(session.role);

  const filterSel = document.getElementById('filter-category');
  if (filterSel) {
    const current = filterSel.value;
    filterSel.innerHTML =
      '<option value="">All Categories</option>' +
      optionsHtml +
      (canEditCats && categories.length ? '<option value="__edit__">✎ Edit category name…</option>' : '');
    if (categories.includes(current)) filterSel.value = current;
  }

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

// render tables

function renderTable() {
  const session   = getSession();
  const canManage = session && ['admin', 'manager'].includes(session.role);
  const canEdit   = canWrite('problems');
  const thead     = document.getElementById('problems-thead');
  const tbody     = document.getElementById('problems-body');

  const q = (document.getElementById('search-input')?.value || '').toLowerCase();

  let filtered = allProblems.filter(p =>
    !q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
  );

  if (currentTab === 'active') {
    const category   = document.getElementById('filter-category')?.value || '';
    const language   = document.getElementById('filter-language')?.value || '';
    const addedBy    = document.getElementById('filter-added-by')?.value || '';
    const difficulty = document.querySelector('input[name="filter-diff"]:checked')?.value || '';
    filtered = filtered.filter(p => {
      const matchC = !category || p.category === category;
      const matchD = !difficulty || p.difficulty === difficulty;
      const matchL = !language || p.solution_language === language;
      const matchA = !addedBy || p.added_by === addedBy;
      return matchC && matchD && matchL && matchA;
    });
  }

  // Dynamic thead
  if (thead) {
    const cbCol = `<th style="width:36px;"><input type="checkbox" id="select-all-cb" onclick="toggleSelectAll(this.checked)"/></th>`;
    if (currentTab === 'active') {
      thead.innerHTML = `<tr>${cbCol}<th>#</th><th>Title</th><th>Category</th><th>Difficulty</th><th>Solution Language</th><th>Added By</th><th>Actions</th></tr>`;
    } else if (currentTab === 'retired') {
      thead.innerHTML = `<tr>${cbCol}<th>#</th><th>Title</th><th>Category</th><th>Difficulty</th><th>Added By</th><th>Actions</th></tr>`;
    } else {
      thead.innerHTML = `<tr>${cbCol}<th>#</th><th>Title</th><th>Added By</th><th>Days Left</th><th>Actions</th></tr>`;
    }
  }

  const colCount = currentTab === 'active' ? 8 : (currentTab === 'retired' ? 7 : 6);

  if (!filtered.length) {
    const label = currentTab === 'deleted' ? 'Trash is empty.' :
                  currentTab === 'retired' ? 'No retired problems.' : 'No problems found.';
    tbody.innerHTML = `<tr><td colspan="${colCount}" class="text-center text-muted py-5">${label}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((p, i) => {
    const checked = selectedIds.has(p.id) ? 'checked' : '';
    const rowCls  = selectedIds.has(p.id) ? 'table-active' : '';
    const titleJs = escHtml(JSON.stringify(p.title));

    if (currentTab === 'active') {
      return `
      <tr class="${rowCls}">
        <td><input type="checkbox" ${checked} onchange="toggleRowSelect(${p.id}, this.checked)"/></td>
        <td class="text-muted">${i + 1}</td>
        <td><a href="#" class="fw-semibold text-decoration-none text-primary" onclick="viewProblem(${p.id}); return false;">${escHtml(p.title)}</a></td>
        <td><span class="badge ${CATEGORY_BADGE[p.category] || 'bg-secondary'}">${escHtml(p.category || '—')}</span></td>
        <td>${p.difficulty ? `<span class="badge ${DIFFICULTY_BADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : '<span class="text-muted">—</span>'}</td>
        <td>${p.solution_language ? `${LANG_ICON[p.solution_language] || ''} ${escHtml(p.solution_language)}` : '<span class="text-muted">—</span>'}</td>
        <td class="text-muted small">${escHtml(p.added_by || '—')}</td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-sm btn-outline-primary" onclick="viewProblem(${p.id})" title="View"><i class="bi bi-eye"></i></button>
            ${canEdit ? `<button class="btn btn-sm btn-outline-warning" onclick="openProblemModalFromGrid(${p.id})" title="Edit"><i class="bi bi-pencil"></i></button>` : ''}
            ${canManage ? `<button class="btn btn-sm btn-outline-secondary" onclick="retireProblem(${p.id}, ${titleJs})" title="Retire"><i class="bi bi-archive"></i></button>` : ''}
            ${canManage ? `<button class="btn btn-sm btn-outline-danger" onclick="stageProblemDelete(${p.id}, ${titleJs})" title="Move to Trash"><i class="bi bi-trash"></i></button>` : ''}
          </div>
        </td>
      </tr>`;
    } else if (currentTab === 'retired') {
      return `
      <tr class="${rowCls}">
        <td><input type="checkbox" ${checked} onchange="toggleRowSelect(${p.id}, this.checked)"/></td>
        <td class="text-muted">${i + 1}</td>
        <td><a href="#" class="fw-semibold text-decoration-none text-primary" onclick="viewProblem(${p.id}); return false;">${escHtml(p.title)}</a></td>
        <td><span class="badge ${CATEGORY_BADGE[p.category] || 'bg-secondary'}">${escHtml(p.category || '—')}</span></td>
        <td>${p.difficulty ? `<span class="badge ${DIFFICULTY_BADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : '<span class="text-muted">—</span>'}</td>
        <td class="text-muted small">${escHtml(p.added_by || '—')}</td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn btn-sm btn-outline-primary" onclick="viewProblem(${p.id})" title="View"><i class="bi bi-eye"></i></button>
            ${canManage ? `<button class="btn btn-sm btn-outline-success" onclick="restoreProblem(${p.id}, ${titleJs})" title="Restore to Active"><i class="bi bi-arrow-counterclockwise"></i></button>` : ''}
            ${canManage ? `<button class="btn btn-sm btn-outline-danger" onclick="stageProblemDelete(${p.id}, ${titleJs})" title="Move to Trash"><i class="bi bi-trash"></i></button>` : ''}
          </div>
        </td>
      </tr>`;
    } else {
      const days = daysUntilPurge(p.deleted_at);
      const daysLabel = days !== null
        ? `<span class="badge ${days <= 3 ? 'bg-danger' : 'bg-secondary'}">${days}d</span>`
        : '—';
      return `
      <tr class="${rowCls}">
        <td><input type="checkbox" ${checked} onchange="toggleRowSelect(${p.id}, this.checked)"/></td>
        <td class="text-muted">${i + 1}</td>
        <td class="fw-semibold">${escHtml(p.title)}</td>
        <td class="text-muted small">${escHtml(p.added_by || '—')}</td>
        <td>${daysLabel}</td>
        <td>
          <div class="d-flex gap-1">
            ${canManage ? `<button class="btn btn-sm btn-outline-success" onclick="restoreProblem(${p.id}, ${titleJs})" title="Restore to Active"><i class="bi bi-arrow-counterclockwise"></i></button>` : ''}
            ${canManage ? `<button class="btn btn-sm btn-outline-danger" onclick="stageProblemDelete(${p.id}, ${titleJs})" title="Delete Forever"><i class="bi bi-x-circle"></i></button>` : ''}
          </div>
        </td>
      </tr>`;
    }
  }).join('');

  // Sync select-all checkbox
  const allCb = document.getElementById('select-all-cb');
  if (allCb) {
    if (selectedIds.size === 0) {
      allCb.checked = false;
      allCb.indeterminate = false;
    } else if (filtered.every(p => selectedIds.has(p.id))) {
      allCb.checked = true;
      allCb.indeterminate = false;
    } else {
      allCb.checked = false;
      allCb.indeterminate = true;
    }
  }
}

// checkboxes and bulk selection

function toggleSelectAll(checked) {
  let filtered = allProblems;
  if (currentTab === 'active') {
    const q          = (document.getElementById('search-input')?.value || '').toLowerCase();
    const category   = document.getElementById('filter-category')?.value || '';
    const language   = document.getElementById('filter-language')?.value || '';
    const addedBy    = document.getElementById('filter-added-by')?.value || '';
    const difficulty = document.querySelector('input[name="filter-diff"]:checked')?.value || '';
    filtered = allProblems.filter(p => {
      const matchQ = !q || p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
      return matchQ &&
        (!category || p.category === category) &&
        (!difficulty || p.difficulty === difficulty) &&
        (!language || p.solution_language === language) &&
        (!addedBy || p.added_by === addedBy);
    });
  } else {
    const q = (document.getElementById('search-input')?.value || '').toLowerCase();
    if (q) filtered = allProblems.filter(p => p.title.toLowerCase().includes(q));
  }

  if (checked) filtered.forEach(p => selectedIds.add(p.id));
  else         filtered.forEach(p => selectedIds.delete(p.id));

  document.querySelectorAll('#problems-body input[type="checkbox"]').forEach(cb => {
    cb.checked = checked;
  });
  updateBulkBar();
}

function toggleRowSelect(id, checked) {
  if (checked) selectedIds.add(id);
  else         selectedIds.delete(id);
  updateBulkBar();

  const allCb = document.getElementById('select-all-cb');
  if (!allCb) return;
  const rowCbs = [...document.querySelectorAll('#problems-body input[type="checkbox"]')];
  if (selectedIds.size === 0) {
    allCb.checked = false;
    allCb.indeterminate = false;
  } else if (rowCbs.every(cb => cb.checked)) {
    allCb.checked = true;
    allCb.indeterminate = false;
  } else {
    allCb.checked = false;
    allCb.indeterminate = true;
  }
}

function clearSelection() {
  selectedIds.clear();
  document.querySelectorAll('#problems-body input[type="checkbox"]').forEach(cb => cb.checked = false);
  const allCb = document.getElementById('select-all-cb');
  if (allCb) { allCb.checked = false; allCb.indeterminate = false; }
  updateBulkBar();
}

function updateBulkBar() {
  const bar = document.getElementById('bulk-bar');
  if (!bar) return;
  const count = selectedIds.size;
  if (count === 0) { bar.classList.add('d-none'); return; }
  bar.classList.remove('d-none');
  const countEl = document.getElementById('bulk-count');
  if (countEl) countEl.textContent = `${count} selected`;

  const retireBtn  = document.getElementById('bulk-retire-btn');
  const trashBtn   = document.getElementById('bulk-trash-btn');
  const restoreBtn = document.getElementById('bulk-restore-btn');
  const permBtn    = document.getElementById('bulk-perm-btn');

  if (retireBtn)  retireBtn.classList.toggle('d-none',  currentTab !== 'active');
  if (trashBtn)   trashBtn.classList.toggle('d-none',   currentTab === 'deleted');
  if (restoreBtn) restoreBtn.classList.toggle('d-none', currentTab === 'active');
  if (permBtn)    permBtn.classList.toggle('d-none',    currentTab !== 'deleted');
}


async function bulkRetire() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!confirm(`Retire ${ids.length} problem(s)? They will be hidden from new competitions.`)) return;
  try {
    await Problems.bulkAction(ids, 'retire');
    showAlert('problems-alert', 'success', `${ids.length} problem(s) retired.`);
    clearSelection();
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Bulk retire failed: ' + err.message);
  }
}

async function bulkTrash() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!confirm(`Move ${ids.length} problem(s) to trash? They can be recovered within 30 days.`)) return;
  try {
    await Problems.bulkAction(ids, 'trash');
    showAlert('problems-alert', 'success', `${ids.length} problem(s) moved to trash.`);
    clearSelection();
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Bulk trash failed: ' + err.message);
  }
}

async function bulkRestore() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!confirm(`Restore ${ids.length} problem(s) to Active?`)) return;
  try {
    await Problems.bulkAction(ids, 'restore');
    showAlert('problems-alert', 'success', `${ids.length} problem(s) restored.`);
    clearSelection();
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Bulk restore failed: ' + err.message);
  }
}

async function bulkPermanentDelete() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!confirm(`Permanently delete ${ids.length} problem(s)? This CANNOT be undone.`)) return;
  if (!confirm(`Are you absolutely sure? All ${ids.length} problem(s) will be gone forever.`)) return;
  try {
    await Problems.bulkAction(ids, 'permanent_delete');
    showAlert('problems-alert', 'success', `${ids.length} problem(s) permanently deleted.`);
    clearSelection();
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Bulk delete failed: ' + err.message);
  }
}

// retire and restore 

async function retireProblem(id, title) {
  try {
    await Problems.retire(id);
    showAlert('problems-alert', 'success', `"${title}" retired.`);
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Retire failed: ' + err.message);
  }
}

async function restoreProblem(id, title) {
  try {
    await Problems.restore(id);
    showAlert('problems-alert', 'success', `"${title}" restored to active.`);
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Restore failed: ' + err.message);
  }
}

// days till mass delete

function daysUntilPurge(deletedAt) {
  if (!deletedAt) return null;
  const purge = new Date(new Date(deletedAt).getTime() + 30 * 24 * 3600 * 1000);
  return Math.max(0, Math.ceil((purge - Date.now()) / 86400000));
}

// open add/edit modal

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

// save, create, update 

async function saveProblem() {
  const title    = document.getElementById('prob-title').value.trim();
  const category = getCategoryValue();
  const desc     = document.getElementById('prob-description').value.trim();
  const input    = document.getElementById('prob-input').value.trim();
  const output   = document.getElementById('prob-output').value.trim();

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

// view problem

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
            <thead><tr><th style="width:40px;">#</th><th>Input</th><th>Expected Output</th></tr></thead>
            <tbody>
              ${p.test_cases.map((tc, i) => `
                <tr>
                  <td class="text-muted align-top pt-2"><strong>${i + 1}</strong></td>
                  <td class="align-top" style="width:50%;"><pre class="prob-code-block mb-0" style="padding:10px 14px;">${escHtml(tc.input || '')}</pre></td>
                  <td class="align-top" style="width:50%;"><pre class="prob-code-block mb-0" style="padding:10px 14px;">${escHtml(tc.expected || '')}</pre></td>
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
    document.getElementById('view-edit-btn').style.display =
      (canWrite('problems') && currentTab === 'active') ? '' : 'none';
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

// delete problem

function stageProblemDelete(id, title) {
  deletingId = id;
  deletePermanent = (currentTab === 'deleted');

  const header     = document.getElementById('delete-modal-header');
  const titleEl    = document.getElementById('delete-modal-title');
  const closeBtn   = document.getElementById('delete-modal-close');
  const descEl     = document.getElementById('delete-problem-desc');
  const confirmEl  = document.getElementById('confirm-delete-label');
  const confirmBtn = document.getElementById('confirm-delete-btn');

  if (deletePermanent) {
    if (header)    header.className = 'modal-header bg-danger text-white';
    if (closeBtn)  closeBtn.className = 'btn-close btn-close-white';
    if (titleEl)   titleEl.textContent = 'Delete Forever';
    if (descEl)    descEl.innerHTML = `Permanently delete <strong>${escHtml(title)}</strong>? This cannot be undone.`;
    if (confirmEl) confirmEl.textContent = 'Delete Forever';
    if (confirmBtn) confirmBtn.className = 'btn btn-danger';
  } else {
    if (header)    header.className = 'modal-header bg-warning text-dark';
    if (closeBtn)  closeBtn.className = 'btn-close';
    if (titleEl)   titleEl.textContent = 'Move to Trash';
    if (descEl)    descEl.innerHTML = `Move <strong>${escHtml(title)}</strong> to trash? It can be recovered within 30 days.`;
    if (confirmEl) confirmEl.textContent = 'Move to Trash';
    if (confirmBtn) confirmBtn.className = 'btn btn-warning';
  }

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
    const msg = deletePermanent ? 'Problem permanently deleted.' : 'Problem moved to trash.';
    showAlert('problems-alert', 'success', msg);
    await loadProblems();
  } catch (err) {
    showAlert('problems-alert', 'danger', 'Delete failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
    btn.disabled = false;
  }
}

// rename

function openRenameCategoryModal() {
  const categories = [...new Set(allProblems.map(p => p.category).filter(Boolean))].sort();
  const select = document.getElementById('rename-category-select');
  const currentFilter = document.getElementById('filter-category').value;
  select.innerHTML = '<option value="">— Select Category —</option>' +
    categories.map(c => `<option value="${escHtml(c)}"${currentFilter === c ? ' selected' : ''}>${escHtml(c)}</option>`).join('');
  const newInput = document.getElementById('rename-category-new');
  newInput.value = currentFilter || '';
  document.getElementById('rename-category-alert').classList.add('d-none');
  bootstrap.Modal.getOrCreateInstance(document.getElementById('renameCategoryModal')).show();
}

async function confirmRenameCategory() {
  const oldName  = document.getElementById('rename-category-select').value;
  const newName  = (document.getElementById('rename-category-new').value || '').trim();
  const alertEl  = document.getElementById('rename-category-alert');
  const spinner  = document.getElementById('rename-category-spinner');

  const showRenameAlert = (type, msg) => {
    alertEl.className = `alert alert-${type} py-2 mb-3`;
    alertEl.textContent = msg;
    alertEl.classList.remove('d-none');
  };

  if (!oldName) { showRenameAlert('warning', 'Please select a category to rename.'); return; }
  if (!newName) { showRenameAlert('warning', 'Please enter a new category name.'); return; }
  if (oldName === newName) { showRenameAlert('warning', 'New name must be different from the current name.'); return; }

  spinner.classList.remove('d-none');
  try {
    const result = await Problems.renameCategory(oldName, newName);
    bootstrap.Modal.getInstance(document.getElementById('renameCategoryModal')).hide();
    showAlert('problems-alert', 'success', `Renamed "${oldName}" to "${newName}" for ${result.updated} problem(s).`);
    await loadProblems();
  } catch (err) {
    showRenameAlert('danger', 'Rename failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
  }
}

// helpers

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
