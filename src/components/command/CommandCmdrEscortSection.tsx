import { BtnIcon } from '../BtnIcon';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Minus,
  Plus,
  Shield,
  ShoppingCart,
  Sliders,
} from 'lucide-react';
import { useState } from 'react';
import {
  leaveEscort,
  setEscortCount,
  setEscortOrder,
  type CommanderFleetViewRow,
} from '../../engine/commanderFleets';
import { resolveCommanderEscortSharePct } from '../../engine/fleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type {
  AdminConfig,
  CommanderEscortShareConfig,
  CommanderEscortShareKey,
  FleetRole,
  PilotAccount,
} from '../../types/game';
import { BaseLinkChip } from './BaseLinkChip';
import { formatCmdrError } from './CommandCmdrDialogs';
import { commitFleetPilotUpdate, FLEET_ROLES } from './fleetUiHelpers';

const SHARE_KEYS: readonly CommanderEscortShareKey[] = [
  'defend',
  'assault',
  'patrol',
  'pirate',
  'mission',
];

const SHARE_LABEL_KEY: Record<CommanderEscortShareKey, TranslationKey> = {
  defend: 'command.cmdr.share.defend',
  assault: 'command.cmdr.share.assault',
  patrol: 'command.cmdr.share.patrol',
  pirate: 'command.cmdr.share.pirate',
  mission: 'command.cmdr.share.mission',
};

export interface DispatchBaseOption {
  id: string;
  underAttack: boolean;
  hasPirate: boolean;
  travelDays: number;
}

export interface CommandCmdrEscortSectionProps {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  commanderPos: string;
  capitalId: string;
  worldDay: number;
  escortRows: CommanderFleetViewRow[];
  joiningRows: CommanderFleetViewRow[];
  escortMinRequired: number;
  sortedDispatchBases: DispatchBaseOption[];
  renderDispatchOptionLabel: (b: DispatchBaseOption) => string;
  formatAdmiral: (admId: string | null) => string;
  onOpenBuyGear: (fleetId: string) => void;
  onOpenFleetDetail: (fleetId: string) => void;
}

