// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAdminAuthOverridesForTests, type AdminAuthUserSummary } from '../../lib/firebase';
import {
  generateAccountPassword,
  InMemoryUserAccounts,
  nextUsernames,
  normalizeUsername,
  normalizeUserRecord,
  usernameToEmail,
} from '../../lib/userAccounts';
import {
  ACCOUNT_LOCAL_SAVE_STORAGE_KEY,
  attachAccountListeners,
  setAccountGateForTests,
  setUserAccountAdapterForTests,
  useAccountStore,
} from '../../store/useAccountStore';
import {
  setCloudKeyStorageForTests,
  setCloudStoreAdapterForTests,
  useCloudSaveStore,
  type StoredCloudKeyRecord,
} from '../../store/useCloudSaveStore';
import { useGameStore } from '../../store/useGameStore';
import { createBetaAccounts } from '../betaAccounts';
import { InMemoryCloudStore } from '../cloudStore';

const user = (uid: string): AdminAuthUserSummary => ({
  uid,
  isAnonymous: false,
  displayName: null,
});
const account = () => useAccountStore.getState();
const cloud = () => useCloudSaveStore.getState();
const game = () => useGameStore.getState();
const start = (name: string, credits: number) => {
  game().startCampaign(name, 'striker');
  useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits } }));
};
const settle = async () => {
  for (let i = 0; i < 40; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
    if (!['linking', 'waiting'].includes(account().saveStatus)) return;
  }
};

let users: InMemoryUserAccounts;
let cloudStore: InMemoryCloudStore;
let detach: () => void;

/** Same account and cloud, but a device with empty storage. */
function switchToFreshDevice() {
  detach();
  localStorage.clear();
  cloud().resetCloudStoreForTests();
  let record: StoredCloudKeyRecord | null = null;
  setCloudKeyStorageForTests({
    get: async () => record,
    set: async (r: StoredCloudKeyRecord) => {
      record = r;
    },
    clear: async () => {
      record = null;
    },
  } as Parameters<typeof setCloudKeyStorageForTests>[0]);
  setCloudStoreAdapterForTests(cloudStore);
  game().resetCampaign();
  useAccountStore.setState({ phase: 'loading', account: null, saveStatus: 'idle' });
  setAccountGateForTests(true);
  detach = attachAccountListeners();
}

beforeEach(async () => {
  users = new InMemoryUserAccounts();
  cloudStore = new InMemoryCloudStore();
  setUserAccountAdapterForTests(users);
  // Auth changes are driven by the tests, not by the real Firebase client
  setAdminAuthOverridesForTests({ currentUser: null });
  detach = () => undefined;
  switchToFreshDevice();
  await users.createUser('u1', 'tester01', '');
  await users.createUser('u2', 'tester02', '');
});

afterEach(() => {
  detach();
  setAccountGateForTests(null);
  setAdminAuthOverridesForTests(null);
  setUserAccountAdapterForTests(null);
  setCloudStoreAdapterForTests(undefined);
  setCloudKeyStorageForTests(undefined);
  localStorage.clear();
});

describe('usernames and passwords', () => {
  it('normalizes names and refuses unsupported ones', () => {
    expect(normalizeUsername('  Tester01 ')).toBe('tester01');
    expect(normalizeUsername('ab')).toBeNull();
    expect(normalizeUsername('a@b.com')).toBeNull();
    expect(usernameToEmail('tester01')).toMatch(/^tester01@/);
  });
  it('fills number gaps and generates readable unique passwords', () => {
    expect(nextUsernames('t', 3, new Set(['t02']))).toEqual(['t01', 't03', 't04']);
    const list = Array.from({ length: 200 }, generateAccountPassword);
    expect(new Set(list).size).toBe(200);
    expect(list.every((p) => /^[a-hjkmnp-z2-9]{10}$/.test(p))).toBe(true);
  });
  it('treats a record without an explicit isLocked=false as locked', () => {
    expect(normalizeUserRecord('x', { username: 'x', isAdmin: 'yes' })).toMatchObject({
      isLocked: true,
      isAdmin: false,
    });
  });
});

