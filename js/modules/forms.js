/* ---------- 4. Форми: submit, читання даних, валідація ---------- */
// правила перевірки для полів за їх атрибутом name
export const RULES = {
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

export function initForms() {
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
      if (isValid && typeof window.sendForm === 'function') {
        window.sendForm(form);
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

export function validateField(control) {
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
