import React, { useState } from 'react';
import { Award, RotateCcw, Skull, Sliders } from 'lucide-react';
import type {
  AdminConfig,
  ItemRarity,
  PilotAccount,
  RaidBoxGradeId,
  RaidId,
  RaidKemeteModeConfig,
  RaidModeId,
  RaidRewardRowConfig,
  RaidRewardsConfig,
  RaidsConfig,
} from '../../types/game';
import {
  cloneRaidsConfig,
  DEFAULT_RAIDS_CONFIG,
  formatRaidMkRoman,
  getRaidDefinition,
  RAID_MODE_LABELS,
  RAID_MODE_ORDER,
  sanitizeRaidsConfig,
} from '../../data/raids';
import {
  cloneRaidRewardsConfig,
  DEFAULT_RAID_REWARDS_CONFIG,
  evalRaidRewardRow,
  evalRaidTierRow,
  getRaidRewardPreview,
  sanitizeRaidRewardsConfig,
} from '../../engine/raidReward';
import { getPilotRaidProgress, getRaidCatalog } from '../../engine/raid';
import { useI18n } from '../../i18n';

interface RaidAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (partial: Partial<AdminConfig>) => void;
  pilot: PilotAccount;
  adminSetRaidMk: (mk: number, raidId?: RaidId) => void;
  adminSetRaidBar: (barPct: number, raidId?: RaidId) => void;
  onFlash?: (msg: string) => void;
}

const RARITY_OPTIONS: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const BOX_GRADE_OPTIONS: { id: RaidBoxGradeId; vi: string; en: string }[] = [
  { id: 'thuong', vi: 'Thường', en: 'Normal' },
  { id: 'hiem', vi: 'Hiếm', en: 'Rare' },
  { id: 'huyen_thoai', vi: 'Huyền thoại', en: 'Legendary' },
  { id: 'than_thoai', vi: 'Thần thoại', en: 'Mythic' },
];

type RewardRowKey =
  | 'currencyMult'
  | 'ifPoints'
  | 'boxModulePct'
  | 'boxCardPct'
  | 'boxMeritPct'
  | 'boxSkillPct';

type TierRowKey = 'tierCurrency' | 'tierIfPoints' | 'tierBoxPct';

