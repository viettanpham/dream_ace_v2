/**
 * TASK FX-CV-FREE-ALL PART C: Civil Force ("Lực lượng dân sự" / Freelancers)
 *
 * - C1: life.freelancers { idle, contracted, onMission }, lossless migration from support,
 *   monthly graduation from hoc_vien (fills regular gap first, excess -> idle) &
 *   truong_bay_dan_su (offset -5/-4/-3 by bậc, 10% promoted regular, rest -> idle),
 *   doanh_trai ("Trung tâm Freelancer") housing capacity.
 * - C2: Job board ("Trung tâm giới thiệu Freelancer"): openings, government auto-post,
 *   monthly scoring (wage/baseWage * securityFactor - hops * 0.05), travel, hire fee,
 *   monthly wage payment, unpaid 1 month = quit to idle.
 * - C3: Force commit civil row (own budget 300%, each cell 0-90), civilFirst on patrol/
 *   pirate/counter-sabotage, per-mission idle hire at missionFeePerGear, level offset -3.
 * - C4: moveCivilForce(from, to, count) with strict two-government consent + travel,
 *   nation bonus opening from nation fund, same rules for both factions.
 * - C5: Event effect key 'idleFreelancers' (phi_cong_tre) helper.
 */

import { getMapNodeById, getMapNodes } from '../data/maps';
import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  AdminConfig,
  BaseFreelancersState,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  CivilForceConfig,
  CivilHistoryCategory,
  CivilOpening,
  CivilSecurityFactors,
  CivilTransitLot,
  ForceCommitColumnId,
  ForceCommitRow,
  PilotAccount,
  PilotCivilForceState,
  WorldNewsEntry,
} from '../types/game';
import {
  getBaseGarrisonNeed,
  getEffectiveRecruitCost,
  getBaseSupportCap,
} from './baseEconomy';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { getMapHopDistance } from './baseReinforce';
import { getBaseLevel } from './baseTypes';
import { getSectorFaction } from './frontline';
import {
  DEFAULT_CIVIL_FORCE_COMMIT_ROW,
  getEffectiveCivilForceCommitRow,
} from './forceCommit';

export const DEFAULT_CIVIL_SECURITY_FACTORS: CivilSecurityFactors = {
  rat_an_toan: 1.2,
  an_toan: 1.1,
  trung_binh: 1.0,
  nguy_hiem: 0.75,
  nguy_hiem_cao: 0.5,
};

export const DEFAULT_CIVIL_FORCE_CONFIG: CivilForceConfig = {
  enabled: true,
  civilFirst: true,
  graduatesPerLevelMonth: 2,
  civilGraduatesPerLevelMonth: 1,
  civilPromoteChancePct: 10,
  civilTargetPct: 50,
  civilLevelOffset: -3,
  missionFeePerGear: DEFAULT_BASE_LIFE_CONFIG.garrison.supportUpkeepMonth,
  securityFactors: { ...DEFAULT_CIVIL_SECURITY_FACTORS },
  hopPenalty: 0.05,
  daysPerHop: 1,
  nationBonusPct: 25,
};

export function cloneCivilForceConfig(
  cfg: CivilForceConfig = DEFAULT_CIVIL_FORCE_CONFIG
): CivilForceConfig {
  return {
    ...cfg,
    securityFactors: { ...cfg.securityFactors },
  };
}

const civilForceConfigCache = new WeakMap<object, CivilForceConfig>();

export function sanitizeCivilForceConfig(
  raw?: Partial<CivilForceConfig> | null
): CivilForceConfig {
  const def = DEFAULT_CIVIL_FORCE_CONFIG;
  if (!raw || typeof raw !== 'object') return cloneCivilForceConfig(def);
  const cached = getCachedConfig(civilForceConfigCache, raw);
  if (cached) return cached;
  const num = (v: unknown, fb: number, min: number, max?: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fb;
    const lo = Math.max(min, n);
    return max !== undefined ? Math.min(max, lo) : lo;
  };
  const sfRaw = (raw.securityFactors ?? {}) as Partial<CivilSecurityFactors>;
  return setCachedConfig(civilForceConfigCache, raw, {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    civilFirst:
      typeof raw.civilFirst === 'boolean' ? raw.civilFirst : def.civilFirst,
    graduatesPerLevelMonth: num(
      raw.graduatesPerLevelMonth,
      def.graduatesPerLevelMonth,
      0
    ),
    civilGraduatesPerLevelMonth: num(
      raw.civilGraduatesPerLevelMonth,
      def.civilGraduatesPerLevelMonth,
      0
    ),
    civilPromoteChancePct: num(
      raw.civilPromoteChancePct,
      def.civilPromoteChancePct,
      0,
      100
    ),
    civilTargetPct: num(raw.civilTargetPct, def.civilTargetPct, 0, 100),
    civilLevelOffset: Math.round(
      num(raw.civilLevelOffset, def.civilLevelOffset, -50, 50)
    ),
    missionFeePerGear: Math.round(
      num(raw.missionFeePerGear, def.missionFeePerGear, 0)
    ),
    securityFactors: {
      rat_an_toan: num(
        sfRaw.rat_an_toan,
        def.securityFactors.rat_an_toan,
        0
      ),
      an_toan: num(sfRaw.an_toan, def.securityFactors.an_toan, 0),
      trung_binh: num(sfRaw.trung_binh, def.securityFactors.trung_binh, 0),
      nguy_hiem: num(sfRaw.nguy_hiem, def.securityFactors.nguy_hiem, 0),
      nguy_hiem_cao: num(
        sfRaw.nguy_hiem_cao,
        def.securityFactors.nguy_hiem_cao,
        0
      ),
    },
    hopPenalty: num(raw.hopPenalty, def.hopPenalty, 0),
    daysPerHop: Math.floor(num(raw.daysPerHop, def.daysPerHop, 1)),
    nationBonusPct: Math.round(
      num(raw.nationBonusPct, def.nationBonusPct, 0)
    ),
  });
}

export function sanitizeBaseFreelancersState(
  raw: unknown,
  legacySupportReady = 0
): BaseFreelancersState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      idle: 0,
      contracted: Math.max(0, Math.floor(legacySupportReady)),
      onMission: 0,
      wageMode: 'auto',
      autoRecruit: true,
      monthlyMissionHires: 0,
      unpaidMonths: 0,
      lastMonthAcademyGrad: 0,
      lastMonthCivilGrad: 0,
      migratedFromSupport: true,
    };
  }
  const obj = raw as Partial<BaseFreelancersState>;
  const int0 = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  return {
    idle: int0(obj.idle),
    contracted: int0(obj.contracted),
    onMission: int0(obj.onMission),
    wageMode: obj.wageMode === 'manual' ? 'manual' : 'auto',
    ...(typeof obj.manualWage === 'number' && Number.isFinite(obj.manualWage)
      ? { manualWage: Math.max(0, Math.round(obj.manualWage)) }
      : {}),
    autoRecruit: typeof obj.autoRecruit === 'boolean' ? obj.autoRecruit : true,
    monthlyMissionHires: int0(obj.monthlyMissionHires),
    unpaidMonths: int0(obj.unpaidMonths),
    lastMonthAcademyGrad: int0(obj.lastMonthAcademyGrad),
    lastMonthCivilGrad: int0(obj.lastMonthCivilGrad),
    migratedFromSupport: obj.migratedFromSupport !== false,
  };
}

