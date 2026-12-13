/* ==========================================================
   routes/pets.js - REST API каталогу тварин
   GET    /api/pets                 - каталог: фільтри, пошук, сортування
   GET    /api/pets/manage          - тварини куратора (адміністратор - усі)
   GET    /api/pets/:slug           - одна тварина
   POST   /api/pets                 - додати тварину (куратор, адміністратор)
   PUT    /api/pets/:id             - редагувати картку
   PATCH  /api/pets/:id/status      - змінити статус: шукає дім / заброньована / знайшла дім
   PATCH  /api/pets/:id/approve     - модерація картки (адміністратор)
   DELETE /api/pets/:id             - видалити картку
   ========================================================== */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');
const db = require('../db');
const { requireRole } = require('../auth');
const { str } = require('../validation');

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'images', 'uploads');

const KIND = { cat: 'Кіт', dog: 'Собака' };
const SEX = { male: 'хлопчик', female: 'дівчинка' };
const SIZE = { small: 'малий', medium: 'середній', large: 'великий' };
const STATUS = { available: 'шукає дім', reserved: 'заброньована', adopted: 'знайшла дім' };
const AGE_GROUPS = { young: [0, 11], adult: [12, 59], senior: [60, 1000] }; // у місяцях

// 1 рік, 2 роки, 5 років; 3 місяці
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
function ageLabel(months) {
  if (months < 12) return `${months} ${plural(months, 'місяць', 'місяці', 'місяців')}`;
  const years = Math.floor(months / 12);
  return `${years} ${plural(years, 'рік', 'роки', 'років')}`;
}

const SELECT_SQL = `
  SELECT p.*, s.name AS shelter_name, s.city AS city, s.phone AS shelter_phone, s.email AS shelter_email
  FROM pets p JOIN shelters s ON s.id = p.shelter_id
`;

function toJson(row) {
  return {
    ...row,
    images: JSON.parse(row.images),
    tags: JSON.parse(row.tags),
    urgent: Boolean(row.urgent),
    approved: Boolean(row.approved),
    age_label: ageLabel(row.age_months),
    kind_label: KIND[row.kind],
    sex_label: SEX[row.sex],
    size_label: SIZE[row.size],
    status_label: STATUS[row.status],
  };
}

// чи може користувач змінювати цю тварину: адміністратор - будь-яку, куратор - лише свого притулку
function canEdit(user, pet) {
  return user.role === 'admin' || (user.role === 'curator' && user.shelter_id === pet.shelter_id);
}

/* ---------- Каталог ---------- */
router.get('/', (req, res) => {
  const { kind, sex, size, age, city, q, sort } = req.query;
  const where = ['p.approved = 1', "p.status != 'adopted'"];
  const params = [];

  if (KIND[kind]) { where.push('p.kind = ?'); params.push(kind); }
  if (SEX[sex]) { where.push('p.sex = ?'); params.push(sex); }
  if (SIZE[size]) { where.push('p.size = ?'); params.push(size); }
  if (AGE_GROUPS[age]) { where.push('p.age_months BETWEEN ? AND ?'); params.push(...AGE_GROUPS[age]); }
  if (city) { where.push('s.city = ?'); params.push(String(city)); }

  const order = { new: 'p.created_at DESC, p.id DESC', age_asc: 'p.age_months ASC', age_desc: 'p.age_months DESC' }[sort]
    || 'p.urgent DESC, p.id ASC';

  let pets = db.prepare(`${SELECT_SQL} WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...params).map(toJson);

  // пошук за кличкою або ключовим словом (у JS, бо LIKE у SQLite не розрізняє регістр кирилиці)
  const query = str(q, 100).toLowerCase();
  if (query) {
    pets = pets.filter((p) => [p.name, p.lead, p.character, p.tags.join(' '), p.shelter_name]
      .join(' ').toLowerCase().includes(query));
  }

  const cities = db.prepare('SELECT DISTINCT city FROM shelters ORDER BY city').all().map((r) => r.city);
  res.json({ pets, cities });
});

/* ---------- Тварини для кабінету куратора / адміністратора ---------- */
router.get('/manage', requireRole('curator', 'admin'), (req, res) => {
  const rows = req.user.role === 'admin'
    ? db.prepare(`${SELECT_SQL} ORDER BY p.approved ASC, p.created_at DESC, p.id DESC`).all()
    : db.prepare(`${SELECT_SQL} WHERE p.shelter_id = ? ORDER BY p.created_at DESC, p.id DESC`).all(req.user.shelter_id ?? -1);
  res.json({ pets: rows.map(toJson) });
});

/* ---------- Одна тварина ---------- */
router.get('/:slug', (req, res) => {
  const row = db.prepare(`${SELECT_SQL} WHERE p.slug = ?`).get(req.params.slug);
  if (!row || (!row.approved && !(req.user && canEdit(req.user, row)))) {
    return res.status(404).json({ error: 'Тварину не знайдено.' });
  }
  res.json({ pet: toJson(row) });
});

/* ---------- Перевірка та збереження даних картки ---------- */
function saveImage(dataUrl) {
  const match = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 2 * 1024 * 1024) return null; // до 2 МБ
  const file = `${crypto.randomUUID()}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buffer);
  return `images/uploads/${file}`;
}

function readPet(body, user) {
  const errors = {};
  const pet = {
    name: str(body.name, 40),
    kind: body.kind,
    sex: body.sex,
    age_months: Number.parseInt(body.age_months, 10),
    size: body.size,
    lead: str(body.lead, 300),
    health: str(body.health, 500),
    character: str(body.character, 500),
    story: str(body.story, 4000),
    image_alt: str(body.image_alt, 200),
    urgent: body.urgent ? 1 : 0,
    tags: JSON.stringify(str(body.tags, 200).split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6)),
    shelter_id: user.role === 'admin' ? Number(body.shelter_id) : user.shelter_id,
  };

  if (pet.name.length < 2) errors.name = 'Вкажіть кличку.';
  if (!KIND[pet.kind]) errors.kind = 'Оберіть вид.';
  if (!SEX[pet.sex]) errors.sex = 'Оберіть стать.';
  if (!SIZE[pet.size]) errors.size = 'Оберіть розмір.';
  if (!(pet.age_months >= 0 && pet.age_months <= 300)) errors.age_months = 'Вкажіть вік у місяцях.';
  if (pet.lead.length < 10) errors.lead = 'Опис має містити щонайменше 10 символів.';
  if (!db.prepare('SELECT id FROM shelters WHERE id = ?').get(pet.shelter_id)) errors.shelter_id = 'Оберіть притулок.';

  // фото: уже збережені шляхи лишаються, нові (data:image/...) записуються у images/uploads
  const images = [];
  for (const img of Array.isArray(body.images) ? body.images.slice(0, 6) : []) {
    if (/^images\/[\w./-]+$/.test(img) && !img.includes('..')) images.push(img);
    else {
      const saved = saveImage(String(img));
      if (saved) images.push(saved);
      else errors.images = 'Фото має бути у форматі JPG, PNG або WebP, до 2 МБ.';
    }
  }
  if (!images.length && !errors.images) errors.images = 'Додайте хоча б одне фото.';
  pet.images = JSON.stringify(images);
  if (!pet.image_alt) pet.image_alt = `${KIND[pet.kind] || 'Тварина'} ${pet.name}`;

  return { pet, errors };
}

