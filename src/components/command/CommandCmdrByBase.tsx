import { BtnIcon } from '../BtnIcon';
import { Navigation } from 'lucide-react';
import { Fragment } from 'react';
import { useI18n } from '../../i18n';
import { BaseLinkChip } from './BaseLinkChip';
import { renderCmdrPlaceLine } from './CommandCmdrByFleet';
import type { CmdrBaseGroupEntry } from './cmdrPlaces';

export interface CommandCmdrByBaseProps {
  groups: CmdrBaseGroupEntry[];
  onOpenFleetDetail: (fleetId: string) => void;
  onRecallLoan: (fleetId: string, sectorId: string, fleetName: string) => void;
  onDispatchHere: (sectorId: string) => void;
}

export function CommandCmdrByBase({
  groups,
  onOpenFleetDetail,
  onRecallLoan,
  onDispatchHere,
}: CommandCmdrByBaseProps) {
  const { t } = useI18n();

  if (groups.length === 0) {
    return (
      <p
        data-testid="cmdr-by-base-empty"
        className="text-xs text-slate-400"
      >
        {t('command.cmdr.byBase.empty')}
      </p>
    );
  }

  return (
    <div data-testid="cmdr-view-by-base" className="space-y-2.5 min-w-0">
      {groups.map((base) => (
        <article
          key={base.sectorId}
          data-testid={`cmdr-base-card-${base.sectorId}`}
          className="rounded border border-slate-700/80 bg-slate-950/60 p-3 space-y-2 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <BaseLinkChip sectorId={base.sectorId} />
              <span
                data-testid={`cmdr-base-total-${base.sectorId}`}
                className="text-xs font-mono-nums font-bold text-emerald-300"
              >
                ({base.total})
              </span>
              {base.underAttack && (
                <span
                  data-testid={`cmdr-base-tag-attack-${base.sectorId}`}
                  className="inline-flex items-center px-1.5 py-0.5 rounded border border-rose-500/60 bg-rose-500/15 text-rose-200 text-[11px] font-semibold shrink-0"
                >
                  {t('command.cmdr.byBase.underAttackTag')}
                </span>
              )}
              {base.hasPirate && (
                <span
                  data-testid={`cmdr-base-tag-pirate-${base.sectorId}`}
                  className="inline-flex items-center px-1.5 py-0.5 rounded border border-amber-500/60 bg-amber-500/15 text-amber-200 text-[11px] font-semibold shrink-0"
                >
                  {t('command.cmdr.byBase.pirateTag')}
                </span>
              )}
            </div>

            <button data-tone="move"
              type="button"
              data-testid={`cmdr-dispatch-here-${base.sectorId}`}
              onClick={() => onDispatchHere(base.sectorId)}
              className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('command.cmdr.dispatch.hereBtn')}</span>
            </button>
          </div>

          <ul className="space-y-1.5 pt-1.5 border-t border-slate-800/80 min-w-0">
            {base.fleets.map((f) => {
              const maxLabel =
                f.loan && f.loan.max === null
                  ? t('command.cmdr.byBase.loanUnlimited')
                  : String(f.loan?.max ?? 0);
              return (
                <li
                  key={f.fleetId}
                  data-testid={`cmdr-base-fleet-${base.sectorId}-${f.fleetId}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-xs min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0 flex-1">
                    <button
                      type="button"
                      data-testid={`cmdr-base-fleet-open-${base.sectorId}-${f.fleetId}`}
                      onClick={() => onOpenFleetDetail(f.fleetId)}
                      className="min-h-[44px] md:min-h-[28px] text-left font-bold text-slate-100 hover:text-amber-200 underline decoration-slate-600 hover:decoration-amber-300 underline-offset-2 cursor-pointer break-words"
                    >
                      {f.fleetName}
                    </button>
                    <span aria-hidden="true" className="text-slate-500">
                      :
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-slate-300 min-w-0 break-words">
                      {f.lines.map((line, idx) => (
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
                  </div>

                  {f.loan?.hasLoan && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        data-testid={`cmdr-base-loan-${base.sectorId}-${f.fleetId}`}
                        className="font-mono-nums text-amber-200 font-medium"
                      >
                        {t('command.cmdr.byBase.loanLine', {
                          used: f.loan.used,
                          max: maxLabel,
                        })}
                      </span>
                      <button data-tone="move"
                        type="button"
                        data-testid={`cmdr-base-recall-${base.sectorId}-${f.fleetId}`}
                        onClick={() =>
                          onRecallLoan(f.fleetId, base.sectorId, f.fleetName)
                        }
                        className="min-h-[44px] md:min-h-[32px] px-3 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer shrink-0"
                      ><BtnIcon n="recall" gap />
                        {t('command.cmdr.byBase.recallBtn')}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </div>
  );
}