export function sanitizePilotCivilForceState(
  raw: unknown
): PilotCivilForceState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<PilotCivilForceState>;
  const openings: CivilOpening[] = [];
  if (Array.isArray(obj.openings)) {
    for (const item of obj.openings) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const o = item as Partial<CivilOpening>;
      const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim() : '';
      const sectorId =
        typeof o.sectorId === 'string' && o.sectorId.trim()
          ? o.sectorId.trim()
          : '';
      const faction =
        o.faction === 'allied' || o.faction === 'hostile' ? o.faction : null;
      const needCount = Math.max(0, Math.floor(Number(o.needCount) || 0));
      if (!id || !sectorId || !faction || needCount <= 0) continue;
      openings.push({
        id,
        sectorId,
        faction,
        needCount,
        wageMonth: Math.max(0, Math.round(Number(o.wageMonth) || 0)),
        postedBy:
          o.postedBy === 'commander' || o.postedBy === 'nation'
            ? o.postedBy
            : 'government',
        ...(typeof o.nationBonusPerPilot === 'number' &&
        Number.isFinite(o.nationBonusPerPilot) &&
        o.nationBonusPerPilot > 0
          ? { nationBonusPerPilot: Math.round(o.nationBonusPerPilot) }
          : {}),
        createdDay: Math.max(0, Math.floor(Number(o.createdDay) || 0)),
      });
    }
  }
  const transit: CivilTransitLot[] = [];
  if (Array.isArray(obj.transit)) {
    for (const item of obj.transit) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const t = item as Partial<CivilTransitLot>;
      const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : '';
      const fromSectorId =
        typeof t.fromSectorId === 'string' && t.fromSectorId.trim()
          ? t.fromSectorId.trim()
          : '';
      const toSectorId =
        typeof t.toSectorId === 'string' && t.toSectorId.trim()
          ? t.toSectorId.trim()
          : '';
      const faction =
        t.faction === 'allied' || t.faction === 'hostile' ? t.faction : null;
      const count = Math.max(0, Math.floor(Number(t.count) || 0));
      if (!id || !fromSectorId || !toSectorId || !faction || count <= 0)
        continue;
      const sentDay = Math.max(0, Math.floor(Number(t.sentDay) || 0));
      const arriveDay = Math.max(
        sentDay,
        Math.floor(Number(t.arriveDay) || sentDay + 1)
      );
      transit.push({
        id,
        kind: t.kind === 'transfer' ? 'transfer' : 'hire',
        fromSectorId,
        toSectorId,
        faction,
        count,
        wageMonth: Math.max(0, Math.round(Number(t.wageMonth) || 0)),
        ...(typeof t.nationBonusPerPilot === 'number' &&
        Number.isFinite(t.nationBonusPerPilot) &&
        t.nationBonusPerPilot > 0
          ? { nationBonusPerPilot: Math.round(t.nationBonusPerPilot) }
          : {}),
        sentDay,
        arriveDay,
      });
    }
  }
  return { openings, transit };
}

/**
 * C1: Losslessly migrates legacy `life.support.ready` into `life.freelancers.contracted`.
 */
export function migrateSupportToFreelancers(life: BaseLifeState): BaseLifeState {
  if (life.freelancers?.migratedFromSupport) {
    return life;
  }
  const legacyReady = Math.max(0, Math.floor(life.support?.ready ?? 0));
  const baseF = sanitizeBaseFreelancersState(life.freelancers, 0);
  const nextFreelancers: BaseFreelancersState = {
    ...baseF,
    contracted: baseF.contracted + legacyReady,
    migratedFromSupport: true,
  };
  return {
    ...life,
    freelancers: nextFreelancers,
    support: {
      ...life.support,
      ready: 0,
    },
  };
}

export function getBaseFreelancers(life?: BaseLifeState | null): BaseFreelancersState {
  if (!life) {
    return sanitizeBaseFreelancersState(undefined, 0);
  }
  if (life.freelancers?.migratedFromSupport) {
    return sanitizeBaseFreelancersState(life.freelancers, 0);
  }
  const legacyReady = Math.max(0, Math.floor(life.support?.ready ?? 0));
  const cur = sanitizeBaseFreelancersState(life.freelancers, 0);
  return {
    ...cur,
    contracted: cur.contracted + legacyReady,
  };
}

export function getCivilHousingCap(
  life: BaseLifeState,
  baseType: BaseType,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  return Math.max(0, getBaseSupportCap(life, baseType, lifeCfg));
}

export function getStandardCivilWage(
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  return Math.max(1, Math.round(lifeCfg.garrison.supportUpkeepMonth));
}

export function getBaseCivilWage(
  life: BaseLifeState | undefined | null,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const std = getStandardCivilWage(lifeCfg);
  const fl = life?.freelancers;
  if (
    fl?.wageMode === 'manual' &&
    typeof fl.manualWage === 'number' &&
    Number.isFinite(fl.manualWage) &&
    fl.manualWage >= 0
  ) {
    return Math.round(fl.manualWage);
  }
  return std;
}

export function getBuildingLevelInLife(
  life: BaseLifeState | undefined | null,
  buildingId: string
): number {
  if (!life?.buildings) return 0;
  const b = life.buildings.find((x) => x.id === buildingId);
  return b && Number.isFinite(b.level) ? Math.max(0, Math.floor(b.level)) : 0;
}

/**
 * C1: truong_bay_dan_su level offset: -5 at bậc I (Lv 1-5), -4 at bậc II (Lv 6-10), -3 from bậc III (Lv 11+).
 */
export function getCivilSchoolLevelOffset(schoolLevel: number): number {
  if (schoolLevel <= 0) return -5;
  const bac = Math.ceil(schoolLevel / 5);
  return Math.min(-3, -5 + (bac - 1));
}

/**
 * C3: Civil GEAR level = local regular level + civilLevelOffset (default -3), min 1.
 */
export function getCivilGearLevelAtBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): { regularLevel: number; civilLevel: number; schoolOffset: number } {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const node = getMapNodeById(sectorId);
  const life = pilot.baseStates?.[sectorId]?.life;
  const regularLevel = Math.max(
    1,
    life ? getBaseLevel(life) : Math.max(1, node?.baseLevel ?? 1)
  );
  const schoolLv = getBuildingLevelInLife(life, 'truong_bay_dan_su');
  const schoolOffset = getCivilSchoolLevelOffset(schoolLv);
  const civilLevel = Math.max(1, regularLevel + cfg.civilLevelOffset);
  return { regularLevel, civilLevel, schoolOffset };
}

export function getCivilSecurityBandInfo(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  cfg: CivilForceConfig = DEFAULT_CIVIL_FORCE_CONFIG,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): {
  key: keyof CivilSecurityFactors;
  labelVi: string;
  labelEn: string;
  factor: number;
} {
  const secVal = pilot.baseStates?.[sectorId]?.life?.security ?? 40;
  const bands =
    lifeCfg.security.bands.length > 0
      ? lifeCfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  let picked = bands[0];
  for (const b of bands) {
    if (secVal >= b.min) picked = b;
  }
  const key = (
    picked.key in cfg.securityFactors ? picked.key : 'trung_binh'
  ) as keyof CivilSecurityFactors;
  return {
    key,
    labelVi: picked.labelVi,
    labelEn: picked.labelEn,
    factor: cfg.securityFactors[key] ?? 1.0,
  };
}

