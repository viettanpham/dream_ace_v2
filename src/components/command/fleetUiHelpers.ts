import { getMapNodeById, getMapNodes } from '../../data/maps';
import {
  ADMIRAL_CLASSES,
  LEGENDARY_ADMIRALS,
  formatAdmiralDisplayName,
  getScaledEffectValue,
  resolveAdmiralById,
  resolveFleetAdmiral,
  sanitizeAdmiralsConfig,
  type ResolvedAdmiral,
} from '../../engine/admirals';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getSectorFaction } from '../../engine/frontline';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  AdmiralEffectDef,
  AdmiralEffectWhen,
  Fleet,
  FleetRole,
  FleetsConfig,
  Language,
  PilotAccount,
} from '../../types/game';
import { soundFx } from '../../utils/sound';

export type FleetSectionId =
  | 'regular'
  | 'marching'
  | 'reserve'
  | 'admirals'
  | 'log';

export const FLEET_SECTION_DEFAULTS: Record<FleetSectionId, boolean> = {
  regular: true,
  marching: true,
  reserve: false,
  admirals: false,
  log: false,
};

export const FLEET_SECTION_ORDER: readonly FleetSectionId[] = [
  'regular',
  'marching',
  'reserve',
  'admirals',
  'log',
];

export const FLEET_ROLES: readonly FleetRole[] = [
  'defend',
  'assault',
  'patrol',
  'pirate',
  'reserve',
];

export function getFleetSectionStorageKey(id: FleetSectionId): string {
  return `dreamAce.commandFleet.section.${id}`;
}

export function readFleetSectionOpenState(
  id: FleetSectionId,
  fallback: boolean
): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(getFleetSectionStorageKey(id));
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function writeFleetSectionOpenState(
  id: FleetSectionId,
  open: boolean
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(getFleetSectionStorageKey(id), open ? '1' : '0');
  } catch {
    // Ignore storage access errors
  }
}

export function loadAllFleetSectionStates(): Record<FleetSectionId, boolean> {
  return {
    regular: readFleetSectionOpenState('regular', FLEET_SECTION_DEFAULTS.regular),
    marching: readFleetSectionOpenState(
      'marching',
      FLEET_SECTION_DEFAULTS.marching
    ),
    reserve: readFleetSectionOpenState('reserve', FLEET_SECTION_DEFAULTS.reserve),
    admirals: readFleetSectionOpenState(
      'admirals',
      FLEET_SECTION_DEFAULTS.admirals
    ),
    log: readFleetSectionOpenState('log', FLEET_SECTION_DEFAULTS.log),
  };
}

export function commitFleetPilotUpdate(nextPilot: PilotAccount): void {
  soundFx.playConfirm();
  useGameStore.setState({ pilot: nextPilot, hasSaveData: true });
}

export function getAlliedBaseNodes(pilot: PilotAccount) {
  return getMapNodes().filter(
    (node) => getSectorFaction(pilot, node.id) === 'allied'
  );
}

export function pickRandomSuggestedFleetName(
  pilot: PilotAccount,
  cfg: FleetsConfig
): string {
  const existing = new Set(
    (pilot.fleets?.ally ?? []).map((f) => f.name.toLowerCase())
  );
  const pool = cfg.namePoolVss;
  const unused = pool.filter(
    (base) => !existing.has(`vss-${base.toLowerCase()}`)
  );
  const candidates = unused.length > 0 ? unused : pool;
  const pick =
    candidates[Math.floor(Math.random() * candidates.length) % candidates.length] ??
    'Vanguard';
  const baseName = `VSS-${pick}`;
  if (!existing.has(baseName.toLowerCase())) return baseName;
  let seq = 2;
  while (existing.has(`${baseName}-${seq}`.toLowerCase())) {
    seq += 1;
  }
  return `${baseName}-${seq}`;
}

