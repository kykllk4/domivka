/* ==========================================================
   Домівка - account.js: особистий кабінет
   Користувач: профіль, мої анкети, обрані, моя історія «Знайшли дім».
   Куратор: тварини притулку, анкети на них, потреби притулку.
   Адміністратор: модерація, тварини, анкети та звернення, користувачі,
   притулки, потреби, FAQ і тексти сторінок.
   Використовує функції api(), el() і petCard() з файлу api.js.
   ========================================================== */
'use strict';

const ROLE_LABELS = { user: 'користувач', curator: 'куратор притулку', admin: 'адміністратор' };
const PET_STATUS = { available: 'шукає дім', reserved: 'заброньована', adopted: 'знайшла дім' };
const APP_STATUS = { pending: 'на розгляді', approved: 'схвалена', rejected: 'відхилена' };
let me = null;
let shelters = [];

document.addEventListener('DOMContentLoaded', async () => {
  const app = document.getElementById('account-app');
  if (!app || location.protocol === 'file:') return;

  try {
    me = (await api('/api/auth/me')).user;
  } catch {
    return;
  }
  if (!me) { location.href = 'login.html'; return; }
  shelters = (await api('/api/shelters')).shelters;

  document.getElementById('account-hello').textContent =
    `${me.name} · ${ROLE_LABELS[me.role]}${me.shelter_name ? ` «${me.shelter_name}»` : ''}`;
  const logout = document.getElementById('logout-btn');
  logout.hidden = false;
  logout.addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    location.href = 'index.html';
  });

  // розділи кабінету залежно від ролі
  const tabs = [['profile', 'Профіль', renderProfile]];
  if (me.role === 'user') {
    tabs.push(['my-apps', 'Мої анкети', renderMyApps], ['favorites', 'Обрані', renderFavorites], ['story', 'Моя історія', renderMyStory]);
  }
  if (me.role === 'curator') {
    tabs.push(['pets', 'Мої тварини', renderPets], ['apps', 'Анкети на тварин', renderApps],
      ['needs', 'Потреби притулку', renderNeeds], ['favorites', 'Обрані', renderFavorites]);
  }
  if (me.role === 'admin') {
    tabs.push(['moderation', 'Модерація', renderModeration], ['pets', 'Тварини', renderPets],
      ['apps', 'Анкети та звернення', renderApps], ['users', 'Користувачі', renderUsers],
      ['shelters', 'Притулки', renderShelters], ['needs', 'Потреби', renderNeeds], ['texts', 'FAQ і тексти', renderTexts]);
  }

  const nav = el('div', { className: 'account__tabs', role: 'tablist' });
  const panel = el('div', { className: 'account__panel', role: 'tabpanel' });
  app.replaceChildren(nav, panel);

  async function open(id) {
    const tab = tabs.find((t) => t[0] === id) || tabs[0];
    nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab[0])));
    panel.replaceChildren(el('p', {}, 'Завантаження...'));
    try {
      panel.replaceChildren(...[].concat(await tab[2]()));
    } catch (error) {
      panel.replaceChildren(el('p', { className: 'form__result form__result--error' }, error.message));
    }
    history.replaceState(null, '', `#${tab[0]}`);
  }

  tabs.forEach(([id, label]) => {
    const btn = el('button', { className: 'account__tab', type: 'button', role: 'tab', 'data-tab': id }, label);
    btn.addEventListener('click', () => open(id));
    nav.append(btn);
  });
  open(location.hash.slice(1));
});

