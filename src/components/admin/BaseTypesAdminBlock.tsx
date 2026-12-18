import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { getBaseSiegeMax } from '../../engine/baseSiege';
import {
  ALL_BASE_TYPES,
  allocateCustomBaseTypeId,
  BASE_TYPE_TEMPLATE_OPTIONS,
  cloneBaseTypesConfig,
  DEFAULT_BASE_TYPE_TABLE,
  DEFAULT_CAPITAL_MULT,
  sanitizeBaseTypesConfig,
} from '../../engine/baseTypes';
import { sanitizeMaxUnitsPerSide } from '../../engine/battleSize';
import { useI18n } from '../../i18n';
import type {
  AdminConfig,
  BaseTokenShape,
  BaseType,
  BaseTypeRow,
  BaseTypesConfig,
  CustomBaseTypeRow,
} from '../../types/game';

export interface BaseTypesAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

const ADDABLE_ROLE_TYPES: readonly BaseType[] = ALL_BASE_TYPES.filter(
  (bt) => bt !== 'capital'
);

type EditableNumericField =
  | 'battleSize'
  | 'defenseSquad'
  | 'localPerMk'
  | 'patrolTypeMult'
  | 'spareSlotMult'
  | 'hpL1'
  | 'shieldL1'
  | 'hpPerLevel'
  | 'shieldPerLevel'
  | 'hpPerMk'
  | 'shieldPerMk'
  | 'genWeightNear'
  | 'genWeightMid';

function fmtLocale(n: number, lang: 'vi' | 'en'): string {
  return Math.round(n).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
}

function getRowDisplayName(
  row: Pick<BaseTypeRow, 'nameVi' | 'nameEn'>,
  lang: 'vi' | 'en'
): string {
  return lang === 'en' ? row.nameEn || row.nameVi : row.nameVi || row.nameEn;
}

function getRowDisplayDesc(
  row: Pick<BaseTypeRow, 'descriptionVi' | 'descriptionEn'>,
  lang: 'vi' | 'en'
): string {
  return lang === 'en'
    ? row.descriptionEn || row.descriptionVi
    : row.descriptionVi || row.descriptionEn || '';
}

