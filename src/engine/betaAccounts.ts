import type { CreateAuthUserResult } from '../lib/firebase';
import {
  ACCOUNT_BATCH_MAX,
  ACCOUNT_NOTE_MAX,
  ACCOUNT_PASSWORD_MIN,
  generateAccountPassword,
  nextUsernames,
  normalizeUsername,
  usernameToEmail,
  type AccountRole,
  type UserAccountAdapter,
} from '../lib/userAccounts';

export interface CreatedBetaAccount {
  username: string;
  password: string;
}

export interface CreateBetaAccountsResult {
  created: CreatedBetaAccount[];
  /** Why the batch stopped early; the accounts in `created` are still valid. */
  errorCode: 'invalid_name' | 'weak_password' | 'write_failed' | Exclude<
    Extract<CreateAuthUserResult, { ok: false }>['errorCode'],
    'email_in_use'
  > | null;
}

/** Names already used in Firebase Auth but missing in the list are skipped, up to this many. */
const MAX_TAKEN_SKIPS = 20;

/**
 * Creates accounts one by one: the sign-in first, then the access document.
 * One account uses the typed name as is (if free); more accounts get numbers.
 */
export async function createBetaAccounts(params: {
  name: string;
  count: number;
  note: string;
  role?: AccountRole;
  /** Chosen password, for a single account only; empty = generate one. */
  password?: string;
  existing: readonly string[];
  adapter: UserAccountAdapter;
  createAuthUser: (email: string, password: string) => Promise<CreateAuthUserResult>;
  onProgress?: (done: number, total: number) => void;
}): Promise<CreateBetaAccountsResult> {
  const base = normalizeUsername(params.name);
  const count = Math.min(ACCOUNT_BATCH_MAX, Math.max(1, Math.floor(params.count) || 1));
  // Numbers add up to four characters to the name
  if (!base || (count > 1 && base.length > 16)) {
    return { created: [], errorCode: 'invalid_name' };
  }
  const note = params.note.trim().slice(0, ACCOUNT_NOTE_MAX);
  const chosen = count === 1 ? (params.password ?? '').trim() : '';
  if (chosen && chosen.length < ACCOUNT_PASSWORD_MIN) {
    return { created: [], errorCode: 'weak_password' };
  }
  const taken = new Set(params.existing);
  const created: CreatedBetaAccount[] = [];
  let skips = 0;

  while (created.length < count) {
    const username =
      count === 1 && !taken.has(base) ? base : nextUsernames(base, 1, taken)[0];
    if (!username || username.length > 20) {
      return { created, errorCode: 'invalid_name' };
    }
    taken.add(username);
    const password = chosen || generateAccountPassword();
    const auth = await params.createAuthUser(usernameToEmail(username), password);
    if (!auth.ok) {
      if (auth.errorCode === 'email_in_use') {
        skips += 1;
        if (skips <= MAX_TAKEN_SKIPS) continue;
        return { created, errorCode: 'unknown' };
      }
      return { created, errorCode: auth.errorCode };
    }
    try {
      await params.adapter.createUser(auth.uid, username, note, params.role);
    } catch {
      return { created, errorCode: 'write_failed' };
    }
    created.push({ username, password });
    params.onProgress?.(created.length, count);
  }
  return { created, errorCode: null };
}