export function scoreCivilOpeningApplication(
  opening: Pick<CivilOpening, 'sectorId' | 'wageMonth' | 'nationBonusPerPilot'>,
  fromSectorId: string,
  pilot: Pick<PilotAccount, 'baseStates'>,
  cfg: CivilForceConfig = DEFAULT_CIVIL_FORCE_CONFIG,
  lifeCfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const hops = getMapHopDistance(fromSectorId, opening.sectorId);
  if (!Number.isFinite(hops)) return -Infinity;
  const baseWage = getStandardCivilWage(lifeCfg);
  const effectiveWage =
    Math.max(0, opening.wageMonth) + Math.max(0, opening.nationBonusPerPilot ?? 0);
  const sec = getCivilSecurityBandInfo(pilot, opening.sectorId, cfg, lifeCfg);
  return (effectiveWage / baseWage) * sec.factor - hops * cfg.hopPenalty;
}

function makeFreelancerNews(
  day: number,
  sectorId: string,
  category: CivilHistoryCategory,
  faction: 'allied' | 'hostile',
  params: Record<string, string | number | boolean>
): WorldNewsEntry {
  return {
    day,
    kind: 'freelancer',
    sectorId,
    params: {
      category,
      faction,
      ...params,
    },
  };
}

function appendNews(
  pilot: PilotAccount,
  entries: WorldNewsEntry[]
): PilotAccount {
  if (entries.length === 0) return pilot;
  return {
    ...pilot,
    worldNews: [...(pilot.worldNews ?? []), ...entries].slice(-250),
  };
}

function getIncomingCivilCountToBase(
  pilot: Pick<PilotAccount, 'civilForce'>,
  sectorId: string,
  faction?: 'allied' | 'hostile'
): number {
  const transit = pilot.civilForce?.transit ?? [];
  let sum = 0;
  for (const lot of transit) {
    if (lot.toSectorId !== sectorId || lot.count <= 0) continue;
    if (faction && lot.faction !== faction) continue;
    sum += lot.count;
  }
  return sum;
}

/**
 * C2: Post a civil job opening on "Trung tâm giới thiệu Freelancer".
 */
export function postCivilOpening(
  pilot: PilotAccount,
  sectorId: string,
  needCount: number,
  wageMonth: number,
  day: number,
  opts?: {
    postedBy?: 'government' | 'commander' | 'nation';
    nationBonusPerPilot?: number;
  },
  adminConfig?: Partial<AdminConfig> | null
): { ok: boolean; opening?: CivilOpening; pilot: PilotAccount; reason?: string } {
  const bs = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  const faction = getSectorFaction(pilot, sectorId);
  if (!bs?.life || !node || (faction !== 'allied' && faction !== 'hostile')) {
    return { ok: false, pilot, reason: 'invalid_base' };
  }
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const count = Math.max(0, Math.floor(needCount));
  if (count <= 0) {
    return { ok: false, pilot, reason: 'invalid_count' };
  }
  const wage = Math.max(0, Math.round(wageMonth));
  const safeDay = Math.max(0, Math.floor(day));
  const prevState: PilotCivilForceState = pilot.civilForce ?? {
    openings: [],
    transit: [],
  };
  const postedBy = opts?.postedBy ?? 'commander';
  const bonus = Math.max(0, Math.round(opts?.nationBonusPerPilot ?? 0));
  const seq = prevState.openings.length + 1;
  const opening: CivilOpening = {
    id: `cvo_${safeDay}_${seq}_${sectorId}`,
    sectorId,
    faction,
    needCount: count,
    wageMonth: wage > 0 ? wage : getStandardCivilWage(lifeCfg),
    postedBy,
    ...(bonus > 0 ? { nationBonusPerPilot: bonus } : {}),
    createdDay: safeDay,
  };
  return {
    ok: true,
    opening,
    pilot: {
      ...pilot,
      civilForce: {
        ...prevState,
        openings: [...prevState.openings, opening],
      },
    },
  };
}

export function raiseCivilOpeningWage(
  pilot: PilotAccount,
  openingId: string,
  newWageMonth: number
): { ok: boolean; pilot: PilotAccount } {
  const state = pilot.civilForce;
  if (!state) return { ok: false, pilot };
  const idx = state.openings.findIndex((o) => o.id === openingId);
  if (idx < 0) return { ok: false, pilot };
  const wage = Math.max(0, Math.round(newWageMonth));
  const nextOpenings = state.openings.map((o, i) =>
    i === idx ? { ...o, wageMonth: wage } : o
  );
  return {
    ok: true,
    pilot: {
      ...pilot,
      civilForce: {
        ...state,
        openings: nextOpenings,
      },
    },
  };
}

export function cancelCivilOpening(
  pilot: PilotAccount,
  openingId: string
): { ok: boolean; pilot: PilotAccount } {
  const state = pilot.civilForce;
  if (!state) return { ok: false, pilot };
  const nextOpenings = state.openings.filter((o) => o.id !== openingId);
  if (nextOpenings.length === state.openings.length) {
    return { ok: false, pilot };
  }
  return {
    ok: true,
    pilot: {
      ...pilot,
      civilForce: {
        ...state,
        openings: nextOpenings,
      },
    },
  };
}

/**
 * C4: Nation posts a civil opening with a per-pilot hiring bonus funded from nation fund.
 */
export function postNationBonusCivilOpening(
  pilot: PilotAccount,
  sectorId: string,
  needCount: number,
  bonusPerPilot: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  opening?: CivilOpening;
  pilot: PilotAccount;
  paidBonusTotal: number;
  reason?: string;
} {
  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied' && faction !== 'hostile') {
    return { ok: false, pilot, paidBonusTotal: 0, reason: 'invalid_faction' };
  }
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const count = Math.max(0, Math.floor(needCount));
  const bonus = Math.max(0, Math.round(bonusPerPilot));
  if (count <= 0) {
    return { ok: false, pilot, paidBonusTotal: 0, reason: 'invalid_count' };
  }
  const totalBonus = count * bonus;
  let cur = pilot;
  if (totalBonus > 0) {
    if (faction === 'allied') {
      const fund = Math.max(0, Math.floor(cur.nationFund ?? 0));
      if (fund < totalBonus) {
        return {
          ok: false,
          pilot,
          paidBonusTotal: 0,
          reason: 'insufficient_nation_fund',
        };
      }
      cur = { ...cur, nationFund: fund - totalBonus };
    } else {
      const enemyFund = Math.max(0, Math.floor(cur.enemyFaction?.fund ?? 0));
      if (enemyFund < totalBonus) {
        return {
          ok: false,
          pilot,
          paidBonusTotal: 0,
          reason: 'insufficient_enemy_fund',
        };
      }
      cur = {
        ...cur,
        enemyFaction: {
          ...cur.enemyFaction!,
          fund: enemyFund - totalBonus,
        },
      };
    }
  }
  const wage = getBaseCivilWage(cur.baseStates?.[sectorId]?.life, lifeCfg);
  const res = postCivilOpening(
    cur,
    sectorId,
    count,
    wage,
    day,
    { postedBy: 'nation', nationBonusPerPilot: bonus },
    adminConfig
  );
  return {
    ok: res.ok,
    opening: res.opening,
    pilot: res.pilot,
    paidBonusTotal: res.ok ? totalBonus : 0,
    reason: res.reason,
  };
}

/**
 * D1 helper: Estimates applicants per month for a prospective opening at `sectorId` and `wageMonth`.
 */
