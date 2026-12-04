import { getRosterById } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { getEffectiveBaseTier } from '../../engine/baseBuildingsEngine';
import { getBaseGarrisonCap } from '../../engine/baseEconomy';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getSectorFaction } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';

export function CommandBasesTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const showManagers = nationCfg.switches.managers;
  const rawWorldDay = Math.max(0, pilot.worldClock?.worldDay ?? 0);

  const rows = getMapNodes()
    .filter((node) => getSectorFaction(pilot, node.id) === 'allied')
    .map((node) => {
      const baseState = pilot.baseStates?.[node.id];
      const life = baseState?.life;
      const name = safeGetSectorDisplayName(lang, node.id);
      const tier = life
        ? getEffectiveBaseTier(life, lifeCfg, node.baseType)
        : Math.max(1, Math.round(lifeCfg.startTierByType[node.baseType] ?? 1));
      const score = Math.round(life?.score ?? 0);
      const { band } = getSecurityBand(score, lifeCfg);
      const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;
      const fund = Math.max(0, Math.round(life?.fund ?? 0));
      const garrisonReady = Math.max(0, Math.round(life?.garrison?.ready ?? 0));
      const garrisonCap = life
        ? getBaseGarrisonCap(life, node.baseType, lifeCfg)
        : 0;
      const supply = Math.round(life?.supply ?? 0);

      let managersText = t('command.bases.deputy');
      if (showManagers) {
        const managerIds = getBaseManagers(pilot, node.id);
        if (managerIds.length > 0) {
          managersText = managerIds
            .map((id) => getRosterById(id)?.name ?? id)
            .join(', ');
        }
      }

      const activeBuilding = life?.buildings.find(
        (b) => b.doneDay !== null && b.doneDay !== undefined
      );
      let buildingText = '—';
      if (activeBuilding) {
        const def = lifeCfg.buildings.catalog.find(
          (d) => d.id === activeBuilding.id
        );
        const buildingName =
          lang === 'en'
            ? (def?.nameEn ?? activeBuilding.id)
            : (def?.nameVi ?? activeBuilding.id);
        const daysLeft = Math.max(
          0,
          Math.ceil((activeBuilding.doneDay as number) - rawWorldDay)
        );
        buildingText = t('command.bases.buildingProgress', {
          name: buildingName,
          days: daysLeft,
        });
      }

      return {
        sectorId: node.id,
        name,
        tier,
        score,
        underAttack: Boolean(baseState?.underAttack),
        bandColor: band.colorHex,
        bandLabel,
        fund,
        garrisonReady,
        garrisonCap,
        supply,
        managersText,
        buildingText,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.underAttack !== b.underAttack) return a.underAttack ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-400">
        {t('command.bases.empty')}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/75">
        <table
          data-testid="command-bases-table"
          className="w-full text-left border-collapse text-xs sm:text-sm"
        >
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2.5 px-3 font-medium">
                {t('command.bases.colBase')}
              </th>
              <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                {t('command.bases.colTier')}
              </th>
              <th className="py-2.5 px-2.5 font-medium whitespace-nowrap">
                {t('command.bases.colSecurity')}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {t('command.bases.colFund')}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {t('command.bases.colGarrison')}
              </th>
              <th className="py-2.5 px-2.5 font-medium text-right whitespace-nowrap">
                {t('command.bases.colSupply')}
              </th>
              <th className="py-2.5 px-2.5 font-medium">
                {t('command.bases.colManagers')}
              </th>
              <th className="py-2.5 px-3 font-medium">
                {t('command.bases.colBuilding')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.sectorId}
                data-testid={`command-base-row-${row.sectorId}`}
                className="border-b border-slate-800/60 last:border-b-0 hover:bg-slate-800/30"
              >
                <td className="py-2 px-3 align-middle">
                  <BaseLinkChip sectorId={row.sectorId} label={row.name} />
                </td>
                <td className="py-2 px-2.5 align-middle font-mono-nums text-amber-300 whitespace-nowrap">
                  ★ {row.tier}
                </td>
                <td className="py-2 px-2.5 align-middle whitespace-nowrap">
                  <span
                    style={{
                      borderColor: row.bandColor,
                      color: row.bandColor,
                    }}
                    className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-950/70 text-xs font-medium font-mono-nums"
                  >
                    {row.bandLabel} ({row.score})
                  </span>
                </td>
                <td className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap">
                  {row.fund.toLocaleString(locale)} CR
                </td>
                <td className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap">
                  {row.garrisonReady}/{row.garrisonCap}
                </td>
                <td className="py-2 px-2.5 align-middle text-right font-mono-nums text-slate-200 whitespace-nowrap">
                  {row.supply}%
                </td>
                <td className="py-2 px-2.5 align-middle text-slate-200">
                  {row.managersText}
                </td>
                <td className="py-2 px-3 align-middle text-slate-300">
                  {row.buildingText}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone cards (< 768px): page scroll, no nested scroll box */}
      <div
        data-testid="command-bases-cards"
        className="md:hidden flex flex-col gap-3 min-w-0"
      >
        {rows.map((row) => (
          <article
            key={row.sectorId}
            data-testid={`command-base-card-${row.sectorId}`}
            className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 flex flex-col gap-2 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <BaseLinkChip sectorId={row.sectorId} label={row.name} />
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-nums text-xs font-semibold text-amber-300">
                  ★ {row.tier}
                </span>
                <span
                  style={{
                    borderColor: row.bandColor,
                    color: row.bandColor,
                  }}
                  className="inline-flex items-center px-2 py-0.5 rounded border bg-slate-950/70 text-[11px] font-medium font-mono-nums"
                >
                  {row.bandLabel} ({row.score})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/70 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-slate-400">
                  {t('command.bases.colFund')}
                </div>
                <div className="font-mono-nums text-slate-100 truncate">
                  {row.fund.toLocaleString(locale)} CR
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-slate-400">
                  {t('command.bases.colGarrison')}
                </div>
                <div className="font-mono-nums text-slate-100">
                  {row.garrisonReady}/{row.garrisonCap}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-slate-400">
                  {t('command.bases.colSupply')}
                </div>
                <div className="font-mono-nums text-slate-100">
                  {row.supply}%
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1 pt-1 border-t border-slate-800/70 text-xs text-slate-200 min-w-0">
              <div className="break-words">
                <span className="text-slate-400">
                  {t('command.bases.colManagers')}:{' '}
                </span>
                <span>{row.managersText}</span>
              </div>
              <div className="break-words">
                <span className="text-slate-400">
                  {t('command.bases.colBuilding')}:{' '}
                </span>
                <span>{row.buildingText}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
