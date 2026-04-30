/**
 * dashboard.js – loads stat cards and recent tables.
 * NOTE: "Latest Competition" and "Users" stat cards have been removed
 * per UI redesign; Users count is shown on the Users tab instead.
 */

const CATEGORY_BADGE = {
  Practice: 'badge-practice',
  Novice:   'badge-novice',
  Advanced: 'badge-advanced',
};

async function loadDashboard() {
  // Stats (only Problems and Competitions now)
  try {
    const stats = await Stats.get();
    const p = document.getElementById('stat-problems');
    const c = document.getElementById('stat-competitions');
    if (p) p.textContent = stats.problems     ?? '—';
    if (c) c.textContent = stats.competitions ?? '—';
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
    } else {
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
    }
  } catch (err) {
    const el = document.getElementById('recent-problems-body');
    if (el) el.innerHTML = `<tr><td colspan="4" class="text-danger text-center py-3">${escHtml(err.message)}</td></tr>`;
  }

  // Recent competitions — now shows Practice, Novice, Advanced counts
  try {
    const comps = await Competitions.list();
    const tbody = document.getElementById('recent-competitions-body');
    const recent = comps.slice(-5).reverse();
    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No competitions yet.</td></tr>';
      return;
    }
    tbody.innerHTML = recent.map(c => `
      <tr>
        <td>
          <strong>${escHtml(c.name || c.year + ' Competition')}</strong>
          <div class="text-muted" style="font-size:0.75rem;">${c.year}</div>
        </td>
        <td>${c.practice_count ?? 0}</td>
        <td>${c.novice_count   ?? 0}</td>
        <td>${c.advanced_count ?? 0}</td>
        <td><span class="badge ${c.status === 'Published' ? 'bg-success' : 'bg-secondary'}">${c.status}</span></td>
        <td><a href="competitions.html" class="btn btn-sm btn-outline-success">View</a></td>
      </tr>
    `).join('');
  } catch (err) {
    const el = document.getElementById('recent-competitions-body');
    if (el) el.innerHTML = `<tr><td colspan="6" class="text-danger text-center py-3">${escHtml(err.message)}</td></tr>`;
  }
}

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

loadDashboard();
