/* ==========================================================
   routes/applications.js — анкети з форм сайту
   POST  /api/applications       — надіслати анкету (усиновлення / волонтер / зворотний зв’язок)
   GET   /api/applications/my    — мої анкети та їхній статус (особистий кабінет)
   GET   /api/applications       — анкети для розгляду: куратор — на тварин свого притулку,
                                   адміністратор — усі, разом зі зверненнями та волонтерськими заявками
   PATCH /api/applications/:id   — змінити статус: на розгляді / схвалена / відхилена
   ========================================================== */
'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { checkFields, str } = require('../validation');

const router = express.Router();

// які поля обов’язкові для кожної форми
const REQUIRED = {
  adoption: ['name', 'email', 'phone', 'city', 'message'],
  volunteer: ['name', 'email', 'city', 'message'],
  contact: ['name', 'email', 'message'],
};
const STATUS = { pending: 'на розгляді', approved: 'схвалена', rejected: 'відхилена' };
const TYPE = { adoption: 'Усиновлення', volunteer: 'Волонтерство', contact: 'Зворотний зв’язок' };

const SELECT_SQL = `
  SELECT a.*, p.name AS pet_name, p.slug AS pet_slug, p.shelter_id AS pet_shelter_id
  FROM applications a LEFT JOIN pets p ON p.id = a.pet_id
`;

function toJson(row) {
  return { ...row, extra: JSON.parse(row.extra), status_label: STATUS[row.status], type_label: TYPE[row.type] };
}

/* ---------- Надіслати анкету ---------- */
router.post('/', (req, res) => {
  const body = req.body || {};
  const type = body.type;
  if (!REQUIRED[type]) return res.status(400).json({ error: 'Невідомий тип форми.' });

  const errors = checkFields(body, REQUIRED[type]);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });

  let petId = null;
  if (type === 'adoption') {
    const pet = db.prepare('SELECT id, status FROM pets WHERE slug = ? AND approved = 1').get(str(body.pet || 'richi', 100));
    if (!pet) return res.status(404).json({ error: 'Тварину не знайдено.' });
    if (pet.status === 'adopted') return res.status(409).json({ error: 'Ця тварина вже знайшла дім.' });
    petId = pet.id;
  }

  // інші поля форми (тема, житло, види допомоги) зберігаємо як JSON
  const known = new Set(['type', 'pet', 'name', 'email', 'phone', 'city', 'message']);
  const extra = {};
  for (const [key, value] of Object.entries(body)) {
    if (!known.has(key)) extra[str(key, 40)] = Array.isArray(value) ? value.map((v) => str(v, 100)).join(', ') : str(value, 300);
  }

  const info = db.prepare(`
    INSERT INTO applications (type, user_id, pet_id, name, email, phone, city, message, extra)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(type, req.user?.id ?? null, petId, str(body.name, 100), str(body.email, 200).toLowerCase(),
    str(body.phone, 30), str(body.city, 60), str(body.message), JSON.stringify(extra));

  res.status(201).json({ application: toJson(db.prepare(`${SELECT_SQL} WHERE a.id = ?`).get(info.lastInsertRowid)) });
});

/* ---------- Мої анкети ---------- */
router.get('/my', requireAuth, (req, res) => {
  const rows = db.prepare(`${SELECT_SQL} WHERE a.user_id = ? ORDER BY a.id DESC`).all(req.user.id);
  res.json({ applications: rows.map(toJson) });
});

/* ---------- Анкети для розгляду ---------- */
router.get('/', requireRole('curator', 'admin'), (req, res) => {
  const rows = req.user.role === 'admin'
    ? db.prepare(`${SELECT_SQL} ORDER BY a.id DESC`).all()
    : db.prepare(`${SELECT_SQL} WHERE a.type = 'adoption' AND p.shelter_id = ? ORDER BY a.id DESC`).all(req.user.shelter_id ?? -1);
  res.json({ applications: rows.map(toJson) });
});

/* ---------- Змінити статус ---------- */
router.patch('/:id', requireRole('curator', 'admin'), (req, res) => {
  const app = db.prepare(SELECT_SQL + ' WHERE a.id = ?').get(Number(req.params.id));
  if (!app) return res.status(404).json({ error: 'Анкету не знайдено.' });
  if (req.user.role === 'curator' && app.pet_shelter_id !== req.user.shelter_id) {
    return res.status(403).json({ error: 'Це анкета на тварину іншого притулку.' });
  }
  const { status } = req.body || {};
  if (!STATUS[status]) return res.status(400).json({ error: 'Невідомий статус.' });
  db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, app.id);
  res.json({ application: toJson(db.prepare(`${SELECT_SQL} WHERE a.id = ?`).get(app.id)) });
});

module.exports = router;