describe('createBetaAccounts', () => {
  const base = { note: '', existing: [] as string[] };
  it('creates numbered accounts and skips names taken in Firebase Auth', async () => {
    let n = 0;
    const res = await createBetaAccounts({
      ...base,
      name: 'Alpha',
      count: 3,
      adapter: users,
      createAuthUser: async (email) =>
        email.startsWith('alpha02@')
          ? { ok: false, errorCode: 'email_in_use' }
          : { ok: true, uid: `a${(n += 1)}` },
    });
    expect(res.errorCode).toBeNull();
    expect(res.created.map((c) => c.username)).toEqual(['alpha01', 'alpha03', 'alpha04']);
    expect(users.users.get('a1')).toMatchObject({ isAdmin: false, isLocked: false });
  });
  it('uses the exact name for one account and keeps finished ones on an error', async () => {
    let n = 0;
    const createAuthUser = async () =>
      (n += 1) > 3
        ? ({ ok: false, errorCode: 'too_many_requests' } as const)
        : ({ ok: true, uid: `b${n}` } as const);
    const one = await createBetaAccounts({
      ...base, name: 'minh', count: 1, adapter: users, createAuthUser,
    });
    expect(one.created[0].username).toBe('minh');
    const many = await createBetaAccounts({
      ...base, name: 'beta', count: 5, adapter: users, createAuthUser,
    });
    expect(many.created).toHaveLength(2);
    expect(many.errorCode).toBe('too_many_requests');
  });
  it('creates an admin with a chosen password and refuses a weak one', async () => {
    const params = {
      ...base, name: 'alviss', count: 1, role: 'admin' as const, adapter: users,
      createAuthUser: async () => ({ ok: true as const, uid: 'boss2' }),
    };
    const weak = await createBetaAccounts({ ...params, password: '1234567' });
    expect(weak).toEqual({ created: [], errorCode: 'weak_password' });
    const res = await createBetaAccounts({ ...params, password: 'matkhau-cua-anh' });
    expect(res.created).toEqual([{ username: 'alviss', password: 'matkhau-cua-anh' }]);
    expect(users.users.get('boss2')).toMatchObject({ isAdmin: true, isMod: false });
  });
  it('refuses a bad name', async () => {
    const res = await createBetaAccounts({
      ...base, name: 'tên có dấu', count: 2, adapter: users,
      createAuthUser: async () => ({ ok: true, uid: 'z' }),
    });
    expect(res).toEqual({ created: [], errorCode: 'invalid_name' });
  });
});

describe('access', () => {
  it('blocks anonymous, unlisted and locked accounts, lets owners in', async () => {
    await account().handleAuthUser({ uid: 'anon', isAnonymous: true });
    expect(account().phase).toBe('signed_out');
    await account().handleAuthUser(user('stranger'));
    expect(account().phase).toBe('no_access');
    await users.updateUser('u1', { isLocked: true });
    await account().handleAuthUser(user('u1'));
    expect(account().phase).toBe('locked');
    users.owners.add('boss');
    await account().handleAuthUser(user('boss'));
    expect(account()).toMatchObject({ phase: 'ready', saveStatus: 'waiting' });
  });
  it('lets a known account play offline but not an unknown one', async () => {
    await account().handleAuthUser(user('u1'));
    users.offline = true;
    useAccountStore.setState({ phase: 'loading', account: null });
    await account().handleAuthUser(user('u1'));
    expect(account()).toMatchObject({ phase: 'ready', saveStatus: 'error' });
    await account().handleAuthUser(user('u2'));
    expect(account().phase).toBe('error');
  });
  it('kicks a playing account out when it gets locked', async () => {
    await account().handleAuthUser(user('u1'));
    await users.updateUser('u1', { isLocked: true });
    await account().handleAuthUser(user('u1'));
    expect(account().phase).toBe('locked');
  });
});

