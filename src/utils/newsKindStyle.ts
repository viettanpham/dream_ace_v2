import { DEFAULT_BASE_LIFE_CONFIG } from '../engine/baseLifeConfig';
import type {
  BaseLifeSecurityBand,
  WorldNewsEntry,
  WorldNewsKind,
} from '../types/game';

export type NewsTone = 'info' | 'good' | 'bad' | 'warn' | 'politics';
export type NewsTrend = 'up' | 'down' | null;

export interface NewsKindStyle {
  icon: string;
  tone: NewsTone;
}

export const NEWS_TONE_CLASSES: Record<NewsTone, string> = {
  info: 'text-sky-400',
  good: 'text-emerald-400',
  bad: 'text-rose-400',
  warn: 'text-amber-400',
  politics: 'text-purple-400',
};

export const NEWS_TREND_ICON: Record<'up' | 'down', string> = {
  up: 'arrow_upward',
  down: 'arrow_downward',
};

export const NEWS_TREND_CLASSES: Record<'up' | 'down', string> = {
  up: 'text-emerald-400',
  down: 'text-rose-400',
};

export const NEWS_KIND_STYLES: Record<WorldNewsKind, NewsKindStyle> = {
  security_band: { icon: 'shield_with_heart', tone: 'info' },
  pop_milestone: { icon: 'groups', tone: 'info' },
  supply_low: { icon: 'inventory_2', tone: 'warn' },
  skirmish: { icon: 'swords', tone: 'warn' },
  raid: { icon: 'warning', tone: 'bad' },
  garrison: { icon: 'shield', tone: 'info' },
  building: { icon: 'construction', tone: 'good' },
  economy: { icon: 'payments', tone: 'info' },
  mission: { icon: 'flag', tone: 'good' },
  managers: { icon: 'badge', tone: 'info' },
  policy: { icon: 'gavel', tone: 'politics' },
  enemy_leader: { icon: 'military_tech', tone: 'politics' },
  intel: { icon: 'visibility', tone: 'info' },
  world_level: { icon: 'trending_up', tone: 'good' },
  capture: { icon: 'flag', tone: 'warn' },
  takeover: { icon: 'construction', tone: 'info' },
  nation_buff: { icon: 'shield', tone: 'politics' },
  guardian_killed: { icon: 'military_tech', tone: 'warn' },
  fleet: { icon: 'sailing', tone: 'warn' },
  trade: { icon: 'swap_horiz', tone: 'good' },
  world_op: { icon: 'campaign', tone: 'warn' },
  residents: { icon: 'groups', tone: 'good' },
  cruise_missile: { icon: 'rocket_launch', tone: 'bad' },
  convoy: { icon: 'local_shipping', tone: 'info' },
  fleet_event: { icon: 'warning', tone: 'bad' },
  gear_shipment: { icon: 'local_shipping', tone: 'info' },
  event3: { icon: 'event', tone: 'info' },
  world_fx: { icon: 'cyclone', tone: 'warn' },
  base_reinforce: { icon: 'shield', tone: 'good' },
  freelancer: { icon: 'badge', tone: 'info' },
};

export function getLedgerAmountTrend(amount: number): NewsTrend {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount === 0) {
    return null;
  }
  return amount > 0 ? 'up' : 'down';
}

