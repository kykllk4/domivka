/* ==========================================================
   Домівка — main.js (ЛР4: DOM, події, форми, LocalStorage)
   Підключається на всіх сторінках: <script src="./js/main.js"></script>
   ========================================================== */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initMenu();
  initTheme();
  highlightUrgent();
  appendVisitNote();
  showCurrentDate();
  initShowMore();
  initNavHover();
  initFontSizeKeys();
  initForms();
  initPetFilters();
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

/* ---------- 3.1 Перемикання теми + 5. LocalStorage ---------- */
const THEME_KEY = 'domivka-theme';

function initTheme() {
  const btn = document.getElementById('theme-toggle');
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'dark');

  if (!btn) return;
  btn.addEventListener('click', () => {
    const isDark = !document.body.classList.contains('dark-theme');
    applyTheme(isDark);
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  });
}

function applyTheme(isDark) {
  document.body.classList.toggle('dark-theme', isDark);
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', String(isDark));
    const text = btn.querySelector('.theme-toggle__text');
    if (text) text.textContent = isDark ? 'Світла тема' : 'Темна тема';
  }
}

/* ---------- 2.1 Маніпуляція елементами ---------- */
// Знаходимо всі елементи з класом .tag--urgent («терміново») і змінюємо їм стиль,
// а картки таких тварин виділяємо помаранчевою рамкою.
function highlightUrgent() {
  const urgentTags = document.querySelectorAll('.tag--urgent');
  urgentTags.forEach((tag) => {
    tag.style.backgroundColor = '#E07A3F';
    tag.style.color = '#FFFFFF';
    const card = tag.closest('.pet-card');
    if (card) card.style.outline = '2px solid #E07A3F';
  });
}

// Додаємо новий елемент <p> у кінець <main> через createElement() + append().
function appendVisitNote() {
  const main = document.querySelector('main');
  if (!main) return;

  const VISIT_KEY = 'domivka-last-visit';
  const last = localStorage.getItem(VISIT_KEY);
  const userName = localStorage.getItem('domivka-user-name');

  const note = document.createElement('p');
  note.className = 'visit-note container';
  const greeting = userName ? `${userName}, раді бачити вас знову!` : 'Вітаємо на Домівці!';
  note.textContent = last
    ? `${greeting} Ваш попередній візит: ${new Date(last).toLocaleString('uk-UA')}.`
    : `${greeting} Порада: стрілки ↑ і ↓ на клавіатурі змінюють розмір шрифту.`;
  main.append(note);

  localStorage.setItem(VISIT_KEY, new Date().toISOString());
}

/* ---------- 2.2 Поточна дата у футері ---------- */
function showCurrentDate() {
  const el = document.getElementById('current-date');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('uk-UA', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  el.setAttribute('datetime', now.toISOString().slice(0, 10));
}

/* ---------- 2.2 Кнопка «Показати більше» (акордеон) ---------- */
function initShowMore() {
  document.querySelectorAll('.show-more').forEach((btn) => {
    const block = document.getElementById(btn.getAttribute('aria-controls'));
    if (!block) return;
    const openLabel = btn.textContent;
    const closeLabel = btn.dataset.moreLabel || 'Згорнути';

    btn.addEventListener('click', () => {
      const willOpen = block.hidden;
      block.hidden = !willOpen;
      btn.setAttribute('aria-expanded', String(willOpen));
      btn.textContent = willOpen ? closeLabel : openLabel;
    });
  });
}

/* ---------- 3.2 Підсвітка меню при наведенні (JS-класом) ---------- */
function initNavHover() {
  document.querySelectorAll('.nav__link').forEach((link) => {
    link.addEventListener('mouseenter', () => link.classList.add('is-hovered'));
    link.addEventListener('mouseleave', () => link.classList.remove('is-hovered'));
  });
}

/* ---------- 3.2 Розмір шрифту стрілками ↑ / ↓ ---------- */
const FONT_KEY = 'domivka-font-size';
const FONT_MIN = 12;
const FONT_MAX = 24;

function initFontSizeKeys() {
  const saved = Number(localStorage.getItem(FONT_KEY));
  if (saved) setFontSize(saved, false);

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    // не заважаємо введенню тексту та вибору у списках
    if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;

    e.preventDefault();
    const current = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const next = e.key === 'ArrowUp' ? current + 1 : current - 1;
    setFontSize(next, true);
  });
}

function setFontSize(px, announce) {
  const size = Math.min(FONT_MAX, Math.max(FONT_MIN, px));
  document.documentElement.style.fontSize = size + 'px';
  localStorage.setItem(FONT_KEY, String(size));
  if (announce) showToast(`Розмір шрифту: ${size}px`);
}

let toastTimer;
function showToast(text) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.append(toast);
  }
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1400);
}

