/* ==========================================================
   Домівка - сервер
   Node.js + Express: роздає сторінки сайту, REST API, сесії користувачів.
   Запуск: npm install, потім npm start, далі http://localhost:3000
   ========================================================== */
'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const session = require('express-session');

const seed = require('./seed');
const auth = require('./auth');
const pets = require('./routes/pets');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, '..');

seed(); // заповнює базу початковими даними, якщо вона порожня

const app = express();
app.disable('x-powered-by');

/* ---------- Middleware ---------- */
app.use('/api', express.json({ limit: '15mb' }));  // тіло запиту у форматі JSON (з фото тварин)
app.use(session({
  name: 'domivka.sid',
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 }, // 7 днів
}));
app.use(auth.loadUser); // req.user - поточний користувач або null

/* ---------- REST API ---------- */
app.use('/api/auth', auth.router);
app.use('/api/pets', pets.router);
app.use('/api/applications', require('./routes/applications'));
app.use('/api/favorites', require('./routes/favorites'));
app.use('/api/users', require('./routes/users'));
app.use('/api', require('./routes/content'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Маршрут API не знайдено.' }));

/* ---------- Сторінки сайту ----------
   Віддаємо лише css, js, images і HTML-сторінки,
   щоб файли сервера та бази (server/, data/) не були доступні з браузера. */
for (const dir of ['css', 'js', 'images']) app.use(`/${dir}`, express.static(path.join(ROOT, dir)));

const PAGES = ['index', 'pets', 'pet', 'help', 'about', 'contacts', 'login', 'account'];
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));
app.get('/:page.html', (req, res, next) => {
  if (!PAGES.includes(req.params.page)) return next();
  res.sendFile(path.join(ROOT, `${req.params.page}.html`));
});
app.use((req, res) => res.status(404).sendFile(path.join(ROOT, 'index.html')));

/* ---------- Обробка помилок ---------- */
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  const status = err.type === 'entity.too.large' ? 413 : 500;
  res.status(status).json({ error: status === 413 ? 'Файл завеликий.' : 'Помилка сервера. Спробуйте ще раз.' });
});

app.listen(PORT, () => console.log(`Домівка працює: http://localhost:${PORT}`));
