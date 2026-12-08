import { useMemo } from 'react';
import {
  DOMAIN_COLOR,
  ENEMY_ACCENT,
  getRosterById,
  type RosterEnemyLeader,
  type RosterEnemyManager,
} from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import { formatEffectRow, getManagerEffectRows } from '../../engine/baseEffects';
import {
  computeFactionApprovals,
  describeIntel,
  getActiveEnemyLeaderId,
  getEnemyIntelLevel,
  getEnemyLeaderIntel,
  getHostileBaseManagers,
  resolveEnemyFactionName,
  type EnemyIntelLevel,
} from '../../engine/enemyFaction';
import { buildHostileBaseIntelLines } from '../../engine/enemyBaseIntel';
import { getSectorFaction } from '../../engine/frontline';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { NationConfig, PilotAccount } from '../../types/game';
import { formatWorldTermRange } from '../../utils/worldDateFormat';
import { PilotThumbImage, useRosterThumbLookup } from '../library/PilotThumbImage';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';

export interface EnemyLeaderCardProps {
  pilot: PilotAccount;
  nationCfg: NationConfig;
  intelLevel: EnemyIntelLevel;
  showBio?: boolean;
  testId?: string;
}

export function EnemyLeaderCard({
  pilot,
  nationCfg,
  intelLevel,
  showBio = false,
  testId = 'enemy-leader-card',
}: EnemyLeaderCardProps) {
  const { t } = useI18n();
  const getThumbUrls = useRosterThumbLookup();

  const flags = describeIntel(intelLevel, 'leader', { nation: nationCfg });
  const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
  const rawLeader = leaderId ? getRosterById(leaderId) : undefined;
  const leader: RosterEnemyLeader | undefined =
    rawLeader?.group === 'enemy_leader' ? rawLeader : undefined;

  const factionName =
    pilot.enemyFaction?.name ??
    resolveEnemyFactionName(
      pilot.name || 'DEFAULT_WORLD',
      nationCfg.enemy.namePool
    );

  const termMonths = Math.max(1, Math.floor(nationCfg.enemy.termMonths));
  const maxTerms = Math.max(1, Math.floor(nationCfg.enemy.maxTerms));
  const termsServed = Math.max(
    1,
    Math.floor(pilot.enemyFaction?.termsServed ?? 1)
  );
  const termStart = Math.max(
    1,
    Math.floor(pilot.enemyFaction?.termStartMonth ?? 1)
  );
  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const monthsLeft = Math.max(0, termStart + termMonths - curMonth);

  const approval = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        pilot.enemyFaction?.approval ??
          computeFactionApprovals(
            pilot,
            {
              startHostileCount: pilot.enemyFaction?.startHostileCount ?? 0,
              startAlliedCount: pilot.enemyFaction?.startAlliedCount ?? 0,
            },
            nationCfg
          ).approval
      )
    )
  );

  const canShowPortrait = flags.showPortrait && Boolean(leader);

  return (
    <div
      data-testid={testId}
      style={{
        borderColor: `${ENEMY_ACCENT}70`,
        backgroundColor: `${ENEMY_ACCENT}12`,
      }}
      className="rounded-lg border p-3.5 flex items-start gap-3 min-w-0"
    >
      <PilotThumbImage
        urls={canShowPortrait && leader ? getThumbUrls(leader.id) : []}
        alt={canShowPortrait && leader ? leader.name : '???'}
        code={canShowPortrait && leader ? leader.code : ''}
        accentColor={ENEMY_ACCENT}
        fallbackMode={canShowPortrait ? 'code' : 'silhouette'}
        showCodeFallback={canShowPortrait}
        containerClassName="w-12 h-12 shrink-0 rounded-md overflow-hidden border border-red-900/70 bg-slate-950/90 flex items-center justify-center"
      />

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div
          data-testid={`${testId}-headline`}
          className="text-sm font-semibold text-red-100 break-words"
        >
          {!flags.showName
            ? t('command.overview.enemyLeaderUnknown')
            : leader
              ? t('command.overview.enemyLeaderNamed', {
                  title: leader.title,
                  name: leader.name,
                  faction: factionName,
                })
              : factionName}
        </div>

        {!flags.showName && (
          <div className="text-xs text-red-300/75 break-words">
            {t('command.overview.enemyFactionUnknown')}
          </div>
        )}

        {flags.showDoctrine && leader && (
          <div
            data-testid={`${testId}-doctrine`}
            className="text-xs text-red-200/90 break-words"
          >
            {leader.doctrine}: {leader.doctrineEffect}
          </div>
        )}

        {flags.showApproval && flags.showTermLeft && (
          <div
            data-testid={`${testId}-metrics`}
            className="text-xs font-mono-nums text-amber-200/90 break-words"
          >
            {t('command.overview.enemyLeaderMetrics', {
              approval,
              term: termsServed,
              max: maxTerms,
              months: monthsLeft,
            })}
          </div>
        )}

        {showBio && flags.showOrigin && flags.showQuote && leader && (
          <div
            data-testid={`${testId}-bio`}
            className="pt-1 border-t border-red-900/40 text-[11px] text-slate-300 space-y-0.5 break-words"
          >
            <div>{leader.origin}</div>
            <div className="italic text-slate-400">“{leader.quote}”</div>
          </div>
        )}
      </div>
    </div>
  );
}

