import type {
  AdminConfig,
  BattleKind,
  BattleState,
  CapitalGuardianConfig,
  CapitalGuardianModeText,
  CapitalGuardianOverlordModeId,
  CapitalGuardianOverlordStepConfig,
  CapitalGuardianRewardBoxEntry,
  CapitalGuardianRewardConfig,
  CombatLogEntry,
  CombatSide,
  CombatUnit,
  Language,
  PilotAccount,
  PilotCapitalGuardianState,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { BUFF_CARD_LIST, getBuffCardId } from '../data/buffCards';
import { getActiveMap, getMapNodes } from '../data/maps';
import { getAllVouchers, sanitizeOwnedVouchers } from '../data/vouchers';
import { getEnemyNationName } from '../utils/battleDisplay';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { grantBuffCardToPilot } from './buffCards';
import { grantSkillCardChest } from './cardShop';
import { getSectorFaction } from './frontline';
import { getAlliedNationName } from './nationPolicies';
import { isPirateIncidentId } from './pirates';
import { getSupplyStackCap } from './supplies';
import { getCardTierValue } from './cardTiers';
import { addOwnedCard, makeCardId } from './starterEvent';
import { sanitizeMysteryBoxesConfig } from '../data/mysteryBoxes';
import { grantMysteryBox } from './mysteryBoxes';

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

export const CAPITAL_GUARDIAN_MAX_NUM = 999_999_999;
export const GUARDIAN_DISPLAY_CLASS_LABEL = 'Mẫu hạm';

const OVERLORD_MODE_IDS: readonly CapitalGuardianOverlordModeId[] = [
  'silver',
  'golden',
  'god',
];

export const DEFAULT_CAPITAL_GUARDIAN_OVERLORD_STEPS: readonly CapitalGuardianOverlordStepConfig[] =
  [
    {
      id: 'silver',
      nameVi: 'SILVER MODE',
      belowHpPct: 50,
      atkPct: 50,
      evaPct: 5,
    },
    {
      id: 'golden',
      nameVi: 'GOLDEN MODE',
      belowHpPct: 30,
      atkPct: 100,
      evaPct: 10,
      defPct: 10,
    },
    {
      id: 'god',
      nameVi: 'GOD MODE',
      belowHpPct: 10,
      atkPct: 200,
      evaPct: 15,
      defPct: 20,
      critPct: 15,
      critDmgPct: 100,
    },
  ];

export const OLD_CAPITAL_GUARDIAN_MODE_TEXTS: Record<
  CapitalGuardianOverlordModeId,
  CapitalGuardianModeText
> = {
  silver: {
    vi: 'SILVER MODE: lớp giáp năng lượng bạc bao phủ Thủ hộ.',
    en: 'SILVER MODE: a silver energy barrier wraps around the Guardian.',
  },
  golden: {
    vi: 'GOLDEN MODE: ánh sáng vàng rực sáng cả bầu trời, Thủ hộ quyết chiến vì quốc gia.',
    en: 'GOLDEN MODE: golden radiance fills the sky as the Guardian fights for the nation.',
  },
  god: {
    vi: 'GOD MODE: ánh sáng trắng thiên thần, Thủ hộ bước vào trận chiến cuối cùng.',
    en: 'GOD MODE: angelic white light surrounds the Guardian entering its final battle.',
  },
};

export const DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS: Record<
  CapitalGuardianOverlordModeId,
  CapitalGuardianModeText
> = {
  silver: {
    vi: 'Chế độ SILVER: tàu Thủ hộ được bọc một lớp năng lượng sáng và sắc như bạc... Nhìn rất đẹp, nhưng là vẻ đẹp đến nao lòng giữa cảnh thủ đô đang bị công phá...',
    en: 'SILVER mode: the guardian ship is wrapped in a bright, razor-sharp layer of silver-like energy... A beautiful sight, a heartbreaking beauty while the capital is under assault...',
  },
  golden: {
    vi: 'Chế độ GOLDEN: tàu Thủ hộ đã bị thiệt hại rất nặng nề, tuy nhiên đã đủ thời gian để các power core chạy hết công suất. Lớp năng lượng bảo vệ ngoài tàu chuyển từ màu bạc sang ánh vàng rực rỡ như ánh sáng bầu trời... Năng lượng cấp cho vũ khí và động cơ tăng mạnh... Các chiến binh, hãy cùng sát cánh với ta — Thủ hộ {nation}!',
    en: 'GOLDEN mode: the guardian ship has taken heavy damage, but the power cores have had time to reach full output. The protective energy layer shifts from silver to a radiant gold like the light of the sky... Power to weapons and engines surges... Warriors, stand beside us — Guardian of {nation}!',
  },
  god: {
    vi: 'GOD MODE — chế độ tử thủ cuối cùng. Thủ hộ {nation} đã hứng chịu thiệt hại quá lớn, các power core quyết định bật chế độ OVERLOAD... Lớp năng lượng từ màu vàng rực rỡ chuyển về gần như ánh sáng trắng — ánh sáng thiên thần, mọi chức năng của Thủ hộ {nation} chạy overload toàn bộ... Quyết chiến, quyết tử vì quốc gia... Bầu trời tăm tối, nơi mọi hy vọng dần tan, không một tia sáng nào le lói... Trên bầu trời, Thủ hộ {nation} bật chế độ cuối cùng [GOD MODE], tỏa sáng rực rỡ như thiên thần để truyền hy vọng tới mọi người dân...',
    en: 'GOD MODE — the final last stand. The Guardian of {nation} has taken too much damage and its power cores decide to go OVERLOAD... The golden energy shifts to almost white — the light of an angel; every function of the Guardian of {nation} runs at full overload... Fight to the death for the nation... In the darkest sky, where hope fades and no light remains... the Guardian of {nation} activates its final mode [GOD MODE], shining like an angel to bring hope to every citizen...',
  },
};

export const DEFAULT_CAPITAL_GUARDIAN_REWARD_BOXES: readonly CapitalGuardianRewardBoxEntry[] =
  [
    { id: 'hom_vat_tu_bi_an_than_thoai', amount: 50 },
    { id: 'hom_module_bi_an_than_thoai', amount: 5 },
    { id: 'hom_the_bi_an_than_thoai', amount: 30 },
    { id: 'hom_the_chien_cong_bi_an_than_thoai', amount: 10 },
  ];

const GUARDIAN_REWARD_BOX_LABELS_VI: Record<string, string> = {
  hom_vat_tu_bi_an_than_thoai: 'Hòm vật tư bí ẩn thần thoại',
  hom_module_bi_an_than_thoai: 'Hòm module bí ẩn thần thoại',
  hom_the_bi_an_than_thoai: 'Hòm thẻ bí ẩn thần thoại',
  hom_the_chien_cong_bi_an_than_thoai: 'Hòm thẻ chiến công bí ẩn thần thoại',
};

export const DEFAULT_CAPITAL_GUARDIAN_CONFIG: CapitalGuardianConfig = {
  switchOn: true,
  appearBelowPct: 30,
  withdrawAtPct: 50,
  levelBonusMin: 5,
  levelBonusMax: 15,
  levelBonusCapital: 3,
  hpMult: 2,
  shieldMult: 3,
  atkMult: 1.25,
  repairPctPerMonth: 10,
  rebuildMonths: 60,
  rebuildMaxCutPct: 50,
  multi: {
    maxTargets: 30,
    minSharePct: 10,
  },
  frenzy: {
    startRound: 10,
    firstPct: 50,
    everyRounds: 5,
    perStackPct: 10,
    maxStacks: 10,
  },
  overlord: DEFAULT_CAPITAL_GUARDIAN_OVERLORD_STEPS.map((s) => ({ ...s })),
  modeTexts: {
    silver: { ...DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.silver },
    golden: { ...DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.golden },
    god: { ...DEFAULT_CAPITAL_GUARDIAN_MODE_TEXTS.god },
  },
  reward: {
    currency: {
      cr: 1_000_000,
      wp: 10_000,
      finalMultiple: 1,
    },
    cards: {
      expCards: 10,
      creditCards: 10,
      wpCards: 10,
      tier: 'highest',
      finalMultiple: 1,
    },
    skillRolls: {
      rolls: 3,
      chancePct: 50,
      finalMultiple: 1,
    },
    boxes: {
      finalMultiple: 1,
      list: DEFAULT_CAPITAL_GUARDIAN_REWARD_BOXES.map((b) => ({ ...b })),
    },
  },
};

function clampInt(
  val: unknown,
  fallback: number,
  min = 0,
  max = CAPITAL_GUARDIAN_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function clampNum(
  val: unknown,
  fallback: number,
  min = 0,
  max = CAPITAL_GUARDIAN_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function clampPct(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, val));
}

export function cloneCapitalGuardianConfig(
  cfg: CapitalGuardianConfig = DEFAULT_CAPITAL_GUARDIAN_CONFIG
): CapitalGuardianConfig {
  return {
    switchOn: cfg.switchOn,
    appearBelowPct: cfg.appearBelowPct,
    withdrawAtPct: cfg.withdrawAtPct,
    levelBonusMin: cfg.levelBonusMin,
    levelBonusMax: cfg.levelBonusMax,
    levelBonusCapital: cfg.levelBonusCapital,
    hpMult: cfg.hpMult,
    shieldMult: cfg.shieldMult,
    atkMult: cfg.atkMult,
    repairPctPerMonth: cfg.repairPctPerMonth,
    rebuildMonths: cfg.rebuildMonths,
    rebuildMaxCutPct: cfg.rebuildMaxCutPct,
    multi: { ...cfg.multi },
    frenzy: { ...cfg.frenzy },
    overlord: cfg.overlord.map((s) => ({ ...s })),
    modeTexts: {
      silver: { ...cfg.modeTexts.silver },
      golden: { ...cfg.modeTexts.golden },
      god: { ...cfg.modeTexts.god },
    },
    reward: {
      currency: { ...cfg.reward.currency },
      cards: { ...cfg.reward.cards },
      skillRolls: { ...cfg.reward.skillRolls },
      boxes: {
        finalMultiple: cfg.reward.boxes.finalMultiple,
        list: cfg.reward.boxes.list.map((b) => ({ ...b })),
      },
    },
  };
}

export function sanitizeCapitalGuardianConfig(
  raw?: Partial<CapitalGuardianConfig> | null
): CapitalGuardianConfig {
  const def = DEFAULT_CAPITAL_GUARDIAN_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCapitalGuardianConfig(def);
  }

  const levelBonusMin = clampInt(raw.levelBonusMin, def.levelBonusMin, 0);
  const levelBonusMax = Math.max(
    levelBonusMin,
    clampInt(raw.levelBonusMax, def.levelBonusMax, 0)
  );

  const rawMulti = raw.multi && typeof raw.multi === 'object' ? raw.multi : undefined;
  const rawFrenzy = raw.frenzy && typeof raw.frenzy === 'object' ? raw.frenzy : undefined;
  const rawOverlordById = new Map<CapitalGuardianOverlordModeId, Partial<CapitalGuardianOverlordStepConfig>>();
  if (Array.isArray(raw.overlord)) {
    for (const step of raw.overlord) {
      if (!step || typeof step !== 'object') continue;
      if (OVERLORD_MODE_IDS.includes(step.id as CapitalGuardianOverlordModeId)) {
        rawOverlordById.set(step.id as CapitalGuardianOverlordModeId, step);
      }
    }
  }

  const overlord: CapitalGuardianOverlordStepConfig[] = DEFAULT_CAPITAL_GUARDIAN_OVERLORD_STEPS.map(
    (base) => {
      const ov = rawOverlordById.get(base.id);
      const step: CapitalGuardianOverlordStepConfig = {
        id: base.id,
        nameVi:
          typeof ov?.nameVi === 'string' && ov.nameVi.trim().length > 0
            ? ov.nameVi.trim()
            : base.nameVi,
        belowHpPct: clampPct(ov?.belowHpPct, base.belowHpPct),
        atkPct: clampNum(ov?.atkPct, base.atkPct, 0),
        evaPct: clampPct(ov?.evaPct, base.evaPct),
      };
      if (base.defPct !== undefined || ov?.defPct !== undefined) {
        step.defPct = clampNum(ov?.defPct, base.defPct ?? 0, 0);
      }
      if (base.critPct !== undefined || ov?.critPct !== undefined) {
        step.critPct = clampPct(ov?.critPct, base.critPct ?? 0);
      }
      if (base.critDmgPct !== undefined || ov?.critDmgPct !== undefined) {
        step.critDmgPct = clampNum(ov?.critDmgPct, base.critDmgPct ?? 0, 0);
      }
      return step;
    }
  );

  const rawModeTexts =
    raw.modeTexts && typeof raw.modeTexts === 'object' ? raw.modeTexts : undefined;
  const sanitizeModeText = (
    id: CapitalGuardianOverlordModeId
  ): CapitalGuardianModeText => {
    const base = def.modeTexts[id];
    const oldDefault = OLD_CAPITAL_GUARDIAN_MODE_TEXTS[id];
    const src = rawModeTexts?.[id];
    const viTrim = typeof src?.vi === 'string' ? src.vi.trim() : '';
    const enTrim = typeof src?.en === 'string' ? src.en.trim() : '';
    return {
      vi: viTrim.length > 0 && viTrim !== oldDefault.vi ? viTrim : base.vi,
      en: enTrim.length > 0 && enTrim !== oldDefault.en ? enTrim : base.en,
    };
  };

  const rawReward = raw.reward && typeof raw.reward === 'object' ? raw.reward : undefined;
  const rawCurrency =
    rawReward?.currency && typeof rawReward.currency === 'object'
      ? rawReward.currency
      : undefined;
  const rawCards =
    rawReward?.cards && typeof rawReward.cards === 'object'
      ? rawReward.cards
      : undefined;
  const rawSkillRolls =
    rawReward?.skillRolls && typeof rawReward.skillRolls === 'object'
      ? rawReward.skillRolls
      : undefined;
  const rawBoxes =
    rawReward?.boxes && typeof rawReward.boxes === 'object'
      ? rawReward.boxes
      : undefined;

  const boxList: CapitalGuardianRewardBoxEntry[] = Array.isArray(rawBoxes?.list)
    ? rawBoxes.list
        .filter(
          (entry): entry is CapitalGuardianRewardBoxEntry =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            entry.id.trim().length > 0
        )
        .map((entry) => ({
          id: entry.id.trim(),
          amount: clampInt(entry.amount, 0, 0),
        }))
    : def.reward.boxes.list.map((b) => ({ ...b }));

  const cardsTier: 'highest' | number =
    rawCards?.tier === 'highest'
      ? 'highest'
      : typeof rawCards?.tier === 'number' && Number.isFinite(rawCards.tier)
      ? Math.max(0, Math.floor(rawCards.tier))
      : def.reward.cards.tier;

  return {
    switchOn: raw.switchOn !== undefined ? Boolean(raw.switchOn) : def.switchOn,
    appearBelowPct: clampPct(raw.appearBelowPct, def.appearBelowPct),
    withdrawAtPct: clampPct(raw.withdrawAtPct, def.withdrawAtPct),
    levelBonusMin,
    levelBonusMax,
    levelBonusCapital: clampInt(raw.levelBonusCapital, def.levelBonusCapital, 0),
    hpMult: clampNum(raw.hpMult, def.hpMult, 0.01),
    shieldMult: clampNum(raw.shieldMult, def.shieldMult, 0.01),
    atkMult: clampNum(raw.atkMult, def.atkMult, 0.01),
    repairPctPerMonth: clampPct(raw.repairPctPerMonth, def.repairPctPerMonth),
    rebuildMonths: clampInt(raw.rebuildMonths, def.rebuildMonths, 1),
    rebuildMaxCutPct: clampPct(raw.rebuildMaxCutPct, def.rebuildMaxCutPct),
    multi: {
      maxTargets: clampInt(rawMulti?.maxTargets, def.multi.maxTargets, 1),
      minSharePct: clampPct(rawMulti?.minSharePct, def.multi.minSharePct),
    },
    frenzy: {
      startRound: clampInt(rawFrenzy?.startRound, def.frenzy.startRound, 1),
      firstPct: clampNum(rawFrenzy?.firstPct, def.frenzy.firstPct, 0),
      everyRounds: clampInt(rawFrenzy?.everyRounds, def.frenzy.everyRounds, 1),
      perStackPct: clampNum(rawFrenzy?.perStackPct, def.frenzy.perStackPct, 0),
      maxStacks: clampInt(rawFrenzy?.maxStacks, def.frenzy.maxStacks, 0),
    },
    overlord,
    modeTexts: {
      silver: sanitizeModeText('silver'),
      golden: sanitizeModeText('golden'),
      god: sanitizeModeText('god'),
    },
    reward: {
      currency: {
        cr: clampInt(rawCurrency?.cr, def.reward.currency.cr, 0),
        wp: clampInt(rawCurrency?.wp, def.reward.currency.wp, 0),
        finalMultiple: clampNum(
          rawCurrency?.finalMultiple,
          def.reward.currency.finalMultiple,
          0
        ),
      },
      cards: {
        expCards: clampInt(rawCards?.expCards, def.reward.cards.expCards, 0),
        creditCards: clampInt(rawCards?.creditCards, def.reward.cards.creditCards, 0),
        wpCards: clampInt(rawCards?.wpCards, def.reward.cards.wpCards, 0),
        tier: cardsTier,
        finalMultiple: clampNum(
          rawCards?.finalMultiple,
          def.reward.cards.finalMultiple,
          0
        ),
      },
      skillRolls: {
        rolls: clampInt(rawSkillRolls?.rolls, def.reward.skillRolls.rolls, 0),
        chancePct: clampPct(rawSkillRolls?.chancePct, def.reward.skillRolls.chancePct),
        finalMultiple: clampNum(
          rawSkillRolls?.finalMultiple,
          def.reward.skillRolls.finalMultiple,
          0
        ),
      },
      boxes: {
        finalMultiple: clampNum(
          rawBoxes?.finalMultiple,
          def.reward.boxes.finalMultiple,
          0
        ),
        list: boxList,
      },
    },
  };
}

