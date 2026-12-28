import { useEffect, useState } from 'react';
import { getActiveMap } from '../data/maps';
import { getSectorName, useI18n } from '../i18n';
import type {
  AdminConfig,
  BattleChiVienBanner,
  PilotAccount,
} from '../types/game';
import { getEnemyNationName } from '../utils/battleDisplay';

export interface ChiVienArrivalBannerProps {
  banner: BattleChiVienBanner | null | undefined;
  pilot: PilotAccount;
  adminConfig?: AdminConfig | null;
}

export function formatChiVienBannerText(
  banner: BattleChiVienBanner,
  lang: 'vi' | 'en',
  t: (
    k: 'battle.chiVien.allyBanner' | 'battle.chiVien.enemyBanner',
    vars: Record<string, string | number>
  ) => string,
  pilot?: PilotAccount | null,
  adminConfig?: AdminConfig | null
): string {
  const baseName = getSectorName(lang, banner.sourceId) || banner.sourceId;
  if (banner.side === 'enemy') {
    const nation = pilot
      ? getEnemyNationName(pilot, adminConfig?.mapPack, getActiveMap())
      : '—';
    return t('battle.chiVien.enemyBanner', {
      n: banner.count,
      nation,
      base: baseName,
    });
  }
  return t('battle.chiVien.allyBanner', {
    n: banner.count,
    base: baseName,
  });
}

export const CHIVIEN_BANNER_DURATION_MS = 2800;

export function ChiVienArrivalBanner({
  banner,
  pilot,
  adminConfig,
}: ChiVienArrivalBannerProps) {
  const { lang, t } = useI18n();
  const [visibleKey, setVisibleKey] = useState<string | null>(null);

  const bannerKey = banner
    ? `${banner.side}:${banner.sourceId}:${banner.round}:${banner.count}`
    : null;

  useEffect(() => {
    if (!bannerKey) {
      setVisibleKey(null);
      return;
    }
    setVisibleKey(bannerKey);
    const timer = window.setTimeout(() => {
      setVisibleKey((prev) => (prev === bannerKey ? null : prev));
    }, CHIVIEN_BANNER_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [bannerKey]);

  if (!banner || !bannerKey || visibleKey !== bannerKey) return null;

  const isEnemy = banner.side === 'enemy';
  const text = formatChiVienBannerText(banner, lang, t, pilot, adminConfig);

  return (
    <div
      data-testid="battle-chivien-banner"
      data-side={banner.side}
      role="status"
      aria-live="polite"
      className={`fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[92vw] px-4 py-2 rounded-lg border text-xs sm:text-sm font-bold shadow-2xl text-center transition-opacity duration-300 ${
        isEnemy
          ? 'border-rose-400/80 bg-rose-950/95 text-rose-100'
          : 'border-sky-400/80 bg-sky-950/95 text-sky-100'
      }`}
    >
      {text}
    </div>
  );
}
