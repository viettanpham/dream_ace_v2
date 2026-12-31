import {
  Anchor,
  ArrowRightLeft,
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  Edit3,
  Navigation,
  Shield,
  Sliders,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatAdmiralDisplayName, resolveFleetAdmiral } from '../../engine/admirals';
import {
  getCapitalSectorIdForFaction,
  getFlagshipConfig,
  recallFleet,
  sanitizeFleetsConfig,
  setAutoOrders,
  type FleetViewRow,
} from '../../engine/fleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { BaseLinkChip } from './BaseLinkChip';
import {
  buildAdmiralEffectsLines,
  commitFleetPilotUpdate,
  computeFleetAvgGearLevel,
} from './fleetUiHelpers';

export type FleetCardDialogKind =
  | 'move'
  | 'role'
  | 'gear'
  | 'admiral'
  | 'flagship'
  | 'rename'
  | 'mission';

export function CommandFleetCard({
  fleet,
  view,
  pilot,
  adminConfig,
  initialExpanded = false,
  focused = false,
  onOpenDialog,
}: {
  fleet: Fleet;
  view: FleetViewRow;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  initialExpanded?: boolean;
  focused?: boolean;
  onOpenDialog: (fleet: Fleet, kind: FleetCardDialogKind) => void;
}) {
  const { lang, t } = useI18n();
  const [expanded, setExpanded] = useState(Boolean(initialExpanded));

  useEffect(() => {
    if (focused) setExpanded(true);
  }, [focused]);

  const cfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const adm = useMemo(
    () => resolveFleetAdmiral(pilot, fleet, adminConfig.admirals),
    [pilot, fleet, adminConfig.admirals]
  );
  const admiralTitle = adm
    ? formatAdmiralDisplayName(adm, lang)
    : t('command.fleet.noAdmiral');
  const admiralBuffLines = useMemo(
    () => buildAdmiralEffectsLines(adm, lang),
    [adm, lang]
  );
  const avgLevel = useMemo(
    () => computeFleetAvgGearLevel(pilot, fleet, adminConfig),
    [pilot, fleet, adminConfig]
  );

  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally');
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const pendingFlagshipCfg = fleet.pendingFlagship
    ? getFlagshipConfig(fleet.pendingFlagship, cfg)
    : null;
  const pendingFlagshipName = pendingFlagshipCfg
    ? lang === 'en'
      ? pendingFlagshipCfg.nameEn ?? pendingFlagshipCfg.nameVi
      : pendingFlagshipCfg.nameVi
    : null;

  const isBusy =
    fleet.status === 'moving' ||
    fleet.status === 'in_battle' ||
    fleet.flagshipChangeUntil !== undefined;
  const canRecall =
    fleet.status !== 'in_battle' &&
    !(fleet.status === 'capital' && fleet.locationId === capitalId);
  const canChangeFlagship =
    fleet.status === 'capital' &&
    (!capitalId || fleet.locationId === capitalId) &&
    fleet.flagshipChangeUntil === undefined;

  const missionRows = useMemo(() => {
    const cols: Array<'defend' | 'assault' | 'patrol' | 'pirate'> = [
      'defend',
      'assault',
      'patrol',
      'pirate',
    ];
    return cols.map((col) => {
      const pct = fleet.missionPct[col];
      const count = Math.min(view.ready, Math.ceil((pct / 100) * view.ready));
      return {
        col,
        text: t('command.fleet.missionPctRow', {
          role: t(`command.fleet.role.${col}` as TranslationKey),
          pct,
          count,
          total: view.total,
        }),
      };
    });
  }, [fleet.missionPct, view.ready, view.total, t]);

  const handleToggleAuto = () => {
    const res = setAutoOrders(pilot, fleet.id, !fleet.autoOrders);
    if (res.ok) commitFleetPilotUpdate(res.pilot);
  };

  const handleRecall = () => {
    const res = recallFleet(pilot, fleet.id, worldDay, adminConfig.fleets, {
      source: 'commander',
      adminConfig,
    });
    if (res.ok) commitFleetPilotUpdate(res.pilot);
  };

  const renderStatusLine = () => {
    const daysLeft = Math.max(0, (fleet.etaDay ?? worldDay) - worldDay);
    if (fleet.status === 'capital') {
      return (
        <span
          data-testid={`fleet-status-${fleet.id}`}
          className="inline-flex flex-wrap items-center gap-1.5 text-xs text-slate-200 min-w-0"
        >
          <span>{t('command.fleet.statusPrefix.capital')}</span>
          <BaseLinkChip sectorId={fleet.locationId} />
        </span>
      );
    }
    if (fleet.status === 'moving' && fleet.targetId) {
      return (
        <span
          data-testid={`fleet-status-${fleet.id}`}
          className="inline-flex flex-wrap items-center gap-1.5 text-xs text-amber-200 min-w-0"
        >
          <span>{t('command.fleet.statusPrefix.moving')}</span>
          <BaseLinkChip sectorId={fleet.targetId} />
          <span className="font-mono-nums">
            {t('command.fleet.statusSuffix.moving', { days: daysLeft })}
          </span>
        </span>
      );
    }
    if (fleet.status === 'in_battle') {
      return (
        <span
          data-testid={`fleet-status-${fleet.id}`}
          className="inline-flex flex-wrap items-center gap-1.5 text-xs text-rose-200 min-w-0"
        >
          <span>{t('command.fleet.statusPrefix.inBattle')}</span>
          <BaseLinkChip sectorId={fleet.locationId} />
        </span>
      );
    }
    return (
      <span
        data-testid={`fleet-status-${fleet.id}`}
        className="inline-flex flex-wrap items-center gap-1.5 text-xs text-sky-200 min-w-0"
      >
        <span>{t('command.fleet.statusPrefix.atBase')}</span>
        <BaseLinkChip sectorId={fleet.locationId} />
      </span>
    );
  };

  return (
    <article
      data-testid={`fleet-card-${fleet.id}`}
      data-focused={focused ? 'true' : undefined}
      className={`rounded-lg border bg-slate-900/75 p-3.5 space-y-2.5 min-w-0 ${
        focused ? 'border-amber-400/80 ring-1 ring-amber-400/60' : 'border-slate-800'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2.5 min-w-0">
        <div className="min-w-0 lg:flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-100 break-words">
              {fleet.name}
            </h3>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-medium text-sky-300">
              {view.flagshipName}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-mono-nums font-semibold text-emerald-300">
              {t('command.fleet.gearSummary', {
                ready: view.ready,
                total: view.total,
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs min-w-0">
            <span className="text-slate-200 break-words">{admiralTitle}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            {renderStatusLine()}
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-300 font-medium">
              {t('command.fleet.roleLabel', {
                role: t(`command.fleet.role.${fleet.role}` as TranslationKey),
              })}
            </span>
          </div>

          {pendingFlagshipName && fleet.flagshipChangeUntil !== undefined && (
            <p className="text-xs text-amber-300 font-mono-nums">
              {t('command.fleet.pendingFlagship', {
                name: pendingFlagshipName,
                day: fleet.flagshipChangeUntil,
              })}
            </p>
          )}
        </div>

        {/* Auto Orders Switch + Expand Button */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={fleet.autoOrders}
            data-testid={`fleet-auto-toggle-${fleet.id}`}
            onClick={handleToggleAuto}
            className={`min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              fleet.autoOrders
                ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-700 bg-slate-950 text-slate-300'
            }`}
          >
            {fleet.autoOrders
              ? t('command.fleet.autoOn')
              : t('command.fleet.autoOff')}
          </button>

          <button
            type="button"
            aria-expanded={expanded}
            data-testid={`fleet-expand-${fleet.id}`}
            onClick={() => setExpanded((prev) => !prev)}
            className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {expanded
                ? t('command.fleet.collapseDetails')
                : t('command.fleet.expandDetails')}
            </span>
          </button>
        </div>
      </div>

      {/* Expanded Detail Panel */}
      {expanded && (
        <div
          data-testid={`fleet-details-${fleet.id}`}
          className="pt-2.5 border-t border-slate-800/80 space-y-3 min-w-0"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs min-w-0">
            <div className="space-y-1.5 min-w-0">
              <div className="font-mono-nums text-slate-200">
                {t('command.fleet.readinessLine', {
                  ready: view.ready,
                  repairing: view.repairing,
                  resting: view.resting,
                })}
              </div>
              <div className="font-mono-nums text-amber-200 font-medium">
                {t('command.fleet.avgLevelLine', { level: avgLevel })}
              </div>

              <div className="pt-1 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('command.fleet.admiralBuffsTitle')}
                </div>
                {admiralBuffLines.length === 0 ? (
                  <p className="text-slate-400">
                    {t('command.fleet.noAdmiralBuffs')}
                  </p>
                ) : (
                  <ul className="space-y-0.5 text-slate-200">
                    {admiralBuffLines.map((line, idx) => (
                      <li key={idx} className="break-words">
                        · {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('command.fleet.missionPctTitle')}
              </div>
              <ul className="space-y-0.5 font-mono-nums text-slate-200">
                {missionRows.map((row) => (
                  <li key={row.col}>{row.text}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/60 min-w-0">
            <button
              type="button"
              data-testid={`fleet-btn-move-${fleet.id}`}
              disabled={isBusy}
              onClick={() => onOpenDialog(fleet, 'move')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.move')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-role-${fleet.id}`}
              onClick={() => onOpenDialog(fleet, 'role')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.role')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-recall-${fleet.id}`}
              disabled={!canRecall}
              onClick={handleRecall}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-sky-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CornerDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.recall')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-gear-${fleet.id}`}
              disabled={
                fleet.status === 'moving' || fleet.status === 'in_battle'
              }
              onClick={() => onOpenDialog(fleet, 'gear')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.transferGear')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-admiral-${fleet.id}`}
              onClick={() => onOpenDialog(fleet, 'admiral')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.admiral')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-flagship-${fleet.id}`}
              disabled={!canChangeFlagship}
              onClick={() => onOpenDialog(fleet, 'flagship')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Anchor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t('command.fleet.btn.flagship')} (
                {t('command.fleet.flagshipCapitalNote', {
                  days: cfg.flagshipChangeDays,
                })}
                )
              </span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-rename-${fleet.id}`}
              onClick={() => onOpenDialog(fleet, 'rename')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.rename')}</span>
            </button>

            <button
              type="button"
              data-testid={`fleet-btn-mission-${fleet.id}`}
              onClick={() => onOpenDialog(fleet, 'mission')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.fleet.btn.missionPct')}</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
