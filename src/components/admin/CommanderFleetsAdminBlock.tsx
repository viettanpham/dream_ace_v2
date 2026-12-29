import { sanitizeAutoMissionsConfig } from '../../engine/autoMissions';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_COMMANDER_OPEN_ROAD_CONFIG,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetSpeedMultConfig,
  sanitizeFleetSupportConfig,
  sanitizeFleetsConfig,
} from '../../engine/fleets';
import type { TranslationKey } from '../../i18n/en';
import type {
  AdminConfig,
  CommanderBaseHelpMode,
  CommanderEscortShareConfig,
  CommanderFleetsConfig,
  CommanderOpenRoadConfig,
  FleetSupportConfig,
} from '../../types/game';

export interface CommanderFleetsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const MAX_ADMIN_NUMBER = 999_999_999;

export function CommanderFleetsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  t,
}: CommanderFleetsAdminBlockProps) {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const autoMissionsCfg = sanitizeAutoMissionsConfig(adminConfig.autoMissions);
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const speedCfg = sanitizeFleetSpeedMultConfig(fleetsCfg.speedMult);
  const helpMode: CommanderBaseHelpMode =
    cmdrCfg.helpMode ?? DEFAULT_COMMANDER_FLEETS_CONFIG.helpMode ?? 'ask';
  const helpDeadlineDays =
    cmdrCfg.helpDeadlineDays ??
    DEFAULT_COMMANDER_FLEETS_CONFIG.helpDeadlineDays ??
    3;
  const helpRetryDays =
    cmdrCfg.helpRetryDays ??
    DEFAULT_COMMANDER_FLEETS_CONFIG.helpRetryDays ??
    30;
  const openRoad: CommanderOpenRoadConfig = {
    ...DEFAULT_COMMANDER_OPEN_ROAD_CONFIG,
    ...(cmdrCfg.openRoad ?? {}),
  };

  const updateCommander = (patch: Partial<CommanderFleetsConfig>) => {
    adminUpdateConfig({
      fleets: sanitizeFleetsConfig({
        ...fleetsCfg,
        commander: sanitizeCommanderFleetsConfig({
          ...cmdrCfg,
          ...patch,
        }),
      }),
    });
  };

  const updateElite = (key: keyof CommanderFleetsConfig['elite'], raw: string) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(100, parsed));
    updateCommander({
      elite: {
        ...cmdrCfg.elite,
        [key]: clamped,
      },
    });
  };

  const updateEscortShare = (
    key: keyof CommanderEscortShareConfig,
    raw: string
  ) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    updateCommander({
      escortSharePct: {
        ...cmdrCfg.escortSharePct,
        [key]: clamped,
      },
    });
  };

  const updateInt = (
    key:
      | 'startFleets'
      | 'startGearPerFleet'
      | 'maxBase'
      | 'maxPerMk'
      | 'maxPer5Levels'
      | 'poolBase'
      | 'poolPerMk'
      | 'defaultMaxGear'
      | 'upkeepPerGearMonth'
      | 'nationMonthlyCapCr'
      | 'councilProposalDays'
      | 'escortMin'
      | 'joinDaysMin'
      | 'joinDaysMax'
      | 'helpDeadlineDays'
      | 'helpRetryDays',
    raw: string
  ) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(MAX_ADMIN_NUMBER, Math.floor(parsed)));
    updateCommander({ [key]: clamped });
  };

  const updateOpenRoad = (patch: Partial<CommanderOpenRoadConfig>) => {
    updateCommander({
      openRoad: {
        ...openRoad,
        ...patch,
      },
    });
  };

  const updateOpenRoadInt = (key: 'everyDays', raw: string) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(MAX_ADMIN_NUMBER, Math.floor(parsed)));
    updateOpenRoad({ [key]: clamped });
  };

  const updateOpenRoadPct = (
    key: 'minReadyPct' | 'minWinPct',
    raw: string
  ) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    updateOpenRoad({ [key]: clamped });
  };

  const updatePct = (
    key: 'upkeepNationPct' | 'councilProposalFactorPct' | 'baseKeepHomePct',
    raw: string
  ) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    updateCommander({ [key]: clamped });
  };

  const updateSupport = (key: keyof FleetSupportConfig, raw: string) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(MAX_ADMIN_NUMBER, parsed));
    adminUpdateConfig({
      fleets: sanitizeFleetsConfig({
        ...fleetsCfg,
        support: sanitizeFleetSupportConfig({
          ...supportCfg,
          [key]: clamped,
        }),
      }),
    });
  };

  const updateCommanderSpeed = (raw: string) => {
    if (raw === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(MAX_ADMIN_NUMBER, parsed));
    adminUpdateConfig({
      fleets: sanitizeFleetsConfig({
        ...fleetsCfg,
        speedMult: sanitizeFleetSpeedMultConfig({
          ...speedCfg,
          commander: clamped,
        }),
      }),
    });
  };

  const sampleFleetTotal =
    cmdrCfg.maxBase + cmdrCfg.maxPerMk * 3 + cmdrCfg.maxPer5Levels * 4;
  const samplePoolTotal = cmdrCfg.poolBase + cmdrCfg.poolPerMk * 3;
  const sampleUpkeepTotal = cmdrCfg.upkeepPerGearMonth * 100;
  const sampleNationPay = Math.round(
    (sampleUpkeepTotal * cmdrCfg.upkeepNationPct) / 100
  );
  const sampleWalletPay = Math.max(0, sampleUpkeepTotal - sampleNationPay);
  const sampleProposalNext = Math.floor(
    (cmdrCfg.upkeepNationPct * cmdrCfg.councilProposalFactorPct) / 100
  );
  const sampleSpeedDays =
    speedCfg.commander > 0
      ? Math.max(1, Math.ceil(12 / speedCfg.commander))
      : 12;

  const renderNumberField = (opts: {
    testId: string;
    label: string;
    value: number;
    max: number;
    step?: number;
    example: string;
    onChange: (raw: string) => void;
  }) => (
    <label
      key={opts.testId}
      className="space-y-1 p-2.5 rounded border border-slate-800 bg-slate-900/60 block min-w-0"
    >
      <span className="text-xs font-semibold text-slate-200 block break-words">
        {opts.label}
      </span>
      <input
        type="number"
        min={0}
        max={opts.max}
        step={opts.step ?? 1}
        data-testid={opts.testId}
        value={opts.value}
        onChange={(e) => opts.onChange(e.target.value)}
        className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
      />
      <span
        data-testid={`${opts.testId}-ex`}
        className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
      >
        {opts.example}
      </span>
    </label>
  );

  const shareRows: Array<{
    key: keyof CommanderEscortShareConfig;
    labelKey: TranslationKey;
  }> = [
    { key: 'defend', labelKey: 'admin.cmdrFleets.escortShareDefend' },
    { key: 'assault', labelKey: 'admin.cmdrFleets.escortShareAssault' },
    { key: 'patrol', labelKey: 'admin.cmdrFleets.escortSharePatrol' },
    { key: 'pirate', labelKey: 'admin.cmdrFleets.escortSharePirate' },
    { key: 'mission', labelKey: 'admin.cmdrFleets.escortShareMission' },
  ];

  return (
    <div className="space-y-4 min-w-0" data-testid="admin-cmdr-fleets-block">
      <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-h-[44px]">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-200 break-words">
            {t('admin.cmdrFleets.switchLabel')}
          </div>
          <div className="text-[11px] text-slate-400 leading-snug break-words">
            {t('admin.cmdrFleets.switchDesc')}
          </div>
        </div>
        <input
          type="checkbox"
          data-testid="admin-cmdr-switch-on"
          checked={cmdrCfg.switchOn}
          onChange={(e) => updateCommander({ switchOn: e.target.checked })}
          className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
        />
      </label>

      {/* Group 1: Startup & limits */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.init')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          {renderNumberField({
            testId: 'admin-cmdr-start-fleets',
            label: t('admin.cmdrFleets.startFleets'),
            value: cmdrCfg.startFleets,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.startFleetsEx', {
              fleets: cmdrCfg.startFleets,
              gear: cmdrCfg.startGearPerFleet,
              total: (
                cmdrCfg.startFleets * cmdrCfg.startGearPerFleet
              ).toLocaleString(),
            }),
            onChange: (raw) => updateInt('startFleets', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-start-gear',
            label: t('admin.cmdrFleets.startGearPerFleet'),
            value: cmdrCfg.startGearPerFleet,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.startGearPerFleetEx', {
              fleets: cmdrCfg.startFleets,
              gear: cmdrCfg.startGearPerFleet,
              total: (
                cmdrCfg.startFleets * cmdrCfg.startGearPerFleet
              ).toLocaleString(),
            }),
            onChange: (raw) => updateInt('startGearPerFleet', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-max-base',
            label: t('admin.cmdrFleets.maxBase'),
            value: cmdrCfg.maxBase,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.maxBaseEx', {
              base: cmdrCfg.maxBase,
              perMk: cmdrCfg.maxPerMk,
              per5: cmdrCfg.maxPer5Levels,
              total: sampleFleetTotal,
            }),
            onChange: (raw) => updateInt('maxBase', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-max-per-mk',
            label: t('admin.cmdrFleets.maxPerMk'),
            value: cmdrCfg.maxPerMk,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.maxPerMkEx', {
              bonus: cmdrCfg.maxPerMk * 3,
              total: sampleFleetTotal,
            }),
            onChange: (raw) => updateInt('maxPerMk', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-max-per-5lv',
            label: t('admin.cmdrFleets.maxPer5Levels'),
            value: cmdrCfg.maxPer5Levels,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.maxPer5LevelsEx', {
              bonus: cmdrCfg.maxPer5Levels * 4,
              total: sampleFleetTotal,
            }),
            onChange: (raw) => updateInt('maxPer5Levels', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-pool-base',
            label: t('admin.cmdrFleets.poolBase'),
            value: cmdrCfg.poolBase,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.poolBaseEx', {
              base: cmdrCfg.poolBase.toLocaleString(),
              perMk: cmdrCfg.poolPerMk.toLocaleString(),
              total: samplePoolTotal.toLocaleString(),
            }),
            onChange: (raw) => updateInt('poolBase', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-pool-per-mk',
            label: t('admin.cmdrFleets.poolPerMk'),
            value: cmdrCfg.poolPerMk,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.poolPerMkEx', {
              bonus: (cmdrCfg.poolPerMk * 3).toLocaleString(),
              total: samplePoolTotal.toLocaleString(),
            }),
            onChange: (raw) => updateInt('poolPerMk', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-default-max-gear',
            label: t('admin.cmdrFleets.defaultMaxGear'),
            value: cmdrCfg.defaultMaxGear,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.defaultMaxGearEx', {
              cap: cmdrCfg.defaultMaxGear.toLocaleString(),
            }),
            onChange: (raw) => updateInt('defaultMaxGear', raw),
          })}
        </div>
      </div>

      {/* Group 2: Elite stats & auto-battle power */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.elite')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          {renderNumberField({
            testId: 'admin-cmdr-elite-hp',
            label: t('admin.cmdrFleets.eliteHpPct'),
            value: cmdrCfg.elite.hpPct,
            max: 100,
            step: 0.5,
            example: t('admin.cmdrFleets.eliteHpPctEx', {
              pct: cmdrCfg.elite.hpPct,
              val: Math.round(1000 * (1 + cmdrCfg.elite.hpPct / 100)).toLocaleString(),
            }),
            onChange: (raw) => updateElite('hpPct', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-elite-atk',
            label: t('admin.cmdrFleets.eliteAtkPct'),
            value: cmdrCfg.elite.atkPct,
            max: 100,
            step: 0.5,
            example: t('admin.cmdrFleets.eliteAtkPctEx', {
              pct: cmdrCfg.elite.atkPct,
              val: Math.round(100 * (1 + cmdrCfg.elite.atkPct / 100)).toLocaleString(),
            }),
            onChange: (raw) => updateElite('atkPct', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-elite-def',
            label: t('admin.cmdrFleets.eliteDefPct'),
            value: cmdrCfg.elite.defPct,
            max: 100,
            step: 0.5,
            example: t('admin.cmdrFleets.eliteDefPctEx', {
              pct: cmdrCfg.elite.defPct,
              val: Math.round(100 * (1 + cmdrCfg.elite.defPct / 100)).toLocaleString(),
            }),
            onChange: (raw) => updateElite('defPct', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-support-power-regular',
            label: t('admin.cmdrFleets.powerPerGear'),
            value: supportCfg.powerPerGear,
            max: MAX_ADMIN_NUMBER,
            step: 0.5,
            example: t('admin.cmdrFleets.powerPerGearEx', {
              total: (supportCfg.powerPerGear * 10).toLocaleString(),
            }),
            onChange: (raw) => updateSupport('powerPerGear', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-support-power-cmdr',
            label: t('admin.cmdrFleets.commanderPowerPerGear'),
            value: supportCfg.commanderPowerPerGear,
            max: MAX_ADMIN_NUMBER,
            step: 0.5,
            example: t('admin.cmdrFleets.commanderPowerPerGearEx', {
              total: (supportCfg.commanderPowerPerGear * 10).toLocaleString(),
            }),
            onChange: (raw) => updateSupport('commanderPowerPerGear', raw),
          })}
        </div>
      </div>

      {/* Group 3: Monthly upkeep & council */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.upkeep')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          {renderNumberField({
            testId: 'admin-cmdr-upkeep-rate',
            label: t('admin.cmdrFleets.upkeepPerGearMonth'),
            value: cmdrCfg.upkeepPerGearMonth,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.upkeepPerGearMonthEx', {
              rate: cmdrCfg.upkeepPerGearMonth.toLocaleString(),
              total: sampleUpkeepTotal.toLocaleString(),
            }),
            onChange: (raw) => updateInt('upkeepPerGearMonth', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-upkeep-nation-pct',
            label: t('admin.cmdrFleets.upkeepNationPct'),
            value: cmdrCfg.upkeepNationPct,
            max: 100,
            example: t('admin.cmdrFleets.upkeepNationPctEx', {
              total: sampleUpkeepTotal.toLocaleString(),
              nation: sampleNationPay.toLocaleString(),
              wallet: sampleWalletPay.toLocaleString(),
            }),
            onChange: (raw) => updatePct('upkeepNationPct', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-nation-cap',
            label: t('admin.cmdrFleets.nationMonthlyCapCr'),
            value: cmdrCfg.nationMonthlyCapCr,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.nationMonthlyCapCrEx', {
              cap: cmdrCfg.nationMonthlyCapCr.toLocaleString(),
            }),
            onChange: (raw) => updateInt('nationMonthlyCapCr', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-proposal-days',
            label: t('admin.cmdrFleets.councilProposalDays'),
            value: cmdrCfg.councilProposalDays,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.councilProposalDaysEx', {
              days: cmdrCfg.councilProposalDays,
            }),
            onChange: (raw) => updateInt('councilProposalDays', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-proposal-factor',
            label: t('admin.cmdrFleets.councilProposalFactorPct'),
            value: cmdrCfg.councilProposalFactorPct,
            max: 100,
            example: t('admin.cmdrFleets.councilProposalFactorPctEx', {
              cur: cmdrCfg.upkeepNationPct,
              factor: cmdrCfg.councilProposalFactorPct,
              next: sampleProposalNext,
            }),
            onChange: (raw) => updatePct('councilProposalFactorPct', raw),
          })}
        </div>
      </div>

      {/* Group 4: Escort group & speed */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.escort')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          {renderNumberField({
            testId: 'admin-cmdr-escort-min',
            label: t('admin.cmdrFleets.escortMin'),
            value: cmdrCfg.escortMin,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.escortMinEx', {
              min: cmdrCfg.escortMin,
            }),
            onChange: (raw) => updateInt('escortMin', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-speed-mult',
            label: t('admin.cmdrFleets.speedMultCommander'),
            value: speedCfg.commander,
            max: MAX_ADMIN_NUMBER,
            step: 0.1,
            example: t('admin.cmdrFleets.speedMultCommanderEx', {
              days: sampleSpeedDays,
            }),
            onChange: updateCommanderSpeed,
          })}
          {renderNumberField({
            testId: 'admin-cmdr-join-days-min',
            label: t('admin.cmdrFleets.joinDaysMin'),
            value: cmdrCfg.joinDaysMin,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.joinDaysMinEx', {
              min: cmdrCfg.joinDaysMin,
              max: cmdrCfg.joinDaysMax,
            }),
            onChange: (raw) => updateInt('joinDaysMin', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-join-days-max',
            label: t('admin.cmdrFleets.joinDaysMax'),
            value: cmdrCfg.joinDaysMax,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.joinDaysMaxEx', {
              max: cmdrCfg.joinDaysMax,
            }),
            onChange: (raw) => updateInt('joinDaysMax', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-keep-home-pct',
            label: t('admin.cmdrFleets.baseKeepHomePct'),
            value: cmdrCfg.baseKeepHomePct,
            max: 100,
            example: t('admin.cmdrFleets.baseKeepHomePctEx', {
              keep: Math.ceil((10 * cmdrCfg.baseKeepHomePct) / 100),
            }),
            onChange: (raw) => updatePct('baseKeepHomePct', raw),
          })}
          {renderNumberField({
            testId: 'admin-auto-missions-base-lead-gear',
            label: t('admin.cmdrFleets.baseLeadGear'),
            value: autoMissionsCfg.baseLeadGear ?? 1,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.baseLeadGearEx', {
              x: autoMissionsCfg.baseLeadGear ?? 1,
              lead: Math.min(8, autoMissionsCfg.baseLeadGear ?? 1),
              rest: Math.max(0, 8 - Math.min(8, autoMissionsCfg.baseLeadGear ?? 1)),
            }),
            onChange: (raw) => {
              if (raw === '') return;
              const parsed = Number(raw);
              if (!Number.isFinite(parsed)) return;
              const clamped = Math.max(
                0,
                Math.min(MAX_ADMIN_NUMBER, Math.round(parsed))
              );
              adminUpdateConfig({
                autoMissions: sanitizeAutoMissionsConfig({
                  ...autoMissionsCfg,
                  baseLeadGear: clamped,
                }),
              });
            },
          })}
          {shareRows.map(({ key, labelKey }) => {
            const pct = cmdrCfg.escortSharePct[key];
            const escortEx = Math.floor((10 * pct) / 100);
            const baseEx = Math.max(0, 10 - escortEx);
            return renderNumberField({
              testId: `admin-cmdr-share-${key}`,
              label: t(labelKey),
              value: pct,
              max: 100,
              example: t('admin.cmdrFleets.escortShareEx', {
                escort: escortEx,
                base: baseEx,
              }),
              onChange: (raw) => updateEscortShare(key, raw),
            });
          })}
        </div>
      </div>

      {/* Group 5: Automatic GEAR loan requests (help*) */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.help')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 p-2.5 rounded border border-slate-800 bg-slate-900/60 block min-w-0">
            <span className="text-xs font-semibold text-slate-200 block break-words">
              {t('admin.cmdrFleets.helpMode')}
            </span>
            <select
              data-testid="admin-cmdr-help-mode"
              value={helpMode}
              onChange={(e) =>
                updateCommander({
                  helpMode: e.target.value as CommanderBaseHelpMode,
                })
              }
              className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
            >
              <option value="ask">{t('admin.cmdrFleets.helpMode.ask')}</option>
              <option value="auto">{t('admin.cmdrFleets.helpMode.auto')}</option>
              <option value="never">{t('admin.cmdrFleets.helpMode.never')}</option>
            </select>
            <span
              data-testid="admin-cmdr-help-mode-ex"
              className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
            >
              {t('admin.cmdrFleets.helpModeEx', {
                mode: helpMode,
              })}
            </span>
          </label>
          {renderNumberField({
            testId: 'admin-cmdr-help-deadline-days',
            label: t('admin.cmdrFleets.helpDeadlineDays'),
            value: helpDeadlineDays,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.helpDeadlineDaysEx', {
              endDay: 10 + helpDeadlineDays,
            }),
            onChange: (raw) => updateInt('helpDeadlineDays', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-help-retry-days',
            label: t('admin.cmdrFleets.helpRetryDays'),
            value: helpRetryDays,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.helpRetryDaysEx', {
              nextDay: 10 + helpRetryDays,
            }),
            onChange: (raw) => updateInt('helpRetryDays', raw),
          })}
        </div>
      </div>

      {/* Group 6: Auto open-road attacks (openRoad*) */}
      <div className="space-y-2 min-w-0">
        <h4 className="text-xs font-semibold text-amber-300 uppercase tracking-wide">
          {t('admin.cmdrFleets.group.openRoad')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-h-[44px] min-w-0">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-200 block break-words">
                {t('admin.cmdrFleets.openRoadOn')}
              </span>
              <span
                data-testid="admin-cmdr-open-road-on-ex"
                className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
              >
                {t('admin.cmdrFleets.openRoadOnEx', {
                  state: t(
                    openRoad.on
                      ? 'admin.cmdrFleets.openRoadOnTrue'
                      : 'admin.cmdrFleets.openRoadOnFalse'
                  ),
                })}
              </span>
            </div>
            <input
              type="checkbox"
              data-testid="admin-cmdr-open-road-on"
              checked={openRoad.on}
              onChange={(e) => updateOpenRoad({ on: e.target.checked })}
              className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>
          <label className="space-y-1 p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer min-h-[44px] min-w-0">
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-200 block break-words">
                {t('admin.cmdrFleets.openRoadHelp')}
              </span>
              <span
                data-testid="admin-cmdr-open-road-help-ex"
                className="text-[11px] font-mono-nums text-sky-300 leading-snug block break-words"
              >
                {t('admin.cmdrFleets.openRoadHelpEx', {
                  state: t(
                    openRoad.help
                      ? 'admin.cmdrFleets.openRoadHelpTrue'
                      : 'admin.cmdrFleets.openRoadHelpFalse'
                  ),
                })}
              </span>
            </div>
            <input
              type="checkbox"
              data-testid="admin-cmdr-open-road-help"
              checked={openRoad.help}
              onChange={(e) => updateOpenRoad({ help: e.target.checked })}
              className="mt-1 w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>
          {renderNumberField({
            testId: 'admin-cmdr-open-road-every-days',
            label: t('admin.cmdrFleets.openRoadEveryDays'),
            value: openRoad.everyDays,
            max: MAX_ADMIN_NUMBER,
            example: t('admin.cmdrFleets.openRoadEveryDaysEx', {
              days: openRoad.everyDays,
              d2: openRoad.everyDays,
              d3: openRoad.everyDays * 2,
            }),
            onChange: (raw) => updateOpenRoadInt('everyDays', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-open-road-min-ready-pct',
            label: t('admin.cmdrFleets.openRoadMinReadyPct'),
            value: openRoad.minReadyPct,
            max: 100,
            example: t('admin.cmdrFleets.openRoadMinReadyPctEx', {
              need: Math.ceil((20 * openRoad.minReadyPct) / 100),
            }),
            onChange: (raw) => updateOpenRoadPct('minReadyPct', raw),
          })}
          {renderNumberField({
            testId: 'admin-cmdr-open-road-min-win-pct',
            label: t('admin.cmdrFleets.openRoadMinWinPct'),
            value: openRoad.minWinPct,
            max: 100,
            example: t('admin.cmdrFleets.openRoadMinWinPctEx', {
              pct: openRoad.minWinPct,
            }),
            onChange: (raw) => updateOpenRoadPct('minWinPct', raw),
          })}
        </div>
      </div>
    </div>
  );
}
