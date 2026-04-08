/**
 * dashboard.js – loads stat cards and recent tables.
 */

const CATEGORY_BADGE = {
  Practice: 'badge-practice',
  Novice:   'badge-novice',
  Advanced: 'badge-advanced',
};

async function loadDashboard() {
  // Stats
  try {
    const stats = await Stats.get();
    document.getElementById('stat-problems').textContent     = stats.problems      ?? '—';
    document.getElementById('stat-competitions').textContent = stats.competitions  ?? '—';
    document.getElementById('stat-users').textContent        = stats.users         ?? '—';
    document.getElementById('stat-latest').textContent       = stats.latest_year   ?? '—';
  } catch {
    // silently fail – stats are non-critical
  }

  // Recent problems (last 5)
  try {
    const problems = await Problems.list();
    const tbody = document.getElementById('recent-problems-body');
    const recent = problems.slice(-5).reverse();

    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">No problems yet.</td></tr>';
      return;
    }

    tbody.innerHTML = recent.map(p => `
      <tr>
        <td><strong>${escHtml(p.title)}</strong></td>
        <td><span class="badge ${CATEGORY_BADGE[p.category] || 'bg-secondary'}">${escHtml(p.category)}</span></td>
        <td>${escHtml(p.added_by || '—')}</td>
        <td>
          <a href="problems.html" class="btn btn-sm btn-outline-primary">View</a>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('recent-problems-body').innerHTML =
      `<tr><td colspan="4" class="text-danger text-center py-3">${err.message}</td></tr>`;
  }

  // Recent competitions
  try {
    const comps = await Competitions.list();
    const tbody = document.getElementById('recent-competitions-body');
    const recent = comps.slice(-5).reverse();

    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No competitions yet.</td></tr>';
      return;
    }

    tbody.innerHTML = recent.map(c => `
      <tr>
        <td><strong>${c.year}</strong></td>
        <td>${c.novice_count ?? 0}</td>
        <td>${c.advanced_count ?? 0}</td>
        <td><span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'}">${c.status}</span></td>
        <td><a href="competitions.html" class="btn btn-sm btn-outline-success">View</a></td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('recent-competitions-body').innerHTML =
      `<tr><td colspan="5" class="text-danger text-center py-3">${err.message}</td></tr>`;
  }
}

/** Escape HTML to prevent XSS */
function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

loadDashboard();
