// @vitest-environment jsdom
/**
 * Runs the real browser code against the real server code on a real SQLite database
 * (Cloudflare D1 is SQLite too). Only the network in between is replaced.
 */
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApi, type D1Like, type D1Statement } from '../../../server/app';
import { getMaxLevel } from '../../data/balance';
import { canAccessAdminCp, setServerAdmin } from '../../lib/firebase';
import { setServerModeForTests } from '../../lib/serverMode';
import { attachAccountListeners, useAccountStore } from '../../store/useAccountStore';
import { countUnsavedSettings, resetCampaignKeepConfig, useCloudConfigStore } from '../../store/useCloudConfigStore';
import {
  setCloudKeyStorageForTests,
  setCloudStoreAdapterForTests,
  useCloudSaveStore,
  type StoredCloudKeyRecord,
} from '../../store/useCloudSaveStore';
import { useGameStore } from '../../store/useGameStore';
import { setDefaultConfigCloudAdapterForTests } from '../configCloud';
import { createDefaultAdminConfig, sanitizeAdminConfig } from '../migration';
import { ServerCloudStore, ServerConfigStore } from '../serverStores';

// The jsdom environment cannot bundle node: modules
const { DatabaseSync: Sqlite } = process.getBuiltinModule('node:sqlite');

function d1(db: DatabaseSync): D1Like {
  const wrap = (sql: string, args: SQLInputValue[] = []): D1Statement & { exec(): { meta: { changes: number } } } => ({
    bind: (...v) => wrap(sql, v as SQLInputValue[]),
    first: async <T,>() => (db.prepare(sql).get(...args) as T | undefined) ?? null,
    all: async <T,>() => ({ results: db.prepare(sql).all(...args) as T[] }),
    run: async () => wrap(sql, args).exec(),
    exec: () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return {
    prepare: (sql) => wrap(sql),
    batch: async (list) => {
      db.exec('BEGIN');
      try {
        const out = list.map((s) => (s as ReturnType<typeof wrap>).exec());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const ORIGIN = 'https://dreamace.test';
let sqlite: DatabaseSync;
let env: { DB?: D1Like };
let cookie = '';
let online = true;
let detach: () => void = () => undefined;

async function send(path: string, init: RequestInit = {}, as = cookie): Promise<Response> {
  const headers = new Headers(init.headers);
  // jsdom's Headers refuses Cookie, so the request is a plain stand-in
  const get = (n: string) => (n.toLowerCase() === 'cookie' ? as : headers.get(n));
  const request = {
    url: ORIGIN + path,
    method: init.method ?? 'GET',
    headers: { get },
    json: async () => JSON.parse(String(init.body)),
  } as unknown as Request;
  return handleApi(request, env);
}

const account = () => useAccountStore.getState();
const cloud = () => useCloudSaveStore.getState();
const game = () => useGameStore.getState();
const row = (name: string) =>
  sqlite.prepare('SELECT * FROM users WHERE username = ?').get(name) as Record<string, unknown>;
const addUser = (name: string, flags = '') =>
  sqlite.exec(
    `INSERT INTO users (username, new_password ${flags ? `, ${flags}` : ''}) VALUES ('${name}', 'pass-${name}' ${flags ? ', 1' : ''})`
  );
const start = (name: string, credits: number) => {
  game().startCampaign(name, 'striker');
  useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits } }));
};
const settle = () =>
  vi.waitFor(() => expect(['linking', 'waiting', 'idle']).not.toContain(account().saveStatus), 3000);

function freshDevice() {
  detach();
  localStorage.clear();
  cookie = '';
  cloud().resetCloudStoreForTests();
  useCloudConfigStore.getState().resetForTests();
  let record: StoredCloudKeyRecord | null = null;
  setCloudKeyStorageForTests({
    get: async () => record,
    set: async (r: StoredCloudKeyRecord) => void (record = r),
    clear: async () => void (record = null),
  } as Parameters<typeof setCloudKeyStorageForTests>[0]);
  setCloudStoreAdapterForTests(new ServerCloudStore());
  setDefaultConfigCloudAdapterForTests(new ServerConfigStore());
  game().resetCampaign();
  useGameStore.setState({ adminConfig: sanitizeAdminConfig(createDefaultAdminConfig()) });
  useAccountStore.setState({ phase: 'loading', account: null, saveStatus: 'idle', error: null });
  detach = attachAccountListeners();
}

beforeEach(async () => {
  sqlite = new Sqlite(':memory:');
  env = { DB: d1(sqlite) };
  online = true;
  setServerModeForTests(true);
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (!online) throw new TypeError('offline');
    const res = await send(path, init);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    return res;
  });
  freshDevice();
  await vi.waitFor(() => expect(account().phase).toBe('signed_out'));
  addUser('boss', 'is_admin');
  addUser('mod1', 'is_mod');
  addUser('tester01');
  addUser('tester02');
});