/* ================= Допоміжні функції ================= */
function field(label, control, error = true) {
  if (!control.id) control.id = `f-${Math.random().toString(36).slice(2, 8)}`;
  return el('div', { className: 'field' },
    el('label', { className: 'field__label', htmlFor: control.id }, label),
    control,
    error ? el('p', { className: 'field__error', 'aria-live': 'polite' }) : null);
}
function input(name, value = '', type = 'text', props = {}) {
  return el('input', { className: 'field__control', name, value: value ?? '', type, ...props });
}
function textarea(name, value = '', rows = 3) {
  return el('textarea', { className: 'field__control', name, value: value ?? '', rows });
}
function select(name, options, value) {
  const s = el('select', { className: 'field__control', name });
  for (const [v, label] of Object.entries(options)) s.append(el('option', { value: v }, label));
  s.value = value ?? '';
  return s;
}
function shelterOptions() {
  return Object.fromEntries([['', 'Оберіть притулок'], ...shelters.map((s) => [s.id, `${s.name} (${s.city})`])]);
}
function title(text) { return el('h2', { className: 'section__title account__title' }, text); }
function date(value) { return new Date(value.replace(' ', 'T') + 'Z').toLocaleDateString('uk-UA'); }
function button(text, onClick, className = 'btn btn--ghost btn--sm') {
  const b = el('button', { className, type: 'button' }, text);
  b.addEventListener('click', onClick);
  return b;
}
function table(headers, rows) {
  if (!rows.length) return el('p', { className: 'account__empty' }, 'Поки що записів немає.');
  return el('div', { className: 'table-wrap' }, el('table', { className: 'table' },
    el('thead', {}, el('tr', {}, ...headers.map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...rows.map((cells) => el('tr', {}, ...cells.map((c) => el('td', {}, c)))))));
}
// відправка форми кабінету: показує помилки від сервера під полями
function onSubmit(form, handler, successText) {
  form.noValidate = true;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = form.querySelector('.form__result');
    form.querySelectorAll('.field').forEach((f) => f.classList.remove('field--error'));
    form.querySelectorAll('.field__error').forEach((e) => { e.textContent = ''; });
    try {
      await handler(formToObject(form));
      result.className = 'form__result form__result--success';
      result.textContent = successText;
    } catch (error) {
      showServerErrors(form, error.errors || {});
      result.className = 'form__result form__result--error';
      result.textContent = error.message;
    }
  });
}
function resultBox() { return el('p', { className: 'form__result', role: 'status' }); }
function statusSelect(options, value, onChange) {
  const s = select('status', options, value);
  s.className = 'field__control field__control--sm';
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function reloadTab() { document.querySelector('.account__tab[aria-selected="true"]').click(); }

/* ================= Користувач ================= */
function renderProfile() {
  const form = el('form', { className: 'form account__form' },
    field('Ім’я', input('name', me.name)),
    field('Email', input('email', me.email, 'email', { disabled: true }), false),
    field('Телефон', input('phone', me.phone, 'tel', { placeholder: '+380 XX XXX XX XX' })),
    field('Місто', input('city', me.city)),
    el('button', { className: 'btn btn--primary', type: 'submit' }, 'Зберегти профіль'),
    resultBox());
  onSubmit(form, async (data) => { me = (await api('/api/auth/me', { method: 'PATCH', body: data })).user; }, 'Профіль збережено.');
  return [title('Мій профіль'), form];
}

async function renderMyApps() {
  const { applications } = await api('/api/applications/my');
  return [title('Мої анкети'), table(['Дата', 'Анкета', 'Тварина', 'Статус'], applications.map((a) => [
    date(a.created_at), a.type_label,
    a.pet_slug ? el('a', { href: `pet.html?id=${a.pet_slug}` }, a.pet_name) : '-',
    el('span', { className: `status status--${a.status}` }, a.status_label),
  ]))];
}

async function renderFavorites() {
  const { pets } = await api('/api/favorites');
  if (!pets.length) return [title('Обрані тварини'), el('p', { className: 'account__empty' }, 'Натисніть ♡ на картці тварини в каталозі, щоб додати її сюди.')];
  return [title('Обрані тварини'), el('div', { className: 'pets-grid' }, ...pets.map((p) => petCard(p, 'h3')))];
}

async function renderMyStory() {
  const form = el('form', { className: 'form account__form' },
    field('Заголовок', input('title', '', 'text', { placeholder: 'Наприклад: Кава вдома' })),
    field('Ваша історія', textarea('text', '', 5)),
    el('button', { className: 'btn btn--primary', type: 'submit' }, 'Надіслати на модерацію'),
    resultBox());
  onSubmit(form, async (data) => { await api('/api/stories', { method: 'POST', body: data }); form.reset(); },
    'Дякуємо! Історію опублікують після перевірки адміністратором.');
  const { stories } = await api('/api/stories/my');
  return [title('Розкажіть, як тварина знайшла дім'), form,
    el('h3', { className: 'subhead' }, 'Мої історії'),
    table(['Дата', 'Заголовок', 'Статус'], stories.map((s) => [date(s.created_at), s.title, s.approved ? 'опубліковано' : 'на модерації']))];
}

/* ================= Куратор і адміністратор: тварини ================= */
async function renderPets() {
  const { pets } = await api('/api/pets/manage');
  const box = el('div');
  const add = button('Додати тварину', () => box.replaceChildren(petForm(null)), 'btn btn--primary');
  if (me.role === 'curator' && !me.shelter_id) add.disabled = true;

  const rows = pets.map((p) => [
    el('img', { className: 'account__thumb', src: p.images[0], alt: '', width: 56, height: 56 }),
    el('a', { href: `pet.html?id=${p.slug}` }, p.name),
    me.role === 'admin' ? p.shelter_name : `${p.kind_label}, ${p.age_label}`,
    statusSelect(PET_STATUS, p.status, (status) => api(`/api/pets/${p.id}/status`, { method: 'PATCH', body: { status } })),
    p.approved ? 'опубліковано' : 'на модерації',
    el('span', { className: 'account__actions' },
      button('Редагувати', () => { box.replaceChildren(petForm(p)); box.scrollIntoView({ behavior: 'smooth' }); }),
      button('Видалити', async () => {
        if (!confirm(`Видалити картку «${p.name}»?`)) return;
        await api(`/api/pets/${p.id}`, { method: 'DELETE' });
        reloadTab();
      })),
  ]);
  return [title(me.role === 'admin' ? 'Усі тварини' : `Тварини притулку «${me.shelter_name || '-'}»`), add, box,
    table(['Фото', 'Кличка', me.role === 'admin' ? 'Притулок' : 'Дані', 'Статус', 'Модерація', ''], rows)];
}

function petForm(pet) {
  let images = pet ? [...pet.images] : [];
  const preview = el('div', { className: 'gallery' });
  const renderPreview = () => preview.replaceChildren(...images.map((src, i) => el('span', { className: 'gallery__item' },
    el('img', { src, alt: '', width: 96, height: 120 }),
    button('×', () => { images.splice(i, 1); renderPreview(); }, 'gallery__remove'))));
  renderPreview();

  const files = el('input', { className: 'field__control', type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true });
  files.addEventListener('change', async () => {
    for (const file of files.files) {
      // фото надсилаємо в JSON як data:image/...;base64 - сервер зберігає файл у images/uploads
      images.push(await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      }));
    }
    files.value = '';
    renderPreview();
  });

  const form = el('form', { className: 'form account__form account__form--wide' },
    el('h3', { className: 'form__title' }, pet ? `Редагувати: ${pet.name}` : 'Нова тварина'),
    el('div', { className: 'form__row' },
      field('Кличка', input('name', pet?.name)),
      field('Вид', select('kind', { '': 'Оберіть', cat: 'Кіт', dog: 'Собака' }, pet?.kind))),
    el('div', { className: 'form__row' },
      field('Стать', select('sex', { '': 'Оберіть', male: 'Хлопчик', female: 'Дівчинка' }, pet?.sex)),
      field('Вік, місяців', input('age_months', pet?.age_months, 'number', { min: 0, max: 300 }))),
    el('div', { className: 'form__row' },
      field('Розмір', select('size', { '': 'Оберіть', small: 'Малий', medium: 'Середній', large: 'Великий' }, pet?.size)),
      me.role === 'admin' ? field('Притулок', select('shelter_id', shelterOptions(), pet?.shelter_id)) : field('Теги через кому', input('tags', pet?.tags.join(', ')))),
    me.role === 'admin' ? field('Теги через кому', input('tags', pet?.tags.join(', '))) : null,
    field('Короткий опис', textarea('lead', pet?.lead, 2)),
    field('Характер', textarea('character', pet?.character, 2)),
    field('Стан здоров’я', textarea('health', pet?.health, 2)),
    field('Історія (абзаци через порожній рядок)', textarea('story', pet?.story, 5)),
    field('Опис фото для alt', input('image_alt', pet?.image_alt)),
    el('div', { className: 'field' }, el('span', { className: 'field__label' }, 'Фото (до 6, JPG/PNG/WebP до 2 МБ)'), preview, files,
      el('p', { className: 'field__error', 'data-name': 'images' })),
    el('label', { className: 'choice' }, el('input', { type: 'checkbox', name: 'urgent', value: '1', checked: Boolean(pet?.urgent) }), ' Терміново шукає дім'),
    el('button', { className: 'btn btn--primary', type: 'submit' }, pet ? 'Зберегти зміни' : 'Додати тварину'),
    resultBox());

  onSubmit(form, async (data) => {
    const body = { ...data, images };
    if (pet) await api(`/api/pets/${pet.id}`, { method: 'PUT', body });
    else await api('/api/pets', { method: 'POST', body });
    setTimeout(reloadTab, 1200);
  }, pet ? 'Зміни збережено.' : (me.role === 'admin' ? 'Тварину додано до каталогу.' : 'Тварину додано. Картка з’явиться в каталозі після перевірки адміністратором.'));
  return form;
}