export function estimateOpeningApplicantsPerMonth(
  pilot: Pick<PilotAccount, 'baseStates' | 'civilForce'>,
  sectorId: string,
  wageMonth: number,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied' && faction !== 'hostile') return 0;
  const candidate: Pick<
    CivilOpening,
    'sectorId' | 'wageMonth' | 'nationBonusPerPilot'
  > = {
    sectorId,
    wageMonth: Math.max(0, Math.round(wageMonth)),
  };
  const existingOpenings = (pilot.civilForce?.openings ?? []).filter(
    (o) => o.faction === faction && o.needCount > 0
  );
  let estimated = 0;
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== faction) continue;
    const fl = getBaseFreelancers(pilot.baseStates?.[node.id]?.life);
    if (fl.idle <= 0) continue;
    const myScore = scoreCivilOpeningApplication(
      candidate,
      node.id,
      pilot,
      cfg,
      lifeCfg
    );
    if (!Number.isFinite(myScore) || myScore <= 0) continue;
    let bestOther = 0;
    for (const o of existingOpenings) {
      const s = scoreCivilOpeningApplication(o, node.id, pilot, cfg, lifeCfg);
      if (s > bestOther) bestOther = s;
    }
    if (myScore >= bestOther) {
      estimated += fl.idle;
    } else if (myScore >= bestOther * 0.75) {
      estimated += Math.floor(fl.idle * 0.4);
    }
  }
  return estimated;
}

/**
 * C4: Evaluates whether BOTH base governments agree to transfer `count` contracted freelancers.
 * - Giver agrees iff remaining contracted >= ceil(giverGarrisonCap * civilTargetPct / 100).
 * - Receiver agrees iff receiver contracted + incoming + count <= receiverHousingCap
 *   AND receiver fund >= count * receiverWage.
 */
export interface CivilTransferConsent {
  ok: boolean;
  fromAgreed: boolean;
  fromReasonVi: string;
  fromReasonEn: string;
  toAgreed: boolean;
  toReasonVi: string;
  toReasonEn: string;
  hops: number;
  travelDays: number;
}

export function evaluateCivilTransferConsent(
  pilot: Pick<PilotAccount, 'baseStates' | 'civilForce'>,
  fromSectorId: string,
  toSectorId: string,
  count: number,
  adminConfig?: Partial<AdminConfig> | null
): CivilTransferConsent {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const qty = Math.max(0, Math.floor(count));
  const fromNode = getMapNodeById(fromSectorId);
  const toNode = getMapNodeById(toSectorId);
  const fromBs = pilot.baseStates?.[fromSectorId];
  const toBs = pilot.baseStates?.[toSectorId];
  const fromFaction = getSectorFaction(pilot, fromSectorId);
  const toFaction = getSectorFaction(pilot, toSectorId);

  if (
    !fromNode ||
    !toNode ||
    !fromBs?.life ||
    !toBs?.life ||
    fromSectorId === toSectorId ||
    fromFaction !== toFaction ||
    (fromFaction !== 'allied' && fromFaction !== 'hostile') ||
    qty <= 0
  ) {
    return {
      ok: false,
      fromAgreed: false,
      fromReasonVi: 'Căn cứ nguồn hoặc số lượng không hợp lệ.',
      fromReasonEn: 'Invalid source base or count.',
      toAgreed: false,
      toReasonVi: 'Căn cứ đích không hợp lệ hoặc khác phe.',
      toReasonEn: 'Invalid destination base or different faction.',
      hops: Infinity,
      travelDays: 0,
    };
  }

  const hops = getMapHopDistance(fromSectorId, toSectorId);
  const travelDays = Number.isFinite(hops)
    ? Math.max(1, hops * cfg.daysPerHop)
    : 0;
  if (!Number.isFinite(hops)) {
    return {
      ok: false,
      fromAgreed: false,
      fromReasonVi: 'Không có tuyến đường kết nối tới căn cứ đích.',
      fromReasonEn: 'No lane route to destination.',
      toAgreed: false,
      toReasonVi: 'Không có tuyến đường kết nối từ căn cứ nguồn.',
      toReasonEn: 'No lane route from source.',
      hops,
      travelDays: 0,
    };
  }

  const fromFl = getBaseFreelancers(fromBs.life);
  const fromGarrisonCap = Math.max(
    1,
    getBaseGarrisonNeed(fromBs.life, fromNode.baseType, lifeCfg)
  );
  const fromTarget = Math.ceil((fromGarrisonCap * cfg.civilTargetPct) / 100);
  const afterTransfer = fromFl.contracted - qty;
  let fromAgreed = true;
  let fromReasonVi = `Đồng ý (còn ${afterTransfer} >= mục tiêu ${fromTarget}).`;
  let fromReasonEn = `Agreed (${afterTransfer} left >= target ${fromTarget}).`;
  if (fromFl.contracted < qty) {
    fromAgreed = false;
    fromReasonVi = `Từ chối: chỉ có ${fromFl.contracted} phi công hợp đồng (cần ${qty}).`;
    fromReasonEn = `Refused: only ${fromFl.contracted} contracted (need ${qty}).`;
  } else if (afterTransfer < fromTarget) {
    fromAgreed = false;
    fromReasonVi = `Từ chối: sau điều chuyển còn ${afterTransfer}, thấp hơn mục tiêu dân sự ${fromTarget}.`;
    fromReasonEn = `Refused: ${afterTransfer} left is below civil target ${fromTarget}.`;
  }

  const toFl = getBaseFreelancers(toBs.life);
  const toHousing = getCivilHousingCap(toBs.life, toNode.baseType, lifeCfg);
  const toIncoming = getIncomingCivilCountToBase(
    pilot,
    toSectorId,
    toFaction as 'allied' | 'hostile'
  );
  const toWage = getBaseCivilWage(toBs.life, lifeCfg);
  const wageNeed = qty * toWage;
  const toFund = Math.max(0, Math.floor(toBs.life.fund ?? 0));
  const freeHousing = Math.max(0, toHousing - toFl.contracted - toIncoming);

  let toAgreed = true;
  let toReasonVi = `Đồng ý (chỗ ở trống ${freeHousing}, đủ quỹ lương ${wageNeed} Cr).`;
  let toReasonEn = `Agreed (${freeHousing} housing free, fund covers ${wageNeed} Cr wage).`;
  if (freeHousing < qty) {
    toAgreed = false;
    toReasonVi = `Từ chối: thiếu chỗ ở Trung tâm Freelancer (trống ${freeHousing}/${qty}).`;
    toReasonEn = `Refused: insufficient Freelancer Center housing (${freeHousing}/${qty} free).`;
  } else if (toFund < wageNeed) {
    toAgreed = false;
    toReasonVi = `Từ chối: quỹ căn cứ ${toFund} Cr không đủ trả lương tháng ${wageNeed} Cr.`;
    toReasonEn = `Refused: base fund ${toFund} Cr below monthly wage ${wageNeed} Cr.`;
  }

  return {
    ok: fromAgreed && toAgreed,
    fromAgreed,
    fromReasonVi,
    fromReasonEn,
    toAgreed,
    toReasonVi,
    toReasonEn,
    hops,
    travelDays,
  };
}

/**
 * C4: Moves `count` contracted freelancers from `fromSectorId` to `toSectorId`.
 * Requires BOTH base governments to agree.
 */