export function sanitizePilotCapitalGuardians(
  raw: unknown
): Record<string, PilotCapitalGuardianState> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const clean: Record<string, PilotCapitalGuardianState> = {};
  let hasAny = false;
  for (const [sectorId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!sectorId || !entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const obj = entry as Record<string, unknown>;
    const hp =
      typeof obj.hp === 'number' && Number.isFinite(obj.hp)
        ? Math.max(0, Math.round(obj.hp))
        : 0;
    const shield =
      typeof obj.shield === 'number' && Number.isFinite(obj.shield)
        ? Math.max(0, Math.round(obj.shield))
        : 0;
    const maxHp =
      typeof obj.maxHp === 'number' && Number.isFinite(obj.maxHp) && obj.maxHp > 0
        ? Math.round(obj.maxHp)
        : undefined;
    const maxShield =
      typeof obj.maxShield === 'number' &&
      Number.isFinite(obj.maxShield) &&
      obj.maxShield > 0
        ? Math.round(obj.maxShield)
        : undefined;
    const present = Boolean(obj.present);
    const rebuildUntilMonth =
      typeof obj.rebuildUntilMonth === 'number' &&
      Number.isFinite(obj.rebuildUntilMonth) &&
      obj.rebuildUntilMonth > 0
        ? Math.floor(obj.rebuildUntilMonth)
        : undefined;
    clean[sectorId] = {
      hp,
      shield,
      ...(maxHp !== undefined ? { maxHp } : {}),
      ...(maxShield !== undefined ? { maxShield } : {}),
      present,
      ...(rebuildUntilMonth !== undefined ? { rebuildUntilMonth } : {}),
    };
    hasAny = true;
  }
  return hasAny ? clean : undefined;
}

