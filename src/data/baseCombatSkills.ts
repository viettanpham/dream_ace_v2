import type {
  BaseCombatSkillId,
  BaseCombatSkillsConfig,
  BattleKind,
} from '../types/game';

export const BASE_COMBAT_SKILLS_MAX_NUM = 999_999_999;

export const ALL_BASE_COMBAT_SKILL_IDS: readonly BaseCombatSkillId[] = [
  '#1',
  '#2',
  '#3',
  '#4',
  '#5',
  '#6',
  '#7',
  '#8',
  '#9',
  '#10',
  '#11',
  '#12',
  '#13',
  '#14',
  '#15',
  '#16',
  '#17',
  '#18',
];

export interface BaseCombatSkillDef {
  id: BaseCombatSkillId;
  code: string;
  nameVi: string;
  nameEn: string;
  buildingIds: readonly string[];
  unlockTier: 1 | 3;
  mode: 'passive' | 'active';
}

export const BASE_COMBAT_SKILL_DEFS: readonly BaseCombatSkillDef[] = [
  {
    id: '#1',
    code: 'bs1',
    nameVi: 'Lưới phòng thủ',
    nameEn: 'Defense Grid',
    buildingIds: ['thap_laser'],
    unlockTier: 1,
    mode: 'passive',
  },
  {
    id: '#2',
    code: 'bs2',
    nameVi: 'Hỏa lực hỗ trợ',
    nameEn: 'Support Fire',
    buildingIds: ['thap_laser'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#3',
    code: 'bs3',
    nameVi: 'Tái tạo khiên',
    nameEn: 'Shield Regeneration',
    buildingIds: ['may_phat_khien'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#4',
    code: 'bs4',
    nameVi: 'Lá chắn khẩn cấp',
    nameEn: 'Emergency Barrier',
    buildingIds: ['may_phat_khien'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#5',
    code: 'bs5',
    nameVi: 'Phát bắn xuyên giáp',
    nameEn: 'Armor-Piercing Shot',
    buildingIds: ['phao_railgun'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#6',
    code: 'bs6',
    nameVi: 'Khóa mục tiêu',
    nameEn: 'Target Lock',
    buildingIds: ['phao_railgun'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#7',
    code: 'bs7',
    nameVi: 'Mưa tên lửa',
    nameEn: 'Missile Rain',
    buildingIds: ['ten_lua_tam_xa'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#8',
    code: 'bs8',
    nameVi: 'Đòn phủ đầu',
    nameEn: 'Preemptive Strike',
    buildingIds: ['ten_lua_tam_xa'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#9',
    code: 'bs9',
    nameVi: 'Phòng không',
    nameEn: 'Anti-Air',
    buildingIds: ['be_ten_lua_phong_khong'],
    unlockTier: 1,
    mode: 'passive',
  },
  {
    id: '#10',
    code: 'bs10',
    nameVi: 'Lộ diện',
    nameEn: 'Reveal',
    buildingIds: ['be_ten_lua_phong_khong', 'tram_radar'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#11',
    code: 'bs11',
    nameVi: 'Nhiễu sóng',
    nameEn: 'Signal Jamming',
    buildingIds: ['tram_gay_nhieu'],
    unlockTier: 1,
    mode: 'passive',
  },
  {
    id: '#12',
    code: 'bs12',
    nameVi: 'Cắt liên lạc',
    nameEn: 'Comms Cutoff',
    buildingIds: ['tram_gay_nhieu'],
    unlockTier: 3,
    mode: 'active',
  },
  {
    id: '#13',
    code: 'bs13',
    nameVi: 'Mìn chiến trường',
    nameEn: 'Battlefield Mines',
    buildingIds: ['luoi_min'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#14',
    code: 'bs14',
    nameVi: 'Phi đội drone',
    nameEn: 'Drone Squadron',
    buildingIds: ['tt_uav_drone'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#15',
    code: 'bs15',
    nameVi: 'Sửa chữa khẩn cấp',
    nameEn: 'Emergency Repair',
    buildingIds: ['ben_tau'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#16',
    code: 'bs16',
    nameVi: 'Radar chiến thuật',
    nameEn: 'Tactical Radar',
    buildingIds: ['tram_radar'],
    unlockTier: 1,
    mode: 'passive',
  },
  {
    id: '#17',
    code: 'bs17',
    nameVi: 'Tiếp tế tiền tuyến',
    nameEn: 'Frontline Resupply',
    buildingIds: ['trung_tam_logistics'],
    unlockTier: 1,
    mode: 'active',
  },
  {
    id: '#18',
    code: 'bs18',
    nameVi: 'Ý chí thủ đô',
    nameEn: 'Will of the Capital',
    buildingIds: ['la_chan_thu_do'],
    unlockTier: 1,
    mode: 'passive',
  },
];

export const BASE_COMBAT_SKILL_BY_ID: Record<
  BaseCombatSkillId,
  BaseCombatSkillDef
> = BASE_COMBAT_SKILL_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<BaseCombatSkillId, BaseCombatSkillDef>
);

export function getBaseCombatSkillDefsForBuilding(
  buildingId: string
): BaseCombatSkillDef[] {
  return BASE_COMBAT_SKILL_DEFS.filter((d) =>
    d.buildingIds.includes(buildingId)
  );
}

export function getBaseCombatSkillName(
  id: BaseCombatSkillId,
  lang: 'vi' | 'en' = 'vi'
): string {
  const def = BASE_COMBAT_SKILL_BY_ID[id];
  if (!def) return id;
  return lang === 'en' ? def.nameEn : def.nameVi;
}

const VALID_BATTLE_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
];

export const DEFAULT_BASE_COMBAT_SKILLS_NUMBERS: BaseCombatSkillsConfig['skills'] =
  {
    '#1': { defBasePct: 5, defPerTierPct: 2 },
    '#2': {
      chanceBasePct: 15,
      chancePerTierPct: 5,
      cooldownRounds: 3,
      flatPerTier: 1000,
      maxHpPctPerTier: 2,
    },
    '#3': {
      startRound: 10,
      everyRounds: 10,
      shieldBasePct: 10,
      shieldPerTierPct: 5,
      shieldPerLevelPct: 1,
    },
    '#4': {
      triggerBelowShieldPct: 30,
      shieldB3Pct: 25,
      shieldB4Pct: 30,
    },
    '#5': {
      everyRounds: 5,
      chanceBasePct: 10,
      chancePerTierPct: 5,
      maxHpBasePct: 8,
      maxHpAboveB2PerTierPct: 1,
    },
    '#6': {
      chancePct: 50,
      dmgTakenPct: 15,
      durationRounds: 2,
    },
    '#7': {
      everyRounds: 6,
      chanceBasePct: 20,
      chancePerTierPct: 5,
      maxHpPct: 4,
      flatPerTier: 300,
    },
    '#8': {
      tryRounds: [1, 5, 10, 15],
      tryChancesPct: [90, 80, 70, 50],
      maxHpPct: 5,
    },
    '#9': {
      dmgVsStealthFastPct: 10,
      enemyEvaMinusPct: 1,
    },
    '#10': {
      startRound: 2,
      chancePct: 30,
      maxUses: 3,
      cooldownB3: 10,
      cooldownB4: 8,
      cooldownB5: 5,
    },
    '#11': {
      enemyAccBaseMinusPct: 3,
      enemyAccPerTierMinusPct: 1,
    },
    '#12': {
      everyRounds: 8,
      chancePct: 30,
      stunTurns: 1,
    },
    '#13': {
      tryRounds: [1, 2, 3, 4, 5],
      tryChancesPct: [90, 80, 70, 60, 50],
      maxHpPct: 6,
      flatPerTier: 300,
      speedMinusPerTier: 30,
      durationRounds: 2,
    },
    '#14': {
      startRound: 3,
      chancePct: 30,
      cooldownRounds: 5,
      durationRounds: 3,
      dronesB1: 1,
      dronesB2: 1,
      dronesB3: 2,
      dronesB4: 2,
      dronesB5: 3,
      maxHpPct: 2,
      flatPerTier: 200,
    },
    '#15': {
      startRound: 5,
      usesBase: 10,
      usesPerTier: 2,
      cooldownLowBac: 3,
      cooldownHighBac: 2,
      hpBelowPct: 25,
      healMaxHpPct: 20,
      healFlatPerTier: 500,
    },
    '#16': {
      critBasePct: 3,
      critPerTierPct: 1,
    },
    '#17': {
      startRound: 10,
      everyRounds: 10,
      usesBase: 3,
      usesPerTier: 1,
      shieldBasePct: 20,
      shieldPerTierPct: 3,
      hpBasePct: 10,
      hpPerTierPct: 2,
    },
    '#18': {
      atkBasePct: 10,
      atkPerTierPct: 2,
      defBasePct: 10,
      defPerTierPct: 2,
    },
  };

export const DEFAULT_BASE_COMBAT_SKILLS_CONFIG: BaseCombatSkillsConfig = {
  switchOn: true,
  kinds: 'all',
  perHitCapPct: 30,
  typeMult: {
    fire_platform: 1.5,
  },
  skills: cloneSkillNumbers(DEFAULT_BASE_COMBAT_SKILLS_NUMBERS),
};

function cloneSkillNumbers(
  src: BaseCombatSkillsConfig['skills']
): BaseCombatSkillsConfig['skills'] {
  const out = {} as BaseCombatSkillsConfig['skills'];
  for (const id of ALL_BASE_COMBAT_SKILL_IDS) {
    const row = src[id] ?? DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id];
    const nextRow: Record<string, number | number[]> = {};
    for (const [k, v] of Object.entries(row)) {
      nextRow[k] = Array.isArray(v) ? [...v] : v;
    }
    out[id] = nextRow;
  }
  return out;
}

function isPctKey(key: string): boolean {
  return key.endsWith('Pct') || key.endsWith('ChancesPct');
}

function clampNum(val: unknown, fallback: number, isPct: boolean): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(isPct ? 100 : BASE_COMBAT_SKILLS_MAX_NUM, val));
}

export function cloneBaseCombatSkillsConfig(
  cfg: BaseCombatSkillsConfig = DEFAULT_BASE_COMBAT_SKILLS_CONFIG
): BaseCombatSkillsConfig {
  return {
    switchOn: cfg.switchOn,
    kinds: cfg.kinds === 'all' ? 'all' : [...cfg.kinds],
    perHitCapPct: cfg.perHitCapPct,
    typeMult: { ...cfg.typeMult },
    skills: cloneSkillNumbers(cfg.skills),
  };
}

export function sanitizeBaseCombatSkillsConfig(
  raw?: Partial<BaseCombatSkillsConfig> | null
): BaseCombatSkillsConfig {
  const def = DEFAULT_BASE_COMBAT_SKILLS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseCombatSkillsConfig(def);
  }

  let kinds: 'all' | BattleKind[] = 'all';
  if (raw.kinds === 'all') {
    kinds = 'all';
  } else if (Array.isArray(raw.kinds)) {
    const seen = new Set<BattleKind>();
    const list: BattleKind[] = [];
    for (const k of raw.kinds) {
      if (
        typeof k === 'string' &&
        (VALID_BATTLE_KINDS as readonly string[]).includes(k) &&
        !seen.has(k as BattleKind)
      ) {
        seen.add(k as BattleKind);
        list.push(k as BattleKind);
      }
    }
    kinds = list;
  }

  const typeMult: Record<string, number> = { ...def.typeMult };
  if (raw.typeMult && typeof raw.typeMult === 'object') {
    for (const [k, v] of Object.entries(raw.typeMult)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        typeMult[k] = Math.max(0, Math.min(BASE_COMBAT_SKILLS_MAX_NUM, v));
      }
    }
  }

  const skills = cloneSkillNumbers(def.skills);
  if (raw.skills && typeof raw.skills === 'object') {
    for (const id of ALL_BASE_COMBAT_SKILL_IDS) {
      const defRow = DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id];
      const rawRow = (raw.skills as Record<string, unknown>)[id];
      if (!rawRow || typeof rawRow !== 'object') continue;
      const rec = rawRow as Record<string, unknown>;
      const nextRow: Record<string, number | number[]> = {};
      for (const [k, defVal] of Object.entries(defRow)) {
        const pct = isPctKey(k);
        if (Array.isArray(defVal)) {
          const rawArr = Array.isArray(rec[k]) ? (rec[k] as unknown[]) : defVal;
          nextRow[k] = defVal.map((dv, idx) =>
            clampNum(rawArr[idx], dv, pct)
          );
        } else {
          nextRow[k] = clampNum(rec[k], defVal, pct);
        }
      }
      skills[id] = nextRow;
    }
  }

  return {
    switchOn: typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    kinds,
    perHitCapPct: clampNum(raw.perHitCapPct, def.perHitCapPct, true),
    typeMult,
    skills,
  };
}

export function getSkillNum(
  cfg: BaseCombatSkillsConfig,
  id: BaseCombatSkillId,
  key: string
): number {
  const row = cfg.skills[id] ?? DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id];
  const val = row?.[key];
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const fallback = DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id]?.[key];
  return typeof fallback === 'number' ? fallback : 0;
}

export function getSkillNumArr(
  cfg: BaseCombatSkillsConfig,
  id: BaseCombatSkillId,
  key: string
): number[] {
  const row = cfg.skills[id] ?? DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id];
  const val = row?.[key];
  if (Array.isArray(val)) return val;
  const fallback = DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[id]?.[key];
  return Array.isArray(fallback) ? fallback : [];
}
