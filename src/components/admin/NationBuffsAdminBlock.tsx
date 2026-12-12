import {
  applyReductionFloor,
  cloneNationBuffsConfig,
  DEFAULT_NATION_BUFFS_CONFIG,
  NATION_BUFFS_NUM_MAX,
  sanitizeNationBuffsConfig,
} from '../../engine/nationBuffs';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig, NationBuffsConfig } from '../../types/game';

export interface NationBuffsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  onFlash?: (msg: string) => void;
}

interface NumFieldProps {
  label: string;
  example: string;
  value: number;
  min?: number;
  max?: number;
  testId: string;
  onCommit: (nextVal: number) => void;
}

function NationBuffNumField({
  label,
  example,
  value,
  min = 0,
  max = NATION_BUFFS_NUM_MAX,
  testId,
  onCommit,
}: NumFieldProps) {
  return (
    <label className="space-y-1 block min-w-0">
      <span className="text-[11px] font-medium text-slate-300 block">
        {label}
      </span>
      <input
        type="number"
        min={min}
        max={max}
        data-testid={testId}
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '' || raw === '-') return;
          const parsed = Number(raw);
          if (!Number.isFinite(parsed)) return;
          onCommit(Math.max(min, Math.min(max, parsed)));
        }}
        className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
      />
      <span
        data-testid={`${testId}-ex`}
        className="text-[10px] text-sky-300 block leading-snug"
      >
        {example}
      </span>
    </label>
  );
}