describe('account save', () => {
  it('creates the save on campaign start and restores it on another device', async () => {
    await account().handleAuthUser(user('u1'));
    expect(account().saveStatus).toBe('waiting');
    start('Kira', 4321);
    await settle();
    expect(account().saveStatus).toBe('ready');
    await cloud().syncNow();
    expect(users.links.get('u1')?.saveId).toBe(cloud().saveId);

    switchToFreshDevice();
    expect(game().hasSaveData).toBe(false);
    await account().handleAuthUser(user('u1'));
    expect(account().saveStatus).toBe('ready');
    expect(game().pilot).toMatchObject({ name: 'Kira', credits: 4321 });
    expect(game().screen).toBe('TITLE');
  });

  it('loads newer progress silently when this device has nothing unsaved', async () => {
    await account().handleAuthUser(user('u1'));
    start('Kira', 100);
    await settle();
    await cloud().syncNow();
    const link = users.links.get('u1')!;
    // Another device uploads newer progress
    const before = game().pilot;
    useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits: 999 } }));
    const rev = cloud().lastKnownRev;
    await cloud().syncNow();
    useGameStore.setState({ pilot: before });
    const meta = Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes(link.saveId) && k.includes('cloud'))!;
    localStorage.setItem(meta, JSON.stringify({ ...JSON.parse(localStorage.getItem(meta)!), lastKnownRev: rev }));
    await cloud().hydrateCloudSession({ force: true });
    localStorage.setItem(
      ACCOUNT_LOCAL_SAVE_STORAGE_KEY,
      JSON.stringify({ uid: 'u1', username: 'tester01', dirty: false })
    );
    await account().linkAccountSave();
    expect(account().saveStatus).toBe('ready');
    expect(game().pilot.credits).toBe(999);
  });

  it.each(['account', 'device'] as const)('asks when both differ, keeps the %s save', async (pick) => {
    await account().handleAuthUser(user('u1'));
    start('Cloudy', 111);
    await settle();
    await cloud().syncNow();
    switchToFreshDevice();
    start('Local', 222);
    await account().handleAuthUser(user('u1'));
    expect(account().saveStatus).toBe('choose');
    expect(game().pilot.name).toBe('Local');
    const ok = pick === 'account' ? await account().chooseAccountSave() : await account().chooseDeviceSave();
    expect(ok).toBe(true);
    expect(account().saveStatus).toBe('ready');
    const expected = pick === 'account' ? 'Cloudy' : 'Local';
    expect(game().pilot.name).toBe(expected);

    switchToFreshDevice();
    await account().handleAuthUser(user('u1'));
    expect(game().pilot.name).toBe(expected);
  });

  it('sign-out saves, clears the device, and the next account starts empty', async () => {
    await account().handleAuthUser(user('u1'));
    start('Kira', 10);
    await settle();
    useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits: 777 } }));
    expect(await account().signOut()).toBe('ok');
    expect(game().hasSaveData).toBe(false);
    expect(cloud().saveId).toBeNull();

    await account().handleAuthUser(user('u2'));
    expect(account().saveStatus).toBe('waiting');
    await account().signOut();
    await account().handleAuthUser(user('u1'));
    expect(game().pilot.credits).toBe(777);
  });

  it('refuses to drop unsaved progress unless forced', async () => {
    await account().handleAuthUser(user('u1'));
    start('Kira', 10);
    await settle();
    useGameStore.setState((s) => ({ pilot: { ...s.pilot, credits: 5 } }));
    cloudStore.setConfigured(false);
    expect(await account().signOut()).toBe('unsaved');
    expect(game().hasSaveData).toBe(true);
    expect(account().phase).toBe('ready');
    expect(await account().signOut({ force: true })).toBe('ok');
    expect(game().hasSaveData).toBe(false);
  });

  it("never uploads another account's device save", async () => {
    await account().handleAuthUser(user('u1'));
    start('Kira', 10);
    await settle();
    await account().handleAuthUser(user('u2'));
    await settle();
    expect(account().saveStatus).toBe('foreign');
    expect(users.links.has('u2')).toBe(false);
    await account().discardForeignSave();
    expect(account().saveStatus).toBe('waiting');
    expect(users.links.get('u1')).toBeDefined();
  });

  it('keeps the admin config of this device on sign-out', async () => {
    await account().handleAuthUser(user('u1'));
    const cfg = { ...game().adminConfig, maxLevel: 77 };
    useGameStore.setState({ adminConfig: cfg });
    await account().signOut();
    expect(game().adminConfig.maxLevel).toBe(77);
  });
});
