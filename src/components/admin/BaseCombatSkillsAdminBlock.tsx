import { RotateCcw } from 'lucide-react';
import {
  BASE_COMBAT_SKILL_DEFS,
  BASE_COMBAT_SKILLS_MAX_NUM,
  DEFAULT_BASE_COMBAT_SKILLS_CONFIG,
  DEFAULT_BASE_COMBAT_SKILLS_NUMBERS,
  cloneBaseCombatSkillsConfig,
  sanitizeBaseCombatSkillsConfig,
} from '../../data/baseCombatSkills';
import {
  DEFAULT_CRUISE_MISSILE_CONFIG,
  cloneCruiseMissileConfig,
  getCruiseMissileCooldownDays,
  getCruiseMissileNmCost,
  sanitizeCruiseMissileConfig,
} from '../../engine/cruiseMissile';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseCombatSkillId,
  BaseCombatSkillsConfig,
  BattleKind,
  CruiseMissileConfig,
} from '../../types/game';
import { formatBaseSkillEffectNow } from '../../utils/baseCombatSkillsView';
import { AdminFieldHint } from './AdminFieldHint';

const BATTLE_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
];

function isPctFieldKey(key: string): boolean {
  return key.endsWith('Pct') || key.includes('Pct');
}

function formatFieldLabel(key: string, lang: 'vi' | 'en'): string {
  const mapVi: Record<string, string> = {
    defBasePct: 'DEF gốc (%)',
    defPerTierPct: 'DEF thêm / bậc (%)',
    chanceBasePct: 'Tỷ lệ gốc (%)',
    chancePerTierPct: 'Tỷ lệ thêm / bậc (%)',
    cooldownRounds: 'Hồi chiêu (hiệp)',
    flatPerTier: 'ST cố định × bậc',
    maxHpPctPerTier: '% HP tối đa × bậc',
    startRound: 'Từ hiệp',
    everyRounds: 'Mỗi N hiệp',
    shieldBasePct: 'Khiên gốc (%)',
    shieldPerTierPct: 'Khiên thêm / bậc (%)',
    shieldPerLevelPct: 'Khiên thêm / cấp (%)',
    triggerBelowShieldPct: 'Kích hoạt khi khiên < (%)',
    shieldB3Pct: 'Khiên hồi ở bậc III (%)',
    shieldB4Pct: 'Khiên hồi ở bậc IV+ (%)',
    maxHpBasePct: '% HP tối đa gốc',
    maxHpAboveB2PerTierPct: '% HP thêm mỗi bậc > II',
    chancePct: 'Tỷ lệ kích hoạt (%)',
    dmgTakenPct: 'Tăng sát thương nhận (%)',
    durationRounds: 'Thời lượng (hiệp)',
    maxHpPct: '% HP tối đa',
    tryRounds: 'Các hiệp thử',
    tryChancesPct: 'Tỷ lệ theo hiệp (%)',
    dmgVsStealthFastPct: 'ST lên địch ẩn/nhanh (%)',
    enemyEvaMinusPct: 'Giảm né tránh địch (%)',
    maxUses: 'Số lần dùng tối đa',
    cooldownB3: 'Hồi chiêu bậc III (hiệp)',
    cooldownB4: 'Hồi chiêu bậc IV (hiệp)',
    cooldownB5: 'Hồi chiêu bậc V (hiệp)',
    enemyAccBaseMinusPct: 'Giảm chính xác gốc (%)',
    enemyAccPerTierMinusPct: 'Giảm chính xác / bậc (%)',
    stunTurns: 'Số lượt choáng',
    speedMinusPerTier: 'Giảm tốc độ × bậc',
    dronesB1: 'Số drone bậc I',
    dronesB2: 'Số drone bậc II',
    dronesB3: 'Số drone bậc III',
    dronesB4: 'Số drone bậc IV',
    dronesB5: 'Số drone bậc V',
    usesBase: 'Số lần dùng gốc',
    usesPerTier: 'Số lần dùng thêm / bậc',
    cooldownLowBac: 'Hồi chiêu bậc I-II (hiệp)',
    cooldownHighBac: 'Hồi chiêu bậc III+ (hiệp)',
    hpBelowPct: 'Ngưỡng HP kích hoạt (%)',
    healMaxHpPct: 'Hồi % HP tối đa',
    healFlatPerTier: 'Hồi cố định × bậc',
    critBasePct: 'Chí mạng gốc (%)',
    critPerTierPct: 'Chí mạng thêm / bậc (%)',
    hpBasePct: 'HP gốc (%)',
    hpPerTierPct: 'HP thêm / bậc (%)',
    atkBasePct: 'ATK gốc (%)',
    atkPerTierPct: 'ATK thêm / bậc (%)',
  };
  const mapEn: Record<string, string> = {
    defBasePct: 'Base DEF (%)',
    defPerTierPct: 'DEF +/tier (%)',
    chanceBasePct: 'Base chance (%)',
    chancePerTierPct: 'Chance +/tier (%)',
    cooldownRounds: 'Cooldown (rounds)',
    flatPerTier: 'Flat dmg × tier',
    maxHpPctPerTier: 'Max HP % × tier',
    startRound: 'Start round',
    everyRounds: 'Every N rounds',
    shieldBasePct: 'Base shield (%)',
    shieldPerTierPct: 'Shield +/tier (%)',
    shieldPerLevelPct: 'Shield +/level (%)',
    triggerBelowShieldPct: 'Trigger below shield (%)',
    shieldB3Pct: 'Shield heal at tier III (%)',
    shieldB4Pct: 'Shield heal at tier IV+ (%)',
    maxHpBasePct: 'Base max HP %',
    maxHpAboveB2PerTierPct: 'Max HP % per tier > II',
    chancePct: 'Trigger chance (%)',
    dmgTakenPct: 'Damage taken + (%)',
    durationRounds: 'Duration (rounds)',
    maxHpPct: 'Max HP %',
    tryRounds: 'Try rounds',
    tryChancesPct: 'Try chances (%)',
    dmgVsStealthFastPct: 'Dmg vs stealth/fast (%)',
    enemyEvaMinusPct: 'Enemy EVA - (%)',
    maxUses: 'Max uses',
    cooldownB3: 'Cooldown tier III',
    cooldownB4: 'Cooldown tier IV',
    cooldownB5: 'Cooldown tier V',
    enemyAccBaseMinusPct: 'Base enemy ACC - (%)',
    enemyAccPerTierMinusPct: 'Enemy ACC -/tier (%)',
    stunTurns: 'Stun turns',
    speedMinusPerTier: 'Speed minus × tier',
    dronesB1: 'Drones tier I',
    dronesB2: 'Drones tier II',
    dronesB3: 'Drones tier III',
    dronesB4: 'Drones tier IV',
    dronesB5: 'Drones tier V',
    usesBase: 'Base uses',
    usesPerTier: 'Uses +/tier',
    cooldownLowBac: 'Cooldown tier I-II',
    cooldownHighBac: 'Cooldown tier III+',
    hpBelowPct: 'Trigger below HP (%)',
    healMaxHpPct: 'Heal % max HP',
    healFlatPerTier: 'Heal flat × tier',
    critBasePct: 'Base CRIT (%)',
    critPerTierPct: 'CRIT +/tier (%)',
    hpBasePct: 'Base HP (%)',
    hpPerTierPct: 'HP +/tier (%)',
    atkBasePct: 'Base ATK (%)',
    atkPerTierPct: 'ATK +/tier (%)',
  };
  return (lang === 'en' ? mapEn[key] : mapVi[key]) ?? key;
}