export function computeFleetAvgGearLevel(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const activeGear = pilot.gears?.[pilot.activeGearId];
  const baseAnchor = Math.max(1, Math.floor(activeGear?.level ?? 1));
  const locNode = getMapNodeById(fleet.locationId);
  const locLife = pilot.baseStates?.[fleet.locationId]?.life;

  let baseLevel = baseAnchor;
  if (locNode && locLife) {
    const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
    const mods = getBaseModifiers(
      {
        baseType: locNode.baseType,
        ...(locNode.baseTypeVariant
          ? { baseTypeVariant: locNode.baseTypeVariant }
          : {}),
        tier: locLife.tier,
        traits: locLife.traits,
        buildings: locLife.buildings
          .filter(
            (b) =>
              (b.doneDay === null || b.doneDay === undefined) && b.level > 0
          )
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
        pop: locLife.pop,
        garrison: locLife.garrison,
        support: locLife.support,
        effects: locLife.effectRows,
      },
      lifeCfg,
      adminConfig?.baseTypes
    );
    baseLevel = Math.max(1, baseAnchor - 2 + mods.effectiveTier);
  }

  let bonus = Math.max(0, Math.floor(fleet.gearLevelBonus ?? 0));
  const adm = resolveFleetAdmiral(pilot, fleet, adminConfig?.admirals);
  if (adm) {
    for (const eff of adm.classDef.effects) {
      if (eff.key === 'fleetGearLevelPlus') {
        bonus += Math.round(getScaledEffectValue(eff, adm));
      }
    }
  }
  return Math.max(1, baseLevel + bonus);
}

function scopeLabel(scope: AdmiralEffectDef['scope'], lang: Language): string {
  const vi: Record<AdmiralEffectDef['scope'], string> = {
    fleet: 'Hạm đội',
    side: 'Toàn phe (tại trận)',
    base: 'Căn cứ đóng quân',
    nation: 'Toàn quốc gia',
    commander: 'Đi cùng Chỉ huy',
  };
  const en: Record<AdmiralEffectDef['scope'], string> = {
    fleet: 'Own fleet',
    side: 'Whole side (in battle)',
    base: 'Posted base',
    nation: 'Nation-wide',
    commander: 'With Commander',
  };
  return lang === 'en' ? en[scope] : vi[scope];
}

function whenLabel(when: AdmiralEffectWhen, lang: Language): string {
  const vi: Record<AdmiralEffectWhen, string> = {
    always: 'luôn bật',
    round1: 'hiệp 1',
    'fromRound:2': 'từ hiệp 2+',
    'fromRound:6': 'từ hiệp 6+',
    'rounds:1-50': 'hiệp 1–50',
    'fromRound:51': 'từ hiệp 51+',
    'firstRounds:10': '10 hiệp đầu',
    vsPirates: 'gặp hải tặc',
    assaultEnemyBase: 'tấn công căn cứ địch',
    ourBaseBesieged: 'thủ căn cứ đang bị vây',
    'ourBaseBesieged:firstRounds:10': 'thủ căn cứ bị vây · 10 hiệp đầu',
    enemyBaseBesiegedByFleet: 'căn cứ địch đang bị hạm đội vây',
    twoPlusFleets: 'khi có ≥ 2 hạm đội cùng trận',
  };
  const en: Record<AdmiralEffectWhen, string> = {
    always: 'always active',
    round1: 'round 1',
    'fromRound:2': 'round 2+',
    'fromRound:6': 'round 6+',
    'rounds:1-50': 'rounds 1–50',
    'fromRound:51': 'round 51+',
    'firstRounds:10': 'first 10 rounds',
    vsPirates: 'vs pirates',
    assaultEnemyBase: 'assaulting enemy base',
    ourBaseBesieged: 'defending besieged base',
    'ourBaseBesieged:firstRounds:10': 'defending besieged base · first 10 rounds',
    enemyBaseBesiegedByFleet: 'enemy base besieged by fleet',
    twoPlusFleets: 'with 2+ fleets in battle',
  };
  return lang === 'en' ? en[when] : vi[when];
}

function formatSigned(val: number, suffix = ''): string {
  const num = Number.isInteger(val) ? val : Number(val.toFixed(1));
  return `${num >= 0 ? '+' : ''}${num}${suffix}`;
}