export function getNewsTrend(
  entry: WorldNewsEntry,
  bands: readonly BaseLifeSecurityBand[] = DEFAULT_BASE_LIFE_CONFIG.security.bands
): NewsTrend {
  const params = entry.params ?? {};

  if (entry.kind === 'world_level') {
    return 'up';
  }

  if (entry.kind === 'pop_milestone') {
    if (params.direction === 'down') return 'down';
    if (params.direction === 'up') return 'up';
    const fromPct =
      typeof params.fromPct === 'number' && Number.isFinite(params.fromPct)
        ? params.fromPct
        : undefined;
    const toPct =
      typeof params.toPct === 'number' && Number.isFinite(params.toPct)
        ? params.toPct
        : undefined;
    if (fromPct !== undefined && toPct !== undefined) {
      if (toPct > fromPct) return 'up';
      if (toPct < fromPct) return 'down';
      return null;
    }
    if (toPct !== undefined) {
      return toPct <= 0 ? 'down' : 'up';
    }
    return null;
  }

  if (entry.kind === 'security_band') {
    const fromKey = String(params.fromBand ?? '');
    const toKey = String(params.toBand ?? '');
    if (!fromKey || !toKey || fromKey === toKey) return null;
    const list =
      bands.length > 0 ? bands : DEFAULT_BASE_LIFE_CONFIG.security.bands;
    const fromIdx = list.findIndex((b) => b.key === fromKey);
    const toIdx = list.findIndex((b) => b.key === toKey);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return null;
    // Bands are ordered from safest (index 0) to highest threat (last index).
    return toIdx < fromIdx ? 'up' : 'down';
  }

  if (entry.kind === 'economy') {
    if (params.type === 'manager_salary') {
      const amt =
        typeof params.amount === 'number' && Number.isFinite(params.amount)
          ? params.amount
          : undefined;
      return amt === 0 ? null : 'down';
    }
    if (typeof params.amount === 'number' && Number.isFinite(params.amount)) {
      return getLedgerAmountTrend(params.amount);
    }
    return null;
  }

  return null;
}

export function getNewsEntryStyle(
  entry: WorldNewsEntry,
  bands: readonly BaseLifeSecurityBand[] = DEFAULT_BASE_LIFE_CONFIG.security.bands
): NewsKindStyle {
  const base = NEWS_KIND_STYLES[entry.kind] ?? { icon: 'info', tone: 'info' };
  const params = entry.params ?? {};

  if (entry.kind === 'economy') {
    if (params.type === 'desertion') {
      return { icon: 'warning', tone: 'bad' };
    }
    if (params.type === 'manager_salary') {
      return { icon: base.icon, tone: 'bad' };
    }
    const trend = getNewsTrend(entry, bands);
    if (trend === 'up') return { icon: base.icon, tone: 'good' };
    if (trend === 'down') return { icon: base.icon, tone: 'bad' };
  }

  if (entry.kind === 'pop_milestone' || entry.kind === 'security_band') {
    const trend = getNewsTrend(entry, bands);
    if (trend === 'up') return { icon: base.icon, tone: 'good' };
    if (trend === 'down') return { icon: base.icon, tone: 'bad' };
  }

  if (entry.kind === 'raid') {
    if (params.outcome === 'auto_win') {
      return { icon: base.icon, tone: 'good' };
    }
    if (params.outcome === 'started') {
      return { icon: base.icon, tone: 'warn' };
    }
    return { icon: base.icon, tone: 'bad' };
  }

  if (entry.kind === 'skirmish') {
    if (params.winner === 'allied') {
      return { icon: base.icon, tone: 'good' };
    }
    return { icon: base.icon, tone: 'bad' };
  }

  if (entry.kind === 'nation_buff') {
    if (params.phase === 'off') {
      return { icon: base.icon, tone: 'warn' };
    }
    if (params.faction === 'allied') {
      return { icon: base.icon, tone: 'good' };
    }
    return { icon: base.icon, tone: 'politics' };
  }

  if (entry.kind === 'trade') {
    if (Number(params.credits ?? 0) <= 0 && Number(params.blocked ?? 0) > 0) {
      return { icon: base.icon, tone: 'warn' };
    }
    return base;
  }

  if (entry.kind === 'world_op') {
    const phase = String(params.phase ?? '');
    const faction = String(params.faction ?? 'hostile');
    if (phase === 'counter') {
      return {
        icon: base.icon,
        tone: faction === 'hostile' ? 'good' : 'warn',
      };
    }
    if (phase === 'end') {
      return { icon: base.icon, tone: 'info' };
    }
    if (faction === 'allied') {
      return { icon: base.icon, tone: 'good' };
    }
    return {
      icon: base.icon,
      tone: phase === 'activate' ? 'bad' : 'warn',
    };
  }

  return base;
}
