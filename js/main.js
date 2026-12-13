/* ==========================================================
   Домівка — main.js
   ЛР3: мінімальний скрипт для адаптивного бургер-меню.
   Решта інтерактивності буде додана в ЛР4.
   ========================================================== */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initMenu();
});

/* ---------- Бургер-меню (ЛР3) ---------- */
function initMenu() {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
  };

  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
}