/* ---------- 4. Форми: submit, читання даних, валідація ---------- */
const MESSAGES = {
  name: 'Ім’я має містити щонайменше 3 символи.',
  email: 'Введіть коректний email, наприклад name@gmail.com.',
  phone: 'Введіть номер телефону: щонайменше 10 цифр.',
  message: 'Повідомлення має містити щонайменше 10 символів.',
  city: 'Оберіть місто зі списку.',
  required: 'Це поле обов’язкове.',
};

const RULES = {
  name: (v) => v.trim().length >= 3,
  // містить @, щось до нього та домен із крапкою після
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
  phone: (v) => v.replace(/\D/g, '').length >= 10,
  message: (v) => v.trim().length >= 10,
  city: (v) => v !== '',
};

function initForms() {
  document.querySelectorAll('form[data-validate]').forEach((form) => {
    form.noValidate = true; // вимикаємо стандартні підказки браузера — перевіряє JS

    // підставляємо збережене ім’я користувача
    const savedName = localStorage.getItem('domivka-user-name');
    const nameInput = form.elements.namedItem('name');
    if (savedName && nameInput && !nameInput.value) nameInput.value = savedName;

    // перевірка поля одразу після виходу з нього
    form.querySelectorAll('.field__control').forEach((control) => {
      control.addEventListener('blur', () => {
        if (control.value) validateField(control);
      });
      control.addEventListener('input', () => {
        if (control.closest('.field').classList.contains('field--error')) validateField(control);
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault(); // 4.1 забороняємо стандартну відправку

      // 4.1 зчитуємо дані з усіх полів форми
      const formData = new FormData(form);
      const data = {};
      formData.forEach((value, key) => {
        data[key] = data[key] ? [].concat(data[key], value) : value;
      });
      console.log(`Форма «${form.id}»:`, data);

      // 4.2 власна валідація
      const controls = [...form.querySelectorAll('.field__control')];
      const results = controls.map(validateField);
      const groupsOk = validateGroups(form);
      const result = form.querySelector('.form__result');

      if (results.every(Boolean) && groupsOk) {
        if (data.name) localStorage.setItem('domivka-user-name', String(data.name).trim());
        form.reset();
        controls.forEach((c) => c.closest('.field').classList.remove('field--valid'));
        result.className = 'form__result form__result--success';
        result.textContent = 'Форма успішно надіслана!';
      } else {
        result.className = 'form__result form__result--error';
        result.textContent = 'Перевірте поля, позначені червоним.';
        const firstError = form.querySelector('.field--error .field__control, .field--error input');
        if (firstError) firstError.focus();
      }
    });
  });
}

function validateField(control) {
  const field = control.closest('.field');
  const error = field.querySelector('.field__error');
  const name = control.name;
  const value = control.value;
  let message = '';

  if (RULES[name]) {
    if (!RULES[name](value)) message = MESSAGES[name];
  } else if (control.required && !value.trim()) {
    message = MESSAGES.required;
  }

  field.classList.toggle('field--error', Boolean(message));
  field.classList.toggle('field--valid', !message && value !== '');
  control.setAttribute('aria-invalid', String(Boolean(message)));
  if (error) {
    error.textContent = message;
    control.setAttribute('aria-describedby', error.id);
  }
  return !message;
}

// радіокнопки та обов’язкові чекбокси
function validateGroups(form) {
  let ok = true;
  form.querySelectorAll('input[type="radio"][required]').forEach((radio) => {
    const group = form.querySelectorAll(`input[name="${radio.name}"]`);
    const checked = [...group].some((r) => r.checked);
    radio.closest('.field').classList.toggle('field--error', !checked);
    if (!checked) ok = false;
  });
  form.querySelectorAll('input[type="checkbox"][required]').forEach((box) => {
    box.closest('.choice').classList.toggle('choice--error', !box.checked);
    if (!box.checked) ok = false;
  });
  return ok;
}

/* ---------- Бонус: фільтр каталогу без перезавантаження ---------- */
function initPetFilters() {
  const form = document.getElementById('filters');
  const grid = document.getElementById('pets-grid');
  if (!form || !grid) return;
  const count = document.getElementById('pets-count');

  const apply = () => {
    const kind = form.elements.kind.value;
    const city = form.elements.city.value;
    const age = form.elements.age.value;
    let shown = 0;
    grid.querySelectorAll('.pet-card').forEach((card) => {
      const match = (kind === 'all' || card.dataset.kind === kind)
        && (city === 'all' || card.dataset.city === city)
        && (age === 'all' || card.dataset.age === age);
      card.classList.toggle('is-hidden', !match);
      if (match) shown += 1;
    });
    count.textContent = shown
      ? `Знайдено тварин: ${shown}`
      : 'За цими фільтрами тварин немає. Спробуйте інше місто чи вік.';
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    apply();
  });
  form.addEventListener('change', apply);
}