afterEach(() => {
  detach();
  detach = () => undefined;
  vi.unstubAllGlobals();
  setServerModeForTests(null);
  setServerAdmin(null);
  setCloudStoreAdapterForTests(undefined);
  setCloudKeyStorageForTests(undefined);
  setDefaultConfigCloudAdapterForTests(null);
  localStorage.clear();
});

const signIn = (name: string, password = `pass-${name}`) => account().signIn(name, password);

describe('sign-in', () => {
  it('accepts a row typed into the database and replaces the plain password by a hash', async () => {
    expect(await signIn('Boss', 'pass-boss')).toBe(true);
    expect(account()).toMatchObject({ phase: 'ready', account: { username: 'boss', isAdmin: true } });
    expect(row('boss').new_password).toBeNull();
    expect(row('boss').password_hash).toMatch(/^pbkdf2\$30000\$/);
    expect(JSON.stringify(row('boss'))).not.toContain('pass-boss');
    await account().signOut();
    expect(await signIn('boss')).toBe(true);
  });

  it('refuses wrong passwords, unknown names and locked accounts', async () => {
    expect(await signIn('tester01', 'nope')).toBe(false);
    expect(account().error).toBe('wrong_credentials');
    expect(await signIn('nobody')).toBe(false);
    expect(account().error).toBe('wrong_credentials');
    sqlite.exec("UPDATE users SET is_locked = 'TRUE' WHERE username = 'tester01'");
    expect(await signIn('tester01')).toBe(false);
    expect(account()).toMatchObject({ error: 'locked', phase: 'signed_out' });
  });

  it('stops password guessing, even with the right password afterwards', async () => {
    for (let i = 0; i < 8; i += 1) await signIn('tester01', `guess${i}`);
    expect(await signIn('tester01')).toBe(false);
    expect(account().error).toBe('too_many_requests');
    expect(await signIn('tester02')).toBe(true);
  });

  it('ends the session at once when the flag is set in the database', async () => {
    await signIn('tester01');
    sqlite.exec("UPDATE users SET is_locked = 1 WHERE username = 'tester01'");
    await account().refresh();
    expect(account().phase).toBe('locked');
  });

  it('needs the server to get in, but a short outage does not stop a player', async () => {
    await signIn('tester01');
    online = false;
    await account().refresh();
    expect(account().phase).toBe('ready');
    expect(await account().signOut()).toBe('offline');
    useAccountStore.setState({ phase: 'loading', account: null });
    await account().refresh();
    expect(account()).toMatchObject({ phase: 'error', error: 'network' });
  });

  it('says so when no database is connected', async () => {
    env.DB = undefined;
    expect(await signIn('boss')).toBe(false);
    expect(account().error).toBe('db_not_bound');
  });
});

describe('the server refuses what the buttons hide', () => {
  const as = async (name: string) => {
    const res = await send('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: name, password: `pass-${name}` }),
    });
    const c = res.headers.get('Set-Cookie')!.split(';')[0];
    return async (method: string, path: string, body?: unknown) =>
      (
        await send(
          `/api/${path}`,
          {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
          },
          c
        )
      ).status;
  };

  it('nothing works without a session', async () => {
    for (const [m, p] of [
      ['GET', 'me'], ['GET', 'config'], ['POST', 'config'], ['GET', 'saves/ABCDEFGHJK'], ['GET', 'save-link'],
    ]) {
      expect((await send(`/api/${p}`, { method: m }, '')).status, p).toBe(401);
    }
  });

  it('nobody can create or change accounts through the server, not even an admin', async () => {
    const before = sqlite.prepare('SELECT id, is_admin, is_mod, is_locked FROM users').all();
    for (const name of ['tester01', 'mod1', 'boss']) {
      const call = await as(name);
      const id = Number(row('tester01').id);
      for (const path of ['users', `users/${id}`, `users/${id}/password`, 'me']) {
        for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
          expect(await call(method, path, { name: 'evil', role: 'admin', isAdmin: true }), path).toBe(404);
        }
      }
      expect(await call('GET', 'users')).toBe(404);
    }
    expect(sqlite.prepare('SELECT id, is_admin, is_mod, is_locked FROM users').all()).toEqual(before);
  });

  it('only admins publish config', async () => {
    for (const name of ['tester01', 'mod1']) {
      const call = await as(name);
      expect(await call('POST', 'config', { expectedRev: 0, note: '', sections: {} })).toBe(403);
      expect(await call('GET', 'config/history')).toBe(403);
    }
  });

  it("another player's save cannot be read or overwritten", async () => {
    const a = await as('tester01');
    const b = await as('tester02');
    const doc = { verifier: 'v', payload: 'secret' };
    expect(await a('PUT', 'saves/ABCDEFGHJK', { expectedRev: 0, doc, chunks: [] })).toBe(200);
    expect(await b('GET', 'saves/ABCDEFGHJK')).toBe(404);
    expect(await b('PUT', 'saves/ABCDEFGHJK', { expectedRev: 0, doc, chunks: [] })).toBe(409);
    expect(await b('PUT', 'saves/ABCDEFGHJK', { expectedRev: 1, doc, chunks: [] })).toBe(409);
    expect(await b('POST', 'save-link', { saveId: 'ABCDEFGHJK', pin: '12345678' })).toBe(404);
  });

  it('a lost race writes nothing, not even chunks', async () => {
    const a = await as('tester01');
    const put = (rev: number, data: string) =>
      a('PUT', 'saves/ABCDEFGHJK', { expectedRev: rev, doc: { verifier: 'v' }, chunks: [{ data }] });
    expect(await put(0, 'one')).toBe(200);
    expect(await put(1, 'two')).toBe(200);
    expect(await put(1, 'late')).toBe(409);
    expect(sqlite.prepare('SELECT data, rev FROM save_chunks').all()).toEqual([{ data: 'two', rev: 2 }]);
  });

  it('other websites cannot use the session', async () => {
    await signIn('boss');
    const res = await send('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ expectedRev: 0, note: '', sections: {} }),
    });
    expect(res.status).toBe(403);
  });
});