export function NationBuffsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
  onFlash,
}: NationBuffsAdminBlockProps) {
  const cfg = sanitizeNationBuffsConfig(adminConfig.nationBuffs);

  const commit = (next: NationBuffsConfig) => {
    adminUpdateConfig({
      nationBuffs: sanitizeNationBuffsConfig(next),
    });
  };

  const updateGuard = (patch: Partial<NationBuffsConfig['guard']>) => {
    commit({ ...cfg, guard: { ...cfg.guard, ...patch } });
  };
  const updateSupport = (patch: Partial<NationBuffsConfig['support']>) => {
    commit({ ...cfg, support: { ...cfg.support, ...patch } });
  };
  const updateMomentum = (patch: Partial<NationBuffsConfig['momentum']>) => {
    commit({ ...cfg, momentum: { ...cfg.momentum, ...patch } });
  };
  const updateRevenge = (patch: Partial<NationBuffsConfig['revenge']>) => {
    commit({ ...cfg, revenge: { ...cfg.revenge, ...patch } });
  };

  const floorSampleDays = Math.max(
    1,
    Math.round(applyReductionFloor(10, -140, cfg))
  );
  const floorSampleCost = Math.round(applyReductionFloor(1500, -140, cfg));
  const guardDefRMax =
    cfg.guard.rankMax > 0
      ? cfg.guard.defFirstPct +
        cfg.guard.defPerRankPct * Math.max(0, cfg.guard.rankMax - 1)
      : 0;
  const guardRepairR5 =
    cfg.guard.repairMaxPct <= 0
      ? Math.max(
          cfg.guard.repairMaxPct,
          cfg.guard.repairTimePct + cfg.guard.repairExtraPer5Pct
        )
      : Math.min(
          cfg.guard.repairMaxPct,
          cfg.guard.repairTimePct + cfg.guard.repairExtraPer5Pct
        );
  const supMax = cfg.support.rankMax;
  const momMax = cfg.momentum.rankMax;
  const revMax = cfg.revenge.rankMax;

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-nation-buffs-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.nationBuffs.switchOnLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.nationBuffs.switchOnDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-nation-buffs-switchOn"
            checked={cfg.switchOn}
            onChange={(e) => commit({ ...cfg, switchOn: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <button
          type="button"
          data-testid="admin-nation-buffs-reset"
          onClick={() => {
            adminUpdateConfig({
              nationBuffs: cloneNationBuffsConfig(DEFAULT_NATION_BUFFS_CONFIG),
            });
            onFlash?.(t('admin.nationBuffs.resetDone'));
          }}
          className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          {t('admin.nationBuffs.resetBtn')}
        </button>
      </div>

      {/* Global Reduction Floor */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.nationBuffs.floorGroupTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <NationBuffNumField
            label={t('admin.nationBuffs.floorPct')}
            example={t('admin.nationBuffs.floorPctEx', {
              pct: cfg.floorPct,
              days: floorSampleDays,
              cost: floorSampleCost,
            })}
            value={cfg.floorPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-floorPct"
            onCommit={(v) => commit({ ...cfg, floorPct: v })}
          />
        </div>
      </div>

      {/* 1. Thủ vệ Thủ đô */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.nationBuffs.guardGroupTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.triggerAvgPct')}
            example={t('admin.nationBuffs.guard.triggerAvgPctEx', {
              pct: cfg.guard.triggerAvgPct,
            })}
            value={cfg.guard.triggerAvgPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-guard-triggerAvgPct"
            onCommit={(v) => updateGuard({ triggerAvgPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.rankMax')}
            example={t('admin.nationBuffs.guard.rankMaxEx', {
              max: cfg.guard.rankMax,
              defMax: guardDefRMax,
            })}
            value={cfg.guard.rankMax}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-guard-rankMax"
            onCommit={(v) => updateGuard({ rankMax: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.gainDefend')}
            example={t('admin.nationBuffs.guard.gainDefendEx', {
              val: cfg.guard.gainDefend,
            })}
            value={cfg.guard.gainDefend}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-guard-gainDefend"
            onCommit={(v) => updateGuard({ gainDefend: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.gainLost')}
            example={t('admin.nationBuffs.guard.gainLostEx', {
              val: cfg.guard.gainLost,
            })}
            value={cfg.guard.gainLost}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-guard-gainLost"
            onCommit={(v) => updateGuard({ gainLost: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.defFirstPct')}
            example={t('admin.nationBuffs.guard.defFirstPctEx', {
              val: cfg.guard.defFirstPct,
            })}
            value={cfg.guard.defFirstPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-guard-defFirstPct"
            onCommit={(v) => updateGuard({ defFirstPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.defPerRankPct')}
            example={t('admin.nationBuffs.guard.defPerRankPctEx', {
              val: cfg.guard.defPerRankPct,
              r7: cfg.guard.defFirstPct + cfg.guard.defPerRankPct * 6,
            })}
            value={cfg.guard.defPerRankPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-guard-defPerRankPct"
            onCommit={(v) => updateGuard({ defPerRankPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.alertRankMult')}
            example={t('admin.nationBuffs.guard.alertRankMultEx', {
              val: cfg.guard.alertRankMult,
              mult: Math.round((cfg.guard.alertRankMult / 100) * 100) / 100,
            })}
            value={cfg.guard.alertRankMult}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-guard-alertRankMult"
            onCommit={(v) => updateGuard({ alertRankMult: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.repairTimePct')}
            example={t('admin.nationBuffs.guard.repairTimePctEx', {
              val: cfg.guard.repairTimePct,
            })}
            value={cfg.guard.repairTimePct}
            min={-100}
            max={100}
            testId="admin-nation-buffs-guard-repairTimePct"
            onCommit={(v) => updateGuard({ repairTimePct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.repairExtraPer5Pct')}
            example={t('admin.nationBuffs.guard.repairExtraPer5PctEx', {
              val: cfg.guard.repairExtraPer5Pct,
              r5: guardRepairR5,
            })}
            value={cfg.guard.repairExtraPer5Pct}
            min={-100}
            max={100}
            testId="admin-nation-buffs-guard-repairExtraPer5Pct"
            onCommit={(v) => updateGuard({ repairExtraPer5Pct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.guard.repairMaxPct')}
            example={t('admin.nationBuffs.guard.repairMaxPctEx', {
              val: cfg.guard.repairMaxPct,
            })}
            value={cfg.guard.repairMaxPct}
            min={-100}
            max={100}
            testId="admin-nation-buffs-guard-repairMaxPct"
            onCommit={(v) => updateGuard({ repairMaxPct: v })}
          />
        </div>
      </div>

      {/* 2. Hỗ trợ Quốc gia */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.nationBuffs.supportGroupTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <NationBuffNumField
            label={t('admin.nationBuffs.support.rankMax')}
            example={t('admin.nationBuffs.support.rankMaxEx', {
              max: supMax,
            })}
            value={cfg.support.rankMax}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-support-rankMax"
            onCommit={(v) => updateSupport({ rankMax: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.support.recruitPctPerRank')}
            example={t('admin.nationBuffs.support.recruitPctPerRankEx', {
              val: cfg.support.recruitPctPerRank,
              atMax: Math.round(
                applyReductionFloor(
                  1500,
                  cfg.support.recruitPctPerRank * supMax,
                  cfg
                )
              ),
              max: supMax,
            })}
            value={cfg.support.recruitPctPerRank}
            min={-100}
            max={100}
            testId="admin-nation-buffs-support-recruitPctPerRank"
            onCommit={(v) => updateSupport({ recruitPctPerRank: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.support.repairTimePctPerRank')}
            example={t('admin.nationBuffs.support.repairTimePctPerRankEx', {
              val: cfg.support.repairTimePctPerRank,
              atMax: Math.max(
                1,
                Math.round(
                  applyReductionFloor(
                    10,
                    cfg.support.repairTimePctPerRank * supMax,
                    cfg
                  )
                )
              ),
              max: supMax,
            })}
            value={cfg.support.repairTimePctPerRank}
            min={-100}
            max={100}
            testId="admin-nation-buffs-support-repairTimePctPerRank"
            onCommit={(v) => updateSupport({ repairTimePctPerRank: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.support.frontFundPctPerRank')}
            example={t('admin.nationBuffs.support.frontFundPctPerRankEx', {
              val: cfg.support.frontFundPctPerRank,
              total: cfg.support.frontFundPctPerRank * supMax,
              max: supMax,
            })}
            value={cfg.support.frontFundPctPerRank}
            min={0}
            max={100}
            testId="admin-nation-buffs-support-frontFundPctPerRank"
            onCommit={(v) => updateSupport({ frontFundPctPerRank: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.support.hauThuanGainPctPerRank')}
            example={t('admin.nationBuffs.support.hauThuanGainPctPerRankEx', {
              val: cfg.support.hauThuanGainPctPerRank,
              total: cfg.support.hauThuanGainPctPerRank * supMax,
              max: supMax,
            })}
            value={cfg.support.hauThuanGainPctPerRank}
            min={0}
            max={100}
            testId="admin-nation-buffs-support-hauThuanGainPctPerRank"
            onCommit={(v) => updateSupport({ hauThuanGainPctPerRank: v })}
          />
        </div>
      </div>

      {/* 3. Khí thế */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.nationBuffs.momentumGroupTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <NationBuffNumField
            label={t('admin.nationBuffs.momentum.rankMax')}
            example={t('admin.nationBuffs.momentum.rankMaxEx', {
              max: momMax,
              total: cfg.momentum.atkPctPerRank * momMax,
            })}
            value={cfg.momentum.rankMax}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-momentum-rankMax"
            onCommit={(v) => updateMomentum({ rankMax: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.momentum.atkPctPerRank')}
            example={t('admin.nationBuffs.momentum.atkPctPerRankEx', {
              val: cfg.momentum.atkPctPerRank,
              r3: cfg.momentum.atkPctPerRank * 3,
            })}
            value={cfg.momentum.atkPctPerRank}
            min={0}
            max={100}
            testId="admin-nation-buffs-momentum-atkPctPerRank"
            onCommit={(v) => updateMomentum({ atkPctPerRank: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.momentum.idleMonths')}
            example={t('admin.nationBuffs.momentum.idleMonthsEx', {
              months: cfg.momentum.idleMonths,
            })}
            value={cfg.momentum.idleMonths}
            min={1}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-momentum-idleMonths"
            onCommit={(v) => updateMomentum({ idleMonths: Math.round(v) })}
          />
        </div>
      </div>

      {/* 4. Phục thù */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
        <div className="text-xs font-bold text-slate-100">
          {t('admin.nationBuffs.revengeGroupTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.rankMax')}
            example={t('admin.nationBuffs.revenge.rankMaxEx', {
              max: revMax,
            })}
            value={cfg.revenge.rankMax}
            min={0}
            max={NATION_BUFFS_NUM_MAX}
            testId="admin-nation-buffs-revenge-rankMax"
            onCommit={(v) => updateRevenge({ rankMax: Math.round(v) })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.cmdAtkPct')}
            example={t('admin.nationBuffs.revenge.cmdAtkPctEx', {
              val: cfg.revenge.cmdAtkPct,
              total: cfg.revenge.cmdAtkPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.cmdAtkPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-cmdAtkPct"
            onCommit={(v) => updateRevenge({ cmdAtkPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.cmdHpPct')}
            example={t('admin.nationBuffs.revenge.cmdHpPctEx', {
              val: cfg.revenge.cmdHpPct,
              total: cfg.revenge.cmdHpPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.cmdHpPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-cmdHpPct"
            onCommit={(v) => updateRevenge({ cmdHpPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.cmdExpPct')}
            example={t('admin.nationBuffs.revenge.cmdExpPctEx', {
              val: cfg.revenge.cmdExpPct,
              total: cfg.revenge.cmdExpPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.cmdExpPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-cmdExpPct"
            onCommit={(v) => updateRevenge({ cmdExpPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.sideAtkPct')}
            example={t('admin.nationBuffs.revenge.sideAtkPctEx', {
              val: cfg.revenge.sideAtkPct,
              total: cfg.revenge.sideAtkPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.sideAtkPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-sideAtkPct"
            onCommit={(v) => updateRevenge({ sideAtkPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.sideHpPct')}
            example={t('admin.nationBuffs.revenge.sideHpPctEx', {
              val: cfg.revenge.sideHpPct,
              total: cfg.revenge.sideHpPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.sideHpPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-sideHpPct"
            onCommit={(v) => updateRevenge({ sideHpPct: v })}
          />
          <NationBuffNumField
            label={t('admin.nationBuffs.revenge.sideExpPct')}
            example={t('admin.nationBuffs.revenge.sideExpPctEx', {
              val: cfg.revenge.sideExpPct,
              total: cfg.revenge.sideExpPct * revMax,
              max: revMax,
            })}
            value={cfg.revenge.sideExpPct}
            min={0}
            max={100}
            testId="admin-nation-buffs-revenge-sideExpPct"
            onCommit={(v) => updateRevenge({ sideExpPct: v })}
          />
        </div>
      </div>
    </div>
  );
}