export function BaseTypesAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: BaseTypesAdminBlockProps) {
  const { lang, t } = useI18n();
  const cfg = useMemo(
    () => sanitizeBaseTypesConfig(adminConfig.baseTypes),
    [adminConfig.baseTypes]
  );
  const battleCeiling = sanitizeMaxUnitsPerSide(adminConfig.maxUnitsPerSide);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addNameVi, setAddNameVi] = useState('');
  const [addNameEn, setAddNameEn] = useState('');
  const [addDescVi, setAddDescVi] = useState('');
  const [addRoleOf, setAddRoleOf] = useState<BaseType>('outpost');

  const commitCfg = (next: BaseTypesConfig) => {
    adminUpdateConfig({
      baseTypes: sanitizeBaseTypesConfig(next),
    });
  };

  const totalNearWeight = useMemo(() => {
    let sum = 0;
    for (const bt of ALL_BASE_TYPES) {
      if (bt === 'capital') continue;
      sum += Math.max(0, cfg.rows[bt].genWeightNear);
    }
    for (const c of cfg.customRows ?? []) {
      sum += Math.max(0, c.genWeightNear);
    }
    return sum;
  }, [cfg]);

  const totalMidWeight = useMemo(() => {
    let sum = 0;
    for (const bt of ALL_BASE_TYPES) {
      if (bt === 'capital') continue;
      sum += Math.max(0, cfg.rows[bt].genWeightMid);
    }
    for (const c of cfg.customRows ?? []) {
      sum += Math.max(0, c.genWeightMid);
    }
    return sum;
  }, [cfg]);

  const updateBuiltInRow = (bt: BaseType, patch: Partial<BaseTypeRow>) => {
    const cur = cfg.rows[bt];
    commitCfg({
      ...cfg,
      rows: {
        ...cfg.rows,
        [bt]: {
          ...cur,
          ...patch,
          id: bt,
        },
      },
    });
  };

  const updateCustomRow = (
    customId: string,
    patch: Partial<CustomBaseTypeRow>
  ) => {
    const nextCustoms = (cfg.customRows ?? []).map((row) =>
      row.id === customId ? { ...row, ...patch, id: customId } : row
    );
    commitCfg({
      ...cfg,
      customRows: nextCustoms,
    });
  };

  const handleRestoreBuiltInRow = (bt: BaseType) => {
    const defRow = DEFAULT_BASE_TYPE_TABLE[bt];
    const cloned = cloneBaseTypesConfig({
      ...cfg,
      ...(bt === 'capital' ? { capitalMult: DEFAULT_CAPITAL_MULT } : {}),
      rows: {
        ...cfg.rows,
        [bt]: {
          ...defRow,
          passiveEffects: { ...(defRow.passiveEffects ?? {}) },
        },
      },
    });
    commitCfg(cloned);
    onFlash?.(
      t('admin.baseTypes.restoredMsg', {
        name: getRowDisplayName(defRow, lang),
      })
    );
  };

  const handleDeleteCustomRow = (customRow: CustomBaseTypeRow) => {
    const nextCustoms = (cfg.customRows ?? []).filter(
      (r) => r.id !== customRow.id
    );
    commitCfg({
      ...cfg,
      customRows: nextCustoms,
    });
    if (selectedId === customRow.id) {
      setSelectedId(null);
    }
    onFlash?.(
      t('admin.baseTypes.deletedMsg', {
        name: getRowDisplayName(customRow, lang),
      })
    );
  };

  const handleCreateCustomRow = () => {
    const cleanNameVi = addNameVi.trim();
    if (!cleanNameVi) return;
    const cleanNameEn = addNameEn.trim() || cleanNameVi;
    const template = cfg.rows[addRoleOf] ?? DEFAULT_BASE_TYPE_TABLE.outpost;
    const newId = allocateCustomBaseTypeId(cfg);
    const newRow: CustomBaseTypeRow = {
      ...template,
      id: newId,
      roleOf: addRoleOf,
      nameVi: cleanNameVi,
      nameEn: cleanNameEn,
      descriptionVi: addDescVi.trim() || template.descriptionVi,
      descriptionEn: addDescVi.trim() || template.descriptionEn || template.descriptionVi,
      passiveEffects: { ...(template.passiveEffects ?? {}) },
    };
    commitCfg({
      ...cfg,
      customRows: [...(cfg.customRows ?? []), newRow],
    });
    setAddNameVi('');
    setAddNameEn('');
    setAddDescVi('');
    setShowAddForm(false);
    setSelectedId(newId);
    onFlash?.(
      t('admin.baseTypes.addedMsg', {
        name: getRowDisplayName(newRow, lang),
      })
    );
  };

  const customRows = cfg.customRows ?? [];
  const selectedBuiltIn: BaseTypeRow | null =
    selectedId && ALL_BASE_TYPES.includes(selectedId as BaseType)
      ? cfg.rows[selectedId as BaseType]
      : null;
  const selectedCustom: CustomBaseTypeRow | null =
    selectedId && !selectedBuiltIn
      ? customRows.find((c) => c.id === selectedId) ?? null
      : null;
  const selectedRow: BaseTypeRow | CustomBaseTypeRow | null =
    selectedBuiltIn ?? selectedCustom;
  const isSelectedCustom = Boolean(selectedCustom);
  const isSelectedCapital = selectedRow?.id === 'capital';

  const patchSelected = (patch: Partial<BaseTypeRow>) => {
    if (!selectedRow) return;
    if (selectedCustom) {
      updateCustomRow(selectedCustom.id, patch);
    } else if (selectedBuiltIn) {
      updateBuiltInRow(selectedBuiltIn.id, patch);
    }
  };

  const updateSelectedNumber = (
    field: EditableNumericField,
    rawVal: string,
    min: number
  ) => {
    if (rawVal === '') return;
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(min, Math.min(999_999_999, Math.floor(parsed)));
    patchSelected({ [field]: clamped } as Partial<BaseTypeRow>);
  };

  const selectedPoolL12 = selectedRow
    ? getBaseSiegeMax(
        isSelectedCustom ? selectedCustom!.roleOf : (selectedRow.id as BaseType),
        adminConfig.baseSiege,
        0,
        {
          level: 12,
          mk: 1,
          baseTypesCfg: cfg,
          ...(isSelectedCustom ? { baseTypeVariant: selectedCustom!.id } : {}),
        }
      )
    : null;

  const selectedPoolL5 = selectedRow
    ? getBaseSiegeMax(
        isSelectedCustom ? selectedCustom!.roleOf : (selectedRow.id as BaseType),
        adminConfig.baseSiege,
        0,
        {
          level: 5,
          mk: 0,
          baseTypesCfg: cfg,
          ...(isSelectedCustom ? { baseTypeVariant: selectedCustom!.id } : {}),
        }
      )
    : null;

  const capitalPoolL1 = getBaseSiegeMax('capital', adminConfig.baseSiege, 0, {
    level: 1,
    mk: 0,
    baseTypesCfg: cfg,
  });

  return (
    <div data-testid="admin-base-types-block" className="space-y-3 min-w-0">
      {/* Toolbar: + Add custom type */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <button
          type="button"
          data-testid="admin-base-types-add-toggle"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="h-9 px-3 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('admin.baseTypes.addBtn')}</span>
        </button>
      </div>

      {/* Add custom type inline form */}
      {showAddForm && (
        <div
          data-testid="admin-base-types-add-form"
          className="p-3 rounded-lg border border-emerald-500/35 bg-slate-950/80 space-y-2.5 min-w-0"
        >
          <div className="text-xs font-bold text-emerald-300">
            {t('admin.baseTypes.addTitle')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.nameVi')}
              </span>
              <input
                type="text"
                data-testid="admin-base-types-add-nameVi"
                value={addNameVi}
                onChange={(e) => setAddNameVi(e.target.value)}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.nameEn')}
              </span>
              <input
                type="text"
                data-testid="admin-base-types-add-nameEn"
                value={addNameEn}
                onChange={(e) => setAddNameEn(e.target.value)}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.descVi')}
              </span>
              <input
                type="text"
                data-testid="admin-base-types-add-descVi"
                value={addDescVi}
                onChange={(e) => setAddDescVi(e.target.value)}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.addRoleLabel')}
              </span>
              <select
                data-testid="admin-base-types-add-roleOf"
                value={addRoleOf}
                onChange={(e) => setAddRoleOf(e.target.value as BaseType)}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              >
                {ADDABLE_ROLE_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {getRowDisplayName(cfg.rows[bt], lang)}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-400 leading-snug block">
                {t('admin.baseTypes.addRoleHint')}
              </span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="admin-base-types-add-submit"
              disabled={!addNameVi.trim()}
              onClick={handleCreateCustomRow}
              className="h-9 px-3 rounded bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              {t('admin.baseTypes.addSubmit')}
            </button>
            <button
              type="button"
              data-testid="admin-base-types-add-cancel"
              onClick={() => setShowAddForm(false)}
              className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs cursor-pointer"
            >
              {t('admin.baseTypes.addCancel')}
            </button>
          </div>
        </div>
      )}

      {/* Table inside single horizontal scroll container on phone */}
      <div
        data-testid="admin-base-types-table-scroll"
        className="w-full max-w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60"
      >
        <table className="w-full min-w-[780px] text-left border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-300">
              <th className="py-2 px-2.5 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.name')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baseTypes.col.desc')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.l1')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.perLevel')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.perMk')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.defSquad')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.localPerMk')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.patrolTypeMult')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.spareSlotMult')}
              </th>
              <th className="py-2 px-2 font-semibold whitespace-nowrap">
                {t('admin.baseTypes.col.weights')}
              </th>
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.baseTypes.col.passive')}
              </th>
            </tr>
          </thead>
          <tbody>
            {ALL_BASE_TYPES.map((bt) => {
              const row = cfg.rows[bt];
              const isSelected = selectedId === bt;
              const isCap = bt === 'capital';
              return (
                <tr
                  key={bt}
                  data-testid={`admin-base-types-row-${bt}`}
                  onClick={() =>
                    setSelectedId((prev) => (prev === bt ? null : bt))
                  }
                  className={`border-b border-slate-800/70 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-sky-500/15 text-slate-100'
                      : 'hover:bg-slate-900/70 text-slate-200'
                  }`}
                >
                  <td className="py-2 px-2.5 font-semibold whitespace-nowrap">
                    <span>{getRowDisplayName(row, lang)}</span>
                    {isCap && (
                      <span className="ml-1.5 px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-normal">
                        {t('admin.baseTypes.badge.capital')}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-slate-300 max-w-[180px]">
                    {getRowDisplayDesc(row, lang)}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {isCap
                      ? t('admin.baseTypes.capitalCell', { mult: cfg.capitalMult })
                      : `${fmtLocale(row.hpL1, lang)} / ${fmtLocale(row.shieldL1, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {isCap
                      ? '—'
                      : `+${fmtLocale(row.hpPerLevel, lang)} / +${fmtLocale(row.shieldPerLevel, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {isCap
                      ? '—'
                      : `+${fmtLocale(row.hpPerMk, lang)} / +${fmtLocale(row.shieldPerMk, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {row.defenseSquad}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    +{row.localPerMk}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    ×{row.patrolTypeMult}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    ×{row.spareSlotMult ?? 1}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {isCap
                      ? '—'
                      : `${row.genWeightNear} / ${row.genWeightMid}`}
                  </td>
                  <td className="py-2 px-2.5 text-slate-300 max-w-[180px]">
                    {row.passiveVi || '—'}
                  </td>
                </tr>
              );
            })}

            {customRows.map((row) => {
              const isSelected = selectedId === row.id;
              const roleName = getRowDisplayName(cfg.rows[row.roleOf], lang);
              return (
                <tr
                  key={row.id}
                  data-testid={`admin-base-types-row-${row.id}`}
                  onClick={() =>
                    setSelectedId((prev) => (prev === row.id ? null : row.id))
                  }
                  className={`border-b border-slate-800/70 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-emerald-500/15 text-slate-100'
                      : 'hover:bg-slate-900/70 text-slate-200'
                  }`}
                >
                  <td className="py-2 px-2.5 font-semibold whitespace-nowrap">
                    <span>{getRowDisplayName(row, lang)}</span>
                    <span className="ml-1.5 px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-normal">
                      {t('admin.baseTypes.badge.custom', { role: roleName })}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-slate-300 max-w-[180px]">
                    {getRowDisplayDesc(row, lang)}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {`${fmtLocale(row.hpL1, lang)} / ${fmtLocale(row.shieldL1, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {`+${fmtLocale(row.hpPerLevel, lang)} / +${fmtLocale(row.shieldPerLevel, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {`+${fmtLocale(row.hpPerMk, lang)} / +${fmtLocale(row.shieldPerMk, lang)}`}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {row.defenseSquad}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    +{row.localPerMk}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    ×{row.patrolTypeMult}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    ×{row.spareSlotMult ?? 1}
                  </td>
                  <td className="py-2 px-2 font-mono-nums whitespace-nowrap">
                    {`${row.genWeightNear} / ${row.genWeightMid}`}
                  </td>
                  <td className="py-2 px-2.5 text-slate-300 max-w-[180px]">
                    {row.passiveVi || '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inline edit box directly under the table when a row is clicked */}
      {selectedRow && selectedPoolL12 && (
        <div
          data-testid={`admin-base-types-editor-${selectedRow.id}`}
          className="p-3 rounded-lg border border-sky-500/35 bg-slate-950/80 space-y-3 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-bold text-sky-300 break-words">
                {t('admin.baseTypes.editTitle', {
                  name: getRowDisplayName(selectedRow, lang),
                })}
              </div>
              {selectedCustom && (
                <div className="text-[11px] text-emerald-300">
                  {t('admin.baseTypes.badge.custom', {
                    role: getRowDisplayName(cfg.rows[selectedCustom.roleOf], lang),
                  })}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isSelectedCustom && selectedCustom ? (
                <button
                  type="button"
                  data-testid={`admin-base-types-delete-${selectedCustom.id}`}
                  onClick={() => handleDeleteCustomRow(selectedCustom)}
                  className="h-8 px-2.5 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>{t('admin.baseTypes.deleteCustom')}</span>
                </button>
              ) : (
                selectedBuiltIn && (
                  <button
                    type="button"
                    data-testid={`admin-base-types-restore-${selectedBuiltIn.id}`}
                    onClick={() => handleRestoreBuiltInRow(selectedBuiltIn.id)}
                    className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{t('admin.baseTypes.restoreRow')}</span>
                  </button>
                )
              )}
              <button
                type="button"
                data-testid="admin-base-types-editor-close"
                onClick={() => setSelectedId(null)}
                className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>{t('admin.baseTypes.closeEdit')}</span>
              </button>
            </div>
          </div>

          {/* Live example / Capital rule banner */}
          <div
            data-testid="admin-base-types-editor-banner"
            className="text-[11px] font-mono-nums rounded border border-amber-500/30 bg-amber-500/10 text-amber-200 px-2.5 py-1.5 break-words"
          >
            {isSelectedCapital
              ? t('admin.baseTypes.capitalBanner', {
                  mult: cfg.capitalMult,
                  hp: fmtLocale(selectedPoolL12.maxHp, lang),
                  shield: fmtLocale(selectedPoolL12.maxShield, lang),
                })
              : t('admin.baseTypes.liveSampleBanner', {
                  hp: fmtLocale(selectedPoolL12.maxHp, lang),
                  shield: fmtLocale(selectedPoolL12.maxShield, lang),
                })}
          </div>

          {/* Editable fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.nameVi')}
              </span>
              <input
                type="text"
                data-testid={`admin-base-types-edit-${selectedRow.id}-nameVi`}
                value={selectedRow.nameVi}
                onChange={(e) => patchSelected({ nameVi: e.target.value })}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.nameEn')}
              </span>
              <input
                type="text"
                data-testid={`admin-base-types-edit-${selectedRow.id}-nameEn`}
                value={selectedRow.nameEn}
                onChange={(e) => patchSelected({ nameEn: e.target.value })}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.tokenShape')}
              </span>
              <select
                data-testid={`admin-base-types-edit-${selectedRow.id}-tokenShape`}
                value={selectedRow.tokenShape}
                onChange={(e) =>
                  patchSelected({ tokenShape: e.target.value as BaseTokenShape })
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              >
                <option value="round">{t('admin.baseTypes.shape.round')}</option>
                <option value="square">{t('admin.baseTypes.shape.square')}</option>
              </select>
            </label>

            <label className="space-y-1 block min-w-0 sm:col-span-2 lg:col-span-3">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.descVi')}
              </span>
              <input
                type="text"
                data-testid={`admin-base-types-edit-${selectedRow.id}-descriptionVi`}
                value={selectedRow.descriptionVi}
                onChange={(e) =>
                  patchSelected({ descriptionVi: e.target.value })
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.battleSize')}
              </span>
              <input
                type="number"
                min={1}
                max={999999999}
                data-testid={`admin-base-types-edit-${selectedRow.id}-battleSize`}
                value={selectedRow.battleSize}
                onChange={(e) =>
                  updateSelectedNumber('battleSize', e.target.value, 1)
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                {t('admin.baseTypes.ex.battleSize', {
                  size: selectedRow.battleSize,
                  eff: Math.max(
                    1,
                    Math.min(battleCeiling, Math.floor(selectedRow.battleSize))
                  ),
                })}
              </span>
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.defenseSquad')}
              </span>
              <input
                type="number"
                min={1}
                max={999999999}
                data-testid={`admin-base-types-edit-${selectedRow.id}-defenseSquad`}
                value={selectedRow.defenseSquad}
                onChange={(e) =>
                  updateSelectedNumber('defenseSquad', e.target.value, 1)
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                {t('admin.baseTypes.ex.defenseSquad', {
                  count: selectedRow.defenseSquad,
                })}
              </span>
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.localPerMk')}
              </span>
              <input
                type="number"
                min={0}
                max={999999999}
                data-testid={`admin-base-types-edit-${selectedRow.id}-localPerMk`}
                value={selectedRow.localPerMk}
                onChange={(e) =>
                  updateSelectedNumber('localPerMk', e.target.value, 0)
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                {t('admin.baseTypes.ex.localPerMk', {
                  base: selectedRow.defenseSquad,
                  perMk: selectedRow.localPerMk,
                  total: selectedRow.defenseSquad + selectedRow.localPerMk * 2,
                })}
              </span>
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.patrolTypeMult')}
              </span>
              <input
                type="number"
                min={1}
                max={999999999}
                data-testid={`admin-base-types-edit-${selectedRow.id}-patrolTypeMult`}
                value={selectedRow.patrolTypeMult}
                onChange={(e) =>
                  updateSelectedNumber('patrolTypeMult', e.target.value, 1)
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                {t('admin.baseTypes.ex.patrolTypeMult', {
                  mult: selectedRow.patrolTypeMult,
                  total: 20 * selectedRow.patrolTypeMult,
                })}
              </span>
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.spareSlotMult')}
              </span>
              <input
                type="number"
                min={0}
                max={999999999}
                data-testid={`admin-base-types-edit-${selectedRow.id}-spareSlotMult`}
                value={selectedRow.spareSlotMult ?? 1}
                onChange={(e) =>
                  updateSelectedNumber('spareSlotMult', e.target.value, 0)
                }
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                {t('admin.baseTypes.ex.spareSlotMult', {
                  mult: selectedRow.spareSlotMult ?? 1,
                  total: 2 * (selectedRow.spareSlotMult ?? 1),
                })}
              </span>
            </label>

            {isSelectedCapital ? (
              <label className="space-y-1 block min-w-0">
                <span className="text-[11px] font-semibold text-slate-200 block">
                  {t('admin.baseTypes.field.capitalMult')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={999999999}
                  data-testid="admin-base-types-edit-capitalMult"
                  value={cfg.capitalMult}
                  onChange={(e) => {
                    if (e.target.value === '') return;
                    const parsed = Number(e.target.value);
                    if (!Number.isFinite(parsed)) return;
                    commitCfg({
                      ...cfg,
                      capitalMult: Math.max(
                        1,
                        Math.min(999_999_999, Math.floor(parsed))
                      ),
                    });
                  }}
                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                />
                <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                  {t('admin.baseTypes.ex.capitalMult', {
                    mult: cfg.capitalMult,
                    hp: fmtLocale(capitalPoolL1.maxHp, lang),
                    shield: fmtLocale(capitalPoolL1.maxShield, lang),
                  })}
                </span>
              </label>
            ) : (
              <>
                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.hpL1')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-hpL1`}
                    value={selectedRow.hpL1}
                    onChange={(e) =>
                      updateSelectedNumber('hpL1', e.target.value, 1)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.hpL1', {
                      val: fmtLocale(selectedRow.hpL1, lang),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.shieldL1')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-shieldL1`}
                    value={selectedRow.shieldL1}
                    onChange={(e) =>
                      updateSelectedNumber('shieldL1', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.shieldL1', {
                      val: fmtLocale(selectedRow.shieldL1, lang),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.hpPerLevel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-hpPerLevel`}
                    value={selectedRow.hpPerLevel}
                    onChange={(e) =>
                      updateSelectedNumber('hpPerLevel', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.hpPerLevel', {
                      val: fmtLocale(selectedPoolL5?.maxHp ?? selectedRow.hpL1, lang),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.shieldPerLevel')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-shieldPerLevel`}
                    value={selectedRow.shieldPerLevel}
                    onChange={(e) =>
                      updateSelectedNumber('shieldPerLevel', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.shieldPerLevel', {
                      val: fmtLocale(
                        selectedPoolL5?.maxShield ?? selectedRow.shieldL1,
                        lang
                      ),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.hpPerMk')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-hpPerMk`}
                    value={selectedRow.hpPerMk}
                    onChange={(e) =>
                      updateSelectedNumber('hpPerMk', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.hpPerMk', {
                      val: fmtLocale(selectedPoolL12.maxHp, lang),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.shieldPerMk')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-shieldPerMk`}
                    value={selectedRow.shieldPerMk}
                    onChange={(e) =>
                      updateSelectedNumber('shieldPerMk', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.shieldPerMk', {
                      val: fmtLocale(selectedPoolL12.maxShield, lang),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.genWeightNear')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-genWeightNear`}
                    value={selectedRow.genWeightNear}
                    onChange={(e) =>
                      updateSelectedNumber('genWeightNear', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.genWeightNear', {
                      pct:
                        totalNearWeight > 0
                          ? Math.round(
                              (selectedRow.genWeightNear / totalNearWeight) *
                                100
                            )
                          : 0,
                      w: selectedRow.genWeightNear,
                      total: totalNearWeight,
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.genWeightMid')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999999999}
                    data-testid={`admin-base-types-edit-${selectedRow.id}-genWeightMid`}
                    value={selectedRow.genWeightMid}
                    onChange={(e) =>
                      updateSelectedNumber('genWeightMid', e.target.value, 0)
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <span className="text-[11px] font-mono-nums text-sky-300 leading-snug block">
                    {t('admin.baseTypes.ex.genWeightMid', {
                      pct:
                        totalMidWeight > 0
                          ? Math.round(
                              (selectedRow.genWeightMid / totalMidWeight) * 100
                            )
                          : 0,
                      w: selectedRow.genWeightMid,
                      total: totalMidWeight,
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200 block">
                    {t('admin.baseTypes.field.templateFrom')}
                  </span>
                  <select
                    data-testid={`admin-base-types-edit-${selectedRow.id}-templateFrom`}
                    value={selectedRow.templateFrom}
                    onChange={(e) =>
                      patchSelected({ templateFrom: e.target.value as BaseType })
                    }
                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  >
                    {BASE_TYPE_TEMPLATE_OPTIONS.map((tplType) => (
                      <option key={tplType} value={tplType}>
                        {getRowDisplayName(cfg.rows[tplType], lang)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <label className="space-y-1 block min-w-0 sm:col-span-2 lg:col-span-3">
              <span className="text-[11px] font-semibold text-slate-200 block">
                {t('admin.baseTypes.field.passiveVi')}
              </span>
              <input
                type="text"
                data-testid={`admin-base-types-edit-${selectedRow.id}-passiveVi`}
                value={selectedRow.passiveVi}
                onChange={(e) => patchSelected({ passiveVi: e.target.value })}
                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
