import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Users,
  XCircle,
} from 'lucide-react';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  estimateOpeningApplicantsPerMonth,
  evaluateCivilTransferConsent,
  getFactionCivilForceSummary,
} from '../../engine/civilForce';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { CivilHistoryCategory } from '../../types/game';
import { BaseLinkChip, NewsLineWithBaseChips } from './BaseLinkChip';

type HistoryFilterId = 'all' | CivilHistoryCategory;

const HISTORY_FILTERS: ReadonlyArray<{
  id: HistoryFilterId;
  labelKey: TranslationKey;
}> = [
  { id: 'all', labelKey: 'civilForce.cmd.filter.all' },
  { id: 'tuyen', labelKey: 'civilForce.cmd.filter.tuyen' },
  { id: 'nghi_viec', labelKey: 'civilForce.cmd.filter.nghi_viec' },
  { id: 'dieu_chuyen', labelKey: 'civilForce.cmd.filter.dieu_chuyen' },
  { id: 'tot_nghiep', labelKey: 'civilForce.cmd.filter.tot_nghiep' },
  { id: 'thue_nhiem_vu', labelKey: 'civilForce.cmd.filter.thue_nhiem_vu' },
];

export interface CommandFreelancerBlockProps {
  defaultOpen?: boolean;
  onOpenBaseInfo?: (sectorId: string) => void;
}