export function moveCivilForce(
  pilot: PilotAccount,
  fromSectorId: string,
  toSectorId: string,
  count: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  consent: CivilTransferConsent;
  lot?: CivilTransitLot;
  pilot: PilotAccount;
} {
  const consent = evaluateCivilTransferConsent(
    pilot,
    fromSectorId,
    toSectorId,
    count,
    adminConfig
  );
  if (!consent.ok) {
    return { ok: false, consent, pilot };
  }
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const qty = Math.floor(count);
  const safeDay = Math.max(0, Math.floor(day));
  const faction = getSectorFaction(pilot, fromSectorId) as 'allied' | 'hostile';
  const fromBs = pilot.baseStates[fromSectorId];
  const fromLife = migrateSupportToFreelancers(fromBs.life!);
  const fromFl = getBaseFreelancers(fromLife);
  const toWage = getBaseCivilWage(pilot.baseStates[toSectorId]?.life, lifeCfg);

  const prevState: PilotCivilForceState = pilot.civilForce ?? {
    openings: [],
    transit: [],
  };
  const seq = prevState.transit.length + 1;
  const lot: CivilTransitLot = {
    id: `cvt_${safeDay}_${seq}_${fromSectorId}_${toSectorId}`,
    kind: 'transfer',
    fromSectorId,
    toSectorId,
    faction,
    count: qty,
    wageMonth: toWage,
    sentDay: safeDay,
    arriveDay: safeDay + consent.travelDays,
  };

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [fromSectorId]: {
        ...fromBs,
        life: {
          ...fromLife,
          freelancers: {
            ...fromFl,
            contracted: Math.max(0, fromFl.contracted - qty),
          },
        },
      },
    },
    civilForce: {
      ...prevState,
      transit: [...prevState.transit, lot],
    },
  };

  nextPilot = appendNews(nextPilot, [
    makeFreelancerNews(safeDay, toSectorId, 'dieu_chuyen', faction, {
      fromSectorId,
      toSectorId,
      count: qty,
      days: consent.travelDays,
      phase: 'sent',
    }),
  ]);

  return { ok: true, consent, lot, pilot: nextPilot };
}

/**
 * D3: Update base civil wage mode/amount or auto-recruit switch.
 */
export function setBaseCivilWage(
  pilot: PilotAccount,
  sectorId: string,
  wageMode: 'auto' | 'manual',
  manualWage?: number
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  const life = migrateSupportToFreelancers(bs.life);
  const fl = getBaseFreelancers(life);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...life,
          freelancers: {
            ...fl,
            wageMode,
            ...(wageMode === 'manual' &&
            typeof manualWage === 'number' &&
            Number.isFinite(manualWage)
              ? { manualWage: Math.max(0, Math.round(manualWage)) }
              : {}),
          },
        },
      },
    },
  };
}

export function setBaseCivilAutoRecruit(
  pilot: PilotAccount,
  sectorId: string,
  autoRecruit: boolean
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  const life = migrateSupportToFreelancers(bs.life);
  const fl = getBaseFreelancers(life);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...life,
          freelancers: {
            ...fl,
            autoRecruit,
          },
        },
      },
    },
  };
}

/**
 * C5: Adds `count` idle freelancers once to a base (used by event `phi_cong_tre` / key `'idleFreelancers'`).
 */
export function addIdleFreelancersToBase(
  pilot: PilotAccount,
  sectorId: string,
  count: number
): PilotAccount {
  const add = Math.max(0, Math.floor(count));
  if (add <= 0) return pilot;
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  const life = migrateSupportToFreelancers(bs.life);
  const fl = getBaseFreelancers(life);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...life,
          freelancers: {
            ...fl,
            idle: fl.idle + add,
          },
        },
      },
    },
  };
}

/**
 * C3: Allocates mission force with civil-first priority for patrol / pirate / counter-sabotage,
 * plus per-mission hiring of local idle freelancers when still short.
 */
export type CivilMissionKind =
  | 'patrol'
  | 'pirate'
  | 'counter_sabotage'
  | 'defend'
  | 'assault';

export interface CivilMissionAllocationResult {
  pilot: PilotAccount;
  civilContractedUsed: number;
  regularUsed: number;
  idleHiredUsed: number;
  feePaid: number;
  totalAllocated: number;
  civilGearLevel: number;
}

export function allocateMissionForceWithCivil(
  pilot: PilotAccount,
  sectorId: string,
  missionKind: CivilMissionKind,
  neededCount: number,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): CivilMissionAllocationResult {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const need = Math.max(0, Math.floor(neededCount));
  const { civilLevel } = getCivilGearLevelAtBase(pilot, sectorId, adminConfig);
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life || need <= 0) {
    return {
      pilot,
      civilContractedUsed: 0,
      regularUsed: 0,
      idleHiredUsed: 0,
      feePaid: 0,
      totalAllocated: 0,
      civilGearLevel: civilLevel,
    };
  }

  const faction =
    getSectorFaction(pilot, sectorId) === 'hostile' ? 'hostile' : 'allied';
  const life = migrateSupportToFreelancers(bs.life);
  const fl = getBaseFreelancers(life);
  const regularAvail = Math.max(0, Math.floor(life.garrison.ready));

  const col: ForceCommitColumnId =
    missionKind === 'pirate'
      ? 'pirate'
      : missionKind === 'defend'
        ? 'defend'
        : missionKind === 'assault'
          ? 'assault'
          : 'patrol';
  const { row: civilRow } = getEffectiveCivilForceCommitRow(
    pilot,
    sectorId,
    adminConfig?.forceCommit
  );
  const civilPct = Math.max(
    0,
    Math.min(90, civilRow[col] ?? DEFAULT_CIVIL_FORCE_COMMIT_ROW[col])
  );
  const maxCivilByRow =
    fl.contracted > 0 && civilPct > 0
      ? Math.max(1, Math.floor((fl.contracted * civilPct) / 100))
      : 0;

  const isCivilFirstKind =
    missionKind === 'patrol' ||
    missionKind === 'pirate' ||
    missionKind === 'counter_sabotage';

  let civilContractedUsed = 0;
  let regularUsed = 0;
  let idleHiredUsed = 0;
  let feePaid = 0;

  if (cfg.enabled && cfg.civilFirst && isCivilFirstKind) {
    civilContractedUsed = Math.min(need, fl.contracted, maxCivilByRow);
    const gapAfterCivil = Math.max(0, need - civilContractedUsed);
    regularUsed = Math.min(gapAfterCivil, regularAvail);
  } else {
    regularUsed = Math.min(need, regularAvail);
    if (cfg.enabled) {
      const gapAfterRegular = Math.max(0, need - regularUsed);
      civilContractedUsed = Math.min(
        gapAfterRegular,
        fl.contracted,
        maxCivilByRow
      );
    }
  }

  // Still short -> hire local idle freelancers for this mission
  let nextFund = Math.max(0, Math.floor(life.fund ?? 0));
  let nextMonthlyMissionHires = fl.monthlyMissionHires ?? 0;
  const stillShort = Math.max(0, need - civilContractedUsed - regularUsed);
  const news: WorldNewsEntry[] = [];

  if (cfg.enabled && stillShort > 0 && fl.idle > 0) {
    const feePerGear =
      cfg.missionFeePerGear >= 0
        ? cfg.missionFeePerGear
        : getStandardCivilWage(lifeCfg);
    const affordable =
      feePerGear > 0 ? Math.floor(nextFund / feePerGear) : stillShort;
    idleHiredUsed = Math.min(stillShort, fl.idle, affordable);
    if (idleHiredUsed > 0) {
      feePaid = idleHiredUsed * feePerGear;
      nextFund = Math.max(0, nextFund - feePaid);
      nextMonthlyMissionHires += idleHiredUsed;
      news.push(
        makeFreelancerNews(
          Math.max(0, Math.floor(day)),
          sectorId,
          'thue_nhiem_vu',
          faction,
          {
            count: idleHiredUsed,
            fee: feePaid,
            missionKind,
          }
        )
      );
    }
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...life,
          fund: nextFund,
          freelancers: {
            ...fl,
            monthlyMissionHires: nextMonthlyMissionHires,
          },
        },
      },
    },
  };
  nextPilot = appendNews(nextPilot, news);

  return {
    pilot: nextPilot,
    civilContractedUsed,
    regularUsed,
    idleHiredUsed,
    feePaid,
    totalAllocated: civilContractedUsed + regularUsed + idleHiredUsed,
    civilGearLevel: civilLevel,
  };
}

