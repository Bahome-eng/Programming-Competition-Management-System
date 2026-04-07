const AUTH_KEY = 'pcms_token';
const USER_KEY = 'pcms_user';

if (localStorage.getItem(AUTH_KEY)) {
  window.location.href = '/index/';
}

document.getElementById('toggle-pw').addEventListener('click', () => {
  const pw  = document.getElementById('password');
  const ico = document.querySelector('#toggle-pw i');
  if (pw.type === 'password') {
    pw.type = 'text';
    ico.classList.replace('bi-eye', 'bi-eye-slash');
  } else {
    pw.type = 'password';
    ico.classList.replace('bi-eye-slash', 'bi-eye');
  }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn      = document.getElementById('login-btn');
  const spinner  = document.getElementById('login-spinner');
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  if (!username || !password) { showAlert('Please enter both username and password.'); return; }

  btn.disabled = true;
  spinner.classList.remove('d-none');
  hideAlert();

  try {
    const tokenRes = await fetch('/api/v1/token/', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.json().catch(() => ({}));
      throw new Error(err.detail || 'Invalid username or password.');
    }

    const { access, refresh } = await tokenRes.json();
    localStorage.setItem(AUTH_KEY, access);
    if (refresh) localStorage.setItem('pcms_refresh', refresh);

    const meRes = await fetch('/api/v1/users/me/', {
      headers: { 'Authorization': `Bearer ${access}` },
    });

    let userObj = { username, role: 'contributor' };
    if (meRes.ok) {
      const me = await meRes.json();
      userObj = { id: me.id, username: me.username, role: me.role || 'contributor', school: me.school || '' };
    }

    localStorage.setItem(USER_KEY, JSON.stringify(userObj));
    window.location.href = '/index/';

  } catch (err) {
    showAlert(err.message || 'Login failed. Please try again.');
  } finally {
    btn.disabled = false;
    spinner.classList.add('d-none');
  }
});

function showAlert(msg) {
  const el = document.getElementById('login-alert');
  el.className = 'alert alert-danger';
  el.textContent = msg;
  el.classList.remove('d-none');
}

function hideAlert() {
  document.getElementById('login-alert').classList.add('d-none');
}
