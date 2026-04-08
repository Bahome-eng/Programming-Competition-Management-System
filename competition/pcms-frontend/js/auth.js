/**
 * auth.js
 * Handles login session, role-based UI rendering, and route protection.
 *
 * The session is stored in sessionStorage as a JSON object:
 * {
 *   username: "admin",
 *   role: "admin" | "manager" | "contributor",
 *   token: "..."   (JWT or session token from backend)
 * }
 *
 * Role hierarchy:
 *   admin       → full access (problems, competitions, users)
 *   manager     → problems + competitions (no user management)
 *   contributor → problems only (submit/review/edit)
 */

const SESSION_KEY = 'pcms_session';

/** Return the current session object, or null if not logged in. */
function getSession() {
  const raw = sessionStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Save a session (called after successful login). */
function setSession(data) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
}

/** Clear session and redirect to login. */
function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = 'login.html';
}

/** 
 * Guard: call at the top of every protected page.
 * Redirects to login.html if not authenticated.
 * Optionally pass required role(s) as an array.
 */
function requireAuth(allowedRoles = null) {
  const session = getSession();
  if (!session) {
    window.location.href = 'login.html';
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    // User is logged in but doesn't have permission for this page
    return session; // caller handles the UI feedback
  }
  return session;
}

/**
 * Populate sidebar username/role and header badge.
 * Called on every page after requireAuth().
 */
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

/** Return a Bootstrap badge class for a given role string. */
function roleBadgeClass(role) {
  return { admin: 'badge-admin bg-purple', manager: 'bg-warning text-dark', contributor: 'bg-success' }[role] || 'bg-secondary';
}

/**
 * Check if current user can perform write operations.
 * Contributors can write problems; managers/admins can write everything.
 */
function canWrite(section) {
  const session = getSession();
  if (!session) return false;
  if (session.role === 'admin') return true;
  if (session.role === 'manager' && ['problems', 'competitions'].includes(section)) return true;
  if (session.role === 'contributor' && section === 'problems') return true;
  return false;
}

/** Check if current user is admin */
function isAdmin() {
  const s = getSession();
  return s && s.role === 'admin';
}

// ── Auto-init on pages that use auth ──────────────────────────
(function () {
  // Skip auth check on the login page itself (handles login.html, /login/, and /)
  const p = window.location.pathname;
  if (p.endsWith('login.html') || p === '/login/' || p === '/login' || p === '/') return;

  const session = requireAuth();
  if (session) renderAuthUI(session);
})();
