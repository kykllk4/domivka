/* ==========================================================
   routes/content.js - притулки, потреби, історії «Знайшли дім», FAQ і тексти сторінок
   GET  /api/shelters            - притулки-партнери          (POST, PUT, DELETE - адміністратор)
   GET  /api/needs               - актуальні потреби притулків (POST, DELETE - куратор, адміністратор)
   GET  /api/stories             - опубліковані історії       (POST - користувач, модерація - адміністратор)
   GET  /api/faq                 - поширені запитання         (POST, PUT, DELETE - адміністратор)
   GET  /api/content             - тексти сторінок            (PUT - адміністратор)
   ========================================================== */
'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../auth');
const { str } = require('../validation');

const router = express.Router();
const admin = requireRole('admin');

function notFound(res) { return res.status(404).json({ error: 'Запис не знайдено.' }); }

/* ================= Притулки ================= */
router.get('/shelters', (req, res) => {
  res.json({ shelters: db.prepare('SELECT * FROM shelters ORDER BY name').all() });
});

function readShelter(body) {
  const s = { name: str(body.name, 80), city: str(body.city, 60), description: str(body.description, 300), phone: str(body.phone, 30), email: str(body.email, 100) };
  const errors = {};
  if (s.name.length < 2) errors.name = 'Вкажіть назву притулку.';
  if (s.city.length < 2) errors.city = 'Вкажіть місто.';
  return { s, errors };
}

router.post('/shelters', admin, (req, res) => {
  const { s, errors } = readShelter(req.body || {});
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });
  const info = db.prepare('INSERT INTO shelters (name, city, description, phone, email) VALUES (?, ?, ?, ?, ?)')
    .run(s.name, s.city, s.description, s.phone, s.email);
  res.status(201).json({ shelter: db.prepare('SELECT * FROM shelters WHERE id = ?').get(info.lastInsertRowid) });
});

router.put('/shelters/:id', admin, (req, res) => {
  const { s, errors } = readShelter(req.body || {});
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });
  const info = db.prepare('UPDATE shelters SET name = ?, city = ?, description = ?, phone = ?, email = ? WHERE id = ?')
    .run(s.name, s.city, s.description, s.phone, s.email, Number(req.params.id));
  if (!info.changes) return notFound(res);
  res.json({ ok: true });
});

