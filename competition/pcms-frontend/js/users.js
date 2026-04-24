/**
 * users.js – User management page (admin only).
 *
 * Shows the total user count at the top (since the dashboard no longer
 * shows it as a stat card).
 */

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
  const el = document.getElementById('users-count');
  if (el) el.textContent = allUsers.length;
}

function renderUsersTable() {
  const tbody = document.getElementById('users-body');
  if (!allUsers.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-5">No users yet.</td></tr>';
    return;
  }
  const roleLabel = { admin: 'Administrator', manager: 'Competition Manager', contributor: 'Contributor' };
  const roleBadge = { admin: 'badge-admin', manager: 'badge-manager', contributor: 'badge-contrib' };

  tbody.innerHTML = allUsers.map(u => `
    <tr>
      <td><strong>${escHtml(u.username)}</strong></td>
      <td>${escHtml(u.school || '—')}</td>
      <td>
        <span class="badge ${roleBadge[u.role] || 'bg-secondary'}">
          ${roleLabel[u.role] || u.role}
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

/**
 * Populate the user modal form. Showing the modal is the caller's job.
 * The "Add User" button uses data-bs-toggle so it auto-shows; the table
 * Edit buttons call openUserModalFromGrid which both fills AND shows.
 */
function openUserModal(id = null) {
  editingUser = id;
  document.getElementById('user-form').reset();
  document.getElementById('userModalLabel').textContent = id ? 'Edit User' : 'Add User';
  document.getElementById('user-id').value = '';

  const pwField = document.getElementById('password-field');
  pwField.style.display = id ? 'none' : '';

  if (id) {
    const u = allUsers.find(x => x.id === id);
    if (u) {
      document.getElementById('user-id').value       = u.id;
      document.getElementById('user-username').value = u.username;
      document.getElementById('user-school').value   = u.school || '';
      document.getElementById('user-role').value     = u.role;
    }
  }
}

/** Fill the modal AND show it — used by the table's Edit buttons. */
function openUserModalFromGrid(id) {
  openUserModal(id);
  bootstrap.Modal.getOrCreateInstance(document.getElementById('userModal')).show();
}

async function saveUser() {
  const username = document.getElementById('user-username').value.trim();
  const school   = document.getElementById('user-school').value.trim();
  const role     = document.getElementById('user-role').value;
  const password = document.getElementById('user-password').value;

  if (!username || !role) {
    showAlert('users-alert', 'warning', 'Username and Role are required.');
    return;
  }
  if (!editingUser && !password) {
    showAlert('users-alert', 'warning', 'Password is required for new users.');
    return;
  }

  const spinner = document.getElementById('save-user-spinner');
  spinner.classList.remove('d-none');
  try {
    const payload = { username, school, role };
    if (password) payload.password = password;
    if (editingUser) {
      await Users.update(editingUser, payload);
      showAlert('users-alert', 'success', `User "${username}" updated.`);
    } else {
      await Users.create(payload);
      showAlert('users-alert', 'success', `User "${username}" created.`);
    }
    bootstrap.Modal.getInstance(document.getElementById('userModal')).hide();
    await loadUsers();
  } catch (err) {
    showAlert('users-alert', 'danger', 'Save failed: ' + err.message);
  } finally {
    spinner.classList.add('d-none');
  }
}

function stageUserDelete(id, username) {
  deletingUser = id;
  document.getElementById('delete-user-name').textContent = username;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('deleteUserModal')).show();
}

async function confirmDeleteUser() {
  try {
    await Users.remove(deletingUser);
    bootstrap.Modal.getInstance(document.getElementById('deleteUserModal')).hide();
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