export function BaseCombatSkillsAdminBlock({
  onFlash,
}: {
  onFlash: (msg: string) => void;
}) {
  const { lang, t } = useI18n();
  const rawCfg = useGameStore((s) => s.adminConfig.baseCombatSkills);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeBaseCombatSkillsConfig(rawCfg);

  const commit = (next: BaseCombatSkillsConfig) => {
    adminUpdateConfig({
      baseCombatSkills: sanitizeBaseCombatSkillsConfig(next),
    });
  };

  const updateSkillField = (
    skillId: BaseCombatSkillId,
    key: string,
    val: number | number[]
  ) => {
    const next = cloneBaseCombatSkillsConfig(cfg);
    next.skills[skillId] = {
      ...(next.skills[skillId] ?? {}),
      [key]: val,
    };
    commit(next);
  };

  const fireMult = cfg.typeMult?.fire_platform ?? 1.5;

  return (
    <div
      data-testid="admin-base-combat-skills-block"
      className="space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            data-testid="admin-bcs-switch"
            checked={cfg.switchOn}
            onChange={(e) => commit({ ...cfg, switchOn: e.target.checked })}
            className="w-4 h-4 accent-teal-400"
          />
          <span>{t('admin.baseCombatSkills.switchOn')}</span>
        </label>

        <button
          type="button"
          data-testid="admin-bcs-reset"
          onClick={() => {
            commit(cloneBaseCombatSkillsConfig(DEFAULT_BASE_COMBAT_SKILLS_CONFIG));
            onFlash(t('admin.baseCombatSkills.resetDone'));
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.baseCombatSkills.resetBtn')}</span>
        </button>
      </div>
      <AdminFieldHint text={t('admin.baseCombatSkills.switchOnHint')} />

      {/* Global settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.baseCombatSkills.perHitCapPct')}
          </label>
          <input
            type="number"
            data-testid="admin-bcs-per-hit-cap"
            min={0}
            max={100}
            step={1}
            value={cfg.perHitCapPct}
            onChange={(e) =>
              commit({
                ...cfg,
                perHitCapPct: Number(e.target.value) || 0,
              })
            }
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.baseCombatSkills.perHitCapHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.baseCombatSkills.firePlatformMult')}
          </label>
          <input
            type="number"
            data-testid="admin-bcs-fire-platform-mult"
            min={0}
            max={BASE_COMBAT_SKILLS_MAX_NUM}
            step={0.1}
            value={fireMult}
            onChange={(e) =>
              commit({
                ...cfg,
                typeMult: {
                  ...cfg.typeMult,
                  fire_platform: Math.max(0, Number(e.target.value) || 0),
                },
              })
            }
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.baseCombatSkills.firePlatformMultHint')} />
        </div>
      </div>

      {/* Kinds filter */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2 min-w-0">
        <p className="text-xs font-semibold text-slate-200">
          {t('admin.baseCombatSkills.kindsLabel')}
        </p>
        <div className="flex flex-wrap gap-2 min-w-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.kinds === 'all'}
              onChange={(e) =>
                commit({
                  ...cfg,
                  kinds: e.target.checked ? 'all' : [...BATTLE_KINDS],
                })
              }
              className="accent-teal-400"
            />
            <span>{t('admin.baseCombatSkills.kindsAll')}</span>
          </label>
          {BATTLE_KINDS.map((kind) => {
            const active = cfg.kinds === 'all' || cfg.kinds.includes(kind);
            return (
              <label
                key={kind}
                className="inline-flex items-center gap-1.5 text-xs text-slate-200 min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => {
                    const current =
                      cfg.kinds === 'all' ? [...BATTLE_KINDS] : [...cfg.kinds];
                    const next = e.target.checked
                      ? Array.from(new Set([...current, kind]))
                      : current.filter((k) => k !== kind);
                    commit({ ...cfg, kinds: next });
                  }}
                  className="accent-teal-400"
                />
                <span>{t(`battle.kind.${kind}` as TranslationKey)}</span>
              </label>
            );
          })}
        </div>
        <AdminFieldHint text={t('admin.baseCombatSkills.kindsHint')} />
      </div>

      {/* All 18 skills */}
      <div className="space-y-2.5 min-w-0">
        {BASE_COMBAT_SKILL_DEFS.map((def) => {
          const row =
            cfg.skills[def.id] ?? DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[def.id];
          const entries = Object.entries(
            DEFAULT_BASE_COMBAT_SKILLS_NUMBERS[def.id]
          );
          const sampleBac = Math.max(def.unlockTier, 3);
          const sampleLevel = sampleBac === 3 ? 7 : 1;
          const liveText = formatBaseSkillEffectNow(
            def.id,
            sampleLevel,
            sampleBac,
            1,
            cfg,
            lang
          );
          return (
            <div
              key={def.id}
              data-testid={`admin-bcs-skill-${def.id.slice(1)}`}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-slate-100 break-words">
                  {def.id} · {lang === 'en' ? def.nameEn : def.nameVi}
                </span>
                <span className="text-[11px] font-mono-nums text-slate-400 break-words">
                  {def.buildingIds.join(', ')} · Bậc {def.unlockTier === 3 ? 'III' : 'I'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
                {entries.map(([key, defVal]) => {
                  const curVal = row[key] ?? defVal;
                  const pct = isPctFieldKey(key);
                  if (Array.isArray(defVal)) {
                    const arr = Array.isArray(curVal) ? curVal : defVal;
                    return (
                      <div
                        key={key}
                        className="col-span-full space-y-1 min-w-0"
                      >
                        <label className="block text-[11px] font-medium text-slate-300 break-words">
                          {formatFieldLabel(key, lang)}
                        </label>
                        <div className="flex flex-wrap gap-1.5 min-w-0">
                          {arr.map((el, idx) => (
                            <input
                              key={idx}
                              type="number"
                              min={0}
                              max={pct ? 100 : BASE_COMBAT_SKILLS_MAX_NUM}
                              value={el}
                              onChange={(e) => {
                                const nextArr = [...arr];
                                nextArr[idx] = Number(e.target.value) || 0;
                                updateSkillField(def.id, key, nextArr);
                              }}
                              className="w-16 min-h-[36px] rounded border border-slate-700 bg-slate-900 px-2 text-xs font-mono-nums text-slate-100"
                            />
                          ))}
                        </div>
                      </div>
                    );
                  }
                  const numVal = typeof curVal === 'number' ? curVal : Number(defVal);
                  return (
                    <div key={key} className="space-y-1 min-w-0">
                      <label className="block text-[11px] font-medium text-slate-300 break-words">
                        {formatFieldLabel(key, lang)}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={pct ? 100 : BASE_COMBAT_SKILLS_MAX_NUM}
                        value={numVal}
                        onChange={(e) =>
                          updateSkillField(
                            def.id,
                            key,
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full min-h-[36px] rounded border border-slate-700 bg-slate-900 px-2 text-xs font-mono-nums text-slate-100"
                      />
                    </div>
                  );
                })}
              </div>

              <AdminFieldHint
                testId={`admin-bcs-live-${def.id.slice(1)}`}
                text={t('admin.baseCombatSkills.liveExample', {
                  bac: sampleBac === 3 ? 'III' : 'I',
                  level: sampleLevel,
                  text: liveText,
                })}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CruiseMissileAdminBlock({
  onFlash,
}: {
  onFlash: (msg: string) => void;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'en' ? 'en-US' : 'vi-VN';
  const rawCfg = useGameStore((s) => s.adminConfig.cruiseMissile);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeCruiseMissileConfig(rawCfg);

  const commit = (patch: Partial<CruiseMissileConfig>) => {
    adminUpdateConfig({
      cruiseMissile: sanitizeCruiseMissileConfig({ ...cfg, ...patch }),
    });
  };

  const sampleCd = getCruiseMissileCooldownDays(12, cfg);
  const sampleNm = getCruiseMissileNmCost(12, cfg);
  const sampleDmgPct = Math.min(100, cfg.dmgPctPerBac * 4);
  const sampleAaPct = Math.min(100, cfg.interceptPctPerBac * 3);

  return (
    <div
      data-testid="admin-cruise-missile-block"
      className="space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              data-testid="admin-cm-switch"
              checked={cfg.switchOn}
              onChange={(e) => commit({ switchOn: e.target.checked })}
              className="w-4 h-4 accent-amber-400"
            />
            <span>{t('admin.cruiseMissile.switchOn')}</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              data-testid="admin-cm-autofire"
              checked={cfg.autoFire}
              onChange={(e) => commit({ autoFire: e.target.checked })}
              className="w-4 h-4 accent-amber-400"
            />
            <span>{t('admin.cruiseMissile.autoFire')}</span>
          </label>
        </div>

        <button
          type="button"
          data-testid="admin-cm-reset"
          onClick={() => {
            adminUpdateConfig({
              cruiseMissile: cloneCruiseMissileConfig(DEFAULT_CRUISE_MISSILE_CONFIG),
            });
            onFlash(t('admin.cruiseMissile.resetDone'));
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.cruiseMissile.resetBtn')}</span>
        </button>
      </div>
      <AdminFieldHint text={t('admin.cruiseMissile.switchOnHint')} />
      <AdminFieldHint text={t('admin.cruiseMissile.autoFireHint')} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.rangeHops')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-range"
            min={0}
            max={BASE_COMBAT_SKILLS_MAX_NUM}
            value={cfg.rangeHops}
            onChange={(e) => commit({ rangeHops: Number(e.target.value) || 0 })}
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.rangeHopsHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.dmgPctPerBac')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-dmg"
            min={0}
            max={100}
            value={cfg.dmgPctPerBac}
            onChange={(e) => commit({ dmgPctPerBac: Number(e.target.value) || 0 })}
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.dmgPctPerBacHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.cooldownDays')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-cd"
            min={0}
            max={BASE_COMBAT_SKILLS_MAX_NUM}
            value={cfg.cooldownDays}
            onChange={(e) => commit({ cooldownDays: Number(e.target.value) || 0 })}
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.cooldownDaysHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.cooldownMinus')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-cd-minus"
            min={0}
            max={BASE_COMBAT_SKILLS_MAX_NUM}
            value={cfg.cooldownMinusDaysPer3Levels}
            onChange={(e) =>
              commit({
                cooldownMinusDaysPer3Levels: Number(e.target.value) || 0,
              })
            }
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.cooldownMinusHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.nmPerBac')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-nm"
            min={0}
            max={BASE_COMBAT_SKILLS_MAX_NUM}
            value={cfg.nmPerBac}
            onChange={(e) => commit({ nmPerBac: Number(e.target.value) || 0 })}
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.nmPerBacHint')} />
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0">
          <label className="block text-xs font-semibold text-slate-200">
            {t('admin.cruiseMissile.interceptPctPerBac')}
          </label>
          <input
            type="number"
            data-testid="admin-cm-intercept"
            min={0}
            max={100}
            value={cfg.interceptPctPerBac}
            onChange={(e) =>
              commit({ interceptPctPerBac: Number(e.target.value) || 0 })
            }
            className="w-full min-h-[40px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint text={t('admin.cruiseMissile.interceptPctPerBacHint')} />
        </div>
      </div>

      <div
        data-testid="admin-cm-live-example"
        className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100 break-words"
      >
        {t('admin.cruiseMissile.liveExample', {
          dmgPct: sampleDmgPct.toLocaleString(locale),
          nm: sampleNm.toLocaleString(locale),
          cd: sampleCd.toLocaleString(locale),
          aaPct: sampleAaPct.toLocaleString(locale),
          hops: cfg.rangeHops.toLocaleString(locale),
        })}
      </div>
    </div>
  );
}
