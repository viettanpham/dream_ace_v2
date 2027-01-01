/** Accounts as the server (server/app.ts) sends them. */
import { api } from './api';

export const ACCOUNT_BATCH_MAX = 50;
export const ACCOUNT_NOTE_MAX = 120;
export const ACCOUNT_PASSWORD_MIN = 8;

export interface SessionUser {
  id: string;
  username: string;
  isAdmin: boolean;
  isMod: boolean;
}

export interface UserAccountRecord extends SessionUser {
  isLocked: boolean;
  note: string;
  createdAt: string | null;
  lastLoginAt: string | null;
}

/** player: no flag; mod: isMod; admin: isAdmin. */
export type AccountRole = 'player' | 'mod' | 'admin';

export type AccountFlags = Partial<Pick<UserAccountRecord, 'isAdmin' | 'isMod' | 'isLocked'>>;

export interface AccountPassword {
  username: string;
  password: string;
}

export interface AccountSaveLink {
  saveId: string;
  pin: string;
}

export const accountApi = {
  me: () => api<SessionUser>('GET', 'me'),
  login: (username: string, password: string) =>
    api<SessionUser>('POST', 'login', { username, password }),
  logout: () => api<unknown>('POST', 'logout', {}),
  list: () => api<UserAccountRecord[]>('GET', 'users'),
  /** `numbered` lets the server pick the next free number: tester01, tester02... */
  create: (input: {
    name: string;
    numbered: boolean;
    role: AccountRole;
    note: string;
    password?: string;
  }) => api<AccountPassword>('POST', 'users', input),
  setFlags: (id: string, flags: AccountFlags) => api<unknown>('PATCH', `users/${id}`, flags),
  resetPassword: (id: string) => api<AccountPassword>('POST', `users/${id}/password`, {}),
  getSaveLink: () => api<AccountSaveLink | null>('GET', 'save-link'),
  /** Returns the link in force: another device may have linked a save first. */
  claimSaveLink: (link: AccountSaveLink, replaceSaveId?: string) =>
    api<AccountSaveLink>('POST', 'save-link', { ...link, replaceSaveId }),
};

/** PIN of the account's own save; kept on the server, the player never sees it. */
export function generateAccountSavePin(): string {
  const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 100_000_000;
  return String(n).padStart(8, '0');
}
