/* ==========================================================
   Домівка — api.js: робота сайту з сервером (REST API)
   Каталог із фільтрами, пошуком і сортуванням, картка тварини з галереєю,
   «Обрані», «Поділитися», вхід і реєстрація, відправка форм на сервер,
   потреби притулків, FAQ, історії та тексти сторінок із бази даних.
   Якщо сторінку відкрито без сервера, файл нічого не змінює:
   сайт працює як статичний (ЛР2–ЛР4).
   ========================================================== */
'use strict';

let currentUser = null;   // поточний користувач або null
let favoriteIds = new Set(); // id обраних тварин

/* ---------- Запит до API: повертає JSON або кидає помилку з текстом від сервера ---------- */
async function api(url, options = {}) {
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: options.body ? { 'Content-Type': 'application/json' } : {},
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Помилка сервера.');
    error.errors = data.errors || {};
    error.status = response.status;
    throw error;
  }
  return data;
}

// створення елемента: el('p', { className: 'x' }, 'текст', іншийЕлемент)
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('data-') || key.startsWith('aria-')) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

document.addEventListener('DOMContentLoaded', async () => {
  if (location.protocol === 'file:') return; // без сервера — статичний сайт

  try {
    currentUser = (await api('/api/auth/me')).user;
  } catch {
    return; // сервер не відповідає — лишаємо статичний вміст
  }
  window.sendForm = sendForm; // тепер main.js надсилатиме форми на сервер

  if (currentUser) {
    const favs = await api('/api/favorites');
    favoriteIds = new Set(favs.pets.map((p) => p.id));
  }

  updateAccountLink();
  initCatalog();
  initPetPage();
  loadNeeds();
  loadShelters();
  loadFaq();
  loadStories();
  loadContent();
});

/* ---------- Кнопка «Увійти» / «Кабінет» у шапці ---------- */
function updateAccountLink() {
  const link = document.getElementById('account-link');
  if (!link || !currentUser) return;
  link.textContent = 'Кабінет';
  link.href = 'account.html';
  link.title = currentUser.name;
}

/* ================= Каталог тварин ================= */
function petCard(pet, heading) {
  const tags = el('ul', { className: 'pet-card__tags' });
  if (pet.urgent) tags.append(el('li', { className: 'tag tag--urgent' }, 'терміново'));
  if (pet.status === 'reserved') tags.append(el('li', { className: 'tag tag--reserved' }, 'заброньована'));
  pet.tags.forEach((t) => tags.append(el('li', { className: 'tag' }, t)));

  const card = el('article', { className: 'pet-card' },
    el('a', { className: 'pet-card__link', href: `pet.html?id=${encodeURIComponent(pet.slug)}` },
      el('div', { className: 'pet-card__media' },
        el('img', { src: pet.images[0], alt: pet.image_alt, width: 640, height: 800, loading: 'lazy' })),
      el('div', { className: 'pet-card__body' },
        el(heading, { className: 'pet-card__name' }, pet.name),
        el('p', { className: 'pet-card__meta' }, `${pet.kind_label} · ${pet.sex_label} · ${pet.age_label} · ${pet.city}`),
        tags)));
  card.append(favButton(pet, 'fav fav--card'));
  return card;
}

// кнопка-сердечко «До обраних»
function favButton(pet, className) {
  const btn = el('button', { className, type: 'button' });
  const render = () => {
    const on = favoriteIds.has(pet.id);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? `Прибрати ${pet.name} з обраних` : `Додати ${pet.name} до обраних`);
    btn.textContent = className.includes('btn') ? (on ? '♥ В обраних' : '♡ До обраних') : (on ? '♥' : '♡');
  };
  render();
  btn.addEventListener('click', async () => {
    if (!currentUser) { location.href = 'login.html'; return; }
    const on = favoriteIds.has(pet.id);
    await api(`/api/favorites/${pet.id}`, { method: on ? 'DELETE' : 'POST' });
    if (on) favoriteIds.delete(pet.id); else favoriteIds.add(pet.id);
    render();
  });
  return btn;
}

