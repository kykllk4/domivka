/* ==========================================================
   Домівка - main.js (ЛР4: DOM, події, форми, LocalStorage)
   Робота з сервером (вхід, каталог, кабінет) - у файлах api.js і account.js
   Підключається на всіх сторінках: <script src="./js/main.js"></script>
   ========================================================== */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initMenu();          // бургер-меню (ЛР3)
  initTheme();         // 3.1 зміна теми + 5. LocalStorage
  highlightUrgent();   // 2.1 зміна стилю елементів .tag--urgent
  appendNote();        // 2.1 новий <p> у кінці <main>
  showCurrentDate();   // 2.2 поточна дата у футері
  initShowMore();      // 2.2 кнопка «Показати більше»
  initNavHover();      // 3.2 підсвітка меню при наведенні
  initFontSizeKeys();  // 3.2 розмір шрифту стрілками вгору / вниз
  initForms();         // 4. обробка submit і валідація форм
});

/* ---------- Бургер-меню (ЛР3) ---------- */
function initMenu() {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
  });
}

/* ---------- 3.1 Перемикання теми + 5. збереження в LocalStorage ---------- */
function initTheme() {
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

/* ---------- 2.1 Маніпуляція елементами ---------- */
// Знаходимо всі елементи з класом .tag--urgent («терміново») і змінюємо їм стиль.
function highlightUrgent() {
  const urgentTags = document.querySelectorAll('.tag--urgent');
  urgentTags.forEach((tag) => {
    tag.style.backgroundColor = '#E07A3F';
    tag.style.color = '#FFFFFF';
  });
}

// Додаємо новий елемент <p> у кінець <main> через createElement() + append().
function appendNote() {
  const main = document.querySelector('main');
  if (!main) return;

  const note = document.createElement('p');
  note.className = 'visit-note container';
  note.textContent = 'Порада: стрілки вгору і вниз на клавіатурі змінюють розмір шрифту на сторінці.';
  main.append(note);
}

/* ---------- 2.2 Поточна дата у футері ---------- */
function showCurrentDate() {
  const el = document.getElementById('current-date');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleDateString('uk-UA');
  el.setAttribute('datetime', now.toISOString().slice(0, 10));
}

/* ---------- 2.2 Кнопка «Показати більше» (акордеон) ---------- */
function initShowMore() {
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

/* ---------- 3.2 Підсвітка меню при наведенні (JS-класом, не CSS) ---------- */
function initNavHover() {
  document.querySelectorAll('.nav__link').forEach((link) => {
    link.addEventListener('mouseenter', () => link.classList.add('is-hovered'));
    link.addEventListener('mouseleave', () => link.classList.remove('is-hovered'));
  });
}

/* ---------- 3.2 Розмір шрифту стрілками вгору / вниз ---------- */
function initFontSizeKeys() {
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

/* ---------- 4. Форми: submit, читання даних, валідація ---------- */
// правила перевірки для полів за їх атрибутом name
const RULES = {
  name: {
    check: (value) => value.trim().length >= 3,
    message: 'Ім’я має містити щонайменше 3 символи.',
  },
  email: {
    // містить @ і домен із крапкою
    check: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()),
    message: 'Введіть коректний email, наприклад name@gmail.com.',
  },
  phone: {
    check: (value) => value.replace(/\D/g, '').length >= 10,
    message: 'Номер телефону має містити щонайменше 10 цифр.',
  },
  city: {
    check: (value) => value !== '',
    message: 'Оберіть місто зі списку.',
  },
  message: {
    check: (value) => value.trim().length >= 10,
    message: 'Повідомлення має містити щонайменше 10 символів.',
  },
  password: {
    check: (value) => value.length >= 8,
    message: 'Пароль має містити щонайменше 8 символів.',
  },
};

function initForms() {
  document.querySelectorAll('form[data-validate]').forEach((form) => {
    form.noValidate = true; // вимикаємо стандартні підказки браузера - перевіряє JS

    form.addEventListener('submit', (event) => {
      event.preventDefault(); // 4.1 забороняємо стандартну відправку

      // 4.1 зчитуємо дані з усіх полів форми та виводимо в консоль
      const formData = new FormData(form);
      const data = {};
      formData.forEach((value, key) => {
        data[key] = value;
      });
      console.log('Дані форми:', data);

      // 4.2 власна валідація
      let isValid = true;
      form.querySelectorAll('.field__control').forEach((control) => {
        if (!validateField(control)) isValid = false;
      });

      const result = form.querySelector('.form__result');

      // якщо сайт працює через сервер, js/api.js надсилає дані на бекенд
      if (isValid && typeof sendForm === 'function') {
        sendForm(form);
        return;
      }

      if (isValid) {
        form.reset();
        result.className = 'form__result form__result--success';
        result.textContent = 'Форма успішно надіслана!';
      } else {
        result.className = 'form__result';
        result.textContent = '';
      }
    });
  });
}

function validateField(control) {
  const field = control.closest('.field');
  const error = field.querySelector('.field__error');
  const rule = RULES[control.name];
  let message = '';

  if (rule && !rule.check(control.value)) {
    message = rule.message;
  }

  // при помилці - червона рамка та текст під полем
  field.classList.toggle('field--error', message !== '');
  if (error) error.textContent = message;
  return message === '';
}
