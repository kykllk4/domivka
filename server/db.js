/* ==========================================================
   db.js — база даних SQLite (вбудований модуль node:sqlite)
   Файл бази: data/domivka.db (створюється автоматично)
   ========================================================== */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(process.env.DB_FILE || path.join(DATA_DIR, 'domivka.db'));
db.exec('PRAGMA foreign_keys = ON;');

/* ---------- Таблиці ---------- */
db.exec(`
  -- притулки-партнери
  CREATE TABLE IF NOT EXISTS shelters (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    city        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL DEFAULT '',
    email       TEXT NOT NULL DEFAULT ''
  );

  -- користувачі: role = user (відвідувач), curator (куратор притулку), admin
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    phone         TEXT NOT NULL DEFAULT '',
    city          TEXT NOT NULL DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'curator', 'admin')),
    shelter_id    INTEGER REFERENCES shelters(id) ON DELETE SET NULL,
    blocked       INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- тварини; approved = 0, поки адміністратор не перевірить картку
  CREATE TABLE IF NOT EXISTS pets (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    slug       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    kind       TEXT NOT NULL CHECK (kind IN ('cat', 'dog')),
    sex        TEXT NOT NULL CHECK (sex IN ('male', 'female')),
    age_months INTEGER NOT NULL,
    size       TEXT NOT NULL CHECK (size IN ('small', 'medium', 'large')),
    shelter_id INTEGER NOT NULL REFERENCES shelters(id),
    images     TEXT NOT NULL DEFAULT '[]',   -- JSON-масив шляхів до фото (галерея)
    image_alt  TEXT NOT NULL DEFAULT '',
    tags       TEXT NOT NULL DEFAULT '[]',   -- JSON-масив
    urgent     INTEGER NOT NULL DEFAULT 0,
    lead       TEXT NOT NULL,                -- короткий опис
    health     TEXT NOT NULL DEFAULT '',     -- стан здоров’я
    character  TEXT NOT NULL DEFAULT '',     -- характер
    story      TEXT NOT NULL DEFAULT '',     -- історія (абзаци через порожній рядок)
    status     TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'adopted')),
    approved   INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- анкети з форм сайту: усиновлення, волонтерство, зворотний зв’язок
  CREATE TABLE IF NOT EXISTS applications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    type       TEXT NOT NULL CHECK (type IN ('adoption', 'volunteer', 'contact')),
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    pet_id     INTEGER REFERENCES pets(id) ON DELETE SET NULL,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    phone      TEXT NOT NULL DEFAULT '',
    city       TEXT NOT NULL DEFAULT '',
    message    TEXT NOT NULL,
    extra      TEXT NOT NULL DEFAULT '{}',   -- інші поля форми (JSON)
    status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- список «Обрані»
  CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pet_id  INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, pet_id)
  );

  -- актуальні потреби притулків
  CREATE TABLE IF NOT EXISTS needs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    shelter_id INTEGER NOT NULL REFERENCES shelters(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    urgent     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- історії «Знайшли дім»; approved = 0 до модерації
  CREATE TABLE IF NOT EXISTS stories (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author     TEXT NOT NULL,
    title      TEXT NOT NULL,
    text       TEXT NOT NULL,
    approved   INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- поширені запитання
  CREATE TABLE IF NOT EXISTS faq (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    answer   TEXT NOT NULL
  );

  -- тексти сторінок, які редагує адміністратор («Про нас», поради з адопції)
  CREATE TABLE IF NOT EXISTS content (
    key   TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    value TEXT NOT NULL
  );
`);

module.exports = db;