/* ================= Анкети ================= */
async function renderApps() {
  const { applications } = await api('/api/applications');
  const rows = applications.map((a) => {
    const extra = Object.entries(a.extra).map(([k, v]) => `${k}: ${v}`).join('; ');
    return [
      date(a.created_at),
      a.type_label + (a.pet_name ? ` - ${a.pet_name}` : ''),
      el('span', {}, a.name, el('br'), el('a', { href: `mailto:${a.email}` }, a.email), a.phone ? el('br') : null, a.phone || null),
      el('span', {}, a.message, extra ? el('small', { className: 'account__extra' }, extra) : null),
      statusSelect(APP_STATUS, a.status, (status) => api(`/api/applications/${a.id}`, { method: 'PATCH', body: { status } })),
    ];
  });
  return [title(me.role === 'admin' ? 'Анкети, волонтерські заявки та звернення' : 'Анкети на усиновлення тварин притулку'),
    table(['Дата', 'Тип', 'Контакт', 'Повідомлення', 'Статус'], rows)];
}

/* ================= Потреби притулку ================= */
async function renderNeeds() {
  const { needs } = await api('/api/needs');
  const mine = me.role === 'admin' ? needs : needs.filter((n) => n.shelter_id === me.shelter_id);
  const form = el('form', { className: 'form account__form' },
    me.role === 'admin' ? field('Притулок', select('shelter_id', shelterOptions(), '')) : null,
    field('Що потрібно', input('text', '', 'text', { placeholder: 'Наприклад: корм для кошенят' })),
    el('label', { className: 'choice' }, el('input', { type: 'checkbox', name: 'urgent', value: '1' }), ' Терміново'),
    el('button', { className: 'btn btn--primary', type: 'submit' }, 'Опублікувати'),
    resultBox());
  onSubmit(form, async (data) => { await api('/api/needs', { method: 'POST', body: data }); setTimeout(reloadTab, 800); }, 'Потребу опубліковано на сторінці «Як допомогти».');
  return [title('Актуальні потреби'), form, table(['Притулок', 'Потреба', 'Терміновість', ''], mine.map((n) => [
    `«${n.shelter_name}»`, n.text, n.urgent ? 'терміново' : 'актуально',
    button('Видалити', async () => { await api(`/api/needs/${n.id}`, { method: 'DELETE' }); reloadTab(); }),
  ]))];
}

