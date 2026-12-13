/* ---------- 2.1 Маніпуляція елементами ---------- */
// Знаходимо всі елементи з класом .tag--urgent («терміново») і змінюємо їм стиль.
export function highlightUrgent() {
  const urgentTags = document.querySelectorAll('.tag--urgent');
  urgentTags.forEach((tag) => {
    tag.style.backgroundColor = '#E07A3F';
    tag.style.color = '#FFFFFF';
  });
}

// Додаємо новий елемент <p> у кінець <main> через createElement() + append().
export function appendNote() {
  const main = document.querySelector('main');
  if (!main) return;

  const note = document.createElement('p');
  note.className = 'visit-note container';
  note.textContent = 'Порада: стрілки вгору і вниз на клавіатурі змінюють розмір шрифту на сторінці.';
  main.append(note);
}

/* ---------- 2.2 Поточна дата у футері ---------- */
export function showCurrentDate() {
  const el = document.getElementById('current-date');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('uk-UA');
  el.setAttribute('datetime', now.toISOString().slice(0, 10));
}

/* ---------- 2.2 Кнопка «Показати більше» (акордеон) ---------- */
export function initShowMore() {
  document.querySelectorAll('.show-more').forEach((btn) => {
    const block = document.getElementById(btn.getAttribute('aria-controls'));
    if (!block) return;

    btn.addEventListener('click', () => {
      block.hidden = !block.hidden;
      btn.setAttribute('aria-expanded', String(!block.hidden));
      btn.textContent = block.hidden ? 'Показати більше' : 'Згорнути';
    });
  });
}
