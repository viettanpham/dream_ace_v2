import { BtnIcon } from '../BtnIcon';
import { AlertTriangle, Shuffle, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createCommanderFleet,
  getCommanderFleets,
  getFleetGearCap,
  hireCommanderGear,
  setFleetMaxGear,
} from '../../engine/commanderFleets';
import {
  fleetTotalGear,
  getRegularGearPrice,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, FleetsConfig, PilotAccount } from '../../types/game';
import { WalletPayBox } from '../common/WalletPayBox';
import { commitFleetPilotUpdate, getAlliedAdmiralList } from './fleetUiHelpers';

function CmdrModalFrame({
  title,
  testId,
  onClose,
  children,
}: {
  title: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[min(520px,92vw)] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700/80 bg-[#0E1521] shadow-2xl overflow-hidden min-w-0"
      >
        <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-slate-100 truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] md:min-h-[32px] md:min-w-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}

export function formatCmdrError(
  reason: string | undefined,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  extra?: { min?: number }
): string {
  switch (reason) {
    case 'escort_min':
      return t('command.cmdr.error.escort_min', { min: extra?.min ?? 0 });
    case 'max_fleets':
      return t('command.cmdr.error.max_fleets');
    case 'no_credits':
      return t('command.cmdr.error.no_credits');
    case 'over_max':
      return t('command.cmdr.error.over_max');
    case 'over_pool':
      return t('command.cmdr.error.over_pool');
    case 'busy':
    case 'moving':
    case 'in_battle':
    case 'joining':
    case 'already_moving':
      return t('command.cmdr.error.busy');
    case 'invalid_amount':
      return t('command.cmdr.error.invalid_amount');
    case 'unreachable':
      return t('command.cmdr.error.unreachable');
    case 'disabled':
      return t('command.cmdr.error.disabled');
    case 'no_debt':
      return t('command.cmdr.error.no_debt');
    default:
      return t('command.cmdr.error.generic', { reason: reason ?? 'error' });
  }
}

/** Changes how many GEAR a commander fleet may hold. Free: only the GEAR itself costs CR. */
export function FleetMaxGearEditor({ fleet }: { fleet: Fleet }) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const fleetsCfg = useGameStore((s) => s.adminConfig.fleets);
  const cap = getFleetGearCap(fleet, fleetsCfg);
  const [raw, setRaw] = useState(String(cap));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const wanted = Number(raw);
  const valid = raw.trim() !== '' && Number.isInteger(wanted) && wanted >= 1;

  const save = () => {
    // The flagship adds its own room on top of maxGear
    const flagshipRoom = cap - (fleet.maxGear ?? cap);
    const res = setFleetMaxGear(
      pilot,
      fleet.id,
      Math.max(0, wanted - flagshipRoom),
      fleetsCfg
    );
    if (!res.ok) {
      setErrorMsg(formatCmdrError(res.reason, t));
      return;
    }
    setErrorMsg(null);
    commitFleetPilotUpdate(res.pilot);
  };

  return (
    <div data-testid="cmdr-max-gear-editor" className="space-y-1 min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 min-w-0">
        <label className="inline-flex items-center gap-2">
          {t('command.cmdr.maxGear.label')}
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            data-testid="cmdr-max-gear-input"
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setErrorMsg(null);
            }}
            className="w-28 min-h-[44px] md:min-h-[34px] px-2 rounded border border-slate-600 bg-slate-950 text-sm font-mono-nums text-slate-100"
          />
        </label>
        <button
          type="button"
          data-tone="ok"
          data-testid="cmdr-max-gear-save"
          disabled={!valid || wanted === cap}
          onClick={save}
          className="min-h-[44px] md:min-h-[34px] px-3 rounded border border-emerald-500/60 bg-emerald-500/15 text-xs font-semibold text-emerald-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t('command.cmdr.maxGear.saveBtn')}
        </button>
      </div>
      <p className="text-xs text-slate-400">{t('command.cmdr.maxGear.note')}</p>
      {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
    </div>
  );
}