/* ================= Адміністратор ================= */
async function renderModeration() {
  const [{ pets }, { stories }] = await Promise.all([api('/api/pets/manage'), api('/api/stories/all')]);
  const pendingPets = pets.filter((p) => !p.approved);
  const approve = (url, approved) => async () => { await api(url, { method: 'PATCH', body: { approved } }); reloadTab(); };
  return [
    title('Картки тварин на модерації'),
    table(['Фото', 'Кличка', 'Притулок', 'Опис', ''], pendingPets.map((p) => [
      el('img', { className: 'account__thumb', src: p.images[0], alt: '', width: 56, height: 56 }),
      el('a', { href: `pet.html?id=${p.slug}` }, p.name), p.shelter_name, p.lead,
      button('Опублікувати', approve(`/api/pets/${p.id}/approve`, true), 'btn btn--primary btn--sm'),
    ])),
    el('h2', { className: 'section__title account__title' }, 'Історії «Знайшли дім»'),
    table(['Дата', 'Автор', 'Історія', 'Статус', ''], stories.map((s) => [
      date(s.created_at), s.author, el('span', {}, el('strong', {}, s.title), el('br'), s.text),
      s.approved ? 'опубліковано' : 'на модерації',
      el('span', { className: 'account__actions' },
        s.approved ? button('Зняти', approve(`/api/stories/${s.id}`, false)) : button('Опублікувати', approve(`/api/stories/${s.id}`, true), 'btn btn--primary btn--sm'),
        button('Видалити', async () => { await api(`/api/stories/${s.id}`, { method: 'DELETE' }); reloadTab(); })),
    ])),
  ];
}