export function CommandIntelTab() {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const getThumbUrls = useRosterThumbLookup();

  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );

  const showEnemyLeaders = nationCfg.switches.enemyLeaders;
  const showEnemyManagers = nationCfg.switches.enemyManagers;
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const factionName =
    pilot.enemyFaction?.name ??
    resolveEnemyFactionName(
      pilot.name || 'DEFAULT_WORLD',
      nationCfg.enemy.namePool
    );

  // ITEM 4: compute live on render, no stored/remembered intel
  const leaderIntel = getEnemyLeaderIntel(pilot);
  const leaderHistory = [...(pilot.enemyFaction?.history ?? [])].reverse();

  const knownHostileBases = getMapNodes()
    .filter((node) => getSectorFaction(pilot, node.id) === 'hostile')
    .map((node) => {
      const intelLevel = getEnemyIntelLevel(pilot, node.id);
      if (intelLevel < 1) return null;
      const life = pilot.baseStates?.[node.id]?.life;
      const intelUntil = life?.intelUntil;
      const scoutDaysLeft =
        typeof intelUntil === 'number' &&
        Number.isFinite(intelUntil) &&
        intelUntil >= worldDay
          ? Math.max(0, Math.floor(intelUntil) - worldDay)
          : null;
      const managerIds = showEnemyManagers
        ? getHostileBaseManagers(pilot, node.id)
        : [];
      return {
        sectorId: node.id,
        name: safeGetSectorDisplayName(lang, node.id),
        baseType: node.baseType,
        baseState: pilot.baseStates?.[node.id],
        intelLevel,
        scoutDaysLeft,
        managerIds,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) =>
      b.intelLevel !== a.intelLevel
        ? b.intelLevel - a.intelLevel
        : a.name.localeCompare(b.name)
    );

  return (
    <div data-testid="command-intel-tab" className="flex flex-col gap-4 min-w-0">
      {/* Faction name & leader card */}
      <section
        data-testid="intel-faction-section"
        className="rounded-lg border border-slate-800 bg-slate-900/80 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              style={{
                borderColor: `${ENEMY_ACCENT}80`,
                color: '#FCA5A5',
                backgroundColor: `${ENEMY_ACCENT}20`,
              }}
              className="px-2 py-0.5 rounded border text-[11px] font-semibold uppercase tracking-wider shrink-0"
            >
              {t('command.intel.factionLabel')}
            </span>
            <h2
              data-testid="intel-faction-name"
              className="text-sm sm:text-base font-bold text-slate-100 break-words"
            >
              {factionName}
            </h2>
          </div>

          <span
            data-testid="intel-leader-level-badge"
            className="text-[11px] font-mono-nums text-slate-300 px-2 py-0.5 rounded border border-slate-700 bg-slate-950/70 shrink-0"
          >
            {t('command.intel.levelBadge', { level: leaderIntel })}
          </span>
        </div>

        {showEnemyLeaders && (
          <>
            <EnemyLeaderCard
              pilot={pilot}
              nationCfg={nationCfg}
              intelLevel={leaderIntel}
              showBio
              testId="intel-leader-card"
            />

            {leaderIntel >= 1 && (
              <div
                data-testid="intel-leader-history"
                className="pt-2 border-t border-slate-800/80 flex flex-col gap-2 min-w-0"
              >
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t('command.intel.historyTitle')}
                </h3>
                {leaderHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {t('command.intel.historyEmpty')}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1.5 min-w-0">
                    {leaderHistory.map((entry, idx) => {
                      const histChar = getRosterById(entry.leaderId);
                      const reasonKey =
                        `command.intel.reason.${entry.reason}` as TranslationKey;
                      return (
                        <li
                          key={`${entry.leaderId}-${entry.fromMonth}-${entry.toMonth}-${idx}`}
                          data-testid={`intel-history-item-${idx}`}
                          className="text-xs text-slate-200 rounded border border-slate-800/70 bg-slate-950/50 px-2.5 py-1.5 break-words"
                        >
                          {t('command.intel.historyItem', {
                            name: histChar?.name ?? entry.leaderId,
                            range: formatWorldTermRange(
                              entry.fromMonth,
                              entry.toMonth,
                              adminConfig?.worldTime,
                              lang
                            ),
                            reason: t(reasonKey),
                          })}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Hostile bases with intel >= 1 */}
      <section
        data-testid="intel-hostile-bases"
        className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5 sm:p-4 flex flex-col gap-3 min-w-0"
      >
        <h2 className="text-sm font-semibold text-slate-100">
          {t('command.intel.basesTitle', { count: knownHostileBases.length })}
        </h2>

        {knownHostileBases.length === 0 ? (
          <p
            data-testid="intel-hostile-bases-empty"
            className="text-xs text-slate-400"
          >
            {t('command.intel.basesEmpty')}
          </p>
        ) : (
          <div className="flex flex-col gap-2.5 min-w-0">
            {knownHostileBases.map((row) => {
              const mFlags = describeIntel(
                row.intelLevel,
                'manager',
                adminConfig
              );
              return (
                <div
                  key={row.sectorId}
                  data-testid={`intel-base-card-${row.sectorId}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 flex flex-col gap-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <BaseLinkChip
                        sectorId={row.sectorId}
                        label={row.name}
                      />
                      <span className="text-[11px] font-mono-nums text-slate-300 px-2 py-0.5 rounded border border-slate-800 bg-slate-900 shrink-0">
                        {t('command.intel.levelBadge', {
                          level: row.intelLevel,
                        })}
                      </span>
                    </div>

                    {row.scoutDaysLeft !== null && (
                      <span
                        data-testid={`intel-base-scout-${row.sectorId}`}
                        className="text-xs font-mono-nums text-cyan-300 font-medium shrink-0"
                      >
                        {t('command.intel.scoutDays', {
                          days: row.scoutDaysLeft,
                        })}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const baseIntel = buildHostileBaseIntelLines(
                      row.baseState,
                      row.baseType,
                      row.intelLevel,
                      adminConfig,
                      lang,
                      t
                    );
                    if (
                      !baseIntel.siegeLine &&
                      !baseIntel.buildingsLine &&
                      !baseIntel.garrisonLine &&
                      !baseIntel.securityLine
                    ) {
                      return null;
                    }
                    return (
                      <div
                        data-testid={`intel-base-details-${row.sectorId}`}
                        className="text-xs text-slate-300 space-y-0.5 min-w-0"
                      >
                        {baseIntel.siegeLine && (
                          <div
                            data-testid={`intel-base-siege-${row.sectorId}`}
                            className="font-mono-nums break-words"
                          >
                            {baseIntel.siegeLine}
                          </div>
                        )}
                        {baseIntel.buildingsLine && (
                          <div
                            data-testid={`intel-base-buildings-${row.sectorId}`}
                            className="break-words"
                          >
                            {baseIntel.buildingsLine}
                          </div>
                        )}
                        {baseIntel.garrisonLine && (
                          <div
                            data-testid={`intel-base-garrison-${row.sectorId}`}
                            className="font-mono-nums break-words"
                          >
                            {baseIntel.garrisonLine}
                          </div>
                        )}
                        {baseIntel.securityLine && (
                          <div
                            data-testid={`intel-base-security-${row.sectorId}`}
                            className="break-words"
                          >
                            {baseIntel.securityLine}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {showEnemyManagers && (
                    <div className="flex flex-col gap-2 min-w-0">
                      {row.managerIds.length === 0 ? (
                        <div className="text-xs text-slate-400">
                          {t('command.intel.noManager')}
                        </div>
                      ) : (
                        row.managerIds.map((mgrId) => {
                          const rawChar = getRosterById(mgrId);
                          const char: RosterEnemyManager | undefined =
                            rawChar?.group === 'enemy_manager'
                              ? rawChar
                              : undefined;
                          if (!char) return null;

                          const effects = mFlags.showEffects
                            ? getManagerEffectRows(char.id, nationCfg).map(
                                (ef) => formatEffectRow(ef, lang)
                              )
                            : [];

                          return (
                            <div
                              key={char.id}
                              data-testid={`intel-base-manager-${row.sectorId}-${char.id}`}
                              className="flex items-start gap-2.5 rounded border border-red-900/40 bg-red-950/15 p-2 min-w-0"
                            >
                              <PilotThumbImage
                                urls={
                                  mFlags.showPortrait
                                    ? getThumbUrls(char.id)
                                    : []
                                }
                                alt={mFlags.showName ? char.name : '???'}
                                code={mFlags.showPortrait ? char.code : ''}
                                accentColor={
                                  DOMAIN_COLOR[char.domain] ?? ENEMY_ACCENT
                                }
                                fallbackMode={
                                  mFlags.showPortrait ? 'code' : 'silhouette'
                                }
                                showCodeFallback={mFlags.showPortrait}
                                containerClassName="w-9 h-9 shrink-0 rounded-md overflow-hidden border border-red-900/60 bg-slate-950 flex items-center justify-center"
                              />
                              <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-xs">
                                <div className="font-semibold text-red-100 break-words">
                                  {mFlags.showName
                                    ? `${char.name}${mFlags.showTitle ? ` · ${char.title}` : ''}`
                                    : '???'}
                                </div>
                                {mFlags.showEffects && effects.length > 0 && (
                                  <div className="text-[11px] text-slate-200 break-words">
                                    {effects.join(' · ')}
                                  </div>
                                )}
                                {mFlags.showStats && (
                                  <div className="text-[11px] font-mono-nums text-slate-400 break-words">
                                    {char.stats.join(' / ')}
                                  </div>
                                )}
                                {mFlags.showOrigin && (
                                  <div className="text-[11px] text-slate-400 break-words">
                                    {char.origin}
                                  </div>
                                )}
                                {mFlags.showQuote && (
                                  <div className="text-[11px] italic text-slate-500 break-words">
                                    “{char.quote}”
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
