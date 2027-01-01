/**
 * Tables are created on the first request, so a fresh database works right away.
 *
 * `users` is meant to be edited by hand too (Cloudflare dashboard, D1 console):
 * add a row with `username` and `new_password`; the server hashes the password at the
 * first sign-in and empties `new_password`. The flags are 0 / 1.
 */
export const SCHEMA: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    new_password TEXT,
    is_admin INTEGER NOT NULL DEFAULT 0,
    is_mod INTEGER NOT NULL DEFAULT 0,
    is_locked INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS save_links (
    user_id INTEGER PRIMARY KEY,
    save_id TEXT NOT NULL,
    pin TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS saves (
    save_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    rev INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    verifier TEXT NOT NULL,
    doc TEXT NOT NULL,
    commit_id TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS saves_user ON saves (user_id)`,
  `CREATE TABLE IF NOT EXISTS save_chunks (
    save_id TEXT NOT NULL,
    idx INTEGER NOT NULL,
    rev INTEGER NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (save_id, idx)
  )`,
  // Only for reading in the D1 console. The numbers come from the player's device.
  `CREATE TABLE IF NOT EXISTS player_stats (
    user_id INTEGER PRIMARY KEY,
    username TEXT NOT NULL,
    pilot_name TEXT NOT NULL,
    gear TEXT NOT NULL,
    level INTEGER NOT NULL,
    credits INTEGER NOT NULL,
    war_points INTEGER NOT NULL,
    month INTEGER NOT NULL,
    bases INTEGER NOT NULL,
    wins INTEGER NOT NULL,
    last_saved_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS game_config (
    rev INTEGER PRIMARY KEY,
    updated_at INTEGER NOT NULL,
    updated_by TEXT NOT NULL,
    note TEXT NOT NULL,
    sections TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL
  )`,
];