/**
 * C3: Applies losses to contracted/idle freelancers (same loss discipline as garrison).
 */
export function applyCivilMissionLosses(
  pilot: PilotAccount,
  sectorId: string,
  civilContractedLost: number,
  idleHiredLost = 0
): PilotAccount {
  const cLost = Math.max(0, Math.floor(civilContractedLost));
  const iLost = Math.max(0, Math.floor(idleHiredLost));
  if (cLost <= 0 && iLost <= 0) return pilot;
  const bs = pilot.baseStates?.[sectorId];
  if (!bs?.life) return pilot;
  const life = migrateSupportToFreelancers(bs.life);
  const fl = getBaseFreelancers(life);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: {
          ...life,
          freelancers: {
            ...fl,
            contracted: Math.max(0, fl.contracted - cLost),
            idle: Math.max(0, fl.idle - iLost),
          },
        },
      },
    },
  };
}

/**
 * Daily tick: arrives any civil transit lots (hire & transfer).
 */
export function tickCivilForceForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; arrived: CivilTransitLot[]; news: WorldNewsEntry[] } {
  const state = pilot.civilForce;
  if (!state || state.transit.length === 0) {
    return { pilot, arrived: [], news: [] };
  }
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const hireFeePerPilot = Math.max(0, Math.round(lifeCfg.garrison.supportHireCost));

  const keptTransit: CivilTransitLot[] = [];
  const arrived: CivilTransitLot[] = [];
  const news: WorldNewsEntry[] = [];
  let nextBaseStates: Record<string, BaseRuntimeState> | null = null;

  for (const lot of state.transit) {
    if (lot.count <= 0) continue;
    if (safeDay < lot.arriveDay) {
      keptTransit.push(lot);
      continue;
    }
    arrived.push(lot);
    const statesMap = nextBaseStates ?? pilot.baseStates;
    const toBs = statesMap[lot.toSectorId];
    if (!toBs?.life) continue;
    const toLife = migrateSupportToFreelancers(toBs.life);
    const toFl = getBaseFreelancers(toLife);
    let toFund = Math.max(0, Math.floor(toLife.fund ?? 0));
    let hired = lot.count;
    let toIdleOverflow = 0;

    if (lot.kind === 'hire') {
      const affordable =
        hireFeePerPilot > 0 ? Math.floor(toFund / hireFeePerPilot) : lot.count;
      hired = Math.min(lot.count, affordable);
      toIdleOverflow = Math.max(0, lot.count - hired);
      toFund = Math.max(0, toFund - hired * hireFeePerPilot);
      if (hired > 0) {
        news.push(
          makeFreelancerNews(safeDay, lot.toSectorId, 'tuyen', lot.faction, {
            fromSectorId: lot.fromSectorId,
            count: hired,
            wage: lot.wageMonth,
            fee: hired * hireFeePerPilot,
          })
        );
      }
    } else {
      news.push(
        makeFreelancerNews(safeDay, lot.toSectorId, 'dieu_chuyen', lot.faction, {
          fromSectorId: lot.fromSectorId,
          toSectorId: lot.toSectorId,
          count: lot.count,
          phase: 'arrived',
        })
      );
    }

    if (!nextBaseStates) nextBaseStates = { ...pilot.baseStates };
    nextBaseStates[lot.toSectorId] = {
      ...toBs,
      life: {
        ...toLife,
        fund: toFund,
        freelancers: {
          ...toFl,
          contracted: toFl.contracted + hired,
          idle: toFl.idle + toIdleOverflow,
        },
      },
    };
  }

  if (arrived.length === 0) {
    return { pilot, arrived: [], news: [] };
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    ...(nextBaseStates ? { baseStates: nextBaseStates } : {}),
    civilForce: {
      ...state,
      transit: keptTransit,
    },
  };
  nextPilot = appendNews(nextPilot, news);
  return { pilot: nextPilot, arrived, news };
}

export interface MonthlyCivilForceTickResult {
  pilot: PilotAccount;
  graduatedRegular: number;
  graduatedIdle: number;
  matchedCount: number;
  quitCount: number;
  news: WorldNewsEntry[];
}

/**
 * C1 + C2 + C4 Monthly tick for civil force (both factions, identical rules).
 */
