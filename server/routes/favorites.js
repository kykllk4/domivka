/* ==========================================================
   routes/favorites.js - список «Обрані»
   GET    /api/favorites          - мої обрані тварини
   POST   /api/favorites/:petId   - додати до обраних
   DELETE /api/favorites/:petId   - прибрати з обраних
   ========================================================== */
'use strict';

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../auth');
const { toJson, SELECT_SQL } = require('./pets');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const rows = db.prepare(`${SELECT_SQL} JOIN favorites f ON f.pet_id = p.id WHERE f.user_id = ? AND p.approved = 1 ORDER BY p.name`)
    .all(req.user.id);
  res.json({ pets: rows.map(toJson) });
});

router.post('/:petId', (req, res) => {
  const pet = db.prepare('SELECT id FROM pets WHERE id = ? AND approved = 1').get(Number(req.params.petId));
  if (!pet) return res.status(404).json({ error: 'Тварину не знайдено.' });
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, pet_id) VALUES (?, ?)').run(req.user.id, pet.id);
  res.status(201).json({ ok: true });
});

router.delete('/:petId', (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND pet_id = ?').run(req.user.id, Number(req.params.petId));
  res.json({ ok: true });
});

module.exports = router;
