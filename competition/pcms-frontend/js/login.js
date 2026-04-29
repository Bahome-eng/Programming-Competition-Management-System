/**

* login.js – handles the login form submission.
* No auth guard here (this IS the login page).
  */

if (sessionStorage.getItem('pcms_session')) {
  window.location.href = 'index.html';
  }
  
  // Password show/hide toggle
  document.getElementById('toggle-pw').addEventListener('click', function () {
  const pw = document.getElementById('password');
  const icon = this.querySelector('i');
  if (pw.type === 'password') {
  pw.type = 'text';
  icon.className = 'bi bi-eye-slash';
  } else {
  pw.type = 'password';
  icon.className = 'bi bi-eye';
  }
  });
  
  document.getElementById('login-form').addEventListener('submit', async function (e) {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const alertEl  = document.getElementById('login-alert');
  const btn      = document.getElementById('login-btn');
  const spinner  = document.getElementById('login-spinner');
  
  if (!username || !password) {
  showAlert(alertEl, 'danger', 'Please enter both username and password.');
  return;
  }
  
  btn.disabled = true;
  spinner.classList.remove('d-none');
  alertEl.classList.add('d-none');
  
  try {
  const data = await Auth.login(username, password);

  if (!data || !data.token) {
    throw new Error("Invalid login response");
  }

  setSession({ username: data.username, role: data.role, token: data.token });

  window.location.href = 'index.html';

  } catch (err) {
  showAlert(alertEl, 'danger', err.message || 'Invalid username or password.');
  } finally {
  btn.disabled = false;
  spinner.classList.add('d-none');
  }
  });
  
  function showAlert(el, type, message) {
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.classList.remove('d-none');
  }
  