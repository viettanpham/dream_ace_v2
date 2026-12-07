export const DEFAULT_BANNER_OPACITY_PCT = 80;
export const MIN_BANNER_OPACITY_PCT = 0;
export const MAX_BANNER_OPACITY_PCT = 100;

export function sanitizeBannerOpacityPct(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_BANNER_OPACITY_PCT;
  }
  return Math.max(
    MIN_BANNER_OPACITY_PCT,
    Math.min(MAX_BANNER_OPACITY_PCT, Math.round(raw))
  );
}

export function getBannerBackground(
  opacityPct: number | undefined | null,
  rgb = '15, 23, 42'
): string {
  const pct = sanitizeBannerOpacityPct(opacityPct);
  const alpha = pct / 100;
  return `rgba(${rgb}, ${alpha})`;
}
