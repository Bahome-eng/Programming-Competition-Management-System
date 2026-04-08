/**
 * api.js
 * Centralised API wrapper. All calls to the backend go through here.
 *
 * UPDATE THIS ONE LINE to point at your backend:
 *   const API_BASE = 'https://your-ngrok-url.ngrok-free.dev/api';
 *
 * Every function returns a plain object/array on success,
 * or throws an Error with a readable message on failure.
 */

const API_BASE = 'http://127.0.0.1:8000/api';

/** Reads a cookie by name (used for Django's csrftoken). */
function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

/** Internal fetch wrapper. Adds auth token and JSON headers. */
async function apiFetch(method, path, body = null, isFormData = false) {
  const session = getSession(); // from auth.js
  const headers = {};

  if (session?.token) {
    headers['Authorization'] = `Bearer ${session.token}`;
  }
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  // Include CSRF token for any state-changing request
  if (method !== 'GET') {
    headers['X-CSRFToken'] = getCookie('csrftoken') || '';
  }

  const opts = { method, headers, credentials: 'include' };
  if (body) {
    opts.body = isFormData ? body : JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, opts);

  if (res.status === 401) { logout(); return; }   // session expired

  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }

  if (!res.ok) {
    throw new Error(data?.detail || data?.message || data?.error ||
      (typeof data === 'string' ? data : null) || `HTTP ${res.status}`);
  }
  return data;
}

// ── AUTH ──────────────────────────────────────────────────────
const Auth = {
  /** POST /auth/login  →  { username, role, token } */
  async login(username, password) {
    return apiFetch('POST', '/auth/login', { username, password });
  },
};

// ── PROBLEMS ──────────────────────────────────────────────────
const Problems = {
  /** GET /problems/  →  array of problem objects */
  async list() {
    return apiFetch('GET', '/problems/');
  },

  /** GET /problems/:id/  →  single problem object */
  async get(id) {
    return apiFetch('GET', `/problems/${id}/`);
  },

  /**
   * POST /problems/  (multipart)
   * FormData fields: title, category, description, input, output,
   *                  test_data, solution_language, solution_file (optional)
   */
  async create(formData) {
    return apiFetch('POST', '/problems/', formData, true);
  },

  /**
   * PUT /problems/:id/  (multipart)
   */
  async update(id, formData) {
    return apiFetch('PUT', `/problems/${id}/`, formData, true);
  },

  /** DELETE /problems/:id/ */
  async remove(id) {
    return apiFetch('DELETE', `/problems/${id}/`);
  },
};

// ── COMPETITIONS ──────────────────────────────────────────────
const Competitions = {
  /** GET /competitions/  →  array */
  async list() {
    return apiFetch('GET', '/competitions/');
  },

  /** GET /competitions/:id/  →  { id, year, status, problems: [...] } */
  async get(id) {
    return apiFetch('GET', `/competitions/${id}/`);
  },

  /**
   * POST /competitions/
   * Body: { year, status, novice_problem_ids: [], advanced_problem_ids: [] }
   */
  async create(data) {
    return apiFetch('POST', '/competitions/', data);
  },

  /** PUT /competitions/:id/ */
  async update(id, data) {
    return apiFetch('PUT', `/competitions/${id}/`, data);
  },

  /** DELETE /competitions/:id/ */
  async remove(id) {
    return apiFetch('DELETE', `/competitions/${id}/`);
  },
};

// ── USERS (admin only) ────────────────────────────────────────
const Users = {
  /** GET /users/  →  array */
  async list() {
    return apiFetch('GET', '/users/');
  },

  /**
   * POST /users/
   * Body: { username, school, role, password }
   */
  async create(data) {
    return apiFetch('POST', '/users/', data);
  },

  /** PUT /users/:id/ */
  async update(id, data) {
    return apiFetch('PUT', `/users/${id}/`, data);
  },

  /** DELETE /users/:id/ */
  async remove(id) {
    return apiFetch('DELETE', `/users/${id}/`);
  },
};

// ── STATS (dashboard) ─────────────────────────────────────────
const Stats = {
  /** GET /stats  →  { problems, competitions, users, latest_year } */
  async get() {
    return apiFetch('GET', '/stats');
  },
};