export function CommandFreelancerBlock({
  defaultOpen = false,
  onOpenBaseInfo,
}: CommandFreelancerBlockProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const postCivilOpening = useGameStore((s) => s.postCivilOpening);
  const raiseCivilOpeningWage = useGameStore((s) => s.raiseCivilOpeningWage);
  const cancelCivilOpening = useGameStore((s) => s.cancelCivilOpening);
  const moveCivilForce = useGameStore((s) => s.moveCivilForce);

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterId>('all');
  const [historyLimit, setHistoryLimit] = useState(5);

  // Post opening dialog
  const [postDialogOpen, setPostDialogOpen] = useState(false);
  const [postSectorId, setPostSectorId] = useState('');
  const [postCount, setPostCount] = useState(2);
  const [postWage, setPostWage] = useState(120);

  // Transfer dialog
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [fromSectorId, setFromSectorId] = useState('');
  const [toSectorId, setToSectorId] = useState('');
  const [transferCount, setTransferCount] = useState(1);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const summary = useMemo(
    () => getFactionCivilForceSummary(pilot, 'allied', adminConfig),
    [pilot, adminConfig]
  );

  // Same store: pilot.worldNews where kind === 'freelancer'
  const historyEntries = useMemo(() => {
    const raw = (pilot.worldNews ?? []).filter(
      (e) =>
        e.kind === 'freelancer' &&
        (e.params?.faction === undefined || e.params?.faction === 'allied')
    );
    const filtered =
      historyFilter === 'all'
        ? raw
        : raw.filter((e) => String(e.params?.category ?? '') === historyFilter);
    return [...filtered].reverse();
  }, [pilot.worldNews, historyFilter]);

  const visibleHistory = historyEntries.slice(0, historyLimit);

  const openPostDialog = () => {
    const firstBase = summary.rows[0]?.sectorId ?? '';
    setPostSectorId(firstBase);
    setPostCount(2);
    setPostWage(summary.standardWage);
    setPostDialogOpen(true);
  };

  const openTransferDialog = () => {
    const first = summary.rows[0]?.sectorId ?? '';
    const second = summary.rows[1]?.sectorId ?? first;
    setFromSectorId(first);
    setToSectorId(second);
    setTransferCount(1);
    setTransferDialogOpen(true);
  };

  const estimatedApplicants = useMemo(() => {
    if (!postDialogOpen || !postSectorId) return 0;
    return estimateOpeningApplicantsPerMonth(
      pilot,
      postSectorId,
      postWage,
      adminConfig
    );
  }, [postDialogOpen, postSectorId, postWage, pilot, adminConfig]);

  const transferConsent = useMemo(() => {
    if (!transferDialogOpen || !fromSectorId || !toSectorId) return null;
    return evaluateCivilTransferConsent(
      pilot,
      fromSectorId,
      toSectorId,
      transferCount,
      adminConfig
    );
  }, [
    transferDialogOpen,
    fromSectorId,
    toSectorId,
    transferCount,
    pilot,
    adminConfig,
  ]);

  const handleConfirmPost = () => {
    if (!postSectorId || postCount <= 0) return;
    postCivilOpening(postSectorId, postCount, postWage);
    setPostDialogOpen(false);
  };

  const handleConfirmTransfer = () => {
    if (!transferConsent?.ok) return;
    const res = moveCivilForce(fromSectorId, toSectorId, transferCount);
    if (res.ok) {
      setTransferDialogOpen(false);
    }
  };

  return (
    <section
      data-testid="command-freelancer-block"
      className="rounded-lg border border-slate-800 bg-slate-900/75 min-w-0 overflow-hidden"
    >
      <button
        type="button"
        data-testid="command-freelancer-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-800/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Users className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-100 truncate">
              {t('civilForce.cmd.blockLabel')} — {t('civilForce.cmd.title')}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {t('civilForce.cmd.subtitle')} · {summary.totalContracted}{' '}
              {t('civilForce.cmd.contracted')} · {summary.totalIdle}{' '}
              {t('civilForce.cmd.idle')}
            </div>
          </div>
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="border-t border-slate-800 p-3.5 space-y-5 min-w-0">
          {/* 1. Totals */}
          <div
            data-testid="freelancer-totals"
            className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs min-w-0"
          >
            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-slate-400">{t('civilForce.cmd.contracted')}</div>
              <div className="text-base font-bold text-slate-100 font-mono-nums">
                {summary.totalContracted.toLocaleString(locale)}
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-slate-400">{t('civilForce.cmd.idle')}</div>
              <div className="text-base font-bold text-slate-100 font-mono-nums">
                {summary.totalIdle.toLocaleString(locale)}
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-slate-400">{t('civilForce.cmd.onMission')}</div>
              <div className="text-base font-bold text-slate-100 font-mono-nums">
                {summary.totalOnMission.toLocaleString(locale)}
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="text-slate-400">{t('civilForce.cmd.standardWage')}</div>
              <div className="text-base font-bold text-amber-200 font-mono-nums">
                {summary.standardWage.toLocaleString(locale)} Cr
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5 col-span-2 sm:col-span-1">
              <div className="text-slate-400">{t('civilForce.cmd.wagesMonth')}</div>
              <div className="text-base font-bold text-emerald-200 font-mono-nums">
                {summary.totalMonthlyWages.toLocaleString(locale)} Cr
              </div>
            </div>
          </div>

          {/* 2. Lịch sử biến động nhân sự (same worldNews store) */}
          <div data-testid="freelancer-history" className="space-y-2 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t('civilForce.cmd.historyTitle')}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {HISTORY_FILTERS.map((f) => {
                const active = historyFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`freelancer-history-filter-${f.id}`}
                    onClick={() => {
                      setHistoryFilter(f.id);
                      setHistoryLimit(5);
                    }}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/20 text-amber-200 font-semibold'
                        : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t(f.labelKey)}
                  </button>
                );
              })}
            </div>
            {visibleHistory.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('civilForce.cmd.historyEmpty')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {visibleHistory.map((entry, idx) => (
                  <li
                    key={`${entry.day}-${entry.sectorId}-${idx}`}
                    className="rounded border border-slate-800/80 bg-slate-950/60 px-2.5 py-2 text-xs text-slate-200 break-words"
                  >
                    <NewsLineWithBaseChips
                      entry={entry}
                      bands={lifeCfg.security.bands}
                      lang={lang}
                      t={t}
                      worldTime={adminConfig?.worldTime}
                    />
                  </li>
                ))}
              </ul>
            )}
            {historyEntries.length > historyLimit && (
              <button data-tone="see"
                type="button"
                data-testid="freelancer-history-more"
                onClick={() => setHistoryLimit((n) => n + 10)}
                className="min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              ><BtnIcon n="see" gap />
                {t('civilForce.cmd.showMore')}
              </button>
            )}
          </div>

          {/* 3. Đang tuyển (n) */}
          <div data-testid="freelancer-openings" className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t('civilForce.cmd.openingsTitle', {
                  count: summary.openings.length,
                })}
              </h4>
              <button
                type="button"
                data-testid="freelancer-post-opening-btn"
                onClick={openPostDialog}
                disabled={summary.rows.length === 0}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded border border-sky-500/60 bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('civilForce.cmd.postOpeningBtn')}
              </button>
            </div>
            {summary.openings.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('civilForce.cmd.openingsEmpty')}
              </p>
            ) : (
              <div className="space-y-2">
                {summary.openings.map((op) => {
                  const baseRow = summary.rows.find(
                    (r) => r.sectorId === op.sectorId
                  );
                  const travelling = summary.hiresInTransit
                    .filter((lot) => lot.toSectorId === op.sectorId)
                    .reduce((s, lot) => s + lot.count, 0);
                  const secLabel = baseRow
                    ? lang === 'en'
                      ? baseRow.securityLabelEn
                      : baseRow.securityLabelVi
                    : '';
                  return (
                    <div
                      key={op.id}
                      data-testid={`freelancer-opening-${op.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/75 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <BaseLinkChip sectorId={op.sectorId} />
                        <span className="font-semibold text-slate-100">
                          {t('civilForce.cmd.needCol', { n: op.needCount })}
                        </span>
                        <span className="text-amber-200 font-mono-nums">
                          {op.wageMonth.toLocaleString(locale)} Cr/th
                        </span>
                        {secLabel && (
                          <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300">
                            {secLabel}
                          </span>
                        )}
                        <span className="text-slate-400">
                          {t('civilForce.cmd.travelling', { n: travelling })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button data-tone="grow"
                          type="button"
                          data-testid={`freelancer-raise-${op.id}`}
                          onClick={() =>
                            raiseCivilOpeningWage(op.id, op.wageMonth + 30)
                          }
                          className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded border border-amber-500/60 bg-amber-500/15 text-amber-100 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
                        ><BtnIcon n="upgrade" gap />
                          {t('civilForce.cmd.raiseWageBtn')}
                        </button>
                        <button data-tone="quiet"
                          type="button"
                          data-testid={`freelancer-cancel-${op.id}`}
                          onClick={() => cancelCivilOpening(op.id)}
                          className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded border border-rose-500/60 bg-rose-500/15 text-rose-100 text-xs font-semibold hover:bg-rose-500/25 cursor-pointer"
                        ><BtnIcon n="cancel" gap />
                          {t('civilForce.cmd.cancelBtn')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Theo căn cứ (desktop table, phone cards) */}
          <div data-testid="freelancer-by-base" className="space-y-2 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t('civilForce.cmd.byBaseTitle')}
            </h4>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2 font-semibold">
                      {t('civilForce.cmd.selectBase')}
                    </th>
                    <th className="py-1.5 px-2 font-semibold">
                      {t('civilForce.cmd.contracted')} / {t('civilForce.base.housing')}
                    </th>
                    <th className="py-1.5 px-2 font-semibold">
                      {t('civilForce.cmd.idle')}
                    </th>
                    <th className="py-1.5 px-2 font-semibold">
                      {t('civilForce.cmd.onMission')}
                    </th>
                    <th className="py-1.5 px-2 font-semibold">
                      {t('civilForce.cmd.wageLabel')}
                    </th>
                    <th className="py-1.5 px-2 font-semibold">
                      {t('civilForce.base.monthlyCost')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {summary.rows.map((r) => (
                    <tr
                      key={r.sectorId}
                      data-testid={`freelancer-base-row-${r.sectorId}`}
                    >
                      <td className="py-2 pr-2">
                        <BaseLinkChip sectorId={r.sectorId} />
                      </td>
                      <td className="py-2 px-2 font-mono-nums text-slate-100">
                        {r.contracted} / {r.housing}
                      </td>
                      <td className="py-2 px-2 font-mono-nums text-slate-200">
                        {r.idle}
                      </td>
                      <td className="py-2 px-2 font-mono-nums text-slate-200">
                        {r.onMission}
                      </td>
                      <td className="py-2 px-2 font-mono-nums text-amber-200">
                        {r.wageMonth.toLocaleString(locale)} Cr
                      </td>
                      <td className="py-2 px-2 font-mono-nums text-emerald-200">
                        {r.monthlyCost.toLocaleString(locale)} Cr
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden space-y-2 min-w-0">
              {summary.rows.map((r) => (
                <div
                  key={r.sectorId}
                  data-testid={`freelancer-base-card-${r.sectorId}`}
                  className="rounded border border-slate-800 bg-slate-950/75 p-2.5 space-y-1.5 text-xs min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <BaseLinkChip sectorId={r.sectorId} />
                    <span className="font-mono-nums text-amber-200">
                      {r.wageMonth.toLocaleString(locale)} Cr
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-300 font-mono-nums">
                    <div>
                      {t('civilForce.cmd.contracted')}: {r.contracted}/{r.housing}
                    </div>
                    <div>
                      {t('civilForce.cmd.idle')}: {r.idle}
                    </div>
                    <div>
                      {t('civilForce.cmd.onMission')}: {r.onMission}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Điều chuyển */}
          <div data-testid="freelancer-transfers" className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t('civilForce.cmd.transfersTitle')}
              </h4>
              <button data-tone="move"
                type="button"
                data-testid="freelancer-transfer-open-btn"
                onClick={openTransferDialog}
                disabled={summary.rows.length < 2}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded border border-emerald-500/60 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50 cursor-pointer"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                {t('civilForce.cmd.transferBtn')}
              </button>
            </div>
            {summary.transfers.length === 0 ? (
              <p className="text-xs text-slate-400">
                {t('civilForce.cmd.transfersEmpty')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {summary.transfers.map((tr) => (
                  <li
                    key={tr.id}
                    className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-slate-950/75 p-2 text-xs text-slate-200"
                  >
                    <BaseLinkChip sectorId={tr.fromSectorId} />
                    <span>→</span>
                    <BaseLinkChip sectorId={tr.toSectorId} />
                    <span className="font-mono-nums font-semibold">
                      {tr.count} GEAR
                    </span>
                    <span className="text-slate-400">
                      (D{tr.arriveDay})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Post Opening Dialog */}
      {postDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="freelancer-post-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-100">
              {t('civilForce.cmd.postDialogTitle')}
            </h3>
            <label className="block space-y-1">
              <span className="text-slate-300">{t('civilForce.cmd.selectBase')}</span>
              <select
                data-testid="freelancer-post-base-select"
                value={postSectorId}
                onChange={(e) => setPostSectorId(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
              >
                {summary.rows.map((r) => (
                  <option key={r.sectorId} value={r.sectorId}>
                    {r.name} ({r.contracted}/{r.housing})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-slate-300">{t('civilForce.cmd.countLabel')}</span>
                <input
                  type="number"
                  min={1}
                  data-testid="freelancer-post-count-input"
                  value={postCount}
                  onChange={(e) =>
                    setPostCount(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                  }
                  className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">{t('civilForce.cmd.wageLabel')}</span>
                <input
                  type="number"
                  min={0}
                  step={10}
                  data-testid="freelancer-post-wage-input"
                  value={postWage}
                  onChange={(e) =>
                    setPostWage(Math.max(0, Math.round(Number(e.target.value) || 0)))
                  }
                  className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
                />
              </label>
            </div>
            <div
              data-testid="freelancer-post-estimate"
              className="rounded border border-slate-800 bg-slate-950/75 px-3 py-2 text-sky-200"
            >
              {t('civilForce.cmd.estimatedApplicants', {
                n: estimatedApplicants,
              })}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button data-tone="quiet"
                type="button"
                onClick={() => setPostDialogOpen(false)}
                className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('civilForce.cmd.cancelBtn')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="freelancer-post-confirm-btn"
                onClick={handleConfirmPost}
                className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-sky-500 bg-sky-600 font-semibold text-white hover:bg-sky-500 cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('civilForce.cmd.confirmPost')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Dialog */}
      {transferDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="freelancer-transfer-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-100">
              {t('civilForce.cmd.transferDialogTitle')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-slate-300">{t('civilForce.cmd.fromBase')}</span>
                <select
                  data-testid="freelancer-transfer-from-select"
                  value={fromSectorId}
                  onChange={(e) => setFromSectorId(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
                >
                  {summary.rows.map((r) => (
                    <option key={r.sectorId} value={r.sectorId}>
                      {r.name} ({r.contracted})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">{t('civilForce.cmd.toBase')}</span>
                <select
                  data-testid="freelancer-transfer-to-select"
                  value={toSectorId}
                  onChange={(e) => setToSectorId(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
                >
                  {summary.rows.map((r) => (
                    <option key={r.sectorId} value={r.sectorId}>
                      {r.name} ({r.contracted}/{r.housing})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-slate-300">{t('civilForce.cmd.countLabel')}</span>
              <input
                type="number"
                min={1}
                data-testid="freelancer-transfer-count-input"
                value={transferCount}
                onChange={(e) =>
                  setTransferCount(
                    Math.max(1, Math.floor(Number(e.target.value) || 1))
                  )
                }
                className="w-full min-h-[44px] sm:min-h-[34px] rounded border border-slate-700 bg-slate-950 px-2.5 text-slate-100"
              />
            </label>

            {transferConsent && (
              <div
                data-testid="freelancer-transfer-consents"
                className="space-y-1.5 rounded border border-slate-800 bg-slate-950/80 p-2.5"
              >
                <div
                  data-testid="freelancer-consent-from"
                  className="flex items-start gap-1.5 text-slate-200"
                >
                  {transferConsent.fromAgreed ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-4 w-4 text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <span className="font-semibold">
                      {t('civilForce.cmd.fromBase')} (
                      {transferConsent.fromAgreed
                        ? t('civilForce.cmd.consentAgreed')
                        : t('civilForce.cmd.consentRefused')}
                      ):{' '}
                    </span>
                    <span className="text-slate-300">
                      {lang === 'en'
                        ? transferConsent.fromReasonEn
                        : transferConsent.fromReasonVi}
                    </span>
                  </div>
                </div>
                <div
                  data-testid="freelancer-consent-to"
                  className="flex items-start gap-1.5 text-slate-200"
                >
                  {transferConsent.toAgreed ? (
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-4 w-4 text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <span className="font-semibold">
                      {t('civilForce.cmd.toBase')} (
                      {transferConsent.toAgreed
                        ? t('civilForce.cmd.consentAgreed')
                        : t('civilForce.cmd.consentRefused')}
                      ):{' '}
                    </span>
                    <span className="text-slate-300">
                      {lang === 'en'
                        ? transferConsent.toReasonEn
                        : transferConsent.toReasonVi}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button data-tone="quiet"
                type="button"
                onClick={() => setTransferDialogOpen(false)}
                className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('civilForce.cmd.cancelBtn')}
              </button>
              <button data-tone="move"
                type="button"
                data-testid="freelancer-transfer-confirm-btn"
                disabled={!transferConsent?.ok}
                onClick={handleConfirmTransfer}
                className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-emerald-500 bg-emerald-600 font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              ><BtnIcon n="move" gap />
                {t('civilForce.cmd.confirmTransfer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