describe('admin tools', () => {
  it('only show up for admins', async () => {
    await signIn('tester01');
    expect(canAccessAdminCp()).toBe(false);
    await account().signOut();
    await signIn('boss');
    expect(canAccessAdminCp()).toBe(true);
    expect(useCloudConfigStore.getState().isAdmin).toBe(true);
    await account().signOut();
    expect(canAccessAdminCp()).toBe(false);
  });

  it('publishes config to the database and players receive it', async () => {
    await signIn('boss');
    const store = useCloudConfigStore.getState();
    useGameStore.setState((s) => ({ adminConfig: { ...s.adminConfig, maxLevel: 77 } }));
    expect((await store.publishDraft('bản đầu')).ok).toBe(true);
    expect(sqlite.prepare('SELECT rev, updated_by, note FROM game_config').all()).toEqual([
      { rev: 1, updated_by: 'boss', note: 'bản đầu' },
    ]);
    freshDevice();
    await signIn('tester01');
    await vi.waitFor(() => expect(useCloudConfigStore.getState().onlineDoc?.rev).toBe(1));
    expect(game().adminConfig.maxLevel).toBe(77);
    // Neither a new game nor signing out falls back to the built-in settings
    resetCampaignKeepConfig();
    expect(game().adminConfig.maxLevel).toBe(77);
    await account().signOut({ force: true });
    expect([game().adminConfig.maxLevel, getMaxLevel()]).toEqual([77, 77]);
  });

  it('a second admin device starts from the server config, unsaved settings are kept', async () => {
    const config = () => useCloudConfigStore.getState();
    const setMax = (maxLevel: number) =>
      useGameStore.setState((s) => ({ adminConfig: { ...s.adminConfig, maxLevel } }));
    await signIn('boss');
    setMax(77);
    await config().publishDraft('');
    freshDevice();
    await signIn('boss');
    await vi.waitFor(() => expect(game().adminConfig.maxLevel).toBe(77));
    expect(config().draftBehind).toBe(false);

    freshDevice();
    setMax(55);
    await signIn('boss');
    await vi.waitFor(() => expect(config().draftBehind).toBe(true));
    expect(game().adminConfig.maxLevel).toBe(55);
    expect((await config().publishDraft('')).doc?.rev).toBe(2);
    expect(config().draftBehind).toBe(false);
  });

  it('the old config inside an admin save does not replace the server config', async () => {
    const config = () => useCloudConfigStore.getState();
    await signIn('boss');
    start('Kira', 10);
    await settle();
    await cloud().syncNow();
    useGameStore.setState((s) => ({ adminConfig: { ...s.adminConfig, maxLevel: 77 } }));
    await config().publishDraft('');

    freshDevice();
    await signIn('boss');
    await settle();
    await vi.waitFor(() => expect(config().onlineDoc?.rev).toBe(1));
    expect(game().pilot.name).toBe('Kira');
    await vi.waitFor(() => expect(game().adminConfig.maxLevel).toBe(77));
    expect(countUnsavedSettings(config().onlineConfig)).toBe(0);
    expect(config().draftBehind).toBe(false);
  });
});

