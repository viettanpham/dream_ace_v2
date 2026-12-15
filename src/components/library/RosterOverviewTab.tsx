import { ArrowLeftRight } from 'lucide-react';
import {
  DOMAIN_COLOR,
  ENEMY_ACCENT,
  ROSTER,
  getMirror,
  type RosterCharacter,
  type RosterDomain,
} from '../../data/characterRoster';
import { useI18n } from '../../i18n';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';

const STAT_DOMAINS: readonly RosterDomain[] = [
  'military',
  'economy',
  'logistics',
  'civil',
  'intel',
];

const STAT_LABELS_EN: readonly string[] = [
  'Military',
  'Economy',
  'Logistics',
  'Civil',
  'Intel',
];

function formatViNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

export interface RosterOverviewTabProps {
  character: RosterCharacter;
  onSelectMirror?: (target: RosterCharacter) => void;
}

export function RosterOverviewTab({
  character,
  onSelectMirror,
}: RosterOverviewTabProps) {
  const { t, lang } = useI18n();
  const showAdditionalInfo = useShowAdditionalInfo();

  if (character.group === 'enemy_leader') {
    return (
      <div className="space-y-4" data-testid="library-roster-overview-tab">
        <section
          data-testid="leader-doctrine-card"
          className="rounded-lg border p-3.5 space-y-1.5"
          style={{
            borderColor: `${ENEMY_ACCENT}55`,
            backgroundColor: `${ENEMY_ACCENT}12`,
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold text-rose-200">
              {t('library.leader.doctrineEffectHeading')}
            </h3>
            {showAdditionalInfo && (
              <span className="text-[11px] text-slate-400">
                {t('library.leader.doctrineAdminNote')}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-100 leading-relaxed">
            {character.doctrineEffect}
          </p>
        </section>

        <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed">
          {t('library.leader.termLine')}
        </div>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-400">
            {t('library.roster.originHeading')}
          </h3>
          <p className="text-sm text-slate-200 leading-relaxed">
            {character.origin}
          </p>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-400">
            {t('library.roster.personalityHeading')}
          </h3>
          <p className="text-sm text-slate-200 leading-relaxed">
            {character.personality}
          </p>
        </section>

        {character.quote && (
          <blockquote className="rounded-lg border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5 text-sm italic text-slate-300 leading-relaxed">
            “{character.quote}”
          </blockquote>
        )}
      </div>
    );
  }

  const mirror = getMirror(character.id);
  if (character.group === 'admiral') {
    return (
      <div className="space-y-4" data-testid="library-roster-overview-tab">
        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-400">
            {t('library.roster.originHeading')}
          </h3>
          <p className="text-sm text-slate-200 leading-relaxed">
            {character.origin}
          </p>
        </section>
      </div>
    );
  }

  const isEnemy = character.group === 'enemy_manager';
  const statNames = lang === 'vi' ? ROSTER.statOrder : STAT_LABELS_EN;

  return (
    <div className="space-y-4" data-testid="library-roster-overview-tab">
      {mirror && onSelectMirror && (
        <button
          type="button"
          data-testid="roster-mirror-link"
          onClick={() => onSelectMirror(mirror)}
          className="w-full min-h-[44px] lg:min-h-0 px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/75 hover:bg-slate-800/85 text-xs font-medium text-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
        >
          <span className="truncate">
            {isEnemy
              ? t('library.roster.mirrorVssLink', {
                  code: mirror.code,
                  name: mirror.name,
                })
              : t('library.roster.mirrorEnemyLink', {
                  code: mirror.code,
                  name: mirror.name,
                })}
          </span>
          <ArrowLeftRight
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: isEnemy ? '#FBBF24' : ENEMY_ACCENT }}
          />
        </button>
      )}

      <section className="space-y-1">
        <h3 className="text-xs font-semibold text-slate-400">
          {t('library.roster.roleHeading')}
        </h3>
        <p className="text-sm text-slate-100 leading-relaxed">{character.role}</p>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs font-semibold text-slate-400">
          {t('library.roster.bestAtHeading')}
        </h3>
        <p className="text-sm text-slate-200 leading-relaxed">
          {character.bestAt}
        </p>
      </section>

      <section className="space-y-2" data-testid="roster-buffs-section">
        <h3 className="text-xs font-semibold text-slate-400">
          {t('library.roster.buffsHeading')}
        </h3>
        <div className="space-y-1.5">
          {character.buffs.map((buff, idx) => (
            <div
              key={`${character.id}-buff-${idx}`}
              data-testid={`roster-buff-card-${idx}`}
              className="rounded-lg border border-slate-800/90 bg-slate-900/60 px-3 py-2 text-xs text-slate-100 leading-relaxed"
            >
              {buff}
            </div>
          ))}
        </div>
      </section>

      {character.weakness && (
        <section
          data-testid="roster-weakness-card"
          className="rounded-lg border border-amber-500/45 bg-amber-500/10 px-3 py-2.5 space-y-1"
        >
          <h3 className="text-xs font-semibold text-amber-300">
            {t('library.roster.weaknessHeading')}
          </h3>
          <p className="text-xs text-amber-100 leading-relaxed">
            {character.weakness}
          </p>
        </section>
      )}

      <section className="space-y-2" data-testid="roster-stats-section">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-bold tracking-wide text-slate-100">
            {t('library.roster.statsHeading')}
          </h3>
          <span className="text-[11px] text-slate-400">
            {t('library.roster.statsScaleNote')}
          </span>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800/90 bg-slate-950/60 p-3">
          {STAT_DOMAINS.map((domain, idx) => {
            const rawVal = character.stats[idx] ?? 0;
            const clamped = Math.max(0, Math.min(10, rawVal));
            const widthPct = (clamped / 10) * 100;
            const color = DOMAIN_COLOR[domain];
            return (
              <div
                key={domain}
                data-testid={`roster-stat-${domain}`}
                className="space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-200">
                    {statNames[idx]}
                  </span>
                  <span
                    className="font-mono-nums font-bold"
                    style={{ color }}
                  >
                    {rawVal}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{ width: `${widthPct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs font-semibold text-slate-400">
          {t('library.roster.originHeading')}
        </h3>
        <p className="text-sm text-slate-200 leading-relaxed">
          {character.origin}
        </p>
      </section>

      <section className="space-y-1">
        <h3 className="text-xs font-semibold text-slate-400">
          {t('library.roster.personalityHeading')}
        </h3>
        <p className="text-sm text-slate-200 leading-relaxed">
          {character.personality}
        </p>
      </section>

      {character.quote && (
        <blockquote className="rounded-lg border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5 text-sm italic text-slate-300 leading-relaxed">
          “{character.quote}”
        </blockquote>
      )}

      <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 space-y-0.5">
        <div className="font-mono-nums text-xs font-medium text-slate-100">
          {t('library.roster.hireSalaryLine', {
            hire: formatViNumber(character.hire),
            salary: formatViNumber(character.salary),
          })}
        </div>
        {showAdditionalInfo && (
          <div className="text-[11px] text-slate-400">
            {t('library.roster.priceAdminNote')}
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        {t('library.roster.noCombatFooter')}
      </p>
    </div>
  );
}
