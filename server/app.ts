/**
 * Dream Ace server. The browser never touches the database: every request is checked
 * here against the session and the flags stored in `users`.
 */
import { hashPassword, randomPassword, randomToken, safeEqual, sha256, verifyPassword } from './auth';
import { SCHEMA } from './schema';

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes?: number } }>;
}

export interface D1Like {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<{ meta: { changes?: number } }[]>;
}

export interface Env {
  DB?: D1Like;
}

interface UserRow {
  id: number;
  username: string;
  new_password: string | null;
  password_hash: string | null;
  is_admin: unknown;
  is_mod: unknown;
  is_locked: unknown;
  note: string | null;
  created_at: string | null;
  last_login_at: string | null;
}

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS_PER_NAME = 8;
const MAX_ATTEMPTS_PER_IP = 60;
const MAX_BODY_BYTES = 16 * 1024 * 1024;
/** A database row holds at most 2 MB. */
const MAX_TEXT = 1_900_000;
const MAX_CHUNKS = 16;
const HISTORY_LIMIT = 20;
const USER_LIST_LIMIT = 1000;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 100;
const USERNAME = /^[a-z0-9_]{3,20}$/;
const SAVE_ID = /^[0-9A-Z]{10}$/;

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly extra: Record<string, unknown> = {}
  ) {
    super(code);
  }
}

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const json = (data: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { headers: { ...HEADERS, ...headers } });
/** For large stored JSON: passes the text through instead of parsing it again. */
const rawJson = (text: string) => new Response(text, { headers: HEADERS });

/** Flags are 0/1, but someone editing the table by hand may type true / TRUE. */
const isOn = (v: unknown) => v === 1 || v === true || /^(1|true)$/i.test(String(v ?? ''));
/** SQLite writes "2027-01-01 13:00:00" in UTC. */
const toIso = (v: string | null) => (v && !v.includes('T') ? `${v.replace(' ', 'T')}Z` : v);

const publicUser = (u: UserRow) => ({
  id: String(u.id),
  username: u.username,
  isAdmin: isOn(u.is_admin),
  isMod: isOn(u.is_mod),
});

const listedUser = (u: UserRow) => ({
  ...publicUser(u),
  isLocked: isOn(u.is_locked),
  note: u.note ?? '',
  createdAt: toIso(u.created_at),
  lastLoginAt: toIso(u.last_login_at),
});

const readyDatabases = new WeakSet<object>();
async function prepareDatabase(db: D1Like): Promise<void> {
  if (readyDatabases.has(db)) return;
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
  readyDatabases.add(db);
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new HttpError(415, 'bad_request');
  }
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) {
    throw new HttpError(413, 'too_large');
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'bad_request');
  }
  return body as Record<string, unknown>;
}

const str = (v: unknown, max: number): string => {
  if (typeof v !== 'string' || v.length > max) throw new HttpError(400, 'bad_request');
  return v;
};
const int = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    throw new HttpError(400, 'bad_request');
  }
  return v;
};
const password = (v: unknown): string => {
  const p = str(v, PASSWORD_MAX).trim();
  if (p.length < PASSWORD_MIN) throw new HttpError(400, 'weak_password');
  return p;
};

// --- Session -------------------------------------------------------------------------

/** `__Host-` cookies need https; plain http only happens on a developer machine. */
const cookieName = (url: URL) => (url.protocol === 'https:' ? '__Host-session' : 'session');

function sessionCookie(url: URL, token: string, maxAge: number): string {
  const secure = url.protocol === 'https:' ? ' Secure;' : '';
  return `${cookieName(url)}=${token}; Path=/; HttpOnly;${secure} SameSite=Strict; Max-Age=${maxAge}`;
}

