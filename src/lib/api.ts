/**
 * Calls to the Dream Ace server (functions/api). The public web build talks to nothing
 * else: no database, no Firebase.
 */
export class ApiError extends Error {
  constructor(
    /** 0 when the server could not be reached. */
    readonly status: number,
    /** `network`, or the error code sent by the server. */
    readonly code: string,
    readonly data: Record<string, unknown> = {}
  ) {
    super(code);
  }
}

let onSessionEnded: (() => void) | null = null;

/** Called when the server refuses the session: signed out elsewhere, expired or locked. */
export function setSessionEndedHandler(handler: (() => void) | null): void {
  onSessionEnded = handler;
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  const data: unknown = await res.json().catch(() => undefined);
  if (res.ok && data !== undefined) return data as T;
  const info = (data ?? {}) as Record<string, unknown>;
  const code = typeof info.error === 'string' ? info.error : 'server_error';
  if (code === 'signed_out' || code === 'locked') onSessionEnded?.();
  throw new ApiError(res.status, code, info);
}