export function tickCivilForceForMonth(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): MonthlyCivilForceTickResult {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  if (!cfg.enabled) {
    return {
      pilot,
      graduatedRegular: 0,
      graduatedIdle: 0,
      matchedCount: 0,
      quitCount: 0,
      news: [],
    };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const nodes = getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  const news: WorldNewsEntry[] = [];
  let graduatedRegular = 0;
  let graduatedIdle = 0;
  let matchedCount = 0;
  let quitCount = 0;

  // Step 0 + 1 + 2: Migrate legacy support, pay monthly wages (or quit), run graduation
  for (const node of nodes) {
    const bs = nextBaseStates[node.id];
    if (!bs?.life) continue;
    const faction = getSectorFaction(pilot, node.id);
    if (faction !== 'allied' && faction !== 'hostile') continue;

    let life = migrateSupportToFreelancers(bs.life);
    let fl = getBaseFreelancers(life);
    let fund = Math.max(0, Math.floor(life.fund ?? 0));
    let garrisonReady = Math.max(0, Math.floor(life.garrison.ready));

    // 1) Monthly wage payment; unpaid 1 month -> quit to idle
    if (fl.contracted > 0) {
      const wageEach = getBaseCivilWage(life, lifeCfg);
      const totalWage = fl.contracted * wageEach;
      if (fund >= totalWage) {
        fund -= totalWage;
        fl = { ...fl, unpaidMonths: 0, monthlyMissionHires: 0 };
      } else {
        const quit = fl.contracted;
        quitCount += quit;
        fl = {
          ...fl,
          contracted: 0,
          idle: fl.idle + quit,
          unpaidMonths: (fl.unpaidMonths ?? 0) + 1,
          monthlyMissionHires: 0,
        };
        news.push(
          makeFreelancerNews(safeDay, node.id, 'nghi_viec', faction, {
            count: quit,
            reason: 'unpaid',
          })
        );
      }
    } else {
      fl = { ...fl, monthlyMissionHires: 0 };
    }

    // 2) Monthly graduation: hoc_vien + truong_bay_dan_su
    const academyLv = getBuildingLevelInLife(life, 'hoc_vien');
    const civilSchoolLv = getBuildingLevelInLife(life, 'truong_bay_dan_su');
    const garrisonCap = Math.max(
      0,
      getBaseGarrisonNeed(life, node.baseType, lifeCfg)
    );
    const recruitCost = Math.max(
      0,
      getEffectiveRecruitCost(life, node.baseType, lifeCfg)
    );

    let academyGrads = Math.floor(cfg.graduatesPerLevelMonth * academyLv);
    let civilSchoolGrads = Math.floor(
      cfg.civilGraduatesPerLevelMonth * civilSchoolLv
    );
    let filledReg = 0;
    let toIdle = 0;

    // hoc_vien fills regular garrison gap FIRST at normal recruit cost; rest -> idle freelancers
    if (academyGrads > 0) {
      const gap = Math.max(0, garrisonCap - garrisonReady);
      const affordable =
        recruitCost > 0 ? Math.floor(fund / recruitCost) : gap;
      const fill = Math.min(academyGrads, gap, affordable);
      if (fill > 0) {
        garrisonReady += fill;
        fund -= fill * recruitCost;
        filledReg += fill;
      }
      const excess = Math.max(0, academyGrads - fill);
      if (excess > 0) {
        toIdle += excess;
      }
    }

    // truong_bay_dan_su: each graduate has civilPromoteChancePct% chance to be recruited as regular
    if (civilSchoolGrads > 0) {
      for (let i = 0; i < civilSchoolGrads; i++) {
        const promoted = rng() * 100 < cfg.civilPromoteChancePct;
        const gap = Math.max(0, garrisonCap - garrisonReady);
        if (promoted && gap > 0 && fund >= recruitCost) {
          garrisonReady += 1;
          fund -= recruitCost;
          filledReg += 1;
        } else {
          toIdle += 1;
        }
      }
    }

    graduatedRegular += filledReg;
    graduatedIdle += toIdle;
    fl = {
      ...fl,
      idle: fl.idle + toIdle,
      lastMonthAcademyGrad: academyGrads,
      lastMonthCivilGrad: civilSchoolGrads,
    };

    if (academyGrads > 0 || civilSchoolGrads > 0) {
      news.push(
        makeFreelancerNews(safeDay, node.id, 'tot_nghiep', faction, {
          academyGrad: academyGrads,
          civilGrad: civilSchoolGrads,
          regularFilled: filledReg,
          toIdle,
        })
      );
    }

    life = {
      ...life,
      fund,
      garrison: {
        ...life.garrison,
        ready: garrisonReady,
      },
      freelancers: fl,
    };
    nextBaseStates[node.id] = { ...bs, life };
  }

  let curPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    civilForce: pilot.civilForce ?? { openings: [], transit: [] },
  };

  // Step 3: Government auto-posts openings when contracted < garrisonCap * civilTargetPct / 100
  for (const node of nodes) {
    const bs = curPilot.baseStates[node.id];
    if (!bs?.life) continue;
    const faction = getSectorFaction(curPilot, node.id);
    if (faction !== 'allied' && faction !== 'hostile') continue;
    const fl = getBaseFreelancers(bs.life);
    if (fl.autoRecruit === false) continue;

    const garrisonCap = Math.max(
      1,
      getBaseGarrisonNeed(bs.life, node.baseType, lifeCfg)
    );
    const target = Math.ceil((garrisonCap * cfg.civilTargetPct) / 100);
    const housing = getCivilHousingCap(bs.life, node.baseType, lifeCfg);
    const incoming = getIncomingCivilCountToBase(curPilot, node.id, faction);
    const existingNeed = (curPilot.civilForce?.openings ?? [])
      .filter((o) => o.sectorId === node.id && o.faction === faction)
      .reduce((s, o) => s + o.needCount, 0);

    const deficit = Math.max(
      0,
      target - (fl.contracted + incoming + existingNeed)
    );
    const housingRoom = Math.max(
      0,
      housing - (fl.contracted + incoming + existingNeed)
    );
    const toPost = Math.min(deficit, housingRoom);
    if (toPost > 0) {
      const wage = getBaseCivilWage(bs.life, lifeCfg);
      const posted = postCivilOpening(
        curPilot,
        node.id,
        toPost,
        wage,
        safeDay,
        { postedBy: 'government' },
        adminConfig
      );
      curPilot = posted.pilot;
    }
  }

  // Step 4: Monthly job board matching (same rule for allied & hostile)
  const hireFee = Math.max(0, Math.round(lifeCfg.garrison.supportHireCost));
  let openings = [...(curPilot.civilForce?.openings ?? [])];
  const transit = [...(curPilot.civilForce?.transit ?? [])];
  const mutBaseStates: Record<string, BaseRuntimeState> = {
    ...curPilot.baseStates,
  };
  let transitSeq = transit.length + 1;

  for (const faction of ['allied', 'hostile'] as const) {
    const factionOpenings = openings.filter(
      (o) => o.faction === faction && o.needCount > 0
    );
    if (factionOpenings.length === 0) continue;

    const idleSources = nodes
      .filter((n) => getSectorFaction(curPilot, n.id) === faction)
      .map((n) => ({
        sectorId: n.id,
        idle: getBaseFreelancers(mutBaseStates[n.id]?.life).idle,
      }))
      .filter((s) => s.idle > 0);
    if (idleSources.length === 0) continue;

    interface MatchPair {
      fromId: string;
      openingId: string;
      toId: string;
      score: number;
      hops: number;
      effectiveWage: number;
      createdDay: number;
    }

    const pairs: MatchPair[] = [];
    for (const src of idleSources) {
      for (const op of factionOpenings) {
        const hops = getMapHopDistance(src.sectorId, op.sectorId);
        if (!Number.isFinite(hops)) continue;
        const score = scoreCivilOpeningApplication(
          op,
          src.sectorId,
          { baseStates: mutBaseStates },
          cfg,
          lifeCfg
        );
        if (!Number.isFinite(score) || score <= 0) continue;
        pairs.push({
          fromId: src.sectorId,
          openingId: op.id,
          toId: op.sectorId,
          score,
          hops,
          effectiveWage: op.wageMonth + (op.nationBonusPerPilot ?? 0),
          createdDay: op.createdDay,
        });
      }
    }

    pairs.sort(
      (a, b) =>
        b.score - a.score ||
        a.hops - b.hops ||
        b.effectiveWage - a.effectiveWage ||
        a.createdDay - b.createdDay
    );

    const idleLeftMap = new Map<string, number>(
      idleSources.map((s) => [s.sectorId, s.idle])
    );
    const openingNeedMap = new Map<string, number>(
      factionOpenings.map((o) => [o.id, o.needCount])
    );

    for (const pair of pairs) {
      const availIdle = idleLeftMap.get(pair.fromId) ?? 0;
      const needLeft = openingNeedMap.get(pair.openingId) ?? 0;
      if (availIdle <= 0 || needLeft <= 0) continue;

      const toNode = getMapNodeById(pair.toId);
      const toBs = mutBaseStates[pair.toId];
      if (!toNode || !toBs?.life) continue;
      const toFl = getBaseFreelancers(toBs.life);
      const housing = getCivilHousingCap(toBs.life, toNode.baseType, lifeCfg);
      const incoming = transit
        .filter((t) => t.toSectorId === pair.toId && t.faction === faction)
        .reduce((s, t) => s + t.count, 0);
      const room = Math.max(0, housing - toFl.contracted - incoming);
      if (room <= 0) continue;

      const opObj = factionOpenings.find((o) => o.id === pair.openingId)!;
      const assign = Math.min(availIdle, needLeft, room);
      if (assign <= 0) continue;

      // Deduct from source idle
      const fromBs = mutBaseStates[pair.fromId];
      if (!fromBs?.life) continue;
      const fromFl = getBaseFreelancers(fromBs.life);
      mutBaseStates[pair.fromId] = {
        ...fromBs,
        life: {
          ...fromBs.life,
          freelancers: {
            ...fromFl,
            idle: Math.max(0, fromFl.idle - assign),
          },
        },
      };
      idleLeftMap.set(pair.fromId, availIdle - assign);
      openingNeedMap.set(pair.openingId, needLeft - assign);
      matchedCount += assign;

      if (pair.hops === 0) {
        // Local hire immediately
        const curToBs = mutBaseStates[pair.toId];
        const curToFl = getBaseFreelancers(curToBs.life!);
        const curFund = Math.max(0, Math.floor(curToBs.life!.fund ?? 0));
        const affordable =
          hireFee > 0 ? Math.floor(curFund / hireFee) : assign;
        const hired = Math.min(assign, affordable);
        const unHired = assign - hired;
        mutBaseStates[pair.toId] = {
          ...curToBs,
          life: {
            ...curToBs.life!,
            fund: Math.max(0, curFund - hired * hireFee),
            freelancers: {
              ...curToFl,
              contracted: curToFl.contracted + hired,
              idle: curToFl.idle + unHired,
            },
          },
        };
        if (hired > 0) {
          news.push(
            makeFreelancerNews(safeDay, pair.toId, 'tuyen', faction, {
              fromSectorId: pair.fromId,
              count: hired,
              wage: opObj.wageMonth,
              fee: hired * hireFee,
            })
          );
        }
      } else {
        const travelDays = Math.max(1, pair.hops * cfg.daysPerHop);
        transit.push({
          id: `cvh_${safeDay}_${transitSeq++}_${pair.fromId}_${pair.toId}`,
          kind: 'hire',
          fromSectorId: pair.fromId,
          toSectorId: pair.toId,
          faction,
          count: assign,
          wageMonth: opObj.wageMonth,
          ...(opObj.nationBonusPerPilot
            ? { nationBonusPerPilot: opObj.nationBonusPerPilot }
            : {}),
          sentDay: safeDay,
          arriveDay: safeDay + travelDays,
        });
      }
    }

    openings = openings
      .map((o) =>
        o.faction === faction
          ? { ...o, needCount: openingNeedMap.get(o.id) ?? o.needCount }
          : o
      )
      .filter((o) => o.needCount > 0);
  }

  curPilot = {
    ...curPilot,
    baseStates: mutBaseStates,
    civilForce: {
      openings,
      transit,
    },
  };

  // Step 5: Enemy AI auto-transfer (C4 parity: same moveCivilForce consent rules)
  const hostileNodes = nodes.filter(
    (n) => getSectorFaction(curPilot, n.id) === 'hostile'
  );
  const hostileSurplus = hostileNodes.filter((n) => {
    const life = curPilot.baseStates[n.id]?.life;
    if (!life) return false;
    const cap = Math.max(1, getBaseGarrisonNeed(life, n.baseType, lifeCfg));
    const target = Math.ceil((cap * cfg.civilTargetPct) / 100);
    return getBaseFreelancers(life).contracted > target;
  });
  const hostileShort = hostileNodes.filter((n) => {
    const life = curPilot.baseStates[n.id]?.life;
    if (!life) return false;
    const cap = Math.max(1, getBaseGarrisonNeed(life, n.baseType, lifeCfg));
    const target = Math.ceil((cap * cfg.civilTargetPct) / 100);
    return getBaseFreelancers(life).contracted < target;
  });
  for (const dst of hostileShort) {
    for (const src of hostileSurplus) {
      if (src.id === dst.id) continue;
      const moveRes = moveCivilForce(curPilot, src.id, dst.id, 1, safeDay, adminConfig);
      if (moveRes.ok) {
        curPilot = moveRes.pilot;
        break;
      }
    }
  }

  curPilot = appendNews(curPilot, news);
  return {
    pilot: curPilot,
    graduatedRegular,
    graduatedIdle,
    matchedCount,
    quitCount,
    news,
  };
}

