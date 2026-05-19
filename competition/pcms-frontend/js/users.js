// users.js - user management page (admin only).

let allUsers     = [];
let editingUser  = null;
let deletingUser = null;

async function initUsers() {
  if (!isAdmin()) {
    document.getElementById('access-denied').classList.remove('d-none');
    document.getElementById('users-section').style.display = 'none';
    return;
  }
  await loadUsers();
}

async function loadUsers() {
  try {
    allUsers = await Users.list();
    renderUsersTable();
    renderUsersStat();
  } catch (err) {
    showAlert('users-alert', 'danger', 'Failed to load users: ' + err.message);
  }
}

function renderUsersStat() {
  const adminCount   = allUsers.filter(u => u.role === 'admin').length;
  const managerCount = allUsers.filter(u => u.role === 'manager').length;
  const contribCount = allUsers.filter(u => u.role === 'contributor').length;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('users-count',            allUsers.length);
  set('users-admin-count',      adminCount);
  set('users-manager-count',    managerCount);
  set('users-contributor-count',contribCount);
}

function renderUsersTable() {
  const tbody = document.getElementById('users-body');
  if (!tbody) return;
  if (!allUsers.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-5">No users yet.</td></tr>';
    return;
  }
  const roleLabel = { admin: 'Administrator', manager: 'Competition Manager', contributor: 'Contributor' };
  const roleBadge = { admin: 'badge-admin', manager: 'badge-manager', contributor: 'badge-contrib' };

  tbody.innerHTML = allUsers.map(u => `
    <tr>
      <td><strong>${escHtml(u.username)}</strong></td>
      <td>
        <span class="badge ${roleBadge[u.role] || 'bg-secondary'}">
          ${roleLabel[u.role] || escHtml(u.role)}
        </span>
      </td>
      <td class="text-muted small">${u.date_joined ? new Date(u.date_joined).toLocaleDateString() : '—'}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-warning" onclick="openUserModalFromGrid(${u.id})">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger" onclick="stageUserDelete(${u.id}, '${escHtml(u.username)}')">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function _showUserModal() {
  const el = document.getElementById('userModal');
  bootstrap.Modal.getOrCreateInstance(el).show();
}

function openAddUserModal() {
  openUserModal(null);
  _showUserModal();
}

function openUserModal(id) {
  editingUser = id ?? null;

  const form = document.getElementById('user-form');
  if (form) form.reset();

  const labelEl = document.getElementById('userModalLabel');
  if (labelEl) labelEl.textContent = id ? 'Edit User' : 'Add User';

  const idField = document.getElementById('user-id');
  if (idField) idField.value = '';

  // Password: always visible; asterisk + hint change based on add vs edit
  const pwStar = document.getElementById('password-required-star');
  const pwHint = document.getElementById('password-hint');
  const pwInput = document.getElementById('user-password');
  if (id) {
    if (pwStar)  pwStar.style.display  = 'none';
    if (pwHint)  pwHint.classList.remove('d-none');
    if (pwInput) pwInput.value = '';
  } else {
    if (pwStar)  pwStar.style.display  = '';
    if (pwHint)  pwHint.classList.add('d-none');
    if (pwInput) pwInput.value = '';
  }

  if (id) {
    const u = allUsers.find(x => x.id === id);
    if (u) {
      if (idField) idField.value = u.id;
      const unEl   = document.getElementById('user-username');
      const roleEl = document.getElementById('user-role');
      if (unEl)   unEl.value   = u.username || '';
      if (roleEl) roleEl.value = u.role     || 'contributor';
    }
  }
}

function openUserModalFromGrid(id) {
  openUserModal(id);
  _showUserModal();
}

async function saveUser() {
  const username = (document.getElementById('user-username')?.value || '').trim();
  const role     = document.getElementById('user-role')?.value || '';
  const password = document.getElementById('user-password')?.value || '';

  if (!username || !role) {
    showAlert('users-alert', 'warning', 'Username and Role are required.');
    return;
  }
  if (!editingUser && !password) {
    showAlert('users-alert', 'warning', 'Password is required for new users.');
    return;
  }

  const spinner = document.getElementById('save-user-spinner');
  if (spinner) spinner.classList.remove('d-none');
  try {
    const payload = { username, role };
    if (password) payload.password = password;
    if (editingUser) {
      await Users.update(editingUser, payload);
      showAlert('users-alert', 'success', `User "${username}" updated.`);
    } else {
      await Users.create(payload);
      showAlert('users-alert', 'success', `User "${username}" created.`);
    }
    bootstrap.Modal.getInstance(document.getElementById('userModal'))?.hide();
    await loadUsers();
  } catch (err) {
    showAlert('users-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    if (spinner) spinner.classList.add('d-none');
  }
}

function stageUserDelete(id, username) {
  deletingUser = id;
  const nameEl = document.getElementById('delete-user-name');
  if (nameEl) nameEl.textContent = username;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('deleteUserModal')).show();
}

async function confirmDeleteUser() {
  try {
    await Users.remove(deletingUser);
    bootstrap.Modal.getInstance(document.getElementById('deleteUserModal'))?.hide();
    showAlert('users-alert', 'success', 'User deleted.');
    await loadUsers();
  } catch (err) {
    showAlert('users-alert', 'danger', 'Delete failed: ' + err.message);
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
  return String(str ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

initUsers();
