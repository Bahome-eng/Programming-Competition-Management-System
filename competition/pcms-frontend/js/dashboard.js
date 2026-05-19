// dashboard.js - loads stat cards and recent tables.

const DIFFICULTY_BADGE = {
  practice: 'bg-success',
  novice:   'bg-warning text-dark',
  expert:   'bg-danger',
};

async function loadDashboard() {
  // Stats (only Problems and Competitions now)
  try {
    const stats = await Stats.get();
    const p  = document.getElementById('stat-problems');
    const c  = document.getElementById('stat-competitions');
    const pp = document.getElementById('stat-practice');
    const np = document.getElementById('stat-novice');
    const ep = document.getElementById('stat-expert');
    if (p)  p.textContent  = stats.problems          ?? '—';
    if (c)  c.textContent  = stats.competitions      ?? '—';
    if (pp) pp.textContent = stats.practice_problems ?? '0';
    if (np) np.textContent = stats.novice_problems   ?? '0';
    if (ep) ep.textContent = stats.expert_problems   ?? '0';
  } catch {
    // silently fail 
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
          <td>${escHtml(p.category || '—')}</td>
          <td>${p.difficulty ? `<span class="badge ${DIFFICULTY_BADGE[p.difficulty] || 'bg-secondary'}">${escHtml(p.difficulty)}</span>` : '<span class="text-muted">—</span>'}</td>
          <td>${escHtml(p.added_by || '—')}</td>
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
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No competitions yet.</td></tr>';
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
      </tr>
    `).join('');
  } catch (err) {
    const el = document.getElementById('recent-competitions-body');
    if (el) el.innerHTML = `<tr><td colspan="5" class="text-danger text-center py-3">${escHtml(err.message)}</td></tr>`;
  }
}

function escHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

loadDashboard();
