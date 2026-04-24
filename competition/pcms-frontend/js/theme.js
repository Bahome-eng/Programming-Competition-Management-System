/**
 * theme.js — Light/dark mode toggle.
 *
 * Applied to <html data-theme="...">. Defaults to the user's OS preference
 * on first visit, then persists their choice in localStorage under
 * "pcms_theme". Page templates include a button with id="theme-toggle";
 * clicking it flips between the two modes.
 *
 * This file is loaded *very* early (before the body renders) to avoid a
 * flash of unstyled / wrong-theme content.
 */

(function applyInitialTheme() {
  const saved = localStorage.getItem('pcms_theme');
  let theme;
  if (saved === 'dark' || saved === 'light') {
    theme = saved;
  } else {
    theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
      ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('pcms_theme', next);
  updateThemeToggleIcon();
}

function updateThemeToggleIcon() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const theme = document.documentElement.getAttribute('data-theme') || 'light';
  const icon = btn.querySelector('i');
  if (!icon) return;
  // Show the icon for the theme you'll switch TO
  icon.className = theme === 'light' ? 'bi bi-moon-stars-fill' : 'bi bi-sun-fill';
  btn.setAttribute('title', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
  btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
}

// Wire up the toggle once DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  updateThemeToggleIcon();
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.addEventListener('click', toggleTheme);
});