// ---------------------------------------------------------------------------
// ITEM 2: Presence, Level & Name Helpers
// ---------------------------------------------------------------------------

export function getPilotCampaignMonth(pilot: Pick<PilotAccount, 'campaignMonth'>): number {
  return Math.max(1, Math.floor(pilot.campaignMonth || 1));
}

export function isCapitalGuardianRebuilding(
  state: PilotCapitalGuardianState | null | undefined,
  currentMonth: number
): boolean {
  if (!state || state.rebuildUntilMonth === undefined) return false;
  return currentMonth < state.rebuildUntilMonth;
}

export interface CapitalGuardianIntelView {
  visible: boolean;
  rebuilding: boolean;
  rebuildingLabel: string | null;
}

/**
 * TOP SECRET visibility rules for a capital guardian:
 * - The opposing faction NEVER sees guardian status or rebuild status at any intel level.
 * - Own faction sees "Đang đóng mới" ONLY in Admin when showAdditionalInfo is on.
 */
export function getCapitalGuardianIntelVisibility(
  pilot: PilotAccount,
  sectorId: string,
  viewerSide: CombatSide,
  adminConfig?: Partial<AdminConfig> | null
): CapitalGuardianIntelView {
  const sector = getMapNodes().find((n) => n.id === sectorId);
  if (!sector || sector.baseType !== 'capital') {
    return { visible: false, rebuilding: false, rebuildingLabel: null };
  }
  const holderFaction = getSectorFaction(pilot, sectorId);
  const holderSide: CombatSide = holderFaction === 'allied' ? 'ally' : 'enemy';
  if (viewerSide !== holderSide) {
    return { visible: false, rebuilding: false, rebuildingLabel: null };
  }
  const state = pilot.capitalGuardians?.[sectorId];
  const rebuilding = isCapitalGuardianRebuilding(state, getPilotCampaignMonth(pilot));
  const showAdminInfo = Boolean(adminConfig?.ui?.showAdditionalInfo);
  if (rebuilding) {
    return {
      visible: showAdminInfo,
      rebuilding: true,
      rebuildingLabel: showAdminInfo ? 'Đang đóng mới' : null,
    };
  }
  return {
    visible: Boolean(state?.present),
    rebuilding: false,
    rebuildingLabel: null,
  };
}

