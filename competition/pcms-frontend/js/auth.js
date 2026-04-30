/**
 * auth.js – session, route protection, and profile modal.
 * Session: { username, role: "admin"|"manager"|"contributor", token }
 */

const SESSION_KEY = 'pcms_session';

function getSession() {
  const raw = sessionStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function setSession(data) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = 'login.html';
}

function requireAuth(allowedRoles = null) {
  const session = getSession();
  if (!session) { window.location.href = 'login.html'; return null; }
  if (allowedRoles && !allowedRoles.includes(session.role)) return session;
  return session;
}

function renderAuthUI(session) {
  if (!session) return;
  const roleLabels = { admin: 'Administrator', manager: 'Competition Manager', contributor: 'Contributor' };
  const usernameEl = document.getElementById('sidebar-username');
  const roleEl     = document.getElementById('sidebar-role');
  const headerRole = document.getElementById('header-role');
  const navUsers   = document.getElementById('nav-users');
  if (usernameEl) usernameEl.textContent = session.username;
  if (roleEl)     roleEl.textContent     = roleLabels[session.role] || session.role;
  if (headerRole) {
    headerRole.textContent = roleLabels[session.role] || session.role;
    headerRole.className   = 'badge ' + roleBadgeClass(session.role);
  }
  if (navUsers && session.role !== 'admin') navUsers.style.display = 'none';
}

// ── Profile modal ────────────────────────────────────────────────

let _verifiedPw = null;

// Reset modal to the verify step whenever it opens (works with data-bs-toggle)
document.addEventListener('DOMContentLoaded', function () {
  const modal = document.getElementById('profileModal');
  if (!modal) return;
  modal.addEventListener('show.bs.modal', function () {
    _verifiedPw = null;
    modal.querySelector('#profile-verify-step').classList.remove('d-none');
    modal.querySelector('#profile-edit-step').classList.add('d-none');
    modal.querySelector('#profile-save-btn').classList.add('d-none');
    modal.querySelector('#profile-verify-password').value = '';
    modal.querySelector('#profile-verify-alert').classList.add('d-none');
  });
  modal.addEventListener('shown.bs.modal', function () {
    modal.querySelector('#profile-verify-password').focus();
  });
});

async function verifyProfilePassword() {
  const modal   = document.getElementById('profileModal');
  const pwInput = modal.querySelector('#profile-verify-password');
  const alertEl = modal.querySelector('#profile-verify-alert');
  const spinner = modal.querySelector('#verify-spinner');
  const session = getSession();

  alertEl.classList.add('d-none');
  if (!pwInput.value) {
    alertEl.textContent = 'Please enter your password.';
    alertEl.classList.remove('d-none');
    return;
  }

  spinner.classList.remove('d-none');
  try {
    // Direct fetch — NOT through apiFetch — so 401 won't trigger logout()
    const base = (typeof API_BASE !== 'undefined') ? API_BASE : 'http://127.0.0.1:8000/api';
    const csrf = (document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/) || [])[1] || '';
    const res  = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf },
      credentials: 'include',
      body: JSON.stringify({ username: session.username, password: pwInput.value }),
    });
    if (!res.ok) throw new Error('wrong');

    _verifiedPw = pwInput.value;
    modal.querySelector('#profile-verify-step').classList.add('d-none');
    modal.querySelector('#profile-edit-step').classList.remove('d-none');
    modal.querySelector('#profile-save-btn').classList.remove('d-none');

    const roleLabels = { admin: 'Administrator', manager: 'Competition Manager', contributor: 'Contributor' };
    modal.querySelector('#profile-role').value             = roleLabels[session.role] || session.role;
    modal.querySelector('#profile-username').value         = session.username;
    modal.querySelector('#profile-current-password').value = pwInput.value;
    modal.querySelector('#profile-new-password').value     = '';
    modal.querySelector('#profile-confirm').value          = '';
    modal.querySelector('#profile-alert').classList.add('d-none');
  } catch {
    alertEl.textContent = 'Incorrect password. Please try again.';
    alertEl.classList.remove('d-none');
    pwInput.select();
  } finally {
    spinner.classList.add('d-none');
  }
}

async function saveProfile() {
  const modal    = document.getElementById('profileModal');
  const username = (modal.querySelector('#profile-username').value || '').trim();
  const password = modal.querySelector('#profile-new-password').value;
  const confirm  = modal.querySelector('#profile-confirm').value;
  const alertEl  = modal.querySelector('#profile-alert');
  const spinner  = modal.querySelector('#profile-spinner');

  const showAlert = (type, msg) => {
    alertEl.className = `alert alert-${type} py-2 mb-3`;
    alertEl.textContent = msg;
    alertEl.classList.remove('d-none');
  };

  if (!username)               { showAlert('warning', 'Username cannot be empty.'); return; }
  if (password !== confirm)    { showAlert('warning', 'Passwords do not match.');   return; }

  spinner.classList.remove('d-none');
  try {
    const payload = { username };
    if (password) payload.password = password;
    const result = await Me.update(payload);
    setSession({ ...getSession(), username: result.username, token: result.token });
    const usernameEl = document.getElementById('sidebar-username');
    if (usernameEl) usernameEl.textContent = result.username;
    showAlert('success', 'Saved successfully.');
    setTimeout(() => bootstrap.Modal.getInstance(modal)?.hide(), 1200);
  } catch (err) {
    showAlert('danger', err.message || 'Failed to save.');
  } finally {
    spinner.classList.add('d-none');
  }
}

function toggleEye(inputId, btn) {
  const input = document.getElementById(inputId);
  const icon  = btn.querySelector('i');
  if (input.type === 'password') {
    input.type = 'text'; icon.className = 'bi bi-eye-slash';
  } else {
    input.type = 'password'; icon.className = 'bi bi-eye';
  }
}

// ── Helpers ──────────────────────────────────────────────────────

function roleBadgeClass(role) {
  return { admin: 'badge-admin', manager: 'badge-manager', contributor: 'badge-contrib' }[role] || 'bg-secondary';
}

function canWrite(section) {
  const s = getSession();
  if (!s) return false;
  if (s.role === 'admin') return true;
  if (s.role === 'manager' && ['problems','competitions'].includes(section)) return true;
  if (s.role === 'contributor' && section === 'problems') return true;
  return false;
}

function isAdmin() { const s = getSession(); return s && s.role === 'admin'; }

// Auto-init
(function () {
  const p = window.location.pathname;
  if (p.endsWith('login.html') || p === '/login/' || p === '/login' || p === '/') return;
  const session = requireAuth();
  if (session) renderAuthUI(session);
})();
