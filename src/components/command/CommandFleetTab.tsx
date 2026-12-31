import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  getCapitalPoolView,
  getFleetView,
  getNationalFleets,
  sanitizeFleetsConfig,
  syncCapitalFleetPoolForCapGrowth,
} from '../../engine/fleets';
import { getEnemyFleetMovesView, getFleetLogView } from '../../engine/fleetCommand';
import { getMovesView } from '../../engine/travel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { Fleet, FleetStatus } from '../../types/game';
import { CommandFleetCard, type FleetCardDialogKind } from './CommandFleetCard';
import {
  AssignAdmiralToFleetDialog,
  ChangeAdmiralDialog,
  ChangeFlagshipDialog,
  ChangeRoleDialog,
  CreateFleetDialog,
  MissionPctDialog,
  MoveFleetDialog,
  RenameFleetDialog,
  TransferGearDialog,
} from './CommandFleetDialogs';
import {
  AdmiralsSection,
  FleetLogSection,
  MarchingSection,
  ReserveSection,
} from './CommandFleetSections';
import {
  FLEET_SECTION_ORDER,
  getAlliedAdmiralList,
  loadAllFleetSectionStates,
  writeFleetSectionOpenState,
  type AlliedAdmiralListItem,
  type FleetSectionId,
} from './fleetUiHelpers';

const STATUS_SEGMENT_STYLE: Record<
  FleetStatus,
  { barClass: string; badgeClass: string }
> = {
  capital: {
    barClass: 'bg-sky-500',
    badgeClass: 'border-sky-500/40 bg-sky-500/10 text-sky-200',
  },
  at_base: {
    barClass: 'bg-emerald-500',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  },
  moving: {
    barClass: 'bg-amber-400',
    badgeClass: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
  },
  in_battle: {
    barClass: 'bg-rose-500',
    badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
  },
  escort: {
    barClass: 'bg-cyan-400',
    badgeClass: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200',
  },
  joining: {
    barClass: 'bg-indigo-400',
    badgeClass: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200',
  },
};

function CollapsibleFleetSection({
  id,
  title,
  open,
  onToggle,
  headerAction,
  children,
}: {
  id: FleetSectionId;
  title: string;
  open: boolean;
  onToggle: (id: FleetSectionId) => void;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      data-testid={`fleet-section-${id}`}
      className="rounded-lg border border-slate-800 bg-slate-900/60 overflow-hidden min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900/90 border-b border-slate-800/80 min-w-0">
        <button
          type="button"
          data-testid={`fleet-section-toggle-${id}`}
          aria-expanded={open}
          onClick={() => onToggle(id)}
          className="flex-1 min-h-[44px] md:min-h-[34px] flex items-center gap-2 text-left text-xs sm:text-sm font-bold text-slate-100 hover:text-amber-200 cursor-pointer min-w-0"
        >
          {open ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
          )}
          <span className="truncate">{title}</span>
        </button>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      {open && (
        <div
          data-testid={`fleet-section-body-${id}`}
          className="p-3 sm:p-3.5 min-w-0"
        >
          {children}
        </div>
      )}
    </section>
  );
}

