import { Fragment, type ReactNode } from 'react';
import type { CommanderFleetViewRow } from '../../engine/commanderFleets';
import type { FleetSelfFightView } from '../../engine/fleetSelfFight';
import type { CommanderFleetAllocationRow } from '../../engine/fleetSupport';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { BaseLinkChip } from './BaseLinkChip';
import { buildCmdrFleetPlaces, type CmdrPlaceLine } from './cmdrPlaces';

export interface CommandCmdrByFleetProps {
  rows: CommanderFleetViewRow[];
  allocByFleetId: Map<string, CommanderFleetAllocationRow>;
  selfFightByFleetId?: Map<string, FleetSelfFightView>;
  capitalId: string;
  commanderPos: string;
  onOpenFleetDetail: (fleetId: string) => void;
  renderStatusText: (row: CommanderFleetViewRow) => ReactNode;
}

export function renderCmdrPlaceLine(
  line: CmdrPlaceLine,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): ReactNode {
  switch (line.kind) {
    case 'garrison':
      return t('command.cmdr.places.garrison', { n: line.count });
    case 'escort':
      return t('command.cmdr.places.escort', { n: line.count });
    case 'repairing':
      return t('command.cmdr.places.repairing', { n: line.count });
    case 'in_battle':
      return t('command.cmdr.places.inBattle', { n: line.count });
    case 'flying':
      return t(`command.cmdr.places.${line.purpose}` as TranslationKey, {
        n: line.count,
      });
    case 'moving': {
      if (!line.targetId) {
        return t('command.cmdr.places.movingNoTarget', {
          days: line.daysLeft,
        });
      }
      const parts = t('command.cmdr.places.movingTo', {
        base: '__BASE_CHIP__',
        days: line.daysLeft,
      }).split('__BASE_CHIP__');
      return (
        <span className="inline-flex flex-wrap items-center gap-1 min-w-0">
          {parts[0] ? <span>{parts[0]}</span> : null}
          <BaseLinkChip sectorId={line.targetId} />
          {parts[1] ? <span>{parts[1]}</span> : null}
        </span>
      );
    }
  }
}

export function CommandCmdrByFleet({
  rows,
  allocByFleetId,
  selfFightByFleetId,
  capitalId,
  commanderPos,
  onOpenFleetDetail,
  renderStatusText,
}: CommandCmdrByFleetProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  if (rows.length === 0) {
    return (
      <p className="text-xs text-slate-400">
        {t('command.cmdr.fleetList.empty')}
      </p>
    );
  }

  return (
    <div data-testid="cmdr-view-by-fleet" className="space-y-2 min-w-0">
      {rows.map((row) => {
        const alloc = allocByFleetId.get(row.id);
        const places = alloc
          ? buildCmdrFleetPlaces({ alloc, row, capitalId, commanderPos })
          : [];

        return (
          <div
            key={row.id}
            data-testid={`cmdr-fleet-row-${row.id}`}
            className="rounded border border-slate-700/80 bg-slate-950/60 p-2.5 space-y-2 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="min-w-0 flex-1 space-y-1">
                  <button
                    type="button"
                    data-testid={`cmdr-fleet-open-${row.id}`}
                    aria-label={t('command.cmdr.fleetList.openAria', {
                      name: row.name,
                    })}
                    onClick={() => onOpenFleetDetail(row.id)}
                    className="min-h-[44px] md:min-h-[28px] text-left text-xs sm:text-sm font-bold text-slate-100 hover:text-amber-200 underline decoration-slate-600 hover:decoration-amber-300 underline-offset-2 cursor-pointer break-words"
                  >
                    {row.name}
                  </button>
                  <div
                    data-testid={`cmdr-fleet-status-${row.id}`}
                    className="text-xs min-w-0 break-words"
                  >
                    {renderStatusText(row)}
                  </div>
                  {(() => {
                    const sf = selfFightByFleetId?.get(row.id);
                    if (!sf) return null;
                    let text: string;
                    if (sf.config.off) {
                      text = t('command.cmdr.selfFight.cardOff');
                    } else if (sf.currentRun) {
                      const absAmt = Math.abs(Math.round(sf.profit)).toLocaleString(locale);
                      text = t(
                        sf.profit >= 0
                          ? 'command.cmdr.selfFight.cardOnProfit'
                          : 'command.cmdr.selfFight.cardOnLoss',
                        { amount: absAmt }
                      );
                    } else {
                      const r =
                        sf.restReason && sf.restReason !== 'off'
                          ? sf.restReason
                          : 'nothing_to_fight';
                      const shortReason =
                        r === 'low_ready'
                          ? t('command.cmdr.selfFight.reasonShort.low_ready', {
                              min: sf.minReadyPct,
                            })
                          : t(`command.cmdr.selfFight.reasonShort.${r}` as TranslationKey);
                      text = t('command.cmdr.selfFight.cardRest', {
                        reason: shortReason,
                      });
                    }
                    return (
                      <p
                        data-testid={`cmdr-fleet-self-fight-${row.id}`}
                        className="text-xs text-slate-300 min-w-0 break-words"
                      >
                        {text}
                      </p>
                    );
                  })()}
                </div>
              </div>

              <span
                data-testid={`cmdr-fleet-gear-${row.id}`}
                className="text-xs font-mono-nums font-semibold text-emerald-300 shrink-0 whitespace-nowrap"
              >
                {t('command.cmdr.gearRow', {
                  ready: row.ready,
                  total: row.total,
                  max: row.maxGear,
                })}
              </span>
            </div>

            {places.length > 0 && (
              <ul
                data-testid={`cmdr-fleet-places-${row.id}`}
                className="space-y-1.5 pt-1.5 border-t border-slate-800/80 min-w-0"
              >
                {places.map((place) => (
                  <li
                    key={place.sectorId}
                    data-testid={`cmdr-fleet-place-${row.id}-${place.sectorId}`}
                    className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-200 min-w-0"
                  >
                    <BaseLinkChip sectorId={place.sectorId} />
                    <span className="font-mono-nums font-semibold text-slate-100">
                      ({place.total})
                    </span>
                    {place.isStation && (
                      <span
                        data-testid={`cmdr-fleet-station-tag-${row.id}`}
                        className="inline-flex items-center px-1.5 py-0.5 rounded border border-sky-500/50 bg-sky-500/15 text-sky-200 text-[11px] font-medium shrink-0"
                      >
                        {t('command.cmdr.places.stationTag')}
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-500">
                      :
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-slate-300 min-w-0 break-words">
                      {place.lines.map((line, idx) => (
                        <Fragment key={`${line.kind}-${idx}`}>
                          {idx > 0 && (
                            <span aria-hidden="true" className="text-slate-500">
                              ·
                            </span>
                          )}
                          <span>{renderCmdrPlaceLine(line, t)}</span>
                        </Fragment>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
