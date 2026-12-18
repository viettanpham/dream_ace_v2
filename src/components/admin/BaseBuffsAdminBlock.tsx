import { Fragment, useState } from 'react';
import {
  DEFAULT_BASE_BUFF_ROWS,
  DEFAULT_TANG_VIEN_CONFIG,
  sanitizeBaseBuffsConfig,
  sanitizeTangVienConfig,
} from '../../engine/baseBuffs';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseBuffGainConfig,
  BaseBuffId,
  BaseBuffRowConfig,
  BaseBuffStatKey,
  BaseBuffStatPerRank,
  BaseBuffsConfig,
  Language,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

export interface BaseBuffsAdminBlockProps {
  adminConfig?: AdminConfig;
  adminUpdateConfig?: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export const ALL_BASE_BUFF_STATS: readonly BaseBuffStatKey[] = [
  'maxHpPct',
  'maxShieldPct',
  'defPct',
  'atkPct',
  'evaPct',
  'shieldRegenPct',
  'spStartPct',
  'healPct',
  'shipsPer3Ranks',
  'speedPct',
  'damageVsPiratePct',
  'pirateCreditPct',
];

const MAX_NUM_FIELD = 999_999_999;

function formatNum(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
}

function formatSingleR3Bonus(
  stat: BaseBuffStatKey,
  perRankValue: number,
  rank: number,
  lang: Language
): string {
  if (!Number.isFinite(perRankValue) || perRankValue <= 0) {
    if (stat === 'shipsPer3Ranks') {
      return lang === 'en' ? '+0 ships' : '+0 tàu';
    }
    return formatSingleR3BonusLabel(stat, '0', lang);
  }
  if (stat === 'shipsPer3Ranks') {
    const ships = Math.floor(rank / 3) * Math.floor(perRankValue);
    return lang === 'en'
      ? `+${ships} ${ships === 1 ? 'ship' : 'ships'}`
      : `+${ships} tàu`;
  }
  const v = formatNum(perRankValue * rank);
  return formatSingleR3BonusLabel(stat, v, lang);
}

function formatSingleR3BonusLabel(
  stat: BaseBuffStatKey,
  v: string,
  lang: Language
): string {
  switch (stat) {
    case 'maxHpPct':
      return lang === 'en' ? `+${v}% max HP` : `+${v}% HP tối đa`;
    case 'maxShieldPct':
      return lang === 'en' ? `+${v}% max shield` : `+${v}% khiên tối đa`;
    case 'defPct':
      return `+${v}% DEF`;
    case 'atkPct':
      return lang === 'en' ? `+${v}% ATK` : `+${v}% công`;
    case 'evaPct':
      return lang === 'en' ? `+${v}% EVA` : `+${v}% né`;
    case 'shieldRegenPct':
      return lang === 'en' ? `+${v}% shield regen` : `+${v}% hồi khiên`;
    case 'spStartPct':
      return lang === 'en' ? `+${v}% starting SP` : `+${v}% SP đầu trận`;
    case 'healPct':
      return lang === 'en' ? `+${v}% heal` : `+${v}% hồi phục`;
    case 'speedPct':
      return lang === 'en' ? `+${v}% speed` : `+${v}% tốc độ`;
    case 'damageVsPiratePct':
      return lang === 'en' ? `+${v}% ATK vs pirates` : `+${v}% công vs cướp biển`;
    case 'pirateCreditPct':
      return lang === 'en' ? `+${v}% pirate Credits` : `+${v}% Credit cướp biển`;
    default:
      return `+${v}`;
  }
}

export function formatAdminBaseBuffR3Preview(
  perRank: BaseBuffStatPerRank[],
  lang: Language,
  emptyText: string
): string {
  const parts = perRank
    .filter((pr) => Number.isFinite(pr.value) && pr.value > 0)
    .map((pr) => formatSingleR3Bonus(pr.stat, pr.value, 3, lang));
  if (parts.length === 0) return emptyText;
  return `R3: ${parts.join(', ')}`;
}

function getTriggerLabel(
  id: BaseBuffId,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  const known = new Set([
    'canh_giac',
    'si_khi',
    'cong_su',
    'tiep_te',
    'hau_thuan',
    'tuan_phong',
    'truy_quet',
  ]);
  const key = known.has(id)
    ? (`admin.baseBuffs.trigger.${id}` as TranslationKey)
    : ('admin.baseBuffs.trigger.custom' as TranslationKey);
  return t(key);
}

function formatGainSummary(
  gain: BaseBuffGainConfig,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  const parts: string[] = [];
  if (gain.win !== undefined) {
    parts.push(`${t('admin.baseBuffs.gainWin')} +${gain.win}`);
  }
  if (gain.draw !== undefined) {
    parts.push(`${t('admin.baseBuffs.gainDraw')} +${gain.draw}`);
  }
  if (gain.lose !== undefined) {
    parts.push(`${t('admin.baseBuffs.gainLose')} +${gain.lose}`);
  }
  if (gain.trigger !== undefined) {
    parts.push(`${t('admin.baseBuffs.gainTrigger')} +${gain.trigger}`);
  }
  return parts.join(' / ') || '—';
}

export function BaseBuffsAdminBlock({
  adminConfig: propAdminConfig,
  adminUpdateConfig: propAdminUpdateConfig,
  onFlash,
}: BaseBuffsAdminBlockProps) {
  const storeAdminConfig = useGameStore((s) => s.adminConfig);
  const storeAdminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const { lang, t } = useI18n();

  const adminConfig = propAdminConfig ?? storeAdminConfig;
  const adminUpdateConfig = propAdminUpdateConfig ?? storeAdminUpdateConfig;
  const cfg = sanitizeBaseBuffsConfig(adminConfig?.baseBuffs);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const commit = (next: BaseBuffsConfig, flashMsg?: string) => {
    adminUpdateConfig({ baseBuffs: sanitizeBaseBuffsConfig(next) });
    if (flashMsg && onFlash) onFlash(flashMsg);
  };

  const updateRow = (
    buffId: string,
    updater: (row: BaseBuffRowConfig) => BaseBuffRowConfig,
    flashMsg?: string
  ) => {
    commit(
      {
        ...cfg,
        buffs: cfg.buffs.map((row) => (row.id === buffId ? updater(row) : row)),
      },
      flashMsg
    );
  };

  const handleNpcFactorChange = (rawValue: string) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(MAX_NUM_FIELD, Math.max(0, parsed));
    commit({
      ...cfg,
      npcRankFactor: clamped,
    });
  };

