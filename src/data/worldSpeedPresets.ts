export type WorldSpeedPresetId =
  | 'ultra'
  | 'fast'
  | 'quick'
  | 'normal'
  | 'slow'
  | 'veryslow';

export interface WorldSpeedPreset {
  id: WorldSpeedPresetId;
  nameVi: string;
  nameEn: string;
  values: readonly number[];
  descVi: string;
  descEn: string;
}

export const WORLD_SPEED_PRESETS: readonly WorldSpeedPreset[] = [
  {
    id: 'ultra',
    nameVi: 'Siêu nhanh',
    nameEn: 'Ultra fast',
    values: [10, 15],
    descVi: 'Thế giới vận động cực nhanh như một cái chớp mắt.',
    descEn: 'The world moves ultra fast, like the blink of an eye.',
  },
  {
    id: 'fast',
    nameVi: 'Nhanh',
    nameEn: 'Fast',
    values: [30, 60],
    descVi: 'Thế giới vận động nhanh.',
    descEn: 'The world moves fast.',
  },
  {
    id: 'quick',
    nameVi: 'Hơi nhanh',
    nameEn: 'Quite fast',
    values: [120, 180],
    descVi: 'Nhanh hơn trung bình vũ trụ.',
    descEn: 'Faster than the galactic average.',
  },
  {
    id: 'normal',
    nameVi: 'Bình thường',
    nameEn: 'Normal',
    values: [300],
    descVi: 'Thế giới vận hành đúng với nhịp điệu vốn có của nó.',
    descEn: 'The world runs at its natural pace.',
  },
  {
    id: 'slow',
    nameVi: 'Chậm',
    nameEn: 'Slow',
    values: [450, 600],
    descVi: 'Thế giới trôi chậm.',
    descEn: 'The world drifts slowly.',
  },
  {
    id: 'veryslow',
    nameVi: 'Rất chậm',
    nameEn: 'Very slow',
    values: [900, 1200],
    descVi: 'Thế giới trôi siêu chậm chạp.',
    descEn: 'The world crawls at a glacial pace.',
  },
] as const;

export function getWorldSpeedPreset(
  monthSeconds: number
): WorldSpeedPreset | null {
  if (typeof monthSeconds !== 'number' || !Number.isFinite(monthSeconds)) {
    return null;
  }
  return (
    WORLD_SPEED_PRESETS.find((preset) => preset.values.includes(monthSeconds)) ??
    null
  );
}