describe('player_stats', () => {
  const stats = () => sqlite.prepare('SELECT * FROM player_stats').all();

  it('shows readable numbers next to the encrypted save', async () => {
    await signIn('tester01');
    start('Kira', 4321);
    await settle();
    await cloud().syncNow();
    expect(stats()).toHaveLength(1);
    expect(stats()[0]).toMatchObject({
      username: 'tester01',
      pilot_name: 'Kira',
      gear: 'striker',
      level: 1,
      credits: 4321,
      month: game().pilot.campaignMonth,
    });

    useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits: 9000, warPoints: 12 } }));
    await cloud().syncNow();
    expect(stats()).toHaveLength(1);
    expect(stats()[0]).toMatchObject({ credits: 9000, war_points: 12 });
  });

  it('bad or missing numbers never stop a save, a lost race changes nothing', async () => {
    await signIn('tester01');
    const good = { pilotName: 'A', gear: 'siege', level: 5, credits: 1, warPoints: 2, month: 3, bases: 4, wins: 5 };
    const put = (expectedRev: number, extra: object) =>
      send('/api/saves/0123456789', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedRev, doc: { verifier: 'v' }, chunks: [], ...extra }),
      });
    expect((await put(0, {})).status).toBe(200);
    expect((await put(1, { stats: { ...good, level: 'x' } })).status).toBe(200);
    expect(stats()).toHaveLength(0);
    expect((await put(2, { stats: good })).status).toBe(200);
    expect((await put(0, { stats: { ...good, level: 99 } })).status).toBe(409);
    expect(stats()).toMatchObject([{ level: 5, gear: 'siege' }]);
  });
});

describe('new game', () => {
  const count = (table: string) =>
    (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

  it('deletes the campaign on the server, only the own one', async () => {
    await signIn('tester02');
    start('Other', 5);
    await settle();
    await account().signOut();
    await signIn('tester01');
    start('Kira', 10);
    await settle();
    await cloud().syncNow();
    expect(count('player_stats')).toBe(2);

    expect(await account().resetCampaign()).toBe(true);
    expect([count('saves'), count('save_links'), count('player_stats')]).toEqual([1, 1, 1]);
    expect(account().saveStatus).toBe('waiting');
    expect(game().hasSaveData).toBe(false);

    start('Fresh', 20);
    await settle();
    freshDevice();
    await signIn('tester01');
    expect(game().pilot.name).toBe('Fresh');
  });

  it('erases nothing while the server cannot be reached', async () => {
    await signIn('tester01');
    start('Kira', 10);
    await settle();
    online = false;
    expect(await account().resetCampaign()).toBe(false);
    expect(game().pilot.name).toBe('Kira');
    expect(count('saves')).toBe(1);
  });
});

describe('account save', () => {
  it('is created on campaign start and restored on another device', async () => {
    await signIn('tester01');
    expect(account().saveStatus).toBe('waiting');
    start('Kira', 4321);
    await settle();
    expect(account().saveStatus).toBe('ready');
    await cloud().syncNow();

    freshDevice();
    expect(game().hasSaveData).toBe(false);
    await signIn('tester01');
    expect(account().saveStatus).toBe('ready');
    expect(game().pilot).toMatchObject({ name: 'Kira', credits: 4321 });
    expect(game().screen).toBe('TITLE');
  });

  it.each(['account', 'device'] as const)('asks when both differ, keeps the %s save', async (pick) => {
    await signIn('tester01');
    start('Cloudy', 111);
    await settle();
    await cloud().syncNow();
    freshDevice();
    start('Local', 222);
    await signIn('tester01');
    expect(account().saveStatus).toBe('choose');
    expect(
      pick === 'account' ? await account().chooseAccountSave() : await account().chooseDeviceSave()
    ).toBe(true);
    const expected = pick === 'account' ? 'Cloudy' : 'Local';
    expect(game().pilot.name).toBe(expected);
    freshDevice();
    await signIn('tester01');
    expect(game().pilot.name).toBe(expected);
  });

  it('sign-out saves, clears the device, and the next account starts empty', async () => {
    await signIn('tester01');
    start('Kira', 10);
    await settle();
    useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits: 777 } }));
    expect(await account().signOut()).toBe('ok');
    expect(game().hasSaveData).toBe(false);
    await signIn('tester02');
    expect(account().saveStatus).toBe('waiting');
    await account().signOut();
    await signIn('tester01');
    expect(game().pilot.credits).toBe(777);
  });

  it("never uploads another account's device save", async () => {
    await signIn('tester01');
    start('Kira', 10);
    await settle();
    await signIn('tester02');
    await settle();
    expect(account().saveStatus).toBe('foreign');
    await account().discardForeignSave();
    expect(account().saveStatus).toBe('waiting');
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM saves').get()).toEqual({ n: 1 });
  });
});
