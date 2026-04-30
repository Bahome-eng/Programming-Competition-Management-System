/**
 * api.js
 * Centralised API wrapper. All calls to the backend go through here.
 *
 * To point at a different backend, change API_BASE below.
 */

const API_BASE = 'http://127.0.0.1:8000/api';

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

async function apiFetch(method, path, body = null, isFormData = false) {
  const session = getSession();
  const headers = {};
  if (session?.token) {
    headers['Authorization'] = `Bearer ${session.token}`;
  }
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET') {
    headers['X-CSRFToken'] = getCookie('csrftoken') || '';
  }

  const opts = { method, headers, credentials: 'include' };
  if (body) {
    opts.body = isFormData ? body : JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, opts);
  if (res.status === 401) { logout(); return; }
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
  async login(username, password) {
    return apiFetch('POST', '/auth/login', { username, password });
  },
};

// ── PROBLEMS ──────────────────────────────────────────────────
const Problems = {
  async list() {
    return apiFetch('GET', '/problems/');
  },
  async get(id) {
    return apiFetch('GET', `/problems/${id}/`);
  },
  async create(formData) {
    return apiFetch('POST', '/problems/', formData, true);
  },
  async update(id, formData) {
    return apiFetch('PUT', `/problems/${id}/`, formData, true);
  },
  async remove(id) {
    return apiFetch('DELETE', `/problems/${id}/`);
  },
};

// ── COMPETITIONS ──────────────────────────────────────────────
const Competitions = {
  async list() {
    return apiFetch('GET', '/competitions/');
  },
  async get(id) {
    return apiFetch('GET', `/competitions/${id}/`);
  },
  async create(data) {
    return apiFetch('POST', '/competitions/', data);
  },
  async update(id, data) {
    return apiFetch('PUT', `/competitions/${id}/`, data);
  },
  async remove(id) {
    return apiFetch('DELETE', `/competitions/${id}/`);
  },
};

// ── USERS (admin only) ────────────────────────────────────────
const Users = {
  async list() {
    return apiFetch('GET', '/users/');
  },
  async create(data) {
    return apiFetch('POST', '/users/', data);
  },
  async update(id, data) {
    return apiFetch('PUT', `/users/${id}/`, data);
  },
  async remove(id) {
    return apiFetch('DELETE', `/users/${id}/`);
  },
};

// ── ME (own profile) ──────────────────────────────────────────
const Me = {
  async get()         { return apiFetch('GET',   '/me'); },
  async update(data)  { return apiFetch('PATCH', '/me', data); },
};

// ── STATS (dashboard) ─────────────────────────────────────────
const Stats = {
  async get() {
    return apiFetch('GET', '/stats');
  },
};