export interface EvaluateCapitalGuardianPresenceInput {
  pilot: PilotAccount;
  sector: SectorDefinition | null | undefined;
  kind: BattleKind;
  sourceId?: string | null;
  adminConfig?: Partial<AdminConfig> | null;
}

export interface EvaluateCapitalGuardianPresenceResult {
  shouldSpawn: boolean;
  withdrawn: boolean;
  rebuilding: boolean;
  holderSide: CombatSide;
  avgPct: number;
  stored: PilotCapitalGuardianState | null;
  cfg: CapitalGuardianConfig;
}

export function evaluateCapitalGuardianPresence(
  input: EvaluateCapitalGuardianPresenceInput
): EvaluateCapitalGuardianPresenceResult {
  const cfg = sanitizeCapitalGuardianConfig(input.adminConfig?.capitalGuardian);
  const empty = (holderSide: CombatSide = 'enemy'): EvaluateCapitalGuardianPresenceResult => ({
    shouldSpawn: false,
    withdrawn: false,
    rebuilding: false,
    holderSide,
    avgPct: 100,
    stored: null,
    cfg,
  });

  if (!cfg.switchOn) return empty();
  const sector = input.sector;
  if (!sector || sector.baseType !== 'capital') return empty();
  if (input.kind !== 'assault' && input.kind !== 'defend') return empty();
  if (isPirateIncidentId(input.sourceId)) return empty();

  const holderFaction = getSectorFaction(input.pilot, sector.id);
  const holderSide: CombatSide = holderFaction === 'allied' ? 'ally' : 'enemy';

  const baseState = input.pilot.baseStates?.[sector.id];
  const siege = getBaseSiege(
    baseState,
    sector.baseType,
    input.adminConfig?.baseSiege,
    input.adminConfig?.baseLife,
    input.adminConfig?.baseTypes,
    sector.baseTypeVariant
  );
  const { hpPct, shieldPct } = getSiegePct(siege);
  const avgPct = (hpPct + shieldPct) / 2;

  const stored = input.pilot.capitalGuardians?.[sector.id] ?? null;
  const nowMonth = getPilotCampaignMonth(input.pilot);
  const rebuilding = isCapitalGuardianRebuilding(stored, nowMonth);

  if (rebuilding) {
    return {
      shouldSpawn: false,
      withdrawn: false,
      rebuilding: true,
      holderSide,
      avgPct,
      stored,
      cfg,
    };
  }

  if (avgPct >= cfg.withdrawAtPct) {
    return {
      shouldSpawn: false,
      withdrawn: true,
      rebuilding: false,
      holderSide,
      avgPct,
      stored,
      cfg,
    };
  }

  const triggered =
    avgPct < cfg.appearBelowPct || (Boolean(stored?.present) && avgPct < cfg.withdrawAtPct);

  return {
    shouldSpawn: triggered,
    withdrawn: false,
    rebuilding: false,
    holderSide,
    avgPct,
    stored,
    cfg,
  };
}

