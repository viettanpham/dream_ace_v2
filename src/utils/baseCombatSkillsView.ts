import { getBuildingBac } from '../data/baseBuildings';
import {
  getBaseCombatSkillDefsForBuilding,
  getBaseCombatSkillName,
  getSkillNum,
  getSkillNumArr,
  sanitizeBaseCombatSkillsConfig,
} from '../data/baseCombatSkills';
import {
  getBaseCombatSkillTypeMult,
  resolveActiveBaseCombatSkills,
} from '../engine/baseCombatSkills';
import type {
  BaseCombatSkillId,
  BaseCombatSkillsConfig,
  BaseRuntimeState,
  BaseType,
  Language,
} from '../types/game';

function fmt(n: number, lang: Language): string {
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

function fmtPct(n: number, lang: Language): string {
  const rounded = Math.round(n * 10) / 10;
  return `${rounded.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}%`;
}

export function formatBaseSkillEffectNow(
  skillId: BaseCombatSkillId,
  level: number,
  bac: number,
  typeMult: number,
  rawCfg?: Partial<BaseCombatSkillsConfig> | null,
  lang: Language = 'vi'
): string {
  const cfg = sanitizeBaseCombatSkillsConfig(rawCfg);
  const b = Math.max(1, Math.min(5, Math.floor(bac)));
  const L = Math.max(1, Math.floor(level));
  const m = Math.max(0, typeMult);
  const en = lang === 'en';

  switch (skillId) {
    case '#1': {
      const defPct =
        (getSkillNum(cfg, '#1', 'defBasePct') +
          getSkillNum(cfg, '#1', 'defPerTierPct') * (b - 1)) *
        m;
      return en
        ? `Holder DEF +${fmtPct(defPct, lang)}`
        : `DEF phe giữ +${fmtPct(defPct, lang)}`;
    }
    case '#2': {
      const chance = Math.min(
        100,
        (getSkillNum(cfg, '#2', 'chanceBasePct') +
          getSkillNum(cfg, '#2', 'chancePerTierPct') * (b - 1)) *
          m
      );
      const cd = Math.round(getSkillNum(cfg, '#2', 'cooldownRounds'));
      const flat = Math.round(getSkillNum(cfg, '#2', 'flatPerTier') * b * m);
      const pct = getSkillNum(cfg, '#2', 'maxHpPctPerTier') * b * m;
      return en
        ? `Round start ${fmtPct(chance, lang)} (CD ${cd}): all enemies take ${fmt(flat, lang)} + ${fmtPct(pct, lang)} max HP`
        : `Đầu hiệp ${fmtPct(chance, lang)} (hồi ${cd} hiệp): toàn địch chịu ${fmt(flat, lang)} + ${fmtPct(pct, lang)} HP tối đa`;
    }
    case '#3': {
      const every = Math.max(1, Math.round(getSkillNum(cfg, '#3', 'everyRounds')));
      const pct =
        (getSkillNum(cfg, '#3', 'shieldBasePct') +
          getSkillNum(cfg, '#3', 'shieldPerTierPct') * (b - 1) +
          getSkillNum(cfg, '#3', 'shieldPerLevelPct') * Math.max(0, L - 1)) *
        m;
      return en
        ? `Every ${every} rounds: holder shields +${fmtPct(pct, lang)} max`
        : `Mỗi ${every} hiệp: khiên phe giữ +${fmtPct(pct, lang)} tối đa`;
    }
    case '#4': {
      const thresh = getSkillNum(cfg, '#4', 'triggerBelowShieldPct');
      const basePct =
        b >= 4
          ? getSkillNum(cfg, '#4', 'shieldB4Pct')
          : getSkillNum(cfg, '#4', 'shieldB3Pct');
      const pct = basePct * m;
      return en
        ? `Once when total shield < ${fmtPct(thresh, lang)}: shields +${fmtPct(pct, lang)} max`
        : `1 lần khi tổng khiên < ${fmtPct(thresh, lang)}: khiên +${fmtPct(pct, lang)} tối đa`;
    }
    case '#5': {
      const every = Math.max(1, Math.round(getSkillNum(cfg, '#5', 'everyRounds')));
      const chance = Math.min(
        100,
        (getSkillNum(cfg, '#5', 'chanceBasePct') +
          getSkillNum(cfg, '#5', 'chancePerTierPct') * (b - 1)) *
          m
      );
      const pct =
        (getSkillNum(cfg, '#5', 'maxHpBasePct') +
          getSkillNum(cfg, '#5', 'maxHpAboveB2PerTierPct') * Math.max(0, b - 2)) *
        m;
      return en
        ? `Every ${every} rounds (${fmtPct(chance, lang)}): highest-HP enemy takes ${fmtPct(pct, lang)} max HP (pierces shield)`
        : `Mỗi ${every} hiệp (${fmtPct(chance, lang)}): địch HP cao nhất chịu ${fmtPct(pct, lang)} HP tối đa (xuyên khiên)`;
    }
    case '#6': {
      const chance = Math.min(100, getSkillNum(cfg, '#6', 'chancePct') * m);
      const pct = getSkillNum(cfg, '#6', 'dmgTakenPct') * m;
      const dur = Math.max(1, Math.round(getSkillNum(cfg, '#6', 'durationRounds')));
      return en
        ? `On #5 hit (${fmtPct(chance, lang)}): target takes +${fmtPct(pct, lang)} damage for ${dur} rounds`
        : `Khi #5 trúng (${fmtPct(chance, lang)}): mục tiêu nhận +${fmtPct(pct, lang)} sát thương trong ${dur} hiệp`;
    }
    case '#7': {
      const every = Math.max(1, Math.round(getSkillNum(cfg, '#7', 'everyRounds')));
      const chance = Math.min(
        100,
        (getSkillNum(cfg, '#7', 'chanceBasePct') +
          getSkillNum(cfg, '#7', 'chancePerTierPct') * (b - 1)) *
          m
      );
      const pct = getSkillNum(cfg, '#7', 'maxHpPct') * m;
      const flat = Math.round(getSkillNum(cfg, '#7', 'flatPerTier') * b * m);
      return en
        ? `Every ${every} rounds (${fmtPct(chance, lang)}): enemy back row takes ${fmtPct(pct, lang)} max HP + ${fmt(flat, lang)}`
        : `Mỗi ${every} hiệp (${fmtPct(chance, lang)}): hàng sau địch chịu ${fmtPct(pct, lang)} HP tối đa + ${fmt(flat, lang)}`;
    }
    case '#8': {
      const rounds = getSkillNumArr(cfg, '#8', 'tryRounds');
      const pct = getSkillNum(cfg, '#8', 'maxHpPct') * m;
      return en
        ? `Once (rounds ${rounds.join('/')}): all enemies take ${fmtPct(pct, lang)} max HP`
        : `1 lần (hiệp ${rounds.join('/')}): toàn địch chịu ${fmtPct(pct, lang)} HP tối đa`;
    }
    case '#9': {
      const dmgPct = getSkillNum(cfg, '#9', 'dmgVsStealthFastPct') * m;
      const evaMinus = getSkillNum(cfg, '#9', 'enemyEvaMinusPct') * m;
      return en
        ? `Holder +${fmtPct(dmgPct, lang)} dmg vs stealth/fast, enemy EVA -${fmtPct(evaMinus, lang)}`
        : `Phe giữ +${fmtPct(dmgPct, lang)} ST lên địch ẩn/nhanh, né tránh địch -${fmtPct(evaMinus, lang)}`;
    }
    case '#10': {
      const startR = Math.max(1, Math.round(getSkillNum(cfg, '#10', 'startRound')));
      const chance = Math.min(100, getSkillNum(cfg, '#10', 'chancePct') * m);
      const uses = Math.max(1, Math.round(getSkillNum(cfg, '#10', 'maxUses')));
      const cd =
        b >= 5
          ? Math.round(getSkillNum(cfg, '#10', 'cooldownB5'))
          : b === 4
            ? Math.round(getSkillNum(cfg, '#10', 'cooldownB4'))
            : Math.round(getSkillNum(cfg, '#10', 'cooldownB3'));
      const count = Math.max(1, Math.round((b - 2) * m));
      return en
        ? `From round ${startR} (${fmtPct(chance, lang)}, ${uses} uses, CD ${cd}): reveals ${count} stealthed enemies`
        : `Từ hiệp ${startR} (${fmtPct(chance, lang)}, ${uses} lần, hồi ${cd} hiệp): lộ diện ${count} địch ẩn`;
    }
    case '#11': {
      const accMinus =
        (getSkillNum(cfg, '#11', 'enemyAccBaseMinusPct') +
          getSkillNum(cfg, '#11', 'enemyAccPerTierMinusPct') * (b - 1)) *
        m;
      return en
        ? `Enemy ACC -${fmtPct(accMinus, lang)}`
        : `Chính xác địch -${fmtPct(accMinus, lang)}`;
    }
    case '#12': {
      const every = Math.max(1, Math.round(getSkillNum(cfg, '#12', 'everyRounds')));
      const chance = Math.min(100, getSkillNum(cfg, '#12', 'chancePct') * m);
      const turns = Math.max(1, Math.round(getSkillNum(cfg, '#12', 'stunTurns')));
      return en
        ? `Every ${every} rounds (${fmtPct(chance, lang)}): stuns 1 random enemy for ${turns} turn`
        : `Mỗi ${every} hiệp (${fmtPct(chance, lang)}): làm choáng 1 địch ngẫu nhiên ${turns} lượt`;
    }
    case '#13': {
      const pct = getSkillNum(cfg, '#13', 'maxHpPct') * m;
      const flat = Math.round(getSkillNum(cfg, '#13', 'flatPerTier') * b * m);
      const spd = Math.round(getSkillNum(cfg, '#13', 'speedMinusPerTier') * b * m);
      const dur = Math.max(1, Math.round(getSkillNum(cfg, '#13', 'durationRounds')));
      return en
        ? `Once (rounds 1-5): enemy front row takes ${fmtPct(pct, lang)} max HP + ${fmt(flat, lang)}, Speed -${fmt(spd, lang)} (${dur} rounds)`
        : `1 lần (hiệp 1-5): hàng trước địch chịu ${fmtPct(pct, lang)} HP tối đa + ${fmt(flat, lang)}, Tốc độ -${fmt(spd, lang)} (${dur} hiệp)`;
    }
    case '#14': {
      const startR = Math.max(1, Math.round(getSkillNum(cfg, '#14', 'startRound')));
      const chance = Math.min(100, getSkillNum(cfg, '#14', 'chancePct') * m);
      const drones = Math.max(
        1,
        Math.round(getSkillNum(cfg, '#14', `dronesB${b}`) * m)
      );
      const dur = Math.max(1, Math.round(getSkillNum(cfg, '#14', 'durationRounds')));
      const pct = getSkillNum(cfg, '#14', 'maxHpPct') * m;
      const flat = Math.round(getSkillNum(cfg, '#14', 'flatPerTier') * b * m);
      return en
        ? `From round ${startR} (${fmtPct(chance, lang)}, ${b} uses): ${drones} drones for ${dur} rounds (${fmtPct(pct, lang)} max HP + ${fmt(flat, lang)} each)`
        : `Từ hiệp ${startR} (${fmtPct(chance, lang)}, ${b} lần): ${drones} drone trong ${dur} hiệp (${fmtPct(pct, lang)} HP tối đa + ${fmt(flat, lang)}/drone)`;
    }
    case '#15': {
      const startR = Math.max(1, Math.round(getSkillNum(cfg, '#15', 'startRound')));
      const uses = Math.round(
        getSkillNum(cfg, '#15', 'usesBase') +
          getSkillNum(cfg, '#15', 'usesPerTier') * (b - 1)
      );
      const cd =
        b >= 3
          ? Math.round(getSkillNum(cfg, '#15', 'cooldownHighBac'))
          : Math.round(getSkillNum(cfg, '#15', 'cooldownLowBac'));
      const thresh = getSkillNum(cfg, '#15', 'hpBelowPct');
      const pct = getSkillNum(cfg, '#15', 'healMaxHpPct') * m;
      const flat = Math.round(getSkillNum(cfg, '#15', 'healFlatPerTier') * b * m);
      return en
        ? `From round ${startR} (${uses} uses, CD ${cd}): heals lowest GEAR < ${fmtPct(thresh, lang)} HP by ${fmtPct(pct, lang)} + ${fmt(flat, lang)}`
        : `Từ hiệp ${startR} (${uses} lần, hồi ${cd} hiệp): hồi ${fmtPct(pct, lang)} + ${fmt(flat, lang)} HP cho GEAR thấp nhất < ${fmtPct(thresh, lang)}`;
    }
    case '#16': {
      const critPct =
        (getSkillNum(cfg, '#16', 'critBasePct') +
          getSkillNum(cfg, '#16', 'critPerTierPct') * (b - 1)) *
        m;
      return en
        ? `Holder CRIT +${fmtPct(critPct, lang)}`
        : `Chí mạng phe giữ +${fmtPct(critPct, lang)}`;
    }
    case '#17': {
      const every = Math.max(1, Math.round(getSkillNum(cfg, '#17', 'everyRounds')));
      const uses = Math.round(
        getSkillNum(cfg, '#17', 'usesBase') +
          getSkillNum(cfg, '#17', 'usesPerTier') * (b - 1)
      );
      const shPct =
        (getSkillNum(cfg, '#17', 'shieldBasePct') +
          getSkillNum(cfg, '#17', 'shieldPerTierPct') * (b - 1)) *
        m;
      const hpPct =
        (getSkillNum(cfg, '#17', 'hpBasePct') +
          getSkillNum(cfg, '#17', 'hpPerTierPct') * (b - 1)) *
        m;
      return en
        ? `Every ${every} rounds (${uses} uses): shields +${fmtPct(shPct, lang)}, HP +${fmtPct(hpPct, lang)}`
        : `Mỗi ${every} hiệp (${uses} lần): khiên +${fmtPct(shPct, lang)}, HP +${fmtPct(hpPct, lang)}`;
    }
    case '#18': {
      const atkPct =
        (getSkillNum(cfg, '#18', 'atkBasePct') +
          getSkillNum(cfg, '#18', 'atkPerTierPct') * (b - 1)) *
        m;
      const defPct =
        (getSkillNum(cfg, '#18', 'defBasePct') +
          getSkillNum(cfg, '#18', 'defPerTierPct') * (b - 1)) *
        m;
      return en
        ? `Holder ATK +${fmtPct(atkPct, lang)}, DEF +${fmtPct(defPct, lang)}`
        : `Phe giữ ATK +${fmtPct(atkPct, lang)}, DEF +${fmtPct(defPct, lang)}`;
    }
  }
}

export interface BuildingCombatSkillViewItem {
  id: BaseCombatSkillId;
  name: string;
  unlockTier: 1 | 3;
  unlocked: boolean;
  effectText: string;
}

export function getBuildingCombatSkillViews(
  buildingId: string,
  level: number,
  baseType?: BaseType | null,
  rawCfg?: Partial<BaseCombatSkillsConfig> | null,
  lang: Language = 'vi'
): BuildingCombatSkillViewItem[] {
  const defs = getBaseCombatSkillDefsForBuilding(buildingId);
  if (defs.length === 0) return [];
  const cfg = sanitizeBaseCombatSkillsConfig(rawCfg);
  const typeMult = baseType
    ? getBaseCombatSkillTypeMult({ baseType }, cfg)
    : 1;
  const safeLevel = Math.max(0, Math.floor(level));
  const bac = safeLevel >= 1 ? getBuildingBac(safeLevel) : 0;

  return defs.map((def) => {
    const unlocked = safeLevel >= 1 && bac >= def.unlockTier;
    const previewBac = unlocked ? bac : def.unlockTier;
    const previewLevel = unlocked
      ? safeLevel
      : Math.max(1, (def.unlockTier - 1) * 3 + 1);
    return {
      id: def.id,
      name: getBaseCombatSkillName(def.id, lang),
      unlockTier: def.unlockTier,
      unlocked,
      effectText: formatBaseSkillEffectNow(
        def.id,
        previewLevel,
        previewBac,
        typeMult,
        cfg,
        lang
      ),
    };
  });
}

export interface ActiveBaseFirepowerItem {
  id: BaseCombatSkillId;
  name: string;
  bac: number;
  level: number;
  effectText: string;
}

export function getActiveBaseFirepowerSkills(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType | undefined | null,
  rawCfg?: Partial<BaseCombatSkillsConfig> | null,
  lang: Language = 'vi'
): { typeMult: number; items: ActiveBaseFirepowerItem[] } {
  const cfg = sanitizeBaseCombatSkillsConfig(rawCfg);
  const typeMult = baseType
    ? getBaseCombatSkillTypeMult({ baseType }, cfg)
    : 1;
  if (!cfg.switchOn || !baseState?.life) {
    return { typeMult, items: [] };
  }
  const active = resolveActiveBaseCombatSkills(baseState.life.buildings ?? []);
  return {
    typeMult,
    items: active.map((inst) => ({
      id: inst.id,
      name: getBaseCombatSkillName(inst.id, lang),
      bac: inst.bac,
      level: inst.level,
      effectText: formatBaseSkillEffectNow(
        inst.id,
        inst.level,
        inst.bac,
        typeMult,
        cfg,
        lang
      ),
    })),
  };
}
