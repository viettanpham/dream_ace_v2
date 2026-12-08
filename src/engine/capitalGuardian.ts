import type { AdminConfig } from '../types/game';

/**
 * The capital guardian ("Thủ hộ") replaces the old capital boss in BR-16.
 * Until BR-16 lands, sectors have no active boss unless Admin forceBoss is enabled.
 */
export function isSectorBossActive(
  _sector?: { hasBoss?: boolean } | null,
  adminConfig?: Partial<Pick<AdminConfig, 'forceBoss'>> | null
): boolean {
  return Boolean(adminConfig?.forceBoss);
}