router.delete('/shelters/:id', admin, (req, res) => {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM pets WHERE shelter_id = ?').get(Number(req.params.id));
  if (count) return res.status(409).json({ error: `У притулку ще є тварини (${count}). Спочатку видаліть або перенесіть їх.` });
  db.prepare('DELETE FROM shelters WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ================= Потреби притулків ================= */
router.get('/needs', (req, res) => {
  res.json({
    needs: db.prepare(`
      SELECT n.*, s.name AS shelter_name, s.city AS city FROM needs n JOIN shelters s ON s.id = n.shelter_id
      ORDER BY n.urgent DESC, n.id DESC
    `).all(),
  });
});

router.post('/needs', requireRole('curator', 'admin'), (req, res) => {
  const text = str(req.body?.text, 200);
  const shelterId = req.user.role === 'admin' ? Number(req.body?.shelter_id) : req.user.shelter_id;
  if (text.length < 5) return res.status(400).json({ error: 'Опишіть потребу (щонайменше 5 символів).', errors: { text: 'Опишіть потребу (щонайменше 5 символів).' } });
  if (!db.prepare('SELECT id FROM shelters WHERE id = ?').get(shelterId)) return res.status(400).json({ error: 'Оберіть притулок.' });
  db.prepare('INSERT INTO needs (shelter_id, text, urgent) VALUES (?, ?, ?)').run(shelterId, text, req.body?.urgent ? 1 : 0);
  res.status(201).json({ ok: true });
});

router.delete('/needs/:id', requireRole('curator', 'admin'), (req, res) => {
  const need = db.prepare('SELECT * FROM needs WHERE id = ?').get(Number(req.params.id));
  if (!need) return notFound(res);
  if (req.user.role === 'curator' && need.shelter_id !== req.user.shelter_id) return res.status(403).json({ error: 'Недостатньо прав.' });
  db.prepare('DELETE FROM needs WHERE id = ?').run(need.id);
  res.json({ ok: true });
});

/* ================= Історії «Знайшли дім» ================= */
router.get('/stories', (req, res) => {
  res.json({ stories: db.prepare('SELECT id, author, title, text, created_at FROM stories WHERE approved = 1 ORDER BY id DESC').all() });
});

// історії на модерації та всі інші (адміністратор)
router.get('/stories/all', admin, (req, res) => {
  res.json({ stories: db.prepare('SELECT * FROM stories ORDER BY approved ASC, id DESC').all() });
});

router.get('/stories/my', requireAuth, (req, res) => {
  res.json({ stories: db.prepare('SELECT * FROM stories WHERE user_id = ? ORDER BY id DESC').all(req.user.id) });
});

router.post('/stories', requireAuth, (req, res) => {
  const title = str(req.body?.title, 100);
  const text = str(req.body?.text, 2000);
  const errors = {};
  if (title.length < 3) errors.title = 'Заголовок має містити щонайменше 3 символи.';
  if (text.length < 20) errors.text = 'Розкажіть історію хоча б у 20 символах.';
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });
  const author = [req.user.name, req.user.city].filter(Boolean).join(', ');
  db.prepare('INSERT INTO stories (user_id, author, title, text) VALUES (?, ?, ?, ?)').run(req.user.id, author, title, text);
  res.status(201).json({ ok: true });
});

router.patch('/stories/:id', admin, (req, res) => {
  const info = db.prepare('UPDATE stories SET approved = ? WHERE id = ?').run(req.body?.approved ? 1 : 0, Number(req.params.id));
  if (!info.changes) return notFound(res);
  res.json({ ok: true });
});

router.delete('/stories/:id', admin, (req, res) => {
  db.prepare('DELETE FROM stories WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ================= FAQ ================= */
router.get('/faq', (req, res) => {
  res.json({ faq: db.prepare('SELECT * FROM faq ORDER BY id').all() });
});

function readFaq(body) {
  return { question: str(body.question, 200), answer: str(body.answer, 1000) };
}

router.post('/faq', admin, (req, res) => {
  const f = readFaq(req.body || {});
  if (f.question.length < 5 || f.answer.length < 5) return res.status(400).json({ error: 'Заповніть запитання та відповідь.' });
  db.prepare('INSERT INTO faq (question, answer) VALUES (?, ?)').run(f.question, f.answer);
  res.status(201).json({ ok: true });
});

router.put('/faq/:id', admin, (req, res) => {
  const f = readFaq(req.body || {});
  if (f.question.length < 5 || f.answer.length < 5) return res.status(400).json({ error: 'Заповніть запитання та відповідь.' });
  const info = db.prepare('UPDATE faq SET question = ?, answer = ? WHERE id = ?').run(f.question, f.answer, Number(req.params.id));
  if (!info.changes) return notFound(res);
  res.json({ ok: true });
});

router.delete('/faq/:id', admin, (req, res) => {
  db.prepare('DELETE FROM faq WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ================= Тексти сторінок ================= */
router.get('/content', (req, res) => {
  res.json({ content: db.prepare('SELECT * FROM content ORDER BY rowid').all() });
});

router.put('/content/:key', admin, (req, res) => {
  const value = str(req.body?.value, 3000);
  if (value.length < 3) return res.status(400).json({ error: 'Текст не може бути порожнім.' });
  const info = db.prepare('UPDATE content SET value = ? WHERE key = ?').run(value, req.params.key);
  if (!info.changes) return notFound(res);
  res.json({ ok: true });
});

module.exports = router;