function slugify(name) {
  const map = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' };
  const base = name.toLowerCase().split('').map((c) => map[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet';
  let slug = base;
  for (let i = 2; db.prepare('SELECT id FROM pets WHERE slug = ?').get(slug); i += 1) slug = `${base}-${i}`;
  return slug;
}

/* ---------- Додати тварину ---------- */
router.post('/', requireRole('curator', 'admin'), (req, res) => {
  if (req.user.role === 'curator' && !req.user.shelter_id) {
    return res.status(403).json({ error: 'Куратора ще не прив’язано до притулку.' });
  }
  const { pet, errors } = readPet(req.body || {}, req.user);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });

  // картку куратора спочатку перевіряє адміністратор (модерація)
  const approved = req.user.role === 'admin' ? 1 : 0;
  const info = db.prepare(`
    INSERT INTO pets (slug, name, kind, sex, age_months, size, shelter_id, images, image_alt, tags, urgent, lead, health, character, story, approved)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(slugify(pet.name), pet.name, pet.kind, pet.sex, pet.age_months, pet.size, pet.shelter_id, pet.images,
    pet.image_alt, pet.tags, pet.urgent, pet.lead, pet.health, pet.character, pet.story, approved);

  res.status(201).json({ pet: toJson(db.prepare(`${SELECT_SQL} WHERE p.id = ?`).get(info.lastInsertRowid)) });
});

/* ---------- Знайти тварину та перевірити права ---------- */
function findEditable(req, res) {
  const pet = db.prepare('SELECT * FROM pets WHERE id = ?').get(Number(req.params.id));
  if (!pet) { res.status(404).json({ error: 'Тварину не знайдено.' }); return null; }
  if (!canEdit(req.user, pet)) { res.status(403).json({ error: 'Це тварина іншого притулку.' }); return null; }
  return pet;
}

/* ---------- Редагувати ---------- */
router.put('/:id', requireRole('curator', 'admin'), (req, res) => {
  const old = findEditable(req, res);
  if (!old) return;
  const { pet, errors } = readPet(req.body || {}, req.user);
  if (req.user.role === 'curator') pet.shelter_id = old.shelter_id;
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });

  db.prepare(`
    UPDATE pets SET name = ?, kind = ?, sex = ?, age_months = ?, size = ?, shelter_id = ?, images = ?, image_alt = ?,
      tags = ?, urgent = ?, lead = ?, health = ?, character = ?, story = ? WHERE id = ?
  `).run(pet.name, pet.kind, pet.sex, pet.age_months, pet.size, pet.shelter_id, pet.images, pet.image_alt,
    pet.tags, pet.urgent, pet.lead, pet.health, pet.character, pet.story, old.id);
  res.json({ pet: toJson(db.prepare(`${SELECT_SQL} WHERE p.id = ?`).get(old.id)) });
});

/* ---------- Статус тварини ---------- */
router.patch('/:id/status', requireRole('curator', 'admin'), (req, res) => {
  const pet = findEditable(req, res);
  if (!pet) return;
  const { status } = req.body || {};
  if (!STATUS[status]) return res.status(400).json({ error: 'Невідомий статус.' });
  db.prepare('UPDATE pets SET status = ? WHERE id = ?').run(status, pet.id);
  res.json({ pet: toJson(db.prepare(`${SELECT_SQL} WHERE p.id = ?`).get(pet.id)) });
});

/* ---------- Модерація (адміністратор) ---------- */
router.patch('/:id/approve', requireRole('admin'), (req, res) => {
  const info = db.prepare('UPDATE pets SET approved = ? WHERE id = ?').run(req.body?.approved ? 1 : 0, Number(req.params.id));
  if (!info.changes) return res.status(404).json({ error: 'Тварину не знайдено.' });
  res.json({ ok: true });
});

/* ---------- Видалити ---------- */
router.delete('/:id', requireRole('curator', 'admin'), (req, res) => {
  const pet = findEditable(req, res);
  if (!pet) return;
  db.prepare('DELETE FROM pets WHERE id = ?').run(pet.id);
  res.json({ ok: true });
});

module.exports = { router, toJson, SELECT_SQL };
