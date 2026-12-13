/* ==========================================================
   validation.js - серверна перевірка полів форм.
   Ті самі правила, що й у js/main.js: даним із браузера довіряти не можна,
   тому сервер перевіряє їх ще раз.
   ========================================================== */
'use strict';

const RULES = {
  name: { check: (v) => v.trim().length >= 3, message: 'Ім’я має містити щонайменше 3 символи.' },
  email: { check: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), message: 'Введіть коректний email, наприклад name@gmail.com.' },
  phone: { check: (v) => v.replace(/\D/g, '').length >= 10, message: 'Номер телефону має містити щонайменше 10 цифр.' },
  city: { check: (v) => v.trim() !== '', message: 'Оберіть місто зі списку.' },
  message: { check: (v) => v.trim().length >= 10, message: 'Повідомлення має містити щонайменше 10 символів.' },
  password: { check: (v) => v.length >= 8, message: 'Пароль має містити щонайменше 8 символів.' },
};

// перевіряє перелічені поля; повертає об’єкт { поле: текст помилки }
function checkFields(body, fields) {
  const errors = {};
  for (const field of fields) {
    const value = String(body[field] ?? '');
    if (!RULES[field].check(value)) errors[field] = RULES[field].message;
  }
  return errors;
}

// обрізає рядок до потрібної довжини
function str(value, max = 2000) {
  return String(value ?? '').trim().slice(0, max);
}

module.exports = { RULES, checkFields, str };
