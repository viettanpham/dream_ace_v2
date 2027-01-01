import { BtnIcon } from '../BtnIcon';
import { useState } from 'react';
import { getMapNodeById } from '../../data/maps';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  getBaseCivilWage,
  getBaseFreelancers,
  getBuildingLevelInLife,
  getCivilGearLevelAtBase,
  getCivilHousingCap,
  getStandardCivilWage,
  sanitizeCivilForceConfig,
} from '../../engine/civilForce';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import { getSectorFaction } from '../../engine/frontline';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

export interface BaseCivilForceSectionProps {
  sectorId: string;
}

export function BaseCivilForceSection({ sectorId }: BaseCivilForceSectionProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const postCivilOpening = useGameStore((s) => s.postCivilOpening);
  const cancelCivilOpening = useGameStore((s) => s.cancelCivilOpening);
  const setBaseCivilWage = useGameStore((s) => s.setBaseCivilWage);
  const setBaseCivilAutoRecruit = useGameStore(
    (s) => s.setBaseCivilAutoRecruit
  );

  const [postCount, setPostCount] = useState(2);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const node = getMapNodeById(sectorId);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  if (!node || !life) return null;

  const faction = getSectorFaction(pilot, sectorId);
  const isAllied = faction === 'allied';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const civilCfg = sanitizeCivilForceConfig(adminConfig?.civilForce);
  const fl = getBaseFreelancers(life);

  if (!isAllied) {
    const intel = getEnemyIntelLevel(pilot, sectorId);
    const totalEnemyCivil = fl.contracted + fl.idle + fl.onMission;
    if (intel < 2) {
      return (
        <div
          data-testid="base-civil-force-enemy"
          className="rounded border border-slate-800 bg-slate-950/75 p-3 text-xs text-slate-400"
        >
          {t('civilForce.base.enemyIntelLow')}
        </div>
      );
    }
    if (intel === 2) {
      const min = Math.max(0, Math.floor(totalEnemyCivil * 0.75));
      const max = Math.max(min, Math.ceil(totalEnemyCivil * 1.25));
      return (
        <div
          data-testid="base-civil-force-enemy"
          className="rounded border border-slate-800 bg-slate-950/75 p-3 text-xs text-slate-200"
        >
          <div className="font-semibold text-slate-100 mb-1">
            {t('civilForce.base.title')}
          </div>
          <div>{t('civilForce.base.enemyIntelRange', { min, max })}</div>
        </div>
      );
    }
    return (
      <div
        data-testid="base-civil-force-enemy"
        className="rounded border border-slate-800 bg-slate-950/75 p-3 text-xs text-slate-200"
      >
        <div className="font-semibold text-slate-100 mb-1">
          {t('civilForce.base.title')}
        </div>
        <div>
          {t('civilForce.base.enemyIntelExact', {
            contracted: fl.contracted,
            idle: fl.idle,
            onMission: fl.onMission,
          })}
        </div>
      </div>
    );
  }

  const housing = getCivilHousingCap(life, node.baseType, lifeCfg);
  const standardWage = getStandardCivilWage(lifeCfg);
  const effectiveWage = getBaseCivilWage(life, lifeCfg);
  const wageMode = fl.wageMode === 'manual' ? 'manual' : 'auto';
  const monthlyCost = fl.contracted * effectiveWage;
  const { regularLevel, civilLevel } = getCivilGearLevelAtBase(
    pilot,
    sectorId,
    adminConfig
  );
  const academyLv = getBuildingLevelInLife(life, 'hoc_vien');
  const civilSchoolLv = getBuildingLevelInLife(life, 'truong_bay_dan_su');
  const academyPerMonth = Math.floor(
    civilCfg.graduatesPerLevelMonth * academyLv
  );
  const civilSchoolPerMonth = Math.floor(
    civilCfg.civilGraduatesPerLevelMonth * civilSchoolLv
  );
  const activeOpenings = (pilot.civilForce?.openings ?? []).filter(
    (o) => o.sectorId === sectorId && o.faction === 'allied' && o.needCount > 0
  );
  const sliderMin = Math.max(0, Math.round(standardWage * 0.5));
  const sliderMax = Math.max(standardWage * 3, 500);

  return (
    <div
      data-testid="base-civil-force-section"
      className="space-y-3 text-xs text-slate-200 min-w-0"
    >
      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="text-slate-400">
            {t('civilForce.cmd.contracted')} / {t('civilForce.base.housing')}
          </div>
          <div className="text-sm font-bold text-slate-100 font-mono-nums">
            {fl.contracted} / {housing}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="text-slate-400">{t('civilForce.cmd.idle')}</div>
          <div className="text-sm font-bold text-slate-100 font-mono-nums">
            {fl.idle}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="text-slate-400">{t('civilForce.cmd.onMission')}</div>
          <div className="text-sm font-bold text-slate-100 font-mono-nums">
            {fl.onMission}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5">
          <div className="text-slate-400">{t('civilForce.base.monthlyCost')}</div>
          <div className="text-sm font-bold text-emerald-200 font-mono-nums">
            {monthlyCost.toLocaleString(locale)} Cr
          </div>
        </div>
      </div>

      {/* Level & Sources & Per-mission hires */}
      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1">
        <div>
          {t('civilForce.base.levelVsRegular', {
            civ: civilLevel,
            reg: regularLevel,
          })}
        </div>
        <div className="text-slate-300">
          {t('civilForce.base.sources', {
            ac: academyLv,
            acG: academyPerMonth,
            cs: civilSchoolLv,
            csG: civilSchoolPerMonth,
          })}
        </div>
        <div className="text-slate-400">
          {t('civilForce.base.missionHires', {
            n: fl.monthlyMissionHires ?? 0,
          })}
        </div>
      </div>

      {/* Wage mode auto vs manual slider */}
      <div className="rounded border border-slate-800 bg-slate-950/75 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-100">
            {t('civilForce.cmd.wageLabel')}:{' '}
            <span className="text-amber-200 font-mono-nums">
              {effectiveWage.toLocaleString(locale)} Cr
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="base-civil-wage-auto-btn"
              aria-pressed={wageMode === 'auto'}
              onClick={() => setBaseCivilWage(sectorId, 'auto')}
              className={`min-h-[44px] sm:min-h-[32px] px-2.5 rounded border text-xs font-semibold cursor-pointer ${
                wageMode === 'auto'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t('civilForce.base.wageModeAuto')}
            </button>
            <button
              type="button"
              data-testid="base-civil-wage-manual-btn"
              aria-pressed={wageMode === 'manual'}
              onClick={() => setBaseCivilWage(sectorId, 'manual', effectiveWage)}
              className={`min-h-[44px] sm:min-h-[32px] px-2.5 rounded border text-xs font-semibold cursor-pointer ${
                wageMode === 'manual'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t('civilForce.base.wageModeManual')}
            </button>
          </div>
        </div>
        {wageMode === 'manual' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={10}
              data-testid="base-civil-wage-slider"
              value={effectiveWage}
              onChange={(e) =>
                setBaseCivilWage(
                  sectorId,
                  'manual',
                  Math.max(0, Math.round(Number(e.target.value) || 0))
                )
              }
              className="flex-1 min-w-[140px] accent-amber-400"
            />
            <input
              type="number"
              min={0}
              step={10}
              data-testid="base-civil-wage-input"
              value={effectiveWage}
              onChange={(e) =>
                setBaseCivilWage(
                  sectorId,
                  'manual',
                  Math.max(0, Math.round(Number(e.target.value) || 0))
                )
              }
              className="w-24 min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
            />
          </div>
        )}
      </div>

      {/* Auto-recruit switch */}
      <label className="flex min-h-[44px] sm:min-h-[32px] cursor-pointer items-center gap-2 rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5">
        <input
          type="checkbox"
          data-testid="base-civil-auto-recruit-toggle"
          checked={fl.autoRecruit !== false}
          onChange={(e) => setBaseCivilAutoRecruit(sectorId, e.target.checked)}
          className="h-4 w-4 accent-cyan-500"
        />
        <span className="font-semibold text-slate-200">
          {t('civilForce.base.autoRecruitSwitch')}
        </span>
      </label>

      {/* Openings & quick post / cancel */}
      <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              data-testid="base-civil-post-count"
              value={postCount}
              onChange={(e) =>
                setPostCount(
                  Math.max(1, Math.floor(Number(e.target.value) || 1))
                )
              }
              className="w-16 min-h-[44px] sm:min-h-[32px] rounded border border-slate-700 bg-slate-900 px-2 text-slate-100 font-mono-nums"
            />
            <button data-tone="buy"
              type="button"
              data-testid="base-civil-post-btn"
              onClick={() => postCivilOpening(sectorId, postCount, effectiveWage)}
              className="min-h-[44px] sm:min-h-[32px] px-3 rounded border border-sky-500/60 bg-sky-500/20 text-sky-100 font-semibold hover:bg-sky-500/30 cursor-pointer"
            ><BtnIcon n="buy" gap />
              {t('civilForce.base.postBtn')}
            </button>
          </div>
        </div>
        {activeOpenings.length > 0 && (
          <ul className="space-y-1.5">
            {activeOpenings.map((op) => (
              <li
                key={op.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/75 px-2.5 py-1.5"
              >
                <span>
                  {t('civilForce.cmd.needCol', { n: op.needCount })} ·{' '}
                  {op.wageMonth.toLocaleString(locale)} Cr/th
                </span>
                <button data-tone="quiet"
                  type="button"
                  data-testid={`base-civil-cancel-${op.id}`}
                  onClick={() => cancelCivilOpening(op.id)}
                  className="min-h-[44px] sm:min-h-[32px] px-2.5 rounded border border-rose-500/60 bg-rose-500/15 text-rose-100 font-semibold hover:bg-rose-500/25 cursor-pointer"
                ><BtnIcon n="cancel" gap />
                  {t('civilForce.cmd.cancelBtn')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