export function CommandFleetTab({
  focusFleetId,
}: {
  focusFleetId?: string | null;
} = {}) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const [sectionOpen, setSectionOpen] = useState<
    Record<FleetSectionId, boolean>
  >(() => {
    const initial = loadAllFleetSectionStates();
    if (focusFleetId) initial.regular = true;
    return initial;
  });

  useEffect(() => {
    if (!focusFleetId) return;
    setSectionOpen((prev) => ({ ...prev, regular: true }));
    if (typeof document !== 'undefined') {
      const el = document.querySelector(
        `[data-testid="fleet-card-${focusFleetId}"]`
      );
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [focusFleetId]);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeCardDialog, setActiveCardDialog] = useState<{
    fleetId: string;
    kind: FleetCardDialogKind;
  } | null>(null);
  const [reinforceTargetFleet, setReinforceTargetFleet] =
    useState<Fleet | null>(null);
  const [assigningAdmiral, setAssigningAdmiral] =
    useState<AlliedAdmiralListItem | null>(null);

  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig?.fleets),
    [adminConfig?.fleets]
  );

  const effectivePilot = useMemo(
    () => syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg),
    [pilot, fleetsCfg]
  );
  const fleets = getNationalFleets(effectivePilot.fleets?.ally);
  const fleetViews = useMemo(
    () => getFleetView(effectivePilot, 'ally', adminConfig, lang),
    [effectivePilot, adminConfig, lang]
  );
  const poolView = useMemo(
    () => getCapitalPoolView(effectivePilot, 'ally', adminConfig),
    [effectivePilot, adminConfig]
  );
  const moves = useMemo(
    () => getMovesView(effectivePilot, lang, adminConfig),
    [effectivePilot, lang, adminConfig]
  );
  const enemyMoves = useMemo(
    () => getEnemyFleetMovesView(effectivePilot, lang, adminConfig),
    [effectivePilot, lang, adminConfig]
  );
  const allAdmirals = useMemo(
    () => getAlliedAdmiralList(effectivePilot, adminConfig, lang),
    [effectivePilot, adminConfig, lang]
  );
  const allyLogs = useMemo(
    () => getFleetLogView(effectivePilot, { faction: 'ally' }),
    [effectivePilot]
  );

  if (!fleetsCfg.switchOn) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-400">
        {t('command.fleet.disabled')}
      </div>
    );
  }

  const readyTotal = fleetViews.reduce((s, f) => s + f.ready, 0);
  const freeAdmirals = allAdmirals.filter((a) => !a.assignedFleetId).length;
  const assignedAdmirals = allAdmirals.length - freeAdmirals;

  const statusCounts: Record<FleetStatus, number> = {
    capital: 0,
    at_base: 0,
    moving: 0,
    in_battle: 0,
    escort: 0,
    joining: 0,
  };
  for (const f of fleetViews) {
    statusCounts[f.status] += 1;
  }
  const totalFleets = fleetViews.length;

  const toggleSection = (id: FleetSectionId) => {
    setSectionOpen((prev) => {
      const next = !prev[id];
      writeFleetSectionOpenState(id, next);
      return { ...prev, [id]: next };
    });
  };

  const setAllSections = (open: boolean) => {
    const nextState = { ...sectionOpen };
    for (const id of FLEET_SECTION_ORDER) {
      nextState[id] = open;
      writeFleetSectionOpenState(id, open);
    }
    setSectionOpen(nextState);
  };

  const viewById = new Map(fleetViews.map((v) => [v.id, v]));
  const dialogFleet = activeCardDialog
    ? fleets.find((f) => f.id === activeCardDialog.fleetId) ?? null
    : null;
  const firstStationaryFleet =
    fleets.find((f) => f.status !== 'moving' && f.status !== 'in_battle') ??
    null;

  const statusOrder: Array<{
    status: FleetStatus;
    key:
      | 'command.fleet.statusCount.capital'
      | 'command.fleet.statusCount.atBase'
      | 'command.fleet.statusCount.moving'
      | 'command.fleet.statusCount.inBattle';
  }> = [
    { status: 'capital', key: 'command.fleet.statusCount.capital' },
    { status: 'at_base', key: 'command.fleet.statusCount.atBase' },
    { status: 'moving', key: 'command.fleet.statusCount.moving' },
    { status: 'in_battle', key: 'command.fleet.statusCount.inBattle' },
  ];

  return (
    <div data-testid="command-fleet-tab" className="flex flex-col gap-3 min-w-0">
      {/* Header summary + labelled status bar + Collapse/Expand All */}
      <section className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 min-w-0">
          <div className="min-w-0 lg:flex-1 space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-100">
              {t('command.fleet.title')}
            </h2>
            <p
              data-testid="fleet-summary-line"
              className="text-xs sm:text-sm font-mono-nums text-slate-200 break-words"
            >
              {t('command.fleet.summaryLine', {
                fleets: totalFleets,
                inFleets: poolView.inFleets,
                cap: poolView.cap,
                ready: readyTotal,
                reserve: poolView.reserve,
                moving: moves.length,
                freeAdmirals,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="fleet-collapse-all"
              onClick={() => setAllSections(false)}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {t('command.fleet.collapseAll')}
            </button>
            <button
              type="button"
              data-testid="fleet-expand-all"
              onClick={() => setAllSections(true)}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
            >
              {t('command.fleet.expandAll')}
            </button>
          </div>
        </div>

        {/* Status Bar (every segment explicitly labelled in text) */}
        <div className="space-y-1.5 min-w-0">
          <div
            data-testid="fleet-status-bar"
            role="group"
            aria-label={t('command.fleet.statusBarLabel')}
            className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden flex min-w-0"
          >
            {totalFleets > 0 &&
              statusOrder.map(({ status }) => {
                const count = statusCounts[status];
                if (count <= 0) return null;
                const pct = (count / totalFleets) * 100;
                return (
                  <div
                    key={status}
                    style={{ width: `${pct}%` }}
                    className={`h-full ${STATUS_SEGMENT_STYLE[status].barClass}`}
                    title={t(
                      statusOrder.find((s) => s.status === status)!.key,
                      { count }
                    )}
                  />
                );
              })}
          </div>
          <div
            data-testid="fleet-status-labels"
            className="flex flex-wrap items-center gap-1.5 min-w-0"
          >
            {statusOrder.map(({ status, key }) => (
              <span
                key={status}
                className={`px-2 py-0.5 rounded border text-[11px] font-mono-nums font-medium ${STATUS_SEGMENT_STYLE[status].badgeClass}`}
              >
                {t(key, { count: statusCounts[status] })}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 1. Regular fleets (default open) */}
      <CollapsibleFleetSection
        id="regular"
        title={t('command.fleet.section.regular', { count: totalFleets })}
        open={sectionOpen.regular}
        onToggle={toggleSection}
        headerAction={
          <button
            type="button"
            data-testid="fleet-create-btn"
            onClick={() => setCreateOpen(true)}
            className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>{t('command.fleet.createBtn')}</span>
          </button>
        }
      >
        {fleets.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.fleet.emptyFleets')}
          </p>
        ) : (
          <div className="space-y-2.5 min-w-0">
            {fleets.map((fleet) => {
              const view = viewById.get(fleet.id);
              if (!view) return null;
              return (
                <CommandFleetCard
                  key={fleet.id}
                  fleet={fleet}
                  view={view}
                  pilot={effectivePilot}
                  adminConfig={adminConfig}
                  initialExpanded={fleet.id === focusFleetId}
                  focused={fleet.id === focusFleetId}
                  onOpenDialog={(targetFleet, kind) =>
                    setActiveCardDialog({ fleetId: targetFleet.id, kind })
                  }
                />
              );
            })}
          </div>
        )}
      </CollapsibleFleetSection>

      {/* 2. Marching (default open) */}
      <CollapsibleFleetSection
        id="marching"
        title={t('command.fleet.section.marching', {
          count: moves.length + enemyMoves.length,
        })}
        open={sectionOpen.marching}
        onToggle={toggleSection}
      >
        <MarchingSection pilot={effectivePilot} adminConfig={adminConfig} />
      </CollapsibleFleetSection>

      {/* 3. Reserve (default closed) */}
      <CollapsibleFleetSection
        id="reserve"
        title={t('command.fleet.section.reserve', { reserve: poolView.reserve })}
        open={sectionOpen.reserve}
        onToggle={toggleSection}
      >
        <ReserveSection
          pilot={effectivePilot}
          adminConfig={adminConfig}
          poolView={poolView}
          hasEligibleFleet={Boolean(firstStationaryFleet)}
          onCreateFleet={() => setCreateOpen(true)}
          onReinforceFleet={() => {
            if (firstStationaryFleet) {
              setReinforceTargetFleet(firstStationaryFleet);
            }
          }}
        />
      </CollapsibleFleetSection>

      {/* 4. Admirals (default closed) */}
      <CollapsibleFleetSection
        id="admirals"
        title={t('command.fleet.section.admirals', {
          assigned: assignedAdmirals,
          total: allAdmirals.length,
        })}
        open={sectionOpen.admirals}
        onToggle={toggleSection}
      >
        <AdmiralsSection
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onOpenAssignAdmiral={(item) => setAssigningAdmiral(item)}
        />
      </CollapsibleFleetSection>

      {/* 5. Log (default closed) */}
      <CollapsibleFleetSection
        id="log"
        title={t('command.fleet.section.log', { count: allyLogs.length })}
        open={sectionOpen.log}
        onToggle={toggleSection}
      >
        <FleetLogSection pilot={effectivePilot} adminConfig={adminConfig} />
      </CollapsibleFleetSection>

      {/* Modals */}
      {createOpen && (
        <CreateFleetDialog
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'move' && (
        <MoveFleetDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'role' && (
        <ChangeRoleDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'gear' && (
        <TransferGearDialog
          initialFrom="reserve"
          initialTo={dialogFleet.id}
          titleName={dialogFleet.name}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {reinforceTargetFleet && (
        <TransferGearDialog
          initialFrom="reserve"
          initialTo={reinforceTargetFleet.id}
          titleName={reinforceTargetFleet.name}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setReinforceTargetFleet(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'admiral' && (
        <ChangeAdmiralDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'flagship' && (
        <ChangeFlagshipDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'rename' && (
        <RenameFleetDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {dialogFleet && activeCardDialog?.kind === 'mission' && (
        <MissionPctDialog
          fleet={dialogFleet}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setActiveCardDialog(null)}
        />
      )}

      {assigningAdmiral && (
        <AssignAdmiralToFleetDialog
          admiralId={assigningAdmiral.resolved.id}
          admiralDisplayName={assigningAdmiral.displayName}
          pilot={effectivePilot}
          adminConfig={adminConfig}
          onClose={() => setAssigningAdmiral(null)}
        />
      )}
    </div>
  );
}