function parseNum(raw: string, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export const RaidAdminBlock: React.FC<RaidAdminBlockProps> = ({
  adminConfig,
  adminUpdateConfig,
  pilot,
  adminSetRaidMk,
  adminSetRaidBar,
  onFlash,
}) => {
  const { lang, t } = useI18n();
  const cfg = sanitizeRaidsConfig(adminConfig.raids);
  const rewards = sanitizeRaidRewardsConfig(adminConfig.raidRewards);
  const progress = getPilotRaidProgress(pilot, 'kemete');
  const fmt = (n: number) =>
    n.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 });

  const [activeMode, setActiveMode] = useState<RaidModeId>('dia_nguc');
  const [previewMk, setPreviewMk] = useState<number>(Math.max(1, progress.unlockedMk));
  const [mkInput, setMkInput] = useState<string>(String(progress.unlockedMk));
  const [barInput, setBarInput] = useState<string>(String(progress.barPct));

  const patchRaids = (next: Partial<RaidsConfig>) => {
    adminUpdateConfig({
      raids: sanitizeRaidsConfig({
        ...cfg,
        ...next,
        kemete: next.kemete ?? cfg.kemete,
      }),
    });
  };

  const patchMode = (
    mode: RaidModeId,
    partial: Partial<RaidKemeteModeConfig>
  ) => {
    const nextModes: Record<RaidModeId, RaidKemeteModeConfig> = {
      ...cfg.kemete.modes,
      [mode]: {
        ...cfg.kemete.modes[mode],
        ...partial,
      },
    };
    patchRaids({
      kemete: { ...cfg.kemete, modes: nextModes },
    });
  };

  const patchRewards = (next: Partial<RaidRewardsConfig>) => {
    adminUpdateConfig({
      raidRewards: sanitizeRaidRewardsConfig({ ...rewards, ...next }),
    });
  };

  const patchRewardRow = (
    key: RewardRowKey,
    partial: Partial<RaidRewardRowConfig>
  ) => {
    const current = rewards[key];
    patchRewards({
      [key]: {
        ...current,
        ...partial,
        override:
          partial.override !== undefined ? partial.override : current.override,
      },
    });
  };

  const patchRewardOverride = (
    key: RewardRowKey,
    mode: RaidModeId,
    raw: string
  ) => {
    const current = rewards[key];
    const nextOverride = { ...(current.override ?? {}) };
    if (raw.trim() === '') {
      nextOverride[mode] = null;
    } else {
      const parsed = Number(raw);
      nextOverride[mode] = Number.isFinite(parsed) ? Math.max(0, parsed) : null;
    }
    patchRewardRow(key, { override: nextOverride });
  };

  const patchTierRow = (
    key: TierRowKey,
    partial: Partial<RaidRewardRowConfig>
  ) => {
    patchRewards({
      [key]: { ...rewards[key], ...partial },
    });
  };

  const handleReset = () => {
    adminUpdateConfig({
      raids: cloneRaidsConfig(DEFAULT_RAIDS_CONFIG),
      raidRewards: cloneRaidRewardsConfig(DEFAULT_RAID_REWARDS_CONFIG),
    });
    onFlash?.(t('raid.admin.resetDone'));
  };

  const sampleMk3BossLv = 60 + (3 - 1) * cfg.mkLevelStep;
  const sampleMk3MobLv = Math.max(1, sampleMk3BossLv + cfg.mobLevelOffset);
  const sampleMk3SenLv = Math.max(1, sampleMk3BossLv + cfg.sentinelLevelOffset);
  const activeModeCfg = cfg.kemete.modes[activeMode];

  const preview = getRaidRewardPreview('kemete', previewMk, activeMode, {
    pilot,
    adminConfig,
  });

  const modeLabel = (m: RaidModeId) =>
    lang === 'en' ? RAID_MODE_LABELS[m].en : RAID_MODE_LABELS[m].vi;

  const rewardRows: { key: RewardRowKey; label: string; isInt?: boolean }[] = [
    { key: 'currencyMult', label: t('raid.admin.rowCurrency') },
    { key: 'ifPoints', label: t('raid.admin.rowIfPoints'), isInt: true },
    { key: 'boxModulePct', label: t('raid.admin.rowBoxModule') },
    { key: 'boxCardPct', label: t('raid.admin.rowBoxCard') },
    { key: 'boxMeritPct', label: t('raid.admin.rowBoxMerit') },
    { key: 'boxSkillPct', label: t('raid.admin.rowBoxSkill') },
  ];

  const tierRows: { key: TierRowKey; label: string }[] = [
    { key: 'tierCurrency', label: t('raid.admin.tierCurrency') },
    { key: 'tierIfPoints', label: t('raid.admin.tierIfPoints') },
    { key: 'tierBoxPct', label: t('raid.admin.tierBoxPct') },
  ];

  return (
    <div data-testid="admin-raid-block" className="space-y-4 min-w-0">
      {/* Top toggle + reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            data-testid="admin-raid-enabled"
            checked={cfg.enabled}
            onChange={(e) => patchRaids({ enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-400"
          />
          <span>{t('raid.admin.enabledLabel')}</span>
        </label>

        <button
          type="button"
          data-testid="admin-raid-reset"
          onClick={handleReset}
          className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('raid.admin.resetBtn')}</span>
        </button>
      </div>

      {/* Live level example banner */}
      <div
        data-testid="admin-raid-live-example"
        className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3 py-2 text-xs text-cyan-100 space-y-1 min-w-0"
      >
        <div className="flex items-center gap-2">
          <Skull className="w-4 h-4 shrink-0 text-cyan-300" aria-hidden="true" />
          <span className="font-mono-nums break-words">
            {t('raid.admin.liveKemeteExample', {
              bossLv: sampleMk3BossLv,
              mobLv: sampleMk3MobLv,
              senLv: sampleMk3SenLv,
            })}
          </span>
        </div>
        <div className="text-[11px] text-slate-300 font-mono-nums">
          {t('raid.admin.liveNpcExample', {
            min: cfg.npcGearMinPct,
            max: cfg.npcGearMaxPct,
            follow: cfg.npcGearFollowPct,
            lossShift: cfg.npcGearPerLossPct * 2,
            sim: cfg.simDataPctPerLoss * 2,
          })}
        </div>
        <div className="text-[11px] text-slate-300 font-mono-nums">
          {t('raid.admin.liveEventNpcExample', {
            shift: cfg.npcGearPer50RewardPct * 2,
          })}
        </div>
        <div className="text-[11px] text-slate-300 font-mono-nums">
          {t('raid.admin.liveBeltExample', {
            every: cfg.beltEveryRounds,
            pct: activeModeCfg.beltPct,
            tries: cfg.maxTry,
          })}
        </div>
        <div className="text-[11px] text-slate-300 font-mono-nums">
          {t('raid.admin.liveBarExample', {
            win: cfg.unlockWinPct,
            fail: cfg.unlockFailPct,
            cd: cfg.countdownRounds,
            maxMk: formatRaidMkRoman(cfg.maxMk),
          })}
        </div>
      </div>

      {/* Shared numeric parameters */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-3 min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Sliders className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span>{t('raid.admin.sharedTitle')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              key: 'beltEveryRounds' as const,
              label: lang === 'en' ? 'Belt Cannon every N rounds' : 'Pháo Vành Đai mỗi N lượt',
              min: 1,
              step: 1,
              example:
                lang === 'en'
                  ? `Fires rounds ${cfg.beltEveryRounds}, ${cfg.beltEveryRounds * 2}...`
                  : `Bắn ở lượt ${cfg.beltEveryRounds}, ${cfg.beltEveryRounds * 2}...`,
            },
            {
              key: 'mobLevelOffset' as const,
              label: lang === 'en' ? 'Mob level offset' : 'Lệch cấp lính thường',
              min: -99,
              step: 1,
              example:
                lang === 'en'
                  ? `Cmdr 60 MK III → lv ${sampleMk3MobLv}`
                  : `Chỉ huy 60 MK III → cấp ${sampleMk3MobLv}`,
            },
            {
              key: 'sentinelLevelOffset' as const,
              label: lang === 'en' ? 'Sentinel level offset' : 'Lệch cấp SENTINEL-4',
              min: -99,
              step: 1,
              example:
                lang === 'en'
                  ? `Cmdr 60 MK III → lv ${sampleMk3SenLv}`
                  : `Chỉ huy 60 MK III → cấp ${sampleMk3SenLv}`,
            },
            {
              key: 'sentinelHpMult' as const,
              label: lang === 'en' ? 'Sentinel HP mult' : 'Hệ số HP SENTINEL-4',
              min: 0.1,
              step: 0.1,
              example:
                lang === 'en'
                  ? `Base 1000 HP → ${Math.round(1000 * cfg.sentinelHpMult)} HP`
                  : `1000 HP gốc → ${Math.round(1000 * cfg.sentinelHpMult)} HP`,
            },
            {
              key: 'bossDotPct' as const,
              label: lang === 'en' ? 'Burn / DoT on raid bosses (%)' : 'Cháy và sát thương theo thời gian lên trùm (%)',
              min: 0,
              max: 100,
              step: 1,
              example:
                lang === 'en'
                  ? `KEMETE ${fmt(100000)} HP, burn 4%: loses ${fmt(40 * cfg.bossDotPct)} instead of ${fmt(4000)}`
                  : `KEMETE ${fmt(100000)} máu, cháy 4%: mất ${fmt(40 * cfg.bossDotPct)} thay vì ${fmt(4000)}`,
            },
            {
              key: 'maxTry' as const,
              label: lang === 'en' ? 'Max tries / stage' : 'Số lần thử / màn',
              min: 1,
              step: 1,
              example:
                lang === 'en'
                  ? `Fail ${cfg.maxTry}x → MISSION FAILED`
                  : `Thua ${cfg.maxTry} lần → MISSION FAILED`,
            },
            {
              key: 'npcGearMinPct' as const,
              label: lang === 'en' ? 'NPC gear min (%)' : 'Đồ đồng minh thấp nhất (%)',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `0 losses min: ${cfg.npcGearMinPct}%`
                  : `0 thua tối thiểu: ${cfg.npcGearMinPct}%`,
            },
            {
              key: 'npcGearMaxPct' as const,
              label: lang === 'en' ? 'NPC gear max (%)' : 'Đồ đồng minh cao nhất (%)',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `0 losses max: ${cfg.npcGearMaxPct}%`
                  : `0 thua tối đa: ${cfg.npcGearMaxPct}%`,
            },
            {
              key: 'npcGearFollowPct' as const,
              label: lang === 'en' ? 'Follow commander gear (0-100%)' : 'Theo đồ chỉ huy (0-100%)',
              min: 0,
              max: 100,
              step: 1,
              example:
                lang === 'en'
                  ? `${100 - cfg.npcGearFollowPct}% std + ${cfg.npcGearFollowPct}% cmdr`
                  : `${100 - cfg.npcGearFollowPct}% chuẩn + ${cfg.npcGearFollowPct}% chỉ huy`,
            },
            {
              key: 'npcGearPerLossPct' as const,
              label: lang === 'en' ? 'NPC gear +%/loss' : 'Đồ đồng minh +%/lần thua',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `3 losses → +${cfg.npcGearPerLossPct * 3}%`
                  : `3 thua → +${cfg.npcGearPerLossPct * 3}%`,
            },
            {
              key: 'npcGearPer50RewardPct' as const,
              label: lang === 'en' ? 'NPC gear +%/50% CR event' : 'Đồ đồng minh +%/50% CR sk',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `+100% CR event → +${cfg.npcGearPer50RewardPct * 2}%`
                  : `SK +100% CR → +${cfg.npcGearPer50RewardPct * 2}%`,
            },
            {
              key: 'simDataPctPerLoss' as const,
              label: lang === 'en' ? 'Sim Data buff +%/loss' : 'Dữ Liệu Mô Phỏng +%/thua',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `2 losses → +${cfg.simDataPctPerLoss * 2}% HP/SH/ATK`
                  : `2 thua → +${cfg.simDataPctPerLoss * 2}% HP/Khiên/ATK`,
            },
            {
              key: 'countdownRounds' as const,
              label: lang === 'en' ? 'Phase 3 countdown (rounds)' : 'Đếm ngược Giai đoạn 3 (vòng)',
              min: 1,
              step: 1,
              example:
                lang === 'en'
                  ? `0 after ${cfg.countdownRounds} rounds → crash loss`
                  : `Hết ${cfg.countdownRounds} vòng → thua va chạm`,
            },
            {
              key: 'unlockWinPct' as const,
              label: lang === 'en' ? 'HIGHER CLASS +%/win (0-100)' : 'Thanh HIGHER CLASS +%/thắng',
              min: 0,
              max: 100,
              step: 1,
              example:
                lang === 'en'
                  ? `${Math.ceil(100 / Math.max(1, cfg.unlockWinPct))} wins to unlock MK+1`
                  : `${Math.ceil(100 / Math.max(1, cfg.unlockWinPct))} trận thắng để lên MK`,
            },
            {
              key: 'unlockFailPct' as const,
              label: lang === 'en' ? 'HIGHER CLASS -%/fail (0-100)' : 'Thanh HIGHER CLASS -%/thua',
              min: 0,
              max: 100,
              step: 1,
              example:
                lang === 'en'
                  ? `MISSION FAILED: -${cfg.unlockFailPct}%`
                  : `Hết lượt thử: -${cfg.unlockFailPct}%`,
            },
            {
              key: 'maxMk' as const,
              label: lang === 'en' ? 'Max MK' : 'Cấp MK tối đa',
              min: 1,
              step: 1,
              example:
                lang === 'en'
                  ? `Top tier: ${formatRaidMkRoman(cfg.maxMk)}`
                  : `Mốc cao nhất: ${formatRaidMkRoman(cfg.maxMk)}`,
            },
            {
              key: 'mkLevelStep' as const,
              label: lang === 'en' ? 'Level step / MK' : 'Tăng cấp địch / MK',
              min: 0,
              step: 1,
              example:
                lang === 'en'
                  ? `MK III at lv 60 → lv ${sampleMk3BossLv}`
                  : `MK III cấp 60 → cấp ${sampleMk3BossLv}`,
            },
          ].map((field) => (
            <label key={field.key} className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300 block">
                {field.label}
              </span>
              <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={cfg[field.key]}
                onChange={(e) =>
                  patchRaids({ [field.key]: parseNum(e.target.value, cfg[field.key]) })
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 font-mono-nums"
              />
              <span className="text-[10px] text-slate-400 block font-mono-nums">
                {field.example}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Later raids of the catalog */}
      <div
        data-testid="admin-raid-catalog"
        className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2 min-w-0"
      >
        <span className="text-xs font-bold text-slate-100 block">
          {t('raid.admin.catalogTitle')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {getRaidCatalog(pilot, adminConfig)
            .filter((row) => !row.playable)
            .map((row) => (
              <span
                key={row.id}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300"
              >
                {row.no}. {lang === 'en' ? getRaidDefinition(row.id).nameEn : getRaidDefinition(row.id).nameVi}
                {' · '}
                {t('raid.admin.noBattleYet')}
              </span>
            ))}
        </div>
      </div>

      {/* Per-mode KEMETE config */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-100">
            {t('raid.admin.modesTitle')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {RAID_MODE_ORDER.map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`admin-raid-mode-tab-${m}`}
                onClick={() => setActiveMode(m)}
                className={`min-h-[36px] px-2.5 rounded border text-xs font-semibold cursor-pointer ${
                  activeMode === m
                    ? 'border-cyan-400 bg-cyan-950/60 text-cyan-100'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {modeLabel(m)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(
            [
              {
                key: 'minLevel' as const,
                label: lang === 'en' ? 'Min GEAR level' : 'Cấp GEAR tối thiểu',
                min: 1,
                step: 1,
                ex:
                  lang === 'en'
                    ? `Requires lv >= ${activeModeCfg.minLevel}`
                    : `Yêu cầu cấp >= ${activeModeCfg.minLevel}`,
              },
              {
                key: 'parties' as const,
                label: lang === 'en' ? 'Allied parties (x6)' : 'Số tổ đội (x6 tàu)',
                min: 1,
                step: 1,
                ex:
                  lang === 'en'
                    ? `${activeModeCfg.parties * 6} allied units`
                    : `${activeModeCfg.parties * 6} tàu phe ta`,
              },
              {
                key: 'stage1Drones' as const,
                label: lang === 'en' ? 'Stage 1 Drones' : 'GĐ 1 — Drone',
                min: 0,
                step: 1,
                ex: `${activeModeCfg.stage1Drones} Drone`,
              },
              {
                key: 'stage1Turrets' as const,
                label: lang === 'en' ? 'Stage 1 Turrets' : 'GĐ 1 — Tháp Pháo',
                min: 0,
                step: 1,
                ex: `${activeModeCfg.stage1Turrets} Tháp Pháo`,
              },
              {
                key: 'beltPct' as const,
                label: lang === 'en' ? 'Belt Cannon % (0-100)' : 'Pháo Vành Đai % (0-100)',
                min: 0,
                max: 100,
                step: 1,
                ex:
                  lang === 'en'
                    ? `1000 HP+SH → ${Math.round(10 * activeModeCfg.beltPct)} dmg`
                    : `1000 HP+Khiên → ${Math.round(10 * activeModeCfg.beltPct)} sát thương`,
              },
              {
                key: 'stage2Drones' as const,
                label: lang === 'en' ? 'Stage 2 Drones' : 'GĐ 2 — Drone',
                min: 0,
                step: 1,
                ex: `${activeModeCfg.stage2Drones} Drone`,
              },
              {
                key: 'stage2Snipers' as const,
                label: lang === 'en' ? 'Stage 2 Snipers' : 'GĐ 2 — Lính Bắn Tỉa',
                min: 0,
                step: 1,
                ex: `${activeModeCfg.stage2Snipers} Sniper`,
              },
              {
                key: 'sentinels' as const,
                label: lang === 'en' ? 'Stage 2 Wave 2 Sentinels' : 'GĐ 2 Đợt 2 — SENTINEL-4',
                min: 1,
                step: 1,
                ex: `${activeModeCfg.sentinels} SENTINEL-4`,
              },
              {
                key: 'bossHpShieldMult' as const,
                label: lang === 'en' ? 'Boss HP & Shield mult' : 'Hệ số HP & Khiên Boss',
                min: 0.1,
                step: 0.1,
                ex: `x${activeModeCfg.bossHpShieldMult}`,
              },
              {
                key: 'bossAtkMult' as const,
                label: lang === 'en' ? 'Boss ATK mult' : 'Hệ số ATK Boss',
                min: 0.1,
                step: 0.1,
                ex: `x${activeModeCfg.bossAtkMult}`,
              },
              {
                key: 'bossActsPerRound' as const,
                label: lang === 'en' ? 'Boss acts / round' : 'Số lượt Boss / vòng',
                min: 1,
                step: 1,
                ex:
                  lang === 'en'
                    ? `Acts ${activeModeCfg.bossActsPerRound}x/round`
                    : `Hành động ${activeModeCfg.bossActsPerRound} lần/vòng`,
              },
              {
                key: 'gearHpMult' as const,
                label: lang === 'en' ? 'Raid enemy HP/SH mult' : 'Hệ số HP/Khiên địch Raid',
                min: 0.1,
                step: 0.01,
                ex: `x${activeModeCfg.gearHpMult}`,
              },
              {
                key: 'gearAtkMult' as const,
                label: lang === 'en' ? 'Raid enemy ATK mult' : 'Hệ số ATK địch Raid',
                min: 0.1,
                step: 0.01,
                ex: `x${activeModeCfg.gearAtkMult}`,
              },
              {
                key: 'drainDrones' as const,
                label: lang === 'en' ? 'Phase 2 Drain Drones' : 'Pha 2 — Drone Hút NL',
                min: 0,
                step: 1,
                ex:
                  lang === 'en'
                    ? `Max ${activeModeCfg.drainDrones * activeModeCfg.drainPctEach}% SH/round`
                    : `Tối đa +${activeModeCfg.drainDrones * activeModeCfg.drainPctEach}% khiên/vòng`,
              },
              {
                key: 'drainPctEach' as const,
                label: lang === 'en' ? 'Drain % per drone (0-100)' : 'Hồi khiên % mỗi drone',
                min: 0,
                max: 100,
                step: 1,
                ex: `+${activeModeCfg.drainPctEach}%/drone`,
              },
              {
                key: 'dropRare' as const,
                label: lang === 'en' ? 'Drop Rare % (0-100)' : 'Rơi đồ Hiếm % (0-100)',
                min: 0,
                max: 100,
                step: 1,
                ex: `${activeModeCfg.dropRare}%`,
              },
              {
                key: 'dropEpic' as const,
                label: lang === 'en' ? 'Drop Epic % (0-100)' : 'Rơi đồ Sử thi % (0-100)',
                min: 0,
                max: 100,
                step: 1,
                ex: `${activeModeCfg.dropEpic}%`,
              },
              {
                key: 'dropLegendary' as const,
                label: lang === 'en' ? 'Drop Legendary % (0-100)' : 'Rơi đồ Huyền thoại %',
                min: 0,
                max: 100,
                step: 1,
                ex: `${activeModeCfg.dropLegendary}% (sum ${activeModeCfg.dropRare + activeModeCfg.dropEpic + activeModeCfg.dropLegendary}%)`,
              },
            ] as const
          ).map((f) => (
            <label key={f.key} className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300 block">
                {f.label}
              </span>
              <input
                type="number"
                min={f.min}
                max={'max' in f ? f.max : undefined}
                step={f.step}
                value={activeModeCfg[f.key]}
                onChange={(e) =>
                  patchMode(activeMode, {
                    [f.key]: parseNum(e.target.value, activeModeCfg[f.key]),
                  })
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 font-mono-nums"
              />
              <span className="text-[10px] text-slate-400 block font-mono-nums">
                {f.ex}
              </span>
            </label>
          ))}

          {/* Standard gear rarity + enchant */}
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-300 block">
              {lang === 'en' ? 'Standard gear rarity' : 'Phẩm đồ chuẩn NPC'}
            </span>
            <select
              value={activeModeCfg.standardGear.rarity}
              onChange={(e) =>
                patchMode(activeMode, {
                  standardGear: {
                    ...activeModeCfg.standardGear,
                    rarity: e.target.value as ItemRarity,
                  },
                })
              }
              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
            >
              {RARITY_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <span className="text-[10px] text-slate-400 block font-mono-nums">
              {`${activeModeCfg.standardGear.rarity} +${activeModeCfg.standardGear.enchant}`}
            </span>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-300 block">
              {lang === 'en' ? 'Standard gear enchant' : 'Cường hóa đồ chuẩn NPC'}
            </span>
            <input
              type="number"
              min={0}
              step={1}
              value={activeModeCfg.standardGear.enchant}
              onChange={(e) =>
                patchMode(activeMode, {
                  standardGear: {
                    ...activeModeCfg.standardGear,
                    enchant: Math.max(
                      0,
                      Math.floor(
                        parseNum(
                          e.target.value,
                          activeModeCfg.standardGear.enchant
                        )
                      )
                    ),
                  },
                })
              }
              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 font-mono-nums"
            />
            <span className="text-[10px] text-slate-400 block font-mono-nums">
              {lang === 'en'
                ? `MK III/V steps up ladder`
                : `MK III và MK V tự lên bậc đồ`}
            </span>
          </label>
        </div>
      </div>

      {/* Reward Table (ITEM 10) */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-100">
            {t('raid.admin.rewardsTitle')}
          </span>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Preview MK:</span>
            <input
              type="number"
              min={1}
              value={previewMk}
              onChange={(e) =>
                setPreviewMk(Math.max(1, Math.floor(parseNum(e.target.value, 1))))
              }
              className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 font-mono-nums"
            />
          </div>
        </div>

        <p className="text-[11px] text-slate-400">{t('raid.admin.overrideHint')}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-left">
                <th className="py-1.5 pr-2 font-semibold">{t('raid.admin.colRow')}</th>
                <th className="py-1.5 px-1.5 font-semibold">{t('raid.admin.colBase')}</th>
                <th className="py-1.5 px-1.5 font-semibold">{t('raid.admin.colStep')}</th>
                <th className="py-1.5 px-1.5 font-semibold">{t('raid.admin.colStepKind')}</th>
                {RAID_MODE_ORDER.map((m) => (
                  <th key={m} className="py-1.5 px-1.5 font-semibold">
                    {modeLabel(m)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rewardRows.map((r) => {
                const row = rewards[r.key];
                return (
                  <tr
                    key={r.key}
                    data-testid={`admin-raid-reward-row-${r.key}`}
                    className="border-b border-slate-800/60"
                  >
                    <td className="py-1.5 pr-2 text-slate-200 font-medium">
                      {r.label}
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        step="any"
                        value={row.base}
                        onChange={(e) =>
                          patchRewardRow(r.key, {
                            base: parseNum(e.target.value, row.base),
                          })
                        }
                        className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100 font-mono-nums"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        type="number"
                        step="any"
                        value={row.step}
                        onChange={(e) =>
                          patchRewardRow(r.key, {
                            step: parseNum(e.target.value, row.step),
                          })
                        }
                        className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100 font-mono-nums"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <select
                        value={row.stepKind}
                        onChange={(e) =>
                          patchRewardRow(r.key, {
                            stepKind: e.target.value as 'mult' | 'add',
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100"
                      >
                        <option value="mult">{t('raid.admin.stepMult')}</option>
                        <option value="add">{t('raid.admin.stepAdd')}</option>
                      </select>
                    </td>
                    {RAID_MODE_ORDER.map((m) => {
                      const autoVal = evalRaidRewardRow(
                        { ...row, override: undefined },
                        m,
                        { round: Boolean(r.isInt) }
                      );
                      const ov = row.override?.[m];
                      const displayAuto = r.isInt
                        ? String(Math.round(autoVal))
                        : String(Math.round(autoVal * 100) / 100);
                      return (
                        <td key={m} className="py-1.5 px-1">
                          <input
                            type="number"
                            step="any"
                            placeholder={displayAuto}
                            value={ov === null || ov === undefined ? '' : ov}
                            onChange={(e) =>
                              patchRewardOverride(r.key, m, e.target.value)
                            }
                            className={`w-20 rounded border px-1.5 py-1 text-xs font-mono-nums ${
                              ov !== null && ov !== undefined
                                ? 'border-amber-500/70 bg-amber-950/30 text-amber-100'
                                : 'border-slate-700 bg-slate-900 text-slate-200 placeholder:text-slate-400'
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Live Reward Preview */}
        <div
          data-testid="admin-raid-reward-preview"
          className="rounded border border-emerald-500/35 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-100 font-mono-nums flex items-center gap-2"
        >
          <Award className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
          <span className="break-words">
            {t('raid.admin.liveRewardPreview', {
              mode: modeLabel(activeMode),
              mk: formatRaidMkRoman(previewMk),
              tier: 1,
              ifp: preview.baseRunIfPoints,
              bMult: preview.bonusWin.mult,
              ifpBonus: preview.bonusRunIfPoints,
              curr: preview.currencyMult.toFixed(2),
              mod: preview.boxModulePct.toFixed(1),
              card: preview.boxCardPct.toFixed(1),
              merit: preview.boxMeritPct.toFixed(1),
              skill: preview.boxSkillPct.toFixed(1),
            })}
          </span>
        </div>

        {/* Box grade by mode */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-200">
            {t('raid.admin.boxGradeTitle')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {RAID_MODE_ORDER.map((m) => (
              <label key={m} className="block space-y-1">
                <span className="text-[11px] text-slate-400 block">
                  {modeLabel(m)}
                </span>
                <select
                  value={rewards.boxGradeByMode[m]}
                  onChange={(e) =>
                    patchRewards({
                      boxGradeByMode: {
                        ...rewards.boxGradeByMode,
                        [m]: e.target.value as RaidBoxGradeId,
                      },
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                >
                  {BOX_GRADE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {lang === 'en' ? opt.en : opt.vi}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        {/* Raid tier rows */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-200">
            {t('raid.admin.tierTitle')}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {tierRows.map((tr) => {
              const row = rewards[tr.key];
              const t1 = evalRaidTierRow(row, 1);
              const t2 = evalRaidTierRow(row, 2);
              const t3 = evalRaidTierRow(row, 3);
              return (
                <div
                  key={tr.key}
                  className="rounded border border-slate-800 bg-slate-900/60 p-2 space-y-1.5"
                >
                  <div className="text-[11px] font-medium text-slate-200">
                    {tr.label}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      step="any"
                      value={row.base}
                      onChange={(e) =>
                        patchTierRow(tr.key, {
                          base: parseNum(e.target.value, row.base),
                        })
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-slate-100 font-mono-nums"
                    />
                    <input
                      type="number"
                      step="any"
                      value={row.step}
                      onChange={(e) =>
                        patchTierRow(tr.key, {
                          step: parseNum(e.target.value, row.step),
                        })
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-xs text-slate-100 font-mono-nums"
                    />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-nums">
                    {`T1 x${t1.toFixed(2)} · T2 x${t2.toFixed(2)} · T3 x${t3.toFixed(2)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* MK Bonus + Stage split + Bonus wins */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-slate-200">
              {t('raid.admin.mkBonusTitle')}
            </div>
            {(
              [
                ['mkBonusCurrencyPct', lang === 'en' ? 'Currency +%/MK' : 'CR/EXP/WP +%/MK'],
                ['mkBonusIfPointsPct', lang === 'en' ? 'IF-Point +%/MK' : 'IF-Point +%/MK'],
                ['mkBonusBoxPct', lang === 'en' ? 'Box rate +%/MK' : 'Tỉ lệ hòm +%/MK'],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="block space-y-0.5">
                <span className="text-[10px] text-slate-300 block">{lbl}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={rewards[k]}
                  onChange={(e) =>
                    patchRewards({ [k]: Math.max(0, parseNum(e.target.value, rewards[k])) })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 font-mono-nums"
                />
                <span className="text-[10px] text-slate-400 font-mono-nums">
                  {`MK V → x${(1 + 4 * (rewards[k] / 100)).toFixed(2)}`}
                </span>
              </label>
            ))}
          </div>

          <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-slate-200">
              {t('raid.admin.stageSplitTitle')}
            </div>
            {([0, 1, 2] as const).map((idx) => (
              <label key={idx} className="block space-y-0.5">
                <span className="text-[10px] text-slate-300 block">
                  {lang === 'en' ? `Stage ${idx + 1} (%)` : `Giai đoạn ${idx + 1} (%)`}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={rewards.stageSplitPct[idx]}
                  onChange={(e) => {
                    const next: [number, number, number] = [...rewards.stageSplitPct];
                    next[idx] = Math.max(0, Math.min(100, parseNum(e.target.value, next[idx])));
                    patchRewards({ stageSplitPct: next });
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 font-mono-nums"
                />
                <span className="text-[10px] text-slate-400 font-mono-nums">
                  {`Preview: ${preview.stageIfPoints[idx]} IF-Point`}
                </span>
              </label>
            ))}
          </div>

          <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-slate-200">
              {t('raid.admin.bonusWinsTitle')}
            </div>
            <label className="block space-y-0.5">
              <span className="text-[10px] text-slate-300 block">
                {lang === 'en' ? 'Bonus multiplier' : 'Hệ số nhân thưởng'}
              </span>
              <input
                type="number"
                min={1}
                step={0.5}
                value={rewards.bonusWins.mult}
                onChange={(e) =>
                  patchRewards({
                    bonusWins: {
                      ...rewards.bonusWins,
                      mult: Math.max(1, parseNum(e.target.value, rewards.bonusWins.mult)),
                    },
                  })
                }
                className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 font-mono-nums"
              />
              <span className="text-[10px] text-slate-400 font-mono-nums">
                {`${preview.baseRunIfPoints} → ${preview.bonusRunIfPoints} IF-Point`}
              </span>
            </label>

            <label className="block space-y-0.5">
              <span className="text-[10px] text-slate-300 block">
                {lang === 'en' ? 'Bonus clears / period' : 'Số lần thưởng / chu kỳ'}
              </span>
              <input
                type="number"
                min={0}
                step={1}
                value={rewards.bonusWins.times}
                onChange={(e) =>
                  patchRewards({
                    bonusWins: {
                      ...rewards.bonusWins,
                      times: Math.max(0, Math.floor(parseNum(e.target.value, rewards.bonusWins.times))),
                    },
                  })
                }
                className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 font-mono-nums"
              />
              <span className="text-[10px] text-slate-400 font-mono-nums">
                {lang === 'en'
                  ? `Left: ${preview.bonusWin.winsLeft}/${rewards.bonusWins.times}`
                  : `Còn lại: ${preview.bonusWin.winsLeft}/${rewards.bonusWins.times}`}
              </span>
            </label>

            <label className="block space-y-0.5">
              <span className="text-[10px] text-slate-300 block">
                {lang === 'en' ? 'Reset months (0 = never)' : 'Chu kỳ làm mới (tháng, 0 = không)'}
              </span>
              <input
                type="number"
                min={0}
                step={1}
                value={rewards.bonusWins.resetMonths}
                onChange={(e) =>
                  patchRewards({
                    bonusWins: {
                      ...rewards.bonusWins,
                      resetMonths: Math.max(
                        0,
                        Math.floor(parseNum(e.target.value, rewards.bonusWins.resetMonths))
                      ),
                    },
                  })
                }
                className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 font-mono-nums"
              />
              <span className="text-[10px] text-slate-400 font-mono-nums">
                {rewards.bonusWins.resetMonths === 0
                  ? lang === 'en'
                    ? 'Never resets'
                    : 'Không làm mới'
                  : lang === 'en'
                    ? `Resets in ${preview.bonusWin.monthsUntilReset ?? 0} mo`
                    : `Làm mới sau ${preview.bonusWin.monthsUntilReset ?? 0} tháng`}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Test controls: Set MK & Set Bar % */}
      <div className="rounded-lg border border-amber-500/35 bg-amber-950/15 p-3 space-y-2.5 min-w-0">
        <div className="text-xs font-bold text-amber-200">
          {t('raid.admin.testTitle')}
        </div>
        <div className="text-xs text-slate-200 font-mono-nums">
          {t('raid.admin.currentProgress', {
            mk: formatRaidMkRoman(progress.unlockedMk),
            bar: progress.barPct,
            ifp: Math.floor(pilot.ifPoints ?? 0),
          })}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-end gap-1.5">
            <label className="block space-y-0.5">
              <span className="text-[10px] text-slate-300 block">MK (1–{cfg.maxMk})</span>
              <input
                type="number"
                min={1}
                value={mkInput}
                onChange={(e) => setMkInput(e.target.value)}
                data-testid="admin-raid-set-mk-input"
                className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 font-mono-nums"
              />
            </label>
            <button
              type="button"
              data-testid="admin-raid-set-mk-btn"
              onClick={() => {
                adminSetRaidMk(Math.max(1, Math.floor(parseNum(mkInput, 1))), 'kemete');
                onFlash?.(t('raid.admin.testUpdated'));
              }}
              className="min-h-[36px] px-3 rounded border border-amber-500/60 bg-amber-900/40 hover:bg-amber-800/50 text-xs font-semibold text-amber-100 cursor-pointer"
            >
              {t('raid.admin.setMkBtn')}
            </button>
          </div>

          <div className="flex items-end gap-1.5">
            <label className="block space-y-0.5">
              <span className="text-[10px] text-slate-300 block">HIGHER CLASS (0–100%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={barInput}
                onChange={(e) => setBarInput(e.target.value)}
                data-testid="admin-raid-set-bar-input"
                className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 font-mono-nums"
              />
            </label>
            <button
              type="button"
              data-testid="admin-raid-set-bar-btn"
              onClick={() => {
                adminSetRaidBar(
                  Math.max(0, Math.min(100, parseNum(barInput, 0))),
                  'kemete'
                );
                onFlash?.(t('raid.admin.testUpdated'));
              }}
              className="min-h-[36px] px-3 rounded border border-amber-500/60 bg-amber-900/40 hover:bg-amber-800/50 text-xs font-semibold text-amber-100 cursor-pointer"
            >
              {t('raid.admin.setBarBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
