/**
 * auth.js
 * Handles login session, role-based UI rendering, and route protection.
 *
 * Session stored in sessionStorage as:
 * { username: "admin", role: "admin"|"manager"|"contributor", token: "..." }
 *
 * Role hierarchy:
 *   admin       → full access (problems, competitions, users)
 *   manager     → problems + competitions (no user management)
 *   contributor → problems only (submit/review/edit)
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
  if (!session) {
    window.location.href = 'login.html';
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return session; // caller handles the UI feedback
  }
  return session;
}

function renderAuthUI(session) {
  if (!session) return;
  const usernameEl = document.getElementById('sidebar-username');
  const roleEl     = document.getElementById('sidebar-role');
  const headerRole = document.getElementById('header-role');
  const navUsers   = document.getElementById('nav-users');

  const roleLabels = {
    admin:       'Administrator',
    manager:     'Competition Manager',
    contributor: 'Contributor',
  };

  if (usernameEl) usernameEl.textContent = session.username;
  if (roleEl)     roleEl.textContent     = roleLabels[session.role] || session.role;
  if (headerRole) {
    headerRole.textContent = roleLabels[session.role] || session.role;
    headerRole.className = 'badge ' + roleBadgeClass(session.role);
  }
  // Hide Users nav link for non-admins
  if (navUsers && session.role !== 'admin') {
    navUsers.style.display = 'none';
  }
}

function roleBadgeClass(role) {
  return {
    admin:       'badge-admin',
    manager:     'badge-manager',
    contributor: 'badge-contrib',
  }[role] || 'bg-secondary';
}

function canWrite(section) {
  const session = getSession();
  if (!session) return false;
  if (session.role === 'admin') return true;
  if (session.role === 'manager' && ['problems', 'competitions'].includes(section)) return true;
  if (session.role === 'contributor' && section === 'problems') return true;
  return false;
}

function isAdmin() {
  const s = getSession();
  return s && s.role === 'admin';
}

// Auto-init on pages that use auth
(function () {
  const p = window.location.pathname;
  if (p.endsWith('login.html') || p === '/login/' || p === '/login' || p === '/') return;
  const session = requireAuth();
  if (session) renderAuthUI(session);
})();