function readToken(request: Request, url: URL): string | null {
  const name = `${cookieName(url)}=`;
  const part = (request.headers.get('Cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(name));
  return part ? part.slice(name.length) : null;
}

async function currentUser(db: D1Like, token: string | null): Promise<UserRow | null> {
  if (!token) return null;
  return db
    .prepare(
      `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`
    )
    .bind(await sha256(token), Date.now())
    .first<UserRow>();
}

const audit = (db: D1Like, actor: UserRow, action: string, target: string) =>
  db
    .prepare('INSERT INTO audit_log (actor, action, target) VALUES (?, ?, ?)')
    .bind(actor.username, action, target);

// --- Sign-in -------------------------------------------------------------------------

async function countAttempt(db: D1Like, key: string, max: number): Promise<void> {
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO login_attempts (key, count, reset_at) VALUES (?1, 1, ?2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN reset_at < ?3 THEN 1 ELSE count + 1 END,
         reset_at = CASE WHEN reset_at < ?3 THEN ?2 ELSE reset_at END
       RETURNING count`
    )
    .bind(key, now + ATTEMPT_WINDOW_MS, now)
    .first<{ count: number }>();
  if ((row?.count ?? 1) > max) throw new HttpError(429, 'too_many_requests');
}

async function login(db: D1Like, request: Request, url: URL): Promise<Response> {
  const body = await readBody(request);
  const username = str(body.username, 100).trim().toLowerCase();
  const given = str(body.password, PASSWORD_MAX);
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const nameKey = `name:${username}:${ip}`;
  await countAttempt(db, `ip:${ip}`, MAX_ATTEMPTS_PER_IP);
  await countAttempt(db, nameKey, MAX_ATTEMPTS_PER_NAME);

  const user = await db
    .prepare('SELECT * FROM users WHERE username = ?')
    .bind(username)
    .first<UserRow>();
  const cleanup: D1Statement[] = [
    db.prepare('DELETE FROM login_attempts WHERE key = ? OR reset_at < ?').bind(nameKey, Date.now()),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
  ];

  const typed = user?.new_password?.trim();
  if (user && typed) {
    // Password set by hand in the table: it replaces the old one and ends old sessions
    if (!safeEqual(given, typed)) throw new HttpError(401, 'wrong_credentials');
    cleanup.push(
      db
        .prepare('UPDATE users SET password_hash = ?, new_password = NULL WHERE id = ?')
        .bind(await hashPassword(given), user.id),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id)
    );
  } else if (!(await verifyPassword(given, user?.password_hash ?? null)) || !user) {
    throw new HttpError(401, 'wrong_credentials');
  }
  if (isOn(user.is_locked)) throw new HttpError(403, 'locked');

  const token = randomToken();
  await db.batch([
    ...cleanup,
    db
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(token), user.id, Date.now() + SESSION_MS),
    db.prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?').bind(user.id),
  ]);
  return json(publicUser(user), { 'Set-Cookie': sessionCookie(url, token, SESSION_MS / 1000) });
}

// --- Accounts ------------------------------------------------------------------------

async function createUser(db: D1Like, actor: UserRow, request: Request): Promise<Response> {
  const body = await readBody(request);
  const base = str(body.name, 100).trim().toLowerCase();
  const numbered = body.numbered === true;
  const role = body.role ?? 'player';
  if (role !== 'player' && role !== 'mod' && role !== 'admin') throw new HttpError(400, 'bad_request');
  if (!USERNAME.test(base) || (numbered && base.length > 16)) throw new HttpError(400, 'invalid_name');
  const note = str(body.note ?? '', 120).trim();
  const plain = body.password ? password(body.password) : randomPassword();

  let username = base;
  if (numbered) {
    const { results } = await db
      .prepare(`SELECT username FROM users WHERE username LIKE ? ESCAPE '!'`)
      .bind(`${base.replace(/_/g, '!_')}%`)
      .all<{ username: string }>();
    const taken = new Set(results.map((r) => r.username.toLowerCase()));
    let n = 1;
    do username = `${base}${String(n++).padStart(2, '0')}`;
    while (taken.has(username));
  }

  const inserted = await db
    .prepare(
      `INSERT INTO users (username, password_hash, is_admin, is_mod, note)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT (username) DO NOTHING`
    )
    .bind(username, await hashPassword(plain), Number(role === 'admin'), Number(role === 'mod'), note)
    .run();
  if (!inserted.meta.changes) throw new HttpError(409, 'name_taken');
  await audit(db, actor, `create:${role}`, username).run();
  return json({ username, password: plain });
}

async function findTarget(db: D1Like, actor: UserRow, id: string): Promise<UserRow> {
  const target = await db.prepare('SELECT * FROM users WHERE id = ?').bind(Number(id)).first<UserRow>();
  if (!target) throw new HttpError(404, 'not_found');
  // Mods only handle ordinary players
  if (!isOn(actor.is_admin) && (isOn(target.is_admin) || isOn(target.is_mod))) {
    throw new HttpError(403, 'forbidden');
  }
  return target;
}

async function updateUser(db: D1Like, actor: UserRow, id: string, request: Request): Promise<Response> {
  const body = await readBody(request);
  const target = await findTarget(db, actor, id);
  // Nobody can lock themselves out or drop their own rights by accident
  if (target.id === actor.id) throw new HttpError(403, 'forbidden');
  const columns = { isLocked: 'is_locked', isAdmin: 'is_admin', isMod: 'is_mod' } as const;
  const statements: D1Statement[] = [];
  for (const [field, column] of Object.entries(columns)) {
    const value = body[field];
    if (value === undefined) continue;
    if (typeof value !== 'boolean') throw new HttpError(400, 'bad_request');
    if (column !== 'is_locked' && !isOn(actor.is_admin)) throw new HttpError(403, 'forbidden');
    statements.push(
      db.prepare(`UPDATE users SET ${column} = ? WHERE id = ?`).bind(Number(value), target.id),
      audit(db, actor, `${column}=${Number(value)}`, target.username)
    );
  }
  if (statements.length === 0) throw new HttpError(400, 'bad_request');
  await db.batch(statements);
  return json({ ok: true });
}

async function resetPassword(db: D1Like, actor: UserRow, id: string): Promise<Response> {
  const target = await findTarget(db, actor, id);
  const plain = randomPassword();
  await db.batch([
    db
      .prepare('UPDATE users SET password_hash = ?, new_password = NULL WHERE id = ?')
      .bind(await hashPassword(plain), target.id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id),
    audit(db, actor, 'reset_password', target.username),
  ]);
  return json({ username: target.username, password: plain });
}

// --- Saves ---------------------------------------------------------------------------

interface SaveRow {
  rev: number;
  updated_at: string;
  verifier: string;
  doc: string;
}

const findSave = (db: D1Like, user: UserRow, saveId: string) =>
  db
    .prepare('SELECT rev, updated_at, verifier, doc FROM saves WHERE save_id = ? AND user_id = ?')
    .bind(saveId, user.id)
    .first<SaveRow>();

async function claimSaveLink(db: D1Like, user: UserRow, request: Request): Promise<Response> {
  const body = await readBody(request);
  const saveId = str(body.saveId, 10);
  const pin = str(body.pin, 8);
  if (!SAVE_ID.test(saveId) || !/^\d{4,8}$/.test(pin)) throw new HttpError(400, 'bad_request');
  if (!(await findSave(db, user, saveId))) throw new HttpError(404, 'not_found');
  const replace = body.replaceSaveId === undefined ? '' : str(body.replaceSaveId, 10);
  // The first device wins; a dead link may be replaced
  await db
    .prepare(
      `INSERT INTO save_links (user_id, save_id, pin) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET save_id = excluded.save_id, pin = excluded.pin
       WHERE save_links.save_id = ?`
    )
    .bind(user.id, saveId, pin, replace)
    .run();
  return json(await readSaveLink(db, user));
}

const readSaveLink = (db: D1Like, user: UserRow) =>
  db
    .prepare('SELECT save_id AS saveId, pin FROM save_links WHERE user_id = ?')
    .bind(user.id)
    .first<{ saveId: string; pin: string }>();

async function commitSave(db: D1Like, user: UserRow, saveId: string, request: Request): Promise<Response> {
  const body = await readBody(request);
  const expected = int(body.expectedRev);
  const doc = body.doc as Record<string, unknown> | null;
  if (typeof doc !== 'object' || doc === null || !Array.isArray(body.chunks)) {
    throw new HttpError(400, 'bad_request');
  }
  const verifier = str(doc.verifier, 200);
  const docText = JSON.stringify(doc);
  const chunks = (body.chunks as Record<string, unknown>[]).map((c) => str(c?.data, MAX_TEXT));
  if (docText.length > MAX_TEXT || chunks.length > MAX_CHUNKS) throw new HttpError(413, 'too_large');

  const now = new Date().toISOString();
  const commitId = randomToken();
  const rev = expected + 1;
  const write =
    expected === 0
      ? db
          .prepare(
            `INSERT INTO saves (save_id, user_id, rev, updated_at, verifier, doc, commit_id)
             VALUES (?, ?, 1, ?, ?, ?, ?) ON CONFLICT (save_id) DO NOTHING`
          )
          .bind(saveId, user.id, now, verifier, docText, commitId)
      : db
          .prepare(
            `UPDATE saves SET rev = ?, updated_at = ?, doc = ?, commit_id = ?
             WHERE save_id = ? AND user_id = ? AND rev = ? AND verifier = ?`
          )
          .bind(rev, now, docText, commitId, saveId, user.id, expected, verifier);

  // One transaction. The chunks are only written if THIS request won the revision.
  const statements = [
    write,
    ...chunks.map((data, idx) =>
      db
        .prepare(
          `INSERT OR REPLACE INTO save_chunks (save_id, idx, rev, data)
           SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM saves WHERE save_id = ? AND commit_id = ?)`
        )
        .bind(saveId, idx, rev, data, saveId, commitId)
    ),
  ];
  if (expected === 0) {
    // A started but never linked save would stay behind forever
    const orphans = `SELECT save_id FROM saves WHERE user_id = ? AND save_id <> ?
      AND save_id NOT IN (SELECT save_id FROM save_links WHERE user_id = ?)`;
    for (const table of ['save_chunks', 'saves']) {
      statements.push(
        db.prepare(`DELETE FROM ${table} WHERE save_id IN (${orphans})`).bind(user.id, saveId, user.id)
      );
    }
  }
  const [result] = await db.batch(statements);
  if (result.meta.changes) return json({ rev, updatedAt: now });

  const remote = await findSave(db, user, saveId);
  if (remote && remote.rev === expected && remote.verifier !== verifier) {
    throw new HttpError(403, 'verifier_mismatch');
  }
  throw new HttpError(409, 'conflict', {
    rev: remote?.rev ?? 0,
    updatedAt: remote?.updated_at ?? null,
  });
}

// --- Config --------------------------------------------------------------------------

interface ConfigRow {
  rev: number;
  updated_at: number;
  note: string;
  sections: string;
}

const configText = (c: ConfigRow) =>
  `{"formatVersion":1,"rev":${c.rev},"updatedAt":${c.updated_at},"note":${JSON.stringify(c.note)},"sections":${c.sections}}`;

async function listConfig(db: D1Like, limit: number): Promise<ConfigRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM game_config ORDER BY rev DESC LIMIT ?')
    .bind(limit)
    .all<ConfigRow>();
  return results;
}

async function publishConfig(db: D1Like, actor: UserRow, request: Request): Promise<Response> {
  const body = await readBody(request);
  const expected = int(body.expectedRev);
  const note = str(body.note ?? '', 200);
  const raw = body.sections;
  if (typeof raw !== 'object' || raw === null || Object.values(raw).some((v) => typeof v !== 'string')) {
    throw new HttpError(400, 'bad_request');
  }
  const sections = JSON.stringify(raw);
  if (sections.length > MAX_TEXT) throw new HttpError(413, 'too_large');
  const row: ConfigRow = { rev: expected + 1, updated_at: Date.now(), note, sections };
  const done = await db
    .prepare(
      `INSERT INTO game_config (rev, updated_at, updated_by, note, sections)
       SELECT ?1, ?2, ?3, ?4, ?5
       WHERE (SELECT COALESCE(MAX(rev), 0) FROM game_config) = ?6`
    )
    .bind(row.rev, row.updated_at, actor.username, note, sections, expected)
    .run();
  if (!done.meta.changes) {
    throw new HttpError(409, 'conflict', { rev: (await listConfig(db, 1))[0]?.rev ?? 0 });
  }
  await audit(db, actor, 'publish_config', `rev ${row.rev}`).run();
  return rawJson(configText(row));
}

// --- Routing -------------------------------------------------------------------------

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { method } = request;
  const path = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
  if (!env.DB) throw new HttpError(503, 'db_not_bound');
  // Other websites must not act with a player's session
  const origin = request.headers.get('Origin');
  if (method !== 'GET' && origin && origin !== url.origin) throw new HttpError(403, 'forbidden');

  const db = env.DB;
  await prepareDatabase(db);
  if (path === 'login' && method === 'POST') return login(db, request, url);

  const token = readToken(request, url);
  if (path === 'logout' && method === 'POST') {
    if (token) {
      await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    }
    return json({ ok: true }, { 'Set-Cookie': sessionCookie(url, '', 0) });
  }

  // Everything below needs a session of an account that is not locked right now
  const user = await currentUser(db, token);
  if (!user) throw new HttpError(401, 'signed_out');
  if (isOn(user.is_locked)) throw new HttpError(403, 'locked', { username: user.username });
  const admin = isOn(user.is_admin);
  const needAdmin = () => {
    if (!admin) throw new HttpError(403, 'forbidden');
  };
  const needMod = () => {
    if (!admin && !isOn(user.is_mod)) throw new HttpError(403, 'forbidden');
  };

  if (path === 'me' && method === 'GET') return json(publicUser(user));

  if (path === 'save-link' && method === 'GET') return json(await readSaveLink(db, user));
  if (path === 'save-link' && method === 'POST') return claimSaveLink(db, user, request);
  const save = path.match(/^saves\/([0-9A-Z]{10})(\/chunks)?$/);
  if (save) {
    const [, saveId, wantsChunks] = save;
    if (method === 'PUT' && !wantsChunks) return commitSave(db, user, saveId, request);
    if (method === 'GET') {
      const row = await findSave(db, user, saveId);
      if (!row) throw new HttpError(404, 'not_found');
      if (!wantsChunks) {
        return rawJson(`{"rev":${row.rev},"updatedAt":${JSON.stringify(row.updated_at)},"doc":${row.doc}}`);
      }
      const { results } = await db
        .prepare(
          `SELECT idx AS "index", data, rev AS parentRev FROM save_chunks
           WHERE save_id = ? AND rev = ? ORDER BY idx`
        )
        .bind(saveId, row.rev)
        .all();
      return json(results);
    }
  }

  if (path === 'config' && method === 'GET') {
    const [live] = await listConfig(db, 1);
    return rawJson(live ? configText(live) : 'null');
  }
  if (path === 'config' && method === 'POST') {
    needAdmin();
    return publishConfig(db, user, request);
  }
  if (path === 'config/history' && method === 'GET') {
    needAdmin();
    return rawJson(`[${(await listConfig(db, HISTORY_LIMIT)).map(configText).join(',')}]`);
  }

  if (path === 'users' && method === 'GET') {
    needMod();
    const { results } = await db
      .prepare('SELECT * FROM users ORDER BY username LIMIT ?')
      .bind(USER_LIST_LIMIT)
      .all<UserRow>();
    return json(results.map(listedUser));
  }
  if (path === 'users' && method === 'POST') {
    needAdmin();
    return createUser(db, user, request);
  }
  const target = path.match(/^users\/(\d+)(\/password)?$/);
  if (target) {
    if (method === 'PATCH' && !target[2]) {
      needMod();
      return updateUser(db, user, target[1], request);
    }
    if (method === 'POST' && target[2]) {
      needAdmin();
      return resetPassword(db, user, target[1]);
    }
  }
  throw new HttpError(404, 'not_found');
}

export async function handleApi(request: Request, env: Env): Promise<Response> {
  try {
    return await route(request, env);
  } catch (error) {
    if (!(error instanceof HttpError)) console.error('[api]', error);
    const e = error instanceof HttpError ? error : new HttpError(500, 'server_error');
    return new Response(JSON.stringify({ error: e.code, ...e.extra }), {
      status: e.status,
      headers: HEADERS,
    });
  }
}
