/* ---------- 3.1 Перемикання теми + 5. збереження в LocalStorage ---------- */
export function initTheme() {
  const btn = document.getElementById('theme-toggle');

  // відновлюємо збережену тему
  if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-theme');
  }

  if (!btn) return;
  btn.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  });
}