/**
 * UI View helper for D1 & D3: computes allied (or faction) civil force summary across all bases.
 */
export interface BaseCivilSummaryRow {
  sectorId: string;
  name: string;
  contracted: number;
  housing: number;
  idle: number;
  onMission: number;
  wageMonth: number;
  wageMode: 'auto' | 'manual';
  monthlyCost: number;
  regularLevel: number;
  civilLevel: number;
  autoRecruit: boolean;
  monthlyMissionHires: number;
  lastMonthAcademyGrad: number;
  lastMonthCivilGrad: number;
  academyLevel: number;
  civilSchoolLevel: number;
  securityLabelVi: string;
  securityLabelEn: string;
  incomingCount: number;
  openings: CivilOpening[];
}

export function getFactionCivilForceSummary(
  pilot: Pick<PilotAccount, 'baseStates' | 'civilForce'>,
  faction: 'allied' | 'hostile',
  adminConfig?: Partial<AdminConfig> | null
): {
  totalContracted: number;
  totalIdle: number;
  totalOnMission: number;
  standardWage: number;
  totalMonthlyWages: number;
  openings: CivilOpening[];
  transfers: CivilTransitLot[];
  hiresInTransit: CivilTransitLot[];
  rows: BaseCivilSummaryRow[];
} {
  const cfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const standardWage = getStandardCivilWage(lifeCfg);
  const allOpenings = (pilot.civilForce?.openings ?? []).filter(
    (o) => o.faction === faction && o.needCount > 0
  );
  const allTransit = (pilot.civilForce?.transit ?? []).filter(
    (t) => t.faction === faction && t.count > 0
  );
  const transfers = allTransit.filter((t) => t.kind === 'transfer');
  const hiresInTransit = allTransit.filter((t) => t.kind === 'hire');

  let totalContracted = 0;
  let totalIdle = 0;
  let totalOnMission = 0;
  let totalMonthlyWages = 0;
  const rows: BaseCivilSummaryRow[] = [];

  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== faction) continue;
    const bs = pilot.baseStates?.[node.id];
    if (!bs?.life) continue;
    const fl = getBaseFreelancers(bs.life);
    const housing = getCivilHousingCap(bs.life, node.baseType, lifeCfg);
    const wageMonth = getBaseCivilWage(bs.life, lifeCfg);
    const monthlyCost = fl.contracted * wageMonth;
    const levels = getCivilGearLevelAtBase(pilot, node.id, adminConfig);
    const sec = getCivilSecurityBandInfo(pilot, node.id, cfg, lifeCfg);
    const incomingCount = allTransit
      .filter((t) => t.toSectorId === node.id)
      .reduce((s, t) => s + t.count, 0);
    const baseOpenings = allOpenings.filter((o) => o.sectorId === node.id);

    totalContracted += fl.contracted;
    totalIdle += fl.idle;
    totalOnMission += fl.onMission;
    totalMonthlyWages += monthlyCost;

    rows.push({
      sectorId: node.id,
      name: node.name || node.id,
      contracted: fl.contracted,
      housing,
      idle: fl.idle,
      onMission: fl.onMission,
      wageMonth,
      wageMode: fl.wageMode === 'manual' ? 'manual' : 'auto',
      monthlyCost,
      regularLevel: levels.regularLevel,
      civilLevel: levels.civilLevel,
      autoRecruit: fl.autoRecruit !== false,
      monthlyMissionHires: fl.monthlyMissionHires ?? 0,
      lastMonthAcademyGrad: fl.lastMonthAcademyGrad ?? 0,
      lastMonthCivilGrad: fl.lastMonthCivilGrad ?? 0,
      academyLevel: getBuildingLevelInLife(bs.life, 'hoc_vien'),
      civilSchoolLevel: getBuildingLevelInLife(bs.life, 'truong_bay_dan_su'),
      securityLabelVi: sec.labelVi,
      securityLabelEn: sec.labelEn,
      incomingCount,
      openings: baseOpenings,
    });
  }

  return {
    totalContracted,
    totalIdle,
    totalOnMission,
    standardWage,
    totalMonthlyWages,
    openings: allOpenings,
    transfers,
    hiresInTransit,
    rows,
  };
}
