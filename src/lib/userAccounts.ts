/**
 * The signed-in account as the server (server/app.ts) sends it.
 * Accounts are created and changed only in the database, never from the game.
 */
import { api } from './api';

export interface SessionUser {
  id: string;
  username: string;
  isAdmin: boolean;
  isMod: boolean;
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
  getSaveLink: () => api<AccountSaveLink | null>('GET', 'save-link'),
  /** Returns the link in force: another device may have linked a save first. */
  claimSaveLink: (link: AccountSaveLink, replaceSaveId?: string) =>
    api<AccountSaveLink>('POST', 'save-link', { ...link, replaceSaveId }),
  deleteCampaign: () => api<unknown>('DELETE', 'campaign'),
};

/** PIN of the account's own save; kept on the server, the player never sees it. */
export function generateAccountSavePin(): string {
  const n = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 100_000_000;
  return String(n).padStart(8, '0');
}
