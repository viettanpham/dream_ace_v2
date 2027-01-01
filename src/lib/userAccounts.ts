/**
 * CLOUD-2: closed-beta accounts.
 *
 * Accounts are created by an admin only. The player signs in with a username and a
 * password; Firebase Auth needs an email, so the username is turned into a pseudo email
 * on our own host name (no mail is ever sent to it).
 *
 * Firestore:
 *   users/{uid}               { username, isAdmin, isMod, isLocked, note, createdAt, lastLoginAt }
 *   users/{uid}/private/save  { saveId, pin, updatedAt }  -> only the account itself can read it
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { normalizeCloudTimestamp } from '../engine/cloudStore';
import { getFirebaseServices } from './firebase';

export const ACCOUNT_EMAIL_DOMAIN = 'beta.dreamace.pages.dev';
export const ACCOUNT_LIST_LIMIT = 500;
export const ACCOUNT_BATCH_MAX = 50;
export const ACCOUNT_NOTE_MAX = 120;
export const ACCOUNT_PASSWORD_MIN = 8;
const PASSWORD_LENGTH = 10;
/** No 0/O, 1/l/i: these get misread when a password is typed from a message. */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export interface UserAccountRecord {
  uid: string;
  username: string;
  isAdmin: boolean;
  isMod: boolean;
  isLocked: boolean;
  note: string;
  createdAt: string | null;
  lastLoginAt: string | null;
}

/** player: no flag; mod: isMod; admin: isAdmin. */
export type AccountRole = 'player' | 'mod' | 'admin';

export interface AccountSaveLink {
  saveId: string;
  pin: string;
}

export type EditableAccountFields = Partial<
  Pick<UserAccountRecord, 'isAdmin' | 'isMod' | 'isLocked' | 'note'>
>;

export interface UserAccountAdapter {
  getUser(uid: string): Promise<UserAccountRecord | null>;
  isOwner(uid: string): Promise<boolean>;
  markLogin(uid: string): Promise<void>;
  listUsers(): Promise<UserAccountRecord[]>;
  createUser(
    uid: string,
    username: string,
    note: string,
    role?: AccountRole
  ): Promise<void>;
  updateUser(uid: string, patch: EditableAccountFields): Promise<void>;
  getSaveLink(uid: string): Promise<AccountSaveLink | null>;
  /**
   * Stores `link` unless another device already stored a different one.
   * Returns the link that is now in force. `replaceSaveId` allows replacing a dead link.
   */
  claimSaveLink(
    uid: string,
    link: AccountSaveLink,
    replaceSaveId?: string
  ): Promise<AccountSaveLink>;
}

export function normalizeUsername(input: string): string | null {
  const cleaned = input.trim().toLowerCase();
  return USERNAME_REGEX.test(cleaned) ? cleaned : null;
}

export function usernameToEmail(username: string): string {
  return `${username}@${ACCOUNT_EMAIL_DOMAIN}`;
}

function randomChars(length: number, alphabet: string): string {
  const out: string[] = [];
  // Reject the tail of the byte range so every character is equally likely
  const maxByte = Math.floor(256 / alphabet.length) * alphabet.length;
  const buf = new Uint8Array(length * 2);
  while (out.length < length) {
    globalThis.crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < maxByte && out.length < length) {
        out.push(alphabet[b % alphabet.length]);
      }
    }
  }
  return out.join('');
}

export function generateAccountPassword(): string {
  return randomChars(PASSWORD_LENGTH, PASSWORD_ALPHABET);
}

/** Key for the account's own cloud save; kept in users/{uid}/private/save. */
export function generateAccountSavePin(): string {
  return randomChars(8, '0123456789');
}

/**
 * Next free names for a prefix: `tester` with tester01, tester02 taken -> tester03, ...
 * Numbers are at least two digits wide.
 */
export function nextUsernames(
  prefix: string,
  count: number,
  taken: ReadonlySet<string>
): string[] {
  const names: string[] = [];
  for (let n = 1; names.length < count && n <= 9999; n += 1) {
    const name = `${prefix}${String(n).padStart(2, '0')}`;
    if (!taken.has(name)) names.push(name);
  }
  return names;
}

export function normalizeUserRecord(
  uid: string,
  raw: Record<string, unknown>
): UserAccountRecord {
  return {
    uid,
    username: typeof raw.username === 'string' ? raw.username : uid,
    isAdmin: raw.isAdmin === true,
    isMod: raw.isMod === true,
    // Anything but an explicit false counts as locked, same as the security rules
    isLocked: raw.isLocked !== false,
    note: typeof raw.note === 'string' ? raw.note : '',
    createdAt: normalizeCloudTimestamp(raw.createdAt),
    lastLoginAt: normalizeCloudTimestamp(raw.lastLoginAt),
  };
}