async function renderUsers() {
  const { users } = await api('/api/users');
  const rows = users.map((u) => {
    const role = select('role', { user: 'користувач', curator: 'куратор', admin: 'адміністратор' }, u.role);
    const shelter = select('shelter_id', shelterOptions(), u.shelter_id ?? '');
    role.className = shelter.className = 'field__control field__control--sm';
    const msg = el('small', { className: 'account__extra' });
    const save = async (body) => {
      try { await api(`/api/users/${u.id}`, { method: 'PATCH', body }); msg.textContent = 'Збережено'; }
      catch (error) { msg.textContent = error.message; }
    };
    const isMe = u.id === me.id;
    role.disabled = shelter.disabled = isMe;
    return [
      el('span', {}, u.name, el('br'), el('small', {}, u.email)),
      role, shelter,
      u.blocked ? 'заблоковано' : 'активний',
      el('span', { className: 'account__actions' },
        isMe ? null : button('Зберегти роль', () => save({ role: role.value, shelter_id: shelter.value })),
        isMe ? null : button(u.blocked ? 'Розблокувати' : 'Заблокувати', async () => { await save({ blocked: !u.blocked }); reloadTab(); }),
        msg),
    ];
  });
  return [title('Користувачі'), el('p', {}, 'Щоб призначити куратора, оберіть роль «куратор» і його притулок.'),
    table(['Користувач', 'Роль', 'Притулок', 'Стан', ''], rows)];
}

async function renderShelters() {
  shelters = (await api('/api/shelters')).shelters;
  const box = el('div');
  const shelterForm = (s) => {
    const form = el('form', { className: 'form account__form' },
      el('h3', { className: 'form__title' }, s ? `Редагувати: ${s.name}` : 'Новий притулок'),
      el('div', { className: 'form__row' }, field('Назва', input('name', s?.name)), field('Місто', input('city', s?.city))),
      field('Короткий опис', input('description', s?.description)),
      el('div', { className: 'form__row' }, field('Телефон', input('phone', s?.phone, 'tel')), field('Email', input('email', s?.email, 'email'))),
      el('button', { className: 'btn btn--primary', type: 'submit' }, 'Зберегти'),
      resultBox());
    onSubmit(form, async (data) => {
      await api(s ? `/api/shelters/${s.id}` : '/api/shelters', { method: s ? 'PUT' : 'POST', body: data });
      setTimeout(reloadTab, 800);
    }, 'Притулок збережено.');
    return form;
  };
  return [title('Притулки-партнери'), button('Додати притулок', () => box.replaceChildren(shelterForm(null)), 'btn btn--primary'), box,
    table(['Назва', 'Місто', 'Контакти', ''], shelters.map((s) => [
      s.name, s.city, [s.phone, s.email].filter(Boolean).join(', '),
      el('span', { className: 'account__actions' },
        button('Редагувати', () => box.replaceChildren(shelterForm(s))),
        button('Видалити', async () => {
          if (!confirm(`Видалити притулок «${s.name}»?`)) return;
          try { await api(`/api/shelters/${s.id}`, { method: 'DELETE' }); reloadTab(); } catch (error) { alert(error.message); }
        })),
    ]))];
}

async function renderTexts() {
  const [{ faq }, { content }] = await Promise.all([api('/api/faq'), api('/api/content')]);

  const faqForm = (f) => {
    const form = el('form', { className: 'form account__form account__form--wide' },
      field('Запитання', input('question', f?.question)),
      field('Відповідь', textarea('answer', f?.answer, 3)),
      el('span', { className: 'account__actions' },
        el('button', { className: 'btn btn--primary btn--sm', type: 'submit' }, f ? 'Зберегти' : 'Додати запитання'),
        f ? button('Видалити', async () => { await api(`/api/faq/${f.id}`, { method: 'DELETE' }); reloadTab(); }) : null),
      resultBox());
    onSubmit(form, async (data) => {
      await api(f ? `/api/faq/${f.id}` : '/api/faq', { method: f ? 'PUT' : 'POST', body: data });
      if (!f) setTimeout(reloadTab, 800);
    }, 'Збережено.');
    return form;
  };

  const textForms = content.map((c) => {
    const form = el('form', { className: 'form account__form account__form--wide' },
      field(c.label, textarea('value', c.value, c.key.includes('rules') ? 6 : 4)),
      el('button', { className: 'btn btn--primary btn--sm', type: 'submit' }, 'Зберегти текст'),
      resultBox());
    onSubmit(form, (data) => api(`/api/content/${c.key}`, { method: 'PUT', body: data }), 'Текст оновлено на сайті.');
    return form;
  });

  return [title('Сторінка «Про нас» і поради з адопції'), ...textForms,
    el('h2', { className: 'section__title account__title' }, 'Поширені запитання (FAQ)'),
    ...faq.map(faqForm), faqForm(null)];
}
