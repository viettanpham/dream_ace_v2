import { useMemo, useState } from 'react';
import { getRosterById } from '../../data/characterRoster';
import { formatEffectRow, isEffectActive } from '../../engine/baseEffects';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { sanitizePilotNationPolicies } from '../../engine/nationPolicies';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  CouncilPolicyPayload,
  NationInboxChoice,
  NationPolicyDef,
  NationPolicyEffect,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { formatWorldMonthYear } from '../../utils/worldDateFormat';

function PolicyEffectsList({
  effects,
  lang,
  laterLabel,
}: {
  effects: readonly NationPolicyEffect[];
  lang: 'vi' | 'en';
  laterLabel: string;
}) {
  if (effects.length === 0) return null;
  return (
    <p className="text-xs leading-relaxed break-words min-w-0">
      {effects.map((row, idx) => {
        const active = isEffectActive(row.key);
        const text = formatEffectRow(row, lang);
        return (
          <span
            key={`${row.key}-${idx}`}
            data-effect-active={active ? 'true' : 'false'}
            className={active ? 'text-slate-200' : 'text-slate-500'}
          >
            {idx > 0 && <span className="text-slate-600 mx-1.5">·</span>}
            <span>{text}</span>
            {!active && (
              <span className="ml-1 text-[11px] text-slate-500">
                ({laterLabel})
              </span>
            )}
          </span>
        );
      })}
    </p>
  );
}

function getPolicyDisplayName(
  policyId: string | null | undefined,
  policyMap: Map<string, NationPolicyDef>,
  lang: 'vi' | 'en',
  emptyLabel: string
): string {
  if (!policyId) return emptyLabel;
  const def = policyMap.get(policyId);
  if (!def) return policyId;
  return lang === 'en' ? def.nameEn : def.nameVi;
}