async function initCatalog() {
  const grid = document.querySelector('[data-pets]');
  if (!grid) return;
  const limit = grid.dataset.pets === 'all' ? Infinity : Number(grid.dataset.pets);
  const heading = limit === Infinity ? 'h2' : 'h3';
  const form = document.getElementById('filters');
  const count = document.getElementById('pets-count');

  async function load() {
    const params = new URLSearchParams();
    if (form) new FormData(form).forEach((value, key) => { if (value) params.set(key, value); });
    const data = await api(`/api/pets?${params}`);

    grid.replaceChildren(...data.pets.slice(0, limit).map((p) => petCard(p, heading)));
    if (count) count.textContent = data.pets.length ? `Знайдено тварин: ${data.pets.length}` : 'За цими умовами тварин не знайдено. Змініть фільтри.';
    if (typeof highlightUrgent === 'function') highlightUrgent(); // стиль «терміново» з main.js

    // список міст для фільтра — з бази
    const citySelect = document.getElementById('f-city');
    if (citySelect && citySelect.options.length === 1) {
      data.cities.forEach((c) => citySelect.append(el('option', { value: c }, c)));
    }
  }

  if (form) {
    form.hidden = false;
    form.addEventListener('change', load);
    let timer;
    form.addEventListener('input', (e) => {
      if (e.target.name !== 'q') return;
      clearTimeout(timer);
      timer = setTimeout(load, 300); // пошук під час введення
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); load(); });
  }
  await load();
}

/* ================= Картка тварини ================= */
async function initPetPage() {
  if (!document.getElementById('pet-facts')) return;
  const slug = new URLSearchParams(location.search).get('id') || 'richi';

  let pet;
  try {
    pet = (await api(`/api/pets/${encodeURIComponent(slug)}`)).pet;
  } catch {
    document.getElementById('pet-title').textContent = 'Тварину не знайдено';
    document.getElementById('pet-lead').textContent = 'Можливо, вона вже знайшла дім. Перегляньте інших тварин у каталозі.';
    return;
  }

  document.title = `${pet.name}, ${pet.kind_label.toLowerCase()}, ${pet.age_label} — Домівка`;
  document.getElementById('pet-crumb').textContent = pet.name;
  document.getElementById('pet-title').textContent = pet.name;
  document.getElementById('pet-eyebrow').textContent = `${pet.kind_label} · ${pet.city} · притулок «${pet.shelter_name}»`;
  document.getElementById('pet-lead').textContent = pet.lead;

  // галерея фото
  const photo = document.getElementById('pet-photo');
  photo.src = pet.images[0];
  photo.alt = pet.image_alt;
  const gallery = document.getElementById('pet-gallery');
  if (pet.images.length > 1) {
    gallery.replaceChildren(...pet.images.map((src, i) => {
      const btn = el('button', { className: 'gallery__thumb', type: 'button', 'aria-label': `Фото ${i + 1}` },
        el('img', { src, alt: '', width: 96, height: 120 }));
      btn.addEventListener('click', () => { photo.src = src; });
      return btn;
    }));
    gallery.hidden = false;
  }

  // таблиця з даними
  const rows = [
    ['Вік', pet.age_label], ['Стать', pet.sex_label], ['Розмір', pet.size_label],
    ['Здоров’я', pet.health], ['Характер', pet.character], ['Статус', pet.status_label],
    ['Притулок', `«${pet.shelter_name}», ${pet.city}`],
    ['Контакти притулку', [pet.shelter_phone, pet.shelter_email].filter(Boolean).join(', ')],
  ];
  document.getElementById('pet-facts').replaceChildren(...rows.filter((r) => r[1])
    .map(([k, v]) => el('tr', {}, el('th', { scope: 'row' }, k), el('td', {}, v))));

  // історія: перший абзац видно, решта — під кнопкою «Показати більше»
  const paragraphs = pet.story.split(/\n\s*\n/).filter(Boolean);
  document.getElementById('pet-story-title').textContent = `Історія ${pet.name}`;
  document.getElementById('pet-story').textContent = paragraphs[0] || pet.lead;
  const more = document.getElementById('pet-more');
  more.replaceChildren(...paragraphs.slice(1).map((t) => el('p', {}, t)));
  const moreBtn = document.querySelector('[aria-controls="pet-more"]');
  if (moreBtn) moreBtn.hidden = paragraphs.length < 2;
  document.getElementById('pet-extra').hidden = pet.slug !== 'richi';

  // анкета на цю тварину
  document.getElementById('adopt-pet').value = pet.slug;
  document.getElementById('adopt-intro').textContent = `Анкету прочитає куратор притулку «${pet.shelter_name}» і зателефонує протягом двох робочих днів. Заповнення ні до чого не зобов’язує.`;
  document.getElementById('adopt-message-label').textContent = `Чому ви хочете взяти ${pet.name}?`;
  if (pet.status === 'adopted') document.getElementById('adopt').hidden = true;

  // «До обраних»
  const oldFav = document.getElementById('fav-btn');
  const fav = favButton(pet, 'btn btn--ghost');
  fav.id = 'fav-btn';
  oldFav.replaceWith(fav);

  initShare(pet);
}

