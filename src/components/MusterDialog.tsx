import { BtnIcon } from './BtnIcon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X } from 'lucide-react';
import { getMapNodeById } from '../data/maps';
import { getEnemyIntelLevel } from '../engine/enemyFaction';
import {
  distributeMusterTotal,
  getMusterView,
  type MusterViewRow,
} from '../engine/forceCommit';
import { getSectorName, useI18n } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useGameStore } from '../store/useGameStore';
import type { MusterOrder, MusterRow } from '../types/game';
import { formatEnemyForceByIntel } from './ForceCommitPanel';

export interface MusterDialogProps {
  open: boolean;
  targetSectorId: string | null;
  onCancel: () => void;
  onConfirm: (order: MusterOrder) => void;
}

function buildInitialCounts(rows: readonly MusterViewRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.key] = Math.max(0, Math.floor(r.defaultCount));
  }
  return out;
}

function buildInitialTicked(rows: readonly MusterViewRow[]): Set<string> {
  const out = new Set<string>();
  for (const r of rows) {
    out.add(r.key);
  }
  return out;
}

export function MusterDialog({
  open,
  targetSectorId,
  onCancel,
  onConfirm,
}: MusterDialogProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const view = useMemo(() => {
    if (!open || !targetSectorId) return null;
    return getMusterView(pilot, targetSectorId, adminConfig);
  }, [open, targetSectorId, pilot, adminConfig]);

  const [counts, setCounts] = useState<Record<string, number>>({});
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [totalInput, setTotalInput] = useState<string>('0');
  const [clampNote, setClampNote] = useState<string | null>(null);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open || !targetSectorId || !view || !view.ok) return;
    setCounts(buildInitialCounts(view.rows));
    setTicked(buildInitialTicked(view.rows));
    setTotalInput(String(view.defaultTotal));
    setClampNote(null);
  }, [open, targetSectorId, view?.ok]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  if (!open || !targetSectorId || !view || !view.ok) return null;

  const safeSectorName = (sid: string): string => {
    try {
      const loc = getSectorName(lang, sid);
      if (loc && loc !== sid) return loc;
    } catch {
      // fall through
    }
    return getMapNodeById(sid)?.name ?? sid;
  };
  const targetNode = getMapNodeById(targetSectorId);
  const targetName = safeSectorName(targetSectorId);
  const targetBaseState = pilot.baseStates?.[targetSectorId];
  const baseTier = targetBaseState?.life?.tier ?? 1;
  const targetTypeLabel = targetNode
    ? t(`map.baseType.${targetNode.baseType}` as TranslationKey)
    : targetSectorId;
  const intelLevel = getEnemyIntelLevel(pilot, targetSectorId);
  const enemyFmt = formatEnemyForceByIntel(
    view.enemyTotal,
    intelLevel,
    adminConfig,
    true,
  );
  const enemyShort = enemyFmt.text;

  const summonedTotal = view.rows.reduce(
    (sum, r) => sum + Math.max(0, Math.floor(counts[r.key] ?? 0)),
    0,
  );
  const currentTotal = view.allyNonBase + summonedTotal;
  const wingCount = Math.max(0, view.allyNonBase - 1);

  const applyTotalRedistribute = (rawNum: number) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const minVal = view.allyNonBase;
    const maxVal = Math.max(minVal, view.maxTotal);
    const rounded = Number.isFinite(rawNum) ? Math.floor(rawNum) : view.defaultTotal;
    const clamped = Math.max(minVal, Math.min(maxVal, rounded));
    if (clamped !== rounded) {
      setClampNote(t('muster.clampNote', { val: clamped, max: maxVal }));
    } else {
      setClampNote(null);
    }
    const nextCounts = distributeMusterTotal(
      view.rows,
      clamped,
      view.allyNonBase,
      ticked,
    );
    setCounts(nextCounts);
    const actualSum = Object.values(nextCounts).reduce((a, b) => a + b, 0);
    setTotalInput(String(view.allyNonBase + actualSum));
  };

  const handleTotalInputChange = (val: string) => {
    setTotalInput(val);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) {
        applyTotalRedistribute(parsed);
      }
    }, 400);
  };

  const handleToggleRow = (row: MusterViewRow) => {
    const nextTicked = new Set(ticked);
    const nextCounts = { ...counts };
    if (nextTicked.has(row.key)) {
      nextTicked.delete(row.key);
      nextCounts[row.key] = 0;
    } else {
      nextTicked.add(row.key);
      const cap = Math.max(0, row.ready + row.spareReady);
      nextCounts[row.key] = Math.max(0, Math.min(cap, row.defaultCount || cap));
    }
    setTicked(nextTicked);
    setCounts(nextCounts);
    const actualSum = view.rows.reduce(
      (sum, r) => sum + Math.max(0, Math.floor(nextCounts[r.key] ?? 0)),
      0,
    );
    setTotalInput(String(view.allyNonBase + actualSum));
    setClampNote(null);
  };

  const handleRowCountChange = (row: MusterViewRow, nextRaw: number) => {
    const cap = Math.max(0, row.ready + row.spareReady);
    const safe = Number.isFinite(nextRaw)
      ? Math.max(0, Math.min(cap, Math.floor(nextRaw)))
      : 0;
    const nextCounts = { ...counts, [row.key]: safe };
    const nextTicked = new Set(ticked);
    if (safe > 0) nextTicked.add(row.key);
    setCounts(nextCounts);
    setTicked(nextTicked);
    const actualSum = view.rows.reduce(
      (sum, r) => sum + Math.max(0, Math.floor(nextCounts[r.key] ?? 0)),
      0,
    );
    setTotalInput(String(view.allyNonBase + actualSum));
    setClampNote(null);
  };

  const handleConfirm = () => {
    const musterRows: MusterRow[] = [];
    for (const r of view.rows) {
      const c = Math.max(0, Math.floor(counts[r.key] ?? 0));
      if (c <= 0) continue;
      musterRows.push({
        sectorId: r.sectorId,
        group: r.group,
        ...(r.fleetId ? { fleetId: r.fleetId } : {}),
        ...(r.escort ? { escort: true } : {}),
        count: c,
      });
    }
    onConfirm({
      targetSectorId,
      rows: musterRows,
    });
  };

  // Group rows: escort at top, then by neighbour base
  const escortRows = view.rows.filter((r) => r.escort);
  const baseGroups: Array<{ sectorId: string; name: string; rows: MusterViewRow[] }> = [];
  const bySector = new Map<string, MusterViewRow[]>();
  for (const r of view.rows) {
    if (r.escort) continue;
    let list = bySector.get(r.sectorId);
    if (!list) {
      list = [];
      bySector.set(r.sectorId, list);
      baseGroups.push({
        sectorId: r.sectorId,
        name: safeSectorName(r.sectorId),
        rows: list,
      });
    }
    list.push(r);
  }

  const renderRow = (row: MusterViewRow) => {
    const cap = Math.max(0, row.ready + row.spareReady);
    const count = Math.max(0, Math.floor(counts[row.key] ?? 0));
    const leftHome = Math.max(0, cap - count);
    const isChecked = ticked.has(row.key);
    const label = row.escort
      ? `${t('muster.cmdrEscortLabel')}${row.fleetName ? ` · ${row.fleetName}` : ''}`
      : row.group === 'fleet' && row.fleetName
        ? row.fleetName
        : t(`forceCommit.group.${row.group}` as TranslationKey);

    return (
      <div
        key={row.key}
        data-testid={`muster-row-${row.key}`}
        className="p-2 rounded border border-slate-800 bg-slate-950/75 flex flex-wrap items-center gap-2 min-w-0"
      >
        <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            checked={isChecked}
            data-testid={`muster-check-${row.key}`}
            onChange={() => handleToggleRow(row)}
            className="w-4 h-4 accent-amber-500 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-100 break-words">
              {label}
            </div>
            <div className="text-[11px] text-slate-400 font-mono-nums break-words">
              {t('muster.readySpare', {
                ready: row.ready,
                spare: row.spareReady,
              })}{' '}
              · {t('muster.leftHome', { n: leftHome })}
            </div>
          </div>
        </label>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="-"
            data-testid={`muster-dec-${row.key}`}
            onClick={() => handleRowCountChange(row, count - 1)}
            disabled={count <= 0}
            className="w-10 h-10 sm:w-8 sm:h-8 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="number"
            min={0}
            max={cap}
            data-testid={`muster-input-${row.key}`}
            value={count}
            onChange={(e) =>
              handleRowCountChange(row, Number(e.target.value))
            }
            className="w-14 h-10 sm:h-8 px-1.5 text-center rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs text-slate-100"
          />
          <button
            type="button"
            aria-label="+"
            data-testid={`muster-inc-${row.key}`}
            onClick={() => handleRowCountChange(row, count + 1)}
            disabled={count >= cap}
            className="w-10 h-10 sm:w-8 sm:h-8 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const content = (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      data-testid="muster-dialog"
    >
      <div className="w-full sm:max-w-[640px] max-h-[92vh] sm:max-h-[86vh] flex flex-col rounded-t-2xl sm:rounded-xl border border-slate-700 bg-[#0B111C] text-slate-100 shadow-2xl overflow-hidden min-w-0">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-amber-200 break-words">
              {t('muster.title', { base: targetName })}
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5 break-words">
              {t('muster.subtitle', {
                type: targetTypeLabel,
                tier: baseTier,
                enemy: enemyShort,
              })}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('muster.cancel')}
            data-testid="muster-close-btn"
            onClick={onCancel}
            className="w-10 h-10 sm:w-8 sm:h-8 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fixed Total Box */}
        <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-950/70 space-y-1.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-100">
                {t('muster.totalLabel')}
              </span>
              <input
                type="number"
                data-testid="muster-total-input"
                value={totalInput}
                onChange={(e) => handleTotalInputChange(e.target.value)}
                onBlur={() => applyTotalRedistribute(Number(totalInput))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    applyTotalRedistribute(Number(totalInput));
                  }
                }}
                className="w-20 h-10 sm:h-8 px-2 rounded border border-amber-500/50 bg-slate-900 font-mono-nums text-xs font-bold text-amber-200 text-center"
              />
              <span className="text-xs font-mono-nums text-slate-400">
                {t('muster.totalMax', { max: view.maxTotal })}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="muster-default-btn"
                onClick={() => applyTotalRedistribute(view.defaultTotal)}
                className="min-h-[36px] sm:min-h-[30px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
              >
                {t('muster.btnDefault')}
              </button>
              <button
                type="button"
                data-testid="muster-max-btn"
                onClick={() => applyTotalRedistribute(view.maxTotal)}
                className="min-h-[36px] sm:min-h-[30px] px-2.5 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-200 cursor-pointer"
              >
                {t('muster.btnMax')}
              </button>
            </div>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug break-words">
            {t('muster.includesLine', { wing: wingCount, n: summonedTotal })} ·{' '}
            <span className="text-sky-300">
              {t('muster.ruleDefaultLine', { n: view.defaultTotal })}
            </span>
          </div>
          {clampNote && (
            <div
              data-testid="muster-clamp-note"
              className="text-[11px] text-amber-300 font-medium"
            >
              {clampNote}
            </div>
          )}
        </div>

        {/* Scrolling List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 tactical-scroll min-w-0">
          {escortRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wide">
                {t('muster.cmdrEscortLabel')}
              </div>
              {escortRows.map(renderRow)}
            </div>
          )}

          {baseGroups.map((grp) => (
            <div key={grp.sectorId} className="space-y-1.5">
              <div className="text-[11px] font-bold text-sky-300">
                {t('muster.neighbourHeader', { name: grp.name })}
              </div>
              {grp.rows.map(renderRow)}
            </div>
          ))}

          <p className="text-[11px] text-slate-400 italic">
            {t('muster.noteAdjacent')}
          </p>

          {/* Enemy block */}
          <div
            data-testid="muster-enemy-block"
            className="p-2.5 rounded border border-rose-500/35 bg-rose-950/15 space-y-1"
          >
            <div className="text-[11px] font-bold text-rose-200">
              {t('muster.enemyBlockTitle')}
            </div>
            <div className="text-xs font-mono-nums text-rose-100">
              {enemyFmt.mode === 'unknown'
                ? t('muster.enemyUnknown')
                : `${enemyFmt.text} GEAR`}
            </div>
          </div>
        </div>

        {/* Fixed Footer */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button data-tone="quiet"
            type="button"
            data-testid="muster-cancel-btn"
            onClick={onCancel}
            className="min-h-[44px] sm:min-h-[38px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('muster.cancel')}
          </button>
          <button data-tone="attack"
            type="button"
            data-testid="muster-confirm-btn"
            onClick={handleConfirm}
            className="min-h-[44px] sm:min-h-[38px] px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          ><BtnIcon n="attack" gap />
            {t('muster.deployBtn', { ally: currentTotal, enemy: enemyShort })}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : content;
}
