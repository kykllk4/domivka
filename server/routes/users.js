/* ==========================================================
   routes/users.js — керування обліковими записами (адміністратор)
   GET   /api/users       — усі користувачі
   PATCH /api/users/:id   — змінити роль, притулок куратора, заблокувати / розблокувати
   ========================================================== */
'use strict';

const express = require('express');
const db = require('../db');
const { requireRole } = require('../auth');

const router = express.Router();
router.use(requireRole('admin'));

const ROLES = ['user', 'curator', 'admin'];

router.get('/', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.email, u.name, u.phone, u.city, u.role, u.shelter_id, u.blocked, u.created_at, s.name AS shelter_name
    FROM users u LEFT JOIN shelters s ON s.id = u.shelter_id ORDER BY u.id
  `).all();
  res.json({ users });
});

router.patch('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'Користувача не знайдено.' });
  if (user.id === req.user.id) return res.status(400).json({ error: 'Не можна змінювати власний акаунт адміністратора.' });

  const body = req.body || {};
  const role = ROLES.includes(body.role) ? body.role : user.role;
  let shelterId = body.shelter_id === undefined ? user.shelter_id : (Number(body.shelter_id) || null);
  if (role !== 'curator') shelterId = null;
  if (role === 'curator' && !shelterId) return res.status(400).json({ error: 'Оберіть притулок для куратора.' });
  const blocked = body.blocked === undefined ? user.blocked : (body.blocked ? 1 : 0);

  db.prepare('UPDATE users SET role = ?, shelter_id = ?, blocked = ? WHERE id = ?').run(role, shelterId, blocked, user.id);
  res.json({ ok: true });
});

module.exports = router;