function pickSuggestedCmdrName(
  pilot: PilotAccount,
  fleetsCfg: FleetsConfig
): string {
  const existing = new Set(
    (pilot.fleets?.ally ?? []).map((f) => f.name.toLowerCase())
  );
  const pool = fleetsCfg.namePoolVss.length > 0 ? fleetsCfg.namePoolVss : ['Alpha', 'Beta', 'Gamma'];
  const unused = pool.filter(
    (base) => !existing.has(`cmdr-${base.toLowerCase()}`)
  );
  const candidates = unused.length > 0 ? unused : pool;
  const pick =
    candidates[Math.floor(Math.random() * candidates.length) % candidates.length] ??
    '1';
  const baseName = `CMDR-${pick}`;
  if (!existing.has(baseName.toLowerCase())) return baseName;
  let seq = 2;
  while (existing.has(`${baseName}-${seq}`.toLowerCase())) {
    seq += 1;
  }
  return `${baseName}-${seq}`;
}

export function CreateCmdrFleetDialog({
  pilot,
  adminConfig,
  onClose,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const cmdrCfg = useMemo(
    () => sanitizeCommanderFleetsConfig(fleetsCfg.commander),
    [fleetsCfg.commander]
  );
  const freeAdmirals = useMemo(
    () =>
      getAlliedAdmiralList(pilot, adminConfig, lang).filter(
        (a) => !a.assignedFleetId
      ),
    [pilot, adminConfig, lang]
  );

  const [name, setName] = useState(() =>
    pickSuggestedCmdrName(pilot, fleetsCfg)
  );
  const [flagshipId, setFlagshipId] = useState(
    fleetsCfg.flagships[0]?.id ?? 'corvette'
  );
  const [admiralChoice, setAdmiralChoice] = useState<string>('__AUTO__');
  const [maxGearRaw, setMaxGearRaw] = useState<string>(
    String(cmdrCfg.defaultMaxGear)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = () => {
    const parsedMax = Math.floor(Number(maxGearRaw));
    const maxGear =
      Number.isFinite(parsedMax) && parsedMax >= 0
        ? parsedMax
        : cmdrCfg.defaultMaxGear;

    const opts =
      admiralChoice === '__NONE__'
        ? { name: name.trim(), flagship: flagshipId, maxGear, autoAssignAdmiral: false }
        : admiralChoice === '__AUTO__'
          ? { name: name.trim(), flagship: flagshipId, maxGear, autoAssignAdmiral: true }
          : {
              name: name.trim(),
              flagship: flagshipId,
              maxGear,
              admiralId: admiralChoice,
              autoAssignAdmiral: false,
            };

    const res = createCommanderFleet(pilot, opts, adminConfig);
    if (!res.ok) {
      setErrorMsg(formatCmdrError(res.reason, t));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <CmdrModalFrame
      title={t('command.cmdr.dialog.createTitle')}
      testId="cmdr-create-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm min-w-0">
        <div className="space-y-1">
          <label
            htmlFor="cmdr-create-name"
            className="text-xs font-medium text-slate-300"
          >
            {t('command.cmdr.dialog.nameLabel')}
          </label>
          <div className="flex items-center gap-2 min-w-0">
            <input
              id="cmdr-create-name"
              data-testid="cmdr-create-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              className="flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
            />
            <button data-tone="edit"
              type="button"
              data-testid="cmdr-create-suggest-btn"
              onClick={() => setName(pickSuggestedCmdrName(pilot, fleetsCfg))}
              className="min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.dialog.suggestBtn')}</span>
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.cmdr.dialog.flagshipLabel')}
          </span>
          <select
            data-testid="cmdr-create-flagship-select"
            value={flagshipId}
            onChange={(e) => setFlagshipId(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            {fleetsCfg.flagships.map((fs) => {
              const label = lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi;
              return (
                <option key={fs.id} value={fs.id}>
                  {label}
                </option>
              );
            })}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.cmdr.dialog.admiralLabel')}
          </span>
          <select
            data-testid="cmdr-create-admiral-select"
            value={admiralChoice}
            onChange={(e) => setAdmiralChoice(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
          >
            <option value="__AUTO__">{t('command.cmdr.dialog.admiralAuto')}</option>
            <option value="__NONE__">{t('command.cmdr.dialog.admiralNone')}</option>
            {freeAdmirals.map((a) => (
              <option key={a.resolved.id} value={a.resolved.id}>
                {a.displayName}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-300">
            {t('command.cmdr.dialog.maxGearLabel')}
          </span>
          <input
            data-testid="cmdr-create-maxgear-input"
            type="number"
            min={1}
            max={999999999}
            value={maxGearRaw}
            onChange={(e) => {
              setMaxGearRaw(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
          />
        </label>

        {errorMsg && (
          <p
            data-testid="cmdr-create-error"
            className="text-xs text-rose-300 flex items-center gap-1.5"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('common.cancel')}
          </button>
          <button data-tone="grow"
            type="button"
            data-testid="cmdr-create-confirm-btn"
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-100 cursor-pointer"
          ><BtnIcon n="build" gap />
            {t('command.cmdr.dialog.createConfirm')}
          </button>
        </div>
      </div>
    </CmdrModalFrame>
  );
}

export function BuyCmdrGearDialog({
  pilot,
  adminConfig,
  poolUsed,
  poolCap,
  poolFree,
  initialFleetId,
  onClose,
}: {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  poolUsed: number;
  poolCap: number;
  poolFree: number;
  initialFleetId?: string | null;
  onClose: () => void;
}) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const fleetsCfg = useMemo(
    () => sanitizeFleetsConfig(adminConfig.fleets),
    [adminConfig.fleets]
  );
  const cmdrCfg = useMemo(
    () => sanitizeCommanderFleetsConfig(fleetsCfg.commander),
    [fleetsCfg.commander]
  );
  const allCmdrFleets = useMemo(
    () => getCommanderFleets(pilot.fleets?.ally),
    [pilot.fleets?.ally]
  );
  const eligibleFleets = useMemo(
    () =>
      allCmdrFleets.filter(
        (f) =>
          f.status !== 'moving' &&
          f.status !== 'in_battle' &&
          f.status !== 'joining'
      ),
    [allCmdrFleets]
  );

  const defaultFleetId = useMemo(() => {
    if (
      initialFleetId &&
      allCmdrFleets.some((f) => f.id === initialFleetId)
    ) {
      return initialFleetId;
    }
    return eligibleFleets[0]?.id ?? allCmdrFleets[0]?.id ?? '';
  }, [initialFleetId, allCmdrFleets, eligibleFleets]);

  const [selectedFleetId, setSelectedFleetId] = useState(defaultFleetId);
  const [amountRaw, setAmountRaw] = useState('1');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedFleet = useMemo(
    () => allCmdrFleets.find((f) => f.id === selectedFleetId) ?? null,
    [allCmdrFleets, selectedFleetId]
  );

  const unitPrice = useMemo(
    () => getRegularGearPrice('commander', adminConfig),
    [adminConfig]
  );
  const currentGear = selectedFleet ? fleetTotalGear(selectedFleet) : 0;
  const fleetCap = selectedFleet
    ? getFleetGearCap(selectedFleet, fleetsCfg)
    : 0;
  const fleetSpace = Math.max(0, fleetCap - currentGear);
  const maxBySpace = Math.max(0, Math.min(fleetSpace, poolFree));
  const wallet = Math.max(0, Math.floor(pilot.credits ?? 0));
  const maxAffordable =
    unitPrice > 0 ? Math.floor(wallet / unitPrice) : maxBySpace;
  const maxQuick = Math.max(0, Math.min(maxBySpace, maxAffordable));

  const parsedAmount = Number(amountRaw);
  const safeAmount =
    Number.isFinite(parsedAmount) && Number.isInteger(parsedAmount) && parsedAmount >= 1
      ? parsedAmount
      : 0;
  const totalCost = safeAmount * unitPrice;
  const addedUpkeep = safeAmount * Math.max(0, cmdrCfg.upkeepPerGearMonth);
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const handleConfirm = () => {
    if (!selectedFleetId) {
      setErrorMsg(formatCmdrError('not_found', t));
      return;
    }
    const res = hireCommanderGear(pilot, selectedFleetId, safeAmount, adminConfig, {
      currentDay: worldDay,
    });
    if (!res.ok) {
      setErrorMsg(formatCmdrError(res.reason, t));
      return;
    }
    commitFleetPilotUpdate(res.pilot);
    onClose();
  };

  return (
    <CmdrModalFrame
      title={t('command.cmdr.dialog.buyTitle')}
      testId="cmdr-buy-gear-dialog"
      onClose={onClose}
    >
      <div className="space-y-3 text-xs sm:text-sm min-w-0">
        {allCmdrFleets.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('command.cmdr.dialog.noEligibleFleet')}
          </p>
        ) : (
          <>
            {/* Fleet selector FIRST */}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">
                {t('command.cmdr.dialog.pickFleetLabel')}
              </span>
              <select
                data-testid="cmdr-buy-fleet-select"
                value={selectedFleetId}
                onChange={(e) => {
                  setSelectedFleetId(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100"
              >
                {allCmdrFleets.map((f) => {
                  const tot = fleetTotalGear(f);
                  const cap = getFleetGearCap(f, fleetsCfg);
                  return (
                    <option key={f.id} value={f.id}>
                      {f.name} ({tot}/{cap} GEAR)
                    </option>
                  );
                })}
              </select>
            </label>

            {selectedFleet && (
              <p className="text-xs font-mono-nums text-slate-300 break-words">
                {t('command.cmdr.gearRow', {
                  ready: selectedFleet.pool.ready,
                  total: currentGear,
                  max: fleetCap,
                })}{' '}
                ·{' '}
                {t('command.cmdr.poolLine', {
                  used: poolUsed.toLocaleString(locale),
                  cap: poolCap.toLocaleString(locale),
                  free: poolFree.toLocaleString(locale),
                })}
              </p>
            )}

            {selectedFleet && (
              <FleetMaxGearEditor key={selectedFleet.id} fleet={selectedFleet} />
            )}

            <div className="space-y-1">
              <label
                htmlFor="cmdr-buy-amount"
                className="text-xs font-medium text-slate-300"
              >
                {t('command.cmdr.dialog.amountLabel')}
              </label>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <input
                  id="cmdr-buy-amount"
                  data-testid="cmdr-buy-amount-input"
                  type="number"
                  min={1}
                  max={999999999}
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="flex-1 min-w-[90px] min-h-[44px] md:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-slate-100 font-mono-nums"
                />
                <button
                  type="button"
                  data-testid="cmdr-buy-plus5-btn"
                  onClick={() => {
                    const cur = safeAmount > 0 ? safeAmount : 0;
                    setAmountRaw(String(cur + 5));
                    setErrorMsg(null);
                  }}
                  className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-mono-nums text-slate-200 cursor-pointer"
                >
                  +5
                </button>
                <button
                  type="button"
                  data-testid="cmdr-buy-max-btn"
                  onClick={() => {
                    setAmountRaw(String(Math.max(1, maxQuick)));
                    setErrorMsg(null);
                  }}
                  className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  {t('command.cmdr.dialog.maxBtn')}
                </button>
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5 min-w-0">
              <p
                data-testid="cmdr-buy-cost-line"
                className="text-xs font-mono-nums text-slate-100 break-words"
              >
                {t('command.cmdr.dialog.costLine', {
                  amount: safeAmount.toLocaleString(locale),
                  price: unitPrice.toLocaleString(locale),
                  cost: totalCost.toLocaleString(locale),
                })}
              </p>
              <p
                data-testid="cmdr-buy-upkeep-line"
                className="text-xs font-mono-nums text-sky-200 break-words"
              >
                {t('command.cmdr.dialog.upkeepAddLine', {
                  cost: addedUpkeep.toLocaleString(locale),
                })}
              </p>
              <WalletPayBox
                balance={wallet}
                cost={safeAmount > 0 ? totalCost : null}
                testId="cmdr-buy-wallet-box"
              />
            </div>
          </>
        )}

        {errorMsg && (
          <p
            data-testid="cmdr-buy-error"
            className="text-xs text-rose-300 flex items-center gap-1.5 break-words"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('common.cancel')}
          </button>
          <button data-tone="buy"
            type="button"
            data-testid="cmdr-buy-confirm-btn"
            disabled={!selectedFleet}
            onClick={handleConfirm}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-amber-500/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 cursor-pointer"
          ><BtnIcon n="buy" gap />
            {t('command.cmdr.dialog.buyConfirm', { amount: safeAmount })}
          </button>
        </div>
      </div>
    </CmdrModalFrame>
  );
}