export function CommandCmdrEscortSection({
  pilot,
  adminConfig,
  commanderPos,
  capitalId,
  worldDay,
  escortRows,
  joiningRows,
  escortMinRequired,
  sortedDispatchBases,
  renderDispatchOptionLabel,
  formatAdmiral,
  onOpenBuyGear,
  onOpenFleetDetail,
}: CommandCmdrEscortSectionProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [escortError, setEscortError] = useState<string | null>(null);
  const [leavingFleetId, setLeavingFleetId] = useState<string | null>(null);
  const [leaveTargetId, setLeaveTargetId] = useState('');
  const [leaveRole, setLeaveRole] = useState<FleetRole>('defend');

  const currentEscortCount = escortRows.length + joiningRows.length;

  const renderPositionLine = () => {
    const baseChip = <BaseLinkChip sectorId={commanderPos} />;
    const lastBattleId = pilot.lastBattleSectorId;
    const key: TranslationKey = !lastBattleId
      ? 'command.cmdr.escort.posCapital'
      : commanderPos === lastBattleId
        ? 'command.cmdr.escort.posExact'
        : 'command.cmdr.escort.posNear';
    const parts = t(key, { base: '__BASE__' }).split('__BASE__');
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-200 min-w-0">
        <span>{parts[0]}</span>
        {baseChip}
        <span>{parts[1]}</span>
      </span>
    );
  };

  const handleEscortCountChange = (delta: number) => {
    setEscortError(null);
    const res = setEscortCount(pilot, currentEscortCount + delta, worldDay, adminConfig);
    if (!res.ok) {
      setEscortError(formatCmdrError(res.reason, t, { min: escortMinRequired }));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
  };

  const handleMoveEscortOrder = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= escortRows.length) return;
    setEscortError(null);
    const ids = escortRows.map((r) => r.id);
    [ids[idx], ids[targetIdx]] = [ids[targetIdx], ids[idx]];
    const res = setEscortOrder(pilot, ids, adminConfig.fleets);
    if (res.ok) {
      commitFleetPilotUpdate(res.pilot);
    }
  };

  const handleOpenLeaveEscort = (fleetId: string) => {
    setEscortError(null);
    if (leavingFleetId === fleetId) {
      setLeavingFleetId(null);
      return;
    }
    const defaultTarget =
      sortedDispatchBases.find((b) => b.id !== commanderPos)?.id ??
      sortedDispatchBases[0]?.id ??
      capitalId;
    setLeaveTargetId(defaultTarget);
    setLeaveRole('defend');
    setLeavingFleetId(fleetId);
  };

  const handleConfirmLeaveEscort = (fleetId: string) => {
    setEscortError(null);
    const res = leaveEscort(
      pilot,
      fleetId,
      leaveTargetId,
      leaveRole,
      worldDay,
      adminConfig,
      { source: 'commander', adminConfig }
    );
    if (!res.ok) {
      setEscortError(formatCmdrError(res.reason, t, { min: escortMinRequired }));
      return;
    }
    setLeavingFleetId(null);
    commitFleetPilotUpdate(res.pilot);
  };

  const handleEscortShareDelta = (key: CommanderEscortShareKey, delta: number) => {
    const cur = resolveCommanderEscortSharePct(pilot, key, adminConfig.fleets);
    const next = Math.max(0, Math.min(100, cur + delta));
    const nextShare: Partial<CommanderEscortShareConfig> = {
      ...(pilot.cmdrEscortShare ?? {}),
      [key]: next,
    };
    commitFleetPilotUpdate({
      ...pilot,
      cmdrEscortShare: nextShare,
    });
  };

  return (
    <section
      data-testid="cmdr-section-escort"
      className="rounded-lg border border-slate-800 bg-slate-900/75 min-w-0 overflow-hidden"
    >
      <button
        type="button"
        data-testid="cmdr-escort-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 transition-colors cursor-pointer min-w-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="w-4 h-4 shrink-0 text-cyan-300" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-bold text-cyan-200 truncate">
            {t('command.cmdr.escort.title', { count: escortRows.length })}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-slate-300 shrink-0">
          <span>
            {expanded
              ? t('command.cmdr.escort.collapse')
              : t('command.cmdr.escort.expand')}
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-800/80 space-y-3 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1 space-y-1">
              {commanderPos && (
                <div data-testid="cmdr-position-line" className="min-w-0">
                  {renderPositionLine()}
                </div>
              )}
              <p className="text-[11px] text-slate-400 break-words">
                {t('command.cmdr.escort.moveHint')}
              </p>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <div className="flex items-center gap-1">
                <span className="text-xs text-slate-300 mr-1">
                  {t('command.cmdr.escort.countLabel')}
                </span>
                <button
                  type="button"
                  data-testid="cmdr-escort-dec-btn"
                  aria-label="-"
                  onClick={() => handleEscortCountChange(-1)}
                  className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span
                  data-testid="cmdr-escort-count-val"
                  className="min-w-[28px] text-center font-mono-nums text-xs sm:text-sm font-bold text-slate-100"
                >
                  {currentEscortCount}
                </span>
                <button
                  type="button"
                  data-testid="cmdr-escort-inc-btn"
                  aria-label="+"
                  onClick={() => handleEscortCountChange(1)}
                  className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <span className="text-[11px] font-mono-nums text-slate-400">
                {t('command.cmdr.escort.minLabel', { min: escortMinRequired })}
              </span>
            </div>
          </div>

          {escortError && (
            <p
              data-testid="cmdr-escort-error"
              className="text-xs text-rose-300 flex items-center gap-1.5 break-words"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{escortError}</span>
            </p>
          )}

          {escortRows.length === 0 ? (
            <p className="text-xs text-slate-400">{t('command.cmdr.escort.empty')}</p>
          ) : (
            <div className="space-y-2 min-w-0">
              {escortRows.map((row, idx) => (
                <div
                  key={row.id}
                  data-testid={`cmdr-escort-row-${row.id}`}
                  className="rounded border border-cyan-500/25 bg-slate-950/60 p-2.5 space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                        <span className="font-mono-nums text-xs font-bold text-cyan-300">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenFleetDetail(row.id)}
                          className="min-h-[44px] md:min-h-[28px] text-left text-xs sm:text-sm font-bold text-slate-100 hover:text-amber-200 underline decoration-slate-600 hover:decoration-amber-300 underline-offset-2 cursor-pointer break-words"
                        >
                          {row.name}
                        </button>
                        <span className="text-xs text-sky-300">{row.flagshipName}</span>
                      </div>
                      <p className="text-xs text-slate-300 break-words">
                        {formatAdmiral(row.admiral)} ·{' '}
                        <span className="font-mono-nums text-emerald-300">
                          {t('command.cmdr.gearRow', {
                            ready: row.ready,
                            total: row.total,
                            max: row.maxGear,
                          })}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`cmdr-escort-up-${row.id}`}
                        aria-label={t('command.cmdr.escort.up')}
                        disabled={idx === 0}
                        onClick={() => handleMoveEscortOrder(idx, -1)}
                        className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid={`cmdr-escort-down-${row.id}`}
                        aria-label={t('command.cmdr.escort.down')}
                        disabled={idx === escortRows.length - 1}
                        onClick={() => handleMoveEscortOrder(idx, 1)}
                        className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button data-tone="buy"
                        type="button"
                        data-testid={`cmdr-buy-btn-${row.id}`}
                        onClick={() => onOpenBuyGear(row.id)}
                        className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('command.cmdr.buyGearBtn')}</span>
                      </button>
                      <button data-tone="move"
                        type="button"
                        data-testid={`cmdr-escort-leave-${row.id}`}
                        onClick={() => handleOpenLeaveEscort(row.id)}
                        className="min-h-[44px] md:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="move" gap />
                        {t('command.cmdr.escort.leaveBtn')}
                      </button>
                    </div>
                  </div>

                  {leavingFleetId === row.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 min-w-0">
                      <select
                        value={leaveTargetId}
                        onChange={(e) => setLeaveTargetId(e.target.value)}
                        className="flex-1 min-w-[140px] min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                      >
                        {sortedDispatchBases.map((b) => (
                          <option key={b.id} value={b.id}>
                            {renderDispatchOptionLabel(b)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={leaveRole}
                        onChange={(e) => setLeaveRole(e.target.value as FleetRole)}
                        className="min-h-[44px] md:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                      >
                        {FLEET_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`command.fleet.role.${r}` as TranslationKey)}
                          </option>
                        ))}
                      </select>
                      <button data-tone="move"
                        type="button"
                        data-testid={`cmdr-escort-leave-confirm-${row.id}`}
                        onClick={() => handleConfirmLeaveEscort(row.id)}
                        className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
                      ><BtnIcon n="move" gap />
                        {t('command.cmdr.escort.leaveConfirm')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {joiningRows.length > 0 && (
            <div className="space-y-1.5 pt-1 min-w-0">
              {joiningRows.map((row) => (
                <div
                  key={row.id}
                  data-testid={`cmdr-joining-row-${row.id}`}
                  className="rounded border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-indigo-300" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onOpenFleetDetail(row.id)}
                      className="min-h-[44px] md:min-h-[24px] font-bold text-slate-100 hover:text-amber-200 underline decoration-slate-600 underline-offset-2 cursor-pointer"
                    >
                      {row.name}
                    </button>
                    <span className="font-mono-nums text-emerald-300">
                      {t('command.cmdr.gearRow', {
                        ready: row.ready,
                        total: row.total,
                        max: row.maxGear,
                      })}
                    </span>
                  </div>
                  <span className="font-mono-nums text-indigo-200">
                    {t('command.cmdr.escort.joiningRow', {
                      days: row.daysLeft ?? 0,
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Sub-block: Chia quân với căn cứ */}
          <div
            data-testid="cmdr-share-block"
            className="rounded border border-slate-800 bg-slate-950/50 p-3 space-y-2 min-w-0"
          >
            <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 shrink-0 text-amber-300" aria-hidden="true" />
              <span>{t('command.cmdr.share.title')}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
              {SHARE_KEYS.map((key) => {
                const pct = resolveCommanderEscortSharePct(
                  pilot,
                  key,
                  adminConfig.fleets
                );
                const exCmdr = Math.round((20 * pct) / 100);
                const exBase = 20 - exCmdr;
                return (
                  <div
                    key={key}
                    data-testid={`cmdr-share-${key}`}
                    className="rounded border border-slate-800/90 bg-slate-900/70 p-2 space-y-1 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-xs font-medium text-slate-200 truncate">
                        {t(SHARE_LABEL_KEY[key])}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label="-5%"
                          onClick={() => handleEscortShareDelta(key, -5)}
                          className="min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <span className="min-w-[38px] text-center font-mono-nums text-xs font-bold text-amber-200">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          aria-label="+5%"
                          onClick={() => handleEscortShareDelta(key, 5)}
                          className="min-h-[44px] min-w-[44px] md:min-h-[28px] md:min-w-[28px] rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] font-mono-nums text-slate-400 break-words">
                      {t('command.cmdr.share.example', {
                        cmdr: exCmdr,
                        base: exBase,
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