export function formatAdmiralEffectText(
  eff: AdmiralEffectDef,
  admiral: Pick<ResolvedAdmiral, 'tier' | 'scale'>,
  lang: Language = 'vi'
): string {
  const v = getScaledEffectValue(eff, admiral);
  const scope = scopeLabel(eff.scope, lang);
  const when = whenLabel(eff.when, lang);

  const growthMonths =
    eff.key === 'gearLevelGrowthMonths'
      ? Math.max(
          1,
          admiral.tier === 'recruit'
            ? Math.round(eff.value / Math.max(0.1, admiral.scale))
            : Math.round(eff.value)
        )
      : Math.round(v);

  const labelMapVi: Record<string, string> = {
    atkPct: `${formatSigned(v, '%')} Công`,
    defPct: `${formatSigned(v, '%')} Thủ`,
    hpPct: `${formatSigned(v, '%')} HP`,
    shieldPct: `${formatSigned(v, '%')} Khiên`,
    maxShieldPct: `${formatSigned(v, '%')} Khiên tối đa`,
    shieldRegenPct: `${formatSigned(v, '%')} hồi Khiên`,
    evaPct: `${formatSigned(v, '%')} Né`,
    accuracyPct: `${formatSigned(v, '%')} Chính xác`,
    critPct: `${formatSigned(v, '%')} Chí mạng`,
    critDmgPct: `${formatSigned(v, '%')} Sát thương CM`,
    speedPct: `${formatSigned(v, '%')} Tốc độ`,
    spStartPct: `${formatSigned(v, '%')} SP đầu trận`,
    fleetGearLevelPlus: `${formatSigned(Math.round(v))} cấp GEAR hạm đội`,
    siegeDamagePct: `${formatSigned(v, '%')} sát thương công thành`,
    creditRewardPct: `${formatSigned(v, '%')} thưởng CR`,
    enemySpeedPct: `${formatSigned(v, '%')} Tốc độ địch`,
    enemyShieldRegenPct: `${formatSigned(v, '%')} hồi Khiên địch`,
    travelDaysPerHopDelta: `${formatSigned(v)} ngày/chặng hành quân`,
    subGateFactorBonusPct: `${formatSigned(v, '%')} tốc độ Cổng phụ`,
    rallyDaysDelta: `${formatSigned(v)} ngày tập hợp`,
    intelRange1Plus: `${formatSigned(Math.round(v))} Tình báo (1 bước)`,
    intelRange2Plus: `${formatSigned(Math.round(v))} Tình báo (2 bước)`,
    hideMoveBelowIntel: `Ẩn di chuyển dưới Tình báo cấp ${Math.round(v)}`,
    baseSiegeRegenPct: `${formatSigned(v, '%')} hồi phòng tuyến căn cứ`,
    baseBuildSpeedPct: `${formatSigned(Math.abs(v), '%')} tốc độ xây dựng`,
    baseRepairPct: `${formatSigned(v, '%')} tốc độ sửa công trình`,
    supplyUsePct: `${formatSigned(v, '%')} tiêu hao tiếp tế`,
    pilotRestPct: `${formatSigned(v, '%')} thời gian hồi phục phi công`,
    gearRepairSpeedPct: `${formatSigned(v, '%')} tốc độ sửa GEAR`,
    chiVienSupplyPct: `${formatSigned(v, '%')} quân chi viện`,
    siKhiRankPerWin: `${formatSigned(Math.round(v))} bậc Sĩ khí khi thắng`,
    truyQuetRankBonusPct: `x${(1 + v / 100).toFixed(2)} Truy quét`,
    gearLevelGrowthMonths: `Mỗi ${growthMonths} tháng +1 Lv GEAR hạm đội`,
    newGearAvgLevelPlus: `GEAR mới gia nhập +${Math.round(v)} Lv`,
  };

  const labelMapEn: Record<string, string> = {
    atkPct: `${formatSigned(v, '%')} ATK`,
    defPct: `${formatSigned(v, '%')} DEF`,
    hpPct: `${formatSigned(v, '%')} HP`,
    shieldPct: `${formatSigned(v, '%')} Shield`,
    maxShieldPct: `${formatSigned(v, '%')} Max Shield`,
    shieldRegenPct: `${formatSigned(v, '%')} Shield regen`,
    evaPct: `${formatSigned(v, '%')} EVA`,
    accuracyPct: `${formatSigned(v, '%')} ACC`,
    critPct: `${formatSigned(v, '%')} CRIT`,
    critDmgPct: `${formatSigned(v, '%')} CRIT DMG`,
    speedPct: `${formatSigned(v, '%')} SPD`,
    spStartPct: `${formatSigned(v, '%')} starting SP`,
    fleetGearLevelPlus: `${formatSigned(Math.round(v))} fleet GEAR level`,
    siegeDamagePct: `${formatSigned(v, '%')} siege damage`,
    creditRewardPct: `${formatSigned(v, '%')} CR rewards`,
    enemySpeedPct: `${formatSigned(v, '%')} enemy SPD`,
    enemyShieldRegenPct: `${formatSigned(v, '%')} enemy Shield regen`,
    travelDaysPerHopDelta: `${formatSigned(v)} days/hop march`,
    subGateFactorBonusPct: `${formatSigned(v, '%')} Sub-gate speed`,
    rallyDaysDelta: `${formatSigned(v)} rally days`,
    intelRange1Plus: `${formatSigned(Math.round(v))} Intel (1 hop)`,
    intelRange2Plus: `${formatSigned(Math.round(v))} Intel (2 hops)`,
    hideMoveBelowIntel: `Hidden below Intel Lv.${Math.round(v)}`,
    baseSiegeRegenPct: `${formatSigned(v, '%')} base siege regen`,
    baseBuildSpeedPct: `${formatSigned(Math.abs(v), '%')} build speed`,
    baseRepairPct: `${formatSigned(v, '%')} building repair speed`,
    supplyUsePct: `${formatSigned(v, '%')} supply consumption`,
    pilotRestPct: `${formatSigned(v, '%')} pilot rest time`,
    gearRepairSpeedPct: `${formatSigned(v, '%')} GEAR repair speed`,
    chiVienSupplyPct: `${formatSigned(v, '%')} reinforcement troops`,
    siKhiRankPerWin: `${formatSigned(Math.round(v))} Morale rank on win`,
    truyQuetRankBonusPct: `x${(1 + v / 100).toFixed(2)} Pirate Hunt`,
    gearLevelGrowthMonths: `Every ${growthMonths} mo +1 fleet GEAR Lv`,
    newGearAvgLevelPlus: `New GEAR joins at +${Math.round(v)} Lv`,
  };

  const baseDesc =
    (lang === 'en' ? labelMapEn[eff.key] : labelMapVi[eff.key]) ??
    `${eff.key}: ${formatSigned(v)}`;
  const stackSuffix = eff.stack
    ? lang === 'en'
      ? ` (stacks up to ${eff.stack.max})`
      : ` (cộng dồn tối đa ${eff.stack.max} lần)`
    : '';
  return `${baseDesc}${stackSuffix} · ${scope} · ${when}`;
}

