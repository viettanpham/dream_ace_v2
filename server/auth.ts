/**
 * Password hashing and random secrets (Web Crypto only, runs in Cloudflare Workers).
 *
 * PBKDF2 rounds fit the 10 ms CPU limit of the free plan. The round count is stored in
 * every hash, so it can be raised later without breaking existing passwords.
 */
const ROUNDS = 30_000;
/** No 0/O, 1/l/i: these get misread when a password is typed from a message. */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string) =>
  new Uint8Array((hex.match(/../g) ?? []).map((h) => parseInt(h, 16)));

async function derive(password: string, salt: Uint8Array, rounds: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: rounds },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

/** Compares without leaking how many characters match. */
export function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ROUNDS}$${toHex(salt)}$${await derive(password, salt, ROUNDS)}`;
}

/** Without a stored hash the same work is done, so unknown names cannot be told apart by time. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [scheme, rounds, salt, hash] = (stored ?? '').split('$');
  if (scheme !== 'pbkdf2' || !hash) {
    await derive(password, new Uint8Array(16), ROUNDS);
    return false;
  }
  return safeEqual(await derive(password, fromHex(salt), Number(rounds)), hash);
}

export async function sha256(text: string): Promise<string> {
  return toHex(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  );
}

export const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

export function randomPassword(length = 10): string {
  const n = PASSWORD_ALPHABET.length;
  const limit = Math.floor(256 / n) * n;
  let out = '';
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      // Skip the uneven tail so every character is equally likely
      if (b < limit && out.length < length) out += PASSWORD_ALPHABET[b % n];
    }
  }
  return out;
}
