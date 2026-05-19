// api.js - centralised API wrapper. Change API_BASE to point at a different backend.

const API_BASE = 'http://127.0.0.1:8000/api';

// Cacheing introduced
const CACHE_TTL = 5 * 60 * 1000;

const cache = {
  get(key) {
    try {
      const raw = sessionStorage.getItem(`pcms_cache_${key}`);
      if (!raw) return null;
      const { data, ts } = JSON.parse(raw);
      if (Date.now() - ts > CACHE_TTL) {
        sessionStorage.removeItem(`pcms_cache_${key}`);
        return null;
      }
      return data;
    } catch {
      return null;
    }
  },
  set(key, data) {
    try {
      sessionStorage.setItem(`pcms_cache_${key}`, JSON.stringify({ data, ts: Date.now() }));
    } catch {}
  },
  // Remove all entries whose key starts with the given prefix
  invalidate(prefix) {
    const toRemove = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(`pcms_cache_${prefix}`)) toRemove.push(k);
    }
    toRemove.forEach(k => sessionStorage.removeItem(k));
  },
};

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

// Auth
const Auth = {
  async login(username, password) {
    return apiFetch('POST', '/auth/login', { username, password });
  },
};

// Problems
const Problems = {
  async list(probStatus = 'active') {
    const cacheKey = `problems_list_${probStatus}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;
    const data = await apiFetch('GET', `/problems/?status=${probStatus}`);
    cache.set(cacheKey, data);
    return data;
  },
  async get(id) {
    const hit = cache.get(`problems_${id}`);
    if (hit) return hit;
    const data = await apiFetch('GET', `/problems/${id}/`);
    cache.set(`problems_${id}`, data);
    return data;
  },
  async create(formData) {
    const data = await apiFetch('POST', '/problems/', formData, true);
    cache.invalidate('problems');
    cache.invalidate('stats');
    return data;
  },
  async update(id, formData) {
    const data = await apiFetch('PUT', `/problems/${id}/`, formData, true);
    cache.invalidate('problems');
    return data;
  },
  async remove(id) {
    const data = await apiFetch('DELETE', `/problems/${id}/`);
    cache.invalidate('problems');
    cache.invalidate('stats');
    return data;
  },
  async retire(id) {
    const data = await apiFetch('POST', `/problems/${id}/retire/`);
    cache.invalidate('problems');
    cache.invalidate('stats');
    return data;
  },
  async restore(id) {
    const data = await apiFetch('POST', `/problems/${id}/restore/`);
    cache.invalidate('problems');
    cache.invalidate('stats');
    return data;
  },
  async bulkAction(ids, action) {
    const data = await apiFetch('POST', '/problems/bulk_action/', { ids, action });
    cache.invalidate('problems');
    cache.invalidate('stats');
    return data;
  },
  async renameCategory(oldName, newName) {
    const data = await apiFetch('POST', '/problems/rename_category/', { old_name: oldName, new_name: newName });
    cache.invalidate('problems');
    return data;
  },
};

// Competitions
const Competitions = {
  async list() {
    const hit = cache.get('competitions_list');
    if (hit) return hit;
    const data = await apiFetch('GET', '/competitions/');
    cache.set('competitions_list', data);
    return data;
  },
  async get(id) {
    const hit = cache.get(`competitions_${id}`);
    if (hit) return hit;
    const data = await apiFetch('GET', `/competitions/${id}/`);
    cache.set(`competitions_${id}`, data);
    return data;
  },
  async create(data) {
    const result = await apiFetch('POST', '/competitions/', data);
    cache.invalidate('competitions');
    cache.invalidate('stats');
    return result;
  },
  async update(id, data) {
    const result = await apiFetch('PUT', `/competitions/${id}/`, data);
    cache.invalidate('competitions');
    return result;
  },
  async remove(id) {
    const result = await apiFetch('DELETE', `/competitions/${id}/`);
    cache.invalidate('competitions');
    cache.invalidate('stats');
    return result;
  },
};

// Users (admin only) - cached with same TTL; invalidated on any write
const Users = {
  async list() {
    const hit = cache.get('users_list');
    if (hit) return hit;
    const data = await apiFetch('GET', '/users/');
    cache.set('users_list', data);
    return data;
  },
  async create(data) {
    const result = await apiFetch('POST', '/users/', data);
    cache.invalidate('users');
    return result;
  },
  async update(id, data) {
    const result = await apiFetch('PUT', `/users/${id}/`, data);
    cache.invalidate('users');
    return result;
  },
  async remove(id) {
    const result = await apiFetch('DELETE', `/users/${id}/`);
    cache.invalidate('users');
    return result;
  },
};

// Me (own profile)
const Me = {
  async get()         { return apiFetch('GET',   '/me'); },
  async update(data)  { return apiFetch('PATCH', '/me', data); },
};

// Stats (dashboard)
const Stats = {
  async get() {
    const hit = cache.get('stats');
    if (hit) return hit;
    const data = await apiFetch('GET', '/stats');
    cache.set('stats', data);
    return data;
  },
};

// Prefetch all cacheable endpoints
function prefetchAll() {
  Promise.allSettled([Problems.list('active'), Competitions.list(), Stats.get()]);
}

// Hover-based prefetch
function _setupHoverPrefetch() {
  const targets = {
    'index.html':        () => Promise.allSettled([Stats.get(), Problems.list('active'), Competitions.list()]),
    'problems.html':     () => Problems.list('active'),
    'competitions.html': () => Promise.allSettled([Competitions.list(), Problems.list('active')]),
  };
  document.querySelectorAll('#sidebar a[href]').forEach(link => {
    const fn = targets[link.getAttribute('href')];
    if (!fn) return;
    link.addEventListener('mouseenter', () => fn().catch(() => {}));
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _setupHoverPrefetch);
} else {
  _setupHoverPrefetch();
}