export function computeCapitalGuardianLevel(
  fieldUnits: readonly Pick<CombatUnit, 'level'>[],
  cfg: CapitalGuardianConfig,
  rng: () => number = Math.random
): number {
  let highest = 1;
  for (const u of fieldUnits) {
    if (typeof u.level === 'number' && Number.isFinite(u.level) && u.level > highest) {
      highest = Math.floor(u.level);
    }
  }
  const minB = Math.max(0, Math.floor(cfg.levelBonusMin));
  const maxB = Math.max(minB, Math.floor(cfg.levelBonusMax));
  const span = maxB - minB + 1;
  const roll = Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
  const randomBonus = minB + roll;
  const capBonus = Math.max(0, Math.floor(cfg.levelBonusCapital));
  return Math.max(1, highest + randomBonus + capBonus);
}

export function extractGuardianNationName(
  actorName?: string | null
): string | null {
  if (!actorName) return null;
  const trimmed = actorName.trim();
  const match = /^\[?(?:Thủ hộ|Guardian(?:\s+of)?)\s+([^\]]+)\]?$/i.exec(
    trimmed
  );
  if (!match) return null;
  const extracted = match[1].trim();
  return extracted.length > 0 ? extracted : null;
}

export function formatGuardianModeText(
  template: string,
  lang: Language,
  nationName?: string | null
): string {
  const fallback = lang === 'en' ? 'the nation' : 'quốc gia';
  const resolved =
    nationName && nationName.trim().length > 0 ? nationName.trim() : fallback;
  return template.replace(/\{nation\}/g, resolved);
}

export function getCapitalGuardianUnitName(
  holderSide: CombatSide,
  pilot?: PilotAccount | null,
  adminConfig?: Partial<AdminConfig> | null
): string {
  const nationName =
    holderSide === 'ally'
      ? getAlliedNationName('vi')
      : getEnemyNationName(pilot ?? null, adminConfig?.mapPack, getActiveMap());
  return `[Thủ hộ ${nationName}]`;
}

// ---------------------------------------------------------------------------
// ITEM 3: Skills — Đa mục tiêu, Cuồng bạo, OVER LORD
// ---------------------------------------------------------------------------

/**
 * Đa mục tiêu: N-th attack of the battle hits min(N, maxTargets) random living enemies.
 */
export function pickGuardianMultiTargets(
  livingEnemies: readonly CombatUnit[],
  attackNumber: number,
  cfg: CapitalGuardianConfig,
  rng: () => number = Math.random
): CombatUnit[] {
  const pool = livingEnemies.filter((u) => u.alive);
  if (pool.length === 0) return [];
  const desired = Math.max(
    1,
    Math.min(Math.max(1, Math.floor(attackNumber)), Math.max(1, cfg.multi.maxTargets))
  );
  if (pool.length <= desired) {
    return [...pool];
  }
  const copy = [...pool];
  // Partial Fisher-Yates shuffle to select `desired` unique random living enemies
  for (let i = 0; i < desired; i++) {
    const remaining = copy.length - i;
    const j = i + Math.min(remaining - 1, Math.max(0, Math.floor(rng() * remaining)));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, desired);
}

/**
 * Each target receives max(total / targets, total * minSharePct / 100).
 */
export function computeGuardianPerTargetPower(
  totalPower: number,
  targetCount: number,
  cfg: CapitalGuardianConfig
): number {
  const count = Math.max(1, Math.floor(targetCount));
  const minShare = Math.max(0, cfg.multi.minSharePct) / 100;
  return Math.max(totalPower / count, totalPower * minShare);
}

/**
 * Cuồng bạo: from round startRound +firstPct% ATK, +1 stack every everyRounds (+perStackPct each), max maxStacks.
 * Example (defaults): round 10 = +50%, round 15 = +60%, round 55 = +140% (10 stacks capped).
 */
export function getGuardianFrenzyAtkPct(
  round: number,
  cfg: CapitalGuardianConfig
): number {
  if (!cfg.switchOn) return 0;
  const f = cfg.frenzy;
  if (round < f.startRound || f.maxStacks <= 0) return 0;
  const step = Math.max(1, f.everyRounds);
  const rawStacks = 1 + Math.floor((round - f.startRound) / step);
  const stacks = Math.min(f.maxStacks, Math.max(1, rawStacks));
  return f.firstPct + (stacks - 1) * f.perStackPct;
}

export interface GuardianOverlordBonuses {
  mode: CapitalGuardianOverlordModeId | null;
  step: CapitalGuardianOverlordStepConfig | null;
  atkPct: number;
  evaPct: number;
  defPct: number;
  critPct: number;
  critDmgPct: number;
}

const ZERO_OVERLORD_BONUSES: GuardianOverlordBonuses = {
  mode: null,
  step: null,
  atkPct: 0,
  evaPct: 0,
  defPct: 0,
  critPct: 0,
  critDmgPct: 0,
};

/**
 * OVER LORD: lowest belowHpPct threshold that the guardian's current HP% is strictly under.
 * Each mode replaces the previous; if healed above all thresholds -> null.
 */
export function getGuardianOverlordStep(
  unit: Pick<CombatUnit, 'isGuardian' | 'alive' | 'hp' | 'derived'>,
  cfg: CapitalGuardianConfig
): CapitalGuardianOverlordStepConfig | null {
  if (!cfg.switchOn || !unit.isGuardian || !unit.alive) return null;
  const maxHp = Math.max(1, unit.derived.maxHp);
  const hpPct = (Math.max(0, unit.hp) / maxHp) * 100;
  let chosen: CapitalGuardianOverlordStepConfig | null = null;
  for (const step of cfg.overlord) {
    if (hpPct < step.belowHpPct) {
      if (!chosen || step.belowHpPct < chosen.belowHpPct) {
        chosen = step;
      }
    }
  }
  return chosen;
}

export function getGuardianOverlordBonuses(
  unit: Pick<CombatUnit, 'isGuardian' | 'alive' | 'hp' | 'derived'>,
  cfg: CapitalGuardianConfig
): GuardianOverlordBonuses {
  const step = getGuardianOverlordStep(unit, cfg);
  if (!step) return ZERO_OVERLORD_BONUSES;
  return {
    mode: step.id,
    step,
    atkPct: step.atkPct ?? 0,
    evaPct: step.evaPct ?? 0,
    defPct: step.defPct ?? 0,
    critPct: step.critPct ?? 0,
    critDmgPct: step.critDmgPct ?? 0,
  };
}