function parseSaveLink(raw: Record<string, unknown> | undefined): AccountSaveLink | null {
  return raw && typeof raw.saveId === 'string' && typeof raw.pin === 'string'
    ? { saveId: raw.saveId, pin: raw.pin }
    : null;
}

function requireDb() {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  return services.db;
}

export class FirestoreUserAccounts implements UserAccountAdapter {
  async getUser(uid: string): Promise<UserAccountRecord | null> {
    const snap = await getDoc(doc(requireDb(), 'users', uid));
    return snap.exists() ? normalizeUserRecord(uid, snap.data()) : null;
  }

  async isOwner(uid: string): Promise<boolean> {
    return (await getDoc(doc(requireDb(), 'admins', uid))).exists();
  }

  async markLogin(uid: string): Promise<void> {
    await updateDoc(doc(requireDb(), 'users', uid), {
      lastLoginAt: serverTimestamp(),
    });
  }

  async listUsers(): Promise<UserAccountRecord[]> {
    const snap = await getDocs(
      query(
        collection(requireDb(), 'users'),
        orderBy('username'),
        limit(ACCOUNT_LIST_LIMIT)
      )
    );
    return snap.docs.map((d) => normalizeUserRecord(d.id, d.data()));
  }

  async createUser(
    uid: string,
    username: string,
    note: string,
    role: AccountRole = 'player'
  ): Promise<void> {
    await setDoc(doc(requireDb(), 'users', uid), {
      username,
      isAdmin: role === 'admin',
      isMod: role === 'mod',
      isLocked: false,
      note,
      createdAt: serverTimestamp(),
      lastLoginAt: null,
    });
  }

  async updateUser(uid: string, patch: EditableAccountFields): Promise<void> {
    await updateDoc(doc(requireDb(), 'users', uid), { ...patch });
  }

  async getSaveLink(uid: string): Promise<AccountSaveLink | null> {
    const snap = await getDoc(doc(requireDb(), 'users', uid, 'private', 'save'));
    return parseSaveLink(snap.data());
  }

  async claimSaveLink(
    uid: string,
    link: AccountSaveLink,
    replaceSaveId?: string
  ): Promise<AccountSaveLink> {
    const db = requireDb();
    const ref = doc(db, 'users', uid, 'private', 'save');
    return runTransaction(db, async (tx) => {
      const current = parseSaveLink((await tx.get(ref)).data());
      if (current && current.saveId !== replaceSaveId) return current;
      tx.set(ref, { ...link, updatedAt: serverTimestamp() });
      return link;
    });
  }
}

/** Test double with the same behaviour as the Firestore adapter. */
export class InMemoryUserAccounts implements UserAccountAdapter {
  users = new Map<string, UserAccountRecord>();
  owners = new Set<string>();
  links = new Map<string, AccountSaveLink>();
  offline = false;

  private check(): void {
    if (this.offline) {
      throw Object.assign(new Error('offline'), { code: 'unavailable' });
    }
  }

  async getUser(uid: string): Promise<UserAccountRecord | null> {
    this.check();
    const u = this.users.get(uid);
    return u ? { ...u } : null;
  }

  async isOwner(uid: string): Promise<boolean> {
    this.check();
    return this.owners.has(uid);
  }

  async markLogin(uid: string): Promise<void> {
    this.check();
    const u = this.users.get(uid);
    if (u) u.lastLoginAt = new Date().toISOString();
  }

  async listUsers(): Promise<UserAccountRecord[]> {
    this.check();
    return [...this.users.values()]
      .map((u) => ({ ...u }))
      .sort((a, b) => a.username.localeCompare(b.username));
  }

  async createUser(
    uid: string,
    username: string,
    note: string,
    role: AccountRole = 'player'
  ): Promise<void> {
    this.check();
    this.users.set(uid, {
      uid,
      username,
      isAdmin: role === 'admin',
      isMod: role === 'mod',
      isLocked: false,
      note,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    });
  }

  async updateUser(uid: string, patch: EditableAccountFields): Promise<void> {
    this.check();
    const u = this.users.get(uid);
    if (u) Object.assign(u, patch);
  }

  async getSaveLink(uid: string): Promise<AccountSaveLink | null> {
    this.check();
    return this.links.get(uid) ?? null;
  }

  async claimSaveLink(
    uid: string,
    link: AccountSaveLink,
    replaceSaveId?: string
  ): Promise<AccountSaveLink> {
    this.check();
    const current = this.links.get(uid);
    if (current && current.saveId !== replaceSaveId) return current;
    this.links.set(uid, link);
    return link;
  }
}
