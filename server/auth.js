/* ==========================================================
   auth.js - реєстрація, вхід, вихід, профіль і перевірка ролей
   Пароль зберігається лише як хеш (bcrypt), користувач - у сесії.
   ========================================================== */
'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { RULES, checkFields } = require('./validation');

const router = express.Router();

// дані користувача, які можна віддавати в браузер (без хешу пароля)
function publicUser(user) {
  if (!user) return null;
  const shelter = user.shelter_id ? db.prepare('SELECT name FROM shelters WHERE id = ?').get(user.shelter_id) : null;
  return {
    id: user.id, email: user.email, name: user.name, phone: user.phone, city: user.city,
    role: user.role, shelter_id: user.shelter_id, shelter_name: shelter ? shelter.name : null,
  };
}

/* ---------- Middleware: поточний користувач із сесії ---------- */
function loadUser(req, res, next) {
  req.user = null;
  if (req.session.userId) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
    if (user && !user.blocked) req.user = user;
    else delete req.session.userId; // заблокований або видалений - виходимо
  }
  next();
}

function requireAuth(req, res, next) {
  if (req.user) return next();
  res.status(401).json({ error: 'Потрібно увійти в акаунт.' });
}

// requireRole('curator', 'admin') - доступ лише для цих ролей
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Потрібно увійти в акаунт.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Недостатньо прав.' });
    next();
  };
}

/* ---------- Реєстрація ---------- */
router.post('/register', async (req, res) => {
  const body = req.body || {};
  const errors = checkFields(body, ['name', 'email', 'password']);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });

  const email = String(body.email).trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'Цей email уже зареєстровано.', errors: { email: 'Цей email уже зареєстровано. Увійдіть.' } });
  }

  const hash = await bcrypt.hash(String(body.password), 10);
  const info = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
    .run(email, String(body.name).trim(), hash);

  req.session.userId = Number(info.lastInsertRowid);
  res.status(201).json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid)) });
});

/* ---------- Вхід ---------- */
router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Неправильний email або пароль.' });
  }
  if (user.blocked) {
    return res.status(403).json({ error: 'Акаунт заблоковано за порушення правил.' });
  }
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

/* ---------- Вихід ---------- */
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('domivka.sid');
    res.json({ ok: true });
  });
});

/* ---------- Поточний користувач ---------- */
router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---------- Редагування профілю ---------- */
router.patch('/me', requireAuth, (req, res) => {
  const body = req.body || {};
  const errors = checkFields(body, ['name']);
  const phone = String(body.phone || '').trim();
  if (phone && !RULES.phone.check(phone)) errors.phone = RULES.phone.message;
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Перевірте поля форми.', errors });

  db.prepare('UPDATE users SET name = ?, phone = ?, city = ? WHERE id = ?')
    .run(String(body.name).trim(), phone, String(body.city || '').trim(), req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

module.exports = { router, loadUser, requireAuth, requireRole, publicUser };
