import { useGameStore } from '../store/useGameStore';
import type { AdminConfig } from '../types/game';

export function getShowAdditionalInfo(
  adminConfig?: Partial<Pick<AdminConfig, 'ui'>> | null
): boolean {
  return Boolean(adminConfig?.ui?.showAdditionalInfo);
}

export function useShowAdditionalInfo(): boolean {
  return useGameStore((s) => Boolean(s.adminConfig?.ui?.showAdditionalInfo));
}