export function buildAdmiralEffectsLines(
  admiral: ResolvedAdmiral | null,
  lang: Language = 'vi'
): string[] {
  if (!admiral) return [];
  const lines = admiral.classDef.effects.map((eff) =>
    formatAdmiralEffectText(eff, admiral, lang)
  );
  if (admiral.classDef.personality.followCommander) {
    lines.push(
      lang === 'en'
        ? 'Personality: Always follows Commander to battle sector'
        : 'Tính cách: Luôn theo sát Chỉ huy tới căn cứ chiến đấu'
    );
  }
  return lines;
}

export interface AlliedAdmiralListItem {
  resolved: ResolvedAdmiral;
  displayName: string;
  assignedFleetId: string | null;
  assignedFleetName: string | null;
}

export function getAlliedAdmiralList(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi'
): AlliedAdmiralListItem[] {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const fleetsById = new Map(
    (pilot.fleets?.ally ?? []).map((f) => [f.id, f.name])
  );
  const items: AlliedAdmiralListItem[] = [];

  for (const leg of LEGENDARY_ADMIRALS) {
    const resolved = resolveAdmiralById(pilot, leg.id, cfg);
    if (!resolved) continue;
    const assignedFleetId = resolved.fleetId;
    items.push({
      resolved,
      displayName: formatAdmiralDisplayName(resolved, lang),
      assignedFleetId,
      assignedFleetName: assignedFleetId
        ? fleetsById.get(assignedFleetId) ?? assignedFleetId
        : null,
    });
  }

  for (const rec of pilot.admirals?.recruits ?? []) {
    if (rec.faction !== 'ally') continue;
    const resolved = resolveAdmiralById(pilot, rec.id, cfg);
    if (!resolved) continue;
    const assignedFleetId = resolved.fleetId;
    items.push({
      resolved,
      displayName: formatAdmiralDisplayName(resolved, lang),
      assignedFleetId,
      assignedFleetName: assignedFleetId
        ? fleetsById.get(assignedFleetId) ?? assignedFleetId
        : null,
    });
  }

  return items;
}

export function getAdmiralClassesList() {
  return ADMIRAL_CLASSES;
}