/* ---------- Поділитися в соцмережах і месенджерах ---------- */
function initShare(pet) {
  const box = document.getElementById('share');
  const url = location.href;
  const text = `${pet.name} шукає дім — Домівка`;
  document.getElementById('share-tg').href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  document.getElementById('share-viber').href = `viber://forward?text=${encodeURIComponent(`${text} ${url}`)}`;
  document.getElementById('share-fb').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const copy = document.getElementById('share-copy');
  copy.addEventListener('click', async () => {
    await navigator.clipboard.writeText(url);
    copy.textContent = 'Посилання скопійовано';
  });
  box.hidden = false;
}

/* ================= Відправка форм на сервер (викликає main.js після валідації) ================= */
const FORM_TYPES = { 'adoption-form': 'adoption', 'volunteer-form': 'volunteer', 'contact-form': 'contact' };

function formToObject(form) {
  const data = {};
  new FormData(form).forEach((value, key) => {
    if (key in data) data[key] = [].concat(data[key], value); // кілька чекбоксів з однаковим name
    else data[key] = value;
  });
  return data;
}

// показує помилки від сервера під відповідними полями
function showServerErrors(form, errors) {
  for (const [name, message] of Object.entries(errors)) {
    const control = form.elements[name] || form.querySelector(`[data-name="${name}"]`);
    const field = control && control.closest && control.closest('.field');
    if (!field) continue;
    field.classList.add('field--error');
    const box = field.querySelector('.field__error');
    if (box) box.textContent = message;
  }
}

async function sendForm(form) {
  const result = form.querySelector('.form__result');
  const button = form.querySelector('[type="submit"]');
  const data = formToObject(form);
  button.disabled = true;

  try {
    if (form.id === 'login-form' || form.id === 'register-form') {
      await api(form.id === 'login-form' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body: data });
      location.href = 'account.html';
      return;
    }
    await api('/api/applications', { method: 'POST', body: { ...data, type: FORM_TYPES[form.id] } });
    form.reset();
    result.className = 'form__result form__result--success';
    result.textContent = currentUser
      ? 'Форма успішно надіслана! Статус анкети видно в особистому кабінеті.'
      : 'Форма успішно надіслана!';
  } catch (error) {
    showServerErrors(form, error.errors);
    result.className = 'form__result form__result--error';
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

/* ================= Дані сторінок із бази ================= */
// «Як допомогти»: актуальні потреби притулків
async function loadNeeds() {
  const body = document.getElementById('needs-body');
  if (!body) return;
  const { needs } = await api('/api/needs');
  body.replaceChildren(...needs.map((n) => el('tr', {},
    el('td', {}, `«${n.shelter_name}»`), el('td', {}, n.city), el('td', {}, n.text),
    el('td', {}, el('span', { className: n.urgent ? 'tag tag--urgent' : 'tag' }, n.urgent ? 'терміново' : 'актуально')))));
  if (typeof highlightUrgent === 'function') highlightUrgent();
}

// «Про нас»: притулки-партнери
async function loadShelters() {
  const list = document.getElementById('partners-list');
  if (!list) return;
  const { shelters } = await api('/api/shelters');
  list.replaceChildren(...shelters.map((s) => el('li', {},
    el('strong', {}, `«${s.name}»`), `, ${s.city}${s.description ? ': ' + s.description : ''}`)));
}

// «Контакти»: поширені запитання
async function loadFaq() {
  const box = document.getElementById('faq-list');
  if (!box) return;
  const { faq } = await api('/api/faq');
  box.replaceChildren(...faq.map((f) => el('details', { className: 'faq__item' },
    el('summary', { className: 'faq__q' }, f.question),
    el('div', { className: 'faq__a' }, el('p', {}, f.answer)))));
}

// головна: історії «Знайшли дім», які пройшли модерацію
async function loadStories() {
  const list = document.getElementById('stories-list');
  if (!list) return;
  const { stories } = await api('/api/stories');
  if (!stories.length) return;
  list.replaceChildren(...stories.map((s) => el('article', { className: 'story-card' },
    el('h3', { className: 'story-card__title' }, s.title),
    el('p', {}, s.text),
    el('p', { className: 'story__author' }, s.author))));
  document.getElementById('stories-more').hidden = false;
}

// тексти, які редагує адміністратор: елементи з атрибутом data-content
async function loadContent() {
  const blocks = document.querySelectorAll('[data-content]');
  if (!blocks.length) return;
  const { content } = await api('/api/content');
  const map = Object.fromEntries(content.map((c) => [c.key, c.value]));
  blocks.forEach((block) => {
    const value = map[block.dataset.content];
    if (!value) return;
    if (block.hasAttribute('data-list')) {
      block.replaceChildren(...value.split('\n').filter(Boolean).map((line) => el('li', {}, line)));
    } else {
      block.textContent = value;
    }
  });
}