export function syncGuardianOverlordModes(
  units: CombatUnit[],
  round: number,
  adminConfig?: Partial<AdminConfig> | null
): { units: CombatUnit[]; logs: CombatLogEntry[] } {
  const cfg = sanitizeCapitalGuardianConfig(adminConfig?.capitalGuardian);
  if (!cfg.switchOn) return { units, logs: [] };

  let changed = false;
  const logs: CombatLogEntry[] = [];
  const nextUnits = units.map((unit) => {
    if (!unit.isGuardian) return unit;
    const step = getGuardianOverlordStep(unit, cfg);
    const nextMode: CapitalGuardianOverlordModeId | null = step ? step.id : null;
    const prevMode: CapitalGuardianOverlordModeId | null = unit.guardianOverlordMode ?? null;
    if (nextMode === prevMode) return unit;
    changed = true;
    if (nextMode !== null && step) {
      const modeText = cfg.modeTexts[nextMode];
      const nationName = extractGuardianNationName(unit.name);
      const alliedVi = getAlliedNationName('vi');
      const nationNameEn =
        unit.side === 'ally' && nationName === alliedVi
          ? getAlliedNationName('en')
          : nationName;
      logs.push({
        id: `guardian_overlord_${unit.id}_${nextMode}_r${round}_${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        round,
        actorName: unit.name,
        actorSide: unit.side,
        tag: 'SYSTEM',
        templateKey: 'log.guardianOverlordMode',
        params: {
          actorName: unit.name,
          modeName: step.nameVi,
          modeTextVi: formatGuardianModeText(modeText.vi, 'vi', nationName),
          modeTextEn: formatGuardianModeText(modeText.en, 'en', nationNameEn),
        },
      });
    }
    return {
      ...unit,
      guardianOverlordMode: nextMode,
    };
  });

  return {
    units: changed ? nextUnits : units,
    logs,
  };
}

// ---------------------------------------------------------------------------
// ITEM 5: Reward Grant
// ---------------------------------------------------------------------------

export function getHighestExpBuffCardId(tierPref: 'highest' | number = 'highest'): string | null {
  const expCards = BUFF_CARD_LIST.filter((c) => c.kind === 'exp');
  if (expCards.length === 0) return null;
  if (typeof tierPref === 'number' && Number.isFinite(tierPref)) {
    const exact = expCards.find((c) => c.tier === Math.floor(tierPref));
    if (exact) return exact.id;
  }
  let best = expCards[0];
  for (const c of expCards) {
    if (c.tier > best.tier) best = c;
  }
  return getBuffCardId('exp', best.tier);
}

export function getHighestCreditVoucherId(
  adminConfig?: Partial<AdminConfig> | null
): string | null {
  const all = getAllVouchers(adminConfig as AdminConfig | null | undefined);
  const creditVouchers = all.filter((v) => v.kind === 'credit');
  if (creditVouchers.length === 0) return null;
  let best = creditVouchers[0];
  for (const v of creditVouchers) {
    if (v.value > best.value) best = v;
  }
  return best.id;
}

export interface GuardianRewardGrantSummary {
  cr: number;
  wp: number;
  expCardId: string | null;
  expCards: number;
  creditVoucherId: string | null;
  creditCards: number;
  wpCardId?: string | null;
  wpCards?: number;
  skillRollsTotal: number;
  skillChestsActive: number;
  skillChestsPassive: number;
  boxes?: Array<{ id: string; qty: number }>;
}

export interface GrantGuardianRewardResult {
  pilot: PilotAccount;
  granted: GuardianRewardGrantSummary;
  skippedNames: string[];
  logs: string[];
  logEntries: CombatLogEntry[];
}

function isCapitalGuardianConfig(
  cfg: CapitalGuardianConfig | CapitalGuardianRewardConfig | null | undefined
): cfg is CapitalGuardianConfig {
  return Boolean(cfg && typeof cfg === 'object' && 'reward' in cfg);
}

/**
 * Grants the capital guardian kill reward through existing item registries.
 * - Currency: CR + WP scaled by finalMultiple (or multiplierOverride).
 * - EXP card: buff card kind 'exp' at highest tier (via grantBuffCardToPilot).
 * - Credit card: highest credit voucher (stored in pilot.ownedVouchers).
 * - Skill rolls: each roll has chancePct% to grant 1 skill card chest via grantSkillCardChest (random active/passive).
 * - Missing items (WP card, boxes.list not yet in registries): skipped safely with ONE combined log line.
 */
export function grantGuardianReward(
  pilot: PilotAccount,
  cfg?: CapitalGuardianConfig | CapitalGuardianRewardConfig | null,
  multiplierOverride?: number,
  rng: () => number = Math.random,
  adminConfig?: Partial<AdminConfig> | null
): GrantGuardianRewardResult {
  const rewardCfg: CapitalGuardianRewardConfig = isCapitalGuardianConfig(cfg)
    ? sanitizeCapitalGuardianConfig(cfg).reward
    : cfg && typeof cfg === 'object'
    ? sanitizeCapitalGuardianConfig({ reward: cfg }).reward
    : DEFAULT_CAPITAL_GUARDIAN_CONFIG.reward;

  const overrideMult =
    typeof multiplierOverride === 'number' && Number.isFinite(multiplierOverride)
      ? Math.max(0, multiplierOverride)
      : undefined;

  const multFor = (sectionMult: number): number =>
    overrideMult !== undefined ? overrideMult : Math.max(0, sectionMult);

  let nextPilot: PilotAccount = { ...pilot };
  const skippedNames: string[] = [];

  // 1. Currency (CR + WP)
  const currencyMult = multFor(rewardCfg.currency.finalMultiple);
  const crGranted = Math.max(0, Math.round(rewardCfg.currency.cr * currencyMult));
  const wpGranted = Math.max(0, Math.round(rewardCfg.currency.wp * currencyMult));
  if (crGranted > 0 || wpGranted > 0) {
    nextPilot = {
      ...nextPilot,
      credits: Math.max(0, (nextPilot.credits ?? 0) + crGranted),
      warPoints: Math.max(0, (nextPilot.warPoints ?? 0) + wpGranted),
    };
  }

  // 2. Cards (EXP buff card, Credit voucher, WP card [missing])
  const cardsMult = multFor(rewardCfg.cards.finalMultiple);
  const expQty = Math.max(0, Math.round(rewardCfg.cards.expCards * cardsMult));
  const creditQty = Math.max(0, Math.round(rewardCfg.cards.creditCards * cardsMult));
  const wpCardQty = Math.max(0, Math.round(rewardCfg.cards.wpCards * cardsMult));

  const expCardId = getHighestExpBuffCardId(rewardCfg.cards.tier);
  let expGranted = 0;
  if (expQty > 0 && expCardId) {
    nextPilot = grantBuffCardToPilot(nextPilot, expCardId, expQty);
    expGranted = expQty;
  } else if (expQty > 0) {
    skippedNames.push('Thẻ EXP');
  }

  const creditVoucherId = getHighestCreditVoucherId(adminConfig);
  let creditGranted = 0;
  if (creditQty > 0 && creditVoucherId) {
    const owned = sanitizeOwnedVouchers(
      nextPilot.vouchers,
      adminConfig as AdminConfig | null | undefined
    );
    nextPilot = {
      ...nextPilot,
      vouchers: {
        ...owned,
        [creditVoucherId]: (owned[creditVoucherId] ?? 0) + creditQty,
      },
    };
    creditGranted = creditQty;
  } else if (creditQty > 0) {
    skippedNames.push('Thẻ Credit');
  }

  // WP card (Thẻ chiến công at configured tier, default T5)
  const wpCardTier =
    rewardCfg.cards.tier === 'highest'
      ? 5
      : Math.max(1, Math.min(5, Math.round(rewardCfg.cards.tier || 5)));
  const wpCardValue = getCardTierValue('wp', wpCardTier, adminConfig?.cardTiers);
  const wpCardId = makeCardId('wp', wpCardValue);
  let wpCardsGranted = 0;
  if (wpCardQty > 0) {
    nextPilot = {
      ...nextPilot,
      cards: addOwnedCard(nextPilot.cards ?? {}, wpCardId, wpCardQty),
    };
    wpCardsGranted = wpCardQty;
  }

  // 3. Skill card chest rolls
  const skillMult = multFor(rewardCfg.skillRolls.finalMultiple);
  const rollsTotal = Math.max(0, Math.round(rewardCfg.skillRolls.rolls * skillMult));
  const chance = Math.max(0, Math.min(100, rewardCfg.skillRolls.chancePct)) / 100;
  let skillChestsActive = 0;
  let skillChestsPassive = 0;
  let nextConsumables = [...(nextPilot.consumables ?? [])];
  for (let i = 0; i < rollsTotal; i++) {
    if (rng() < chance) {
      const kind = rng() < 0.5 ? 'active' : 'passive';
      nextConsumables = grantSkillCardChest(
        nextConsumables,
        kind,
        1,
        getSupplyStackCap(adminConfig)
      );
      if (kind === 'active') skillChestsActive += 1;
      else skillChestsPassive += 1;
    }
  }

  // 4. Mythic boxes via mysteryBoxes registry (skip only unknown or disabled ids)
  const boxesMult = multFor(rewardCfg.boxes.finalMultiple);
  const boxCfg = sanitizeMysteryBoxesConfig(adminConfig?.mysteryBoxes);
  const grantedBoxes: Array<{ id: string; qty: number }> = [];
  for (const box of rewardCfg.boxes.list) {
    const boxQty = Math.max(0, Math.round(box.amount * boxesMult));
    if (boxQty <= 0) continue;
    const row = boxCfg.rows.find((r) => r.id === box.id);
    if (boxCfg.enabled && row && row.enabled) {
      const grantRes = grantMysteryBox(nextConsumables, row.id, boxQty);
      nextConsumables = grantRes.consumables;
      if (grantRes.added > 0) {
        grantedBoxes.push({ id: row.id, qty: grantRes.added });
      }
    } else {
      const label = GUARDIAN_REWARD_BOX_LABELS_VI[box.id] ?? box.id;
      skippedNames.push(label);
    }
  }

  if (
    skillChestsActive > 0 ||
    skillChestsPassive > 0 ||
    grantedBoxes.length > 0
  ) {
    nextPilot = {
      ...nextPilot,
      consumables: nextConsumables,
    };
  }

  const logs: string[] = [];
  const logEntries: CombatLogEntry[] = [];
  if (skippedNames.length > 0) {
    const joined = skippedNames.join(', ');
    const msg = `Phần thưởng ${joined} chưa có trong game — bỏ qua`;
    logs.push(msg);
    logEntries.push({
      id: `guardian_reward_skip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      round: 0,
      actorName: 'SYSTEM',
      actorSide: 'ally',
      tag: 'SYSTEM',
      templateKey: 'log.guardianRewardSkipped',
      params: {
        itemName: joined,
      },
    });
  }

  return {
    pilot: nextPilot,
    granted: {
      cr: crGranted,
      wp: wpGranted,
      expCardId,
      expCards: expGranted,
      creditVoucherId,
      creditCards: creditGranted,
      wpCardId: wpCardsGranted > 0 ? wpCardId : null,
      wpCards: wpCardsGranted,
      skillRollsTotal: rollsTotal,
      skillChestsActive,
      skillChestsPassive,
      boxes: grantedBoxes,
    },
    skippedNames,
    logs,
    logEntries,
  };
}

// ---------------------------------------------------------------------------
// ITEM 4: Monthly Repair / Silent Rebuild & Post-Battle Persistence
// ---------------------------------------------------------------------------

/**
 * Called on world month tick:
 * - If rebuilding and nextMonth >= rebuildUntilMonth: silently finish rebuild (TOP SECRET: zero news).
 * - If not rebuilding and below maxHp/maxShield: repair +repairPctPerMonth% of maxHp & maxShield (capital bonus hook = 0 now).
 */
export function tickCapitalGuardiansForMonth(
  pilot: PilotAccount,
  nextMonth: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const existing = pilot.capitalGuardians;
  if (!existing) return pilot;
  const cfg = sanitizeCapitalGuardianConfig(adminConfig?.capitalGuardian);
  const repairPct = Math.max(0, cfg.repairPctPerMonth);
  let changed = false;
  const nextMap: Record<string, PilotCapitalGuardianState> = { ...existing };

  for (const [sectorId, entry] of Object.entries(existing)) {
    if (!entry) continue;
    if (entry.rebuildUntilMonth !== undefined) {
      if (nextMonth >= entry.rebuildUntilMonth) {
        const restoredMaxHp = entry.maxHp ?? 0;
        const restoredMaxShield = entry.maxShield ?? 0;
        nextMap[sectorId] = {
          hp: restoredMaxHp,
          shield: restoredMaxShield,
          ...(entry.maxHp !== undefined ? { maxHp: entry.maxHp } : {}),
          ...(entry.maxShield !== undefined ? { maxShield: entry.maxShield } : {}),
          present: false,
        };
        changed = true;
      }
      continue;
    }

    if (repairPct <= 0) continue;
    const maxHp = entry.maxHp;
    const maxShield = entry.maxShield;
    if (
      (maxHp === undefined || entry.hp >= maxHp) &&
      (maxShield === undefined || entry.shield >= maxShield)
    ) {
      continue;
    }

    const nextHp =
      maxHp !== undefined
        ? Math.min(maxHp, Math.round(entry.hp + (maxHp * repairPct) / 100))
        : entry.hp;
    const nextShield =
      maxShield !== undefined
        ? Math.min(maxShield, Math.round(entry.shield + (maxShield * repairPct) / 100))
        : entry.shield;

    if (nextHp !== entry.hp || nextShield !== entry.shield) {
      nextMap[sectorId] = {
        ...entry,
        hp: nextHp,
        shield: nextShield,
      };
      changed = true;
    }
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    capitalGuardians: nextMap,
  };
}

export interface PostBattleGuardianResult {
  pilot: PilotAccount;
  enemyGuardianKilled: boolean;
  rewardResult: GrantGuardianRewardResult | null;
  newsEntry: WorldNewsEntry | null;
}

/**
 * Persists capital guardian HP/shield/presence/rebuild after a capital battle,
 * and if the player's side destroyed an enemy guardian, grants kill reward & appends ONE public world news entry.
 */
export function applyPostBattleCapitalGuardianState(
  pilot: PilotAccount,
  battle: Pick<BattleState, 'sectorId' | 'kind' | 'units' | 'sourceId'>,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): PostBattleGuardianResult {
  const sector = getMapNodes().find((n) => n.id === battle.sectorId);
  if (!sector || sector.baseType !== 'capital') {
    return { pilot, enemyGuardianKilled: false, rewardResult: null, newsEntry: null };
  }
  if (battle.kind !== 'assault' && battle.kind !== 'defend') {
    return { pilot, enemyGuardianKilled: false, rewardResult: null, newsEntry: null };
  }
  if (isPirateIncidentId(battle.sourceId)) {
    return { pilot, enemyGuardianKilled: false, rewardResult: null, newsEntry: null };
  }

  const cfg = sanitizeCapitalGuardianConfig(adminConfig?.capitalGuardian);
  const guardianUnit = battle.units.find((u) => u.isGuardian);
  const existingMap = { ...(pilot.capitalGuardians ?? {}) };
  const prevState = existingMap[sector.id];

  // Check if capital recovered above withdrawAtPct -> withdraw silently
  const baseState = pilot.baseStates?.[sector.id];
  const siege = getBaseSiege(
    baseState,
    sector.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    sector.baseTypeVariant
  );
  const { hpPct: postHpPct, shieldPct: postShieldPct } = getSiegePct(siege);
  const avgPct = (postHpPct + postShieldPct) / 2;

  if (!guardianUnit) {
    if (prevState && prevState.present && avgPct >= cfg.withdrawAtPct) {
      existingMap[sector.id] = {
        ...prevState,
        present: false,
      };
      return {
        pilot: { ...pilot, capitalGuardians: existingMap },
        enemyGuardianKilled: false,
        rewardResult: null,
        newsEntry: null,
      };
    }
    return { pilot, enemyGuardianKilled: false, rewardResult: null, newsEntry: null };
  }

  let nextPilot: PilotAccount = pilot;
  let enemyGuardianKilled = false;
  let rewardResult: GrantGuardianRewardResult | null = null;
  let newsEntry: WorldNewsEntry | null = null;

  if (!guardianUnit.alive || guardianUnit.hp <= 0) {
    const nowMonth = getPilotCampaignMonth(pilot);
    const capitalTechCutPct = 0; // hook for future capital tech
    const cutPct = Math.min(cfg.rebuildMaxCutPct, Math.max(0, capitalTechCutPct));
    const rebuildDuration = Math.max(
      1,
      Math.round(cfg.rebuildMonths * (1 - cutPct / 100))
    );
    existingMap[sector.id] = {
      hp: 0,
      shield: 0,
      maxHp: Math.max(1, Math.round(guardianUnit.derived.maxHp)),
      maxShield: Math.max(1, Math.round(guardianUnit.derived.maxShield)),
      present: false,
      rebuildUntilMonth: nowMonth + rebuildDuration,
    };
    nextPilot = {
      ...nextPilot,
      capitalGuardians: existingMap,
    };

    // Player side ("chỉ huy") destroyed an enemy Thủ hộ -> reward + ONE public news
    if (guardianUnit.side === 'enemy') {
      enemyGuardianKilled = true;
      rewardResult = grantGuardianReward(nextPilot, cfg, undefined, rng, adminConfig);
      nextPilot = rewardResult.pilot;

      const worldDay = Math.max(0, Math.floor(nextPilot.worldClock?.worldDay ?? 0));
      const enemyNationName = getEnemyNationName(
        nextPilot,
        adminConfig?.mapPack,
        getActiveMap()
      );
      newsEntry = {
        day: worldDay,
        kind: 'guardian_killed',
        sectorId: sector.id,
        params: {
          nationVi: enemyNationName,
          nationEn: enemyNationName,
          capitalName: sector.name,
        },
      };
      const newsCap =
        typeof adminConfig?.baseLife?.newsSize === 'number' &&
        Number.isFinite(adminConfig.baseLife.newsSize)
          ? Math.max(0, Math.floor(adminConfig.baseLife.newsSize))
          : 50;
      const mergedNews = [...(nextPilot.worldNews ?? []), newsEntry];
      const trimmedNews =
        newsCap === 0
          ? []
          : mergedNews.length > newsCap
          ? mergedNews.slice(mergedNews.length - newsCap)
          : mergedNews;
      nextPilot = {
        ...nextPilot,
        worldNews: trimmedNews,
      };
    }
  } else {
    existingMap[sector.id] = {
      hp: Math.max(1, Math.round(guardianUnit.hp)),
      shield: Math.max(0, Math.round(guardianUnit.shield)),
      maxHp: Math.max(1, Math.round(guardianUnit.derived.maxHp)),
      maxShield: Math.max(1, Math.round(guardianUnit.derived.maxShield)),
      present: avgPct < cfg.withdrawAtPct,
    };
    nextPilot = {
      ...nextPilot,
      capitalGuardians: existingMap,
    };
  }

  return {
    pilot: nextPilot,
    enemyGuardianKilled,
    rewardResult,
    newsEntry,
  };
}
