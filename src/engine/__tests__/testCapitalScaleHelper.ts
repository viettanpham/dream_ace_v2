import type { AdminConfig, BaseLifeConfig, PilotAccount } from '../../types/game';
import {
  DEFAULT_BASE_LIFE_CAPITAL_SCALE,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';

export function withoutCapitalScaleConfig(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): BaseLifeConfig {
  return {
    ...cfg,
    capitalScale: {
      ...(cfg.capitalScale ?? DEFAULT_BASE_LIFE_CAPITAL_SCALE),
      enabled: false,
    },
  };
}

export function withoutCapitalScaleAdmin<T extends Pick<AdminConfig, 'baseLife'>>(
  admin: T
): T {
  return {
    ...admin,
    baseLife: withoutCapitalScaleConfig(admin.baseLife),
  };
}

export function unscaleCapitalLives(pilot: PilotAccount): PilotAccount {
  const nextStates = { ...pilot.baseStates };
  let changed = false;
  for (const [id, st] of Object.entries(nextStates)) {
    if (!st?.life) continue;
    if (st.life.capitalScaled || st.life.mkFloor !== undefined) {
      const { capitalScaled: _cs, mkFloor: _mf, ...restLife } = st.life;
      nextStates[id] = { ...st, life: restLife };
      changed = true;
    }
  }
  return changed ? { ...pilot, baseStates: nextStates } : pilot;
}
