/* ---------- 3.2 Підсвітка меню при наведенні (JS-класом, не CSS) ---------- */
export function initNavHover() {
  document.querySelectorAll('.nav__link').forEach((link) => {
    link.addEventListener('mouseenter', () => link.classList.add('is-hovered'));
    link.addEventListener('mouseleave', () => link.classList.remove('is-hovered'));
  });
}

/* ---------- 3.2 Розмір шрифту стрілками вгору / вниз ---------- */
export function initFontSizeKeys() {
  let fontSize = 16;

  document.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' && fontSize < 24) {
      fontSize += 1;
    } else if (event.key === 'ArrowDown' && fontSize > 12) {
      fontSize -= 1;
    } else {
      return;
    }
    event.preventDefault();
    document.documentElement.style.fontSize = fontSize + 'px';
  });
}
