import { ApiError } from '../lib/api';
import {
  ACCOUNT_BATCH_MAX,
  accountApi,
  type AccountPassword,
  type AccountRole,
} from '../lib/userAccounts';

/** One request per account: password hashing has to fit the server's CPU limit. */
export async function createAccounts(input: {
  name: string;
  count: number;
  role: AccountRole;
  note: string;
  password: string;
  onProgress?: (done: number, total: number) => void;
}): Promise<{ created: AccountPassword[]; errorCode: string | null }> {
  const { name, role, note, onProgress } = input;
  const count = Math.min(ACCOUNT_BATCH_MAX, Math.max(1, Math.floor(input.count) || 1));
  const created: AccountPassword[] = [];
  try {
    while (created.length < count) {
      created.push(
        await accountApi.create({
          name,
          numbered: count > 1,
          role,
          note,
          password: count === 1 ? input.password.trim() || undefined : undefined,
        })
      );
      onProgress?.(created.length, count);
    }
    return { created, errorCode: null };
  } catch (error) {
    // The accounts made so far are valid and their passwords must still be shown
    return { created, errorCode: error instanceof ApiError ? error.code : 'server_error' };
  }
}