export function CommandPolicyTab() {
  const { lang, t } = useI18n();
  const nationPoliciesRaw = useGameStore((s) => s.pilot.nationPolicies);
  const managersById = useGameStore((s) => s.pilot.managers?.byId);
  const inboxItems = useGameStore((s) => s.pilot.nationInbox?.items);
  const rawWorldDay = useGameStore((s) => s.pilot.worldClock?.worldDay ?? 0);
  const rawNationConfig = useGameStore((s) => s.adminConfig?.nation);
  const worldTimeCfg = useGameStore((s) => s.adminConfig?.worldTime);
  const setPolicySlot = useGameStore((s) => s.setPolicySlot);
  const setPolicySlotAuto = useGameStore((s) => s.setPolicySlotAuto);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);

  const [confirmedNote, setConfirmedNote] = useState(false);
  const [policyReason, setPolicyReason] = useState<string | null>(null);
  const [councilReason, setCouncilReason] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<NationPolicyDef | null>(
    null
  );
  const [selectedReplaceSlot, setSelectedReplaceSlot] = useState<number>(0);

  const nationCfg = useMemo(
    () => sanitizeNationConfig(rawNationConfig),
    [rawNationConfig]
  );

  const policyMap = useMemo(() => {
    const map = new Map<string, NationPolicyDef>();
    for (const def of nationCfg.policies.list) {
      map.set(def.id, def);
    }
    return map;
  }, [nationCfg.policies.list]);

  const sanitizedPolicies = useMemo(
    () => sanitizePilotNationPolicies(nationPoliciesRaw, nationCfg),
    [nationPoliciesRaw, nationCfg]
  );

  const slotCount = Math.max(0, Math.floor(nationCfg.policies.slots));

  const slots = useMemo<Array<string | null>>(() => {
    if (sanitizedPolicies) return sanitizedPolicies.slots;
    return Array.from({ length: slotCount }, () => null);
  }, [sanitizedPolicies, slotCount]);

  const manualFlags = useMemo<boolean[]>(() => {
    if (sanitizedPolicies) return sanitizedPolicies.manual;
    return Array.from({ length: slotCount }, () => false);
  }, [sanitizedPolicies, slotCount]);

  const filledCount = useMemo(() => {
    let count = 0;
    for (const id of slots) {
      if (id !== null) count += 1;
    }
    return count;
  }, [slots]);

  const activeSet = useMemo(() => {
    const set = new Set<string>();
    for (const id of slots) {
      if (id !== null) set.add(id);
    }
    return set;
  }, [slots]);

  const activeManagerCount = useMemo(() => {
    if (!managersById) return 0;
    let count = 0;
    for (const entry of Object.values(managersById)) {
      if (entry && entry.status === 'active') count += 1;
    }
    return count;
  }, [managersById]);

  const openProposal = useMemo(() => {
    if (!nationCfg.switches.council || !inboxItems) return null;
    for (const item of inboxItems) {
      if (item.kind === 'council_policy' && item.status === 'open') {
        return item;
      }
    }
    return null;
  }, [nationCfg.switches.council, inboxItems]);

  const laterLabel = t('command.policy.laterTag');
  const emptyLabel = t('command.policy.emptySlot');

  const applyPolicyToSlot = (slot: number, policyId: string) => {
    const res = setPolicySlot(slot, policyId);
    if (res.ok) {
      setConfirmedNote(true);
      setPolicyReason(null);
    } else {
      setConfirmedNote(false);
      const reasonKey = `command.policy.reason.${
        res.reason ?? 'invalid_slot'
      }` as TranslationKey;
      setPolicyReason(t(reasonKey));
    }
  };

  const handleReturnAuto = (slot: number) => {
    const res = setPolicySlotAuto(slot);
    if (res.ok) {
      setPolicyReason(null);
    } else {
      const reasonKey = `command.policy.reason.${
        res.reason ?? 'invalid_slot'
      }` as TranslationKey;
      setPolicyReason(t(reasonKey));
    }
  };

  const handleApplyClick = (def: NationPolicyDef) => {
    const firstEmpty = slots.findIndex((id) => id === null);
    if (firstEmpty >= 0) {
      applyPolicyToSlot(firstEmpty, def.id);
      return;
    }
    if (slotCount === 0) {
      applyPolicyToSlot(0, def.id);
      return;
    }
    setPolicyReason(null);
    setSelectedReplaceSlot(0);
    setReplaceTarget(def);
  };

  const handleConfirmReplace = () => {
    if (!replaceTarget) return;
    const targetId = replaceTarget.id;
    const targetSlot = selectedReplaceSlot;
    setReplaceTarget(null);
    applyPolicyToSlot(targetSlot, targetId);
  };

  const handleCouncilDecision = (id: string, choice: NationInboxChoice) => {
    const res = resolveInboxItem(id, choice);
    if (res.ok) {
      setCouncilReason(null);
    } else if (res.reason) {
      const key = `command.inbox.reason.${res.reason}` as TranslationKey;
      setCouncilReason(t(key));
    }
  };

  const gridColsClass =
    slotCount >= 3
      ? 'md:grid-cols-3'
      : slotCount === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-1';

  const proposalView = useMemo(() => {
    if (!openProposal) return null;
    const rawPayload = openProposal.payload as
      | Partial<CouncilPolicyPayload>
      | undefined;
    const fromId =
      typeof rawPayload?.from === 'string' && rawPayload.from.trim().length > 0
        ? rawPayload.from.trim()
        : null;
    const toId =
      typeof rawPayload?.to === 'string' && rawPayload.to.trim().length > 0
        ? rawPayload.to.trim()
        : null;
    const fromName = getPolicyDisplayName(fromId, policyMap, lang, emptyLabel);
    const toName = getPolicyDisplayName(toId, policyMap, lang, emptyLabel);
    const votesFor =
      typeof rawPayload?.votesFor === 'number' &&
      Number.isFinite(rawPayload.votesFor)
        ? Math.max(0, Math.floor(rawPayload.votesFor))
        : 0;
    const votesAgainst =
      typeof rawPayload?.votesAgainst === 'number' &&
      Number.isFinite(rawPayload.votesAgainst)
        ? Math.max(0, Math.floor(rawPayload.votesAgainst))
        : 0;

    const remainingDays = openProposal.deadlineDay - rawWorldDay;
    const remainingText =
      remainingDays > 0
        ? t('command.policy.remainingTime', {
            duration: formatWorldDuration(remainingDays, lang),
          })
        : t('command.policy.remainingDue');

    const voterList: Array<{ id: string; name: string; yes: boolean }> = [];
    if (Array.isArray(rawPayload?.votes)) {
      for (const voteObj of rawPayload.votes) {
        if (!voteObj || typeof voteObj !== 'object') continue;
        for (const [managerId, voteYes] of Object.entries(voteObj)) {
          const char = getRosterById(managerId);
          voterList.push({
            id: managerId,
            name: char?.name ?? managerId,
            yes: Boolean(voteYes),
          });
        }
      }
    }

    return {
      item: openProposal,
      proposalLine: t('command.policy.proposalLine', {
        from: fromName,
        to: toName,
        votesFor,
        votesAgainst,
        remaining: remainingText,
      }),
      voterList,
      expiryLine:
        openProposal.risk === 'danger'
          ? t('command.policy.expiryDanger')
          : t('command.policy.expiryAuto'),
    };
  }, [openProposal, policyMap, lang, emptyLabel, rawWorldDay, t]);

  const nextProposalMonth = useMemo(() => {
    const lastMonth = sanitizedPolicies?.lastProposalMonth;
    if (typeof lastMonth !== 'number' || !Number.isFinite(lastMonth)) {
      return null;
    }
    const interval = Math.max(1, Math.floor(nationCfg.council.proposeEveryMonths));
    return lastMonth + interval;
  }, [sanitizedPolicies?.lastProposalMonth, nationCfg.council.proposeEveryMonths]);

  return (
    <div data-testid="command-policy-tab" className="flex flex-col gap-5 min-w-0">
      {/* ITEM 1: Active policies */}
      <section
        data-testid="policy-active-section"
        className="flex flex-col gap-3 min-w-0"
      >
        <h2 className="text-sm sm:text-base font-semibold text-slate-100">
          {t('command.policy.activeTitle', {
            used: filledCount,
            total: slotCount,
          })}
        </h2>

        <div className={`grid grid-cols-1 ${gridColsClass} gap-3 min-w-0`}>
          {slots.map((policyId, idx) => {
            const def = policyId ? policyMap.get(policyId) : undefined;
            const isManual = Boolean(manualFlags[idx]);
            const cardTitle = t('command.policy.cardTitle', { num: idx + 1 });

            if (!policyId) {
              return (
                <article
                  key={`policy-card-${idx}`}
                  data-testid={`policy-active-card-${idx}`}
                  className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col justify-between gap-2 min-w-0"
                >
                  <h3 className="text-xs font-medium text-slate-400">
                    {cardTitle}
                  </h3>
                  <p className="text-sm text-slate-500">{emptyLabel}</p>
                </article>
              );
            }

            const policyName = def
              ? lang === 'en'
                ? def.nameEn
                : def.nameVi
              : policyId;

            return (
              <article
                key={`policy-card-${idx}`}
                data-testid={`policy-active-card-${idx}`}
                className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col justify-between gap-3 min-w-0"
              >
                <div className="flex flex-col gap-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <h3 className="text-xs font-medium text-slate-400 truncate">
                      {cardTitle}
                    </h3>
                    <span
                      data-testid={`policy-mode-chip-${idx}`}
                      className={`shrink-0 px-2 py-0.5 rounded border text-[11px] font-medium ${
                        isManual
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {isManual
                        ? t('command.policy.modeManual')
                        : t('command.policy.modeAuto')}
                    </span>
                  </div>

                  <p className="text-sm sm:text-base font-semibold text-slate-100 break-words">
                    {policyName}
                  </p>

                  {def && (
                    <PolicyEffectsList
                      effects={def.effects}
                      lang={lang}
                      laterLabel={laterLabel}
                    />
                  )}
                </div>

                {isManual && (
                  <div className="pt-2 border-t border-slate-800/70">
                    <button
                      type="button"
                      data-testid={`policy-return-auto-${idx}`}
                      onClick={() => handleReturnAuto(idx)}
                      className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                    >
                      {t('command.policy.returnAuto')}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* ITEM 2: Policy catalog */}
      <section
        data-testid="policy-catalog-section"
        className="flex flex-col gap-3 min-w-0"
      >
        <h2 className="text-sm sm:text-base font-semibold text-slate-100">
          {t('command.policy.catalogTitle')}
        </h2>

        {confirmedNote && (
          <p
            data-testid="policy-manual-confirm-note"
            className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            {t('command.policy.manualConfirmNote')}
          </p>
        )}

        {policyReason && (
          <p
            data-testid="policy-action-reason"
            className="rounded border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
          >
            {policyReason}
          </p>
        )}

        {nationCfg.policies.list.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs sm:text-sm text-slate-400">
            {t('command.policy.catalogEmpty')}
          </p>
        ) : (
          <div className="flex flex-col gap-2 min-w-0">
            {nationCfg.policies.list.map((def) => {
              const isApplied = activeSet.has(def.id);
              const name = lang === 'en' ? def.nameEn : def.nameVi;
              return (
                <div
                  key={def.id}
                  data-testid={`policy-catalog-row-${def.id}`}
                  className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-100 break-words">
                      {name}
                    </p>
                    <PolicyEffectsList
                      effects={def.effects}
                      lang={lang}
                      laterLabel={laterLabel}
                    />
                  </div>

                  <div className="shrink-0 flex items-center">
                    {isApplied ? (
                      <span
                        data-testid={`policy-catalog-active-${def.id}`}
                        className="px-2.5 py-1 rounded border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 text-xs font-medium"
                      >
                        {t('command.policy.currentlyApplied')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`policy-apply-btn-${def.id}`}
                        onClick={() => handleApplyClick(def)}
                        className="min-h-[44px] md:min-h-[34px] px-3.5 py-1.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
                      >
                        {t('command.policy.applyBtn')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ITEM 3: Council (only when switches.council is ON) */}
      {nationCfg.switches.council && (
        <section
          data-testid="policy-council-section"
          className="flex flex-col gap-3 min-w-0"
        >
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            {t('command.policy.councilTitle', { count: activeManagerCount })}
          </h2>

          {proposalView ? (
            <article
              data-testid="policy-council-proposal"
              className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 flex flex-col gap-2.5 min-w-0"
            >
              <p
                data-testid="policy-council-proposal-line"
                className="text-sm font-medium text-slate-100 break-words"
              >
                {proposalView.proposalLine}
              </p>

              {proposalView.voterList.length > 0 && (
                <div
                  data-testid="policy-council-voters"
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                >
                  {proposalView.voterList.map((voter) => (
                    <span
                      key={voter.id}
                      className={
                        voter.yes ? 'text-emerald-300' : 'text-rose-300'
                      }
                    >
                      {voter.name} {voter.yes ? '✓' : '✗'}
                    </span>
                  ))}
                </div>
              )}

              <p
                data-testid="policy-council-expiry"
                className="text-xs text-slate-400 break-words"
              >
                {proposalView.expiryLine}
              </p>

              {councilReason && (
                <p
                  data-testid="policy-council-reason"
                  className="text-xs text-rose-300"
                >
                  {councilReason}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="policy-council-veto-btn"
                  onClick={() =>
                    handleCouncilDecision(proposalView.item.id, 'reject')
                  }
                  className="min-h-[44px] md:min-h-[34px] px-3.5 py-1.5 rounded border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
                >
                  {t('command.policy.vetoBtn')}
                </button>
                <button
                  type="button"
                  data-testid="policy-council-support-btn"
                  onClick={() =>
                    handleCouncilDecision(proposalView.item.id, 'approve')
                  }
                  className="min-h-[44px] md:min-h-[34px] px-3.5 py-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                >
                  {t('command.policy.supportBtn')}
                </button>
              </div>
            </article>
          ) : (
            <p
              data-testid="policy-council-empty"
              className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 text-xs sm:text-sm text-slate-400"
            >
              {t('command.policy.noProposal')}
            </p>
          )}

          {nextProposalMonth !== null && (
            <p
              data-testid="policy-council-next-month"
              className="text-xs text-slate-400"
            >
              {t('command.policy.nextProposal', {
                month: formatWorldMonthYear(
                  nextProposalMonth,
                  worldTimeCfg,
                  lang
                ),
              })}
            </p>
          )}
        </section>
      )}

      {/* Replace dialog when all slots are full */}
      {replaceTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3"
          role="dialog"
          aria-modal="true"
          aria-label={t('command.policy.replaceTitle')}
          data-testid="policy-replace-dialog"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-4 flex flex-col gap-3 min-w-0 shadow-xl">
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              {t('command.policy.replaceTitle')}
            </h3>

            <div className="flex flex-col gap-2 min-w-0">
              {slots.map((policyId, idx) => {
                const def = policyId ? policyMap.get(policyId) : undefined;
                const name = getPolicyDisplayName(
                  policyId,
                  policyMap,
                  lang,
                  emptyLabel
                );
                const selected = selectedReplaceSlot === idx;
                return (
                  <button
                    key={`replace-opt-${idx}`}
                    type="button"
                    data-testid={`policy-replace-option-${idx}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedReplaceSlot(idx)}
                    className={`w-full text-left rounded-lg border p-3 flex flex-col gap-1 transition-colors cursor-pointer min-w-0 ${
                      selected
                        ? 'border-amber-400/80 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <span className="text-sm font-semibold text-slate-100 break-words">
                      {name}
                    </span>
                    {def && (
                      <PolicyEffectsList
                        effects={def.effects}
                        lang={lang}
                        laterLabel={laterLabel}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <p
              data-testid="policy-replace-confirm-note"
              className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
            >
              {t('command.policy.manualConfirmNote')}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="policy-replace-cancel"
                onClick={() => setReplaceTarget(null)}
                className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {t('command.policy.replaceCancelBtn')}
              </button>
              <button
                type="button"
                data-testid="policy-replace-confirm"
                onClick={handleConfirmReplace}
                className="min-h-[44px] md:min-h-[34px] px-3.5 py-1.5 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer"
              >
                {t('command.policy.replaceConfirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