  const handleGainChange = (
    buffId: string,
    field: keyof BaseBuffGainConfig,
    rawValue: string
  ) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const nextInt = Math.min(MAX_NUM_FIELD, Math.max(0, Math.floor(parsed)));
    updateRow(buffId, (row) => ({
      ...row,
      gain: {
        ...row.gain,
        [field]: nextInt,
      },
    }));
  };

  const handlePerRankValueChange = (
    buffId: string,
    idx: number,
    stat: BaseBuffStatKey,
    rawValue: string
  ) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const isCount = stat === 'shipsPer3Ranks';
    const maxVal = isCount ? MAX_NUM_FIELD : 100;
    const clamped = isCount
      ? Math.min(maxVal, Math.max(0, Math.floor(parsed)))
      : Math.min(maxVal, Math.max(0, parsed));
    updateRow(buffId, (row) => ({
      ...row,
      perRank: row.perRank.map((entry, i) =>
        i === idx ? { ...entry, value: clamped } : entry
      ),
    }));
  };

  const handlePerRankStatChange = (
    buffId: string,
    idx: number,
    nextStat: BaseBuffStatKey
  ) => {
    updateRow(buffId, (row) => ({
      ...row,
      perRank: row.perRank.map((entry, i) => {
        if (i !== idx) return entry;
        const maxVal = nextStat === 'shipsPer3Ranks' ? MAX_NUM_FIELD : 100;
        return {
          stat: nextStat,
          value: Math.min(maxVal, Math.max(0, entry.value)),
        };
      }),
    }));
  };

  const handleAddPerRankStat = (buffId: string) => {
    updateRow(buffId, (row) => {
      const used = new Set(row.perRank.map((p) => p.stat));
      const candidate =
        ALL_BASE_BUFF_STATS.find((st) => !used.has(st)) ?? 'atkPct';
      return {
        ...row,
        perRank: [...row.perRank, { stat: candidate, value: 1 }],
      };
    });
  };

  const handleRemovePerRankStat = (buffId: string, idx: number) => {
    updateRow(buffId, (row) => {
      if (row.perRank.length <= 1) return row;
      return {
        ...row,
        perRank: row.perRank.filter((_, i) => i !== idx),
      };
    });
  };

  const handleIntRowField = (
    buffId: string,
    field: 'idleMonths' | 'rankMax',
    rawValue: string
  ) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const nextInt = Math.min(MAX_NUM_FIELD, Math.max(0, Math.floor(parsed)));
    updateRow(buffId, (row) => ({
      ...row,
      [field]: nextInt,
    }));
  };

  const handleResetRow = (buffId: string) => {
    const defRow = DEFAULT_BASE_BUFF_ROWS.find((r) => r.id === buffId);
    if (!defRow) return;
    updateRow(
      buffId,
      () => ({
        ...defRow,
        gain: { ...defRow.gain },
        perRank: defRow.perRank.map((p) => ({ ...p })),
        kinds: [...defRow.kinds],
      }),
      t('admin.baseBuffs.resetRowBtn')
    );
  };

  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);

  const handleTangVienToggle = (enabled: boolean) => {
    commit({
      ...cfg,
      tangVien: {
        ...tvCfg,
        enabled,
      },
    });
  };

  const handleTangVienIntField = (
    field: 'maxStacks' | 'gearMin' | 'gearMax',
    rawValue: string
  ) => {
    if (rawValue === '') return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const nextVal = Math.min(MAX_NUM_FIELD, Math.max(0, Math.floor(parsed)));
    const nextTv = {
      ...tvCfg,
      [field]: nextVal,
    };
    if (field === 'gearMin' && nextTv.gearMax < nextTv.gearMin) {
      nextTv.gearMax = nextTv.gearMin;
    } else if (field === 'gearMax' && nextTv.gearMax < nextTv.gearMin) {
      nextTv.gearMin = nextTv.gearMax;
    }
    commit({
      ...cfg,
      tangVien: nextTv,
    });
  };

  const handleResetTangVien = () => {
    commit(
      {
        ...cfg,
        tangVien: { ...DEFAULT_TANG_VIEN_CONFIG },
      },
      t('admin.baseBuffs.tangVien.resetBtn')
    );
  };

  const tvSampleStacks = tvCfg.maxStacks > 0 ? Math.min(3, tvCfg.maxStacks) : 0;
  const tvMinTotal = tvSampleStacks * tvCfg.gearMin;
  const tvMaxTotal = tvSampleStacks * tvCfg.gearMax;
  const tvRangeText =
    tvMinTotal === tvMaxTotal
      ? String(tvMinTotal)
      : `${tvMinTotal}-${tvMaxTotal}`;

  const scaledExample =
    cfg.npcRankFactor > 0 ? Math.ceil(3 * cfg.npcRankFactor) : 0;

  return (
    <div data-testid="admin-base-buffs-block" className="space-y-3 min-w-0">
      {/* Top controls: switchOn + npcRankFactor */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.baseBuffs.switchOnLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.baseBuffs.switchOnDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-base-buffs-switch"
            checked={cfg.switchOn}
            onChange={(e) =>
              commit({
                ...cfg,
                switchOn: e.target.checked,
              })
            }
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-900/60 space-y-1 min-w-0">
          <label
            htmlFor="admin-base-buffs-npc-factor-input"
            className="block text-xs font-semibold text-slate-200"
          >
            {t('admin.baseBuffs.npcRankFactorLabel')}
          </label>
          <input
            id="admin-base-buffs-npc-factor-input"
            type="number"
            data-testid="admin-base-buffs-npc-factor"
            min={0}
            max={MAX_NUM_FIELD}
            step="any"
            value={cfg.npcRankFactor}
            onChange={(e) => handleNpcFactorChange(e.target.value)}
            className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs font-mono-nums text-slate-100"
          />
          <AdminFieldHint
            testId="admin-hint-base-buffs-npcRankFactor"
            text={t('admin.hint.baseBuffs.npcRankFactor')}
          />
          <p
            data-testid="admin-base-buffs-npc-factor-ex"
            className="text-[11px] text-emerald-300 leading-snug break-words"
          >
            {t('admin.baseBuffs.npcRankFactorEx', {
              factor: formatNum(cfg.npcRankFactor),
              scaled: scaledExample,
            })}
          </p>
        </div>
      </div>

      {/* Buff rows table */}
      <div className="overflow-x-auto rounded border border-slate-800 bg-slate-950/60 min-w-0">
        <table
          data-testid="admin-base-buffs-table"
          className="w-full text-left border-collapse text-xs"
        >
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/80 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2 px-2.5 font-medium">
                {t('admin.baseBuffs.colName')}
              </th>
              <th className="py-2 px-2 font-medium text-center whitespace-nowrap">
                {t('admin.baseBuffs.colEnabled')}
              </th>
              <th className="py-2 px-2.5 font-medium">
                {t('admin.baseBuffs.colGain')}
              </th>
              <th className="py-2 px-2.5 font-medium">
                {t('admin.baseBuffs.colPerRank')}
              </th>
              <th className="py-2 px-2.5 font-medium">
                {t('admin.baseBuffs.colDecay')}
              </th>
              <th className="py-2 px-2.5 font-medium whitespace-nowrap">
                {t('admin.baseBuffs.colRankMax')}
              </th>
            </tr>
          </thead>
          <tbody>
            {cfg.buffs.map((row) => {
              const isExpanded = expandedId === row.id;
              const nameText =
                lang === 'en' ? row.nameEn || row.nameVi : row.nameVi || row.nameEn;
              const triggerText = getTriggerLabel(row.id, t);
              const gainText = formatGainSummary(row.gain, t);
              const perRankSummary = row.perRank
                .map((pr) =>
                  pr.stat === 'shipsPer3Ranks'
                    ? `${t(`admin.baseBuffs.stat.${pr.stat}` as TranslationKey)} +${pr.value}`
                    : `${t(`admin.baseBuffs.stat.${pr.stat}` as TranslationKey)}: +${formatNum(pr.value)}%`
                )
                .join(' · ');
              const decayText =
                row.idleMonths === 0
                  ? t('admin.baseBuffs.decayMonthly')
                  : t('admin.baseBuffs.decayIdle', { months: row.idleMonths });
              const rankMaxText =
                row.rankMax === 0
                  ? t('admin.baseBuffs.rankMaxUnlimited')
                  : `R${row.rankMax}`;
              const gainKeys = (
                Object.keys(row.gain) as Array<keyof BaseBuffGainConfig>
              ).filter((k) => row.gain[k] !== undefined);
              const activeGainKeys =
                gainKeys.length > 0 ? gainKeys : (['trigger'] as const);
              const r3PreviewText = formatAdminBaseBuffR3Preview(
                row.perRank,
                lang,
                t('admin.baseBuffs.livePreviewEmpty')
              );

              return (
                <Fragment key={row.id}>
                  <tr
                    data-testid={`admin-base-buff-row-${row.id}`}
                    onClick={() =>
                      setExpandedId((prev) => (prev === row.id ? null : row.id))
                    }
                    className={`border-b border-slate-800/70 hover:bg-slate-800/40 cursor-pointer ${
                      isExpanded ? 'bg-slate-900/70' : ''
                    }`}
                  >
                    <td className="py-2 px-2.5 align-middle font-semibold text-slate-100 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[15px] leading-none text-slate-300 select-none"
                          aria-hidden="true"
                        >
                          {row.icon || 'bolt'}
                        </span>
                        <span>{nameText}</span>
                      </span>
                    </td>
                    <td
                      className="py-2 px-2 align-middle text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={nameText}
                        data-testid={`admin-base-buff-enabled-${row.id}`}
                        checked={row.enabled}
                        onChange={(e) =>
                          updateRow(row.id, (r) => ({
                            ...r,
                            enabled: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2.5 align-middle text-slate-200">
                      <div className="font-medium">{triggerText}</div>
                      <div className="text-[11px] font-mono-nums text-slate-400">
                        {gainText}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 align-middle text-slate-200 font-mono-nums">
                      {perRankSummary || '—'}
                    </td>
                    <td className="py-2 px-2.5 align-middle text-slate-300">
                      {decayText}
                    </td>
                    <td className="py-2 px-2.5 align-middle font-mono-nums text-slate-300 whitespace-nowrap">
                      {rankMaxText}
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr
                      data-testid={`admin-base-buff-edit-${row.id}`}
                      className="border-b border-slate-800 bg-slate-900/50"
                    >
                      <td colSpan={6} className="p-3">
                        <div className="space-y-3 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                              <input
                                type="checkbox"
                                data-testid={`admin-base-buff-edit-enabled-${row.id}`}
                                checked={row.enabled}
                                onChange={(e) =>
                                  updateRow(row.id, (r) => ({
                                    ...r,
                                    enabled: e.target.checked,
                                  }))
                                }
                                className="w-4 h-4 accent-amber-500"
                              />
                              <span>
                                {t('admin.baseBuffs.enabledLabel')}: {nameText}
                              </span>
                            </label>

                            {DEFAULT_BASE_BUFF_ROWS.some((d) => d.id === row.id) && (
                              <button
                                type="button"
                                data-testid={`admin-base-buff-reset-${row.id}`}
                                onClick={() => handleResetRow(row.id)}
                                className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
                              >
                                {t('admin.baseBuffs.resetRowBtn')}
                              </button>
                            )}
                          </div>

                          {/* Editable gain numbers */}
                          <div className="space-y-1.5 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              {t('admin.baseBuffs.gainSectionLabel')} · {triggerText}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                              {activeGainKeys.map((gk) => {
                                const val = row.gain[gk] ?? 0;
                                const labelKey =
                                  gk === 'win'
                                    ? 'admin.baseBuffs.gainWin'
                                    : gk === 'draw'
                                      ? 'admin.baseBuffs.gainDraw'
                                      : gk === 'lose'
                                        ? 'admin.baseBuffs.gainLose'
                                        : 'admin.baseBuffs.gainTrigger';
                                return (
                                  <div key={gk} className="space-y-1 min-w-0">
                                    <label className="block text-xs font-medium text-slate-200">
                                      {t(labelKey)}
                                    </label>
                                    <input
                                      type="number"
                                      data-testid={`admin-base-buff-gain-${row.id}-${gk}`}
                                      min={0}
                                      max={MAX_NUM_FIELD}
                                      step={1}
                                      value={val}
                                      onChange={(e) =>
                                        handleGainChange(row.id, gk, e.target.value)
                                      }
                                      className="w-full h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
                                    />
                                    <AdminFieldHint
                                      testId={`admin-hint-base-buff-gain-${row.id}-${gk}`}
                                      text={t('admin.hint.baseBuffs.gain')}
                                    />
                                    <p className="text-[11px] text-emerald-300 leading-snug break-words">
                                      {t('admin.baseBuffs.gainEx', { val })}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Editable perRank stat lines */}
                          <div className="space-y-2 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                {t('admin.baseBuffs.perRankSectionLabel')}
                              </div>
                              <button
                                type="button"
                                data-testid={`admin-base-buff-add-stat-${row.id}`}
                                onClick={() => handleAddPerRankStat(row.id)}
                                className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
                              >
                                {t('admin.baseBuffs.addStatBtn')}
                              </button>
                            </div>

                            <div className="space-y-2">
                              {row.perRank.map((pr, idx) => {
                                const isCount = pr.stat === 'shipsPer3Ranks';
                                return (
                                  <div
                                    key={`${pr.stat}-${idx}`}
                                    className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 min-w-0"
                                  >
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                      <select
                                        data-testid={`admin-base-buff-stat-${row.id}-${idx}`}
                                        value={pr.stat}
                                        onChange={(e) =>
                                          handlePerRankStatChange(
                                            row.id,
                                            idx,
                                            e.target.value as BaseBuffStatKey
                                          )
                                        }
                                        className="h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100 max-w-full"
                                      >
                                        {ALL_BASE_BUFF_STATS.map((stKey) => (
                                          <option key={stKey} value={stKey}>
                                            {t(
                                              `admin.baseBuffs.stat.${stKey}` as TranslationKey
                                            )}
                                          </option>
                                        ))}
                                      </select>

                                      <input
                                        type="number"
                                        data-testid={`admin-base-buff-val-${row.id}-${idx}`}
                                        min={0}
                                        max={isCount ? MAX_NUM_FIELD : 100}
                                        step="any"
                                        value={pr.value}
                                        onChange={(e) =>
                                          handlePerRankValueChange(
                                            row.id,
                                            idx,
                                            pr.stat,
                                            e.target.value
                                          )
                                        }
                                        className="w-28 h-8 px-2 rounded bg-slate-950 border border-slate-700 text-xs font-mono-nums text-slate-100"
                                      />

                                      <button
                                        type="button"
                                        data-testid={`admin-base-buff-remove-stat-${row.id}-${idx}`}
                                        disabled={row.perRank.length <= 1}
                                        onClick={() =>
                                          handleRemovePerRankStat(row.id, idx)
                                        }
                                        className="h-8 px-2 rounded border border-rose-700/50 bg-rose-950/50 hover:bg-rose-900/70 text-[11px] text-rose-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                      >
                                        {t('admin.baseBuffs.removeStatBtn')}
                                      </button>
                                    </div>
                                    <AdminFieldHint
                                      testId={`admin-hint-base-buff-perRank-${row.id}-${idx}`}
                                      text={t(
                                        isCount
                                          ? 'admin.hint.baseBuffs.perRankCount'
                                          : 'admin.hint.baseBuffs.perRankPct'
                                      )}
                                    />
                                    <p className="text-[11px] text-emerald-300 leading-snug break-words">
                                      R3:{' '}
                                      {formatSingleR3Bonus(
                                        pr.stat,
                                        pr.value,
                                        3,
                                        lang
                                      )}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Live R3 combined preview */}
                            <p
                              data-testid={`admin-base-buff-preview-${row.id}`}
                              className="pt-1 text-xs font-semibold text-emerald-300 leading-snug break-words"
                            >
                              {r3PreviewText}
                            </p>
                          </div>

                          {/* Editable idleMonths & rankMax */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                            <div className="space-y-1 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
                              <label className="block text-xs font-medium text-slate-200">
                                {t('admin.baseBuffs.idleMonthsLabel')}
                              </label>
                              <input
                                type="number"
                                data-testid={`admin-base-buff-idle-${row.id}`}
                                min={0}
                                max={MAX_NUM_FIELD}
                                step={1}
                                value={row.idleMonths}
                                onChange={(e) =>
                                  handleIntRowField(
                                    row.id,
                                    'idleMonths',
                                    e.target.value
                                  )
                                }
                                className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
                              />
                              <AdminFieldHint
                                testId={`admin-hint-base-buff-idle-${row.id}`}
                                text={t('admin.hint.baseBuffs.idleMonths')}
                              />
                              <p className="text-[11px] text-emerald-300 leading-snug break-words">
                                {row.idleMonths === 0
                                  ? t('admin.baseBuffs.idleMonthsZeroEx')
                                  : t('admin.baseBuffs.idleMonthsEx', {
                                      months: row.idleMonths,
                                    })}
                              </p>
                            </div>

                            <div className="space-y-1 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
                              <label className="block text-xs font-medium text-slate-200">
                                {t('admin.baseBuffs.rankMaxLabel')}
                              </label>
                              <input
                                type="number"
                                data-testid={`admin-base-buff-rankmax-${row.id}`}
                                min={0}
                                max={MAX_NUM_FIELD}
                                step={1}
                                value={row.rankMax}
                                onChange={(e) =>
                                  handleIntRowField(
                                    row.id,
                                    'rankMax',
                                    e.target.value
                                  )
                                }
                                className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
                              />
                              <AdminFieldHint
                                testId={`admin-hint-base-buff-rankmax-${row.id}`}
                                text={t('admin.hint.baseBuffs.rankMax')}
                              />
                              <p className="text-[11px] text-emerald-300 leading-snug break-words">
                                {row.rankMax === 0
                                  ? t('admin.baseBuffs.rankMaxUnlimited')
                                  : t('admin.baseBuffs.rankMaxEx', {
                                      max: row.rankMax,
                                    })}
                              </p>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* TANGVIEN-1 ITEM 4: Tăng viện settings */}
      <div
        data-testid="admin-base-buffs-tang-vien"
        className="rounded border border-slate-800 bg-slate-900/60 p-3 space-y-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="text-xs font-semibold text-amber-300">
            {t('admin.baseBuffs.tangVien.title')}
          </div>
          <button
            type="button"
            data-testid="admin-base-buffs-tang-vien-reset"
            onClick={handleResetTangVien}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-950/80 hover:bg-slate-800 text-[11px] text-slate-200 cursor-pointer"
          >
            {t('admin.baseBuffs.tangVien.resetBtn')}
          </button>
        </div>

        <label className="p-2.5 rounded border border-slate-800/80 bg-slate-950/60 flex items-start justify-between gap-3 cursor-pointer min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.baseBuffs.tangVien.switchLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.baseBuffs.tangVien.switchDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-tang-vien-switch"
            checked={tvCfg.enabled}
            onChange={(e) => handleTangVienToggle(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
          <div className="space-y-1 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
            <label
              htmlFor="admin-tang-vien-max-stacks-input"
              className="block text-xs font-medium text-slate-200"
            >
              {t('admin.baseBuffs.tangVien.maxStacksLabel')}
            </label>
            <input
              id="admin-tang-vien-max-stacks-input"
              type="number"
              data-testid="admin-tang-vien-max-stacks"
              min={0}
              max={MAX_NUM_FIELD}
              step={1}
              value={tvCfg.maxStacks}
              onChange={(e) =>
                handleTangVienIntField('maxStacks', e.target.value)
              }
              className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="admin-hint-tang-vien-max-stacks"
              text={t('admin.baseBuffs.tangVien.maxStacksHint')}
            />
            <p
              data-testid="admin-tang-vien-max-stacks-ex"
              className="text-[11px] text-emerald-300 leading-snug break-words"
            >
              {t('admin.baseBuffs.tangVien.maxStacksEx', {
                max: tvCfg.maxStacks,
              })}
            </p>
          </div>

          <div className="space-y-1 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
            <label
              htmlFor="admin-tang-vien-gear-min-input"
              className="block text-xs font-medium text-slate-200"
            >
              {t('admin.baseBuffs.tangVien.gearMinLabel')}
            </label>
            <input
              id="admin-tang-vien-gear-min-input"
              type="number"
              data-testid="admin-tang-vien-gear-min"
              min={0}
              max={MAX_NUM_FIELD}
              step={1}
              value={tvCfg.gearMin}
              onChange={(e) =>
                handleTangVienIntField('gearMin', e.target.value)
              }
              className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="admin-hint-tang-vien-gear-min"
              text={t('admin.baseBuffs.tangVien.gearMinHint')}
            />
            <p
              data-testid="admin-tang-vien-gear-min-ex"
              className="text-[11px] text-emerald-300 leading-snug break-words"
            >
              {t('admin.baseBuffs.tangVien.gearMinEx', {
                sampleStacks: tvSampleStacks,
                minTotal: tvMinTotal,
              })}
            </p>
          </div>

          <div className="space-y-1 rounded border border-slate-800/80 bg-slate-950/60 p-2.5 min-w-0">
            <label
              htmlFor="admin-tang-vien-gear-max-input"
              className="block text-xs font-medium text-slate-200"
            >
              {t('admin.baseBuffs.tangVien.gearMaxLabel')}
            </label>
            <input
              id="admin-tang-vien-gear-max-input"
              type="number"
              data-testid="admin-tang-vien-gear-max"
              min={0}
              max={MAX_NUM_FIELD}
              step={1}
              value={tvCfg.gearMax}
              onChange={(e) =>
                handleTangVienIntField('gearMax', e.target.value)
              }
              className="w-full max-w-[180px] h-8 px-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono-nums text-slate-100"
            />
            <AdminFieldHint
              testId="admin-hint-tang-vien-gear-max"
              text={t('admin.baseBuffs.tangVien.gearMaxHint')}
            />
            <p
              data-testid="admin-tang-vien-gear-max-ex"
              className="text-[11px] text-emerald-300 leading-snug break-words"
            >
              {t('admin.baseBuffs.tangVien.gearMaxEx', {
                sampleStacks: tvSampleStacks,
                maxTotal: tvMaxTotal,
              })}
            </p>
          </div>
        </div>

        <p
          data-testid="admin-tang-vien-summary-ex"
          className="text-xs text-emerald-300 bg-slate-950/70 border border-slate-800/80 rounded px-2.5 py-2 leading-snug break-words"
        >
          {t('admin.baseBuffs.tangVien.summaryEx', {
            sampleStacks: tvSampleStacks,
            range: tvRangeText,
          })}
        </p>
      </div>
    </div>
  );
}
